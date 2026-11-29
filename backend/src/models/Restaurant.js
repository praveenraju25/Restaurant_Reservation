import mongoose from 'mongoose';

const restaurantSchema = new mongoose.Schema({
  name: { type: String, required: true, trim: true, maxlength: 100 },
  slug: { type: String, required: true, unique: true, lowercase: true, trim: true },
  cuisine: { type: String, required: true, trim: true },
  description: { type: String, required: true, maxlength: 1200 },
  area: { type: String, required: true, trim: true },
  city: { type: String, required: true, trim: true },
  address: { type: String, required: true, trim: true },
  priceForTwo: { type: Number, min: 0, default: 800 },
  rating: { type: Number, min: 0, max: 5, default: 4.2 },
  tags: [{ type: String, trim: true }],
  coverEmoji: { type: String, default: '🍽️' },
  isActive: { type: Boolean, default: true }
}, { timestamps: true });

restaurantSchema.index({ city: 1, isActive: 1 });
restaurantSchema.index({ name: 'text', cuisine: 'text', area: 'text', city: 'text' });

export default mongoose.model('Restaurant', restaurantSchema);
