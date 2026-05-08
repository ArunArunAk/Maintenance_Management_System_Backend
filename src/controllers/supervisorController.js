const ChecklistSubmission = require('../models/ChecklistSubmission');
const { asyncHandler } = require('../middleware/errorHandler');
const { HTTP_STATUS } = require('../constants');
const { SUBMISSION_STATUS } = require('../constants');
const { successResponse, errorResponse } = require('../utils/responseFormatter');
const AppError = require('../errors/AppError');

/**
 * Get pending submissions for supervisor review
 * Business Logic:
 * - Find all submissions with status = PENDING_APPROVAL
 * - Retrieve associated staff, station, and shift info
 * - Return sorted by submission date (newest first)
 * - Include completion stats and late submission flags
 */
const getPendingSubmissions = asyncHandler(async (req, res) => {
  const { page = 1, limit = 10, status = SUBMISSION_STATUS.PENDING_APPROVAL } = req.query;

  // Calculate pagination
  const skip = (parseInt(page) - 1) * parseInt(limit);

  // Fetch pending submissions
  const submissions = await ChecklistSubmission.find({ status })
    .populate('staffMember', 'name email')
    .populate('station', 'name code')
    .populate('shift', 'name startTime endTime')
    .sort({ submittedAt: -1 })
    .skip(skip)
    .limit(parseInt(limit));

  // Get total count for pagination
  const total = await ChecklistSubmission.countDocuments({ status });

  // Map submissions to include useful metadata
  const submissionsData = submissions.map(submission => ({
    _id: submission._id,
    staffMember: submission.staffMember,
    station: submission.station,
    shift: submission.shift,
    status: submission.status,
    completionPercentage: submission.completionPercentage,
    allMandatoryCompleted: submission.allMandatoryCompleted,
    completedItemsCount: submission.completedItemsCount,
    mandatoryItemCount: submission.mandatoryItemCount,
    submittedAt: submission.submittedAt,
    submittedWithinShiftTime: submission.submittedWithinShiftTime,
    resubmissionCount: submission.resubmissionCount,
    issues: submission.issues,
    hasCriticalIssues: submission.hasCriticalIssues
  }));

  return res.status(HTTP_STATUS.OK).json({
    success: true,
    statusCode: HTTP_STATUS.OK,
    message: 'Pending submissions retrieved successfully',
    data: submissionsData,
    pagination: {
      page: parseInt(page),
      limit: parseInt(limit),
      total,
      pages: Math.ceil(total / parseInt(limit))
    },
    timestamp: new Date().toISOString()
  });
});

/**
 * Approve checklist submission
 * Business Rules:
 * - All mandatory items must be completed
 * - Set quality score (0-100)
 * - Add supervisor remarks
 * - Status changes to APPROVED
 * - Creates audit log entry
 */
const approveChecklist = asyncHandler(async (req, res) => {
  const { submissionId } = req.params;
  const { remarks, qualityScore } = req.body;
  const supervisorId = req.user.userId;

  // Validate input
  if (qualityScore !== undefined && (qualityScore < 0 || qualityScore > 100)) {
    throw new AppError('Quality score must be between 0 and 100', HTTP_STATUS.UNPROCESSABLE_ENTITY);
  }

  // Find submission
  const submission = await ChecklistSubmission.findById(submissionId)
    .populate('staffMember', 'name email')
    .populate('station', 'name');

  if (!submission) {
    throw new AppError('Submission not found', HTTP_STATUS.NOT_FOUND);
  }

  // Validate submission is pending
  if (submission.status !== SUBMISSION_STATUS.PENDING_APPROVAL) {
    throw new AppError(
      `Cannot approve submission with status: ${submission.status}`,
      HTTP_STATUS.CONFLICT
    );
  }

  // Validate all mandatory items are complete
  if (!submission.allMandatoryCompleted) {
    const incompleteMandatory = submission.submissionItems.filter(
      item => item.isMandatory && !item.isCompleted
    );
    return res.status(HTTP_STATUS.UNPROCESSABLE_ENTITY).json(
      errorResponse(
        HTTP_STATUS.UNPROCESSABLE_ENTITY,
        'Cannot approve: All mandatory items must be completed',
        {
          incompleteMandatoryCount: incompleteMandatory.length,
          incompleteMandatoryItems: incompleteMandatory.map(item => ({
            itemId: item.itemId,
            description: item.description
          }))
        }
      )
    );
  }

  // Approve checklist
  await submission.approveChecklist(supervisorId, {
    remarks: remarks || '',
    qualityScore: qualityScore || null
  });

  return res.status(HTTP_STATUS.OK).json(
    successResponse(HTTP_STATUS.OK, 'Checklist approved successfully', {
      submissionId: submission._id,
      status: submission.status,
      staffMember: submission.staffMember.name,
      station: submission.station.name,
      qualityScore: submission.qualityScore,
      approvedAt: submission.approvedAt
    })
  );
});

/**
 * Reject checklist submission
 * Business Logic:
 * - Staff can resubmit with corrections
 * - Track rejection reason and supervisor remarks
 * - Increment resubmission counter
 * - Status changes to REJECTED
 * - Creates audit log entry
 */
const rejectChecklist = asyncHandler(async (req, res) => {
  const { submissionId } = req.params;
  const { rejectionReason, remarks } = req.body;
  const supervisorId = req.user.userId;

  // Validate input
  if (!rejectionReason || rejectionReason.trim() === '') {
    throw new AppError('Rejection reason is required', HTTP_STATUS.UNPROCESSABLE_ENTITY);
  }

  // Find submission
  const submission = await ChecklistSubmission.findById(submissionId)
    .populate('staffMember', 'name email')
    .populate('station', 'name');

  if (!submission) {
    throw new AppError('Submission not found', HTTP_STATUS.NOT_FOUND);
  }

  // Validate submission is pending
  if (submission.status !== SUBMISSION_STATUS.PENDING_APPROVAL) {
    throw new AppError(
      `Cannot reject submission with status: ${submission.status}`,
      HTTP_STATUS.CONFLICT
    );
  }

  // Reject checklist
  await submission.rejectChecklist(supervisorId, rejectionReason);

  return res.status(HTTP_STATUS.OK).json(
    successResponse(HTTP_STATUS.OK, 'Checklist rejected - staff can resubmit', {
      submissionId: submission._id,
      status: submission.status,
      staffMember: submission.staffMember.name,
      station: submission.station.name,
      rejectionReason,
      resubmissionCount: submission.resubmissionCount,
      rejectedAt: new Date().toISOString()
    })
  );
});

/**
 * Get submission history for a specific staff member or station
 * Business Logic:
 * - Filter by status (approved, rejected, completed, abandoned)
 * - Show completion trends
 * - Include quality scores
 * - Useful for analytics and audit trails
 */
const getSubmissionHistory = asyncHandler(async (req, res) => {
  const { staffMemberId, stationId, startDate, endDate, page = 1, limit = 20 } = req.query;

  // Build filter
  const filter = {
    status: { $ne: SUBMISSION_STATUS.PENDING_APPROVAL }
  };

  if (staffMemberId) {
    filter.staffMember = staffMemberId;
  }

  if (stationId) {
    filter.station = stationId;
  }

  if (startDate || endDate) {
    filter.submittedAt = {};
    if (startDate) {
      filter.submittedAt.$gte = new Date(startDate);
    }
    if (endDate) {
      filter.submittedAt.$lte = new Date(endDate);
    }
  }

  // Calculate pagination
  const skip = (parseInt(page) - 1) * parseInt(limit);

  // Fetch submissions
  const submissions = await ChecklistSubmission.find(filter)
    .populate('staffMember', 'name email')
    .populate('station', 'name code')
    .populate('shift', 'name')
    .sort({ submittedAt: -1 })
    .skip(skip)
    .limit(parseInt(limit));

  // Get total count
  const total = await ChecklistSubmission.countDocuments(filter);

  // Calculate statistics
  const approved = submissions.filter(s => s.status === SUBMISSION_STATUS.APPROVED).length;
  const rejected = submissions.filter(s => s.status === SUBMISSION_STATUS.REJECTED).length;
  const avgQualityScore = submissions
    .filter(s => s.qualityScore !== null)
    .reduce((sum, s) => sum + (s.qualityScore || 0), 0) / (approved || 1);

  return res.status(HTTP_STATUS.OK).json({
    success: true,
    statusCode: HTTP_STATUS.OK,
    message: 'Submission history retrieved successfully',
    data: submissions.map(submission => ({
      _id: submission._id,
      staffMember: submission.staffMember,
      station: submission.station,
      shift: submission.shift,
      status: submission.status,
      completionPercentage: submission.completionPercentage,
      qualityScore: submission.qualityScore,
      submittedAt: submission.submittedAt,
      approvedAt: submission.approvedAt,
      resubmissionCount: submission.resubmissionCount
    })),
    statistics: {
      total,
      approved,
      rejected,
      completed: submissions.filter(s => s.status === SUBMISSION_STATUS.COMPLETED).length,
      avgQualityScore: Math.round(avgQualityScore * 100) / 100
    },
    pagination: {
      page: parseInt(page),
      limit: parseInt(limit),
      total,
      pages: Math.ceil(total / parseInt(limit))
    },
    timestamp: new Date().toISOString()
  });
});

module.exports = {
  getPendingSubmissions,
  approveChecklist,
  rejectChecklist,
  getSubmissionHistory
};
