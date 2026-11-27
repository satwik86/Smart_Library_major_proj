import axios from 'axios';

const API_URL = 'http://localhost:5000/api/users/';

const getAuthHeaders = () => {
  const user = JSON.parse(localStorage.getItem('user'));
  return user?.token ? { headers: { Authorization: `Bearer ${user.token}` } } : {};
};

const getAllUsers = async () => {
  const response = await axios.get(API_URL, getAuthHeaders());
  return response.data;
};

const toggleUserStatus = async (userId) => {
  const response = await axios.patch(`${API_URL}${userId}/status`, {}, getAuthHeaders());
  return response.data;
};

const deleteUser = async (userId) => {
  const response = await axios.delete(`${API_URL}${userId}`, getAuthHeaders());
  return response.data;
};

const userService = {
  getAllUsers,
  toggleUserStatus,
  deleteUser
};

export default userService;
