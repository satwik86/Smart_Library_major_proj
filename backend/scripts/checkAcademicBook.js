require('dotenv').config();
const mongoose = require('mongoose');
const Book = require('../models/Book');

const MONGO_URI = process.env.MONGO_URI || 'mongodb://localhost:27017/smartlibrary';

async function check() {
  await mongoose.connect(MONGO_URI);
  let eduBook = await Book.findOne({ categories: { $in: ['Education', 'Study', 'Textbook', 'Academic', 'education', 'study'] } });
  if (!eduBook) {
    let bookToTag = await Book.findOne({ title: /arithmetic|geometry|grammar|history/i }) || await Book.findOne({});
    if (bookToTag) {
      bookToTag.categories.push('Education', 'Study');
      await bookToTag.save();
      eduBook = bookToTag;
      console.log('Tagged book as Education/Study:', eduBook._id, eduBook.title);
    }
  } else {
    console.log('Existing educational book found:', eduBook._id, eduBook.title, eduBook.categories);
  }
  process.exit(0);
}

check();
