/**
 * Shift Model / Schema
 * Represents work shifts with assigned staff and stations
 * 
 * Example:
 * Shift: Morning Cleaning - 6:00 AM to 2:00 PM
 * Station: Kitchen
 * Staff: John, Sarah, Mike
 */

const mongoose = require('mongoose');

const shiftSchema = new mongoose.Schema(
  {
    // Shift identification
    name: {
      type: String,
      required: [true, 'Shift name is required'],
      trim: true,
      minlength: [3, 'Shift name must be at least 3 characters'],
      maxlength: [50, 'Shift name cannot exceed 50 characters'],
      index: true,
    },

    code: {
      type: String,
      required: [true, 'Shift code is required'],
      unique: true,
      uppercase: true,
      trim: true,
      index: true,
    },

    // Shift timing
    startTime: {
      type: String, // Format: HH:MM (24-hour format)
      required: [true, 'Start time is required'],
      match: [/^([0-1]?[0-9]|2[0-3]):[0-5][0-9]$/, 'Invalid time format. Use HH:MM'],
    },

    endTime: {
      type: String, // Format: HH:MM (24-hour format)
      required: [true, 'End time is required'],
      match: [/^([0-1]?[0-9]|2[0-3]):[0-5][0-9]$/, 'Invalid time format. Use HH:MM'],
    },

    // Duration in minutes (calculated)
    duration: {
      type: Number,
      default: 0,
    },

    // Break details
    breakDuration: {
      type: Number,
      default: 0,
      help: 'Break duration in minutes',
    },

    breakStartTime: {
      type: String, // Format: HH:MM
      default: null,
    },

    // Applicable days
    applicableDays: {
      type: [String],
      enum: {
        values: ['monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday', 'sunday'],
        message: 'Days must be valid weekdays',
      },
      default: ['monday', 'tuesday', 'wednesday', 'thursday', 'friday'],
    },

    // Assigned station
    station: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Station',
      required: [true, 'Station is required'],
      index: true,
    },

    // Assigned staff members
    assignedStaff: [
      {
        staffMember: {
          type: mongoose.Schema.Types.ObjectId,
          ref: 'User',
          required: true,
        },
        role: {
          type: String,
          enum: ['lead', 'assistant'],
          default: 'assistant',
        },
        status: {
          type: String,
          enum: ['assigned', 'confirmed', 'cancelled'],
          default: 'assigned',
        },
      },
    ],

    // Checklist template for this shift
    checklistTemplate: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'ChecklistTemplate',
      required: true,
    },

    // Supervisor for this shift
    supervisor: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: false,
    },

    // Shift capacity
    maxStaff: {
      type: Number,
      min: 1,
      default: 5,
    },

    // Shift type
    type: {
      type: String,
      enum: {
        values: ['regular', 'special', 'emergency'],
        message: 'Type must be regular, special, or emergency',
      },
      default: 'regular',
    },

    // Shift priority
    priority: {
      type: Number,
      default: 1,
      min: 1,
      max: 10,
    },

    // Status
    isActive: {
      type: Boolean,
      default: true,
      index: true,
    },

    // Recurrence
    recurrence: {
      type: String,
      enum: {
        values: ['none', 'daily', 'weekly', 'bi-weekly', 'monthly'],
        message: 'Recurrence must be: none, daily, weekly, bi-weekly, monthly',
      },
      default: 'weekly',
    },

    // Recurrence end date
    recurrenceEndDate: {
      type: Date,
      default: null,
    },

    // Shift date (for one-time shifts)
    shiftDate: {
      type: Date,
      default: null,
    },

    // Notes
    notes: {
      type: String,
      trim: true,
    },

    // Requirements
    requirements: {
      minimumStaff: {
        type: Number,
        default: 1,
        min: 1,
      },
      specialSkills: [
        {
          type: String,
          trim: true,
        },
      ],
      certifications: [
        {
          type: String,
          trim: true,
        },
      ],
    },
  },
  {
    timestamps: true,
  }
);

/**
 * INDEXES
 */

shiftSchema.index({ isActive: 1, station: 1 });
shiftSchema.index({ station: 1, startTime: 1 });
shiftSchema.index({ assignedStaff: 1 });
shiftSchema.index({ supervisor: 1 });

/**
 * VIRTUALS
 */

shiftSchema.virtual('shiftType').get(function() {
  const hour = parseInt(this.startTime.split(':')[0]);
  if (hour < 6) return 'night';
  if (hour < 12) return 'morning';
  if (hour < 18) return 'afternoon';
  return 'evening';
});

shiftSchema.virtual('staffCount').get(function() {
  return this.assignedStaff.length;
});

shiftSchema.virtual('availableSlots').get(function() {
  return Math.max(0, this.maxStaff - this.staffCount);
});

shiftSchema.virtual('isFull').get(function() {
  return this.staffCount >= this.maxStaff;
});

shiftSchema.virtual('dayDisplay').get(function() {
  if (this.shiftDate) {
    return this.shiftDate.toLocaleDateString();
  }
  return this.applicableDays.join(', ');
});

/**
 * HOOKS
 */

/**
 * Calculate shift duration before saving
 */
shiftSchema.pre('save', function(next) {
  const [startHour, startMin] = this.startTime.split(':').map(Number);
  const [endHour, endMin] = this.endTime.split(':').map(Number);

  let start = startHour * 60 + startMin;
  let end = endHour * 60 + endMin;

  // Handle shifts that cross midnight
  if (end <= start) {
    end += 24 * 60;
  }

  this.duration = end - start;
  next();
});

/**
 * Prevent deletion of active shifts with submissions
 */
shiftSchema.pre('deleteOne', async function(next) {
  const shiftId = this.getFilter()._id;
  const ChecklistSubmission = mongoose.model('ChecklistSubmission');

  const submission = await ChecklistSubmission.findOne({ shift: shiftId });
  if (submission) {
    throw new Error('Cannot delete shift with existing submissions');
  }

  next();
});

/**
 * INSTANCE METHODS
 */

/**
 * Check if staff member is assigned
 * @param {string} staffId - Staff member ID
 * @returns {boolean}
 */
shiftSchema.methods.isStaffAssigned = function(staffId) {
  return this.assignedStaff.some(
    s => s.staffMember.toString() === staffId.toString()
  );
};

/**
 * Add staff member to shift
 * @param {string} staffId - Staff member ID
 * @param {string} role - Role (lead or assistant)
 * @returns {Promise<Shift>}
 */
shiftSchema.methods.addStaff = async function(staffId, role = 'assistant') {
  if (this.isFull) {
    throw new Error('Shift is full');
  }

  if (this.isStaffAssigned(staffId)) {
    throw new Error('Staff member already assigned to this shift');
  }

  this.assignedStaff.push({
    staffMember: staffId,
    role,
    status: 'assigned',
  });

  return this.save();
};

/**
 * Remove staff member from shift
 * @param {string} staffId - Staff member ID
 * @returns {Promise<Shift>}
 */
shiftSchema.methods.removeStaff = async function(staffId) {
  this.assignedStaff = this.assignedStaff.filter(
    s => s.staffMember.toString() !== staffId.toString()
  );
  return this.save();
};

/**
 * Get current time in shift context
 * @returns {Date} Current time
 */
shiftSchema.methods.getCurrentTime = function() {
  const now = new Date();
  return now;
};

/**
 * Check if shift is currently active (based on time)
 * @returns {boolean}
 */
shiftSchema.methods.isCurrentlyActive = function() {
  const now = new Date();
  const hours = String(now.getHours()).padStart(2, '0');
  const minutes = String(now.getMinutes()).padStart(2, '0');
  const currentTime = `${hours}:${minutes}`;

  const [startHour, startMin] = this.startTime.split(':').map(Number);
  const [endHour, endMin] = this.endTime.split(':').map(Number);
  const [currentHour, currentMin] = currentTime.split(':').map(Number);

  const start = startHour * 60 + startMin;
  const end = endHour * 60 + endMin;
  const current = currentHour * 60 + currentMin;

  if (end > start) {
    return current >= start && current <= end;
  } else {
    // Crosses midnight
    return current >= start || current <= end;
  }
};

/**
 * Get time remaining in shift (in minutes)
 * @returns {number} Minutes remaining
 */
shiftSchema.methods.getTimeRemaining = function() {
  const [endHour, endMin] = this.endTime.split(':').map(Number);
  const now = new Date();
  const currentMin = now.getHours() * 60 + now.getMinutes();
  const endInMin = endHour * 60 + endMin;

  if (endInMin > currentMin) {
    return endInMin - currentMin;
  } else {
    // Next day
    return endInMin + 24 * 60 - currentMin;
  }
};

/**
 * STATIC METHODS
 */

/**
 * Find active shifts
 * @returns {Promise<Array>}
 */
shiftSchema.statics.findActive = function() {
  return this.find({ isActive: true }).populate('station').sort({ startTime: 1 });
};

/**
 * Find shifts for specific station
 * @param {string} stationId - Station ID
 * @returns {Promise<Array>}
 */
shiftSchema.statics.findByStation = function(stationId) {
  return this.find({ station: stationId, isActive: true }).sort({ startTime: 1 });
};

/**
 * Find shifts assigned to staff
 * @param {string} staffId - Staff member ID
 * @returns {Promise<Array>}
 */
shiftSchema.statics.findByStaff = function(staffId) {
  return this.find({
    'assignedStaff.staffMember': staffId,
    isActive: true,
  }).sort({ startTime: 1 });
};

/**
 * SERIALIZATION
 */

shiftSchema.set('toJSON', {
  transform(doc, ret) {
    delete ret.__v;
    return ret;
  },
});

/**
 * Create and export Shift model
 */
const Shift = mongoose.model('Shift', shiftSchema);

module.exports = Shift;
