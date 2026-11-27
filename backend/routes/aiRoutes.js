const express = require('express');
const router = express.Router();
const {
  semanticSearch,
  getBookSummary,
  getBookQuiz
} = require('../controllers/aiController');

// Semantic search
router.post('/semantic-search', semanticSearch);
router.get('/semantic-search', (req, res, next) => {
  // Support both GET ?q=... and POST { query }
  req.body = { query: req.query.q };
  return semanticSearch(req, res, next);
});

// Instant summary
router.post('/summary', getBookSummary);

// Auto-quiz
router.post('/quiz', getBookQuiz);

module.exports = router;
