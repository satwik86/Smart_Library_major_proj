const Book = require('../models/Book');
const { fetchTextFromInternetArchive } = require('../services/openLibraryService');
const { fetchBookTextExcerpt } = require('../services/gutendexService');

// @desc    Get all books (with search, filter, pagination)
// @route   GET /api/books
// @access  Public
const getBooks = async (req, res) => {
  try {
    const pageSize = Number(req.query.limit) || 10;
    const page = Number(req.query.page) || 1;
    
    let query = {};
    
    // Search
    if (req.query.search) {
      query.$text = { $search: req.query.search };
    }
    
    // Filters
    if (req.query.category) {
      query.categories = { $regex: req.query.category, $options: 'i' };
    }
    if (req.query.author) {
      query.authors = { $regex: req.query.author, $options: 'i' };
    }
    if (req.query.available === 'true') {
      query.availableCopies = { $gt: 0 };
    }

    const count = await Book.countDocuments(query);
    const books = await Book.find(query)
      .select('-cachedContent')
      .limit(pageSize)
      .skip(pageSize * (page - 1))
      .sort({ createdAt: -1 });

    res.json({
      books,
      page,
      pages: Math.ceil(count / pageSize),
      total: count
    });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

// @desc    Get single book by ID
// @route   GET /api/books/:id
// @access  Public
const getBookById = async (req, res) => {
  try {
    const book = await Book.findById(req.params.id).select('-cachedContent');
    if (book) {
      res.json(book);
    } else {
      res.status(404).json({ message: 'Book not found' });
    }
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

// @desc    Create a book
// @route   POST /api/books
// @access  Private/Admin/Librarian
const createBook = async (req, res) => {
  try {
    const { 
      title, authors, isbn, description, categories, 
      publisher, publicationYear, coverImage, openLibraryId, totalCopies 
    } = req.body;

    const book = new Book({
      title,
      authors,
      isbn,
      description,
      categories,
      publisher,
      publicationYear,
      coverImage,
      openLibraryId,
      totalCopies: totalCopies || 1,
      availableCopies: totalCopies || 1
    });

    const createdBook = await book.save();
    res.status(201).json(createdBook);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

// @desc    Update a book
// @route   PUT /api/books/:id
// @access  Private/Admin/Librarian
const updateBook = async (req, res) => {
  try {
    const book = await Book.findById(req.params.id);

    if (book) {
      // Calculate new available copies if total copies changed
      if (req.body.totalCopies !== undefined) {
        const diff = req.body.totalCopies - book.totalCopies;
        book.availableCopies = Math.max(0, book.availableCopies + diff);
      }

      book.title = req.body.title || book.title;
      book.authors = req.body.authors || book.authors;
      book.isbn = req.body.isbn || book.isbn;
      book.description = req.body.description || book.description;
      book.categories = req.body.categories || book.categories;
      book.publisher = req.body.publisher || book.publisher;
      book.publicationYear = req.body.publicationYear || book.publicationYear;
      book.coverImage = req.body.coverImage || book.coverImage;
      book.openLibraryId = req.body.openLibraryId || book.openLibraryId;
      book.totalCopies = req.body.totalCopies || book.totalCopies;

      const updatedBook = await book.save();
      res.json(updatedBook);
    } else {
      res.status(404).json({ message: 'Book not found' });
    }
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

// @desc    Delete a book
// @route   DELETE /api/books/:id
// @access  Private/Admin/Librarian
const deleteBook = async (req, res) => {
  try {
    const book = await Book.findById(req.params.id);

    if (book) {
      if (book.availableCopies !== book.totalCopies) {
         return res.status(400).json({ message: 'Cannot delete book with currently borrowed copies.' });
      }
      await Book.deleteOne({ _id: book._id });
      res.json({ message: 'Book removed' });
    } else {
      res.status(404).json({ message: 'Book not found' });
    }
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

// @desc    Get book readable content/excerpt
// @route   GET /api/books/:id/content
// @access  Public
const getBookContent = async (req, res) => {
  try {
    const book = await Book.findById(req.params.id);
    if (!book) return res.status(404).json({ message: 'Book not found' });

    const maxChars = Number(req.query.maxChars) || 40000;
    let fullText = book.cachedContent;

    if (!fullText || fullText.trim().length === 0) {
      try {
        const iaResult = await fetchTextFromInternetArchive(book);
        fullText = iaResult.text;
        if (iaResult.iaId) {
          book.iaId = iaResult.iaId;
        }
      } catch (iaErr) {
        console.warn(`Internet Archive fetch failed for "${book.title}": ${iaErr.message}. Falling back to gutendexService.`);
        if (!book.contentUrl) {
          return res.status(400).json({ message: 'This book does not have online reading content configured.' });
        }
        fullText = await fetchBookTextExcerpt(book.contentUrl, Math.max(maxChars, 200000));
      }

      if (fullText && fullText.trim().length > 0) {
        book.cachedContent = fullText.slice(0, 2000000);
        await book.save();
      }
    }

    if (!fullText || fullText.trim().length === 0) {
      return res.status(404).json({ message: 'Unable to retrieve reading content for this book.' });
    }

    res.json({
      bookId: book._id,
      title: book.title,
      authors: book.authors,
      iaId: book.iaId,
      coverImage: book.coverImage,
      readLink: book.readLink,
      contentUrl: book.contentUrl,
      downloadFormats: book.downloadFormats,
      text: fullText.slice(0, maxChars)
    });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

module.exports = {
  getBooks,
  getBookById,
  getBookContent,
  createBook,
  updateBook,
  deleteBook
};
