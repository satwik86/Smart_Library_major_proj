const axios = require('axios');
const fs = require('fs');

const BACKEND_URL = 'http://localhost:5000';
const ML_URL = 'http://localhost:8000';

async function verifyJourney() {
  console.log('--- Verifying User Journey ---');
  let output = [];

  try {
    // 1. Train Models
    console.log('Training ML Models...');
    const trainContent = await axios.post(`${ML_URL}/train/content`, {
      datasetVersion: 'latest',
      fetchUrl: `${BACKEND_URL}/api/internal/dataset/books`
    });
    output.push('Content Model Trained: ' + JSON.stringify(trainContent.data));

    const trainCollab = await axios.post(`${ML_URL}/train/collaborative`, {
      datasetVersion: 'latest',
      fetchUrl: `${BACKEND_URL}/api/internal/dataset/interactions`
    });
    output.push('Collaborative Model Trained: ' + JSON.stringify(trainCollab.data));

    // 2. Login as Demo User
    console.log('Logging in as fantasy_demo_1...');
    const loginRes = await axios.post(`${BACKEND_URL}/api/auth/login`, {
      email: 'fantasy_demo_1@demo.com',
      password: 'password123'
    });
    const token = loginRes.data.token;
    const userId = loginRes.data._id;
    output.push(`Logged in as: ${loginRes.data.name} (Role: ${loginRes.data.role})`);

    const authHeaders = { headers: { Authorization: `Bearer ${token}` } };

    // 3. Get Recommendations
    console.log('Fetching personalized recommendations...');
    const recsRes = await axios.get(`${BACKEND_URL}/api/recommendations/user/${userId}`, authHeaders);
    output.push('Top Recommendations for fantasy_demo_1:');
    recsRes.data.slice(0, 3).forEach(book => {
      output.push(`- ${book.title} (Score: ${book.score ? book.score.toFixed(3) : 'N/A'}) [Reason: ${book.reason}]`);
    });

    // 4. Search for a book
    console.log('Searching for "magic"...');
    const searchRes = await axios.get(`${BACKEND_URL}/api/search?q=magic`);
    const searchBook = searchRes.data.results[0];
    output.push(`Search result: ${searchBook?.title || 'None found'}`);

    // 5. Check ML Status / Metrics
    console.log('Checking ML Metrics...');
    const metricsRes = await axios.get(`${ML_URL}/metrics`);
    output.push('ML Metrics: ' + JSON.stringify(metricsRes.data, null, 2));

    fs.writeFileSync('verification_output.txt', output.join('\n'));
    console.log('Journey verification complete. See verification_output.txt');

  } catch (error) {
    console.error('Journey verification failed:', error.response?.data || error.message);
  }
}

verifyJourney();
