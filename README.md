# GSI Vendor Payment & Fabric PO Reconciliation System
### Built on Node.js + MongoDB Atlas — complete setup guide, zero to running

This replaces your Google Sheets-based reconciliation with a real multi-user web app and a real database (MongoDB Atlas, free tier). Two logins are set up for you: Dinesh (admin) and Mehak (accounts).

---

## Why this isn't built on Google Apps Script this time

You may remember that in TIMS and MDMS, Google Apps Script talked directly to Google Sheets. MongoDB doesn't work that way — and importantly, **MongoDB shut down the simple "Data API" that used to let you call it directly over HTTP** (retired September 2025). So a proper Node.js backend server is now required in between your browser and the database. This is normal, standard architecture — not a workaround.

**The pieces:**
1. **MongoDB Atlas** — your database, free, lives in the cloud.
2. **Node.js app (this project)** — the "engine" that reads/writes the database and shows you web pages.
3. **Render.com** — free hosting to run the Node.js app 24/7, so you and Mehak can access it from any browser, anytime, without keeping your PC on.

---

## PART 1 — Set up MongoDB Atlas (the database) — 10 minutes

1. Go to **https://www.mongodb.com/cloud/atlas/register** and sign up (free, no credit card needed for the free tier).
2. When asked to create a cluster, choose **M0 Free** (512 MB storage — plenty for years of vendor payment data for one factory).
3. Choose a cloud provider/region close to India (e.g. AWS Mumbai `ap-south-1`) for faster access.
4. **Create a database user:**
   - Go to **Database Access** (left sidebar) → **Add New Database User**.
   - Username: e.g. `gsi_admin`
   - Password: click "Autogenerate Secure Password" and **copy it somewhere safe** — you'll need it in a minute.
   - Role: "Read and write to any database".
5. **Allow network access:**
   - Go to **Network Access** (left sidebar) → **Add IP Address**.
   - Click **"Allow Access from Anywhere"** (0.0.0.0/0). This is fine for this use case since the database itself is still protected by username/password.
6. **Get your connection string:**
   - Go to **Database** → click **Connect** on your cluster → **Drivers**.
   - Copy the connection string. It looks like:
     ```
     mongodb+srv://gsi_admin:<password>@cluster0.xxxxx.mongodb.net/?retryWrites=true&w=majority
     ```
   - Replace `<password>` with the real password from step 4.
   - Add a database name before the `?`, e.g. `.../gsi_vendor_payments?retryWrites=true...`

Keep this connection string handy — you'll paste it into `.env` next.

---

## PART 2 — Run it on your own computer first (to test) — 10 minutes

You need **Node.js** installed. If you don't have it: download from **https://nodejs.org** (choose the LTS version) and install it like any normal Windows program.

1. Unzip this project folder anywhere on your PC (e.g. `Desktop\vendor-payment-system`).
2. Open **Command Prompt** in that folder (in the folder, type `cmd` in the address bar and press Enter).
3. Install dependencies:
   ```
   npm install
   ```
4. Create your real settings file:
   - Copy `.env.example` and rename the copy to `.env`
   - Open `.env` in Notepad and fill in:
     - `MONGO_URI` = the connection string from Part 1
     - `SESSION_SECRET` = any random long text, e.g. `gsi-vendor-2026-secret-xyz`
     - Set your own login passwords for `ADMIN_PASSWORD` and `ACCOUNTS_PASSWORD`
5. Create the two logins (Dinesh + Mehak) in the database:
   ```
   npm run seed
   ```
   You should see "Created user dinesh" and "Created user mehak".
6. Start the app:
   ```
   npm start
   ```
7. Open your browser to **http://localhost:3000** — you should see the login page. Log in with the username/password you set in `.env`.

If this works, your database connection and app are both working correctly. Now let's put it online so Mehak can use it too, from anywhere.

---

## PART 3 — Put it online for free (Render.com) — 15 minutes

1. **Put the code on GitHub** (Render deploys from GitHub):
   - Create a free account at **https://github.com**
   - Create a new repository, e.g. `gsi-vendor-payments`
   - Upload this project folder to it (GitHub Desktop app is the easiest way — download from desktop.github.com, sign in, "Add existing repository", then "Publish").
   - **Important:** make sure `.env` is NOT uploaded (it contains your real passwords). This project already has a `.gitignore` file that excludes it automatically.

2. **Deploy on Render:**
   - Go to **https://render.com** and sign up (free, can sign up with your GitHub account directly).
   - Click **New +** → **Web Service**.
   - Connect your GitHub account and select the `gsi-vendor-payments` repository.
   - Settings:
     - **Name:** `gsi-vendor-payments` (or anything)
     - **Region:** Singapore (closest free option to India)
     - **Build Command:** `npm install`
     - **Start Command:** `npm start`
     - **Instance Type:** Free
   - Under **Environment Variables**, add the same values from your `.env` file:
     - `MONGO_URI`, `SESSION_SECRET`, `ADMIN_USERNAME`, `ADMIN_PASSWORD`, `ADMIN_NAME`, `ACCOUNTS_USERNAME`, `ACCOUNTS_PASSWORD`, `ACCOUNTS_NAME`
   - Click **Create Web Service**. Render will build and start your app (takes 2-5 minutes).
   - Once live, you'll get a URL like `https://gsi-vendor-payments.onrender.com` — this is your permanent app link. Bookmark it and share it with Mehak.

3. **Run the seed command once, on Render**, to create the logins in your live database:
   - In Render, go to your service → **Shell** tab → run: `npm run seed`
   - (You already ran this locally against the same Atlas database in Part 2, so if it says "already exists, skipping" — that's fine, it means it's already done.)

**Note on the free tier:** Render's free web services "sleep" after 15 minutes of no use, and take about 30-60 seconds to wake up on the next visit. This is normal for free hosting and not a bug — if you outgrow this, Render's paid tier (~$7/month) removes the sleep delay.

---

## PART 4 — How to use the system day-to-day

The workflow mirrors your actual fabric sourcing → payment process:

1. **Vendors** — Add each fabric supplier once (name, GSTIN, bank details, payment terms in days).
2. **Fabric POs** — Create a Purchase Order against a vendor, with fabric line items (type, quality, quantity, rate). This is what Ravi's team would issue.
3. **GRN (Goods Receipt)** — When fabric physically arrives, select the PO and record what was actually received (quantities may differ from the PO if there's a short shipment). This updates the PO status automatically (Open → Partially Received → Closed).
4. **Invoices** — When the vendor's bill arrives, link it to the GRN. The system automatically runs a **3-way match**: PO amount vs GRN amount vs Invoice amount. If they don't align (beyond ₹1 rounding), it's flagged as "Mismatch" so Mehak can query the vendor before paying.
5. **Payments** — Record payments against unpaid invoices (NEFT/RTGS/Cheque/UPI, with UTR number). Invoice status updates to Partially Paid or Paid automatically.
6. **Dashboard** — Shows total outstanding, ageing buckets (0-30/31-60/61-90/90+ days overdue), outstanding by vendor, and how many invoices are currently mismatched — the same information your GAS dashboard gave you, but always live and multi-user.

---

## Project structure (for reference / future changes)

```
vendor-payment-system/
├── server.js              # App entry point
├── config/db.js           # MongoDB connection
├── models/                # Database schemas (Vendor, PurchaseOrder, GRN, Invoice, Payment, User)
├── routes/                # Page logic for each module
├── views/                 # HTML templates (EJS)
├── middleware/auth.js     # Login protection
├── scripts/seed.js        # Creates initial logins
├── .env.example           # Template for your real settings
└── package.json
```

## Common issues

- **"MONGO_URI is not set"** — you haven't created `.env` (locally) or added the environment variable (on Render).
- **Login fails with correct password** — did you run `npm run seed`? Check you're pointing at the same MongoDB Atlas database both locally and on Render.
- **Can't connect to MongoDB from Render** — double check Network Access in Atlas allows `0.0.0.0/0` (Part 1, step 5).
- **App works locally but not on Render** — check the Render **Logs** tab for the exact error; usually a missing environment variable.

## Adding more users later

Edit `scripts/seed.js` to add more entries to `usersToCreate`, or ask Claude to add a simple "Add User" admin page later if your team grows beyond you and Mehak.
