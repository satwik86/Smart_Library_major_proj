const axios = require('axios');
const Book = require('../models/Book');
const UserInteraction = require('../models/UserInteraction');

const ML_SERVICE_URL = process.env.ML_SERVICE_URL || 'http://localhost:8000';

// @desc    Get similar books (Content-Based)
// @route   GET /api/recommendations/similar/:bookId
// @access  Public or Private
const getSimilarBooks = async (req, res) => {
  try {
    const { bookId } = req.params;
    
    try {
      const response = await axios.get(`${ML_SERVICE_URL}/recommend/similar/${bookId}`);
      
      if (response.data && response.data.recommendations) {
        const recommendedBookIds = response.data.recommendations.map(r => r.bookId);
        const books = await Book.find({ _id: { $in: recommendedBookIds } })
          .select('title authors coverImage availableCopies categories');
        
        const result = books.map(book => {
          const rec = response.data.recommendations.find(r => r.bookId === book._id.toString());
          return { ...book.toObject(), score: rec.score, reason: rec.reason };
        }).sort((a, b) => b.score - a.score);

        return res.json(result);
      }
    } catch (mlError) {
      console.warn('ML Service unavailable, falling back to basic recommendations', mlError.message);
    }

    // Deterministic Fallback: Find books with same categories
    const currentBook = await Book.findById(bookId);
    if (!currentBook) return res.status(404).json({ message: 'Book not found' });
    
    let fallbackBooks = [];
    if (currentBook.categories && currentBook.categories.length > 0) {
      fallbackBooks = await Book.find({
        _id: { $ne: bookId },
        categories: { $in: currentBook.categories }
      }).limit(5).select('title authors coverImage availableCopies');
    }

    res.json(fallbackBooks.map(b => ({ ...b.toObject(), reason: 'Similar categories (Fallback)' })));
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

// @desc    Get personalized recommendations for a user (Hybrid LightFM + Real-Time TF-IDF)
// @route   GET /api/recommendations/user/:userId
// @access  Private
const getUserRecommendations = async (req, res) => {
  try {
    const { userId } = req.params;
    
    res.set('Cache-Control', 'no-store, no-cache, must-revalidate, proxy-revalidate');

    if (req.user.role !== 'ADMIN' && req.user._id.toString() !== userId) {
      return res.status(403).json({ message: 'Unauthorized' });
    }

    // ── Determine completed/reading book IDs to exclude ─────────────────────
    const excludedInteractions = await UserInteraction.find({
      user: userId,
      interactionType: { $in: ['COMPLETED', 'READING'] }
    }).select('book').lean();
    const excludedBookIds = new Set(excludedInteractions.map(i => i.book.toString()));

    try {
      const response = await axios.get(`${ML_SERVICE_URL}/recommend/hybrid/${userId}`, { timeout: 8000 });
      
      if (response.data && response.data.recommendations) {
        // Filter out READING/COMPLETED books at the controller level as a safety net
        const filteredRecs = response.data.recommendations.filter(
          r => !excludedBookIds.has(r.bookId)
        );

        const recommendedBookIds = filteredRecs.map(r => r.bookId);
        const books = await Book.find({ _id: { $in: recommendedBookIds } })
          .select('title authors coverImage availableCopies categories publicationYear');
        
        const result = books.map(book => {
          const rec = filteredRecs.find(r => r.bookId === book._id.toString());
          return { ...book.toObject(), score: rec?.score ?? 0, reason: rec?.reason ?? '' };
        }).sort((a, b) => b.score - a.score);

        return res.json(result);
      }
    } catch (mlError) {
      console.warn('ML Service unavailable, using in-process TF-IDF fallback:', mlError.message);
    }

    // ── Pure in-process TF-IDF fallback (no ML service needed) ──────────────
    const userInteractions = await UserInteraction.find({ user: userId })
      .populate('book', 'title categories authors')
      .lean();

    const genreWeights = {};
    let topGenre = null;

    for (const ix of userInteractions) {
      if (!ix.book) continue;
      const weightMap = { VIEWED: 1, VIEW: 1, WISHLIST: 2, READING: 3, COMPLETED: 4, RATE: 3 };
      const w = weightMap[ix.interactionType] || 1;
      for (const cat of (ix.book.categories || [])) {
        genreWeights[cat] = (genreWeights[cat] || 0) + w;
      }
    }

    if (Object.keys(genreWeights).length > 0) {
      topGenre = Object.entries(genreWeights).sort((a, b) => b[1] - a[1])[0]?.[0];
    }

    const fallbackQuery = topGenre
      ? { _id: { $nin: [...excludedBookIds] }, categories: { $regex: topGenre, $options: 'i' } }
      : { _id: { $nin: [...excludedBookIds] } };

    const fallbackBooks = await Book.find(fallbackQuery)
      .sort({ totalCopies: -1 })
      .limit(8)
      .select('title authors coverImage availableCopies categories publicationYear');

    const fallbackResult = fallbackBooks.map(b => ({
      ...b.toObject(),
      score: 0,
      reason: topGenre
        ? `Based on your interest in ${topGenre} (Fallback TF-IDF)`
        : 'Popular in library (Fallback)'
    }));

    res.json(fallbackResult);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

module.exports = {
  getSimilarBooks,
  getUserRecommendations
};
