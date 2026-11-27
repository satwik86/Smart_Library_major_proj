import axios from 'axios';

const API_URL = 'http://localhost:5000/api/interactions/';

const getConfig = () => {
  const user = JSON.parse(localStorage.getItem('user'));
  if (user && user.token) {
    return {
      headers: {
        Authorization: `Bearer ${user.token}`
      }
    };
  }
  return {};
};

const recordInteraction = async (bookId, interactionType, rating = null) => {
  const payload = { bookId, interactionType };
  if (rating) payload.rating = rating;
  
  const response = await axios.post(API_URL, payload, getConfig());
  return response.data;
};

const getWishlist = async () => {
  const response = await axios.get(API_URL + 'wishlist', getConfig());
  return response.data;
};

const getUserShelves = async () => {
  const response = await axios.get(API_URL + 'shelves', getConfig());
  return response.data;
};

const removeFromShelf = async (type, bookId) => {
  const response = await axios.delete(`${API_URL}shelf/${type}/${bookId}`, getConfig());
  return response.data;
};

const removeFromWishlist = async (bookId) => {
  const response = await axios.delete(`${API_URL}wishlist/${bookId}`, getConfig());
  return response.data;
};

const interactionService = {
  recordInteraction,
  getUserShelves,
  getWishlist,
  removeFromShelf,
  removeFromWishlist
};

export default interactionService;
