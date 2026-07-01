require('dotenv').config();
const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');
const User = require('../models/User');

async function seed() {
  await mongoose.connect(process.env.MONGO_URI);
  console.log('Connected. Seeding users...');

  const usersToCreate = [
    {
      username: process.env.ADMIN_USERNAME || 'dinesh',
      password: process.env.ADMIN_PASSWORD || 'ChangeThisPassword123',
      name: process.env.ADMIN_NAME || 'Dinesh',
      role: 'admin'
    },
    {
      username: process.env.ACCOUNTS_USERNAME || 'mehak',
      password: process.env.ACCOUNTS_PASSWORD || 'ChangeThisPassword456',
      name: process.env.ACCOUNTS_NAME || 'Mehak',
      role: 'accounts'
    }
  ];

  for (const u of usersToCreate) {
    const existing = await User.findOne({ username: u.username.toLowerCase() });
    if (existing) {
      console.log(`User "${u.username}" already exists, skipping.`);
      continue;
    }
    const passwordHash = await bcrypt.hash(u.password, 10);
    await User.create({
      username: u.username.toLowerCase(),
      passwordHash,
      name: u.name,
      role: u.role
    });
    console.log(`Created user "${u.username}" (role: ${u.role})`);
  }

  console.log('Done. You can now log in with the usernames/passwords from your .env file.');
  await mongoose.disconnect();
}

seed().catch(err => {
  console.error('Seed failed:', err);
  process.exit(1);
});
