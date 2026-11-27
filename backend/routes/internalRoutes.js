const express = require('express');
const router = express.Router();
const { getBooksDataset, getInteractionsDataset, getUserInteractionsDataset } = require('../controllers/internalController');

// Internal routes (could be secured by IP or internal token in production)
router.get('/dataset/books', getBooksDataset);
router.get('/dataset/interactions', getInteractionsDataset);
router.get('/dataset/user-interactions/:userId', getUserInteractionsDataset);

module.exports = router;
