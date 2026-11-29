import assert from 'node:assert/strict';
import { after, before, beforeEach, test } from 'node:test';

if (process.env.NODE_ENV && process.env.NODE_ENV !== 'test') {
  throw new Error('Integration tests require NODE_ENV=test.');
}

process.env.NODE_ENV = 'test';
process.env.JWT_SECRET = 'integration-test-secret-0123456789-abcdef';
process.env.CLIENT_ORIGIN = 'http://localhost:5173';

let app;
let request;
let mongoose;
let mongoServer;
let User;
let Restaurant;
let RestaurantTable;
let Reservation;
let ReservationSlot;
let emailCounter = 0;
const testDatabaseName = 'restaurant_reservation_test';

before(async () => {
  const { MongoMemoryServer } = await import('mongodb-memory-server');
  mongoServer = await MongoMemoryServer.create();
  const testUri = mongoServer.getUri(testDatabaseName);
  const parsedUri = new URL(testUri);
  const actualDatabaseName = decodeURIComponent(parsedUri.pathname.slice(1));
  if (!['127.0.0.1', 'localhost', '::1'].includes(parsedUri.hostname)
    || actualDatabaseName !== testDatabaseName) {
    throw new Error('Refusing to run integration tests against a non-isolated MongoDB URI.');
  }
  process.env.MONGODB_URI = testUri;

  mongoose = (await import('mongoose')).default;
  const { env } = await import('../src/config/env.js');
  assert.equal(env.NODE_ENV, 'test');
  assert.equal(env.MONGODB_URI, testUri);

  app = (await import('../src/app.js')).default;
  request = (await import('supertest')).default;
  ({ default: User } = await import('../src/models/User.js'));
  ({ default: Restaurant } = await import('../src/models/Restaurant.js'));
  ({ default: RestaurantTable } = await import('../src/models/RestaurantTable.js'));
  ({ default: Reservation } = await import('../src/models/Reservation.js'));
  ({ default: ReservationSlot } = await import('../src/models/ReservationSlot.js'));

  await mongoose.connect(testUri);
  await Promise.all([User.init(), Restaurant.init(), RestaurantTable.init(), Reservation.init(), ReservationSlot.init()]);
});

beforeEach(async () => {
  await Promise.all(Object.values(mongoose.connection.collections).map((collection) => collection.deleteMany({})));
  emailCounter = 0;
});

after(async () => {
  if (mongoose?.connection?.readyState === 1) {
    const databaseName = mongoose.connection.name;
    if (databaseName !== testDatabaseName) {
      throw new Error('Refusing to clean up a database outside the integration-test database.');
    }
    await mongoose.connection.dropDatabase();
    await mongoose.disconnect();
  }
  await mongoServer?.stop();
});

function futureQuarterHour(daysAhead = 2) {
  const slotLength = 15 * 60 * 1000;
  return new Date(Math.ceil((Date.now() + daysAhead * 24 * 60 * 60 * 1000) / slotLength) * slotLength);
}

async function registerCustomer() {
  emailCounter += 1;
  const response = await request(app)
    .post('/api/auth/register')
    .send({ name: 'Test Customer', email: `customer${emailCounter}@example.test`, password: 'TestPassword123' });
  assert.equal(response.status, 201, response.body.message);
  return { token: response.body.token, user: response.body.user };
}

async function createAdminAndLogin() {
  emailCounter += 1;
  const email = `admin${emailCounter}@example.test`;
  const password = 'TestAdminPassword123';
  const bcrypt = await import('bcryptjs');
  await User.create({
    name: 'Test Admin',
    email,
    passwordHash: await bcrypt.hash(password, 4),
    role: 'admin'
  });
  const response = await request(app).post('/api/auth/login').send({ email, password });
  assert.equal(response.status, 200);
  return response.body.token;
}

async function createRestaurantAndTable(capacity = 4) {
  const restaurant = await Restaurant.create({
    name: 'Integration Bistro',
    slug: `integration-bistro-${emailCounter++}`,
    cuisine: 'Italian',
    description: 'A restaurant fixture for isolated integration tests.',
    area: 'Test Area',
    city: 'Test City',
    address: '1 Test Street',
    priceForTwo: 1000
  });
  const table = await RestaurantTable.create({
    restaurant: restaurant._id,
    tableNumber: 'T1',
    capacity,
    zone: 'Indoor'
  });
  return { restaurant, table };
}

function reservationBody(restaurant, table, startAt = futureQuarterHour()) {
  return {
    restaurantId: restaurant._id.toString(),
    tableId: table._id.toString(),
    guests: 2,
    startAt: startAt.toISOString()
  };
}

async function checkAvailability(restaurant, startAt = futureQuarterHour(), guests = 2) {
  return request(app)
    .get(`/api/restaurants/${restaurant._id}/availability`)
    .query({ startAt: startAt.toISOString(), guests: String(guests) });
}

test('registration, login, password persistence and duplicate registration', async () => {
  const email = 'registration@example.test';
  const registration = await request(app).post('/api/auth/register').send({
    name: 'Test Customer',
    email,
    password: 'TestPassword123'
  });
  assert.equal(registration.status, 201);
  assert.ok(registration.body.token);
  assert.equal(registration.body.user.email, email);
  assert.equal(Object.hasOwn(registration.body.user, 'passwordHash'), false);

  const savedUser = await User.findOne({ email }).select('+passwordHash');
  assert.ok(savedUser.passwordHash);
  assert.notEqual(savedUser.passwordHash, 'TestPassword123');

  const login = await request(app).post('/api/auth/login').send({ email, password: 'TestPassword123' });
  assert.equal(login.status, 200);
  assert.ok(login.body.token);
  const invalidLogin = await request(app).post('/api/auth/login').send({ email, password: 'wrong-password' });
  assert.equal(invalidLogin.status, 401);
  const duplicate = await request(app).post('/api/auth/register').send({
    name: 'Test Customer',
    email,
    password: 'TestPassword123'
  });
  assert.equal(duplicate.status, 409);
});

test('authentication protects customer routes and admin authorization is role-based', async () => {
  const unauthenticated = await request(app).get('/api/reservations/mine');
  assert.equal(unauthenticated.status, 401);

  const customer = await registerCustomer();
  const deniedAdminAccess = await request(app)
    .get('/api/reservations/admin/all')
    .set('Authorization', `Bearer ${customer.token}`);
  assert.equal(deniedAdminAccess.status, 403);

  const adminToken = await createAdminAndLogin();
  const allowedAdminAccess = await request(app)
    .get('/api/reservations/admin/all')
    .set('Authorization', `Bearer ${adminToken}`);
  assert.equal(allowedAdminAccess.status, 200);
});

test('restaurant detail, admin restaurant creation and table management APIs', async () => {
  const { restaurant, table } = await createRestaurantAndTable();
  const list = await request(app).get('/api/restaurants');
  assert.equal(list.status, 200);
  assert.ok(list.body.restaurants.some((item) => item._id === restaurant._id.toString()));

  const detail = await request(app).get(`/api/restaurants/${restaurant._id}`);
  assert.equal(detail.status, 200);
  assert.equal(detail.body.tables.length, 1);
  assert.equal(detail.body.tables[0]._id, table._id.toString());

  const customer = await registerCustomer();
  const deniedRestaurantList = await request(app)
    .get('/api/restaurants/admin/all')
    .set('Authorization', `Bearer ${customer.token}`);
  assert.equal(deniedRestaurantList.status, 403);
  const deniedCreate = await request(app)
    .post('/api/restaurants')
    .set('Authorization', `Bearer ${customer.token}`)
    .send({});
  assert.equal(deniedCreate.status, 403);

  const adminToken = await createAdminAndLogin();
  const adminList = await request(app)
    .get('/api/restaurants/admin/all')
    .set('Authorization', `Bearer ${adminToken}`);
  assert.equal(adminList.status, 200);
  assert.ok(adminList.body.restaurants.some((item) => (
    item._id === restaurant._id.toString() && item.tables.length === 1
  )));

  const create = await request(app)
    .post('/api/restaurants')
    .set('Authorization', `Bearer ${adminToken}`)
    .send({
      name: 'Admin Created',
      cuisine: 'Indian',
      description: 'A valid restaurant created by an administrator.',
      area: 'Central',
      city: 'Test City',
      address: '2 Test Street',
      priceForTwo: 900
    });
  assert.equal(create.status, 201, create.body.message);

  const addTable = await request(app)
    .post(`/api/restaurants/${create.body.restaurant._id}/tables`)
    .set('Authorization', `Bearer ${adminToken}`)
    .send({ tableNumber: 'A1', capacity: 4 });
  assert.equal(addTable.status, 201, addTable.body.message);

  const updateTable = await request(app)
    .patch(`/api/restaurants/${create.body.restaurant._id}/tables/${addTable.body.table._id}`)
    .set('Authorization', `Bearer ${adminToken}`)
    .send({ capacity: 6, isActive: false });
  assert.equal(updateTable.status, 200, updateTable.body.message);
  assert.equal(updateTable.body.table.capacity, 6);
  assert.equal(updateTable.body.table.isActive, false);

  const deactivateRestaurant = await request(app)
    .patch(`/api/restaurants/${create.body.restaurant._id}`)
    .set('Authorization', `Bearer ${adminToken}`)
    .send({ isActive: false });
  assert.equal(deactivateRestaurant.status, 200);
  const inactiveList = await request(app)
    .get('/api/restaurants/admin/all')
    .set('Authorization', `Bearer ${adminToken}`);
  assert.equal(inactiveList.status, 200);
  assert.equal(inactiveList.body.restaurants.find((item) => item._id === create.body.restaurant._id).isActive, false);
});

test('availability filters by table capacity and persisted reservations', async () => {
  const { restaurant, table } = await createRestaurantAndTable(4);
  const startAt = futureQuarterHour();
  const tooManyGuests = await checkAvailability(restaurant, startAt, 5);
  assert.equal(tooManyGuests.status, 200);
  assert.deepEqual(tooManyGuests.body.availableTables, []);

  const customer = await registerCustomer();
  const booking = await request(app)
    .post('/api/reservations')
    .set('Authorization', `Bearer ${customer.token}`)
    .send(reservationBody(restaurant, table, startAt));
  assert.equal(booking.status, 201, booking.body.message);
  assert.equal(booking.body.reservation.status, 'confirmed');
  assert.equal(await Reservation.countDocuments({ status: 'confirmed' }), 1);

  const unavailable = await checkAvailability(restaurant, startAt);
  assert.equal(unavailable.body.availableTables.length, 0);
  const history = await request(app)
    .get('/api/reservations/mine')
    .set('Authorization', `Bearer ${customer.token}`);
  assert.equal(history.status, 200);
  assert.equal(history.body.reservations.length, 1);
  assert.equal(history.body.reservations[0].bookingReference, booking.body.reservation.bookingReference);
});

test('same-time and partially overlapping reservations conflict; adjacent reservations succeed', async () => {
  const { restaurant, table } = await createRestaurantAndTable();
  const customer = await registerCustomer();
  const startAt = futureQuarterHour();
  const first = await request(app)
    .post('/api/reservations')
    .set('Authorization', `Bearer ${customer.token}`)
    .send(reservationBody(restaurant, table, startAt));
  assert.equal(first.status, 201);

  const sameTime = await request(app)
    .post('/api/reservations')
    .set('Authorization', `Bearer ${customer.token}`)
    .send(reservationBody(restaurant, table, startAt));
  assert.equal(sameTime.status, 409);

  const partialOverlap = new Date(startAt.getTime() + 75 * 60 * 1000);
  const overlapping = await request(app)
    .post('/api/reservations')
    .set('Authorization', `Bearer ${customer.token}`)
    .send(reservationBody(restaurant, table, partialOverlap));
  assert.equal(overlapping.status, 409);

  const adjacent = new Date(startAt.getTime() + 90 * 60 * 1000);
  const nonOverlapping = await request(app)
    .post('/api/reservations')
    .set('Authorization', `Bearer ${customer.token}`)
    .send(reservationBody(restaurant, table, adjacent));
  assert.equal(nonOverlapping.status, 201, nonOverlapping.body.message);
});

test('cancellation releases slot claims and restores availability', async () => {
  const { restaurant, table } = await createRestaurantAndTable();
  const customer = await registerCustomer();
  const startAt = futureQuarterHour();
  const booking = await request(app)
    .post('/api/reservations')
    .set('Authorization', `Bearer ${customer.token}`)
    .send(reservationBody(restaurant, table, startAt));
  assert.equal(booking.status, 201);

  const cancelled = await request(app)
    .patch(`/api/reservations/${booking.body.reservation._id}/cancel`)
    .set('Authorization', `Bearer ${customer.token}`);
  assert.equal(cancelled.status, 200);
  assert.equal(cancelled.body.reservation.status, 'cancelled');
  assert.equal(await ReservationSlot.countDocuments({ reservation: booking.body.reservation._id }), 0);

  const availability = await checkAvailability(restaurant, startAt);
  assert.equal(availability.body.availableTables.length, 1);
  assert.equal(availability.body.availableTables[0]._id, table._id.toString());
});

test('simultaneous requests for one table and time confirm exactly one booking', async () => {
  const { restaurant, table } = await createRestaurantAndTable();
  const [firstCustomer, secondCustomer] = await Promise.all([registerCustomer(), registerCustomer()]);
  const startAt = futureQuarterHour();
  const payload = reservationBody(restaurant, table, startAt);

  const [first, second] = await Promise.all([
    request(app).post('/api/reservations').set('Authorization', `Bearer ${firstCustomer.token}`).send(payload),
    request(app).post('/api/reservations').set('Authorization', `Bearer ${secondCustomer.token}`).send(payload)
  ]);
  assert.deepEqual([first.status, second.status].sort(), [201, 409]);
  assert.equal(await Reservation.countDocuments({ status: 'confirmed' }), 1);
  assert.equal(await ReservationSlot.countDocuments({ table: table._id }), 6);
});

test('customers cannot cancel another customer reservation', async () => {
  const { restaurant, table } = await createRestaurantAndTable();
  const [owner, otherCustomer] = await Promise.all([registerCustomer(), registerCustomer()]);
  const booking = await request(app)
    .post('/api/reservations')
    .set('Authorization', `Bearer ${owner.token}`)
    .send(reservationBody(restaurant, table));
  assert.equal(booking.status, 201);

  const denied = await request(app)
    .patch(`/api/reservations/${booking.body.reservation._id}/cancel`)
    .set('Authorization', `Bearer ${otherCustomer.token}`);
  assert.equal(denied.status, 404);
  assert.equal(await Reservation.countDocuments({ status: 'confirmed' }), 1);
});

test('admin can cancel any customer reservation and release its table slots', async () => {
  const { restaurant, table } = await createRestaurantAndTable();
  const customer = await registerCustomer();
  const adminToken = await createAdminAndLogin();
  const startAt = futureQuarterHour();
  const booking = await request(app)
    .post('/api/reservations')
    .set('Authorization', `Bearer ${customer.token}`)
    .send(reservationBody(restaurant, table, startAt));
  assert.equal(booking.status, 201);

  const adminReservations = await request(app)
    .get('/api/reservations/admin/all')
    .set('Authorization', `Bearer ${adminToken}`);
  assert.equal(adminReservations.status, 200);
  assert.equal(adminReservations.body.reservations.length, 1);
  assert.equal(adminReservations.body.reservations[0].customer.email, customer.user.email);

  const cancelled = await request(app)
    .patch(`/api/reservations/${booking.body.reservation._id}/cancel`)
    .set('Authorization', `Bearer ${adminToken}`);
  assert.equal(cancelled.status, 200);
  assert.equal(cancelled.body.reservation.status, 'cancelled');
  assert.equal(await ReservationSlot.countDocuments({ reservation: booking.body.reservation._id }), 0);

  const availability = await checkAvailability(restaurant, startAt);
  assert.equal(availability.body.availableTables.length, 1);
});
