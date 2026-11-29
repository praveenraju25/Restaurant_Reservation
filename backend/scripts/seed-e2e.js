import bcrypt from 'bcryptjs';
import mongoose from 'mongoose';
import Restaurant from '../src/models/Restaurant.js';
import RestaurantTable from '../src/models/RestaurantTable.js';
import User from '../src/models/User.js';

const testDatabaseName = 'restaurant_reservation_e2e_test';
if (process.env.NODE_ENV !== 'test' || !process.env.MONGODB_URI) {
  throw new Error('E2E fixtures may only be created with NODE_ENV=test and an explicit test database URI.');
}

const uri = new URL(process.env.MONGODB_URI);
if (!['127.0.0.1', 'localhost', '::1'].includes(uri.hostname)
  || decodeURIComponent(uri.pathname.slice(1)) !== testDatabaseName) {
  throw new Error('Refusing to create E2E fixtures outside the isolated E2E database.');
}

try {
  await mongoose.connect(process.env.MONGODB_URI);
  await Promise.all([Restaurant.init(), RestaurantTable.init()]);
  const restaurant = await Restaurant.findOneAndUpdate(
    { slug: 'e2e-sample-bistro' },
    {
      $set: {
        name: 'E2E Sample Bistro',
        cuisine: 'Italian',
        description: 'A temporary restaurant for browser-based reservation tests.',
        area: 'Test Area',
        city: 'Test City',
        address: '1 E2E Test Street',
        priceForTwo: 1000,
        rating: 4.5,
        tags: ['E2E'],
        coverEmoji: '🍽️',
        isActive: true
      }
    },
    { upsert: true, returnDocument: 'after', setDefaultsOnInsert: true }
  );
  await RestaurantTable.findOneAndUpdate(
    { restaurant: restaurant._id, tableNumber: 'E1' },
    { $set: { restaurant: restaurant._id, tableNumber: 'E1', capacity: 4, zone: 'Indoor', isActive: true } },
    { upsert: true, returnDocument: 'after', setDefaultsOnInsert: true }
  );
  const adminEmail = process.env.E2E_ADMIN_EMAIL;
  const adminPassword = process.env.E2E_ADMIN_PASSWORD;
  if (!adminEmail || !adminPassword) {
    throw new Error('E2E admin credentials were not provided to the isolated fixture setup.');
  }
  await User.findOneAndUpdate(
    { email: adminEmail },
    {
      $set: {
        name: 'E2E Administrator',
        email: adminEmail,
        passwordHash: await bcrypt.hash(adminPassword, 10),
        role: 'admin'
      }
    },
    { upsert: true, returnDocument: 'after', setDefaultsOnInsert: true }
  );
  console.log('Created isolated E2E restaurant, table, and administrator fixtures.');
} finally {
  await mongoose.disconnect();
}
