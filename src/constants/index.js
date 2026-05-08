/**
 * Application Constants
 * Centralized constants for the application
 */

// User Roles
const ROLES = {
  ADMIN: 'admin',
  STAFF: 'staff',
  SUPERVISOR: 'supervisor',
};

// Submission Status
const SUBMISSION_STATUS = {
  PENDING_APPROVAL: 'pending_approval',
  APPROVED: 'approved',
  REJECTED: 'rejected',
  COMPLETED: 'completed',
  ABANDONED: 'abandoned',
};

// HTTP Status Codes
const HTTP_STATUS = {
  OK: 200,
  CREATED: 201,
  BAD_REQUEST: 400,
  UNAUTHORIZED: 401,
  FORBIDDEN: 403,
  NOT_FOUND: 404,
  CONFLICT: 409,
  UNPROCESSABLE_ENTITY: 422,
  INTERNAL_SERVER_ERROR: 500,
};

// Error Messages
const ERROR_MESSAGES = {
  // Authentication
  INVALID_CREDENTIALS: 'Invalid email or password',
  USER_NOT_FOUND: 'User not found',
  EMAIL_ALREADY_EXISTS: 'Email already exists',
  TOKEN_EXPIRED: 'Token has expired',
  INVALID_TOKEN: 'Invalid token',
  UNAUTHORIZED: 'Unauthorized access',
  FORBIDDEN: 'Forbidden: You do not have permission to access this resource',

  // Validation
  VALIDATION_FAILED: 'Validation failed',
  INVALID_EMAIL: 'Invalid email format',
  PASSWORD_TOO_WEAK: 'Password must be at least 6 characters',
  MISSING_REQUIRED_FIELDS: 'Missing required fields',

  // Business Logic
  CHECKLIST_ALREADY_SUBMITTED: 'Checklist has already been submitted',
  SHIFT_EXPIRED: 'Cannot submit checklist after shift end time',
  INCOMPLETE_MANDATORY_ITEMS: 'All mandatory items must be completed',
  STATION_NOT_FOUND: 'Station not found',
  TEMPLATE_NOT_FOUND: 'Checklist template not found',
  SHIFT_NOT_FOUND: 'Shift not found',
  SUBMISSION_NOT_FOUND: 'Submission not found',
  CANNOT_MODIFY_APPROVED: 'Cannot modify approved submissions',

  // Server
  INTERNAL_SERVER_ERROR: 'Internal server error',
  DATABASE_ERROR: 'Database operation failed',
  EXTERNAL_API_ERROR: 'External API request failed',
};

// Success Messages
const SUCCESS_MESSAGES = {
  LOGIN_SUCCESS: 'Login successful',
  LOGOUT_SUCCESS: 'Logout successful',
  REGISTRATION_SUCCESS: 'Registration successful',
  CHECKLIST_SUBMITTED: 'Checklist submitted successfully',
  CHECKLIST_APPROVED: 'Checklist approved successfully',
  CHECKLIST_REJECTED: 'Checklist rejected successfully',
  STATION_CREATED: 'Station created successfully',
  TEMPLATE_CREATED: 'Template created successfully',
  USER_CREATED: 'User created successfully',
  SHIFT_CREATED: 'Shift created successfully',
};

module.exports = {
  ROLES,
  SUBMISSION_STATUS,
  HTTP_STATUS,
  ERROR_MESSAGES,
  SUCCESS_MESSAGES,
};
