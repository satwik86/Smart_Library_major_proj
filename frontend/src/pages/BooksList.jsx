import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import bookService from '../api/books';
import aiService from '../api/ai';

const PLACEHOLDER_COVER = 'data:image/svg+xml;base64,' + btoa(`
<svg width="200" height="300" xmlns="http://www.w3.org/2000/svg">
  <rect width="200" height="300" fill="#e2e8f0"/>
  <text x="100" y="150" text-anchor="middle" fill="#94a3b8" font-size="16" font-family="sans-serif">No Cover</text>
</svg>`);

const BooksList = () => {
  const [books, setBooks] = useState([]);
  const [search, setSearch] = useState('');
  const [category, setCategory] = useState('');
  const [loading, setLoading] = useState(true);
  const [searchMode, setSearchMode] = useState(false); // true = search results, false = catalog browse
  const [isSemanticMode, setIsSemanticMode] = useState(false); // AI semantic search toggle
  const [aiAnalysis, setAiAnalysis] = useState(null);

  const fetchBooks = async () => {
    try {
      setLoading(true);
      setSearchMode(false);
      setAiAnalysis(null);
      const data = await bookService.getBooks({ category, limit: 24 });
      setBooks(data.books || []);
    } catch (error) {
      console.error('Error fetching books:', error);
    } finally {
      setLoading(false);
    }
  };

  const handleSearch = async (e) => {
    e.preventDefault();
    if (!search.trim()) {
      fetchBooks();
      return;
    }

    try {
      setLoading(true);
      setSearchMode(true);

      if (isSemanticMode) {
        // AI Semantic Search
        const data = await aiService.semanticSearch(search);
        setBooks(data.books || []);
        setAiAnalysis(data.aiAnalysis || null);
      } else {
        // Traditional Keyword Search
        setAiAnalysis(null);
        const data = await bookService.searchBooks(search);
        setBooks(data.results || []);
      }
    } catch (error) {
      console.error('Error searching books:', error);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchBooks();
  }, []);

  return (
    <div className="container mx-auto p-4 max-w-7xl">
      <Link to="/dashboard" className="text-indigo-600 hover:underline mb-4 inline-block font-medium">&larr; Back to Reading Dashboard</Link>
      <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4 mb-6">
        <div>
          <h1 className="text-3xl font-extrabold text-gray-900">Digital Literature Catalog</h1>
          <p className="text-sm text-gray-600">Browse classic public domain literature, full-text editions, and AI semantic recommendations</p>
        </div>

        {/* Semantic Search Mode Switch */}
        <div className="flex items-center gap-2 bg-gray-100 p-1.5 rounded-xl border border-gray-200">
          <button
            type="button"
            onClick={() => { setIsSemanticMode(false); }}
            className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition ${!isSemanticMode ? 'bg-white shadow text-gray-900' : 'text-gray-600 hover:text-gray-900'}`}
          >
            🔍 Standard Search
          </button>
          <button
            type="button"
            onClick={() => { setIsSemanticMode(true); }}
            className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition flex items-center gap-1.5 ${isSemanticMode ? 'bg-indigo-600 shadow text-white' : 'text-indigo-700 hover:text-indigo-900'}`}
          >
            <span>✨</span> Gemini AI Semantic
          </button>
        </div>
      </div>
      
      {/* Search Bar */}
      <div className={`mb-8 p-4 rounded-2xl transition border ${isSemanticMode ? 'bg-gradient-to-r from-indigo-50/70 via-purple-50/60 to-white border-indigo-200' : 'bg-white border-gray-200 shadow-sm'}`}>
        <form onSubmit={handleSearch} className="flex flex-col sm:flex-row gap-3">
          <div className="relative flex-grow">
            <input 
              type="text" 
              placeholder={isSemanticMode ? "Describe what you want to read (e.g. 'stories about gothic monsters and mad science', 'subtle English high-society satire')..." : "Search by title, author, category, ISBN..."}
              className="w-full border border-gray-300 focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500 p-3 rounded-xl text-sm"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
            {isSemanticMode && (
              <span className="absolute right-3 top-3 text-xs bg-indigo-100 text-indigo-800 font-bold px-2 py-0.5 rounded-full">
                Gemini
              </span>
            )}
          </div>

          {!isSemanticMode && (
            <input 
              type="text" 
              placeholder="Filter by category" 
              className="border border-gray-300 p-3 rounded-xl text-sm w-full sm:w-48"
              value={category}
              onChange={(e) => setCategory(e.target.value)}
            />
          )}

          <button 
            type="submit" 
            className={`px-6 py-3 rounded-xl text-sm font-semibold shadow transition text-white ${isSemanticMode ? 'bg-gradient-to-r from-indigo-600 to-purple-600 hover:from-indigo-700 hover:to-purple-700' : 'bg-indigo-600 hover:bg-indigo-700'}`}
          >
            {isSemanticMode ? '✨ AI Search' : 'Search'}
          </button>

          {searchMode && (
            <button 
              type="button" 
              onClick={fetchBooks} 
              className="border border-gray-300 text-gray-700 px-4 py-3 rounded-xl text-sm hover:bg-gray-50"
            >
              Clear
            </button>
          )}
        </form>

        {/* AI Interpretation Banner */}
        {isSemanticMode && aiAnalysis && (
          <div className="mt-4 pt-4 border-t border-indigo-100 flex flex-col gap-2">
            <div className="flex items-start gap-2">
              <span className="text-base">💡</span>
              <p className="text-xs text-indigo-900 font-medium leading-relaxed">
                <span className="font-bold">AI Intent:</span> {aiAnalysis.interpretation}
              </p>
            </div>
            {aiAnalysis.themes && aiAnalysis.themes.length > 0 && (
              <div className="flex items-center gap-1.5 flex-wrap ml-6">
                <span className="text-[11px] font-bold text-indigo-700">Identified Themes:</span>
                {aiAnalysis.themes.map((th, i) => (
                  <span key={i} className="text-[11px] bg-white border border-indigo-200 text-indigo-800 px-2 py-0.5 rounded-md font-medium">
                    {th}
                  </span>
                ))}
              </div>
            )}
          </div>
        )}
      </div>

      {searchMode && !aiAnalysis && (
        <p className="text-xs font-medium text-gray-500 mb-4">
          Showing {books.length} result{books.length !== 1 ? 's' : ''} for "{search}"
        </p>
      )}

      {/* Book Grid */}
      {loading ? (
        <div className="flex flex-col items-center justify-center py-20 space-y-3">
          <div className="w-10 h-10 border-4 border-indigo-600 border-t-transparent rounded-full animate-spin"></div>
          <p className="text-sm text-gray-600 font-medium">
            {isSemanticMode ? 'Gemini AI is parsing literary themes and ranking matches...' : 'Loading books...'}
          </p>
        </div>
      ) : books.length === 0 ? (
        <div className="text-center py-16 bg-white rounded-2xl border border-dashed border-gray-300 p-8">
          <span className="text-4xl block mb-2">📚</span>
          <p className="text-gray-700 font-semibold mb-1">No matching books found</p>
          <p className="text-sm text-gray-500 mb-4">
            {searchMode ? 'Try asking in a different way or clear your search filters.' : 'Catalog is currently empty.'}
          </p>
          <button onClick={fetchBooks} className="bg-indigo-600 text-white text-xs px-4 py-2 rounded-lg font-medium">
            Reset Catalog
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-6">
          {books.map((book) => {
            const hasFullText = Boolean(book.readLink || book.contentUrl);
            return (
              <div key={book._id} className="border border-gray-200 rounded-2xl p-4 shadow-sm bg-white hover:shadow-md transition flex flex-col">
                <div className="relative mb-4">
                  <img 
                    src={book.coverImage || PLACEHOLDER_COVER} 
                    alt={book.title} 
                    className="h-52 w-full object-cover rounded-xl"
                    onError={(e) => { e.target.src = PLACEHOLDER_COVER; }}
                  />
                  {hasFullText && (
                    <span className="absolute top-2 right-2 bg-emerald-600/90 backdrop-blur-sm text-white text-[10px] font-bold px-2 py-0.5 rounded-full shadow">
                      📖 Read Online
                    </span>
                  )}
                </div>

                <h2 className="text-base font-bold text-gray-900 line-clamp-1 mb-1">{book.title}</h2>
                <p className="text-xs text-gray-600 mb-2 line-clamp-1">{book.authors?.join(', ')}</p>

                {book.categories && book.categories.length > 0 && (
                  <p className="text-[11px] text-gray-500 mb-3 line-clamp-1">
                    🏷️ {book.categories.slice(0, 2).join(', ')}
                  </p>
                )}

                <div className="mt-auto pt-3 border-t border-gray-100 flex items-center justify-between gap-2">
                  <span className="inline-block px-2.5 py-0.5 text-[11px] font-semibold rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200">
                    📖 Digital Edition
                  </span>
                  <Link to={`/books/${book._id}`} className="bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold px-4 py-1.5 rounded-lg transition shadow-sm">
                    View
                  </Link>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};

export default BooksList;
