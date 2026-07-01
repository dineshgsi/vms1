const express = require('express');
const router = express.Router();
const GRN = require('../models/GRN');
const PurchaseOrder = require('../models/PurchaseOrder');
const { nextId } = require('../utils/idGenerator');

function buildItems(body) {
  const items = [];
  const fabricTypes = [].concat(body.fabricType || []);
  const receivedQtys = [].concat(body.receivedQty || []);
  const units = [].concat(body.unit || []);
  const rates = [].concat(body.rate || []);
  for (let i = 0; i < fabricTypes.length; i++) {
    if (!fabricTypes[i]) continue;
    const receivedQty = parseFloat(receivedQtys[i]) || 0;
    const rate = parseFloat(rates[i]) || 0;
    items.push({
      fabricType: fabricTypes[i],
      receivedQty,
      unit: units[i] || 'MTR',
      rate,
      amount: +(receivedQty * rate).toFixed(2)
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
  const grns = await GRN.find().populate('vendor').populate('purchaseOrder').sort({ createdAt: -1 });
  res.render('grns/list', { grns, error: req.query.error || null });
});

router.get('/new', async (req, res) => {
  const openPOs = await PurchaseOrder.find({ status: { $in: ['Open', 'Partially Received'] } }).populate('vendor').sort({ poDate: -1 });
  res.render('grns/form', { grn: null, openPOs, selectedPO: null });
});

// Fetch PO details as JSON to prefill the GRN item table (called via fetch() from the browser)
router.get('/po-details/:poId', async (req, res) => {
  const po = await PurchaseOrder.findById(req.params.poId).populate('vendor');
  if (!po) return res.status(404).json({ error: 'Not found' });
  res.json(po);
});

router.post('/', async (req, res) => {
  const items = buildItems(req.body);
  const totalAmount = +items.reduce((sum, i) => sum + i.amount, 0).toFixed(2);
  const grnNumber = await nextId(GRN, 'grnNumber', 'GRN');
  const po = await PurchaseOrder.findById(req.body.purchaseOrder);

  // Default the GRN's tax % to the PO's tax %, but allow override from the form if provided
  const taxPercentInput = req.body.taxPercent !== undefined && req.body.taxPercent !== ''
    ? req.body.taxPercent
    : po.taxPercent;
  const { taxPercent, taxAmount, grandTotal } = computeTax(totalAmount, taxPercentInput);

  await GRN.create({
    grnNumber,
    purchaseOrder: req.body.purchaseOrder,
    vendor: po.vendor,
    grnDate: req.body.grnDate || Date.now(),
    items,
    totalAmount,
    taxPercent,
    taxAmount,
    grandTotal,
    qcStatus: req.body.qcStatus || 'Pending',
    remarks: req.body.remarks
  });

  // Update PO status: if total received so far >= PO amount roughly, mark closed, else partial
  const relatedGRNs = await GRN.find({ purchaseOrder: po._id });
  const receivedTotal = relatedGRNs.reduce((sum, g) => sum + g.totalAmount, 0);
  po.status = receivedTotal >= po.totalAmount ? 'Closed' : 'Partially Received';
  await po.save();

  res.redirect('/grns');
});

router.get('/:id', async (req, res) => {
  const grn = await GRN.findById(req.params.id).populate('vendor').populate('purchaseOrder');
  if (!grn) return res.redirect('/grns');
  res.render('grns/view', { grn });
});

// Helper: recompute a PO's status from its current GRNs (used after edit/delete)
async function recomputePOStatus(poId) {
  const po = await PurchaseOrder.findById(poId);
  if (!po) return;
  const relatedGRNs = await GRN.find({ purchaseOrder: po._id });
  const receivedTotal = relatedGRNs.reduce((sum, g) => sum + g.totalAmount, 0);
  if (relatedGRNs.length === 0) {
    po.status = 'Open';
  } else {
    po.status = receivedTotal >= po.totalAmount ? 'Closed' : 'Partially Received';
  }
  await po.save();
}

router.get('/:id/edit', async (req, res) => {
  const grn = await GRN.findById(req.params.id).populate('purchaseOrder').populate('vendor');
  if (!grn) return res.redirect('/grns');
  res.render('grns/edit', { grn });
});

router.put('/:id', async (req, res) => {
  const items = buildItems(req.body);
  const totalAmount = +items.reduce((sum, i) => sum + i.amount, 0).toFixed(2);
  const { taxPercent, taxAmount, grandTotal } = computeTax(totalAmount, req.body.taxPercent);
  const grn = await GRN.findByIdAndUpdate(req.params.id, {
    grnDate: req.body.grnDate,
    items,
    totalAmount,
    taxPercent,
    taxAmount,
    grandTotal,
    qcStatus: req.body.qcStatus,
    remarks: req.body.remarks
  }, { new: true });

  await recomputePOStatus(grn.purchaseOrder);
  res.redirect('/grns');
});

// Delete (blocked if an invoice has already been raised against this GRN)
router.delete('/:id', async (req, res) => {
  const Invoice = require('../models/Invoice');
  const invoiceCount = await Invoice.countDocuments({ grn: req.params.id });
  if (invoiceCount > 0) {
    return res.redirect('/grns?error=' + encodeURIComponent('Cannot delete: an invoice is already linked to this GRN.'));
  }
  const grn = await GRN.findById(req.params.id);
  if (!grn) return res.redirect('/grns');
  const poId = grn.purchaseOrder;
  await GRN.findByIdAndDelete(req.params.id);
  await recomputePOStatus(poId);
  res.redirect('/grns');
});

module.exports = router;
