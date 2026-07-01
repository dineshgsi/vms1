const express = require('express');
const router = express.Router();
const Invoice = require('../models/Invoice');
const Vendor = require('../models/Vendor');
const PurchaseOrder = require('../models/PurchaseOrder');
const Payment = require('../models/Payment');

router.get('/', async (req, res) => {
  const invoices = await Invoice.find({ status: { $ne: 'Paid' } }).populate('vendor');
  const today = new Date();

  const buckets = {
    current: { label: '0-30 days', amount: 0, count: 0 },
    b1: { label: '31-60 days', amount: 0, count: 0 },
    b2: { label: '61-90 days', amount: 0, count: 0 },
    b3: { label: '90+ days', amount: 0, count: 0 }
  };

  let totalOutstanding = 0;
  const vendorOutstanding = {};

  invoices.forEach(inv => {
    const balance = +(inv.totalAmount - inv.paidAmount).toFixed(2);
    if (balance <= 0) return;
    totalOutstanding += balance;

    const daysOverdue = Math.floor((today - inv.dueDate) / (1000 * 60 * 60 * 24));
    if (daysOverdue <= 30) { buckets.current.amount += balance; buckets.current.count++; }
    else if (daysOverdue <= 60) { buckets.b1.amount += balance; buckets.b1.count++; }
    else if (daysOverdue <= 90) { buckets.b2.amount += balance; buckets.b2.count++; }
    else { buckets.b3.amount += balance; buckets.b3.count++; }

    const vName = inv.vendor ? inv.vendor.name : 'Unknown';
    vendorOutstanding[vName] = (vendorOutstanding[vName] || 0) + balance;
  });

  const vendorOutstandingList = Object.entries(vendorOutstanding)
    .map(([name, amount]) => ({ name, amount }))
    .sort((a, b) => b.amount - a.amount);

  const mismatchCount = await Invoice.countDocuments({ matchStatus: 'Mismatch' });
  const openPOCount = await PurchaseOrder.countDocuments({ status: { $in: ['Open', 'Partially Received'] } });
  const vendorCount = await Vendor.countDocuments({ active: true });

  const thisMonthStart = new Date(today.getFullYear(), today.getMonth(), 1);
  const paymentsThisMonth = await Payment.find({ paymentDate: { $gte: thisMonthStart } });
  const paidThisMonth = paymentsThisMonth.reduce((sum, p) => sum + p.amount, 0);

  res.render('dashboard', {
    buckets,
    totalOutstanding,
    vendorOutstandingList,
    mismatchCount,
    openPOCount,
    vendorCount,
    paidThisMonth
  });
});

module.exports = router;
