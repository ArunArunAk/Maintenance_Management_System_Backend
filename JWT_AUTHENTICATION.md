# STEP 6: JWT Authentication System - Complete Implementation

## Authentication Flow Diagram

```
┌──────────────────────────────────────────────────────────────┐
│                    CLIENT (Angular App)                      │
│  ┌────────────────────────────────────────────────────────┐  │
│  │ 1. User enters email/password on Login Form            │  │
│  │ 2. Angular sends POST /api/auth/login                  │  │
│  │ 3. Backend verifies credentials                        │  │
│  │ 4. Backend returns access + refresh token              │  │
│  │ 5. Angular stores tokens in localStorage               │  │
│  │ 6. Angular uses accessToken in Authorization header    │  │
│  │ 7. All subsequent requests include token               │  │
│  │ 8. Backend middleware verifies token on each request   │  │
│  │ 9. If token expired, use refreshToken to get new one   │  │
│  └────────────────────────────────────────────────────────┘  │
└──────────────────────────────────────────────────────────────┘
```

## JWT Token Structure

### Access Token (48 hours)
```
Header: {
  "alg": "HS256",
  "typ": "JWT"
}

Payload: {
  "userId": "507f1f77bcf86cd799439011",
  "email": "john@example.com",
  "name": "John Doe",
  "role": "staff",
  "iat": 1642252800,        // Issued at
  "exp": 1642428000,        // Expires in 48 hours
  "iss": "Maintenance Checklist Management System"
}

Signature: HMACSHA256(
  base64UrlEncode(header) + "." +
  base64UrlEncode(payload),
  JWT_SECRET
)
```

### Refresh Token (7 days)
```
Payload: {
  "userId": "507f1f77bcf86cd799439011",
  "email": "john@example.com",
  "iat": 1642252800,
  "exp": 1642857600        // Expires in 7 days
}
```

## Token Generation & Verification

### Token Generation (utils/tokenUtils.js)

```javascript
// Generate access token
const accessToken = generateAccessToken({
  userId: user._id,
  email: user.email,
  role: user.role
});

// Generate refresh token
const refreshToken = generateRefreshToken({
  userId: user._id,
  email: user.email
});

// Or both at once
const { accessToken, refreshToken } = generateTokenPair(payload);
```

### Token Verification (middleware)

```javascript
const decoded = verifyToken(token);
// Returns: { userId, email, role, iat, exp, iss }
// Throws: AuthenticationError if invalid/expired
```

## Authentication Endpoints

### 1. POST /api/auth/register
Create new user account

**Request:**
```json
{
  "name": "John Doe",
  "email": "john@example.com",
  "password": "Secure@Pass123",
  "role": "staff",           // optional, defaults to staff
  "phone": "+1234567890"     // optional
}
```

**Response (201):**
```json
{
  "success": true,
  "statusCode": 201,
  "message": "Registration successful",
  "data": {
    "user": {
      "_id": "507f1f77bcf86cd799439011",
      "name": "John Doe",
      "email": "john@example.com",
      "role": "staff",
      "phone": "+1234567890",
      "isActive": true,
      "createdAt": "2024-01-15T10:30:00Z"
    },
    "accessToken": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...",
    "refreshToken": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9..."
  },
  "timestamp": "2024-01-15T10:30:00Z"
}
```

**Errors:**
- 400: Validation error (weak password, invalid email)
- 409: Email already exists

### 2. POST /api/auth/login
Login and get tokens

**Request:**
```json
{
  "email": "john@example.com",
  "password": "Secure@Pass123"
}
```

**Response (200):**
```json
{
  "success": true,
  "statusCode": 200,
  "message": "Login successful",
  "data": {
    "user": {
      "_id": "507f1f77bcf86cd799439011",
      "name": "John Doe",
      "email": "john@example.com",
      "role": "staff",
      "isActive": true,
      "lastLogin": "2024-01-15T10:30:00Z"
    },
    "accessToken": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...",
    "refreshToken": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...",
    "expiresIn": "48h"
  },
  "timestamp": "2024-01-15T10:30:00Z"
}
```

**Errors:**
- 401: Invalid credentials
- 401: Account locked (after 5 failed attempts, locked for 30 min)
- 401: Account deactivated

### 3. POST /api/auth/refresh-token
Get new access token using refresh token

**Request:**
```json
{
  "refreshToken": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9..."
}
```

**Response (200):**
```json
{
  "success": true,
  "statusCode": 200,
  "message": "Token refreshed successfully",
  "data": {
    "accessToken": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...",
    "expiresIn": "48h"
  },
  "timestamp": "2024-01-15T10:30:00Z"
}
```

**Errors:**
- 401: Invalid refresh token
- 401: Token expired

### 4. GET /api/auth/me
Get current user profile (Requires auth)

**Headers:**
```
Authorization: Bearer eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...
```

**Response (200):**
```json
{
  "success": true,
  "statusCode": 200,
  "message": "User profile retrieved",
  "data": {
    "_id": "507f1f77bcf86cd799439011",
    "name": "John Doe",
    "email": "john@example.com",
    "role": "staff",
    "phone": "+1234567890",
    "isActive": true,
    "assignedStation": {
      "_id": "507f1f77bcf86cd799439012",
      "name": "Kitchen",
      "code": "KIT"
    },
    "lastLogin": "2024-01-15T10:30:00Z",
    "createdAt": "2024-01-15T10:00:00Z"
  },
  "timestamp": "2024-01-15T10:30:00Z"
}
```

### 5. POST /api/auth/change-password
Change user password (Requires auth)

**Request:**
```json
{
  "oldPassword": "Current@Pass123",
  "newPassword": "NewPass@456"
}
```

**Response (200):**
```json
{
  "success": true,
  "statusCode": 200,
  "message": "Password changed successfully",
  "timestamp": "2024-01-15T10:30:00Z"
}
```

**Errors:**
- 401: Old password incorrect
- 422: New password doesn't meet requirements
- 422: New password same as old password

### 6. POST /api/auth/logout
Logout user (Requires auth)

**Response (200):**
```json
{
  "success": true,
  "statusCode": 200,
  "message": "Logout successful",
  "timestamp": "2024-01-15T10:30:00Z"
}
```

### 7. POST /api/auth/verify-token
Verify if current token is valid (Requires auth)

**Response (200):**
```json
{
  "success": true,
  "statusCode": 200,
  "message": "Token is valid",
  "data": {
    "userId": "507f1f77bcf86cd799439011",
    "email": "john@example.com",
    "name": "John Doe",
    "role": "staff"
  },
  "timestamp": "2024-01-15T10:30:00Z"
}
```

## Security Features

### 1. Password Hashing
```javascript
// Passwords are hashed using bcryptjs
// - Salt rounds: 10 (configurable in .env)
// - Each salt round adds 2^n difficulty
// - 10 rounds ≈ 100ms hashing time (prevents brute force)
// - One-way hash: password cannot be reversed

// Before save to database:
user.password = await hashPassword("Secure@Pass123");
// Stores: $2a$10$...hashed value...

// On login:
const isValid = await comparePassword(
  "Secure@Pass123",
  "$2a$10$...hashed value..."
);
// Returns: true/false (constant time comparison)
```

### 2. Password Strength Validation
```javascript
validatePasswordStrength(password) returns:
{
  isValid: boolean,
  score: 0-100,
  strength: "weak" | "good" | "strong",
  feedback: ["Password too short", "No uppercase letters", ...]
}

Requirements:
✓ Minimum 8 characters (production) / 6 (development)
✓ At least one uppercase letter
✓ At least one lowercase letter
✓ At least one number
- Special characters (recommended but optional for MVP)
```

### 3. Account Lockout Prevention
```javascript
// After failed login attempts:
Attempt 1-4: No restriction
Attempt 5: Account locked for 30 minutes
After 30 min: Lock expires automatically

// Prevents brute force attacks
// Locks at configurable threshold
// Auto-expires lock
```

### 4. JWT Best Practices

**Secret Management**
```javascript
// .env file:
JWT_SECRET=super-secret-key-change-in-production

// Should be:
- Generated randomly (minimum 32 characters)
- Never committed to git
- Changed in production
- Stored in secure vault (AWS Secrets Manager, etc.)
```

**Token Expiry**
```javascript
JWT_EXPIRY=48h          // Short-lived access token
JWT_REFRESH_EXPIRY=7d   // Longer-lived refresh token

// Benefits:
- Compromised token has limited lifespan
- Refresh token allows silent token renewal
- User needs new login after 7 days
```

**Token Signature Verification**
```javascript
// On every request with auth middleware:
1. Extract token from Authorization header
2. Verify signature using JWT_SECRET
3. Check expiry date
4. Extract user data from payload
5. Attach to req.user
6. Continue to next middleware

// If any check fails:
- Throw 401 Unauthorized
- Do NOT reveal why (security)
```

### 5. Authorization Checks
```javascript
// After authentication, check authorization:

// Role-based access:
router.post('/admin/users', 
  authMiddleware,                          // Verify token
  roleMiddleware(ROLES.ADMIN),            // Check role
  adminController.createUser              // Handle request
);

// Multiple roles allowed:
router.get('/submissions',
  authMiddleware,
  roleMiddleware(ROLES.ADMIN, ROLES.SUPERVISOR),
  controller.getSubmissions
);
```

## Client-Side Implementation (Angular)

### Store Tokens
```typescript
// After login, store tokens:
localStorage.setItem('accessToken', response.data.accessToken);
localStorage.setItem('refreshToken', response.data.refreshToken);
localStorage.setItem('user', JSON.stringify(response.data.user));
```

### HTTP Interceptor
```typescript
// Automatically add token to all requests:
intercept(req: HttpRequest<any>, next: HttpHandler) {
  const token = localStorage.getItem('accessToken');
  
  if (token) {
    req = req.clone({
      setHeaders: {
        Authorization: `Bearer ${token}`
      }
    });
  }
  
  return next.handle(req);
}

// Handle token expiry:
if (error.status === 401) {
  // Try to refresh token
  // If refresh fails, logout user
}
```

### Route Guards
```typescript
// Protect routes from unauthorized access:
canActivate(): boolean {
  const token = localStorage.getItem('accessToken');
  
  if (!token) {
    this.router.navigate(['/login']);
    return false;
  }
  
  return true;
}
```

## Security Considerations

### HTTPS Only
```
In production:
- Use HTTPS for all API calls
- Set Secure flag on cookies
- Set SameSite attribute
```

### CORS Configuration
```javascript
// Only allow frontend origin:
app.use(cors({
  origin: 'https://yourdomain.com',
  credentials: true,
  methods: ['GET', 'POST', 'PUT', 'DELETE'],
  allowedHeaders: ['Content-Type', 'Authorization']
}));
```

### Rate Limiting (Future Enhancement)
```javascript
// Prevent password brute force:
const loginLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,  // 15 minutes
  max: 5,                     // 5 requests per window
  message: 'Too many login attempts'
});

router.post('/login', loginLimiter, authController.login);
```

### Token Blacklisting (Future Enhancement)
```javascript
// On logout, add token to Redis blacklist:
// In middleware, check if token in blacklist before allowing access

// Benefits:
- Immediate logout (no need to wait for token expiry)
- Revoke specific tokens
- Prevent token reuse after logout
```

## Testing Authentication

### Using Postman

**1. Register New User**
```
POST http://localhost:5000/api/auth/register
Content-Type: application/json

{
  "name": "Test User",
  "email": "test@example.com",
  "password": "TestPass@123",
  "role": "staff"
}
```

**2. Login**
```
POST http://localhost:5000/api/auth/login
Content-Type: application/json

{
  "email": "test@example.com",
  "password": "TestPass@123"
}
```

**3. Use Access Token**
```
GET http://localhost:5000/api/auth/me
Authorization: Bearer <accessToken from login response>
```

**4. Refresh Token**
```
POST http://localhost:5000/api/auth/refresh-token
Content-Type: application/json

{
  "refreshToken": "<refreshToken from login response>"
}
```

## Troubleshooting

### Issue: "No token provided"
**Cause:** Authorization header missing
**Solution:**
- Add `Authorization: Bearer <token>` to request headers
- Check token is stored in localStorage (client-side)

### Issue: "Invalid token"
**Cause:** Token signature doesn't match
**Solution:**
- Verify JWT_SECRET matches on server
- Ensure client isn't modifying token

### Issue: "Token has expired"
**Cause:** Access token older than 48 hours
**Solution:**
- Use refresh token to get new access token
- User needs to login again if refresh token expired

### Issue: "Account locked"
**Cause:** 5 failed login attempts
**Solution:**
- Wait 30 minutes for lock to expire
- Or admin can reset in database

## Next Steps

1. Test all authentication endpoints using Postman
2. Verify tokens work for subsequent requests
3. Test token refresh flow
4. Proceed to STEP 7: Admin APIs
