const express = require('express');
const router = express.Router();
const { 
  getBooks, 
  getBookById, 
  getBookContent,
  createBook, 
  updateBook, 
  deleteBook 
} = require('../controllers/bookController');
const { protect, authorize } = require('../middleware/authMiddleware');

router.route('/')
  .get(getBooks)
  .post(protect, authorize('ADMIN'), createBook);

router.route('/:id/content')
  .get(getBookContent);

router.route('/:id')
  .get(getBookById)
  .put(protect, authorize('ADMIN'), updateBook)
  .delete(protect, authorize('ADMIN'), deleteBook);

module.exports = router;
