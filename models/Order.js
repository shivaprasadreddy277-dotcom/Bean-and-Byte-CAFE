const mongoose = require('mongoose');

const orderItemSchema = new mongoose.Schema(
  {
    menuItem: { type: mongoose.Schema.Types.ObjectId, ref: 'MenuItem', required: true },
    productName: { type: String, required: true, trim: true, maxlength: 80 },
    unitPrice: { type: Number, required: true, min: 0 },
    quantity: { type: Number, required: true, min: 1, max: 20 },
    customizations: {
      type: [{ type: String, trim: true, maxlength: 60 }],
      default: [],
    },
  },
  { _id: false }
);

const orderSchema = new mongoose.Schema(
  {
    orderNumber: { type: String, required: true, unique: true, index: true },
    customer: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    customerName: { type: String, required: true, trim: true, maxlength: 80 },
    items: {
      type: [orderItemSchema],
      validate: {
        validator: function hasOrderItems(items) {
          return Array.isArray(items) && items.length > 0;
        },
        message: 'An order must contain at least one menu item.',
      },
    },
    subtotal: { type: Number, required: true, min: 0 },
    tax: { type: Number, required: true, min: 0, default: 0 },
    totalAmount: { type: Number, required: true, min: 0 },
    paymentMethod: { type: String, required: true, enum: ['Cash', 'Card', 'UPI'] },
    paymentStatus: {
      type: String,
      required: true,
      enum: ['Unpaid', 'Demo - not processed'],
      default: 'Demo - not processed',
    },
    status: {
      type: String,
      enum: ['Pending', 'Confirmed', 'Preparing', 'Ready', 'Completed', 'Cancelled'],
      default: 'Pending',
      index: true,
    },
    notes: { type: String, trim: true, default: '', maxlength: 200 },
  },
  { timestamps: true, toJSON: { virtuals: true }, toObject: { virtuals: true } }
);

orderSchema.index({ customer: 1, createdAt: -1 });
orderSchema.virtual('totalPrice')
  .get(function getTotalPrice() { return this.totalAmount; })
  .set(function setTotalPrice(value) { this.totalAmount = value; });
orderSchema.virtual('user').get(function getUser() { return this.customer; });

const Order = mongoose.models.Order || mongoose.model('Order', orderSchema);

module.exports = { Order };
