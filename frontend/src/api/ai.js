import axios from 'axios';

const API_BASE = 'http://localhost:5000/api';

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

/**
 * Perform Natural Language Semantic Search powered by Gemini
 */
export const semanticSearch = async (query) => {
  const response = await axios.post(`${API_BASE}/ai/semantic-search`, { query }, getConfig());
  return response.data;
};

/**
 * Fetch an AI-generated spoiler-free summary & study guide for a book
 */
export const getBookSummary = async (bookId) => {
  const response = await axios.post(`${API_BASE}/ai/summary`, { bookId }, getConfig());
  return response.data;
};

/**
 * Generate a 5-question multiple choice quiz on the book's chapter
 */
export const getBookQuiz = async (bookId) => {
  const response = await axios.post(`${API_BASE}/ai/quiz`, { bookId }, getConfig());
  return response.data;
};

/**
 * Fetch book readable text content/excerpt for reading online
 */
export const getBookContent = async (bookId, maxChars = 40000) => {
  const response = await axios.get(`${API_BASE}/books/${bookId}/content?maxChars=${maxChars}`, getConfig());
  return response.data;
};

const aiService = {
  semanticSearch,
  getBookSummary,
  getBookQuiz,
  getBookContent
};

export default aiService;
