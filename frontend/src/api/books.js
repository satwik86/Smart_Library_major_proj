import axios from 'axios';

const API_URL = 'http://localhost:5000/api/books/';

// Config generator for auth headers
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

const getBooks = async (params = {}) => {
  const query = new URLSearchParams(params).toString();
  const response = await axios.get(`${API_URL}?${query}`);
  return response.data;
};

const getBookById = async (id) => {
  const response = await axios.get(API_URL + id);
  return response.data;
};

// Simple search using GET /api/search?q=<query>
const searchBooks = async (query) => {
  const response = await axios.get(`http://localhost:5000/api/search?q=${encodeURIComponent(query)}`);
  return response.data;
};

const createBook = async (bookData) => {
  const response = await axios.post(API_URL, bookData, getConfig());
  return response.data;
};

const updateBook = async (id, bookData) => {
  const response = await axios.put(API_URL + id, bookData, getConfig());
  return response.data;
};

const deleteBook = async (id) => {
  const response = await axios.delete(API_URL + id, getConfig());
  return response.data;
};

const bookService = {
  getBooks,
  getBookById,
  searchBooks,
  createBook,
  updateBook,
  deleteBook
};

export default bookService;
