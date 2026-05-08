/**
 * Admin Routes
 * Protected routes for admin operations only
 */

const express = require('express');
const adminController = require('../controllers/adminController');
const { authMiddleware } = require('../middleware/authMiddleware');
const { roleMiddleware } = require('../middleware/roleMiddleware');
const { ROLES } = require('../constants');

const router = express.Router();

// All admin routes require authentication and admin role
router.use(authMiddleware);
router.use(roleMiddleware(ROLES.ADMIN));

/**
 * STATION ENDPOINTS
 */

// Create station
router.post('/stations', adminController.createStation);

// Get all stations
router.get('/stations', adminController.getAllStations);

// Update station
router.put('/stations/:id', adminController.updateStation);

// Delete station
router.delete('/stations/:id', adminController.deleteStation);

/**
 * CHECKLIST TEMPLATE ENDPOINTS
 */

// Create template
router.post('/templates', adminController.createTemplate);

// Get all templates
router.get('/templates', adminController.getAllTemplates);

/**
 * USER MANAGEMENT ENDPOINTS
 */

// Create user
router.post('/users', adminController.createUser);

// Get all users
router.get('/users', adminController.getAllUsers);

/**
 * SHIFT MANAGEMENT ENDPOINTS
 */

// Create shift
router.post('/shifts', adminController.createShift);

// Get all shifts
router.get('/shifts', adminController.getAllShifts);

module.exports = router;
