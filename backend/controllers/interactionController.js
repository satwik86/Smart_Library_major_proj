const axios = require('axios');
const UserInteraction = require('../models/UserInteraction');

const ML_SERVICE_URL = process.env.ML_SERVICE_URL || 'http://localhost:8000';

// Helper to notify ML service for dynamic recommendation cache invalidation
const invalidateMlCache = (userId, bookId, interactionType) => {
  axios.post(`${ML_SERVICE_URL}/recommend/invalidate`, {
    userId: userId.toString(),
    bookId: bookId ? bookId.toString() : undefined,
    interactionType
  }).catch(() => {});
};

// Configurable weights for different interaction types
const INTERACTION_WEIGHTS = {
  VIEWED: 1,    // Telemetry: Book details viewed
  VIEW: 1,      // Backwards compatibility
  WISHLIST: 2,  // Book added to wishlist
  READING: 3,   // Telemetry: Opened reader / reading
  COMPLETED: 4, // Telemetry: Finished reading book
  RATE: 5       // Explicit rating (4-5 stars: 5, lower stars scaled)
};

// @desc    Record a new interaction
// @route   POST /api/interactions
// @access  Private
const recordInteraction = async (req, res) => {
  try {
    let { bookId, interactionType, rating } = req.body;
    const userId = req.user._id;

    // Normalize VIEW to VIEWED
    if (interactionType === 'VIEW') {
      interactionType = 'VIEWED';
    }

    if (!INTERACTION_WEIGHTS[interactionType]) {
      return res.status(400).json({ message: `Invalid interaction type: ${interactionType}` });
    }

    let finalWeight = INTERACTION_WEIGHTS[interactionType];

    // Handle duplicate wishlist interactions (can only wishlist once)
    if (interactionType === 'WISHLIST') {
      const exists = await UserInteraction.findOne({
        user: userId,
        book: bookId,
        interactionType: 'WISHLIST'
      });
      if (exists) {
        return res.status(200).json(exists);
      }
    }

    // Handle READING interaction: if user was wishlist, or reading already exists, update timestamp
    if (interactionType === 'READING') {
      const existingReading = await UserInteraction.findOne({
        user: userId,
        book: bookId,
        interactionType: 'READING'
      });
      if (existingReading) {
        existingReading.updatedAt = new Date();
        await existingReading.save();
        invalidateMlCache(userId, bookId, 'READING');
        return res.status(200).json(existingReading);
      }
    }

    // Handle COMPLETED interaction: if user finishes book, record or update
    if (interactionType === 'COMPLETED') {
      const existingCompleted = await UserInteraction.findOne({
        user: userId,
        book: bookId,
        interactionType: 'COMPLETED'
      });
      if (existingCompleted) {
        existingCompleted.updatedAt = new Date();
        await existingCompleted.save();
        invalidateMlCache(userId, bookId, 'COMPLETED');
        return res.status(200).json(existingCompleted);
      }
      // If user had an active READING interaction, we can keep it or clean it up
      await UserInteraction.deleteMany({
        user: userId,
        book: bookId,
        interactionType: 'READING'
      });
    }

    // Handle Rating modification
    if (interactionType === 'RATE') {
      if (!rating || rating < 1 || rating > 5) {
        return res.status(400).json({ message: 'Valid rating (1-5) is required for RATE interaction' });
      }
      // Rating weight: 4-5 stars = 5, lower stars scaled
      finalWeight = rating >= 4 ? 5 : Math.max(1, Math.round((rating / 5) * 5));

      const existingRating = await UserInteraction.findOne({
        user: userId,
        book: bookId,
        interactionType: 'RATE'
      });
      
      if (existingRating) {
        existingRating.rating = rating;
        existingRating.weight = finalWeight;
        await existingRating.save();
        invalidateMlCache(userId, bookId, 'RATE');
        return res.status(200).json(existingRating);
      }
    }

    const interaction = new UserInteraction({
      user: userId,
      book: bookId,
      interactionType,
      weight: finalWeight,
      rating: interactionType === 'RATE' ? rating : undefined
    });

    await interaction.save();
    invalidateMlCache(userId, bookId, interactionType);
    res.status(201).json(interaction);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

// @desc    Get user's 3 distinct shelves: Wishlist, Currently Reading, and Finished Books
// @route   GET /api/interactions/shelves
// @access  Private
const getUserShelves = async (req, res) => {
  try {
    const userId = req.user._id;

    const interactions = await UserInteraction.find({
      user: userId,
      interactionType: { $in: ['WISHLIST', 'READING', 'COMPLETED'] }
    })
    .sort({ updatedAt: -1 })
    .populate('book', 'title authors coverImage availableCopies totalCopies categories readLink contentUrl');

    const wishlistMap = new Map();
    const readingMap = new Map();
    const completedMap = new Map();

    for (const item of interactions) {
      if (!item.book) continue;
      const bId = item.book._id.toString();

      if (item.interactionType === 'COMPLETED' && !completedMap.has(bId)) {
        completedMap.set(bId, item);
      } else if (item.interactionType === 'READING' && !readingMap.has(bId) && !completedMap.has(bId)) {
        readingMap.set(bId, item);
      } else if (item.interactionType === 'WISHLIST' && !wishlistMap.has(bId) && !completedMap.has(bId) && !readingMap.has(bId)) {
        wishlistMap.set(bId, item);
      }
    }

    res.json({
      wishlist: Array.from(wishlistMap.values()),
      currentlyReading: Array.from(readingMap.values()),
      completed: Array.from(completedMap.values())
    });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

// @desc    Get user's wishlist
// @route   GET /api/interactions/wishlist
// @access  Private
const getWishlist = async (req, res) => {
  try {
    const wishlist = await UserInteraction.find({
      user: req.user._id,
      interactionType: 'WISHLIST'
    }).populate('book', 'title authors coverImage availableCopies readLink contentUrl');
    
    res.json(wishlist);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

// @desc    Remove an interaction / shelf item
// @route   DELETE /api/interactions/shelf/:type/:bookId
// @access  Private
const removeFromShelf = async (req, res) => {
  try {
    const { type, bookId } = req.params;
    await UserInteraction.deleteMany({
      user: req.user._id,
      book: bookId,
      interactionType: type.toUpperCase()
    });
    res.json({ message: `Removed from ${type}` });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

// @desc    Remove from wishlist
// @route   DELETE /api/interactions/wishlist/:bookId
// @access  Private
const removeFromWishlist = async (req, res) => {
  try {
    await UserInteraction.deleteOne({
      user: req.user._id,
      book: req.params.bookId,
      interactionType: 'WISHLIST'
    });
    res.json({ message: 'Removed from wishlist' });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

module.exports = {
  recordInteraction,
  getUserShelves,
  getWishlist,
  removeFromShelf,
  removeFromWishlist,
  INTERACTION_WEIGHTS
};
