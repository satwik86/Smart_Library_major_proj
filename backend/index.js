require('dotenv').config();
const express = require('express');
const mongoose = require('mongoose');
const cors = require('cors');

const app = express();
const PORT = process.env.PORT || 5000;
const MONGO_URI = process.env.MONGO_URI || 'mongodb://localhost:27017/smartlibrary';

// Middleware
app.use(cors());
app.use(express.json());

// Database Connection
mongoose.connect(MONGO_URI)
  .then(() => console.log('Connected to MongoDB from Express Backend'))
  .catch(err => console.error('MongoDB connection error:', err));

// Routes
app.use('/api/auth', require('./routes/authRoutes'));
app.use('/api/books', require('./routes/bookRoutes'));
app.use('/api/users', require('./routes/userRoutes'));
app.use('/api/integration', require('./routes/integrationRoutes'));
app.use('/api/interactions', require('./routes/interactionRoutes'));
app.use('/api/recommendations', require('./routes/recommendationRoutes'));
app.use('/api/internal', require('./routes/internalRoutes'));
app.use('/api/search', require('./routes/searchRoutes'));
app.use('/api/analytics', require('./routes/analyticsRoutes'));
app.use('/api/ai', require('./routes/aiRoutes'));

// Health Check Endpoint
app.get('/health', async (req, res) => {
  try {
    // Check if the database connection is ready
    const isDbConnected = mongoose.connection.readyState === 1;
    res.status(200).json({
      status: 'ok',
      service: 'Node.js Express Backend',
      database: isDbConnected ? 'connected' : 'disconnected'
    });
  } catch (error) {
    res.status(500).json({ status: 'error', message: error.message });
  }
});

app.listen(PORT, () => {
  console.log(`Server running on port ${PORT}`);
});
