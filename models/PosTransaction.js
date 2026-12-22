const mongoose = require('mongoose');

const posTransactionSchema = new mongoose.Schema(
  {
    order: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Order',
      required: true,
      unique: true,
      index: true,
    },
    orderNumber: { type: String, required: true, index: true },
    customerName: { type: String, required: true, trim: true, maxlength: 80 },
    amount: { type: Number, required: true, min: 0 },
    paymentMethod: { type: String, required: true, enum: ['Cash', 'Card', 'UPI'] },
    paymentStatus: {
      type: String,
      required: true,
      enum: ['Unpaid', 'Demo - not processed'],
    },
  },
  { timestamps: true }
);

posTransactionSchema.index({ createdAt: -1 });

const PosTransaction =
  mongoose.models.PosTransaction ||
  mongoose.model('PosTransaction', posTransactionSchema);

module.exports = { PosTransaction };
