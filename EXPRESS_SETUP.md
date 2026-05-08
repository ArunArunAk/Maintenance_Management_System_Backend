# STEP 4: Express Server Setup - Complete Implementation

## Server Architecture Overview

The Express server is structured with:
- **app.js**: Application configuration (middleware, routes)
- **server.js**: Entry point with server startup logic
- **config/**: Database and environment configuration
- **middleware/**: Express middleware stack
- **utils/**: Helper functions (tokens, responses, passwords)

## Middleware Stack Order (Critical)

Express processes middleware in the order they're registered:

```
1. Security Headers (Helmet)
   ↓
2. CORS Configuration
   ↓
3. Body Parsers (JSON, URL-encoded)
   ↓
4. Logging (Morgan)
   ↓
5. Custom Request Logger
   ↓
6. Health Check Routes
   ↓
7. API Routes (will be added)
   ↓
8. 404 Handler (catches undefined routes)
   ↓
9. Error Handler (final catch-all)
```

## Middleware Details

### 1. Helmet Middleware
```javascript
app.use(helmet());
```

**Purpose**: Security headers
- Prevents XSS attacks
- Disables MIME type sniffing
- Sets HSTS headers for HTTPS
- Removes X-Powered-By header

**Headers Set**:
```
Content-Security-Policy: default-src 'self'
X-Content-Type-Options: nosniff
X-Frame-Options: DENY
X-XSS-Protection: 1; mode=block
Strict-Transport-Security: max-age=15552000
```

### 2. CORS Middleware
```javascript
app.use(cors({
  origin: config.CORS_ORIGIN,
  credentials: true,
  methods: ['GET', 'POST', 'PUT', 'DELETE', 'PATCH'],
  allowedHeaders: ['Content-Type', 'Authorization']
}));
```

**Purpose**: Enable cross-origin requests from frontend
- Only allows specified origins
- Allows credentials (JWT tokens)
- Handles preflight requests

**Real-world Scenario**:
```
Frontend (http://localhost:4200) requests
Backend (http://localhost:5000)
→ CORS middleware checks origin
→ If allowed, adds Access-Control-Allow-Origin header
→ Browser accepts response
```

### 3. Body Parser Middleware
```javascript
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ limit: '10mb', extended: true }));
```

**Purpose**: Parse incoming request bodies
- `express.json()`: Parses application/json
- `express.urlencoded()`: Parses form data
- `limit`: Prevents large payload attacks

**Example**:
```javascript
// Request body: { email: "user@example.com", password: "secret" }
// After middleware: req.body = { email: "user@example.com", password: "secret" }
```

### 4. Morgan Logger
```javascript
app.use(morgan('dev')); // Development: concise format
app.use(morgan('combined')); // Production: detailed format
```

**Development Output**:
```
GET /api/auth/login 200 1.234 ms
POST /api/admin/stations 201 2.456 ms
GET /api/staff/my-checklist 401 0.789 ms
```

## Authentication Middleware (authMiddleware.js)

### Purpose
Verifies JWT tokens and populates `req.user` with decoded payload

### Flow
```
Request with Authorization header
    ↓
Extract token from "Bearer <token>"
    ↓
Verify token signature using JWT_SECRET
    ↓
Check token expiry
    ↓
Decode and attach to req.user
    ↓
Next middleware/route handler
```

### Usage in Routes
```javascript
// Protected route - requires authentication
router.get('/staff/my-checklist', authMiddleware, staffController.getMyChecklist);

// Public route - no authentication needed
router.post('/auth/login', authController.login);
```

## Role-Based Authorization Middleware (roleMiddleware.js)

### Purpose
Restricts endpoints to specific user roles

### Example Usage
```javascript
// Only admin can access
router.post('/admin/stations', 
  authMiddleware,
  roleMiddleware(ROLES.ADMIN),
  adminController.createStation
);

// Admin or Supervisor can access
router.get('/submissions',
  authMiddleware,
  roleMiddleware(ROLES.ADMIN, ROLES.SUPERVISOR),
  supervisorController.getSubmissions
);
```

## Error Handling Middleware (errorHandler.js)

### Error Types Handled

1. **Custom AppError**
```javascript
throw new AppError('Custom message', 400);
```

2. **Validation Errors**
```javascript
throw new ValidationError('Validation failed', { email: 'Invalid email' });
```

3. **Mongoose Errors**
- Duplicate key: `E11000` → 409 Conflict
- Validation: ValidationError → 422 Unprocessable Entity

4. **JWT Errors**
- Expired: TokenExpiredError → 401 Unauthorized
- Invalid: JsonWebTokenError → 401 Unauthorized

### Error Response Format
```json
{
  "success": false,
  "statusCode": 400,
  "message": "Invalid email format",
  "errors": {
    "email": "Email must be valid"
  },
  "timestamp": "2024-01-15T10:30:45.123Z"
}
```

## Async Error Handling

### Problem
Express doesn't catch errors in async functions automatically:

```javascript
// ❌ This error is NOT caught
router.get('/route', async (req, res) => {
  throw new Error('Oops!'); // Unhandled promise rejection
});
```

### Solution - Use asyncHandler
```javascript
// ✅ This error IS caught
router.get('/route', asyncHandler(async (req, res) => {
  throw new Error('Oops!'); // Caught by error handler
}));
```

### Implementation
```javascript
const asyncHandler = (fn) => (req, res, next) => {
  Promise.resolve(fn(req, res, next)).catch(next);
};
```

## Starting the Server

### Development
```bash
npm run dev
```
- Uses nodemon to auto-restart on file changes
- Morgan logs in 'dev' format
- Full error stack traces

### Production
```bash
npm start
```
- Single start using node
- Morgan logs in 'combined' format
- Helmet adds security headers
- No stack traces in error responses

## Server Startup Process

1. **Load Configuration**
   - Read .env file using dotenv
   - Validate required variables
   - Set defaults for optional variables

2. **Connect to MongoDB**
   - Attempt connection with retry logic
   - Setup connection event listeners
   - Log connection status

3. **Start Express Server**
   - Listen on configured port
   - Register all middleware
   - Mount all routes

4. **Display Server Info**
   - Console output with ASCII art
   - Health check URL
   - API documentation link

## Graceful Shutdown

When server receives SIGTERM or SIGINT (Ctrl+C):

1. **Stop Accepting Requests**
   - server.close() prevents new connections

2. **Close Existing Connections**
   - Wait for in-flight requests to complete

3. **Disconnect Database**
   - Gracefully close MongoDB connection
   - Flush any pending operations

4. **Force Shutdown**
   - If graceful shutdown takes > 10 seconds
   - Force exit to prevent hanging

## Testing Server Setup

### Check Server is Running
```bash
curl http://localhost:5000/health
```

Response:
```json
{
  "success": true,
  "message": "Server is running",
  "environment": "development",
  "uptime": 12.345
}
```

### Check API Version
```bash
curl http://localhost:5000/api/version
```

### Check MongoDB Connection
```bash
# Look for in console:
# ✅ MongoDB Connected Successfully
# 📊 Database: maintenance-checklist
```

## Production Checklist

- [ ] Set NODE_ENV=production in .env
- [ ] Use strong JWT_SECRET (32+ random characters)
- [ ] Enable HTTPS (configure reverse proxy like nginx)
- [ ] Set CORS_ORIGIN to production frontend URL only
- [ ] Disable detailed error messages in production
- [ ] Enable rate limiting (future enhancement)
- [ ] Setup monitoring and alerting
- [ ] Configure database backups
- [ ] Setup log aggregation
- [ ] Enable security scanning

## Next Steps

Once server setup is complete:
1. Test that `npm run dev` starts without errors
2. Verify MongoDB connection
3. Test health check endpoint
4. Proceed to STEP 5: Create MongoDB Mongoose schemas
