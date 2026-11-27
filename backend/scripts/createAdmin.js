require('dotenv').config();
const mongoose = require('mongoose');
const User = require('../models/User');

const MONGO_URI = process.env.MONGO_URI || 'mongodb://localhost:27017/smartlibrary';

async function seedAdmin() {
  const email = process.argv[2] || 'admin@smartlibrary.com';
  const password = process.argv[3] || 'admin123';
  const name = process.argv[4] || 'System Administrator';

  try {
    await mongoose.connect(MONGO_URI);
    console.log('Connected to MongoDB');

    let admin = await User.findOne({ email });
    if (admin) {
      admin.role = 'ADMIN';
      admin.name = name;
      admin.password = password;
      await admin.save();
      console.log(`Admin account updated: ${email}`);
    } else {
      admin = await User.create({
        name,
        email,
        password,
        role: 'ADMIN',
        interests: ['Technology', 'Literature']
      });
      console.log(`Admin account created: ${email}`);
    }

    process.exit(0);
  } catch (error) {
    console.error('Error seeding admin:', error.message);
    process.exit(1);
  }
}

seedAdmin();
