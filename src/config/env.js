/**
 * Environment Configuration
 * Loads and validates environment variables
 */

require('dotenv').config();

const getEnvVariable = (variable, defaultValue) => {
  const value = process.env[variable];
  if (value === undefined) {
    if (defaultValue === undefined) {
      throw new Error(`Environment variable ${variable} is not set`);
    }
    return defaultValue;
  }
  return value;
};

module.exports = {
  // Server Configuration
  PORT: getEnvVariable('PORT', 5000),
  NODE_ENV: getEnvVariable('NODE_ENV', 'development'),
  APP_NAME: getEnvVariable('APP_NAME', 'Maintenance Checklist Management System'),

  // Database Configuration
  MONGODB_URI: getEnvVariable('MONGODB_URI', 'mongodb://localhost:27017/maintenance-checklist'),

  // JWT Configuration
  JWT_SECRET: getEnvVariable('JWT_SECRET'),
  JWT_EXPIRY: getEnvVariable('JWT_EXPIRY', '48h'),
  JWT_REFRESH_EXPIRY: getEnvVariable('JWT_REFRESH_EXPIRY', '7d'),

  // CORS Configuration
  CORS_ORIGIN: getEnvVariable('CORS_ORIGIN', 'http://localhost:4200').split(','),

  // Security Configuration
  BCRYPT_SALT_ROUNDS: parseInt(getEnvVariable('BCRYPT_SALT_ROUNDS', 10), 10),

  // Application Configuration
  APP_TIMEZONE: getEnvVariable('APP_TIMEZONE', 'UTC'),
  ENVIRONMENT: getEnvVariable('ENVIRONMENT', 'development'),

  // Logging
  LOG_LEVEL: getEnvVariable('LOG_LEVEL', 'info'),

  // Check if environment is production
  isProduction: () => getEnvVariable('NODE_ENV', 'development') === 'production',
  isDevelopment: () => getEnvVariable('NODE_ENV', 'development') === 'development',
};
