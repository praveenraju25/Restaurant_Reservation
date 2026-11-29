import mongoose from 'mongoose';

const reservationSchema = new mongoose.Schema({
  bookingReference: { type: String, required: true, unique: true },
  customer: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
  restaurant: { type: mongoose.Schema.Types.ObjectId, ref: 'Restaurant', required: true, index: true },
  table: { type: mongoose.Schema.Types.ObjectId, ref: 'RestaurantTable', required: true, index: true },
  guests: { type: Number, required: true, min: 1, max: 20 },
  startAt: { type: Date, required: true },
  endAt: { type: Date, required: true },
  status: { type: String, enum: ['pending', 'confirmed', 'cancelled', 'failed', 'expired'], default: 'pending', index: true },
  specialRequest: { type: String, maxlength: 300, default: '' }
}, { timestamps: true });

reservationSchema.index({ customer: 1, startAt: -1 });
reservationSchema.index({ restaurant: 1, startAt: 1, status: 1 });

export default mongoose.model('Reservation', reservationSchema);
