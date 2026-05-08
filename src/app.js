/**
 * Express Application Setup
 * Initializes Express server with middleware and routes
 */

const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const morgan = require('morgan');
const config = require('./config/env');
const { errorHandler, notFoundHandler, asyncHandler } = require('./middleware/errorHandler');

// Initialize Express app
const app = express();

// ============================================
// SECURITY MIDDLEWARE
// ============================================

/**
 * Helmet: Set security HTTP headers
 * - Prevents XSS attacks
 * - Disables caching for sensitive pages
 * - Sets HSTS headers
 */
app.use(helmet());

/**
 * CORS: Allow requests from frontend
 * - Configurable origins in .env
 * - Allows credentials (cookies, authorization headers)
 */
app.use(cors({
  origin: config.CORS_ORIGIN,
  credentials: true,
  optionsSuccessStatus: 200,
  methods: ['GET', 'POST', 'PUT', 'DELETE', 'PATCH', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization'],
}));

// ============================================
// BODY PARSING MIDDLEWARE
// ============================================

/**
 * Parse incoming request bodies
 * - JSON requests
 * - URL-encoded data
 */
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ limit: '10mb', extended: true }));

// ============================================
// LOGGING MIDDLEWARE
// ============================================

/**
 * Morgan: HTTP request logger
 * - Combined format: detailed logging
 * - Development: concise format for testing
 */
const morganFormat = config.isDevelopment() ? 'dev' : 'combined';
app.use(morgan(morganFormat));

// ============================================
// REQUEST LOGGING MIDDLEWARE
// ============================================

/**
 * Custom request logger
 * Logs incoming requests with method, path, IP
 */
app.use((req, res, next) => {
  const timestamp = new Date().toISOString();
  console.log(`📍 [${timestamp}] ${req.method} ${req.path} - IP: ${req.ip}`);
  next();
});

// ============================================
// HEALTH CHECK ENDPOINT
// ============================================

/**
 * Health check endpoint
 * Returns server status without authentication
 */
app.get('/health', (req, res) => {
  res.status(200).json({
    success: true,
    message: 'Server is running',
    timestamp: new Date().toISOString(),
    environment: config.NODE_ENV,
    uptime: process.uptime(),
  });
});

/**
 * API version endpoint
 */
app.get('/api/version', (req, res) => {
  res.status(200).json({
    success: true,
    version: '1.0.0',
    name: config.APP_NAME,
    timestamp: new Date().toISOString(),
  });
});

// ============================================
// API ROUTES
// ============================================

// Import routes
const authRoutes = require('./routes/authRoutes');
const adminRoutes = require('./routes/adminRoutes');
const staffRoutes = require('./routes/staffRoutes');
const supervisorRoutes = require('./routes/supervisorRoutes');

// Register routes
app.use('/api/auth', authRoutes);
app.use('/api/admin', adminRoutes);
app.use('/api/staff', staffRoutes);
app.use('/api/supervisor', supervisorRoutes);

// ============================================
// ERROR HANDLING MIDDLEWARE (Last)
// ============================================

/**
 * 404 Handler: Must be before error handler
 * Catches all unmatched routes
 */
app.use('*', notFoundHandler);

/**
 * Error Handler: Must be last
 * Catches all errors from routes and middleware
 */
app.use(errorHandler);

// ============================================
// GRACEFUL SHUTDOWN
// ============================================

/**
 * Handle uncaught exceptions
 */
process.on('unhandledRejection', (reason, promise) => {
  console.error('❌ Unhandled Rejection at:', promise);
  console.error('   Reason:', reason);
});

/**
 * Handle uncaught exceptions
 */
process.on('uncaughtException', (error) => {
  console.error('❌ Uncaught Exception:');
  console.error('   Error:', error);
  process.exit(1);
});

module.exports = app;
