const mongoose = require('mongoose');

const invoiceSchema = new mongoose.Schema({
  invoiceNumber: { type: String, required: true, unique: true }, // vendor's own invoice/bill number
  vendor: { type: mongoose.Schema.Types.ObjectId, ref: 'Vendor', required: true },
  purchaseOrder: { type: mongoose.Schema.Types.ObjectId, ref: 'PurchaseOrder', required: true },
  grn: { type: mongoose.Schema.Types.ObjectId, ref: 'GRN', required: true },
  invoiceDate: { type: Date, required: true, default: Date.now },
  dueDate: { type: Date, required: true },
  basicAmount: { type: Number, required: true },
  taxAmount: { type: Number, default: 0 },
  totalAmount: { type: Number, required: true },
  paidAmount: { type: Number, default: 0 },
  status: { type: String, enum: ['Unpaid', 'Partially Paid', 'Paid', 'Disputed'], default: 'Unpaid' },
  matchStatus: { type: String, enum: ['Matched', 'Mismatch', 'Not Checked'], default: 'Not Checked' },
  matchRemarks: { type: String },
  remarks: { type: String }
}, { timestamps: true });

module.exports = mongoose.model('Invoice', invoiceSchema);
