const express = require('express');
const router = express.Router();
const { searchBooks } = require('../controllers/searchController');

// GET /api/search?q=Harry Potter
router.get('/', searchBooks);

module.exports = router;
