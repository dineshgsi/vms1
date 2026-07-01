const express = require('express');
const router = express.Router();
const Invoice = require('../models/Invoice');
const PurchaseOrder = require('../models/PurchaseOrder');
const GRN = require('../models/GRN');
const Vendor = require('../models/Vendor');

// Compares PO grand total, GRN grand total and Invoice total (all inclusive of tax). Small tolerance for rounding.
function runThreeWayMatch(poGrandTotal, grnGrandTotal, invoiceTotal) {
  const tolerance = 1; // rupees, allow for rounding
  const poVsGrn = Math.abs(poGrandTotal - grnGrandTotal) <= tolerance;
  const grnVsInvoice = Math.abs(grnGrandTotal - invoiceTotal) <= tolerance;
  if (poVsGrn && grnVsInvoice) {
    return { matchStatus: 'Matched', matchRemarks: 'PO, GRN and Invoice totals (incl. tax) align.' };
  }
  const issues = [];
  if (!poVsGrn) issues.push(`PO total ₹${poGrandTotal.toFixed(2)} vs GRN total ₹${grnGrandTotal.toFixed(2)} differ`);
  if (!grnVsInvoice) issues.push(`GRN total ₹${grnGrandTotal.toFixed(2)} vs Invoice total ₹${invoiceTotal.toFixed(2)} differ`);
  return { matchStatus: 'Mismatch', matchRemarks: issues.join('; ') };
}

router.get('/', async (req, res) => {
  const invoices = await Invoice.find().populate('vendor').populate('purchaseOrder').populate('grn').sort({ createdAt: -1 });
  res.render('invoices/list', { invoices, error: req.query.error || null });
});

router.get('/new', async (req, res) => {
  const grns = await GRN.find().populate('vendor').populate('purchaseOrder').sort({ createdAt: -1 });
  res.render('invoices/form', { invoice: null, grns });
});

router.get('/grn-details/:grnId', async (req, res) => {
  const grn = await GRN.findById(req.params.grnId).populate('purchaseOrder').populate('vendor');
  if (!grn) return res.status(404).json({ error: 'Not found' });
  res.json(grn);
});

router.post('/', async (req, res) => {
  const b = req.body;
  const grn = await GRN.findById(b.grn).populate('purchaseOrder');
  const po = grn.purchaseOrder;

  const basicAmount = parseFloat(b.basicAmount) || 0;
  const taxAmount = parseFloat(b.taxAmount) || 0;
  const totalAmount = +(basicAmount + taxAmount).toFixed(2);

  const match = runThreeWayMatch(po.grandTotal, grn.grandTotal, totalAmount);

  const invoiceDate = b.invoiceDate ? new Date(b.invoiceDate) : new Date();
  const vendor = await Vendor.findById(grn.vendor);
  const dueDate = new Date(invoiceDate);
  dueDate.setDate(dueDate.getDate() + (vendor.paymentTermsDays || 30));

  await Invoice.create({
    invoiceNumber: b.invoiceNumber,
    vendor: grn.vendor,
    purchaseOrder: po._id,
    grn: grn._id,
    invoiceDate,
    dueDate: b.dueDate ? new Date(b.dueDate) : dueDate,
    basicAmount,
    taxAmount,
    totalAmount,
    matchStatus: match.matchStatus,
    matchRemarks: match.matchRemarks,
    remarks: b.remarks
  });

  res.redirect('/invoices');
});

router.get('/:id', async (req, res) => {
  const invoice = await Invoice.findById(req.params.id).populate('vendor').populate('purchaseOrder').populate('grn');
  if (!invoice) return res.redirect('/invoices');
  res.render('invoices/view', { invoice });
});

router.get('/:id/edit', async (req, res) => {
  const invoice = await Invoice.findById(req.params.id).populate('vendor').populate('purchaseOrder').populate('grn');
  if (!invoice) return res.redirect('/invoices');
  res.render('invoices/edit', { invoice });
});

router.put('/:id', async (req, res) => {
  const b = req.body;
  const invoice = await Invoice.findById(req.params.id).populate('purchaseOrder').populate('grn');
  if (!invoice) return res.redirect('/invoices');

  const basicAmount = parseFloat(b.basicAmount) || 0;
  const taxAmount = parseFloat(b.taxAmount) || 0;
  const totalAmount = +(basicAmount + taxAmount).toFixed(2);
  const match = runThreeWayMatch(invoice.purchaseOrder.grandTotal, invoice.grn.grandTotal, totalAmount);

  invoice.invoiceNumber = b.invoiceNumber;
  invoice.invoiceDate = b.invoiceDate ? new Date(b.invoiceDate) : invoice.invoiceDate;
  invoice.dueDate = b.dueDate ? new Date(b.dueDate) : invoice.dueDate;
  invoice.basicAmount = basicAmount;
  invoice.taxAmount = taxAmount;
  invoice.totalAmount = totalAmount;
  invoice.matchStatus = match.matchStatus;
  invoice.matchRemarks = match.matchRemarks;
  invoice.remarks = b.remarks;

  // Re-check paid status against the new total
  if (invoice.paidAmount >= invoice.totalAmount - 1) invoice.status = 'Paid';
  else if (invoice.paidAmount > 0) invoice.status = 'Partially Paid';
  else invoice.status = 'Unpaid';

  await invoice.save();
  res.redirect('/invoices');
});

// Delete (blocked if any payment has already been recorded against this invoice)
router.delete('/:id', async (req, res) => {
  const Payment = require('../models/Payment');
  const paymentCount = await Payment.countDocuments({ invoice: req.params.id });
  if (paymentCount > 0) {
    return res.redirect('/invoices?error=' + encodeURIComponent('Cannot delete: ' + paymentCount + ' payment(s) already recorded against this invoice. Delete those payments first.'));
  }
  await Invoice.findByIdAndDelete(req.params.id);
  res.redirect('/invoices');
});

module.exports = router;
