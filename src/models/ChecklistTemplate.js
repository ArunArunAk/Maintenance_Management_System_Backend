/**
 * ChecklistTemplate Model / Schema
 * Defines reusable checklist templates for stations
 * 
 * Example:
 * Template: "Kitchen Cleaning"
 * Items: 
 *  - Clean all counters (mandatory)
 *  - Mop floors (mandatory)
 *  - Empty trash bins (optional)
 */

const mongoose = require('mongoose');

const checklistItemSchema = new mongoose.Schema(
  {
    // Item identifier
    itemId: {
      type: String,
      required: true,
      unique: true,
    },

    // Item description/task
    description: {
      type: String,
      required: [true, 'Item description is required'],
      trim: true,
      minlength: [5, 'Description must be at least 5 characters'],
      maxlength: [200, 'Description cannot exceed 200 characters'],
    },

    // Whether item is mandatory
    isMandatory: {
      type: Boolean,
      default: true,
    },

    // Estimated time to complete (in minutes)
    estimatedTime: {
      type: Number,
      min: 1,
      default: 5,
    },

    // Priority/importance
    priority: {
      type: Number,
      default: 1,
      min: 1,
      max: 10,
    },

    // Safety instructions
    safetyNotes: {
      type: String,
      trim: true,
      maxlength: [500, 'Safety notes cannot exceed 500 characters'],
    },

    // Resources required
    requiredMaterials: [
      {
        type: String,
        trim: true,
      },
    ],

    // Sequence order
    sequence: {
      type: Number,
      required: true,
    },

    // Additional notes
    notes: {
      type: String,
      trim: true,
    },
  },
  { _id: false } // Don't generate separate ObjectId for subdocument
);

const checklistTemplateSchema = new mongoose.Schema(
  {
    // Template identification
    name: {
      type: String,
      required: [true, 'Template name is required'],
      unique: true,
      trim: true,
      minlength: [3, 'Template name must be at least 3 characters'],
      maxlength: [100, 'Template name cannot exceed 100 characters'],
      index: true,
    },

    code: {
      type: String,
      required: [true, 'Template code is required'],
      unique: true,
      uppercase: true,
      trim: true,
      index: true,
    },

    description: {
      type: String,
      trim: true,
      maxlength: [500, 'Description cannot exceed 500 characters'],
    },

    // Station(s) this template applies to
    applicableStations: [
      {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'Station',
      },
    ],

    // Checklist items
    items: {
      type: [checklistItemSchema],
      required: [true, 'At least one item is required'],
      validate: {
        validator: function(items) {
          return items.length > 0;
        },
        message: 'Template must have at least one item',
      },
    },

    // Total estimated time (in minutes)
    totalEstimatedTime: {
      type: Number,
      default: 0,
    },

    // Shift compatibility
    applicableShifts: {
      type: [String],
      enum: {
        values: ['morning', 'afternoon', 'evening', 'night', 'all'],
        message: 'Shift must be one of: morning, afternoon, evening, night, all',
      },
      default: ['all'],
    },

    // Frequency
    frequency: {
      type: String,
      enum: {
        values: ['daily', 'weekly', 'bi-weekly', 'monthly'],
        message: 'Frequency must be one of: daily, weekly, bi-weekly, monthly',
      },
      default: 'daily',
    },

    // Version control
    version: {
      type: Number,
      default: 1,
    },

    previousVersions: [
      {
        version: Number,
        items: [checklistItemSchema],
        createdAt: Date,
      },
    ],

    // Status
    isActive: {
      type: Boolean,
      default: true,
      index: true,
    },

    // Creator/Author
    createdBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },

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

checklistTemplateSchema.index({ isActive: 1, name: 1 });
checklistTemplateSchema.index({ code: 1 });
checklistTemplateSchema.index({ applicableStations: 1 });
checklistTemplateSchema.index({ createdBy: 1 });

/**
 * VIRTUALS
 */

checklistTemplateSchema.virtual('mandatoryItemCount').get(function() {
  return this.items.filter(item => item.isMandatory).length;
});

checklistTemplateSchema.virtual('optionalItemCount').get(function() {
  return this.items.filter(item => !item.isMandatory).length;
});

checklistTemplateSchema.virtual('totalItemCount').get(function() {
  return this.items.length;
});

/**
 * HOOKS
 */

/**
 * Calculate total estimated time before saving
 */
checklistTemplateSchema.pre('save', function(next) {
  if (this.items && this.items.length > 0) {
    this.totalEstimatedTime = this.items.reduce((total, item) => {
      return total + (item.estimatedTime || 0);
    }, 0);
  }

  // Ensure items have sequence
  this.items.forEach((item, index) => {
    if (!item.sequence) {
      item.sequence = index + 1;
    }
  });

  next();
});

/**
 * Before validation - convert code to uppercase
 */
checklistTemplateSchema.pre('validate', function(next) {
  if (this.code) {
    this.code = this.code.toUpperCase();
  }
  next();
});

/**
 * INSTANCE METHODS
 */

/**
 * Get sorted items
 * @returns {Array} Items sorted by sequence
 */
checklistTemplateSchema.methods.getSortedItems = function() {
  return [...this.items].sort((a, b) => a.sequence - b.sequence);
};

/**
 * Get mandatory items
 * @returns {Array} Only mandatory items
 */
checklistTemplateSchema.methods.getMandatoryItems = function() {
  return this.items.filter(item => item.isMandatory);
};

/**
 * Get optional items
 * @returns {Array} Only optional items
 */
checklistTemplateSchema.methods.getOptionalItems = function() {
  return this.items.filter(item => !item.isMandatory);
};

/**
 * Get item by ID
 * @param {string} itemId - Item ID
 * @returns {Object} Item object or null
 */
checklistTemplateSchema.methods.getItem = function(itemId) {
  return this.items.find(item => item.itemId === itemId) || null;
};

/**
 * Update item in template
 * @param {string} itemId - Item ID to update
 * @param {Object} updates - Updates to apply
 * @returns {Promise<ChecklistTemplate>}
 */
checklistTemplateSchema.methods.updateItem = async function(itemId, updates) {
  const item = this.getItem(itemId);
  if (!item) {
    throw new Error(`Item ${itemId} not found`);
  }

  // Apply updates
  Object.assign(item, updates);
  return this.save();
};

/**
 * Create new version from current
 * @returns {Promise<ChecklistTemplate>}
 */
checklistTemplateSchema.methods.createNewVersion = async function() {
  // Save current version to previousVersions
  this.previousVersions.push({
    version: this.version,
    items: JSON.parse(JSON.stringify(this.items)),
    createdAt: new Date(),
  });

  // Increment version
  this.version += 1;

  return this.save();
};

/**
 * Check if template can be used now
 * @param {string} shift - Current shift (morning, afternoon, etc.)
 * @returns {boolean} True if applicable
 */
checklistTemplateSchema.methods.isApplicableFor = function(shift) {
  if (!this.isActive) return false;
  if (this.applicableShifts.includes('all')) return true;
  return this.applicableShifts.includes(shift);
};

/**
 * STATIC METHODS
 */

/**
 * Find active templates
 * @returns {Promise<Array>}
 */
checklistTemplateSchema.statics.findActive = function() {
  return this.find({ isActive: true }).sort({ name: 1 });
};

/**
 * Find templates for specific station
 * @param {string} stationId - Station ID
 * @returns {Promise<Array>}
 */
checklistTemplateSchema.statics.findByStation = function(stationId) {
  return this.find({
    applicableStations: stationId,
    isActive: true,
  }).sort({ name: 1 });
};

/**
 * Find templates by creator
 * @param {string} userId - Creator user ID
 * @returns {Promise<Array>}
 */
checklistTemplateSchema.statics.findByCreator = function(userId) {
  return this.find({ createdBy: userId }).sort({ createdAt: -1 });
};

/**
 * Find templates for specific shift
 * @param {string} shift - Shift name
 * @returns {Promise<Array>}
 */
checklistTemplateSchema.statics.findByShift = function(shift) {
  return this.find({
    $or: [
      { applicableShifts: 'all' },
      { applicableShifts: shift },
    ],
    isActive: true,
  }).sort({ name: 1 });
};

/**
 * SERIALIZATION
 */

checklistTemplateSchema.set('toJSON', {
  transform(doc, ret) {
    delete ret.__v;
    return ret;
  },
});

/**
 * Create and export ChecklistTemplate model
 */
const ChecklistTemplate = mongoose.model('ChecklistTemplate', checklistTemplateSchema);

module.exports = ChecklistTemplate;
