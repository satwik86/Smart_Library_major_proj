const express = require('express');
const router = express.Router();
const { 
  recordInteraction, 
  getUserShelves, 
  getWishlist, 
  removeFromShelf,
  removeFromWishlist 
} = require('../controllers/interactionController');
const { protect } = require('../middleware/authMiddleware');

router.route('/')
  .post(protect, recordInteraction);

router.route('/shelves')
  .get(protect, getUserShelves);

router.route('/shelf/:type/:bookId')
  .delete(protect, removeFromShelf);

router.route('/wishlist')
  .get(protect, getWishlist);

router.route('/wishlist/:bookId')
  .delete(protect, removeFromWishlist);

module.exports = router;
