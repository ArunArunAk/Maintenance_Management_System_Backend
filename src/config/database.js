/**
 * Database Configuration
 * MongoDB connection setup using Mongoose
 */

const mongoose = require('mongoose');
const config = require('./env');

/**
 * Connect to MongoDB
 * @returns {Promise} - MongoDB connection promise
 */
const connectDB = async () => {
  try {
    console.log('🔄 Attempting MongoDB connection...');
    console.log(`📍 URI: ${config.MONGODB_URI.substring(0, 50)}...`);

    const conn = await mongoose.connect(config.MONGODB_URI, {
      // Mongoose options
      retryWrites: true,
      w: 'majority',
      serverSelectionTimeoutMS: 5000,
      socketTimeoutMS: 45000,
    });

    console.log(`✅ MongoDB Connected Successfully`);
    console.log(`📊 Database: ${conn.connection.db.databaseName}`);
    console.log(`🖥️  Host: ${conn.connection.host}:${conn.connection.port}`);

    return conn;
  } catch (error) {
    console.error('❌ MongoDB Connection Error:');
    console.error(`   Error: ${error.message}`);
    
    // Retry connection after delay
    console.log('🔄 Retrying connection in 5 seconds...');
    setTimeout(() => connectDB(), 5000);
  }
};

/**
 * Disconnect from MongoDB
 * @returns {Promise} - Disconnect promise
 */
const disconnectDB = async () => {
  try {
    await mongoose.disconnect();
    console.log('✅ MongoDB Disconnected Successfully');
  } catch (error) {
    console.error('❌ Error disconnecting MongoDB:', error.message);
  }
};

/**
 * Drop all collections (use only in testing/development)
 * WARNING: This will delete all data
 */
const dropAllCollections = async () => {
  const collections = mongoose.connection.collections;
  
  for (const key in collections) {
    const collection = collections[key];
    try {
      await collection.deleteMany({});
      console.log(`✅ Cleared collection: ${key}`);
    } catch (error) {
      console.error(`❌ Error clearing collection ${key}:`, error.message);
    }
  }
};

/**
 * Set up event listeners for Mongoose connection
 */
const setupConnectionListeners = () => {
  mongoose.connection.on('connected', () => {
    console.log('📡 Mongoose connected to MongoDB');
  });

  mongoose.connection.on('disconnected', () => {
    console.log('📡 Mongoose disconnected from MongoDB');
  });

  mongoose.connection.on('error', (error) => {
    console.error('📡 Mongoose connection error:', error.message);
  });

  mongoose.connection.on('reconnected', () => {
    console.log('📡 Mongoose reconnected to MongoDB');
  });
};

module.exports = {
  connectDB,
  disconnectDB,
  dropAllCollections,
  setupConnectionListeners,
  mongoose,
};
