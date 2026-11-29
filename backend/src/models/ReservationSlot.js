import mongoose from 'mongoose';

// A unique claim per table and 15-minute time block protects against
// simultaneous requests attempting to reserve the same table.
const reservationSlotSchema = new mongoose.Schema({
  table: { type: mongoose.Schema.Types.ObjectId, ref: 'RestaurantTable', required: true },
  slotKey: { type: Number, required: true },
  reservation: { type: mongoose.Schema.Types.ObjectId, ref: 'Reservation', required: true, index: true },
  createdAt: { type: Date, default: Date.now }
}, { versionKey: false });

reservationSlotSchema.index({ table: 1, slotKey: 1 }, { unique: true });

export default mongoose.model('ReservationSlot', reservationSlotSchema);
