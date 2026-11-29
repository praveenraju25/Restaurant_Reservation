import crypto from 'node:crypto';
import mongoose from 'mongoose';
import Restaurant from '../models/Restaurant.js';
import RestaurantTable from '../models/RestaurantTable.js';
import Reservation from '../models/Reservation.js';
import ReservationSlot from '../models/ReservationSlot.js';
import { env } from '../config/env.js';
import { getBookingEndTime, getSlotKeys, validateReservationTime } from '../utils/booking.js';
import { reservationSchema } from '../utils/validators.js';

function makeBookingReference() {
  return `DTR-${Date.now().toString(36).toUpperCase()}-${crypto.randomBytes(3).toString('hex').toUpperCase()}`;
}

export async function createReservation(req, res) {
  const parsed = reservationSchema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ message: 'Please provide valid reservation details.', errors: parsed.error.issues });

  const startAt = new Date(parsed.data.startAt);
  const timeError = validateReservationTime(startAt, env.RESERVATION_DURATION_MINUTES);
  if (timeError) return res.status(400).json({ message: timeError });

  const [restaurant, table] = await Promise.all([
    Restaurant.findOne({ _id: parsed.data.restaurantId, isActive: true }),
    RestaurantTable.findOne({ _id: parsed.data.tableId, restaurant: parsed.data.restaurantId, isActive: true })
  ]);
  if (!restaurant) return res.status(404).json({ message: 'Restaurant not found or is unavailable.' });
  if (!table) return res.status(404).json({ message: 'The selected table was not found.' });
  if (table.capacity < parsed.data.guests) {
    return res.status(400).json({ message: `This table can seat up to ${table.capacity} guests.` });
  }

  const endAt = getBookingEndTime(startAt, env.RESERVATION_DURATION_MINUTES);
  const slotKeys = getSlotKeys(startAt, endAt);
  const reservationId = new mongoose.Types.ObjectId();

  // Create a pending record first. Unique slot claims then make the table/time
  // reservation atomic across concurrent requests without requiring transactions.
  const reservation = await Reservation.create({
    _id: reservationId,
    bookingReference: makeBookingReference(),
    customer: req.user._id,
    restaurant: restaurant._id,
    table: table._id,
    guests: parsed.data.guests,
    startAt,
    endAt,
    status: 'pending',
    specialRequest: parsed.data.specialRequest
  });

  try {
    await ReservationSlot.insertMany(slotKeys.map((slotKey) => ({
      table: table._id,
      slotKey,
      reservation: reservation._id
    })), { ordered: true });
  } catch (error) {
    await ReservationSlot.deleteMany({ reservation: reservation._id });
    await Reservation.updateOne({ _id: reservation._id }, { $set: { status: 'failed' } });
    if (error?.code === 11000 || error?.writeErrors?.some((item) => item.code === 11000)) {
      return res.status(409).json({ message: 'Sorry, this table has just been booked for part of that time. Please choose another table or time.' });
    }
    throw error;
  }

  const confirmationUpdate = await Reservation.updateOne({ _id: reservation._id, status: 'pending' }, { $set: { status: 'confirmed' } });
  if (confirmationUpdate.modifiedCount !== 1) {
    await ReservationSlot.deleteMany({ reservation: reservation._id });
    await Reservation.updateOne({ _id: reservation._id }, { $set: { status: 'failed' } });
    return res.status(503).json({ message: 'The reservation could not be confirmed. Please try again.' });
  }
  const confirmed = await Reservation.findById(reservation._id)
    .populate('restaurant', 'name area city coverEmoji')
    .populate('table', 'tableNumber capacity zone')
    .lean();

  res.status(201).json({ reservation: confirmed });
}

export async function getMyReservations(req, res) {
  const reservations = await Reservation.find({ customer: req.user._id, status: { $in: ['confirmed', 'cancelled', 'expired'] } })
    .populate('restaurant', 'name area city coverEmoji cuisine')
    .populate('table', 'tableNumber capacity zone')
    .sort({ startAt: -1 })
    .lean();
  res.json({ reservations });
}

export async function cancelReservation(req, res) {
  if (!mongoose.isValidObjectId(req.params.id)) return res.status(400).json({ message: 'Invalid reservation ID.' });
  const filter = { _id: req.params.id, status: 'confirmed' };
  if (req.user.role !== 'admin') filter.customer = req.user._id;

  const reservation = await Reservation.findOneAndUpdate(filter, { $set: { status: 'cancelled' } }, { new: true })
    .populate('restaurant', 'name area city coverEmoji')
    .populate('table', 'tableNumber capacity zone');
  if (!reservation) return res.status(404).json({ message: 'Active reservation not found, or you do not have permission to cancel it.' });

  await ReservationSlot.deleteMany({ reservation: reservation._id });
  res.json({ message: 'Reservation cancelled successfully.', reservation });
}

export async function adminListReservations(req, res) {
  const reservations = await Reservation.find({ status: { $in: ['confirmed', 'cancelled', 'expired'] } })
    .populate('customer', 'name email')
    .populate('restaurant', 'name area city')
    .populate('table', 'tableNumber capacity zone')
    .sort({ startAt: -1 })
    .limit(300)
    .lean();
  res.json({ reservations });
}
