/**
 * Server Entry Point
 * Starts the Express server and connects to MongoDB
 */

const app = require('./src/app');
const config = require('./src/config/env');
const { connectDB, setupConnectionListeners } = require('./src/config/database');

// Store server instance for graceful shutdown
let server;

/**
 * Start the server
 */
const startServer = async () => {
  try {
    console.log('\n');
    console.log('╔════════════════════════════════════════════════════════╗');
    console.log('║   Maintenance Checklist Management System - Backend    ║');
    console.log('╚════════════════════════════════════════════════════════╝');
    console.log('\n🚀 Starting server...\n');

    // Connect to MongoDB
    console.log('📡 Connecting to MongoDB...');
    await connectDB();
    setupConnectionListeners();

    // Start Express server
    server = app.listen(config.PORT, () => {
      console.log(`\n✅ Server is running on port ${config.PORT}`);
      console.log(`🌍 Environment: ${config.NODE_ENV.toUpperCase()}`);
      console.log(`📍 API Base URL: http://localhost:${config.PORT}/api`);
      console.log(`💊 Health Check: http://localhost:${config.PORT}/health`);
      console.log(`\n📚 API Documentation: See POSTMAN_COLLECTION.json`);
      console.log('⏹️  Press Ctrl+C to stop server\n');
    });

    // Handle server errors
    server.on('error', (error) => {
      if (error.code === 'EADDRINUSE') {
        console.error(`❌ Port ${config.PORT} is already in use`);
      } else {
        console.error('❌ Server error:', error.message);
      }
      process.exit(1);
    });

  } catch (error) {
    console.error('❌ Failed to start server:');
    console.error(`   ${error.message}`);
    process.exit(1);
  }
};

/**
 * Graceful shutdown handler
 */
const gracefulShutdown = async () => {
  console.log('\n\n⏹️  Shutting down server gracefully...');

  if (server) {
    server.close(async () => {
      console.log('✅ Server closed');

      try {
        // Close MongoDB connection
        const { disconnectDB } = require('./src/config/database');
        await disconnectDB();
        console.log('✅ Database disconnected');
      } catch (error) {
        console.error('❌ Error disconnecting database:', error.message);
      }

      console.log('✅ Graceful shutdown completed\n');
      process.exit(0);
    });

    // Force shutdown after 10 seconds
    setTimeout(() => {
      console.error('❌ Forced shutdown (timeout)');
      process.exit(1);
    }, 10000);
  }
};

// Handle shutdown signals
process.on('SIGTERM', gracefulShutdown);
process.on('SIGINT', gracefulShutdown);

// Start the server
startServer();
