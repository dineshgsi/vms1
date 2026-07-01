const mongoose = require('mongoose');

const grnItemSchema = new mongoose.Schema({
  fabricType: { type: String, required: true },
  receivedQty: { type: Number, required: true },
  unit: { type: String, default: 'MTR' },
  rate: { type: Number, required: true },
  amount: { type: Number, required: true }
}, { _id: false });

const grnSchema = new mongoose.Schema({
  grnNumber: { type: String, required: true, unique: true }, // auto e.g. GRN-2026-0001
  purchaseOrder: { type: mongoose.Schema.Types.ObjectId, ref: 'PurchaseOrder', required: true },
  vendor: { type: mongoose.Schema.Types.ObjectId, ref: 'Vendor', required: true },
  grnDate: { type: Date, required: true, default: Date.now },
  items: [grnItemSchema],
  totalAmount: { type: Number, required: true, default: 0 }, // basic value (before tax)
  taxPercent: { type: Number, default: 0 },
  taxAmount: { type: Number, default: 0 },
  grandTotal: { type: Number, default: 0 }, // totalAmount + taxAmount
  qcStatus: { type: String, enum: ['Pending', 'Passed', 'Failed', 'Partial'], default: 'Pending' },
  remarks: { type: String }
}, { timestamps: true });

module.exports = mongoose.model('GRN', grnSchema);
