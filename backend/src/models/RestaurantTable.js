import mongoose from 'mongoose';

const restaurantTableSchema = new mongoose.Schema({
  restaurant: { type: mongoose.Schema.Types.ObjectId, ref: 'Restaurant', required: true, index: true },
  tableNumber: { type: String, required: true, trim: true },
  capacity: { type: Number, required: true, min: 1, max: 20 },
  zone: { type: String, enum: ['Indoor', 'Outdoor', 'Window', 'Private'], default: 'Indoor' },
  isActive: { type: Boolean, default: true }
}, { timestamps: true });

restaurantTableSchema.index({ restaurant: 1, tableNumber: 1 }, { unique: true });

export default mongoose.model('RestaurantTable', restaurantTableSchema);
