/**
 * Response Formatting Utility
 * Standardized API response format
 */

/**
 * Format successful response
 * @param {number} statusCode - HTTP status code
 * @param {string} message - Success message
 * @param {*} data - Response data
 * @returns {Object} Formatted response
 */
const successResponse = (statusCode, message, data = null) => {
  return {
    success: true,
    statusCode,
    message,
    ...(data !== null && { data }),
    timestamp: new Date().toISOString(),
  };
};

/**
 * Format error response
 * @param {number} statusCode - HTTP status code
 * @param {string} message - Error message
 * @param {*} errors - Error details
 * @returns {Object} Formatted response
 */
const errorResponse = (statusCode, message, errors = null) => {
  return {
    success: false,
    statusCode,
    message,
    ...(errors && { errors }),
    timestamp: new Date().toISOString(),
  };
};

/**
 * Send paginated response
 * @param {number} statusCode - HTTP status code
 * @param {string} message - Success message
 * @param {Array} data - Array of items
 * @param {number} page - Current page
 * @param {number} limit - Items per page
 * @param {number} total - Total items count
 * @returns {Object} Paginated response
 */
const paginatedResponse = (statusCode, message, data, page, limit, total) => {
  return {
    success: true,
    statusCode,
    message,
    data,
    pagination: {
      page: parseInt(page),
      limit: parseInt(limit),
      total,
      pages: Math.ceil(total / limit),
      hasMore: page * limit < total,
    },
    timestamp: new Date().toISOString(),
  };
};

module.exports = {
  successResponse,
  errorResponse,
  paginatedResponse,
};
