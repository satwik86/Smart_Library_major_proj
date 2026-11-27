const path = require('path');
const mongoose = require('mongoose');
require('dotenv').config({ path: path.resolve(__dirname, '../.env') });

const Book = require('../models/Book');
const { lookupOpenLibraryByTitle } = require('../services/openLibraryService');

const MONGO_URI = process.env.MONGO_URI || 'mongodb://127.0.0.1:27017/smartlibrary';

async function migrateOpenLibraryCovers() {
  try {
    console.log('Connecting to MongoDB...');
    await mongoose.connect(MONGO_URI, { serverSelectionTimeoutMS: 10000 });
    console.log('Connected to MongoDB.');

    const books = await Book.find({});
    console.log(`Found ${books.length} books to process.\n`);

    let updatedCovers = 0;
    let updatedIaIds = 0;
    let skipped = 0;

    for (const book of books) {
      try {
        const result = await lookupOpenLibraryByTitle(book.title, book.isbn);
        let modified = false;

        if (result.coverImage && book.coverImage !== result.coverImage) {
          book.coverImage = result.coverImage;
          updatedCovers++;
          modified = true;
        }

        if (result.isbn && !book.isbn) {
          book.isbn = result.isbn;
          modified = true;
        }

        if (result.iaId && !book.iaId) {
          book.iaId = result.iaId;
          updatedIaIds++;
          modified = true;
        }

        if (modified) {
          await book.save();
          console.log(`[UPDATED] "${book.title}" -> coverImage: ${book.coverImage} | iaId: ${book.iaId || 'none'}`);
        } else {
          skipped++;
          console.log(`[UNCHANGED] "${book.title}" -> coverImage: ${book.coverImage}`);
        }
      } catch (err) {
        console.error(`[ERROR] "${book.title}":`, err.message);
      }
    }

    console.log('\nMigration complete:');
    console.log(`  Total books:   ${books.length}`);
    console.log(`  Covers updated:${updatedCovers}`);
    console.log(`  iaIds set:     ${updatedIaIds}`);
    console.log(`  Unchanged:     ${skipped}`);
  } catch (err) {
    console.error('Migration failed:', err.message);
    process.exitCode = 1;
  } finally {
    await mongoose.disconnect();
    console.log('Disconnected from MongoDB.');
  }
}

if (require.main === module) {
  migrateOpenLibraryCovers();
} else {
  module.exports = migrateOpenLibraryCovers;
}
