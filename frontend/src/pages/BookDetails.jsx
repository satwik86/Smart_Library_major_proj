import React, { useState, useEffect } from 'react';
import { useParams, Link, useNavigate } from 'react-router-dom';
import bookService from '../api/books';
import interactionService from '../api/interactions';
import recommendationService from '../api/recommendations';
import AiSummaryCard from '../components/AiSummaryCard';
import AiQuizModal from '../components/AiQuizModal';
import BookReaderModal from '../components/BookReaderModal';

const PLACEHOLDER_COVER = 'data:image/svg+xml;base64,' + btoa(`
<svg width="200" height="300" xmlns="http://www.w3.org/2000/svg">
  <rect width="200" height="300" fill="#e2e8f0"/>
  <text x="100" y="150" text-anchor="middle" fill="#94a3b8" font-size="16" font-family="sans-serif">No Cover</text>
</svg>`);

// Helper to determine if book qualifies for academic/study comprehension quizzes
const isAcademicOrStudyBook = (categories) => {
  if (!categories || !Array.isArray(categories)) return false;
  const targetKeywords = ['education', 'study', 'textbook', 'academic'];
  return categories.some(cat => 
    typeof cat === 'string' && targetKeywords.some(keyword => cat.toLowerCase().includes(keyword))
  );
};

const BookDetails = () => {
  const { id } = useParams();
  const [book, setBook] = useState(null);
  const [similarBooks, setSimilarBooks] = useState([]);
  const [loading, setLoading] = useState(true);
  const [actionLoading, setActionLoading] = useState(false);
  const [rating, setRating] = useState(0);

  // Modals state
  const [isQuizOpen, setIsQuizOpen] = useState(false);
  const [isReaderOpen, setIsReaderOpen] = useState(false);

  const navigate = useNavigate();

  useEffect(() => {
    const fetchBook = async () => {
      try {
        const data = await bookService.getBookById(id);
        setBook(data);
        // Record VIEWED interaction telemetry
        try {
          await interactionService.recordInteraction(id, 'VIEWED');
        } catch (e) {
          try {
            await interactionService.recordInteraction(id, 'VIEW');
          } catch (e2) {}
        }
        // Fetch similar books (content-based recommendations)
        try {
          const similarData = await recommendationService.getSimilarBooks(id);
          setSimilarBooks(similarData);
        } catch (e) {
          console.log('Failed to fetch similar books', e);
        }
      } catch (error) {
        console.error('Error fetching book details:', error);
      } finally {
        setLoading(false);
      }
    };
    fetchBook();
  }, [id]);

  const handleWishlist = async () => {
    try {
      await interactionService.recordInteraction(id, 'WISHLIST');
      alert('Added to wishlist!');
    } catch (error) {
      alert(error.response?.data?.message || 'Failed to add to wishlist');
    }
  };

  const handleStartReading = async () => {
    setIsReaderOpen(true);
    try {
      await interactionService.recordInteraction(id, 'READING');
    } catch (e) {
      console.log('Reading telemetry recorded silently', e);
    }
  };

  const handleFinishReading = async () => {
    try {
      await interactionService.recordInteraction(id, 'COMPLETED');
      alert('🎉 Congratulations on finishing this book! Marked as COMPLETED.');
    } catch (e) {
      console.log('Completed telemetry error', e);
    }
  };

  const handleRate = async (value) => {
    try {
      setRating(value);
      await interactionService.recordInteraction(id, 'RATE', value);
      alert(`Rated ${value} stars!`);
    } catch (error) {
      alert(error.response?.data?.message || 'Failed to rate');
    }
  };

  if (loading) return <div className="p-8">Loading book details...</div>;
  if (!book) return <div className="p-8 text-red-500">Book not found.</div>;

  const hasReadingContent = Boolean(book.readLink || book.contentUrl);

  return (
    <div className="container mx-auto p-4 max-w-4xl">
      <Link to="/books" className="text-indigo-600 hover:underline mb-4 inline-block font-medium">&larr; Back to Catalog</Link>
      
      <div className="bg-white shadow rounded-xl p-6 md:p-8 flex flex-col md:flex-row gap-8 border border-gray-100">
        <div className="md:w-1/3 flex-shrink-0">
          <img
            src={book.coverImage || PLACEHOLDER_COVER}
            alt={book.title}
            className="w-full rounded-lg shadow-md object-cover max-h-96"
            onError={(e) => { e.target.src = PLACEHOLDER_COVER; }}
          />
          {hasReadingContent && (
            <div className="mt-4 p-3 bg-emerald-50 border border-emerald-200 rounded-lg text-center">
              <span className="text-emerald-800 text-xs font-semibold block">📖 Public Domain Classic</span>
              <span className="text-emerald-600 text-xs">Full text & AI study tools available</span>
            </div>
          )}
        </div>
        
        <div className="md:w-2/3 flex flex-col">
          <h1 className="text-3xl font-extrabold text-gray-900 mb-2 leading-tight">{book.title}</h1>
          <p className="text-lg text-gray-600 mb-4 font-medium">{book.authors?.join(', ')}</p>
          
          <div className="mb-4 flex flex-wrap gap-2">
            <span className="inline-block px-3 py-1 rounded-full text-xs font-semibold bg-emerald-100 text-emerald-800">
              📖 Digital Edition
            </span>
            {hasReadingContent && (
              <span className="inline-block px-3 py-1 rounded-full text-xs font-semibold bg-indigo-100 text-indigo-800">
                ✨ AI Enhanced
              </span>
            )}
            {isAcademicOrStudyBook(book.categories) && (
              <span className="inline-block px-3 py-1 rounded-full text-xs font-semibold bg-purple-100 text-purple-800">
                🎓 Study & Quiz Available
              </span>
            )}
          </div>

          <p className="text-gray-700 mb-6 leading-relaxed text-sm">
            {book.description || 'No description available for this book.'}
          </p>
          
          <div className="grid grid-cols-2 gap-4 text-xs text-gray-600 border-t pt-4">
            <div>
              <span className="font-semibold text-gray-900 block">ISBN</span>
              {book.isbn || 'N/A'}
            </div>
            <div>
              <span className="font-semibold text-gray-900 block">Categories</span>
              {book.categories?.join(', ') || 'N/A'}
            </div>
            <div>
              <span className="font-semibold text-gray-900 block">Publisher</span>
              {book.publisher || 'Project Gutenberg / Open Library'}
            </div>
            <div>
              <span className="font-semibold text-gray-900 block">Publication Year</span>
              {book.publicationYear || 'N/A'}
            </div>
          </div>

          {/* Rating */}
          <div className="mt-6 border-t pt-4">
            <span className="font-semibold text-gray-900 block mb-2 text-xs uppercase tracking-wide">Rate this book</span>
            <div className="flex gap-1">
              {[1, 2, 3, 4, 5].map(star => (
                <button
                  key={star}
                  onClick={() => handleRate(star)}
                  className={`text-2xl ${star <= rating ? 'text-yellow-400' : 'text-gray-300'} hover:text-yellow-400 transition`}
                >
                  ★
                </button>
              ))}
            </div>
          </div>

          {/* Action Buttons */}
          <div className="mt-8 flex flex-wrap gap-3">
            {hasReadingContent && (
              <button 
                onClick={handleStartReading}
                className="bg-indigo-600 hover:bg-indigo-700 text-white px-5 py-2.5 rounded-lg shadow font-semibold text-sm flex items-center gap-2 transition"
              >
                <span>📖</span> Read Online
              </button>
            )}

            {/* Contextual AI Quiz: Only for Education, Study, Textbook, or Academic books */}
            {isAcademicOrStudyBook(book.categories) && (
              <button 
                onClick={() => setIsQuizOpen(true)}
                className="bg-purple-600 hover:bg-purple-700 text-white px-5 py-2.5 rounded-lg shadow font-semibold text-sm flex items-center gap-2 transition"
              >
                <span>🧠</span> Take AI Quiz
              </button>
            )}

            <button 
              onClick={handleWishlist}
              className="border border-gray-300 hover:bg-gray-50 text-gray-700 px-4 py-2.5 rounded-lg text-sm font-medium"
            >
              ❤️ Wishlist
            </button>
          </div>
        </div>
      </div>

      {/* AI Summary Section - Available for all readable books */}
      <AiSummaryCard bookId={book._id} bookTitle={book.title} />

      {/* AI Quiz Modal - Only instantiated if book is academic/educational */}
      {isAcademicOrStudyBook(book.categories) && (
        <AiQuizModal
          bookId={book._id}
          bookTitle={book.title}
          isOpen={isQuizOpen}
          onClose={() => setIsQuizOpen(false)}
        />
      )}

      {/* Book Reader Modal */}
      <BookReaderModal
        book={book}
        isOpen={isReaderOpen}
        onClose={() => setIsReaderOpen(false)}
        onFinishReading={handleFinishReading}
      />

      {/* Similar Books Section */}
      {similarBooks.length > 0 && (
        <div className="mt-12">
          <h2 className="text-2xl font-bold mb-6 text-gray-900">📖 Similar Books You Might Enjoy</h2>
          <div className="grid grid-cols-2 md:grid-cols-4 lg:grid-cols-5 gap-4">
            {similarBooks.map(simBook => (
              <div key={simBook._id} className="border rounded-xl p-3 shadow-sm bg-white hover:shadow-md transition flex flex-col">
                <img
                  src={simBook.coverImage || PLACEHOLDER_COVER}
                  alt={simBook.title}
                  className="w-full h-32 object-cover mb-2 rounded-lg"
                  onError={(e) => { e.target.src = PLACEHOLDER_COVER; }}
                />
                <h3 className="font-semibold text-sm line-clamp-2 mb-1 text-gray-900">{simBook.title}</h3>
                <p className="text-xs text-gray-500 line-clamp-1 mb-2">{simBook.authors?.join(', ')}</p>
                {simBook.reason && (
                  <p className="text-[11px] text-indigo-700 bg-indigo-50 px-2 py-0.5 rounded mb-2 line-clamp-2">💡 {simBook.reason}</p>
                )}
                <div className="mt-auto">
                  <Link to={`/books/${simBook._id}`} className="block w-full text-center bg-gray-100 hover:bg-gray-200 text-gray-800 text-xs py-1.5 rounded-md font-medium">
                    View
                  </Link>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};

export default BookDetails;
