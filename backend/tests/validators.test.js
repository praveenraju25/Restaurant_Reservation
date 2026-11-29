import test from 'node:test';
import assert from 'node:assert/strict';
import {
  loginSchema,
  registerSchema,
  reservationSchema,
  restaurantSchema,
  restaurantUpdateSchema,
  tableSchema,
  tableUpdateSchema
} from '../src/utils/validators.js';

test('registration and login validation enforce required identity and password fields', () => {
  assert.equal(registerSchema.safeParse({ name: 'A', email: 'not-an-email', password: 'short' }).success, false);
  assert.equal(registerSchema.safeParse({ name: 'Ada Lovelace', email: 'ada@example.com', password: 'password123' }).success, true);
  assert.equal(loginSchema.safeParse({ email: 'ada@example.com', password: 'password123' }).success, true);
  assert.equal(loginSchema.safeParse({ email: 'ada@example.com', password: '' }).success, false);
});

test('reservation validation requires valid identifiers, guest count and offset datetime', () => {
  const validReservation = {
    restaurantId: '0123456789abcdef01234567',
    tableId: 'fedcba9876543210fedcba98',
    guests: '2',
    startAt: '2030-04-10T10:00:00.000Z'
  };
  assert.equal(reservationSchema.safeParse(validReservation).success, true);
  assert.equal(reservationSchema.safeParse({ ...validReservation, guests: 21 }).success, false);
  assert.equal(reservationSchema.safeParse({ ...validReservation, tableId: 'invalid' }).success, false);
  assert.equal(reservationSchema.safeParse({ ...validReservation, startAt: 'not-a-date' }).success, false);
});

test('restaurant and table creation validation enforce required fields and bounds', () => {
  const validRestaurant = {
    name: 'Sample Dining',
    cuisine: 'Italian',
    description: 'A welcoming restaurant for a relaxed meal.',
    area: 'Central',
    city: 'Sample City',
    address: '1 Sample Street',
    priceForTwo: '1200'
  };
  assert.equal(restaurantSchema.safeParse(validRestaurant).success, true);
  assert.equal(restaurantSchema.safeParse({ ...validRestaurant, priceForTwo: -1 }).success, false);
  assert.deepEqual(tableSchema.parse({ tableNumber: ' T1 ', capacity: '4' }), {
    tableNumber: 'T1',
    capacity: 4,
    zone: 'Indoor'
  });
  assert.equal(tableSchema.safeParse({ tableNumber: 'T1', capacity: 0 }).success, false);
});

test('table updates accept valid editable fields and deactivation', () => {
  assert.deepEqual(
    tableUpdateSchema.parse({ tableNumber: ' T02 ', capacity: '4', isActive: false }),
    { tableNumber: 'T02', capacity: 4, isActive: false }
  );
});

test('table updates reject empty or invalid changes', () => {
  assert.equal(tableUpdateSchema.safeParse({}).success, false);
  assert.equal(tableUpdateSchema.safeParse({ capacity: 0 }).success, false);
  assert.equal(tableUpdateSchema.safeParse({ zone: 'Rooftop' }).success, false);
});

test('restaurant updates allow deactivation and reject empty changes', () => {
  assert.deepEqual(restaurantUpdateSchema.parse({ isActive: false }), { isActive: false });
  assert.equal(restaurantUpdateSchema.safeParse({}).success, false);
});
