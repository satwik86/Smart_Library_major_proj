import axios from 'axios';

const API_URL = 'http://localhost:5000/api/analytics/';

const getDashboardAnalytics = async () => {
  const user = JSON.parse(localStorage.getItem('user'));
  const config = { headers: { Authorization: `Bearer ${user.token}` } };
  const response = await axios.get(`${API_URL}dashboard`, config);
  return response.data;
};

const getMlMetrics = async () => {
  const user = JSON.parse(localStorage.getItem('user'));
  const config = { headers: { Authorization: `Bearer ${user.token}` } };
  const response = await axios.get(`${API_URL}ml-metrics`, config);
  return response.data;
};

const trainLightFm = async () => {
  const user = JSON.parse(localStorage.getItem('user'));
  const config = { headers: { Authorization: `Bearer ${user.token}` } };
  const response = await axios.post(`${API_URL}train-lightfm`, {}, config);
  return response.data;
};

const analyticsService = {
  getDashboardAnalytics,
  getMlMetrics,
  trainLightFm
};

export default analyticsService;
