const mongoose = require('mongoose');

const MENU_CATEGORIES = [
  'Coffee & Beverages',
  'Tea & Hot Drinks',
  'Milkshakes & Juices',
  'Burgers & Sandwiches',
  'Pizza & Pasta',
  'Snacks & Sides',
  'Cakes & Desserts',
];

const customizationSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true, maxlength: 60 },
    options: {
      type: [{ type: String, trim: true, maxlength: 60 }],
      default: [],
    },
    optionPrices: { type: Map, of: { type: Number, min: 0 }, default: {} },
    price: { type: Number, min: 0, default: 0 },
  },
  { _id: false }
);

const menuItemSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: [true, 'Menu item name is required'],
      trim: true,
      minlength: 2,
      maxlength: 80,
    },
    description: {
      type: String,
      required: [true, 'Description is required'],
      trim: true,
      minlength: 5,
      maxlength: 500,
    },
    category: { type: String, required: true, enum: MENU_CATEGORIES, index: true },
    price: { type: Number, required: true, min: 1, max: 100000 },
    image: { type: String, trim: true, default: '', maxlength: 1000 },
    customizations: { type: [customizationSchema], default: [] },
    isAvailable: { type: Boolean, default: true, index: true },
    tags: { type: [{ type: String, trim: true, maxlength: 40 }], default: [] },
    isIced: { type: Boolean, default: false },
    tastingNotes: { type: String, trim: true, default: '', maxlength: 120 },
    sizeOz: { type: Number, min: 1, max: 64, default: 12 },
  },
  { timestamps: true, toJSON: { virtuals: true }, toObject: { virtuals: true } }
);

menuItemSchema.index({ name: 'text', description: 'text', category: 'text' });
menuItemSchema.virtual('inStock')
  .get(function getInStock() { return this.isAvailable; })
  .set(function setInStock(value) { this.isAvailable = value; });
menuItemSchema.virtual('imageUrl')
  .get(function getImageUrl() { return this.image; })
  .set(function setImageUrl(value) { this.image = value; });

const MenuItem =
  mongoose.models.MenuItem || mongoose.model('MenuItem', menuItemSchema);

module.exports = { MENU_CATEGORIES, MenuItem };
