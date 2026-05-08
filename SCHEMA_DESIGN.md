# STEP 5: MongoDB Mongoose Schemas - Complete Implementation

## Schema Design Overview

### Why This Design is Scalable

1. **Denormalization Strategy**
   - Critical data is stored in multiple places for fast queries
   - Avoids expensive $lookup operations in high-traffic scenarios
   - Example: Shift contains staffArray instead of just staffIds

2. **Efficient Indexing**
   - Compound indexes on frequently queried combinations
   - Speeds up filtering operations
   - Reduces database scan time from O(n) to O(log n)

3. **Subdocuments vs Collections**
   - Items array stored in ChecklistSubmission (not separate collection)
   - Keeps related data atomic together
   - Improves query performance for common operations

4. **Proper Relationships**
   - References (ObjectId) for loose coupling
   - Allows independent scaling of collections
   - Enables data deletion without cascading issues

5. **Audit Trail Built-in**
   - Tracking all changes automatically
   - Supports compliance and debugging
   - Minimal performance impact

## User Schema

### Purpose
Stores user data for all roles: Admin, Staff, Supervisor

### Key Features

**Role-Based Fields**
```javascript
role: { type: String, enum: [ROLES.ADMIN, ROLES.STAFF, ROLES.SUPERVISOR] }
```
- Single field determines permissions
- Easy to query users by role

**Password Security**
```javascript
password: { type: String, select: false }
```
- Not included in queries by default
- Must explicitly use `.select('+password')` to access
- Prevents accidental password exposure in API responses

**Instance Methods**
```javascript
// Compare plain password with hash
await user.comparePassword(plainPassword)

// Get safe user profile
user.toProfile() // excludes sensitive data
```

**Login Tracking**
```javascript
lastLogin: Date
loginAttempts: Number (incremented on failed login)
lockUntil: Date (account locks after 5 attempts for 30 min)
```
- Prevents brute force attacks
- Tracks user activity

### Indexes
```javascript
{ isActive: 1, role: 1 }     // Find active users by role
{ email: 1 }                 // Fast email lookups (unique)
{ assignedStation: 1, role: 1 } // Find staff by station
```

## Station Schema

### Purpose
Represents locations/areas where maintenance/cleaning happens

### Key Features

**Unique Identification**
```javascript
name: "Kitchen" (unique)
code: "KIT" (uppercase, unique)
```
- Code for quick reference
- Name for display

**Location Hierarchies**
```javascript
location: {
  building: "Building A",
  floor: "Ground Floor",
  area: "North Wing"
}
```
- Supports complex site structures
- Enables hierarchical queries

**Staff Assignment Flexibility**
```javascript
assignedStaff: [ObjectId] // Multiple staff can work same station
supervisor: ObjectId       // Supervisor for this station
```
- Supports shift-based rotations
- Multiple staff per station

**Default Template**
```javascript
defaultChecklistTemplate: ObjectId
```
- Station can have default checklist
- Can override for specific shifts

### Scalability Notes
- No embedded arrays of complex objects (just staff IDs)
- Allows staff to work multiple stations without duplication
- Easy to add/remove staff without data rewrite

## ChecklistTemplate Schema

### Purpose
Defines reusable checklist structure with items and validation rules

### Critical Design

**Subdocument for Items**
```javascript
items: [{
  itemId: String,
  description: String,
  isMandatory: Boolean,
  estimatedTime: Number,
  sequence: Number,
  ...
}]
```

**Why Subdocuments for Items?**
1. Atomic updates - items & template stay consistent
2. Template versions are immutable
3. No need for separate Item collection overhead
4. Faster queries (single document)

**Dynamic Item Structure**
```javascript
items: [
  { itemId: "item-1", description: "Clean counter", isMandatory: true },
  { itemId: "item-2", description: "Mop floor", isMandatory: false },
  { itemId: "item-3", description: "Empty trash", isMandatory: true }
]
```
- Each template can have different structure
- No rigid table schema needed
- Supports complex maintenance procedures

**Version Control**
```javascript
version: Number
previousVersions: [{
  version: Number,
  items: [...],
  createdAt: Date
}]
```
- Track template changes
- Support template rollback
- Audit trail built-in

**Calculated Fields**
```javascript
totalEstimatedTime // Auto-calculated before save
mandatoryItemCount // Virtual field
optionalItemCount  // Virtual field
totalItemCount     // Virtual field
```
- No manual calculations needed
- Always up-to-date
- Performance optimized

### Indexes
```javascript
{ isActive: 1, name: 1 }      // Find active templates
{ code: 1 }                   // Quick code lookup
{ applicableStations: 1 }     // Templates for specific station
{ createdBy: 1 }              // Templates created by admin
```

## Shift Schema

### Purpose
Represents work shifts with assigned staff and stations

### Complex Logic Implementation

**Time Handling**
```javascript
startTime: "06:00" (HH:MM format)
endTime: "14:00"
duration: 480 (auto-calculated in minutes)
```
- Handles midnight crossover shifts
- Validates time format
- Calculates duration automatically

**Shift Type Calculation**
```javascript
// Virtual field - derived from startTime
shiftType: "morning" | "afternoon" | "evening" | "night"
```
- No storage overhead
- Always accurate
- Useful for filtering

**Staff Assignment with Roles**
```javascript
assignedStaff: [{
  staffMember: ObjectId,
  role: "lead" | "assistant",
  status: "assigned" | "confirmed" | "cancelled"
}]
```
- Supports role differentiation (lead vs assistant)
- Tracks confirmation status
- Allows cancellation without deletion

**Capacity Management**
```javascript
maxStaff: 5
// Virtuals:
staffCount: 2 (actual assigned)
availableSlots: 3 (calculated)
isFull: false (boolean)
```
- Prevents overbooking
- Easy slot availability check
- Useful for UI

**Recurrence Support**
```javascript
recurrence: "weekly" | "daily" | "bi-weekly" | "monthly"
recurrenceEndDate: Date
```
- Handles recurring shifts
- Can end recurrence on specific date
- Allows shift schedule templates

### Business Logic Methods
```javascript
// Check if shift is currently active
shift.isCurrentlyActive() // true/false

// Get time remaining in shift
shift.getTimeRemaining() // returns minutes

// Check if staff is assigned
shift.isStaffAssigned(staffId) // true/false
```

### Scalability Advantages
- No separate "ShiftRecurrence" collection needed
- Time validation prevents invalid shifts
- Flexible staff assignment without fixed seats
- Easy capacity planning queries

## ChecklistSubmission Schema (CORE)

### Purpose
THE MOST CRITICAL schema - represents staff's completed checklist

### Submission Status Flow
```
PENDING_APPROVAL → APPROVED → COMPLETED
        ↓
     REJECTED → Can be resubmitted
```

### Data Denormalization Strategy

**Why Denormalize Item Data?**
```javascript
items: [{
  // Denormalized from template:
  itemId: String,
  description: String,
  isMandatory: Boolean,
  
  // Submission-specific:
  isCompleted: Boolean,
  completedAt: Date,
  staffRemarks: String,
  supervisorRemarks: String,
  status: "completed" | "rejected" | "approved"
}]
```

**Benefits:**
1. **Historical Accuracy** - Submission contains exact items submitted
   - If template changes, submission isn't affected
   - Historical data integrity

2. **Performance** - No need to join with template
   - Single document query returns everything
   - Fast approval/rejection operations

3. **Audit Trail** - Track what was checked
   - Each item has completion timestamp
   - Can see exact timeline

### Mandatory Item Validation

**Critical Business Rule**
```javascript
// Before submission/approval, validate:
const incompleteMandatory = items.filter(
  item => item.isMandatory && !item.isCompleted
);

if (incompleteMandatory.length > 0) {
  throw Error("Cannot approve: mandatory items incomplete");
}
```

**Implemented as:**
- Pre-save hook validation
- Virtual field `allMandatoryCompleted`
- Instance method validation
- API endpoint validation (defense in depth)

### Shift Time Validation

**Prevent Late Submissions**
```javascript
submittedWithinShiftTime: Boolean

// Business rule enforced in service layer:
if (currentTime > shiftEndTime) {
  throw Error("Cannot submit after shift end time");
}
```

### Quality Assurance Tracking

**Supervisor Verification**
```javascript
qualityScore: 0-100          // After approval
issuesCount: Number          // Auto-counted
hasCriticalIssues: Boolean   // Auto-detected
rejectionReason: String      // Why rejected
```

**Auto-Detection**
```javascript
// Before save, auto-calculate:
this.issuesCount = items.reduce((total, item) => {
  return total + (item.issues?.length || 0);
}, 0);

this.hasCriticalIssues = items.some(item =>
  item.issues?.some(issue => issue.severity === 'high')
);
```

### Resubmission Tracking

```javascript
resubmissionCount: Number              // How many times resubmitted
previousSubmission: ObjectId (reference) // Link to previous attempt
```

**Workflow:**
1. Staff submits → PENDING_APPROVAL
2. Supervisor reviews → REJECTED
3. Staff corrects and resubmits → resubmissionCount++
4. New submission linked to previous

### Comprehensive Audit Log

**Every Action Tracked**
```javascript
auditLog: [{
  action: "submitted" | "approved" | "rejected" | "updated",
  performedBy: ObjectId (User),
  performedAt: Date,
  details: String // Human-readable action description
}]
```

**Example Audit Trail:**
```
2024-01-15 08:30 - Staff John (staff-id) - SUBMITTED - Checklist submitted
2024-01-15 10:00 - Supervisor Admin (admin-id) - REJECTED - Missing items in section B
2024-01-15 10:15 - Staff John (staff-id) - SUBMITTED - Resubmission after corrections
2024-01-15 10:45 - Supervisor Admin (admin-id) - APPROVED - Quality Score: 95
```

**Benefits:**
- Complete audit trail for compliance
- Track approval chain
- Identify slow supervisors
- Identify repeat offenders (staff always needing resubmission)

### Performance Optimization

**Strategic Indexes**
```javascript
{ shift: 1, staffMember: 1 }    // Find submission for specific shift+staff
{ status: 1, reviewedBy: 1 }    // Find pending submissions for supervisor
{ staffMember: 1, status: 1 }   // Find staff's submissions by status
{ station: 1, status: 1 }       // Find submissions by station
{ submittedAt: 1 }              // Time-range queries for reports
```

**Virtual Fields (Calculated)**
```javascript
completionPercentage // (completed / total) * 100
completedItemsCount  // Count of completed items
allMandatoryCompleted // Boolean check
displayStatus        // Human-readable status with emoji
```

### Atomic Operations

**All-or-Nothing Updates**
```javascript
// Approve operation is atomic:
1. Set status to APPROVED
2. Set reviewedBy and reviewedAt
3. Add audit log entry
4. All happen in single $set operation
```

## Relationships Summary

```
User (1) ──staff member──→ ChecklistSubmission (N)
                              ↓
                          Station (1)
                              ↑
                          Shift (1)
                              ↑
                        ChecklistTemplate (1)
                              ↑
                        Station (N)

User (1) ──supervisor──→ Shift (N)
User (1) ──supervisor──→ ChecklistSubmission (N)
```

## Design Patterns Used

### 1. Subdocument Pattern
- Items in ChecklistTemplate
- Items in ChecklistSubmission
- AssignedStaff in Shift

**Benefit:** Keep related data together, atomic operations

### 2. Reference Pattern
- User references (foreign keys)
- Station references
- Template references

**Benefit:** Normalize data, avoid duplication

### 3. Denormalization Pattern
- Template items copied to submission
- Staff info denormalized in shift

**Benefit:** Query performance, historical accuracy

### 4. Audit Pattern
- auditLog array in submissions
- timestamp tracking
- user tracking

**Benefit:** Compliance, debugging, analytics

### 5. Calculation Pattern
- Virtual fields for derived data
- Pre-save hooks for updates
- No stored redundant data

**Benefit:** Always consistent, single source of truth

## Scaling Considerations

### Current Scale (10-100 users)
- All features work perfectly
- No optimization needed

### Medium Scale (100-1000 users)
- Consider indexing strategies
- May need database replica sets
- API pagination becomes important

### Large Scale (1000+ users)
- Horizontal sharding by station
- Database replication for read scaling
- Archive old submissions to archive collection
- Consider time-series collection for reporting

## Next Steps

1. Verify all schemas compile without errors
2. Test schema validation
3. Proceed to STEP 6: JWT Authentication System
