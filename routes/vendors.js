const express = require('express');
const router = express.Router();
const Vendor = require('../models/Vendor');
const { nextVendorCode } = require('../utils/idGenerator');

// List
router.get('/', async (req, res) => {
  const vendors = await Vendor.find().sort({ createdAt: -1 });
  res.render('vendors/list', { vendors, error: req.query.error || null });
});

// New form
router.get('/new', (req, res) => {
  res.render('vendors/form', { vendor: null });
});

// Create
router.post('/', async (req, res) => {
  const vendorCode = await nextVendorCode(Vendor);
  const b = req.body;
  await Vendor.create({
    vendorCode,
    name: b.name,
    gstin: b.gstin,
    contactPerson: b.contactPerson,
    phone: b.phone,
    email: b.email,
    address: b.address,
    bankName: b.bankName,
    bankAccountNumber: b.bankAccountNumber,
    bankIFSC: b.bankIFSC,
    paymentTermsDays: b.paymentTermsDays || 30
  });
  res.redirect('/vendors');
});

// Edit form
router.get('/:id/edit', async (req, res) => {
  const vendor = await Vendor.findById(req.params.id);
  if (!vendor) return res.redirect('/vendors');
  res.render('vendors/form', { vendor });
});

// Update
router.put('/:id', async (req, res) => {
  const b = req.body;
  await Vendor.findByIdAndUpdate(req.params.id, {
    name: b.name,
    gstin: b.gstin,
    contactPerson: b.contactPerson,
    phone: b.phone,
    email: b.email,
    address: b.address,
    bankName: b.bankName,
    bankAccountNumber: b.bankAccountNumber,
    bankIFSC: b.bankIFSC,
    paymentTermsDays: b.paymentTermsDays || 30,
    active: b.active === 'on'
  });
  res.redirect('/vendors');
});

// Delete (blocked if vendor has any POs, to protect data integrity)
router.delete('/:id', async (req, res) => {
  const PurchaseOrder = require('../models/PurchaseOrder');
  const poCount = await PurchaseOrder.countDocuments({ vendor: req.params.id });
  if (poCount > 0) {
    return res.redirect('/vendors?error=' + encodeURIComponent('Cannot delete: this vendor has ' + poCount + ' purchase order(s) linked. Mark as Inactive instead.'));
  }
  await Vendor.findByIdAndDelete(req.params.id);
  res.redirect('/vendors');
});

module.exports = router;
