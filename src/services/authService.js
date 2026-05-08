/**
 * Authentication Service
 * Handles business logic for authentication
 * - User registration
 * - User login
 * - Password validation
 * - Token management
 */

const User = require('../models/User');
const {
  hashPassword,
  comparePassword,
  validatePasswordStrength,
} = require('../utils/passwordUtils');
const { generateTokenPair } = require('../utils/tokenUtils');
const {
  AuthenticationError,
  ValidationError,
  ConflictError,
} = require('../errors/AppError');
const { ROLES } = require('../constants');

/**
 * Register new user
 * @param {Object} data - Registration data
 * @returns {Promise<Object>} User and tokens
 * 
 * Business Logic:
 * - Validate email doesn't exist
 * - Validate password strength
 * - Hash password
 * - Create user with default role (staff)
 * - Return user profile + tokens
 */
const registerUser = async (data) => {
  const { name, email, password, role = ROLES.STAFF, phone } = data;

  // Validate input
  if (!name || !email || !password) {
    throw new ValidationError('Name, email, and password are required');
  }

  // Check if email already exists
  const existingUser = await User.findOne({ email: email.toLowerCase() });
  if (existingUser) {
    throw new ConflictError('Email already registered');
  }

  // Validate password strength
  const passwordValidation = validatePasswordStrength(password);
  if (!passwordValidation.isValid) {
    throw new ValidationError('Password does not meet requirements', {
      password: passwordValidation.feedback.join('; '),
    });
  }

  // Validate role if provided
  if (role && !Object.values(ROLES).includes(role)) {
    throw new ValidationError('Invalid role', {
      role: `Role must be one of: ${Object.values(ROLES).join(', ')}`,
    });
  }

  try {
    // Create new user
    const user = new User({
      name,
      email: email.toLowerCase(),
      password, // Will be hashed by pre-save hook
      role,
      phone: phone || null,
      isActive: true,
    });

    // Save to database (triggers password hashing)
    await user.save();

    // Generate tokens
    const tokenPayload = {
      userId: user._id,
      email: user.email,
      name: user.name,
      role: user.role,
    };
    const { accessToken, refreshToken } = generateTokenPair(tokenPayload);

    // Return user profile without sensitive data
    const userProfile = user.toProfile();

    return {
      user: userProfile,
      accessToken,
      refreshToken,
      message: 'Registration successful',
    };
  } catch (error) {
    // Handle duplicate key errors
    if (error.code === 11000) {
      const field = Object.keys(error.keyPattern)[0];
      throw new ConflictError(`${field} already exists`);
    }
    throw error;
  }
};

/**
 * Login user
 * @param {Object} data - Login credentials
 * @returns {Promise<Object>} User and tokens
 * 
 * Business Logic:
 * - Find user by email
 * - Compare passwords
 * - Check if account is locked
 * - Track login attempts
 * - Generate new tokens
 * - Update last login time
 */
const loginUser = async (data) => {
  const { email, password } = data;

  // Validate input
  if (!email || !password) {
    throw new AuthenticationError('Email and password are required');
  }

  try {
    // Find user by email with password field (normally hidden)
    const user = await User.findByEmailWithPassword(email.toLowerCase());

    if (!user) {
      // Don't reveal whether email exists (security best practice)
      throw new AuthenticationError('Invalid email or password');
    }

    // Check if account is locked
    if (user.isLocked) {
      const lockedMinutes = Math.ceil(
        (user.lockUntil - new Date()) / 1000 / 60
      );
      throw new AuthenticationError(
        `Account locked. Try again in ${lockedMinutes} minutes`
      );
    }

    // Verify password
    const isPasswordValid = await user.comparePassword(password);

    if (!isPasswordValid) {
      // Increment login attempts
      await user.incLoginAttempts();
      throw new AuthenticationError('Invalid email or password');
    }

    // Check if account is active
    if (!user.isActive) {
      throw new AuthenticationError('Account is deactivated');
    }

    // Reset login attempts on successful login
    await user.resetLoginAttempts();

    // Generate tokens
    const tokenPayload = {
      userId: user._id,
      email: user.email,
      name: user.name,
      role: user.role,
    };
    const { accessToken, refreshToken } = generateTokenPair(tokenPayload);

    // Return user profile without password
    const userProfile = user.toProfile();

    return {
      user: userProfile,
      accessToken,
      refreshToken,
      message: 'Login successful',
    };
  } catch (error) {
    throw error;
  }
};

/**
 * Logout user
 * @param {string} userId - User ID
 * @returns {Promise<Object>} Success message
 * 
 * Note: With JWT, logout is handled client-side by removing token
 * This function can be extended in future for token blacklisting with Redis
 */
const logoutUser = async (userId) => {
  // In production with token blacklisting:
  // 1. Add token to Redis blacklist
  // 2. Set expiry = JWT expiry time
  // 3. On every request, check if token is in blacklist

  // For now, logout is client-side only
  return {
    message: 'Logout successful',
  };
};

/**
 * Refresh token
 * @param {string} refreshToken - Refresh token
 * @returns {Promise<Object>} New access token
 * 
 * Workflow:
 * - Verify refresh token signature
 * - Extract user ID from token
 * - Generate new access token
 * - Return new token (optional: return new refresh token)
 */
const refreshAccessToken = async (refreshToken) => {
  if (!refreshToken) {
    throw new AuthenticationError('Refresh token is required');
  }

  try {
    const { verifyToken } = require('../utils/tokenUtils');
    const decoded = verifyToken(refreshToken);

    // Find user to verify still exists and is active
    const user = await User.findById(decoded.userId);

    if (!user || !user.isActive) {
      throw new AuthenticationError('User not found or account deactivated');
    }

    // Generate new access token
    const tokenPayload = {
      userId: user._id,
      email: user.email,
      name: user.name,
      role: user.role,
    };
    const { generateAccessToken } = require('../utils/tokenUtils');
    const newAccessToken = generateAccessToken(tokenPayload);

    return {
      accessToken: newAccessToken,
      message: 'Token refreshed successfully',
    };
  } catch (error) {
    throw new AuthenticationError('Invalid refresh token');
  }
};

/**
 * Validate user credentials
 * @param {Object} data - Credentials to validate
 * @returns {Promise<boolean>} Is valid
 */
const validateCredentials = async (data) => {
  const { email, password } = data;

  if (!email || !password) {
    return false;
  }

  const user = await User.findByEmailWithPassword(email.toLowerCase());
  if (!user) {
    return false;
  }

  return comparePassword(password, user.password);
};

/**
 * Change user password
 * @param {string} userId - User ID
 * @param {string} oldPassword - Current password
 * @param {string} newPassword - New password
 * @returns {Promise<Object>} Success message
 */
const changePassword = async (userId, oldPassword, newPassword) => {
  if (!oldPassword || !newPassword) {
    throw new ValidationError('Both old and new passwords are required');
  }

  // Find user with password
  const user = await User.findById(userId).select('+password');

  if (!user) {
    throw new ValidationError('User not found');
  }

  // Verify old password
  const isPasswordValid = await user.comparePassword(oldPassword);

  if (!isPasswordValid) {
    throw new AuthenticationError('Current password is incorrect');
  }

  // Validate new password
  const passwordValidation = validatePasswordStrength(newPassword);

  if (!passwordValidation.isValid) {
    throw new ValidationError('New password does not meet requirements', {
      password: passwordValidation.feedback.join('; '),
    });
  }

  // Update password
  user.password = newPassword; // Will be hashed by pre-save hook
  await user.save();

  return {
    message: 'Password changed successfully',
  };
};

/**
 * Verify user email (for email verification flow)
 * @param {string} userId - User ID
 * @param {string} verificationCode - Verification code
 * @returns {Promise<Object>} Success message
 */
const verifyEmail = async (userId, verificationCode) => {
  // This is a placeholder for email verification
  // In production, would:
  // 1. Generate verification code on registration
  // 2. Send via email
  // 3. Verify code matches and hasn't expired
  // 4. Mark user.emailVerified = true

  const user = await User.findById(userId);

  if (!user) {
    throw new ValidationError('User not found');
  }

  // For MVP, skip email verification
  user.emailVerified = true;
  await user.save();

  return {
    message: 'Email verified successfully',
  };
};

/**
 * Get user profile
 * @param {string} userId - User ID
 * @returns {Promise<Object>} User profile
 */
const getUserProfile = async (userId) => {
  const user = await User.findById(userId)
    .populate('assignedStation', 'name code')
    .populate('supervisor', 'name email role');

  if (!user) {
    throw new ValidationError('User not found');
  }

  return user.toProfile();
};

module.exports = {
  registerUser,
  loginUser,
  logoutUser,
  refreshAccessToken,
  validateCredentials,
  changePassword,
  verifyEmail,
  getUserProfile,
};
