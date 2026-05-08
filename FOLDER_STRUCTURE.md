# Backend Folder Structure - MVC Architecture

```
backend/
│
├── src/
│   ├── config/                          # Configuration files
│   │   ├── database.js                  # MongoDB connection
│   │   ├── env.js                       # Environment variables
│   │   └── constants.js                 # App constants
│   │
│   ├── models/                          # Mongoose Schemas
│   │   ├── User.js                      # User schema
│   │   ├── Station.js                   # Station/Area schema
│   │   ├── ChecklistTemplate.js         # Checklist template schema
│   │   ├── Shift.js                     # Shift schema
│   │   ├── ChecklistSubmission.js       # Submission schema
│   │   └── AuditLog.js                  # Audit/History schema
│   │
│   ├── controllers/                     # Request handlers
│   │   ├── authController.js            # Auth endpoints
│   │   ├── adminController.js           # Admin operations
│   │   ├── staffController.js           # Staff operations
│   │   ├── supervisorController.js      # Supervisor operations
│   │   └── reportController.js          # Report generation
│   │
│   ├── services/                        # Business logic
│   │   ├── authService.js               # Auth logic
│   │   ├── userService.js               # User operations
│   │   ├── stationService.js            # Station operations
│   │   ├── checklistService.js          # Checklist operations
│   │   ├── shiftService.js              # Shift logic
│   │   ├── submissionService.js         # Submission logic
│   │   └── reportService.js             # Report generation
│   │
│   ├── routes/                          # API endpoints
│   │   ├── authRoutes.js                # Auth routes
│   │   ├── adminRoutes.js               # Admin routes
│   │   ├── staffRoutes.js               # Staff routes
│   │   ├── supervisorRoutes.js          # Supervisor routes
│   │   └── index.js                     # Route aggregation
│   │
│   ├── middleware/                      # Express middleware
│   │   ├── authMiddleware.js            # JWT verification
│   │   ├── roleMiddleware.js            # Role-based authorization
│   │   ├── errorHandler.js              # Error handling
│   │   ├── validationMiddleware.js      # Input validation
│   │   └── corsMiddleware.js            # CORS configuration
│   │
│   ├── validators/                      # Input validation schemas
│   │   ├── authValidator.js             # Login/Register schemas
│   │   ├── userValidator.js             # User creation schemas
│   │   ├── stationValidator.js          # Station schemas
│   │   ├── checklistValidator.js        # Checklist schemas
│   │   └── submissionValidator.js       # Submission schemas
│   │
│   ├── utils/                           # Utility functions
│   │   ├── tokenUtils.js                # JWT generation/verification
│   │   ├── passwordUtils.js             # Password hashing
│   │   ├── dateUtils.js                 # Date/timezone helpers
│   │   ├── responseFormatter.js         # Response formatting
│   │   └── errorLogger.js               # Error logging
│   │
│   ├── constants/                       # Application constants
│   │   ├── roles.js                     # Role definitions
│   │   ├── status.js                    # Submission statuses
│   │   ├── httpStatus.js                # HTTP status codes
│   │   └── messages.js                  # Error/success messages
│   │
│   ├── errors/                          # Custom error classes
│   │   ├── AppError.js                  # Base error class
│   │   ├── ValidationError.js           # Validation errors
│   │   ├── AuthenticationError.js       # Auth errors
│   │   └── AuthorizationError.js        # Permission errors
│   │
│   └── app.js                           # Express app setup
│
├── .env                                 # Environment variables (git ignored)
├── .env.example                         # Example env file
├── server.js                            # Server entry point
├── package.json                         # Dependencies
└── package-lock.json
```

## Directory Purposes

### config/
Centralized configuration management
- Database connections
- Environment variables
- API constants and magic numbers

### models/
Mongoose schemas defining data structure
- User roles and authentication data
- Station/location information
- Checklist templates
- Shift assignments
- Submission records
- Audit logs for tracking

### controllers/
HTTP request handlers (thin layer)
- Parse requests
- Call services
- Return responses

### services/
Business logic layer (thick layer)
- Data validation and transformation
- Complex operations
- Database queries via models
- External service integration

### routes/
API endpoint definitions
- HTTP method mapping
- Route parameters
- Middleware assignment

### middleware/
Cross-cutting concerns
- JWT verification
- Role-based authorization
- Input validation
- Error handling
- CORS and security headers

### validators/
Request data validation schemas
- Input sanitization
- Type checking
- Business rule validation

### utils/
Reusable utility functions
- Token generation/verification
- Password operations
- Date/timezone handling
- Response formatting

### constants/
Application-wide constants
- User roles
- Submission statuses
- HTTP status codes
- Error messages

### errors/
Custom error classes for proper error handling

## Architecture Benefits

✅ **Separation of Concerns**: Each layer has a specific responsibility
✅ **Scalability**: Easy to add new features following established patterns
✅ **Testability**: Each layer can be tested independently
✅ **Reusability**: Services can be used by multiple controllers
✅ **Maintainability**: Clear structure for debugging and updates
✅ **Security**: Middleware chain for consistent security checks
✅ **Error Handling**: Centralized error management
