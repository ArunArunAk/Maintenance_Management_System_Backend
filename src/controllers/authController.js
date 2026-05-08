/**
 * Authentication Controller
 * Handles HTTP requests for authentication endpoints
 * - Validates request data
 * - Calls service methods
 * - Formats and returns responses
 */

const {
  registerUser,
  loginUser,
  logoutUser,
  refreshAccessToken,
  changePassword,
  getUserProfile,
} = require('../services/authService');
const { successResponse, errorResponse } = require('../utils/responseFormatter');
const { HTTP_STATUS } = require('../constants');
const { asyncHandler } = require('../middleware/errorHandler');
const { ValidationError } = require('../errors/AppError');

/**
 * POST /api/auth/register
 * Register new user
 * 
 * Request Body:
 * {
 *   "name": "John Doe",
 *   "email": "john@example.com",
 *   "password": "Secure@Pass123",
 *   "role": "staff", // optional, defaults to staff
 *   "phone": "+1234567890"
 * }
 * 
 * Response (201):
 * {
 *   "success": true,
 *   "statusCode": 201,
 *   "message": "Registration successful",
 *   "data": {
 *     "user": { id, name, email, role, ... },
 *     "accessToken": "eyJhbGc...",
 *     "refreshToken": "eyJhbGc..."
 *   }
 * }
 */
const register = asyncHandler(async (req, res) => {
  const { name, email, password, role, phone } = req.body;

  // Validate required fields
  if (!name || !email || !password) {
    throw new ValidationError('Name, email, and password are required', {
      name: !name ? 'Required' : undefined,
      email: !email ? 'Required' : undefined,
      password: !password ? 'Required' : undefined,
    });
  }

  // Validate email format
  const emailRegex = /^[\w-\.]+@([\w-]+\.)+[\w-]{2,4}$/;
  if (!emailRegex.test(email)) {
    throw new ValidationError('Invalid email format', {
      email: 'Please provide valid email',
    });
  }

  // Call service
  const result = await registerUser({
    name: name.trim(),
    email: email.trim().toLowerCase(),
    password,
    role,
    phone: phone?.trim(),
  });

  // Return response
  res.status(HTTP_STATUS.CREATED).json(
    successResponse(HTTP_STATUS.CREATED, result.message, {
      user: result.user,
      accessToken: result.accessToken,
      refreshToken: result.refreshToken,
    })
  );
});

/**
 * POST /api/auth/login
 * Login user and return tokens
 * 
 * Request Body:
 * {
 *   "email": "john@example.com",
 *   "password": "Secure@Pass123"
 * }
 * 
 * Response (200):
 * {
 *   "success": true,
 *   "statusCode": 200,
 *   "message": "Login successful",
 *   "data": {
 *     "user": { id, name, email, role, ... },
 *     "accessToken": "eyJhbGc...",
 *     "refreshToken": "eyJhbGc...",
 *     "expiresIn": "48h"
 *   }
 * }
 * 
 * Errors:
 * - 401: Invalid credentials
 * - 401: Account locked (after 5 failed attempts)
 * - 401: Account deactivated
 */
const login = asyncHandler(async (req, res) => {
  const { email, password } = req.body;

  // Validate input
  if (!email || !password) {
    throw new ValidationError('Email and password are required', {
      email: !email ? 'Required' : undefined,
      password: !password ? 'Required' : undefined,
    });
  }

  // Call service
  const result = await loginUser({
    email: email.trim().toLowerCase(),
    password,
  });

  // Return response with token info
  res.status(HTTP_STATUS.OK).json(
    successResponse(HTTP_STATUS.OK, result.message, {
      user: result.user,
      accessToken: result.accessToken,
      refreshToken: result.refreshToken,
      expiresIn: '48h',
    })
  );
});

/**
 * POST /api/auth/logout
 * Logout current user
 * 
 * Note: Actual logout happens on client by removing tokens
 * This endpoint can be used for server-side token blacklisting in future
 * 
 * Response (200):
 * {
 *   "success": true,
 *   "message": "Logout successful"
 * }
 */
const logout = asyncHandler(async (req, res) => {
  const userId = req.user.userId;

  // Call service
  const result = await logoutUser(userId);

  // Return response
  res.status(HTTP_STATUS.OK).json(
    successResponse(HTTP_STATUS.OK, result.message)
  );
});

/**
 * POST /api/auth/refresh-token
 * Refresh access token using refresh token
 * 
 * Request Body:
 * {
 *   "refreshToken": "eyJhbGc..."
 * }
 * 
 * Response (200):
 * {
 *   "success": true,
 *   "message": "Token refreshed successfully",
 *   "data": {
 *     "accessToken": "eyJhbGc...",
 *     "expiresIn": "48h"
 *   }
 * }
 * 
 * Errors:
 * - 401: Invalid refresh token
 * - 401: Token expired
 */
const refreshToken = asyncHandler(async (req, res) => {
  const { refreshToken: token } = req.body;

  // Validate input
  if (!token) {
    throw new ValidationError('Refresh token is required', {
      refreshToken: 'Required',
    });
  }

  // Call service
  const result = await refreshAccessToken(token);

  // Return response
  res.status(HTTP_STATUS.OK).json(
    successResponse(HTTP_STATUS.OK, result.message, {
      accessToken: result.accessToken,
      expiresIn: '48h',
    })
  );
});

/**
 * POST /api/auth/change-password
 * Change user's password
 * Requires: Authentication
 * 
 * Request Body:
 * {
 *   "oldPassword": "Current@Pass123",
 *   "newPassword": "NewPass@123"
 * }
 * 
 * Response (200):
 * {
 *   "success": true,
 *   "message": "Password changed successfully"
 * }
 * 
 * Errors:
 * - 401: Current password incorrect
 * - 422: New password doesn't meet requirements
 */
const changeUserPassword = asyncHandler(async (req, res) => {
  const userId = req.user.userId;
  const { oldPassword, newPassword } = req.body;

  // Validate input
  if (!oldPassword || !newPassword) {
    throw new ValidationError('Old and new passwords are required', {
      oldPassword: !oldPassword ? 'Required' : undefined,
      newPassword: !newPassword ? 'Required' : undefined,
    });
  }

  if (oldPassword === newPassword) {
    throw new ValidationError('New password must be different from current password');
  }

  // Call service
  const result = await changePassword(userId, oldPassword, newPassword);

  // Return response
  res.status(HTTP_STATUS.OK).json(
    successResponse(HTTP_STATUS.OK, result.message)
  );
});

/**
 * GET /api/auth/me
 * Get current user profile
 * Requires: Authentication
 * 
 * Response (200):
 * {
 *   "success": true,
 *   "message": "User profile retrieved",
 *   "data": {
 *     "_id": "...",
 *     "name": "John Doe",
 *     "email": "john@example.com",
 *     "role": "staff",
 *     "isActive": true,
 *     ...
 *   }
 * }
 */
const getProfile = asyncHandler(async (req, res) => {
  const userId = req.user.userId;

  // Call service
  const user = await getUserProfile(userId);

  // Return response
  res.status(HTTP_STATUS.OK).json(
    successResponse(HTTP_STATUS.OK, 'User profile retrieved', user)
  );
});

/**
 * POST /api/auth/verify-token
 * Verify if current token is valid
 * Requires: Authentication
 * 
 * Response (200):
 * {
 *   "success": true,
 *   "message": "Token is valid",
 *   "data": {
 *     "user": { userId, email, name, role }
 *   }
 * }
 */
const verifyTokenEndpoint = asyncHandler(async (req, res) => {
  // If auth middleware passed, token is valid
  const userData = {
    userId: req.user.userId,
    email: req.user.email,
    name: req.user.name,
    role: req.user.role,
  };

  res.status(HTTP_STATUS.OK).json(
    successResponse(HTTP_STATUS.OK, 'Token is valid', userData)
  );
});

module.exports = {
  register,
  login,
  logout,
  refreshToken,
  changeUserPassword,
  getProfile,
  verifyTokenEndpoint,
};
