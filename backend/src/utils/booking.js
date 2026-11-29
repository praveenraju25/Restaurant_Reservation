export const SLOT_MINUTES = 15;
export const SLOT_MS = SLOT_MINUTES * 60 * 1000;

export function getBookingEndTime(startAt, durationMinutes = 90) {
  return new Date(startAt.getTime() + durationMinutes * 60 * 1000);
}

export function isQuarterHour(date) {
  return date instanceof Date
    && !Number.isNaN(date.getTime())
    && date.getUTCSeconds() === 0
    && date.getUTCMilliseconds() === 0
    && date.getUTCMinutes() % SLOT_MINUTES === 0;
}

export function getSlotKeys(startAt, endAt) {
  const start = startAt.getTime();
  const end = endAt.getTime();
  if (!Number.isFinite(start) || !Number.isFinite(end) || end <= start) {
    throw new Error('A valid start and end time are required.');
  }
  if (start % SLOT_MS !== 0 || end % SLOT_MS !== 0) {
    throw new Error('Reservation times must align to 15-minute intervals.');
  }

  const keys = [];
  for (let time = start; time < end; time += SLOT_MS) keys.push(time);
  return keys;
}

export function validateReservationTime(startAt, durationMinutes, now = new Date()) {
  if (!(startAt instanceof Date) || Number.isNaN(startAt.getTime())) {
    return 'Choose a valid reservation date and time.';
  }
  if (!isQuarterHour(startAt)) {
    return 'Choose a start time on a 15-minute interval.';
  }
  if (startAt.getTime() <= now.getTime()) {
    return 'Reservation must be in the future.';
  }
  if (startAt.getTime() > now.getTime() + 30 * 24 * 60 * 60 * 1000) {
    return 'Reservations can be made up to 30 days in advance.';
  }
  if (durationMinutes % SLOT_MINUTES !== 0) {
    return 'Configured reservation duration must be a multiple of 15 minutes.';
  }
  return null;
}
