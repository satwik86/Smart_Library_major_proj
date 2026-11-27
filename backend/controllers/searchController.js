const Book = require('../models/Book');

// @desc    Search books by query string
// @route   GET /api/books/search?q=<query>
// @access  Public
const searchBooks = async (req, res) => {
  try {
    const { q } = req.query;
    if (!q || q.trim().length === 0) {
      return res.status(400).json({ message: 'Search query (q) is required' });
    }

    const searchTerm = q.trim();

    // Build a regex-based OR query across multiple fields
    const regex = new RegExp(searchTerm, 'i');

    const books = await Book.find({
      $or: [
        { title: regex },
        { authors: regex },
        { categories: regex },
        { isbn: regex },
        { description: regex }
      ]
    })
    .limit(20)
    .select('title authors coverImage categories availableCopies publicationYear description');

    res.json({
      query: searchTerm,
      count: books.length,
      results: books
    });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

module.exports = {
  searchBooks
};
