/**
 * User Model / Schema
 * Represents users in the system (Admin, Staff, Supervisor)
 */

const mongoose = require('mongoose');
const { ROLES } = require('../constants');
const { hashPassword } = require('../utils/passwordUtils');

const userSchema = new mongoose.Schema(
  {
    // Personal Information
    name: {
      type: String,
      required: [true, 'Name is required'],
      trim: true,
      minlength: [2, 'Name must be at least 2 characters'],
      maxlength: [50, 'Name cannot exceed 50 characters'],
      index: true,
    },

    email: {
      type: String,
      required: [true, 'Email is required'],
      unique: true,
      lowercase: true,
      trim: true,
      match: [
        /^[\w-\.]+@([\w-]+\.)+[\w-]{2,4}$/,
        'Please provide a valid email address',
      ],
      index: true,
    },

    phone: {
      type: String,
      trim: true,
      match: [
        /^[+]?[(]?[0-9]{1,4}[)]?[-\s.]?[(]?[0-9]{1,4}[)]?[-\s.]?[0-9]{1,9}$/,
        'Please provide a valid phone number',
      ],
    },

    // Authentication
    password: {
      type: String,
      required: [true, 'Password is required'],
      minlength: [6, 'Password must be at least 6 characters'],
      select: false, // Don't include password in queries by default
    },

    // Authorization
    role: {
      type: String,
      enum: {
        values: Object.values(ROLES),
        message: `Role must be one of: ${Object.values(ROLES).join(', ')}`,
      },
      required: [true, 'Role is required'],
      default: ROLES.STAFF,
      index: true,
    },

    // Status
    isActive: {
      type: Boolean,
      default: true,
      index: true,
    },

    // Station Assignment (for Staff)
    assignedStation: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Station',
      default: null,
    },

    // Supervisor Reference (for Staff reporting)
    supervisor: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      validate: {
        validator: async function(value) {
          if (!value) return true; // Optional field
          if (this.role !== ROLES.STAFF) return true; // Only staff have supervisors
          const supervisor = await mongoose.model('User').findById(value);
          return supervisor && supervisor.role === ROLES.SUPERVISOR;
        },
        message: 'Supervisor must be a valid user with supervisor role',
      },
    },

    // Metadata
    lastLogin: {
      type: Date,
      default: null,
    },

    loginAttempts: {
      type: Number,
      default: 0,
    },

    lockUntil: {
      type: Date,
      default: null,
    },

    // Additional Fields
    department: {
      type: String,
      trim: true,
    },

    notes: {
      type: String,
      trim: true,
    },
  },
  {
    timestamps: true, // Adds createdAt and updatedAt
  }
);

/**
 * INDEXES
 * For optimal query performance
 */

// Compound index for active users by role
userSchema.index({ isActive: 1, role: 1 });

// Index for email lookups (unique handled separately)
userSchema.index({ email: 1 });

// Index for finding staff by station
userSchema.index({ assignedStation: 1, role: 1 });

/**
 * VIRTUALS
 * Computed properties not stored in database
 */

userSchema.virtual('isLocked').get(function() {
  return !!(this.lockUntil && this.lockUntil > new Date());
});

userSchema.virtual('roleDisplay').get(function() {
  const displayMap = {
    [ROLES.ADMIN]: 'Administrator',
    [ROLES.STAFF]: 'Cleaning Staff',
    [ROLES.SUPERVISOR]: 'Supervisor',
  };
  return displayMap[this.role] || this.role;
});

/**
 * HOOKS / MIDDLEWARE
 * Auto-execute functions at certain lifecycle events
 */

/**
 * Hash password before saving
 * Only hash if password is new or modified
 */
userSchema.pre('save', async function(next) {
  // Only hash password if it's new or modified
  if (!this.isModified('password')) {
    return next();
  }

  try {
    this.password = await hashPassword(this.password);
    next();
  } catch (error) {
    next(error);
  }
});

/**
 * Prevent password from being returned in queries
 * Password should only be accessed explicitly with .select('+password')
 */
userSchema.pre(/^find/, function(next) {
  // Only apply to this schema queries, not population
  if (!this.getOptions().select) {
    this.select('-password');
  }
  next();
});

/**
 * INSTANCE METHODS
 * Methods available on user documents
 */

/**
 * Compare plain password with hashed password
 * @param {string} plainPassword - Plain text password to compare
 * @returns {Promise<boolean>} True if passwords match
 */
userSchema.methods.comparePassword = async function(plainPassword) {
  if (!this.password || typeof this.password !== 'string') {
    return false;
  }

  const { comparePassword } = require('../utils/passwordUtils');
  return comparePassword(plainPassword, this.password);
};

/**
 * Generate user profile object (safe to send to client)
 * @returns {Object} User profile without sensitive data
 */
userSchema.methods.toProfile = function() {
  const userObject = this.toObject();
  delete userObject.password;
  delete userObject.loginAttempts;
  delete userObject.lockUntil;
  return userObject;
};

/**
 * Increment failed login attempts
 * Lock account after 5 failed attempts for 30 minutes
 */
userSchema.methods.incLoginAttempts = async function() {
  const MAX_LOGIN_ATTEMPTS = 5;
  const LOCK_TIME = 30 * 60 * 1000; // 30 minutes

  // Reset attempts if lock expired
  if (this.lockUntil && this.lockUntil < new Date()) {
    return this.updateOne({
      $set: { loginAttempts: 1, lockUntil: null },
    });
  }

  // Increment attempts
  const updateData = { $inc: { loginAttempts: 1 } };

  // Lock if threshold reached
  if (this.loginAttempts + 1 >= MAX_LOGIN_ATTEMPTS && !this.isLocked) {
    updateData.$set = { lockUntil: new Date(Date.now() + LOCK_TIME) };
  }

  return this.updateOne(updateData);
};

/**
 * Reset login attempts after successful login
 */
userSchema.methods.resetLoginAttempts = async function() {
  return this.updateOne({
    $set: { loginAttempts: 0, lockUntil: null, lastLogin: new Date() },
  });
};

/**
 * STATIC METHODS
 * Methods called on the User model itself
 */

/**
 * Find user by email with password field
 * @param {string} email - User email
 * @returns {Promise<User>} User document with password
 */
userSchema.statics.findByEmailWithPassword = function(email) {
  return this.findOne({ email: email.toLowerCase() }).select('+password');
};

/**
 * Find active users by role
 * @param {string} role - User role
 * @returns {Promise<Array>} Array of active users
 */
userSchema.statics.findActiveByRole = function(role) {
  return this.find({ role, isActive: true }).sort({ name: 1 });
};

/**
 * Find staff by supervisor
 * @param {string} supervisorId - Supervisor ID
 * @returns {Promise<Array>} Array of staff members
 */
userSchema.statics.findStaffBySupervisor = function(supervisorId) {
  return this.find({
    supervisor: supervisorId,
    role: ROLES.STAFF,
    isActive: true,
  }).sort({ name: 1 });
};

/**
 * SERIALIZATION
 * Control how schema is converted to JSON
 */

userSchema.set('toJSON', {
  transform(doc, ret) {
    delete ret.password;
    delete ret.__v;
    return ret;
  },
});

/**
 * Create and export User model
 */
const User = mongoose.model('User', userSchema);

module.exports = User;
