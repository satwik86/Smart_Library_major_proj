const express = require('express');
const router = express.Router();
const { searchExternal, searchGutendex, importBook } = require('../controllers/integrationController');
const { protect, authorize } = require('../middleware/authMiddleware');

router.get('/search', protect, authorize('ADMIN'), searchExternal);
router.get('/gutendex/search', protect, authorize('ADMIN'), searchGutendex);
router.post('/import', protect, authorize('ADMIN'), importBook);

module.exports = router;
