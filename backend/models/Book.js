const mongoose = require('mongoose');

const bookSchema = new mongoose.Schema({
  title: {
    type: String,
    required: true,
    trim: true,
    index: true
  },
  authors: [{
    type: String,
    required: true,
    trim: true
  }],
  isbn: {
    type: String,
    trim: true
  },
  description: {
    type: String
  },
  categories: [{
    type: String,
    trim: true
  }],
  publisher: {
    type: String
  },
  publicationYear: {
    type: Number
  },
  coverImage: {
    type: String
  },
  openLibraryId: {
    type: String,
    unique: true,
    sparse: true
  },
  gutenbergId: {
    type: Number,
    unique: true,
    sparse: true,
    index: true
  },
  iaId: {
    type: String,
    trim: true
  },
  cachedContent: {
    type: String
  },
  readLink: {
    type: String,
    trim: true
  },
  contentUrl: {
    type: String,
    trim: true
  },
  downloadFormats: {
    type: Map,
    of: String
  },
  languages: [{
    type: String
  }],
  totalCopies: {
    type: Number,
    default: 1
  },
  availableCopies: {
    type: Number,
    default: 1
  }
}, { timestamps: true });

// Create text index for search
bookSchema.index({ title: 'text', authors: 'text', categories: 'text' });

const Book = mongoose.model('Book', bookSchema);
module.exports = Book;
