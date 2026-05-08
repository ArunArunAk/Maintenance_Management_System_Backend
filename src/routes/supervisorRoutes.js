const express = require('express');
const supervisorController = require('../controllers/supervisorController');
const { authMiddleware } = require('../middleware/authMiddleware');
const { roleMiddleware } = require('../middleware/roleMiddleware');
const { ROLES } = require('../constants');

const router = express.Router();

// All supervisor routes require authentication and supervisor role
router.use(authMiddleware);
router.use(roleMiddleware(ROLES.SUPERVISOR));

/**
 * GET /api/supervisor/pending
 * Get all pending submissions for review
 * Query Params: page, limit, status
 * Returns: List of pending submissions with staff/station info
 */
router.get('/pending', supervisorController.getPendingSubmissions);

/**
 * POST /api/supervisor/submissions/:submissionId/approve
 * Approve a completed checklist
 * Business Rules:
 * - All mandatory items must be complete
 * - Supervisor sets quality score (0-100)
 * - Adds approval remarks
 * Body: { remarks: string, qualityScore: number }
 * Returns: Approval confirmation with quality score
 */
router.post('/submissions/:submissionId/approve', supervisorController.approveChecklist);

/**
 * POST /api/supervisor/submissions/:submissionId/reject
 * Reject a submission for corrections
 * Business Logic:
 * - Staff member can resubmit
 * - Tracks rejection reason for audit trail
 * - Increments resubmission counter
 * Body: { rejectionReason: string, remarks: string }
 * Returns: Rejection confirmation and reason
 */
router.post('/submissions/:submissionId/reject', supervisorController.rejectChecklist);

/**
 * GET /api/supervisor/history
 * Get historical submissions (approved, rejected, completed, abandoned)
 * Query Params: staffMemberId, stationId, startDate, endDate, page, limit
 * Returns: Submission history with statistics and quality trends
 */
router.get('/history', supervisorController.getSubmissionHistory);

module.exports = router;
