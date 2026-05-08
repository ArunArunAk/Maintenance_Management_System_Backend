/**
 * Admin Controller
 * Handles admin-specific operations
 */

const Station = require('../models/Station');
const ChecklistTemplate = require('../models/ChecklistTemplate');
const User = require('../models/User');
const Shift = require('../models/Shift');
const { successResponse } = require('../utils/responseFormatter');
const { HTTP_STATUS } = require('../constants');
const { asyncHandler } = require('../middleware/errorHandler');
const { ValidationError, NotFoundError } = require('../errors/AppError');

/**
 * STATION MANAGEMENT
 */

/**
 * POST /api/admin/stations
 * Create new station
 */
const createStation = asyncHandler(async (req, res) => {
  const { name, code, description, location, type, area, priority } = req.body;

  if (!name || !code) {
    throw new ValidationError('Name and code are required', {
      name: !name ? 'Required' : undefined,
      code: !code ? 'Required' : undefined,
    });
  }

  const station = new Station({
    name,
    code: code.toUpperCase(),
    description,
    location,
    type,
    area,
    priority,
  });

  await station.save();

  res.status(HTTP_STATUS.CREATED).json(
    successResponse(
      HTTP_STATUS.CREATED,
      'Station created successfully',
      station
    )
  );
});

/**
 * GET /api/admin/stations
 * Get all stations
 */
const getAllStations = asyncHandler(async (req, res) => {
  const { isActive = true, page = 1, limit = 10 } = req.query;

  const skip = (page - 1) * limit;
  const query = isActive !== 'false' ? { isActive: true } : {};

  const stations = await Station.find(query)
    .skip(skip)
    .limit(parseInt(limit))
    .sort({ name: 1 });

  const total = await Station.countDocuments(query);

  res.status(HTTP_STATUS.OK).json({
    success: true,
    statusCode: HTTP_STATUS.OK,
    message: 'Stations retrieved successfully',
    data: stations,
    pagination: {
      page: parseInt(page),
      limit: parseInt(limit),
      total,
      pages: Math.ceil(total / limit),
    },
    timestamp: new Date().toISOString(),
  });
});

/**
 * PUT /api/admin/stations/:id
 * Update station
 */
const updateStation = asyncHandler(async (req, res) => {
  const { id } = req.params;
  const { name, code, description, location, type, area, priority, isActive } =
    req.body;

  const station = await Station.findById(id);
  if (!station) {
    throw new NotFoundError('Station not found');
  }

  // Update fields
  if (name) station.name = name;
  if (code) station.code = code.toUpperCase();
  if (description !== undefined) station.description = description;
  if (location) station.location = location;
  if (type) station.type = type;
  if (area) station.area = area;
  if (priority) station.priority = priority;
  if (isActive !== undefined) station.isActive = isActive;

  await station.save();

  res.status(HTTP_STATUS.OK).json(
    successResponse(HTTP_STATUS.OK, 'Station updated successfully', station)
  );
});

/**
 * DELETE /api/admin/stations/:id
 * Delete station
 */
const deleteStation = asyncHandler(async (req, res) => {
  const { id } = req.params;

  const station = await Station.findByIdAndDelete(id);
  if (!station) {
    throw new NotFoundError('Station not found');
  }

  res.status(HTTP_STATUS.OK).json(
    successResponse(HTTP_STATUS.OK, 'Station deleted successfully', {
      id: station._id,
    })
  );
});

/**
 * CHECKLIST TEMPLATE MANAGEMENT
 */

/**
 * POST /api/admin/templates
 * Create checklist template
 */
const createTemplate = asyncHandler(async (req, res) => {
  const { name, code, description, items, applicableStations, frequency } =
    req.body;

  if (!name || !code || !items || items.length === 0) {
    throw new ValidationError('Name, code, and at least one item are required');
  }

  const template = new ChecklistTemplate({
    name,
    code: code.toUpperCase(),
    description,
    items,
    applicableStations,
    frequency,
    createdBy: req.user.userId,
  });

  await template.save();

  res.status(HTTP_STATUS.CREATED).json(
    successResponse(
      HTTP_STATUS.CREATED,
      'Template created successfully',
      template
    )
  );
});

/**
 * GET /api/admin/templates
 * Get all templates
 */
const getAllTemplates = asyncHandler(async (req, res) => {
  const { isActive = true, page = 1, limit = 10 } = req.query;

  const skip = (page - 1) * limit;
  const query = isActive !== 'false' ? { isActive: true } : {};

  const templates = await ChecklistTemplate.find(query)
    .skip(skip)
    .limit(parseInt(limit))
    .populate('createdBy', 'name email')
    .sort({ name: 1 });

  const total = await ChecklistTemplate.countDocuments(query);

  res.status(HTTP_STATUS.OK).json({
    success: true,
    statusCode: HTTP_STATUS.OK,
    message: 'Templates retrieved successfully',
    data: templates,
    pagination: {
      page: parseInt(page),
      limit: parseInt(limit),
      total,
      pages: Math.ceil(total / limit),
    },
    timestamp: new Date().toISOString(),
  });
});

/**
 * USER MANAGEMENT
 */

/**
 * POST /api/admin/users
 * Create new user
 */
const createUser = asyncHandler(async (req, res) => {
  const { name, email, password, role, phone, assignedStation } = req.body;

  if (!name || !email || !password) {
    throw new ValidationError('Name, email, and password are required');
  }

  const user = new User({
    name,
    email,
    password,
    role,
    phone,
    assignedStation,
  });

  await user.save();

  res.status(HTTP_STATUS.CREATED).json(
    successResponse(HTTP_STATUS.CREATED, 'User created successfully', user.toProfile())
  );
});

/**
 * GET /api/admin/users
 * Get all users
 */
const getAllUsers = asyncHandler(async (req, res) => {
  const { role, isActive = true, page = 1, limit = 10 } = req.query;

  const skip = (page - 1) * limit;
  const query = isActive !== 'false' ? { isActive: true } : {};

  if (role) {
    query.role = role;
  }

  const users = await User.find(query)
    .skip(skip)
    .limit(parseInt(limit))
    .populate('assignedStation', 'name code')
    .sort({ name: 1 });

  const total = await User.countDocuments(query);

  res.status(HTTP_STATUS.OK).json({
    success: true,
    statusCode: HTTP_STATUS.OK,
    message: 'Users retrieved successfully',
    data: users.map(u => u.toProfile()),
    pagination: {
      page: parseInt(page),
      limit: parseInt(limit),
      total,
      pages: Math.ceil(total / limit),
    },
    timestamp: new Date().toISOString(),
  });
});

/**
 * SHIFT MANAGEMENT
 */

/**
 * POST /api/admin/shifts
 * Create shift
 */
const createShift = asyncHandler(async (req, res) => {
  const { name, code, startTime, endTime, station, checklistTemplate } =
    req.body;

  if (!name || !code || !startTime || !endTime || !station || !checklistTemplate) {
    throw new ValidationError('All required fields must be provided');
  }

  const shift = new Shift({
    name,
    code: code.toUpperCase(),
    startTime,
    endTime,
    station,
    checklistTemplate,
  });

  await shift.save();
  await shift.populate('station', 'name code');
  await shift.populate('checklistTemplate', 'name');

  res.status(HTTP_STATUS.CREATED).json(
    successResponse(HTTP_STATUS.CREATED, 'Shift created successfully', shift)
  );
});

/**
 * GET /api/admin/shifts
 * Get all shifts
 */
const getAllShifts = asyncHandler(async (req, res) => {
  const { station, page = 1, limit = 10 } = req.query;

  const skip = (page - 1) * limit;
  const query = { isActive: true };

  if (station) {
    query.station = station;
  }

  const shifts = await Shift.find(query)
    .skip(skip)
    .limit(parseInt(limit))
    .populate('station', 'name code')
    .populate('checklistTemplate', 'name')
    .sort({ startTime: 1 });

  const total = await Shift.countDocuments(query);

  res.status(HTTP_STATUS.OK).json({
    success: true,
    statusCode: HTTP_STATUS.OK,
    message: 'Shifts retrieved successfully',
    data: shifts,
    pagination: {
      page: parseInt(page),
      limit: parseInt(limit),
      total,
      pages: Math.ceil(total / limit),
    },
    timestamp: new Date().toISOString(),
  });
});

module.exports = {
  // Stations
  createStation,
  getAllStations,
  updateStation,
  deleteStation,
  // Templates
  createTemplate,
  getAllTemplates,
  // Users
  createUser,
  getAllUsers,
  // Shifts
  createShift,
  getAllShifts,
};
