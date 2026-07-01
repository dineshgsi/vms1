const mongoose = require('mongoose');

const poItemSchema = new mongoose.Schema({
  fabricType: { type: String, required: true },
  quality: { type: String },
  quantity: { type: Number, required: true },
  unit: { type: String, default: 'MTR' },
  rate: { type: Number, required: true },
  amount: { type: Number, required: true } // quantity * rate
}, { _id: false });

const purchaseOrderSchema = new mongoose.Schema({
  poNumber: { type: String, required: true, unique: true }, // auto e.g. PO-2026-0001
  vendor: { type: mongoose.Schema.Types.ObjectId, ref: 'Vendor', required: true },
  poDate: { type: Date, required: true, default: Date.now },
  buyerRef: { type: String, trim: true }, // e.g. M&S, Next
  styleRef: { type: String, trim: true },
  items: [poItemSchema],
  totalAmount: { type: Number, required: true, default: 0 }, // basic value (before tax)
  taxPercent: { type: Number, default: 0 }, // e.g. 5, 12, 18 (GST %)
  taxAmount: { type: Number, default: 0 },  // computed: totalAmount * taxPercent / 100
  grandTotal: { type: Number, default: 0 }, // totalAmount + taxAmount — this is what should match the invoice total
  status: { type: String, enum: ['Open', 'Partially Received', 'Closed', 'Cancelled'], default: 'Open' },
  remarks: { type: String }
}, { timestamps: true });

module.exports = mongoose.model('PurchaseOrder', purchaseOrderSchema);
