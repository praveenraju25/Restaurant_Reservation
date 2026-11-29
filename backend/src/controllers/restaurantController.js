import mongoose from 'mongoose';
import Restaurant from '../models/Restaurant.js';
import RestaurantTable from '../models/RestaurantTable.js';
import ReservationSlot from '../models/ReservationSlot.js';
import { env } from '../config/env.js';
import { getBookingEndTime, getSlotKeys, validateReservationTime } from '../utils/booking.js';
import {
  restaurantSchema,
  restaurantUpdateSchema,
  tableSchema,
  tableUpdateSchema
} from '../utils/validators.js';

function slugify(value) {
  return value.toLowerCase().trim().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
}

export async function listRestaurants(req, res) {
  const { q = '', city = '' } = req.query;
  const filter = { isActive: true };
  if (city) filter.city = new RegExp(escapeRegex(String(city)), 'i');
  if (q) {
    const pattern = new RegExp(escapeRegex(String(q).slice(0, 60)), 'i');
    filter.$or = [{ name: pattern }, { cuisine: pattern }, { area: pattern }, { city: pattern }, { tags: pattern }];
  }
  const restaurants = await Restaurant.find(filter).sort({ rating: -1, name: 1 }).lean();
  res.json({ restaurants });
}

export async function adminListRestaurants(req, res) {
  const restaurants = await Restaurant.find().sort({ isActive: -1, name: 1 }).lean();
  const tables = restaurants.length
    ? await RestaurantTable.find({ restaurant: { $in: restaurants.map((item) => item._id) } })
      .sort({ capacity: 1, tableNumber: 1 })
      .lean()
    : [];
  const tablesByRestaurant = new Map();
  for (const table of tables) {
    const restaurantId = table.restaurant.toString();
    const restaurantTables = tablesByRestaurant.get(restaurantId) || [];
    restaurantTables.push(table);
    tablesByRestaurant.set(restaurantId, restaurantTables);
  }
  res.json({
    restaurants: restaurants.map((restaurant) => ({
      ...restaurant,
      tables: tablesByRestaurant.get(restaurant._id.toString()) || []
    }))
  });
}

export async function getRestaurant(req, res) {
  if (!mongoose.isValidObjectId(req.params.id)) return res.status(400).json({ message: 'Invalid restaurant ID.' });
  const restaurant = await Restaurant.findOne({ _id: req.params.id, isActive: true }).lean();
  if (!restaurant) return res.status(404).json({ message: 'Restaurant not found.' });
  const tables = await RestaurantTable.find({ restaurant: restaurant._id, isActive: true }).sort({ capacity: 1, tableNumber: 1 }).lean();
  res.json({ restaurant, tables });
}

export async function getAvailability(req, res) {
  const { startAt, guests } = req.query;
  const start = new Date(String(startAt || ''));
  const guestCount = Number(guests);
  const timeError = validateReservationTime(start, env.RESERVATION_DURATION_MINUTES);
  if (timeError) return res.status(400).json({ message: timeError });
  if (!Number.isInteger(guestCount) || guestCount < 1 || guestCount > 20) {
    return res.status(400).json({ message: 'Guest count must be between 1 and 20.' });
  }
  if (!mongoose.isValidObjectId(req.params.id)) return res.status(400).json({ message: 'Invalid restaurant ID.' });

  const restaurant = await Restaurant.findOne({ _id: req.params.id, isActive: true }).select('_id');
  if (!restaurant) return res.status(404).json({ message: 'Restaurant not found.' });

  const tables = await RestaurantTable.find({ restaurant: restaurant._id, isActive: true, capacity: { $gte: guestCount } }).sort({ capacity: 1 }).lean();
  if (!tables.length) return res.json({ availableTables: [], durationMinutes: env.RESERVATION_DURATION_MINUTES });

  const end = getBookingEndTime(start, env.RESERVATION_DURATION_MINUTES);
  const slotKeys = getSlotKeys(start, end);
  const claims = await ReservationSlot.find({ table: { $in: tables.map((table) => table._id) }, slotKey: { $in: slotKeys } }).select('table slotKey').lean();
  const occupied = new Set(claims.map((claim) => `${claim.table.toString()}:${claim.slotKey}`));

  const availableTables = tables.filter((table) => !slotKeys.some((key) => occupied.has(`${table._id.toString()}:${key}`)));
  res.json({ availableTables, durationMinutes: env.RESERVATION_DURATION_MINUTES, startAt: start.toISOString(), endAt: end.toISOString() });
}

export async function adminCreateRestaurant(req, res) {
  const parsed = restaurantSchema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ message: 'Please check the restaurant details.', errors: parsed.error.issues });
  const slugBase = slugify(parsed.data.name) || `restaurant-${Date.now()}`;
  let slug = slugBase;
  let suffix = 2;
  while (await Restaurant.exists({ slug })) slug = `${slugBase}-${suffix++}`;
  const restaurant = await Restaurant.create({ ...parsed.data, slug });
  res.status(201).json({ restaurant });
}

export async function adminAddTable(req, res) {
  const parsed = tableSchema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ message: 'Please check the table details.', errors: parsed.error.issues });
  if (!mongoose.isValidObjectId(req.params.id)) return res.status(400).json({ message: 'Invalid restaurant ID.' });
  const restaurant = await Restaurant.findOne({ _id: req.params.id, isActive: true });
  if (!restaurant) return res.status(404).json({ message: 'Restaurant not found.' });
  const table = await RestaurantTable.create({ ...parsed.data, restaurant: restaurant._id });
  res.status(201).json({ table });
}

export async function adminUpdateTable(req, res) {
  if (!mongoose.isValidObjectId(req.params.id)) return res.status(400).json({ message: 'Invalid restaurant ID.' });
  if (!mongoose.isValidObjectId(req.params.tableId)) return res.status(400).json({ message: 'Invalid table ID.' });
  const parsed = tableUpdateSchema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ message: 'Please check the table details.', errors: parsed.error.issues });

  const table = await RestaurantTable.findOneAndUpdate(
    { _id: req.params.tableId, restaurant: req.params.id },
    parsed.data,
    { new: true, runValidators: true }
  );
  if (!table) return res.status(404).json({ message: 'Table not found for this restaurant.' });
  res.json({ table });
}

export async function adminUpdateRestaurant(req, res) {
  if (!mongoose.isValidObjectId(req.params.id)) return res.status(400).json({ message: 'Invalid restaurant ID.' });
  const parsed = restaurantUpdateSchema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ message: 'Please check the restaurant details.', errors: parsed.error.issues });
  const restaurant = await Restaurant.findByIdAndUpdate(req.params.id, parsed.data, { new: true, runValidators: true });
  if (!restaurant) return res.status(404).json({ message: 'Restaurant not found.' });
  res.json({ restaurant });
}

function escapeRegex(value) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}
