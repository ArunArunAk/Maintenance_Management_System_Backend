/**
 * ChecklistSubmission Model / Schema
 * Represents a staff member's completed checklist submission
 * 
 * This is the core of the system where:
 * - Staff submit completed checklists
 * - Supervisors review and approve/reject
 * - History is tracked for auditing
 */

const mongoose = require('mongoose');
const { SUBMISSION_STATUS } = require('../constants');

const submissionItemSchema = new mongoose.Schema(
  {
    // Reference to template item
    itemId: {
      type: String,
      required: true,
    },

    // Item description (denormalized from template)
    description: {
      type: String,
      required: true,
    },

    // Is it mandatory?
    isMandatory: {
      type: Boolean,
      default: true,
    },

    // Mark completion
    isCompleted: {
      type: Boolean,
      default: false,
    },

    // Completion timestamp
    completedAt: {
      type: Date,
      default: null,
    },

    // Staff remarks for this item
    staffRemarks: {
      type: String,
      trim: true,
      maxlength: [500, 'Remarks cannot exceed 500 characters'],
    },

    // Supervisor verification remarks
    supervisorRemarks: {
      type: String,
      trim: true,
      maxlength: [500, 'Remarks cannot exceed 500 characters'],
    },

    // Issues found
    issues: [
      {
        description: {
          type: String,
          trim: true,
        },
        severity: {
          type: String,
          enum: ['low', 'medium', 'high'],
          default: 'medium',
        },
        resolvedAt: Date,
      },
    ],

    // Photo evidence (URLs or file paths)
    photoEvidence: [
      {
        type: String,
        trim: true,
      },
    ],

    // Status of this item
    status: {
      type: String,
      enum: {
        values: ['not_started', 'in_progress', 'completed', 'rejected', 'approved'],
        message: 'Status must be one of: not_started, in_progress, completed, rejected, approved',
      },
      default: 'not_started',
    },
  },
  { _id: false }
);

const checklistSubmissionSchema = new mongoose.Schema(
  {
    // Reference to shift
    shift: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Shift',
      required: [true, 'Shift is required'],
      index: true,
    },

    // Reference to staff member
    staffMember: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: [true, 'Staff member is required'],
      index: true,
    },

    // Reference to station
    station: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Station',
      required: [true, 'Station is required'],
    },

    // Reference to template used
    checklistTemplate: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'ChecklistTemplate',
      required: true,
    },

    // Submission items (denormalized from template)
    items: {
      type: [submissionItemSchema],
      required: true,
    },

    // Overall status
    status: {
      type: String,
      enum: {
        values: Object.values(SUBMISSION_STATUS),
        message: `Status must be one of: ${Object.values(SUBMISSION_STATUS).join(', ')}`,
      },
      default: SUBMISSION_STATUS.PENDING_APPROVAL,
      index: true,
    },

    // Submission timing
    submittedAt: {
      type: Date,
      default: null,
    },

    // Within shift time?
    submittedWithinShiftTime: {
      type: Boolean,
      default: true,
    },

    // General remarks from staff
    staffRemarks: {
      type: String,
      trim: true,
      maxlength: [1000, 'Staff remarks cannot exceed 1000 characters'],
    },

    // Supervisor review info
    reviewedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },

    reviewedAt: {
      type: Date,
      default: null,
    },

    // Supervisor verification remarks
    supervisorRemarks: {
      type: String,
      trim: true,
      maxlength: [1000, 'Supervisor remarks cannot exceed 1000 characters'],
    },

    // Approval/Rejection reason
    rejectionReason: {
      type: String,
      trim: true,
      maxlength: [500, 'Rejection reason cannot exceed 500 characters'],
    },

    // Completion time
    completionTime: {
      type: Number,
      help: 'Time taken to complete in minutes',
    },

    // Quality score (0-100)
    qualityScore: {
      type: Number,
      min: 0,
      max: 100,
      default: null,
    },

    // Issues found count
    issuesCount: {
      type: Number,
      default: 0,
    },

    // Critical issues?
    hasCriticalIssues: {
      type: Boolean,
      default: false,
    },

    // Resubmission count
    resubmissionCount: {
      type: Number,
      default: 0,
    },

    // Previous submission (if resubmitted)
    previousSubmission: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'ChecklistSubmission',
      default: null,
    },

    // Audit log
    auditLog: [
      {
        action: {
          type: String,
          enum: ['created', 'submitted', 'approved', 'rejected', 'reopened', 'updated'],
        },
        performedBy: {
          type: mongoose.Schema.Types.ObjectId,
          ref: 'User',
        },
        performedAt: {
          type: Date,
          default: Date.now,
        },
        details: String,
      },
    ],

    // Attachments
    attachments: [
      {
        fileName: String,
        fileUrl: String,
        uploadedAt: Date,
      },
    ],

    // Metadata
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

checklistSubmissionSchema.index({ shift: 1, staffMember: 1 });
checklistSubmissionSchema.index({ status: 1, reviewedBy: 1 });
checklistSubmissionSchema.index({ staffMember: 1, status: 1 });
checklistSubmissionSchema.index({ station: 1, status: 1 });
checklistSubmissionSchema.index({ submittedAt: 1 });
checklistSubmissionSchema.index({ reviewedAt: 1 });

/**
 * VIRTUALS
 */

checklistSubmissionSchema.virtual('completedItemsCount').get(function() {
  return this.items.filter(item => item.isCompleted).length;
});

checklistSubmissionSchema.virtual('mandatoryItemsCount').get(function() {
  return this.items.filter(item => item.isMandatory).length;
});

checklistSubmissionSchema.virtual('completedMandatoryItemsCount').get(function() {
  return this.items.filter(item => item.isMandatory && item.isCompleted).length;
});

checklistSubmissionSchema.virtual('allMandatoryCompleted').get(function() {
  const mandatoryItems = this.items.filter(item => item.isMandatory);
  if (mandatoryItems.length === 0) return true;
  return mandatoryItems.every(item => item.isCompleted);
});

checklistSubmissionSchema.virtual('completionPercentage').get(function() {
  if (this.items.length === 0) return 0;
  const completed = this.completedItemsCount;
  return Math.round((completed / this.items.length) * 100);
});

checklistSubmissionSchema.virtual('displayStatus').get(function() {
  const statusMap = {
    [SUBMISSION_STATUS.PENDING_APPROVAL]: '⏳ Pending Approval',
    [SUBMISSION_STATUS.APPROVED]: '✅ Approved',
    [SUBMISSION_STATUS.REJECTED]: '❌ Rejected',
    [SUBMISSION_STATUS.COMPLETED]: '✓ Completed',
    [SUBMISSION_STATUS.ABANDONED]: '⊗ Abandoned',
  };
  return statusMap[this.status] || this.status;
});

/**
 * HOOKS
 */

/**
 * Before save - validate mandatory items
 */
checklistSubmissionSchema.pre('save', function(next) {
  if (this.status === SUBMISSION_STATUS.APPROVED) {
    // Validate all mandatory items are completed
    const incompleteMandatory = this.items.filter(
      item => item.isMandatory && !item.isCompleted
    );

    if (incompleteMandatory.length > 0) {
      return next(
        new Error('Cannot approve: All mandatory items must be completed')
      );
    }
  }

  // Count issues
  this.issuesCount = this.items.reduce((total, item) => {
    return total + (item.issues ? item.issues.length : 0);
  }, 0);

  // Check for critical issues
  this.hasCriticalIssues = this.items.some(item => {
    return item.issues && item.issues.some(issue => issue.severity === 'high');
  });

  next();
});

/**
 * INSTANCE METHODS
 */

/**
 * Mark item as completed
 * @param {string} itemId - Item ID
 * @param {string} remarks - Staff remarks
 * @returns {Promise<ChecklistSubmission>}
 */
checklistSubmissionSchema.methods.completeItem = async function(
  itemId,
  remarks = ''
) {
  const item = this.items.find(i => i.itemId === itemId);
  if (!item) {
    throw new Error(`Item ${itemId} not found`);
  }

  item.isCompleted = true;
  item.completedAt = new Date();
  item.staffRemarks = remarks;
  item.status = 'completed';

  return this.save();
};

/**
 * Submit checklist
 * @param {Object} options - Submission options
 * @returns {Promise<ChecklistSubmission>}
 */
checklistSubmissionSchema.methods.submitChecklist = async function(options = {}) {
  const { remarks = '', withinShiftTime = true } = options;

  // Validate mandatory items before submission
  if (!this.allMandatoryCompleted) {
    throw new Error('Cannot submit: All mandatory items must be completed');
  }

  this.status = SUBMISSION_STATUS.PENDING_APPROVAL;
  this.submittedAt = new Date();
  this.staffRemarks = remarks;
  this.submittedWithinShiftTime = withinShiftTime;

  // Add audit log
  this.auditLog.push({
    action: 'submitted',
    performedBy: this.staffMember,
    performedAt: new Date(),
    details: 'Checklist submitted for approval',
  });

  return this.save();
};

/**
 * Approve checklist
 * @param {string} supervisorId - Supervisor ID
 * @param {Object} options - Approval options
 * @returns {Promise<ChecklistSubmission>}
 */
checklistSubmissionSchema.methods.approveChecklist = async function(
  supervisorId,
  options = {}
) {
  const { remarks = '', qualityScore = null } = options;

  if (!this.allMandatoryCompleted) {
    throw new Error('Cannot approve: All mandatory items must be completed');
  }

  this.status = SUBMISSION_STATUS.APPROVED;
  this.reviewedBy = supervisorId;
  this.reviewedAt = new Date();
  this.supervisorRemarks = remarks;
  if (qualityScore !== null) {
    this.qualityScore = qualityScore;
  }

  // Add audit log
  this.auditLog.push({
    action: 'approved',
    performedBy: supervisorId,
    performedAt: new Date(),
    details: `Checklist approved. Quality Score: ${qualityScore || 'N/A'}`,
  });

  return this.save();
};

/**
 * Reject checklist
 * @param {string} supervisorId - Supervisor ID
 * @param {string} rejectionReason - Reason for rejection
 * @returns {Promise<ChecklistSubmission>}
 */
checklistSubmissionSchema.methods.rejectChecklist = async function(
  supervisorId,
  rejectionReason = ''
) {
  this.status = SUBMISSION_STATUS.REJECTED;
  this.reviewedBy = supervisorId;
  this.reviewedAt = new Date();
  this.rejectionReason = rejectionReason;
  this.resubmissionCount += 1;

  // Add audit log
  this.auditLog.push({
    action: 'rejected',
    performedBy: supervisorId,
    performedAt: new Date(),
    details: `Checklist rejected. Reason: ${rejectionReason}`,
  });

  return this.save();
};

/**
 * Add item remark
 * @param {string} itemId - Item ID
 * @param {string} remark - Remark text
 * @returns {Promise<ChecklistSubmission>}
 */
checklistSubmissionSchema.methods.addItemRemark = async function(
  itemId,
  remark
) {
  const item = this.items.find(i => i.itemId === itemId);
  if (!item) {
    throw new Error(`Item ${itemId} not found`);
  }

  item.staffRemarks = remark;
  return this.save();
};

/**
 * Get completion summary
 * @returns {Object} Completion summary
 */
checklistSubmissionSchema.methods.getCompletionSummary = function() {
  return {
    totalItems: this.items.length,
    completedItems: this.completedItemsCount,
    mandatoryItems: this.mandatoryItemsCount,
    completedMandatoryItems: this.completedMandatoryItemsCount,
    completionPercentage: this.completionPercentage,
    allMandatoryCompleted: this.allMandatoryCompleted,
    issuesCount: this.issuesCount,
    hasCriticalIssues: this.hasCriticalIssues,
  };
};

/**
 * STATIC METHODS
 */

/**
 * Find pending submissions
 * @returns {Promise<Array>}
 */
checklistSubmissionSchema.statics.findPending = function() {
  return this.find({ status: SUBMISSION_STATUS.PENDING_APPROVAL })
    .populate('staffMember', 'name email')
    .populate('station', 'name')
    .sort({ submittedAt: -1 });
};

/**
 * Find submissions by supervisor
 * @param {string} supervisorId - Supervisor ID
 * @param {string} status - Optional status filter
 * @returns {Promise<Array>}
 */
checklistSubmissionSchema.statics.findBySupervisor = function(
  supervisorId,
  status = null
) {
  const query = { reviewedBy: supervisorId };
  if (status) {
    query.status = status;
  }
  return this.find(query).sort({ reviewedAt: -1 });
};

/**
 * Find staff submissions
 * @param {string} staffId - Staff member ID
 * @param {string} status - Optional status filter
 * @returns {Promise<Array>}
 */
checklistSubmissionSchema.statics.findByStaff = function(staffId, status = null) {
  const query = { staffMember: staffId };
  if (status) {
    query.status = status;
  }
  return this.find(query).sort({ submittedAt: -1 });
};

/**
 * Find by shift and staff
 * @param {string} shiftId - Shift ID
 * @param {string} staffId - Staff member ID
 * @returns {Promise<ChecklistSubmission>}
 */
checklistSubmissionSchema.statics.findByShiftAndStaff = function(
  shiftId,
  staffId
) {
  return this.findOne({
    shift: shiftId,
    staffMember: staffId,
  });
};

/**
 * Get statistics
 * @returns {Promise<Object>}
 */
checklistSubmissionSchema.statics.getStatistics = async function() {
  const stats = await this.aggregate([
    {
      $group: {
        _id: '$status',
        count: { $sum: 1 },
      },
    },
  ]);

  const result = {};
  Object.values(SUBMISSION_STATUS).forEach(status => {
    const stat = stats.find(s => s._id === status);
    result[status] = stat ? stat.count : 0;
  });

  return result;
};

/**
 * SERIALIZATION
 */

checklistSubmissionSchema.set('toJSON', {
  transform(doc, ret) {
    delete ret.__v;
    return ret;
  },
});

/**
 * Create and export ChecklistSubmission model
 */
const ChecklistSubmission = mongoose.model(
  'ChecklistSubmission',
  checklistSubmissionSchema
);

module.exports = ChecklistSubmission;
