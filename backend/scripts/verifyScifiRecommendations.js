const path = require('path');
const axios = require('axios');
const mongoose = require('mongoose');
const UserInteraction = require('../models/UserInteraction');
const Book = require('../models/Book');
require('dotenv').config({ path: path.resolve(__dirname, '../.env') });

const BASE = 'http://localhost:5000';

(async () => {
  await mongoose.connect(process.env.MONGO_URI, { serverSelectionTimeoutMS: 5000 });

  // Login as science_demo_1
  const login = await axios.post(BASE + '/api/auth/login', { email: 'science_demo_1@demo.com', password: 'password123' });
  const token = login.data.token;
  const userId = login.data._id;
  const auth = { headers: { Authorization: 'Bearer ' + token } };
  console.log('Logged in as:', login.data.name, '| userId:', userId);

  // Check new user-interactions endpoint
  const uiBefore = await axios.get(BASE + '/api/internal/dataset/user-interactions/' + userId);
  console.log('User interactions count BEFORE:', uiBefore.data.length);

  // BASELINE recs
  const baseRecs = await axios.get(BASE + '/api/recommendations/user/' + userId, auth);
  console.log('\nBASELINE recommendations (top 5):');
  baseRecs.data.slice(0, 5).forEach((r, i) => {
    console.log('  ' + (i + 1) + '. ' + r.title + ' | cats: ' + (r.categories || []).slice(0, 3).join(', ') + ' | reason: ' + r.reason);
  });

  // Find 2 Sci-Fi books the user has NOT yet interacted with
  const existingBookIds = uiBefore.data.map(i => i.bookId);
  const scifiBooks = await Book.find({
    categories: { $regex: 'Science Fiction', $options: 'i' },
    _id: { $nin: existingBookIds }
  }).limit(2);
  console.log('\nSci-Fi books to rate:', scifiBooks.map(b => b.title));

  // Simulate RATE interaction (5 stars) for both Sci-Fi books
  for (const book of scifiBooks) {
    const existing = await UserInteraction.findOne({ user: userId, book: book._id, interactionType: 'RATE' });
    if (!existing) {
      await new UserInteraction({ user: userId, book: book._id, interactionType: 'RATE', weight: 5, rating: 5 }).save();
    }
    console.log('Rated 5 stars:', book.title);
  }

  // Verify new user-interactions endpoint reflects the ratings
  const uiAfter = await axios.get(BASE + '/api/internal/dataset/user-interactions/' + userId);
  const ratingInteractions = uiAfter.data.filter(i => i.interactionType === 'RATE');
  console.log('\nUser interactions count AFTER:', uiAfter.data.length, '| RATE count:', ratingInteractions.length);

  // New recs immediately after rating (real-time TF-IDF blending, no retraining needed)
  const newRecs = await axios.get(BASE + '/api/recommendations/user/' + userId, auth);
  console.log('\nREACTIVE recommendations AFTER rating 2 Sci-Fi books (top 8):');
  newRecs.data.slice(0, 8).forEach((r, i) => {
    console.log('  ' + (i + 1) + '. ' + r.title + ' | cats: ' + (r.categories || []).slice(0, 3).join(', ') + ' | reason: ' + r.reason);
  });

  // Count Sci-Fi in top-8
  const scifiCount = newRecs.data.slice(0, 8).filter(r =>
    (r.categories || []).some(c => /science fiction/i.test(c))
  ).length;
  console.log('\n✅ Sci-Fi books in top-8 AFTER rating:', scifiCount, '/ 8');
  console.log('✅ Top reason:', newRecs.data[0] ? newRecs.data[0].reason : 'N/A');

  await mongoose.disconnect();
})().catch(e => { console.error('Error:', e.response ? JSON.stringify(e.response.data) : e.message); process.exit(1); });
