import React, { useState, useEffect } from 'react';
import axios from 'axios';
import { Link } from 'react-router-dom';
import analyticsService from '../api/analytics';

const MLStatus = () => {
  const [metrics, setMetrics] = useState(null);
  const [dbStats, setDbStats] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  useEffect(() => {
    const fetchData = async () => {
      try {
        // Fetch ML metrics from backend proxy or directly from FastAPI
        try {
          const metricsData = await analyticsService.getMlMetrics();
          setMetrics(metricsData);
          setError(null);
        } catch (backendErr) {
          try {
            const metricsRes = await axios.get('http://localhost:8000/metrics');
            setMetrics(metricsRes.data);
            setError(null);
          } catch (directErr) {
            setError('ML Service is not reachable. Start it with: py -m uvicorn app.main:app --port 8000');
          }
        }

        // Fetch DB stats from Express
        try {
          const user = JSON.parse(localStorage.getItem('user'));
          const config = user?.token ? { headers: { Authorization: `Bearer ${user.token}` } } : {};
          const statsRes = await axios.get('http://localhost:5000/api/analytics/stats', config);
          setDbStats(statsRes.data);
        } catch (e) {
          console.log('Could not fetch DB stats');
        }
      } finally {
        setLoading(false);
      }
    };
    fetchData();
  }, []);

  if (loading) return <div className="p-8">Loading ML status...</div>;

  return (
    <div className="container mx-auto p-8 max-w-4xl">
      <Link to="/admin" className="text-indigo-600 hover:underline mb-4 inline-block">&larr; Back to Admin</Link>
      <h1 className="text-3xl font-bold mb-8">🧠 ML System Status</h1>

      {error && (
        <div className="bg-red-50 text-red-700 p-4 rounded mb-6">
          ⚠️ {error}
        </div>
      )}

      {/* Database Stats */}
      <div className="bg-white shadow rounded-lg p-6 mb-8">
        <h2 className="text-xl font-semibold mb-4">📊 Database Statistics</h2>
        <div className="grid grid-cols-3 gap-4">
          <div className="bg-blue-50 p-4 rounded text-center">
            <p className="text-3xl font-bold text-blue-700">{metrics?.numBooks ?? dbStats?.totalBooks ?? '—'}</p>
            <p className="text-sm text-gray-600">Books</p>
          </div>
          <div className="bg-green-50 p-4 rounded text-center">
            <p className="text-3xl font-bold text-green-700">{metrics?.numUsers ?? dbStats?.totalUsers ?? '—'}</p>
            <p className="text-sm text-gray-600">Users</p>
          </div>
          <div className="bg-purple-50 p-4 rounded text-center">
            <p className="text-3xl font-bold text-purple-700">{dbStats?.totalInteractions ?? '—'}</p>
            <p className="text-sm text-gray-600">Interactions</p>
          </div>
        </div>
      </div>

      {/* Model Status */}
      <div className="bg-white shadow rounded-lg p-6 mb-8">
        <h2 className="text-xl font-semibold mb-4">🤖 Model Status</h2>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="flex items-center gap-3">
            <span className={`w-3 h-3 rounded-full ${metrics?.status === 'trained' || metrics?.contentModelTrained ? 'bg-green-500' : 'bg-red-500'}`}></span>
            <div>
              <p className="font-medium text-gray-800">LightFM Hybrid Recommender</p>
              <p className="text-xs text-gray-500">WARP Loss Matrix Factorization with Item Features</p>
            </div>
          </div>
          <div className="flex items-center gap-3">
            <span className={`w-3 h-3 rounded-full ${metrics?.status === 'trained' || metrics?.collaborativeModelTrained ? 'bg-green-500' : 'bg-red-500'}`}></span>
            <div>
              <p className="font-medium text-gray-800">Implicit Telemetry Engine</p>
              <p className="text-xs text-gray-500">Weighted Interactions (Viewed, Wishlist, Reading, Completed, Rate)</p>
            </div>
          </div>
        </div>
        {metrics?.lastTrained && (
          <p className="text-sm text-gray-500 mt-4">Last trained: {new Date(metrics.lastTrained).toLocaleString()}</p>
        )}
      </div>

      {/* Evaluation Metrics */}
      {metrics && metrics.status === 'trained' && (
        <div className="bg-white shadow rounded-lg p-6">
          <h2 className="text-xl font-semibold mb-4">📈 Evaluation Metrics (K={metrics.k})</h2>
          <div className="grid grid-cols-3 gap-4">
            <div className="bg-indigo-50 p-4 rounded text-center">
              <p className="text-3xl font-bold text-indigo-700">
                {metrics.precisionAtK !== null ? (metrics.precisionAtK * 100).toFixed(1) + '%' : '—'}
              </p>
              <p className="text-sm text-gray-600">Precision@{metrics.k}</p>
            </div>
            <div className="bg-indigo-50 p-4 rounded text-center">
              <p className="text-3xl font-bold text-indigo-700">
                {metrics.recallAtK !== null ? (metrics.recallAtK * 100).toFixed(1) + '%' : '—'}
              </p>
              <p className="text-sm text-gray-600">Recall@{metrics.k}</p>
            </div>
            <div className="bg-indigo-50 p-4 rounded text-center">
              <p className="text-3xl font-bold text-indigo-700">
                {metrics.f1AtK !== null ? (metrics.f1AtK * 100).toFixed(1) + '%' : '—'}
              </p>
              <p className="text-sm text-gray-600">F1@{metrics.k}</p>
            </div>
          </div>
          <p className="text-xs text-gray-400 mt-4">
            Metrics are calculated using an 80/20 train/test split on user interaction data.
          </p>
        </div>
      )}
    </div>
  );
};

export default MLStatus;
