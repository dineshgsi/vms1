const express = require('express');
const router = express.Router();
const PurchaseOrder = require('../models/PurchaseOrder');
const Vendor = require('../models/Vendor');
const { nextId } = require('../utils/idGenerator');

function buildItems(body) {
  const items = [];
  const fabricTypes = [].concat(body.fabricType || []);
  const qualities = [].concat(body.quality || []);
  const quantities = [].concat(body.quantity || []);
  const units = [].concat(body.unit || []);
  const rates = [].concat(body.rate || []);
  for (let i = 0; i < fabricTypes.length; i++) {
    if (!fabricTypes[i]) continue;
    const quantity = parseFloat(quantities[i]) || 0;
    const rate = parseFloat(rates[i]) || 0;
    items.push({
      fabricType: fabricTypes[i],
      quality: qualities[i],
      quantity,
      unit: units[i] || 'MTR',
      rate,
      amount: +(quantity * rate).toFixed(2)
    });
  }
  return items;
}

function computeTax(totalAmount, taxPercentRaw) {
  const taxPercent = parseFloat(taxPercentRaw) || 0;
  const taxAmount = +(totalAmount * taxPercent / 100).toFixed(2);
  const grandTotal = +(totalAmount + taxAmount).toFixed(2);
  return { taxPercent, taxAmount, grandTotal };
}

router.get('/', async (req, res) => {
  const pos = await PurchaseOrder.find().populate('vendor').sort({ createdAt: -1 });
  res.render('pos/list', { pos, error: req.query.error || null });
});

router.get('/new', async (req, res) => {
  const vendors = await Vendor.find({ active: true }).sort({ name: 1 });
  res.render('pos/form', { po: null, vendors });
});

router.post('/', async (req, res) => {
  const items = buildItems(req.body);
  const totalAmount = +items.reduce((sum, i) => sum + i.amount, 0).toFixed(2);
  const { taxPercent, taxAmount, grandTotal } = computeTax(totalAmount, req.body.taxPercent);
  const poNumber = await nextId(PurchaseOrder, 'poNumber', 'PO');
  await PurchaseOrder.create({
    poNumber,
    vendor: req.body.vendor,
    poDate: req.body.poDate || Date.now(),
    buyerRef: req.body.buyerRef,
    styleRef: req.body.styleRef,
    items,
    totalAmount,
    taxPercent,
    taxAmount,
    grandTotal,
    remarks: req.body.remarks
  });
  res.redirect('/pos');
});

router.get('/:id', async (req, res) => {
  const po = await PurchaseOrder.findById(req.params.id).populate('vendor');
  if (!po) return res.redirect('/pos');
  res.render('pos/view', { po });
});

router.get('/:id/edit', async (req, res) => {
  const po = await PurchaseOrder.findById(req.params.id);
  const vendors = await Vendor.find({ active: true }).sort({ name: 1 });
  if (!po) return res.redirect('/pos');
  res.render('pos/form', { po, vendors });
});

router.put('/:id', async (req, res) => {
  const items = buildItems(req.body);
  const totalAmount = +items.reduce((sum, i) => sum + i.amount, 0).toFixed(2);
  const { taxPercent, taxAmount, grandTotal } = computeTax(totalAmount, req.body.taxPercent);
  await PurchaseOrder.findByIdAndUpdate(req.params.id, {
    vendor: req.body.vendor,
    poDate: req.body.poDate,
    buyerRef: req.body.buyerRef,
    styleRef: req.body.styleRef,
    items,
    totalAmount,
    taxPercent,
    taxAmount,
    grandTotal,
    status: req.body.status,
    remarks: req.body.remarks
  });
  res.redirect('/pos');
});

// Delete (blocked if any GRN has been recorded against this PO)
router.delete('/:id', async (req, res) => {
  const GRN = require('../models/GRN');
  const grnCount = await GRN.countDocuments({ purchaseOrder: req.params.id });
  if (grnCount > 0) {
    return res.redirect('/pos?error=' + encodeURIComponent('Cannot delete: ' + grnCount + ' GRN(s) already recorded against this PO. Cancel it instead using Edit.'));
  }
  await PurchaseOrder.findByIdAndDelete(req.params.id);
  res.redirect('/pos');
});

module.exports = router;
