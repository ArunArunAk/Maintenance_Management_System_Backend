/**
 * Global Error Handler Middleware
 * Catches all errors and returns formatted responses
 */

const { AppError, ValidationError } = require('../errors/AppError');
const { HTTP_STATUS } = require('../constants');

/**
 * Error handling middleware
 * Should be registered as the last middleware in Express
 * 
 * Handles:
 * - Custom AppError instances
 * - Mongoose validation errors
 * - JWT errors
 * - Generic JavaScript errors
 * - Unhandled errors
 * 
 * @param {Error} error - Error object
 * @param {Object} req - Express request object
 * @param {Object} res - Express response object
 * @param {Function} next - Express next middleware (not used)
 */
const errorHandler = (error, req, res, next) => {
  // Set default values
  let statusCode = HTTP_STATUS.INTERNAL_SERVER_ERROR;
  let message = 'Internal server error';
  let errors = null;

  // Log error for debugging
  console.error('❌ Error occurred:');
  console.error(`   Type: ${error.constructor.name}`);
  console.error(`   Message: ${error.message}`);
  if (process.env.NODE_ENV === 'development') {
    console.error(`   Stack: ${error.stack}`);
  }

  // Handle custom AppError instances
  if (error instanceof AppError) {
    statusCode = error.statusCode;
    message = error.message;
    errors = error.errors || null;
  }
  // Handle Mongoose validation errors
  else if (error.name === 'ValidationError' && error.errors) {
    statusCode = HTTP_STATUS.UNPROCESSABLE_ENTITY;
    message = 'Validation failed';
    errors = {};

    // Extract field-level errors
    Object.keys(error.errors).forEach((field) => {
      errors[field] = error.errors[field].message;
    });
  }
  // Handle Mongoose duplicate key errors
  else if (error.code === 11000) {
    statusCode = HTTP_STATUS.CONFLICT;
    message = 'Duplicate entry';
    const field = Object.keys(error.keyPattern)[0];
    errors = {
      [field]: `${field} already exists`,
    };
  }
  // Handle JWT errors
  else if (error.name === 'JsonWebTokenError') {
    statusCode = HTTP_STATUS.UNAUTHORIZED;
    message = 'Invalid token';
  }
  else if (error.name === 'TokenExpiredError') {
    statusCode = HTTP_STATUS.UNAUTHORIZED;
    message = 'Token has expired';
  }
  // Handle generic errors with statusCode property
  else if (error.statusCode) {
    statusCode = error.statusCode;
    message = error.message;
  }

  // Send error response
  res.status(statusCode).json({
    success: false,
    statusCode,
    message,
    ...(errors && { errors }),
    ...(process.env.NODE_ENV === 'development' && { 
      errorType: error.constructor.name,
      stack: error.stack,
    }),
    timestamp: new Date().toISOString(),
  });
};

/**
 * 404 Not Found Handler
 * Catches requests to undefined routes
 * 
 * @param {Object} req - Express request object
 * @param {Object} res - Express response object
 * @param {Function} next - Express next middleware
 */
const notFoundHandler = (req, res, next) => {
  const message = `${req.method} ${req.originalUrl} - Route not found`;
  
  res.status(HTTP_STATUS.NOT_FOUND).json({
    success: false,
    statusCode: HTTP_STATUS.NOT_FOUND,
    message: 'Endpoint not found',
    path: req.originalUrl,
    method: req.method,
    timestamp: new Date().toISOString(),
  });
};

/**
 * Async Error Wrapper
 * Wraps async route handlers to catch errors
 * 
 * Usage:
 * router.get('/route', asyncHandler(async (req, res) => {
 *   // async code here
 * }));
 * 
 * @param {Function} fn - Async function to wrap
 * @returns {Function} Wrapped function
 */
const asyncHandler = (fn) => (req, res, next) => {
  Promise.resolve(fn(req, res, next)).catch(next);
};

module.exports = {
  errorHandler,
  notFoundHandler,
  asyncHandler,
};
