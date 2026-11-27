const express = require('express');
const router = express.Router();
const { getSimilarBooks, getUserRecommendations } = require('../controllers/recommendationController');
const { protect } = require('../middleware/authMiddleware');

router.get('/similar/:bookId', getSimilarBooks);
router.get('/user/:userId', protect, getUserRecommendations);

module.exports = router;
