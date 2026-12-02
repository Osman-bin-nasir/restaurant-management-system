import mongoose from 'mongoose';

const menuItemSchema = new mongoose.Schema({
  name: { type: String, required: true },
  category: { type: String, required: true },
  price: { type: Number, required: true },
  description: String,
  image: String,
  cookingTime: { type: Number, default: 10 }, // in minutes
  availability: { type: Boolean, default: true },
  ingredients: [{ type: String }],
  branchId: { type: mongoose.Schema.Types.ObjectId, ref: 'Branch', required: true }
}, { timestamps: true });

menuItemSchema.index({ name: 1, branchId: 1 }, { unique: true });
menuItemSchema.index({ branchId: 1, availability: 1, category: 1 });

export default mongoose.model('MenuItem', menuItemSchema);
