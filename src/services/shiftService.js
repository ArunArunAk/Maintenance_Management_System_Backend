/**
 * Shift Service
 * Handles shift time validation, midnight crossover, and time utilities
 */

/**
 * Check if current time is within shift hours
 * Handles midnight crossover and timezone considerations
 * 
 * @param {Object} shift - Shift object with startTime and endTime (HH:MM format)
 * @returns {boolean} True if current time is within shift hours
 */
const isSubmissionWithinShiftTime = (shift) => {
  if (!shift || !shift.startTime || !shift.endTime) {
    return false;
  }

  const [startHour, startMin] = shift.startTime.split(':').map(Number);
  const [endHour, endMin] = shift.endTime.split(':').map(Number);

  const now = new Date();
  const currentMin = now.getHours() * 60 + now.getMinutes();
  const startInMin = startHour * 60 + startMin;
  const endInMin = endHour * 60 + endMin;

  // Handle shifts crossing midnight (e.g., 22:00 to 06:00)
  if (endInMin < startInMin) {
    // Shift spans midnight: either after start time OR before end time (next day)
    return currentMin >= startInMin || currentMin <= endInMin;
  }

  // Regular shift within same day
  return currentMin >= startInMin && currentMin <= endInMin;
};

/**
 * Get minutes remaining in current shift
 * Returns 0 if shift has ended
 * 
 * @param {Object} shift - Shift object with endTime (HH:MM format)
 * @returns {number} Minutes remaining (0 or greater)
 */
const getMinutesRemaining = (shift) => {
  if (!shift || !shift.endTime) {
    return 0;
  }

  const [endHour, endMin] = shift.endTime.split(':').map(Number);
  const now = new Date();
  const currentMin = now.getHours() * 60 + now.getMinutes();
  const endInMin = endHour * 60 + endMin;

  // Handle midnight crossover for next day
  if (endInMin < now.getHours() * 60 + now.getMinutes()) {
    // End time is actually next day
    const minutesUntilMidnight = (24 * 60) - currentMin;
    const minutesAfterMidnight = endInMin;
    return minutesUntilMidnight + minutesAfterMidnight;
  }

  return Math.max(0, endInMin - currentMin);
};

/**
 * Get time remaining as formatted string
 * Returns "HH:MM" or "00:00" if expired
 * 
 * @param {Object} shift - Shift object with endTime (HH:MM format)
 * @returns {string} Time remaining in HH:MM format
 */
const getTimeRemainingFormatted = (shift) => {
  const minutes = getMinutesRemaining(shift);
  const hours = Math.floor(minutes / 60);
  const mins = minutes % 60;
  return `${String(hours).padStart(2, '0')}:${String(mins).padStart(2, '0')}`;
};

/**
 * Check if shift has started
 * 
 * @param {Object} shift - Shift object with startTime (HH:MM format)
 * @returns {boolean} True if current time is after or equal to start time
 */
const hasShiftStarted = (shift) => {
  if (!shift || !shift.startTime) {
    return false;
  }

  const [startHour, startMin] = shift.startTime.split(':').map(Number);
  const now = new Date();
  const currentMin = now.getHours() * 60 + now.getMinutes();
  const startInMin = startHour * 60 + startMin;

  return currentMin >= startInMin;
};

/**
 * Check if submission is late (after shift end time)
 * 
 * @param {Object} shift - Shift object with endTime (HH:MM format)
 * @returns {boolean} True if current time is after shift end time
 */
const isSubmissionLate = (shift) => {
  if (!shift || !shift.endTime) {
    return false;
  }

  const [endHour, endMin] = shift.endTime.split(':').map(Number);
  const now = new Date();
  const currentMin = now.getHours() * 60 + now.getMinutes();
  const endInMin = endHour * 60 + endMin;

  // For midnight crossover shifts, submission after 24:00 is not "late"
  if (endInMin < (endHour * 60 + endMin)) {
    return currentMin > endInMin && currentMin < ((endHour + 24) * 60 + endMin);
  }

  return currentMin > endInMin;
};

/**
 * Get shift duration in minutes
 * 
 * @param {Object} shift - Shift object with startTime and endTime (HH:MM format)
 * @returns {number} Duration in minutes
 */
const getShiftDuration = (shift) => {
  if (!shift || !shift.startTime || !shift.endTime) {
    return 0;
  }

  const [startHour, startMin] = shift.startTime.split(':').map(Number);
  const [endHour, endMin] = shift.endTime.split(':').map(Number);

  const startInMin = startHour * 60 + startMin;
  const endInMin = endHour * 60 + endMin;

  // Handle midnight crossover
  if (endInMin < startInMin) {
    return (24 * 60 - startInMin) + endInMin;
  }

  return endInMin - startInMin;
};

/**
 * Validate shift time format
 * Expected format: "HH:MM" (24-hour format)
 * 
 * @param {string} time - Time string in HH:MM format
 * @returns {boolean} True if format is valid
 */
const isValidTimeFormat = (time) => {
  if (!time || typeof time !== 'string') {
    return false;
  }

  const timeRegex = /^([0-1][0-9]|2[0-3]):([0-5][0-9])$/;
  return timeRegex.test(time);
};

/**
 * Get shift status (not_started, in_progress, completed, unknown)
 * 
 * @param {Object} shift - Shift object with startTime and endTime
 * @returns {string} Shift status
 */
const getShiftStatus = (shift) => {
  if (!shift) return 'unknown';

  const withinShift = isSubmissionWithinShiftTime(shift);
  const started = hasShiftStarted(shift);
  const late = isSubmissionLate(shift);

  if (!started) {
    return 'not_started';
  }

  if (withinShift) {
    return 'in_progress';
  }

  if (late) {
    return 'completed_late';
  }

  return 'completed';
};

module.exports = {
  isSubmissionWithinShiftTime,
  getMinutesRemaining,
  getTimeRemainingFormatted,
  hasShiftStarted,
  isSubmissionLate,
  getShiftDuration,
  isValidTimeFormat,
  getShiftStatus
};
