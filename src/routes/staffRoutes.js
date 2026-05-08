const express = require('express');
const staffController = require('../controllers/staffController');
const { authMiddleware } = require('../middleware/authMiddleware');
const { roleMiddleware } = require('../middleware/roleMiddleware');
const { ROLES } = require('../constants');

const router = express.Router();

// All staff routes require authentication and staff role
router.use(authMiddleware);
router.use(roleMiddleware(ROLES.STAFF));

/**
 * GET /api/staff/my-checklist
 * Get assigned checklist for current shift
 * Returns: Checklist submission, shift details, station info, minutes remaining
 */
router.get('/my-checklist', staffController.getAssignedChecklist);

/**
 * PUT /api/staff/checklist/:submissionId/item/:itemId
 * Mark specific checklist item as completed
 * Body: { remarks: string }
 * Returns: Updated completion percentage, mandatory items status
 */
router.put('/checklist/:submissionId/item/:itemId', staffController.markItemComplete);

/**
 * POST /api/staff/checklist/:submissionId/submit
 * Submit completed checklist for supervisor approval
 * Business Rules:
 * - All mandatory items must be completed
 * - Can be submitted within or after shift time (warning if after)
 * Body: { remarks: string }
 * Returns: Submission status, timestamp, completion percentage
 */
router.post('/checklist/:submissionId/submit', staffController.submitChecklist);

module.exports = router;
