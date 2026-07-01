require('dotenv').config();
const express = require('express');
const session = require('express-session');
const MongoStore = require('connect-mongo');
const methodOverride = require('method-override');
const path = require('path');

const connectDB = require('./config/db');
const { requireLogin, attachUser } = require('./middleware/auth');

const authRoutes = require('./routes/auth');
const vendorRoutes = require('./routes/vendors');
const poRoutes = require('./routes/pos');
const grnRoutes = require('./routes/grns');
const invoiceRoutes = require('./routes/invoices');
const paymentRoutes = require('./routes/payments');
const dashboardRoutes = require('./routes/dashboard');

const app = express();

connectDB();

app.set('view engine', 'ejs');
app.set('views', path.join(__dirname, 'views'));

app.use(express.urlencoded({ extended: true }));
app.use(express.json());
app.use(methodOverride('_method'));
app.use(express.static(path.join(__dirname, 'public')));

app.use(session({
  secret: process.env.SESSION_SECRET || 'dev-secret-change-me',
  resave: false,
  saveUninitialized: false,
  store: MongoStore.create({ mongoUrl: process.env.MONGO_URI }),
  cookie: { maxAge: 1000 * 60 * 60 * 12 } // 12 hours
}));

app.use(attachUser);

// Public routes
app.use('/', authRoutes);

// Everything below requires login
app.use(requireLogin);

app.use('/dashboard', dashboardRoutes);
app.use('/vendors', vendorRoutes);
app.use('/pos', poRoutes);
app.use('/grns', grnRoutes);
app.use('/invoices', invoiceRoutes);
app.use('/payments', paymentRoutes);

app.get('/', (req, res) => res.redirect('/dashboard'));

app.use((req, res) => {
  res.status(404).render('404');
});

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => {
  console.log(`🚀 GSI Vendor Payment System running on http://localhost:${PORT}`);
});
