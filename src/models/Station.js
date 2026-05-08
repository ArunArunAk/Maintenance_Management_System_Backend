/**
 * Station Model / Schema
 * Represents locations/areas for maintenance checklists
 * Example: Kitchen, Bathroom, Main Hall, Conference Room A
 */

const mongoose = require('mongoose');

const stationSchema = new mongoose.Schema(
  {
    // Basic Information
    name: {
      type: String,
      required: [true, 'Station name is required'],
      unique: true,
      trim: true,
      minlength: [3, 'Station name must be at least 3 characters'],
      maxlength: [100, 'Station name cannot exceed 100 characters'],
      index: true,
    },

    code: {
      type: String,
      required: [true, 'Station code is required'],
      unique: true,
      uppercase: true,
      trim: true,
      minlength: [2, 'Station code must be at least 2 characters'],
      maxlength: [20, 'Station code cannot exceed 20 characters'],
      index: true,
    },

    description: {
      type: String,
      trim: true,
      maxlength: [500, 'Description cannot exceed 500 characters'],
    },

    // Location Information
    location: {
      building: {
        type: String,
        trim: true,
      },
      floor: {
        type: String,
        trim: true,
      },
      area: {
        type: String,
        trim: true,
      },
    },

    // Operational Details
    type: {
      type: String,
      enum: {
        values: ['indoor', 'outdoor', 'mixed'],
        message: 'Type must be one of: indoor, outdoor, mixed',
      },
      default: 'indoor',
    },

    area: {
      type: Number,
      min: [0, 'Area must be a positive number'],
      help: 'Area in square meters',
    },

    // Responsible Staff
    assignedStaff: [
      {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'User',
      },
    ],

    // Supervisor for this station
    supervisor: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: false,
    },

    // Status
    isActive: {
      type: Boolean,
      default: true,
      index: true,
    },

    // Checklist Template (default)
    defaultChecklistTemplate: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'ChecklistTemplate',
      default: null,
    },

    // Priority
    priority: {
      type: Number,
      default: 1,
      min: 1,
      max: 10,
    },

    // Safety & Hazards
    hazards: [
      {
        type: String,
        trim: true,
      },
    ],

    // Equipment present
    equipment: [
      {
        type: String,
        trim: true,
      },
    ],

    // Notes
    notes: {
      type: String,
      trim: true,
    },
  },
  {
    timestamps: true,
  }
);

/**
 * INDEXES
 */

// Active stations lookup
stationSchema.index({ isActive: 1, name: 1 });

// Code lookup
stationSchema.index({ code: 1 });

// Staff assignment lookup
stationSchema.index({ assignedStaff: 1 });

/**
 * VIRTUALS
 */

stationSchema.virtual('fullLocation').get(function() {
  const parts = [];
  if (this.location?.building) parts.push(this.location.building);
  if (this.location?.floor) parts.push(`Floor ${this.location.floor}`);
  if (this.location?.area) parts.push(this.location.area);
  return parts.length > 0 ? parts.join(', ') : 'No location specified';
});

/**
 * HOOKS
 */

/**
 * Before validation - convert code to uppercase
 */
stationSchema.pre('validate', function(next) {
  if (this.code) {
    this.code = this.code.toUpperCase();
  }
  next();
});

/**
 * INSTANCE METHODS
 */

/**
 * Check if a staff member is assigned to this station
 * @param {string} staffId - Staff member ID
 * @returns {boolean} True if staff is assigned
 */
stationSchema.methods.isStaffAssigned = function(staffId) {
  return this.assignedStaff.some(id => id.toString() === staffId.toString());
};

/**
 * Add staff member to this station
 * @param {string} staffId - Staff member ID
 * @returns {Promise<Station>}
 */
stationSchema.methods.addStaff = async function(staffId) {
  if (!this.isStaffAssigned(staffId)) {
    this.assignedStaff.push(staffId);
    return this.save();
  }
  return this;
};

/**
 * Remove staff member from this station
 * @param {string} staffId - Staff member ID
 * @returns {Promise<Station>}
 */
stationSchema.methods.removeStaff = async function(staffId) {
  this.assignedStaff = this.assignedStaff.filter(
    id => id.toString() !== staffId.toString()
  );
  return this.save();
};

/**
 * Get all assigned staff details
 * @returns {Promise<Array>} Array of staff user objects
 */
stationSchema.methods.getAssignedStaffDetails = async function() {
  await this.populate('assignedStaff', 'name email phone role');
  return this.assignedStaff;
};

/**
 * STATIC METHODS
 */

/**
 * Find active stations
 * @returns {Promise<Array>} Array of active stations
 */
stationSchema.statics.findActive = function() {
  return this.find({ isActive: true }).sort({ name: 1 });
};

/**
 * Find station by code
 * @param {string} code - Station code
 * @returns {Promise<Station>}
 */
stationSchema.statics.findByCode = function(code) {
  return this.findOne({ code: code.toUpperCase() });
};

/**
 * Find stations assigned to staff
 * @param {string} staffId - Staff member ID
 * @returns {Promise<Array>}
 */
stationSchema.statics.findByStaff = function(staffId) {
  return this.find({ assignedStaff: staffId, isActive: true }).sort({ name: 1 });
};

/**
 * Find stations supervised by supervisor
 * @param {string} supervisorId - Supervisor ID
 * @returns {Promise<Array>}
 */
stationSchema.statics.findBySupervisor = function(supervisorId) {
  return this.find({ supervisor: supervisorId, isActive: true }).sort({ name: 1 });
};

/**
 * SERIALIZATION
 */

stationSchema.set('toJSON', {
  transform(doc, ret) {
    delete ret.__v;
    return ret;
  },
});

/**
 * Create and export Station model
 */
const Station = mongoose.model('Station', stationSchema);

module.exports = Station;
