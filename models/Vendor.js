const mongoose = require('mongoose');

const vendorSchema = new mongoose.Schema({
  vendorCode: { type: String, required: true, unique: true }, // auto-generated e.g. VEN-0001
  name: { type: String, required: true, trim: true },
  gstin: { type: String, trim: true },
  contactPerson: { type: String, trim: true },
  phone: { type: String, trim: true },
  email: { type: String, trim: true },
  address: { type: String, trim: true },
  bankName: { type: String, trim: true },
  bankAccountNumber: { type: String, trim: true },
  bankIFSC: { type: String, trim: true },
  paymentTermsDays: { type: Number, default: 30 }, // e.g. 30 days credit
  active: { type: Boolean, default: true }
}, { timestamps: true });

module.exports = mongoose.model('Vendor', vendorSchema);
