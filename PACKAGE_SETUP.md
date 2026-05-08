# STEP 3: Backend Package Installation & Setup

## Required Dependencies & Their Purpose

### Core Framework & Server
- **express** (v4.18.2): Web framework for building REST APIs
- **cors** (v2.8.5): Cross-Origin Resource Sharing middleware
- **helmet** (v7.0.0): Security headers middleware
- **morgan** (v1.10.0): HTTP request logger middleware

### Database
- **mongoose** (v7.5.0): MongoDB ODM (Object Document Mapping)
  - Provides schema validation
  - Type casting
  - Query building
  - Hooks and middleware

### Authentication & Security
- **jsonwebtoken** (v9.1.0): JWT token generation and verification
- **bcryptjs** (v2.4.3): Password hashing and comparison
  - Replaces passwords with hashed values
  - Uses salt rounds for security

### Environment & Configuration
- **dotenv** (v16.3.1): Load environment variables from .env file
  - Separate config from code
  - Secure credential management

### Input Validation
- **joi** (v17.11.0): Data validation schema
  - Request body validation
  - Type checking
  - Business rule validation
- **express-validator** (v7.0.0): Alternative validation middleware
  - Chainable API
  - Error handling

### Utilities
- **uuid** (v9.0.0): Generate unique identifiers
  - For audit logs and tracking
- **axios** (v1.6.2): HTTP client for external APIs
  - For potential integrations

### Development Dependencies
- **nodemon** (v3.0.1): Auto-restart server on file changes
- **jest** (v29.7.0): Testing framework
- **supertest** (v6.3.3): HTTP assertion library for testing APIs

## Installation Steps

### 1. Navigate to Backend Directory
```bash
cd d:\triton_IT_solution\backend
```

### 2. Install All Dependencies
```bash
npm install
```

This will install all dependencies listed in package.json

### 3. Verify Installation
```bash
npm ls
```

You should see a tree of installed packages without errors.

### 4. Install Global Nodemon (Optional)
```bash
npm install -g nodemon
```

This allows using `nodemon` directly from terminal.

## Available npm Scripts

### Start Production Server
```bash
npm start
```
Runs: `node server.js`

### Start Development Server (with auto-reload)
```bash
npm run dev
```
Runs: `nodemon server.js`
- Watches for file changes
- Automatically restarts server
- Ideal for development

### Run Tests
```bash
npm test
```
Runs: `jest --detectOpenHandles`
- Detects open database connections after tests
- Helps identify cleanup issues

### Run Tests in Watch Mode
```bash
npm run test:watch
```
Re-runs tests on file changes

## Environment Setup

### 1. Create .env File
Create file: `backend/.env`

```env
# Server Configuration
PORT=5000
NODE_ENV=development

# Database Configuration
MONGODB_URI=mongodb://localhost:27017/maintenance-checklist
MONGODB_ATLAS_URI=mongodb+srv://username:password@cluster.mongodb.net/maintenance-checklist

# JWT Configuration
JWT_SECRET=your-super-secret-key-change-in-production
JWT_EXPIRY=48h
JWT_REFRESH_EXPIRY=7d

# CORS Configuration
CORS_ORIGIN=http://localhost:4200

# Bcrypt Configuration
BCRYPT_SALT_ROUNDS=10

# Timezone
APP_TIMEZONE=UTC

# Environment
ENVIRONMENT=development
```

### 2. Create .env.example
```env
PORT=5000
NODE_ENV=development
MONGODB_URI=mongodb://localhost:27017/maintenance-checklist
JWT_SECRET=your-secret-key
JWT_EXPIRY=48h
CORS_ORIGIN=http://localhost:4200
BCRYPT_SALT_ROUNDS=10
APP_TIMEZONE=UTC
ENVIRONMENT=development
```

## Installation Verification Checklist

After installation, verify:

- [ ] All dependencies installed without errors
- [ ] .env file created with valid values
- [ ] MongoDB instance running (local or Atlas)
- [ ] Port 5000 available for backend
- [ ] `npm run dev` starts server without errors
- [ ] Console shows: "Server running on port 5000"
- [ ] Console shows: "MongoDB connected successfully"

## Troubleshooting

### Issue: MongoDB Connection Fails
**Solution:**
- Ensure MongoDB is running locally: `mongod`
- Or configure MONGODB_ATLAS_URI with valid credentials

### Issue: Port 5000 Already in Use
**Solution:**
```bash
# Find process using port 5000
netstat -ano | findstr :5000

# Kill the process (replace PID with actual process ID)
taskkill /PID <PID> /F

# Or change PORT in .env file
```

### Issue: JWT_SECRET Not Set
**Solution:**
Generate a strong secret:
```bash
node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
```

Copy output to JWT_SECRET in .env

### Issue: nodemon Command Not Found
**Solution:**
- Use full path: `npx nodemon server.js`
- Or install globally: `npm install -g nodemon`

## Next Steps

Once dependencies are installed and .env is configured:
1. Proceed to STEP 4: Express Server Setup
2. Create configuration files in `src/config/`
3. Set up database connection
4. Create middleware stack
