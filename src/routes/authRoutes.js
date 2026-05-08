/**
 * Authentication Routes
 * All authentication-related endpoints
 */

const express = require('express');
const authController = require('../controllers/authController');
const { authMiddleware } = require('../middleware/authMiddleware');

const router = express.Router();

/**
 * Public Routes (No authentication required)
 */

/**
 * POST /api/auth/register
 * Register new user
 */
router.post('/register', authController.register);

/**
 * POST /api/auth/login
 * Login and get JWT tokens
 */
router.post('/login', authController.login);

/**
 * POST /api/auth/refresh-token
 * Refresh access token
 */
router.post('/refresh-token', authController.refreshToken);

/**
 * Protected Routes (Authentication required)
 */

/**
 * GET /api/auth/me
 * Get current user profile
 */
router.get('/me', authMiddleware, authController.getProfile);

/**
 * POST /api/auth/change-password
 * Change user password
 */
router.post('/change-password', authMiddleware, authController.changeUserPassword);

/**
 * POST /api/auth/logout
 * Logout user
 */
router.post('/logout', authMiddleware, authController.logout);

/**
 * POST /api/auth/verify-token
 * Verify current token
 */
router.post('/verify-token', authMiddleware, authController.verifyTokenEndpoint);

module.exports = router;
