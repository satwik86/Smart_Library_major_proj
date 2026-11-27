const { searchExternalBooks } = require('../services/openLibraryService');
const { fetchGutendexBooks, enrichWithOpenLibrary } = require('../services/gutendexService');
const Book = require('../models/Book');

// @desc    Search books from Open Library
// @route   GET /api/integration/search
// @access  Private (Admin/Librarian)
const searchExternal = async (req, res) => {
  try {
    const { query } = req.query;
    if (!query) return res.status(400).json({ message: 'Search query is required' });

    const results = await searchExternalBooks(query);
    res.json(results);
  } catch (error) {
    res.status(503).json({ message: 'External API service unavailable. Please try again later.' });
  }
};

// @desc    Search public domain books from Gutendex
// @route   GET /api/integration/gutendex/search
// @access  Private (Admin/Librarian)
const searchGutendex = async (req, res) => {
  try {
    const { query } = req.query;
    if (!query) return res.status(400).json({ message: 'Search query is required' });

    const rawData = await fetchGutendexBooks({ search: query, page: 1 });
    const results = [];
    for (const gBook of (rawData.results || []).slice(0, 5)) {
      const enriched = await enrichWithOpenLibrary(gBook);
      results.push(enriched);
    }
    res.json(results);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

// @desc    Import a book from external metadata
// @route   POST /api/integration/import
// @access  Private (Admin/Librarian)
const importBook = async (req, res) => {
  try {
    const bookData = req.body;
    
    // Deduplication check
    const queryOr = [];
    if (bookData.gutenbergId) queryOr.push({ gutenbergId: bookData.gutenbergId });
    if (bookData.openLibraryId) queryOr.push({ openLibraryId: bookData.openLibraryId });
    if (bookData.isbn) queryOr.push({ isbn: bookData.isbn });
    queryOr.push({ title: bookData.title });

    const exists = await Book.findOne({ $or: queryOr });

    if (exists) {
      return res.status(400).json({ message: 'This book already exists in the local database.' });
    }

    const newBook = new Book({
      ...bookData,
      totalCopies: bookData.totalCopies || 1,
      availableCopies: bookData.availableCopies || 1
    });

    await newBook.save();
    res.status(201).json(newBook);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

module.exports = {
  searchExternal,
  searchGutendex,
  importBook
};
