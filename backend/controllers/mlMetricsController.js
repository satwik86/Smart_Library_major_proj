const axios = require('axios');

const ML_SERVICE_URL = process.env.ML_SERVICE_URL || 'http://localhost:8000';

// @desc    Get ML evaluation metrics
// @route   GET /api/analytics/ml-metrics
// @access  Private/Admin
const getMlMetrics = async (req, res) => {
  try {
    const response = await axios.get(`${ML_SERVICE_URL}/metrics`);
    res.json(response.data);
  } catch (error) {
    res.status(500).json({ 
      message: 'Failed to fetch metrics from ML service',
      error: error.message
    });
  }
};

module.exports = {
  getMlMetrics
};
