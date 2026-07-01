const express = require('express');
const router = express.Router();
const Payment = require('../models/Payment');
const Invoice = require('../models/Invoice');
const { nextId } = require('../utils/idGenerator');

router.get('/', async (req, res) => {
  const payments = await Payment.find().populate('vendor').populate('invoice').sort({ createdAt: -1 });
  res.render('payments/list', { payments });
});

router.get('/new', async (req, res) => {
  // Only invoices that still have a balance due
  const invoices = await Invoice.find({ status: { $ne: 'Paid' } }).populate('vendor').sort({ dueDate: 1 });
  res.render('payments/form', { invoices });
});

router.post('/', async (req, res) => {
  const b = req.body;
  const invoice = await Invoice.findById(b.invoice);
  if (!invoice) return res.redirect('/payments');

  const amount = parseFloat(b.amount) || 0;
  const paymentRef = await nextId(Payment, 'paymentRef', 'PAY');

  await Payment.create({
    paymentRef,
    vendor: invoice.vendor,
    invoice: invoice._id,
    paymentDate: b.paymentDate || Date.now(),
    amount,
    mode: b.mode,
    utrNumber: b.utrNumber,
    paidBy: b.paidBy,
    remarks: b.remarks
  });

  invoice.paidAmount = +(invoice.paidAmount + amount).toFixed(2);
  if (invoice.paidAmount >= invoice.totalAmount - 1) {
    invoice.status = 'Paid';
  } else if (invoice.paidAmount > 0) {
    invoice.status = 'Partially Paid';
  }
  await invoice.save();

  res.redirect('/payments');
});

router.get('/:id/edit', async (req, res) => {
  const payment = await Payment.findById(req.params.id).populate('vendor').populate('invoice');
  if (!payment) return res.redirect('/payments');
  res.render('payments/edit', { payment });
});

router.put('/:id', async (req, res) => {
  const b = req.body;
  const payment = await Payment.findById(req.params.id);
  if (!payment) return res.redirect('/payments');
  const invoice = await Invoice.findById(payment.invoice);

  const newAmount = parseFloat(b.amount) || 0;
  const oldAmount = payment.amount;

  // Reverse the old amount, then apply the new one
  invoice.paidAmount = +(invoice.paidAmount - oldAmount + newAmount).toFixed(2);
  if (invoice.paidAmount >= invoice.totalAmount - 1) invoice.status = 'Paid';
  else if (invoice.paidAmount > 0) invoice.status = 'Partially Paid';
  else invoice.status = 'Unpaid';
  await invoice.save();

  payment.paymentDate = b.paymentDate || payment.paymentDate;
  payment.amount = newAmount;
  payment.mode = b.mode;
  payment.utrNumber = b.utrNumber;
  payment.paidBy = b.paidBy;
  payment.remarks = b.remarks;
  await payment.save();

  res.redirect('/payments');
});

// Delete (reverses the amount from the linked invoice's paid total)
router.delete('/:id', async (req, res) => {
  const payment = await Payment.findById(req.params.id);
  if (!payment) return res.redirect('/payments');
  const invoice = await Invoice.findById(payment.invoice);
  if (invoice) {
    invoice.paidAmount = Math.max(0, +(invoice.paidAmount - payment.amount).toFixed(2));
    if (invoice.paidAmount >= invoice.totalAmount - 1) invoice.status = 'Paid';
    else if (invoice.paidAmount > 0) invoice.status = 'Partially Paid';
    else invoice.status = 'Unpaid';
    await invoice.save();
  }
  await Payment.findByIdAndDelete(req.params.id);
  res.redirect('/payments');
});

module.exports = router;
