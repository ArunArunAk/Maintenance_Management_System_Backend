/**
 * Role-Based Authorization Middleware
 * Checks user roles for protected endpoints
 */

const { ROLES } = require('../constants');
const { AuthorizationError } = require('../errors/AppError');

/**
 * Create role-based authorization middleware
 * Restricts access to users with specific roles
 * 
 * Usage:
 * router.post('/admin/stations', roleMiddleware(ROLES.ADMIN), controller.createStation);
 * 
 * @param {...string} allowedRoles - Role(s) allowed to access endpoint
 * @returns {Function} Middleware function
 * 
 * Example:
 * - Single role: roleMiddleware(ROLES.ADMIN)
 * - Multiple roles: roleMiddleware(ROLES.ADMIN, ROLES.SUPERVISOR)
 */
const roleMiddleware = (...allowedRoles) => {
  return (req, res, next) => {
    try {
      // Check if user is authenticated
      if (!req.user) {
        throw new AuthorizationError('User not authenticated');
      }

      // Check if user's role is in allowed roles
      if (!allowedRoles.includes(req.user.role)) {
        throw new AuthorizationError(
          `Access denied. This endpoint requires one of these roles: ${allowedRoles.join(', ')}`
        );
      }

      next();
    } catch (error) {
      const statusCode = error.statusCode || 403;
      const message = error.message || 'Authorization failed';

      res.status(statusCode).json({
        success: false,
        statusCode,
        message,
        timestamp: new Date().toISOString(),
      });
    }
  };
};

/**
 * Create role-based access control with resource ownership check
 * 
 * For endpoints where users can only access their own data
 * 
 * @param {...string} allowedRoles - Role(s) allowed
 * @returns {Function} Middleware function
 * 
 * Example:
 * router.get('/staff/my-checklist/:id', ownershipMiddleware(ROLES.STAFF), controller.getMyChecklist);
 */
const ownershipMiddleware = (...allowedRoles) => {
  return (req, res, next) => {
    try {
      if (!req.user) {
        throw new AuthorizationError('User not authenticated');
      }

      if (!allowedRoles.includes(req.user.role)) {
        throw new AuthorizationError(
          `Access denied. This endpoint requires one of these roles: ${allowedRoles.join(', ')}`
        );
      }

      // For staff, check if they're accessing their own data
      if (req.user.role === ROLES.STAFF) {
        const userId = req.params.userId || req.body.userId;
        if (userId && userId !== req.user.userId) {
          throw new AuthorizationError('You can only access your own data');
        }
      }

      next();
    } catch (error) {
      const statusCode = error.statusCode || 403;
      const message = error.message || 'Authorization failed';

      res.status(statusCode).json({
        success: false,
        statusCode,
        message,
        timestamp: new Date().toISOString(),
      });
    }
  };
};

module.exports = {
  roleMiddleware,
  ownershipMiddleware,
};
