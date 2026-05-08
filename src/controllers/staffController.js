const ChecklistSubmission = require('../models/ChecklistSubmission');
const Shift = require('../models/Shift');
const { asyncHandler } = require('../middleware/errorHandler');
const { HTTP_STATUS } = require('../constants');
const { successResponse, errorResponse } = require('../utils/responseFormatter');
const AppError = require('../errors/AppError');

/**
 * Get assigned checklist for current shift
 * Business Logic:
 * - Find active shift for staff today
 * - Load checklist template
 * - Check if submission already exists
 * - Return checklist with submission status
 * - Validate staff is assigned to the shift
 */
const getAssignedChecklist = asyncHandler(async (req, res) => {
  const staffId = req.user.userId;

  // Get today's day of week in lowercase (monday, tuesday, etc.)
  const today = new Date();
  const dayOfWeek = today.toLocaleDateString('en-US', { weekday: 'long' }).toLowerCase();

  // Find today's active shift for staff
  const shift = await Shift.findOne({
    'assignedStaff.staffMember': staffId,
    applicableDays: dayOfWeek,
    isActive: true
  })
    .populate('checklistTemplate')
    .populate('station');

  if (!shift) {
    return res.status(HTTP_STATUS.NOT_FOUND).json(
      errorResponse(HTTP_STATUS.NOT_FOUND, 'No active shift assigned for today')
    );
  }

  // Check if submission already exists for this shift
  let submission = await ChecklistSubmission.findOne({
    shift: shift._id,
    staffMember: staffId,
    $or: [
      { status: 'pending_approval' },
      { status: 'rejected' },
      { status: 'completed' }
    ]
  }).populate('checklistTemplate');

  // If no submission, create a new one
  if (!submission) {
    submission = await ChecklistSubmission.create({
      shift: shift._id,
      staffMember: staffId,
      station: shift.station._id,
      checklistTemplate: shift.checklistTemplate._id,
      submissionItems: shift.checklistTemplate.items.map(item => ({
        itemId: item.itemId,
        description: item.description,
        isMandatory: item.isMandatory,
        isCompleted: false,
        completedAt: null,
        staffRemarks: '',
        supervisorRemarks: '',
        issues: [],
        status: 'pending'
      }))
    });
  }

  // Calculate minutes remaining in shift
  const [endHour, endMin] = shift.endTime.split(':').map(Number);
  const now = new Date();
  const currentMin = now.getHours() * 60 + now.getMinutes();
  const endInMin = endHour * 60 + endMin;
  const minutesRemaining = Math.max(0, endInMin - currentMin);

  return res.status(HTTP_STATUS.OK).json(
    successResponse(HTTP_STATUS.OK, 'Checklist retrieved successfully', {
      submission: {
        _id: submission._id,
        items: submission.submissionItems,
        status: submission.status,
        completionPercentage: submission.completionPercentage,
        allMandatoryCompleted: submission.allMandatoryCompleted,
        completedItemsCount: submission.completedItemsCount,
        submittedAt: submission.submittedAt
      },
      shift: {
        _id: shift._id,
        name: shift.name,
        startTime: shift.startTime,
        endTime: shift.endTime,
        duration: shift.duration
      },
      station: {
        _id: shift.station._id,
        name: shift.station.name,
        code: shift.station.code
      },
      minutesRemaining
    })
  );
});

/**
 * Mark checklist item as completed
 * Business Logic:
 * - Validate submission exists and belongs to staff
 * - Validate item exists in submission
 * - Mark item complete with timestamp
 * - Add staff remarks
 * - Return updated completion percentage
 */
const markItemComplete = asyncHandler(async (req, res) => {
  const { submissionId, itemId } = req.params;
  const { remarks } = req.body;
  const staffId = req.user.userId;

  // Find submission
  const submission = await ChecklistSubmission.findById(submissionId);

  if (!submission) {
    throw new AppError('Submission not found', HTTP_STATUS.NOT_FOUND);
  }

  // Verify ownership
  if (submission.staffMember.toString() !== staffId) {
    throw new AppError('Unauthorized: This submission belongs to another staff member', HTTP_STATUS.FORBIDDEN);
  }

  // Check if already submitted/approved
  if (submission.status === 'completed' || submission.status === 'approved') {
    throw new AppError('Cannot modify a completed or approved submission', HTTP_STATUS.CONFLICT);
  }

  // Mark item as complete
  await submission.completeItem(itemId, remarks || '');

  return res.status(HTTP_STATUS.OK).json(
    successResponse(HTTP_STATUS.OK, 'Item marked as complete', {
      itemId,
      completionPercentage: submission.completionPercentage,
      allMandatoryCompleted: submission.allMandatoryCompleted,
      completedItemsCount: submission.completedItemsCount
    })
  );
});

/**
 * Submit checklist for approval
 * Business Rules:
 * - All mandatory items must be completed
 * - Submission must be within shift end time (warning if after)
 * - Can only submit once per shift
 * - Status changes to pending_approval
 */
const submitChecklist = asyncHandler(async (req, res) => {
  const { submissionId } = req.params;
  const { remarks } = req.body;
  const staffId = req.user.userId;

  // Find submission with shift details
  const submission = await ChecklistSubmission.findById(submissionId)
    .populate('shift')
    .populate('staffMember', 'name email');

  if (!submission) {
    throw new AppError('Submission not found', HTTP_STATUS.NOT_FOUND);
  }

  // Verify ownership
  if (submission.staffMember._id.toString() !== staffId) {
    throw new AppError('Unauthorized: Cannot submit another staff member\'s submission', HTTP_STATUS.FORBIDDEN);
  }

  // Check if already submitted
  if (submission.status === 'pending_approval' || submission.status === 'approved' || submission.status === 'completed') {
    throw new AppError('This checklist has already been submitted', HTTP_STATUS.CONFLICT);
  }

  // Validate all mandatory items are completed
  if (!submission.allMandatoryCompleted) {
    return res.status(HTTP_STATUS.UNPROCESSABLE_ENTITY).json(
      errorResponse(HTTP_STATUS.UNPROCESSABLE_ENTITY, 'Cannot submit: All mandatory items must be completed', {
        mandatoryItemCount: submission.mandatoryItemCount,
        completedMandatoryCount: submission.submissionItems.filter(
          item => item.isMandatory && item.isCompleted
        ).length
      })
    );
  }

  // Check if submission is within shift time
  const [endHour, endMin] = submission.shift.endTime.split(':').map(Number);
  const now = new Date();
  const currentMin = now.getHours() * 60 + now.getMinutes();
  const endInMin = endHour * 60 + endMin;
  const withinTime = currentMin <= endInMin;

  // Submit checklist
  await submission.submitChecklist({
    remarks: remarks || '',
    withinShiftTime: withinTime
  });

  // Return response
  const responseData = {
    submissionId: submission._id,
    status: 'pending_approval',
    submittedBy: submission.staffMember.name,
    submittedAt: submission.submittedAt,
    completionPercentage: submission.completionPercentage
  };

  if (!withinTime) {
    return res.status(HTTP_STATUS.ACCEPTED).json({
      success: true,
      statusCode: HTTP_STATUS.ACCEPTED,
      message: 'Checklist submitted after shift end time - pending supervisor review',
      warning: 'Submission is outside regular shift hours',
      data: responseData
    });
  }

  return res.status(HTTP_STATUS.OK).json(
    successResponse(HTTP_STATUS.OK, 'Checklist submitted successfully for approval', responseData)
  );
});

module.exports = {
  getAssignedChecklist,
  markItemComplete,
  submitChecklist
};
