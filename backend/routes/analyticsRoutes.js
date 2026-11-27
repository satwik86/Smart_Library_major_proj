const express = require('express');
const router = express.Router();
const { getDashboardAnalytics, getStats, trainLightFmModel } = require('../controllers/analyticsController');
const { getMlMetrics } = require('../controllers/mlMetricsController');
const { protect, authorize } = require('../middleware/authMiddleware');

router.get('/dashboard', protect, authorize('ADMIN'), getDashboardAnalytics);
router.get('/ml-metrics', protect, authorize('ADMIN'), getMlMetrics);
router.post('/train-lightfm', protect, authorize('ADMIN'), trainLightFmModel);
router.get('/stats', getStats); // Public - simple counts for ML status page

module.exports = router;
