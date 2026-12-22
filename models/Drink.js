import mongoose from 'mongoose';

const drinkSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: [true, 'Drink name is required'],
      trim: true,
      minlength: [2, 'Drink name must be at least 2 characters'],
      maxlength: [80, 'Drink name must be under 80 characters'],
    },
    description: {
      type: String,
      required: [true, 'Description is required'],
      trim: true,
      maxlength: [320, 'Description must be under 320 characters'],
    },
    category: {
      type: String,
      required: [true, 'Category is required'],
      enum: {
        values: ['Espresso', 'Cold Coffee', 'Pour-Over', 'Tea & Matcha', 'Seasonal'],
        message: 'Invalid drink category',
      },
    },
    price: {
      type: Number,
      required: [true, 'Price is required'],
      min: [20, 'Price must be at least ₹20'],
      max: [10000, 'Price must be under ₹10,000'],
    },
    isIced: {
      type: Boolean,
      default: false,
    },
    tags: {
      type: [String],
      default: [],
    },
    inStock: {
      type: Boolean,
      default: true,
    },
    imageUrl: {
      type: String,
      default: '',
      trim: true,
    },
    tastingNotes: {
      type: String,
      default: '',
      trim: true,
      maxlength: [120, 'Tasting notes must be under 120 characters'],
    },
    sizeOz: {
      type: Number,
      default: 12,
      min: [2, 'Size must be at least 2 oz'],
      max: [32, 'Size must be at most 32 oz'],
    },
  },
  {
    timestamps: true,
  }
);

drinkSchema.index({ name: 'text', description: 'text' });

export const Drink = mongoose.models.Drink || mongoose.model('Drink', drinkSchema);
