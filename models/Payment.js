const mongoose = require('mongoose');

const paymentSchema = new mongoose.Schema({
  paymentRef: { type: String, required: true, unique: true }, // auto e.g. PAY-2026-0001
  vendor: { type: mongoose.Schema.Types.ObjectId, ref: 'Vendor', required: true },
  invoice: { type: mongoose.Schema.Types.ObjectId, ref: 'Invoice', required: true },
  paymentDate: { type: Date, required: true, default: Date.now },
  amount: { type: Number, required: true },
  mode: { type: String, enum: ['NEFT', 'RTGS', 'Cheque', 'UPI', 'Cash'], default: 'NEFT' },
  utrNumber: { type: String, trim: true },
  paidBy: { type: String, trim: true }, // name of person who processed payment
  remarks: { type: String }
}, { timestamps: true });

module.exports = mongoose.model('Payment', paymentSchema);
