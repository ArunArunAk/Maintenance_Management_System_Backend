/**
 * Authentication Middleware
 * Verifies JWT tokens and populates req.user
 */

const { extractTokenFromHeader, verifyToken } = require('../utils/tokenUtils');
const { AuthenticationError } = require('../errors/AppError');

/**
 * Auth Middleware - Verify JWT Token
 * 
 * Checks for Authorization header with Bearer token
 * Verifies token signature and expiry
 * Populates req.user with decoded token data
 * 
 * @param {Object} req - Express request object
 * @param {Object} res - Express response object
 * @param {Function} next - Express next middleware
 */
const authMiddleware = (req, res, next) => {
  try {
    // Extract token from Authorization header
    const token = extractTokenFromHeader(req.headers.authorization);

    if (!token) {
      throw new AuthenticationError('No token provided. Please include Authorization header with Bearer token');
    }

    // Verify token
    const decoded = verifyToken(token);

    // Attach user data to request
    req.user = decoded;
    req.token = token;

    next();
  } catch (error) {
    const statusCode = error.statusCode || 401;
    const message = error.message || 'Authentication failed';

    res.status(statusCode).json({
      success: false,
      statusCode,
      message,
      timestamp: new Date().toISOString(),
    });
  }
};

/**
 * Optional Auth Middleware - Verify JWT Token (if provided)
 * 
 * Does not throw error if no token is provided
 * Useful for public endpoints with optional user data
 * 
 * @param {Object} req - Express request object
 * @param {Object} res - Express response object
 * @param {Function} next - Express next middleware
 */
const optionalAuthMiddleware = (req, res, next) => {
  try {
    const token = extractTokenFromHeader(req.headers.authorization);

    if (token) {
      const decoded = verifyToken(token);
      req.user = decoded;
      req.token = token;
    }

    next();
  } catch (error) {
    // Silently fail and continue
    next();
  }
};

module.exports = {
  authMiddleware,
  optionalAuthMiddleware,
};
