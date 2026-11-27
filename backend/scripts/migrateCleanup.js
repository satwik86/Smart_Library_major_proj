require('dotenv').config();
const mongoose = require('mongoose');
const User = require('../models/User');
const UserInteraction = require('../models/UserInteraction');

const MONGO_URI = process.env.MONGO_URI || 'mongodb://localhost:27017/smartlibrary';

async function migrate() {
  try {
    await mongoose.connect(MONGO_URI);
    console.log('Connected to MongoDB');

    // 1. Migrate roles
    const updateUsers = await User.updateMany(
      { role: { $in: ['STUDENT', 'LIBRARIAN'] } },
      { $set: { role: 'USER' } }
    );
    console.log(`Updated legacy user roles to 'USER': ${updateUsers.modifiedCount}`);

    // 2. Remove legacy BORROW interactions
    const borrowInteractions = await UserInteraction.deleteMany({
      interactionType: 'BORROW'
    });
    console.log(`Deleted legacy BORROW interactions: ${borrowInteractions.deletedCount}`);

    // 3. Drop physical borrowtransactions collection if present
    try {
      await mongoose.connection.db.dropCollection('borrowtransactions');
      console.log('Dropped borrowtransactions collection');
    } catch (e) {
      console.log('borrowtransactions collection already dropped/not present');
    }

    // 4. Verification breakdown
    const roleCounts = await User.aggregate([
      { $group: { _id: '$role', count: { $sum: 1 } } }
    ]);
    console.log('User roles distribution:', roleCounts);

    const interactionCounts = await UserInteraction.aggregate([
      { $group: { _id: '$interactionType', count: { $sum: 1 } } }
    ]);
    console.log('Interactions distribution:', interactionCounts);

    process.exit(0);
  } catch (error) {
    console.error('Migration error:', error.message);
    process.exit(1);
  }
}

migrate();
