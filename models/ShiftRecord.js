const mongoose = require('mongoose');

const shiftRecordSchema = new mongoose.Schema(
  {
    manager: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    managerName: { type: String, required: true, trim: true, maxlength: 80 },
    shiftDate: {
      type: String,
      required: true,
      default: function getShiftDate() {
        return new Date().toISOString().slice(0, 10);
      },
      match: /^\d{4}-\d{2}-\d{2}$/,
      index: true,
    },
    openedAt: { type: Date, required: true, default: Date.now },
    closedAt: { type: Date, default: null },
    openingCash: { type: Number, min: 0, default: 0 },
    closingCash: { type: Number, min: 0, default: null },
    notes: { type: String, trim: true, default: '', maxlength: 1000 },
    status: { type: String, enum: ['Open', 'Closed'], default: 'Open', index: true },
  },
  { timestamps: true }
);

shiftRecordSchema.index({ shiftDate: -1, createdAt: -1 });

const ShiftRecord =
  mongoose.models.ShiftRecord || mongoose.model('ShiftRecord', shiftRecordSchema);

module.exports = { ShiftRecord };
