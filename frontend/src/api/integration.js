import axios from 'axios';

const API_URL = 'http://localhost:5000/api/integration/';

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

const searchExternal = async (query) => {
  const response = await axios.get(`${API_URL}search?query=${encodeURIComponent(query)}`, getConfig());
  return response.data;
};

const importBook = async (bookData) => {
  const response = await axios.post(`${API_URL}import`, bookData, getConfig());
  return response.data;
};

const integrationService = {
  searchExternal,
  importBook
};

export default integrationService;
