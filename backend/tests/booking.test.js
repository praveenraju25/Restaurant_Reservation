import test from 'node:test';
import assert from 'node:assert/strict';
import { getBookingEndTime, getSlotKeys, isQuarterHour, validateReservationTime } from '../src/utils/booking.js';

test('90-minute reservation creates six 15-minute slot claims', () => {
  const start = new Date('2030-04-10T10:00:00.000Z');
  const end = getBookingEndTime(start, 90);
  assert.equal(end.toISOString(), '2030-04-10T11:30:00.000Z');
  assert.equal(getSlotKeys(start, end).length, 6);
});

test('slot keys use a half-open interval and do not include the end time', () => {
  const start = new Date('2030-04-10T10:00:00.000Z');
  const end = new Date('2030-04-10T10:30:00.000Z');
  const keys = getSlotKeys(start, end);
  assert.deepEqual(keys, [start.getTime(), start.getTime() + 15 * 60 * 1000]);
});

test('reservation starts must align to 15-minute intervals', () => {
  assert.equal(isQuarterHour(new Date('2030-04-10T10:15:00.000Z')), true);
  assert.equal(isQuarterHour(new Date('2030-04-10T10:10:00.000Z')), false);
});

test('invalid or past reservations are rejected', () => {
  const now = new Date('2030-04-10T09:00:00.000Z');
  assert.match(validateReservationTime(new Date('2030-04-10T08:00:00.000Z'), 90, now), /future/);
  assert.match(validateReservationTime(new Date('2030-04-10T09:10:00.000Z'), 90, now), /15-minute/);
});

test('slot keys identify same-time and partially overlapping reservations', () => {
  const firstStart = new Date('2030-04-10T10:00:00.000Z');
  const firstKeys = new Set(getSlotKeys(firstStart, getBookingEndTime(firstStart, 90)));
  const sameStart = new Date(firstStart);
  const partialStart = new Date(firstStart.getTime() + 75 * 60 * 1000);
  const partialKeys = getSlotKeys(partialStart, getBookingEndTime(partialStart, 90));

  assert.equal(partialKeys.some((key) => firstKeys.has(key)), true);
  assert.equal(getSlotKeys(sameStart, getBookingEndTime(sameStart, 90)).every((key) => firstKeys.has(key)), true);
});

test('adjacent reservations do not overlap because intervals are half-open', () => {
  const firstStart = new Date('2030-04-10T10:00:00.000Z');
  const firstKeys = new Set(getSlotKeys(firstStart, getBookingEndTime(firstStart, 90)));
  const adjacentStart = new Date(firstStart.getTime() + 90 * 60 * 1000);
  const adjacentKeys = getSlotKeys(adjacentStart, getBookingEndTime(adjacentStart, 90));

  assert.equal(adjacentKeys.some((key) => firstKeys.has(key)), false);
});
