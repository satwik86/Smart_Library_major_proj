const Book = require('../models/Book');
const User = require('../models/User');
const UserInteraction = require('../models/UserInteraction');

// @desc    Get dashboard analytics (Digital Reading Platform)
// @route   GET /api/analytics/dashboard
// @access  Private/Admin
const getDashboardAnalytics = async (req, res) => {
  try {
    const totalBooks = await Book.countDocuments();
    const totalUsers = await User.countDocuments();
    const totalInteractions = await UserInteraction.countDocuments();
    const activeReaders = await UserInteraction.distinct('user', { interactionType: 'READING' });
    const completedReads = await UserInteraction.countDocuments({ interactionType: 'COMPLETED' });

    const topBooks = await UserInteraction.aggregate([
      { $match: { interactionType: { $in: ['READING', 'COMPLETED', 'WISHLIST'] } } },
      { $group: { _id: '$book', count: { $sum: 1 } } },
      { $sort: { count: -1 } },
      { $limit: 5 },
      { $lookup: { from: 'books', localField: '_id', foreignField: '_id', as: 'bookDetails' } },
      { $unwind: '$bookDetails' },
      { $project: { title: '$bookDetails.title', count: 1 } }
    ]);

    res.json({
      totalBooks,
      totalUsers,
      totalInteractions,
      activeReadersCount: activeReaders.length,
      completedReads,
      topBooks
    });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

// @desc    Get basic stats for ML Status page
// @route   GET /api/analytics/stats
// @access  Public (simple counts, no sensitive data)
const getStats = async (req, res) => {
  try {
    const totalBooks = await Book.countDocuments();
    const totalUsers = await User.countDocuments();
    const totalInteractions = await UserInteraction.countDocuments();

    res.json({ totalBooks, totalUsers, totalInteractions });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

const axios = require('axios');
const ML_SERVICE_URL = process.env.ML_SERVICE_URL || 'http://localhost:8000';

// @desc    Trigger LightFM model retraining
// @route   POST /api/analytics/train-lightfm
// @access  Private/Admin
const trainLightFmModel = async (req, res) => {
  try {
    const response = await axios.post(`${ML_SERVICE_URL}/train/lightfm`, {
      booksUrl: 'http://localhost:5000/api/internal/dataset/books',
      interactionsUrl: 'http://localhost:5000/api/internal/dataset/interactions'
    });
    res.json({
      message: 'LightFM model retrained successfully',
      result: response.data
    });
  } catch (error) {
    res.status(500).json({ 
      message: 'Failed to retrain LightFM model',
      error: error.response?.data?.detail || error.message 
    });
  }
};

module.exports = {
  getDashboardAnalytics,
  getStats,
  trainLightFmModel
};
