/**
 * Password Utility Functions
 * Password hashing and comparison using bcryptjs
 */

const bcrypt = require('bcryptjs');
const config = require('../config/env');

/**
 * Hash password with bcryptjs
 * @param {string} plainPassword - Plain text password
 * @returns {Promise<string>} Hashed password
 * 
 * Security Notes:
 * - Uses salt rounds from config (default 10)
 * - Each salt round adds 2^n difficulty
 * - 10 rounds = ~100ms hashing time on modern CPU
 * - Should be slow enough to prevent brute force attacks
 */
const hashPassword = async (plainPassword) => {
  try {
    // Generate salt
    const salt = await bcrypt.genSalt(config.BCRYPT_SALT_ROUNDS);
    
    // Hash password with salt
    const hashedPassword = await bcrypt.hash(plainPassword, salt);
    
    return hashedPassword;
  } catch (error) {
    throw new Error(`Error hashing password: ${error.message}`);
  }
};

/**
 * Compare plain password with hashed password
 * @param {string} plainPassword - Plain text password from user
 * @param {string} hashedPassword - Hashed password from database
 * @returns {Promise<boolean>} True if passwords match
 * 
 * Security Notes:
 * - Timing attack resistant (bcrypt uses constant time comparison)
 * - Returns boolean, never reveals why comparison failed
 */
const comparePassword = async (plainPassword, hashedPassword) => {
  if (!plainPassword || typeof plainPassword !== 'string') {
    return false;
  }

  if (!hashedPassword || typeof hashedPassword !== 'string') {
    return false;
  }

  try {
    return await bcrypt.compare(plainPassword, hashedPassword);
  } catch (error) {
    return false;
  }
};

/**
 * Validate password strength
 * @param {string} password - Password to validate
 * @returns {Object} Validation result with score and feedback
 * 
 * Requirements:
 * - Minimum 8 characters (production) / 6 characters (development)
 * - At least one uppercase letter
 * - At least one lowercase letter
 * - At least one number
 * - At least one special character (recommended but not required for MVP)
 */
const validatePasswordStrength = (password) => {
  const minLength = config.isDevelopment() ? 6 : 8;
  const feedback = [];
  let score = 0;

  // Check length
  if (password.length >= minLength) {
    score += 20;
  } else {
    feedback.push(`Password must be at least ${minLength} characters long`);
  }

  // Check for uppercase
  if (/[A-Z]/.test(password)) {
    score += 20;
  } else {
    feedback.push('Password must contain at least one uppercase letter');
  }

  // Check for lowercase
  if (/[a-z]/.test(password)) {
    score += 20;
  } else {
    feedback.push('Password must contain at least one lowercase letter');
  }

  // Check for numbers
  if (/\d/.test(password)) {
    score += 20;
  } else {
    feedback.push('Password must contain at least one number');
  }

  // Check for special characters
  if (/[!@#$%^&*(),.?":{}|<>]/.test(password)) {
    score += 20;
  } else {
    feedback.push('Password should contain at least one special character');
  }

  return {
    isValid: score >= 80, // At least 4 out of 5 checks
    score,
    feedback,
    strength: score >= 100 ? 'strong' : score >= 80 ? 'good' : 'weak',
  };
};

/**
 * Generate random password
 * @param {number} length - Password length (default 12)
 * @returns {string} Generated password
 */
const generateRandomPassword = (length = 12) => {
  const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789!@#$%^&*';
  let password = '';
  for (let i = 0; i < length; i++) {
    password += chars.charAt(Math.floor(Math.random() * chars.length));
  }
  return password;
};

module.exports = {
  hashPassword,
  comparePassword,
  validatePasswordStrength,
  generateRandomPassword,
};
