import React, { useState, useEffect, useContext, useCallback } from 'react';
import { AuthContext } from '../context/AuthContext';
import recommendationService from '../api/recommendations';
import bookService from '../api/books';
import interactionService from '../api/interactions';
import BookReaderModal from '../components/BookReaderModal';
import { Link, useLocation } from 'react-router-dom';

const PLACEHOLDER_COVER = 'data:image/svg+xml;base64,' + btoa(`
<svg width="200" height="300" xmlns="http://www.w3.org/2000/svg">
  <rect width="200" height="300" fill="#e2e8f0"/>
  <text x="100" y="150" text-anchor="middle" fill="#94a3b8" font-size="16" font-family="sans-serif">No Cover</text>
</svg>`);

const ShelfBookCard = ({ item, status, onAction, onRemove }) => {
  const book = item.book;
  if (!book) return null;

  return (
    <div className="border border-gray-200 rounded-2xl p-4 shadow-sm bg-white hover:shadow-md transition flex flex-col group">
      <div className="relative mb-3">
        <img
          src={book.coverImage || PLACEHOLDER_COVER}
          alt={book.title}
          className="w-full h-44 object-cover rounded-xl"
          onError={(e) => { e.target.src = PLACEHOLDER_COVER; }}
        />
        {status === 'READING' && (
          <span className="absolute top-2 left-2 bg-indigo-600 text-white text-[10px] font-bold px-2 py-0.5 rounded-full shadow">
            Reading Now
          </span>
        )}
        {status === 'COMPLETED' && (
          <span className="absolute top-2 left-2 bg-green-600 text-white text-[10px] font-bold px-2 py-0.5 rounded-full shadow">
            ✓ Finished
          </span>
        )}
        {status === 'WISHLIST' && (
          <span className="absolute top-2 left-2 bg-purple-600 text-white text-[10px] font-bold px-2 py-0.5 rounded-full shadow">
            Wishlist
          </span>
        )}
      </div>

      <h3 className="font-bold text-sm text-gray-900 line-clamp-1 mb-1">{book.title}</h3>
      <p className="text-xs text-gray-500 line-clamp-1 mb-3">{book.authors?.join(', ')}</p>

      <div className="mt-auto space-y-2">
        {status === 'READING' && (
          <div className="flex gap-2">
            <button
              onClick={() => onAction(book, 'READ')}
              className="flex-1 bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold py-2 rounded-lg transition"
            >
              Continue &rarr;
            </button>
            <button
              onClick={() => onAction(book, 'COMPLETE')}
              title="Mark as Finished"
              className="px-2.5 bg-green-100 hover:bg-green-200 text-green-800 text-xs font-bold rounded-lg transition"
            >
              ✓
            </button>
          </div>
        )}

        {status === 'WISHLIST' && (
          <div className="flex gap-2">
            <button
              onClick={() => onAction(book, 'READ')}
              className="flex-1 bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold py-2 rounded-lg transition"
            >
              Start Reading
            </button>
            <button
              onClick={() => onRemove('WISHLIST', book._id)}
              className="px-2.5 border border-gray-200 text-gray-400 hover:text-red-600 text-xs rounded-lg transition"
              title="Remove from wishlist"
            >
              &times;
            </button>
          </div>
        )}

        {status === 'COMPLETED' && (
          <div className="flex gap-2">
            <Link
              to={`/books/${book._id}`}
              className="flex-1 text-center bg-gray-100 hover:bg-gray-200 text-gray-800 text-xs font-semibold py-2 rounded-lg transition"
            >
              Review / Quiz
            </Link>
          </div>
        )}

        <Link
          to={`/books/${book._id}`}
          className="block text-center text-[11px] text-gray-500 hover:text-indigo-600"
        >
          View Details
        </Link>
      </div>
    </div>
  );
};

const Dashboard = () => {
  const { user, logout } = useContext(AuthContext);
  const [recommendations, setRecommendations] = useState([]);
  const [popularBooks, setPopularBooks] = useState([]);
  const [shelves, setShelves] = useState({ wishlist: [], currentlyReading: [], completed: [] });
  const [loadingShelves, setLoadingShelves] = useState(true);
  const [loadingRecs, setLoadingRecs] = useState(true);
  const [loadingPopular, setLoadingPopular] = useState(true);
  const [activeReadingBook, setActiveReadingBook] = useState(null);

  const location = useLocation();

  const fetchShelves = async () => {
    try {
      setLoadingShelves(true);
      const data = await interactionService.getUserShelves();
      setShelves({
        wishlist: data.wishlist || [],
        currentlyReading: data.currentlyReading || [],
        completed: data.completed || []
      });
    } catch (error) {
      console.error('Error fetching shelves:', error);
    } finally {
      setLoadingShelves(false);
    }
  };

  // Re-fetch recommendations with no stale caching
  const fetchRecs = useCallback(async () => {
    if (!user || !user._id) {
      setLoadingRecs(false);
      return;
    }
    try {
      setLoadingRecs(true);
      const data = await recommendationService.getUserRecommendations(user._id);
      setRecommendations(data || []);
    } catch (error) {
      console.error('Error fetching personalized recommendations', error);
    } finally {
      setLoadingRecs(false);
    }
  }, [user]);

  // Reactive data fetching triggered on mount, user change, or route navigation back to dashboard
  useEffect(() => {
    fetchShelves();
    fetchRecs();

    // Fetch popular books
    const fetchPopular = async () => {
      try {
        const data = await bookService.getBooks({ limit: 4 });
        setPopularBooks(data.books || []);
      } catch (error) {
        console.error('Error fetching popular books', error);
      } finally {
        setLoadingPopular(false);
      }
    };
    fetchPopular();
  }, [user, location.key, fetchRecs]);

  const handleShelfAction = async (book, action) => {
    if (action === 'READ') {
      setActiveReadingBook(book);
      try {
        await interactionService.recordInteraction(book._id, 'READING');
        await fetchShelves();
        fetchRecs();
      } catch (e) {}
    } else if (action === 'COMPLETE') {
      try {
        await interactionService.recordInteraction(book._id, 'COMPLETED');
        alert(`🎉 Marked "${book.title}" as completed!`);
        await fetchShelves();
        fetchRecs();
      } catch (e) {
        alert('Failed to mark as completed');
      }
    }
  };

  const handleRemoveFromShelf = async (type, bookId) => {
    try {
      await interactionService.removeFromShelf(type, bookId);
      await fetchShelves();
      fetchRecs();
    } catch (e) {
      alert('Failed to remove from shelf');
    }
  };

  return (
    <div className="p-4 sm:p-8 max-w-7xl mx-auto">
      {/* Top Banner & Smooth Shelf Navigation */}
      <div className="flex flex-col lg:flex-row justify-between items-start lg:items-center gap-6 mb-8 bg-gradient-to-r from-indigo-700 via-indigo-800 to-purple-800 text-white p-6 sm:p-8 rounded-3xl shadow-lg">
        <div>
          <span className="text-xs uppercase tracking-wider font-semibold text-indigo-200 block mb-1">
            Digital Reading Platform
          </span>
          <h1 className="text-2xl sm:text-3xl font-extrabold">Welcome back, {user?.name}!</h1>
          <p className="text-xs sm:text-sm text-indigo-100 mt-1 max-w-xl">
            Pick up your digital books, organize reading shelves, and explore real-time LightFM recommendations.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 sm:gap-3">
          <Link to="/books" className="bg-white text-indigo-700 hover:bg-indigo-50 font-semibold px-4 py-2 rounded-xl text-xs sm:text-sm shadow transition">
            🔍 Browse & AI Search
          </Link>
          <a href="#reading" className="bg-white/10 hover:bg-white/20 border border-white/20 text-white font-medium px-3 py-2 rounded-xl text-xs sm:text-sm transition">
            📖 Reading ({shelves.currentlyReading.length})
          </a>
          <a href="#wishlist" className="bg-white/10 hover:bg-white/20 border border-white/20 text-white font-medium px-3 py-2 rounded-xl text-xs sm:text-sm transition">
            ❤️ Wishlist ({shelves.wishlist.length})
          </a>
          <a href="#finished" className="bg-white/10 hover:bg-white/20 border border-white/20 text-white font-medium px-3 py-2 rounded-xl text-xs sm:text-sm transition">
            🏆 Finished ({shelves.completed.length})
          </a>
          <button onClick={logout} className="border border-white/30 text-white hover:bg-white/10 font-medium px-3.5 py-2 rounded-xl text-xs sm:text-sm transition">
            Logout
          </button>
        </div>
      </div>

      {/* ────────────────── SECTION 1: CURRENTLY READING ────────────────── */}
      <section id="reading" className="mb-12">
        <div className="flex items-center justify-between mb-4 pb-2 border-b border-gray-200">
          <div className="flex items-center gap-2">
            <span className="text-2xl">📖</span>
            <h2 className="text-xl font-bold text-gray-900">Currently Reading</h2>
            <span className="bg-indigo-100 text-indigo-800 text-xs font-bold px-2 py-0.5 rounded-full">
              {shelves.currentlyReading.length}
            </span>
          </div>
          {shelves.currentlyReading.length > 0 && (
            <span className="text-xs text-gray-500">Pick up right where you left off</span>
          )}
        </div>

        {loadingShelves ? (
          <p className="text-sm text-gray-500">Loading your reading shelf...</p>
        ) : shelves.currentlyReading.length === 0 ? (
          <div className="bg-gray-50 border border-dashed border-gray-300 rounded-2xl p-6 text-center">
            <p className="text-sm text-gray-600 mb-2">You don't have any books currently in progress.</p>
            <Link to="/books" className="text-xs text-indigo-600 font-semibold hover:underline">
              Find a classic to read now &rarr;
            </Link>
          </div>
        ) : (
          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-4">
            {shelves.currentlyReading.map(item => (
              <ShelfBookCard
                key={item._id}
                item={item}
                status="READING"
                onAction={handleShelfAction}
                onRemove={handleRemoveFromShelf}
              />
            ))}
          </div>
        )}
      </section>

      {/* ────────────────── SECTION 2: MY WISHLIST ────────────────── */}
      <section id="wishlist" className="mb-12">
        <div className="flex items-center justify-between mb-4 pb-2 border-b border-gray-200">
          <div className="flex items-center gap-2">
            <span className="text-2xl">❤️</span>
            <h2 className="text-xl font-bold text-gray-900">My Wishlist</h2>
            <span className="bg-purple-100 text-purple-800 text-xs font-bold px-2 py-0.5 rounded-full">
              {shelves.wishlist.length}
            </span>
          </div>
          <span className="text-xs text-gray-500">Books saved for later reading</span>
        </div>

        {loadingShelves ? (
          <p className="text-sm text-gray-500">Loading wishlist...</p>
        ) : shelves.wishlist.length === 0 ? (
          <div className="bg-gray-50 border border-dashed border-gray-300 rounded-2xl p-6 text-center">
            <p className="text-sm text-gray-600 mb-2">Your wishlist is currently empty.</p>
            <Link to="/books" className="text-xs text-indigo-600 font-semibold hover:underline">
              Browse books and add to wishlist &rarr;
            </Link>
          </div>
        ) : (
          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-4">
            {shelves.wishlist.map(item => (
              <ShelfBookCard
                key={item._id}
                item={item}
                status="WISHLIST"
                onAction={handleShelfAction}
                onRemove={handleRemoveFromShelf}
              />
            ))}
          </div>
        )}
      </section>

      {/* ────────────────── SECTION 3: FINISHED BOOKS ────────────────── */}
      <section id="finished" className="mb-12">
        <div className="flex items-center justify-between mb-4 pb-2 border-b border-gray-200">
          <div className="flex items-center gap-2">
            <span className="text-2xl">🏆</span>
            <h2 className="text-xl font-bold text-gray-900">Finished Books</h2>
            <span className="bg-green-100 text-green-800 text-xs font-bold px-2 py-0.5 rounded-full">
              {shelves.completed.length}
            </span>
          </div>
          <span className="text-xs text-gray-500">Your completed reading achievements</span>
        </div>

        {loadingShelves ? (
          <p className="text-sm text-gray-500">Loading finished books...</p>
        ) : shelves.completed.length === 0 ? (
          <div className="bg-gray-50 border border-dashed border-gray-300 rounded-2xl p-6 text-center">
            <p className="text-sm text-gray-600 mb-2">No completed books yet. Finish your first classic!</p>
            <Link to="/books" className="text-xs text-indigo-600 font-semibold hover:underline">
              Explore library &rarr;
            </Link>
          </div>
        ) : (
          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-4">
            {shelves.completed.map(item => (
              <ShelfBookCard
                key={item._id}
                item={item}
                status="COMPLETED"
                onAction={handleShelfAction}
                onRemove={handleRemoveFromShelf}
              />
            ))}
          </div>
        )}
      </section>

      {/* ────────────────── RECOMMENDED FOR YOU (HYBRID ML) ────────────────── */}
      <section id="recommendations" className="mb-12">
        <div className="flex items-center justify-between mb-4 pb-2 border-b border-gray-200">
          <div className="flex items-center gap-2">
            <span className="text-2xl">🎯</span>
            <h2 className="text-xl font-bold text-gray-900">Recommended For You (LightFM Hybrid)</h2>
          </div>
          <button
            onClick={() => fetchRecs()}
            disabled={loadingRecs}
            className="text-xs bg-indigo-50 hover:bg-indigo-100 text-indigo-700 font-semibold px-3 py-1.5 rounded-lg transition flex items-center gap-1.5 disabled:opacity-50"
            title="Refresh recommendations based on your latest reading telemetry"
          >
            <span>↻</span>
            <span>{loadingRecs ? 'Updating...' : 'Refresh Recommendations'}</span>
          </button>
        </div>
        {loadingRecs ? (
          <p className="text-sm text-gray-500">Loading your personalized recommendations...</p>
        ) : recommendations.length === 0 ? (
          <p className="text-sm text-gray-500">
            Interact with more books to unlock tailored ML hybrid recommendations!
          </p>
        ) : (
          <div className="grid grid-cols-2 sm:grid-cols-2 md:grid-cols-4 gap-6">
            {recommendations.slice(0, 4).map(book => (
              <div key={book._id} className="border border-gray-200 rounded-2xl p-4 shadow-sm bg-white hover:shadow-md transition flex flex-col">
                <img
                  src={book.coverImage || PLACEHOLDER_COVER}
                  alt={book.title}
                  className="w-full h-44 object-cover mb-3 rounded-xl"
                  onError={(e) => { e.target.src = PLACEHOLDER_COVER; }}
                />
                <h3 className="font-bold text-sm text-gray-900 line-clamp-1 mb-1">{book.title}</h3>
                <p className="text-xs text-gray-500 line-clamp-1 mb-2">{book.authors?.join(', ')}</p>
                {book.reason && (
                  <p className="text-[11px] text-indigo-700 bg-indigo-50 px-2 py-1 rounded-md mb-3 line-clamp-2">
                    💡 {book.reason}
                  </p>
                )}
                <div className="mt-auto">
                  <Link to={`/books/${book._id}`} className="block w-full text-center bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold py-2 rounded-lg transition">
                    View Details
                  </Link>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Reader Modal */}
      {activeReadingBook && (
        <BookReaderModal
          book={activeReadingBook}
          isOpen={Boolean(activeReadingBook)}
          onClose={() => setActiveReadingBook(null)}
          onFinishReading={() => handleShelfAction(activeReadingBook, 'COMPLETE')}
        />
      )}
    </div>
  );
};

export default Dashboard;
