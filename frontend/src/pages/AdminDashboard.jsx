import React, { useState, useEffect, useContext } from 'react';
import { Link, Navigate } from 'react-router-dom';
import analyticsService from '../api/analytics';
import userService from '../api/users';
import { AuthContext } from '../context/AuthContext';

const AdminDashboard = () => {
  const { user, logout } = useContext(AuthContext);
  const [stats, setStats] = useState(null);
  const [mlMetrics, setMlMetrics] = useState(null);
  const [usersList, setUsersList] = useState([]);
  const [loading, setLoading] = useState(true);
  const [trainingLoading, setTrainingLoading] = useState(false);
  const [trainMessage, setTrainMessage] = useState(null);
  const [error, setError] = useState(null);

  const fetchDashboardData = async () => {
    try {
      setLoading(true);
      const [analyticsData, metricsData, usersData] = await Promise.all([
        analyticsService.getDashboardAnalytics(),
        analyticsService.getMlMetrics().catch(() => null),
        userService.getAllUsers().catch(() => [])
      ]);

      setStats(analyticsData);
      setMlMetrics(metricsData);
      setUsersList(usersData || []);
    } catch (err) {
      setError(err.message || 'Failed to load admin data');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (user && user.role === 'ADMIN') {
      fetchDashboardData();
    }
  }, [user]);

  const handleRetrainModel = async () => {
    try {
      setTrainingLoading(true);
      setTrainMessage(null);
      const res = await analyticsService.trainLightFm();
      setTrainMessage({ type: 'success', text: 'LightFM Hybrid model retrained successfully with latest telemetry data!' });
      // Refresh metrics and dashboard stats
      const [newMetrics, newStats] = await Promise.all([
        analyticsService.getMlMetrics().catch(() => null),
        analyticsService.getDashboardAnalytics().catch(() => null)
      ]);
      if (newMetrics) setMlMetrics(newMetrics);
      if (newStats) setStats(newStats);
    } catch (err) {
      setTrainMessage({ type: 'error', text: err.response?.data?.message || err.message || 'Failed to retrain ML model' });
    } finally {
      setTrainingLoading(false);
    }
  };

  const handleToggleStatus = async (targetUser) => {
    try {
      await userService.toggleUserStatus(targetUser._id);
      setUsersList(usersList.map(u => 
        u._id === targetUser._id ? { ...u, isActive: !u.isActive } : u
      ));
    } catch (err) {
      alert(err.response?.data?.message || 'Failed to update user status');
    }
  };

  const handleDeleteUser = async (targetUserId) => {
    if (!window.confirm('Are you sure you want to delete this user account? This cannot be undone.')) {
      return;
    }
    try {
      await userService.deleteUser(targetUserId);
      setUsersList(usersList.filter(u => u._id !== targetUserId));
    } catch (err) {
      alert(err.response?.data?.message || 'Failed to delete user');
    }
  };

  if (!user || user.role !== 'ADMIN') {
    return <Navigate to="/login" replace />;
  }

  if (loading) {
    return (
      <div className="flex flex-col items-center justify-center min-h-screen space-y-4">
        <div className="w-10 h-10 border-4 border-indigo-600 border-t-transparent rounded-full animate-spin"></div>
        <p className="text-gray-600 font-medium">Loading Admin Dashboard...</p>
      </div>
    );
  }

  return (
    <div className="p-4 sm:p-8 max-w-7xl mx-auto space-y-8">
      {/* Admin Header */}
      <div className="bg-slate-900 text-white p-6 sm:p-8 rounded-3xl shadow-xl flex flex-col md:flex-row justify-between items-start md:items-center gap-6">
        <div>
          <div className="flex items-center gap-2 mb-2">
            <span className="bg-amber-500/20 text-amber-300 text-xs font-bold px-2.5 py-0.5 rounded-full border border-amber-500/30 uppercase tracking-wide">
              Administrator Console
            </span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-white">Digital Library Platform Management</h1>
          <p className="text-slate-400 text-sm mt-1 max-w-xl">
            Monitor system-wide catalog health, reader accounts, telemetry events, and LightFM hybrid recommendation models.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <Link
            to="/admin/books"
            className="bg-indigo-600 hover:bg-indigo-500 text-white font-medium px-4 py-2.5 rounded-xl text-xs sm:text-sm transition shadow-sm"
          >
            📚 Catalog Editor
          </Link>
          <Link
            to="/admin/ml-status"
            className="bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700 font-medium px-4 py-2.5 rounded-xl text-xs sm:text-sm transition"
          >
            🧠 ML Diagnostics
          </Link>
          <button
            onClick={logout}
            className="bg-red-500/10 hover:bg-red-500/20 text-red-300 border border-red-500/30 font-medium px-4 py-2.5 rounded-xl text-xs sm:text-sm transition"
          >
            Logout
          </button>
        </div>
      </div>

      {error && (
        <div className="bg-red-50 border border-red-200 text-red-700 p-4 rounded-2xl text-sm">
          ⚠️ {error}
        </div>
      )}

      {/* 1. System-Wide Statistics */}
      <section>
        <h2 className="text-lg font-bold text-gray-900 mb-4 flex items-center gap-2">
          <span>📊</span> System-Wide Statistics
        </h2>
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4 sm:gap-6">
          <div className="bg-white p-6 rounded-2xl shadow-sm border border-gray-100 flex flex-col justify-between">
            <p className="text-xs font-semibold text-gray-500 uppercase tracking-wider mb-2">Total Books in Catalog</p>
            <p className="text-3xl sm:text-4xl font-extrabold text-indigo-600">{stats?.totalBooks ?? 0}</p>
            <p className="text-xs text-gray-400 mt-2">Public domain & digital literature</p>
          </div>

          <div className="bg-white p-6 rounded-2xl shadow-sm border border-gray-100 flex flex-col justify-between">
            <p className="text-xs font-semibold text-gray-500 uppercase tracking-wider mb-2">Registered Readers</p>
            <p className="text-3xl sm:text-4xl font-extrabold text-emerald-600">{stats?.totalUsers ?? 0}</p>
            <p className="text-xs text-gray-400 mt-2">Active readers on the platform</p>
          </div>

          <div className="bg-white p-6 rounded-2xl shadow-sm border border-gray-100 flex flex-col justify-between">
            <p className="text-xs font-semibold text-gray-500 uppercase tracking-wider mb-2">Reading Interactions</p>
            <p className="text-3xl sm:text-4xl font-extrabold text-purple-600">{stats?.totalInteractions ?? 0}</p>
            <p className="text-xs text-gray-400 mt-2">Telemetry (Views, Shelves, Ratings)</p>
          </div>

          <div className="bg-white p-6 rounded-2xl shadow-sm border border-gray-100 flex flex-col justify-between">
            <p className="text-xs font-semibold text-gray-500 uppercase tracking-wider mb-2">Completed Reads</p>
            <p className="text-3xl sm:text-4xl font-extrabold text-amber-600">{stats?.completedReads ?? 0}</p>
            <p className="text-xs text-gray-400 mt-2">Full-text reading completions</p>
          </div>
        </div>
      </section>

      {/* 2. LightFM Recommendation Engine Management */}
      <section className="bg-gradient-to-r from-purple-900 to-indigo-900 text-white rounded-3xl p-6 sm:p-8 shadow-lg">
        <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-6 mb-6 pb-6 border-b border-white/10">
          <div>
            <div className="flex items-center gap-2 mb-1">
              <span className="text-2xl">⚡</span>
              <h2 className="text-xl font-bold">LightFM Hybrid Recommendation Engine</h2>
            </div>
            <p className="text-indigo-200 text-xs sm:text-sm max-w-xl">
              WARP Matrix Factorization model combining implicit user telemetry (reading, shelves, ratings) with book feature tags.
            </p>
          </div>

          <button
            onClick={handleRetrainModel}
            disabled={trainingLoading}
            className="bg-amber-400 hover:bg-amber-300 text-gray-900 font-bold px-6 py-3 rounded-2xl shadow transition disabled:opacity-50 text-sm flex items-center gap-2"
          >
            {trainingLoading ? (
              <>
                <div className="w-4 h-4 border-2 border-gray-900 border-t-transparent rounded-full animate-spin"></div>
                <span>Retraining Model...</span>
              </>
            ) : (
              <>
                <span>🚀</span>
                <span>Retrain LightFM Model</span>
              </>
            )}
          </button>
        </div>

        {trainMessage && (
          <div className={`p-4 rounded-xl text-sm mb-6 ${trainMessage.type === 'success' ? 'bg-emerald-500/20 text-emerald-200 border border-emerald-500/30' : 'bg-red-500/20 text-red-200 border border-red-500/30'}`}>
            {trainMessage.text}
          </div>
        )}

        <div className="grid grid-cols-2 md:grid-cols-4 gap-4 text-xs">
          <div className="bg-white/10 backdrop-blur-sm p-4 rounded-xl">
            <span className="text-indigo-200 block mb-1">Engine Status</span>
            <span className="text-base font-bold text-emerald-400">
              {mlMetrics?.status === 'trained' ? '🟢 Online & Trained' : '🟡 Model Ready'}
            </span>
          </div>
          <div className="bg-white/10 backdrop-blur-sm p-4 rounded-xl">
            <span className="text-indigo-200 block mb-1">Loss Function</span>
            <span className="text-base font-bold text-white">WARP (Ranking)</span>
          </div>
          <div className="bg-white/10 backdrop-blur-sm p-4 rounded-xl">
            <span className="text-indigo-200 block mb-1">Trained Items</span>
            <span className="text-base font-bold text-white">{mlMetrics?.numBooks ?? stats?.totalBooks ?? '—'} Books</span>
          </div>
          <div className="bg-white/10 backdrop-blur-sm p-4 rounded-xl">
            <span className="text-indigo-200 block mb-1">Trained Readers</span>
            <span className="text-base font-bold text-white">{mlMetrics?.numUsers ?? stats?.totalUsers ?? '—'} Users</span>
          </div>
        </div>
      </section>

      {/* 3. Basic User Management */}
      <section className="bg-white rounded-3xl p-6 sm:p-8 shadow-sm border border-gray-100">
        <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 mb-6 pb-4 border-b border-gray-100">
          <div>
            <h2 className="text-xl font-bold text-gray-900 flex items-center gap-2">
              <span>👥</span> User Management ({usersList.length} accounts)
            </h2>
            <p className="text-xs text-gray-500 mt-1">
              View registered readers, deactivate/ban accounts, or remove users from the platform.
            </p>
          </div>
          <button
            onClick={fetchDashboardData}
            className="text-xs bg-gray-100 hover:bg-gray-200 text-gray-700 px-3 py-1.5 rounded-lg font-medium transition"
          >
            ↻ Refresh List
          </button>
        </div>

        {usersList.length === 0 ? (
          <p className="text-sm text-gray-500 py-6 text-center">No registered users found.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs sm:text-sm">
              <thead>
                <tr className="border-b border-gray-200 text-gray-500 font-semibold text-xs uppercase tracking-wider">
                  <th className="py-3 px-4">Reader Name</th>
                  <th className="py-3 px-4">Email</th>
                  <th className="py-3 px-4">Role</th>
                  <th className="py-3 px-4">Status</th>
                  <th className="py-3 px-4">Joined</th>
                  <th className="py-3 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {usersList.map((u) => {
                  const isCurrentAdmin = u._id === user._id;
                  return (
                    <tr key={u._id} className="hover:bg-gray-50/80 transition">
                      <td className="py-3.5 px-4 font-semibold text-gray-900">
                        {u.name}
                        {isCurrentAdmin && (
                          <span className="ml-2 text-[10px] bg-indigo-100 text-indigo-700 px-2 py-0.5 rounded-full font-bold">
                            You
                          </span>
                        )}
                      </td>
                      <td className="py-3.5 px-4 text-gray-600">{u.email}</td>
                      <td className="py-3.5 px-4">
                        <span className={`inline-block px-2.5 py-0.5 text-xs font-bold rounded-full ${u.role === 'ADMIN' ? 'bg-amber-100 text-amber-800' : 'bg-blue-100 text-blue-800'}`}>
                          {u.role}
                        </span>
                      </td>
                      <td className="py-3.5 px-4">
                        <span className={`inline-block px-2.5 py-0.5 text-xs font-bold rounded-full ${u.isActive !== false ? 'bg-emerald-100 text-emerald-800' : 'bg-red-100 text-red-800'}`}>
                          {u.isActive !== false ? 'Active' : 'Banned'}
                        </span>
                      </td>
                      <td className="py-3.5 px-4 text-gray-500 text-xs">
                        {u.createdAt ? new Date(u.createdAt).toLocaleDateString() : 'N/A'}
                      </td>
                      <td className="py-3.5 px-4 text-right space-x-2">
                        {!isCurrentAdmin ? (
                          <>
                            <button
                              onClick={() => handleToggleStatus(u)}
                              className={`text-xs px-3 py-1 rounded-lg font-medium transition ${u.isActive !== false ? 'bg-amber-50 text-amber-700 hover:bg-amber-100' : 'bg-emerald-50 text-emerald-700 hover:bg-emerald-100'}`}
                            >
                              {u.isActive !== false ? 'Ban User' : 'Unban User'}
                            </button>
                            <button
                              onClick={() => handleDeleteUser(u._id)}
                              className="text-xs px-3 py-1 rounded-lg font-medium bg-red-50 text-red-700 hover:bg-red-100 transition"
                            >
                              Delete
                            </button>
                          </>
                        ) : (
                          <span className="text-xs text-gray-400 italic">Protected</span>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
};

export default AdminDashboard;
