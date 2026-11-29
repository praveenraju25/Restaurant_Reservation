import bcrypt from 'bcryptjs';
import { connectDatabase } from '../src/config/db.js';
import { env } from '../src/config/env.js';
import User from '../src/models/User.js';
import Restaurant from '../src/models/Restaurant.js';
import RestaurantTable from '../src/models/RestaurantTable.js';

const restaurants = [
  {
    name: 'Coconut & Curry', slug: 'coconut-and-curry', cuisine: 'Kerala', description: 'A relaxed dining space serving familiar Kerala flavours, seasonal seafood dishes and traditional favourites.', area: 'Kowdiar', city: 'Thiruvananthapuram', address: 'Sample Road, Kowdiar, Thiruvananthapuram', priceForTwo: 900, rating: 4.6, tags: ['Kerala', 'Family friendly', 'Seafood'], coverEmoji: '🥥',
    tables: [{ tableNumber: 'A1', capacity: 2, zone: 'Window' }, { tableNumber: 'A2', capacity: 2, zone: 'Indoor' }, { tableNumber: 'B1', capacity: 4, zone: 'Indoor' }, { tableNumber: 'B2', capacity: 4, zone: 'Outdoor' }, { tableNumber: 'C1', capacity: 6, zone: 'Private' }]
  },
  {
    name: 'The Saffron Table', slug: 'the-saffron-table', cuisine: 'North Indian', description: 'A contemporary restaurant with aromatic curries, freshly baked breads and a comfortable family dining area.', area: 'Vellayambalam', city: 'Thiruvananthapuram', address: 'Example Avenue, Vellayambalam, Thiruvananthapuram', priceForTwo: 1100, rating: 4.5, tags: ['North Indian', 'Vegetarian options', 'Family friendly'], coverEmoji: '🍛',
    tables: [{ tableNumber: 'T1', capacity: 2, zone: 'Window' }, { tableNumber: 'T2', capacity: 4, zone: 'Indoor' }, { tableNumber: 'T3', capacity: 4, zone: 'Indoor' }, { tableNumber: 'T4', capacity: 6, zone: 'Private' }]
  },
  {
    name: 'Olive & Oven', slug: 'olive-and-oven', cuisine: 'Italian', description: 'A casual Italian-inspired space offering wood-fired style pizzas, pasta and fresh salads.', area: 'Pattom', city: 'Thiruvananthapuram', address: 'Demo Street, Pattom, Thiruvananthapuram', priceForTwo: 1200, rating: 4.4, tags: ['Italian', 'Pizza', 'Casual dining'], coverEmoji: '🍕',
    tables: [{ tableNumber: 'O1', capacity: 2, zone: 'Window' }, { tableNumber: 'O2', capacity: 2, zone: 'Indoor' }, { tableNumber: 'O3', capacity: 4, zone: 'Indoor' }, { tableNumber: 'O4', capacity: 6, zone: 'Outdoor' }]
  },
  {
    name: 'Pepper Route', slug: 'pepper-route', cuisine: 'South Indian', description: 'A friendly neighbourhood restaurant serving South Indian meals, tiffin favourites and fresh juices.', area: 'Kesavadasapuram', city: 'Thiruvananthapuram', address: 'Illustration Lane, Kesavadasapuram, Thiruvananthapuram', priceForTwo: 650, rating: 4.2, tags: ['South Indian', 'Breakfast', 'Value'], coverEmoji: '🌶️',
    tables: [{ tableNumber: 'P1', capacity: 2, zone: 'Indoor' }, { tableNumber: 'P2', capacity: 4, zone: 'Indoor' }, { tableNumber: 'P3', capacity: 4, zone: 'Outdoor' }, { tableNumber: 'P4', capacity: 6, zone: 'Private' }]
  },
  {
    name: 'Blue Fig Bistro', slug: 'blue-fig-bistro', cuisine: 'Cafe & Bistro', description: 'A modern bistro for light meals, sandwiches, desserts and relaxed conversations.', area: 'Technopark', city: 'Thiruvananthapuram', address: 'Sample Campus Road, Technopark, Thiruvananthapuram', priceForTwo: 800, rating: 4.3, tags: ['Cafe', 'Desserts', 'Work friendly'], coverEmoji: '🫐',
    tables: [{ tableNumber: 'F1', capacity: 2, zone: 'Window' }, { tableNumber: 'F2', capacity: 2, zone: 'Indoor' }, { tableNumber: 'F3', capacity: 4, zone: 'Indoor' }]
  },
  {
    name: 'Harbour House', slug: 'harbour-house', cuisine: 'Seafood', description: 'A coastal-inspired dining room featuring seafood favourites and a calm outdoor seating section.', area: 'Shankhumukham', city: 'Thiruvananthapuram', address: 'Fictional Beach Road, Shankhumukham, Thiruvananthapuram', priceForTwo: 1400, rating: 4.7, tags: ['Seafood', 'Coastal', 'Outdoor seating'], coverEmoji: '🦐',
    tables: [{ tableNumber: 'H1', capacity: 2, zone: 'Window' }, { tableNumber: 'H2', capacity: 4, zone: 'Outdoor' }, { tableNumber: 'H3', capacity: 4, zone: 'Indoor' }, { tableNumber: 'H4', capacity: 6, zone: 'Private' }]
  }
];

async function seed() {
  await connectDatabase();

  for (const item of restaurants) {
    const { tables, ...restaurantData } = item;
    const restaurant = await Restaurant.findOneAndUpdate(
      { slug: restaurantData.slug },
      { $set: restaurantData },
      { upsert: true, new: true, setDefaultsOnInsert: true }
    );
    for (const tableData of tables) {
      await RestaurantTable.findOneAndUpdate(
        { restaurant: restaurant._id, tableNumber: tableData.tableNumber },
        { $set: { ...tableData, restaurant: restaurant._id, isActive: true } },
        { upsert: true, new: true, setDefaultsOnInsert: true }
      );
    }
  }

  if (env.SEED_ADMIN_EMAIL && env.SEED_ADMIN_PASSWORD) {
    const email = env.SEED_ADMIN_EMAIL.toLowerCase().trim();
    const existing = await User.findOne({ email });
    if (!existing) {
      const passwordHash = await bcrypt.hash(env.SEED_ADMIN_PASSWORD, 12);
      await User.create({ name: env.SEED_ADMIN_NAME, email, passwordHash, role: 'admin' });
      console.log(`Created administrator account: ${email}`);
    } else {
      console.log(`Administrator account already exists: ${email}`);
    }
  } else {
    console.log('Admin account skipped. Set SEED_ADMIN_EMAIL and SEED_ADMIN_PASSWORD in backend/.env to create one.');
  }

  console.log(`Seeded ${restaurants.length} fictional sample restaurants.`);
  await (await import('mongoose')).default.disconnect();
}

seed().catch(async (error) => {
  console.error(error);
  await (await import('mongoose')).default.disconnect().catch(() => {});
  process.exit(1);
});
