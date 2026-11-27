import axios from 'axios';

const API_URL = 'http://localhost:5000/api/recommendations/';

const getSimilarBooks = async (bookId) => {
  const response = await axios.get(`${API_URL}similar/${bookId}`);
  return response.data;
};

const getUserRecommendations = async (userId) => {
  const user = JSON.parse(localStorage.getItem('user'));
  const config = { headers: { Authorization: `Bearer ${user.token}` } };
  const response = await axios.get(`${API_URL}user/${userId}`, config);
  return response.data;
};

const recommendationService = {
  getSimilarBooks,
  getUserRecommendations
};

export default recommendationService;
