import React, { useState, useEffect } from 'react';
import aiService from '../api/ai';

const BookReaderModal = ({ book, isOpen, onClose, onFinishReading }) => {
  const [content, setContent] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [fontSize, setFontSize] = useState('base'); // sm, base, lg, xl
  const [fontFamily, setFontFamily] = useState('serif'); // serif, sans

  useEffect(() => {
    if (isOpen && book?._id && !content) {
      const fetchContent = async () => {
        try {
          setLoading(true);
          setError(null);
          const data = await aiService.getBookContent(book._id, 40000);
          setContent(data.text || '');
        } catch (err) {
          console.error('Failed to load book text:', err);
          setError(err.response?.data?.message || 'Failed to load text excerpt. You can still use the external reader.');
        } finally {
          setLoading(false);
        }
      };
      fetchContent();
    }
  }, [isOpen, book?._id]);

  if (!isOpen || !book) return null;

  const fontClass = fontFamily === 'serif' ? 'font-serif' : 'font-sans';
  const sizeClass = {
    sm: 'text-sm leading-relaxed',
    base: 'text-base leading-relaxed',
    lg: 'text-lg leading-loose',
    xl: 'text-xl leading-loose'
  }[fontSize];

  return (
    <div className="fixed inset-0 z-50 overflow-hidden bg-black/75 backdrop-blur-sm flex items-center justify-center p-2 sm:p-6">
      <div className="bg-[#fcfbf9] text-gray-900 rounded-2xl shadow-2xl max-w-4xl w-full h-[90vh] flex flex-col border border-stone-200 overflow-hidden">
        {/* Top Control Bar */}
        <div className="bg-[#f5f2eb] border-b border-stone-300 px-6 py-3 flex flex-wrap items-center justify-between gap-3 flex-shrink-0">
          <div>
            <h3 className="font-bold text-gray-900 line-clamp-1">{book.title}</h3>
            <p className="text-xs text-stone-600">{book.authors?.join(', ')} &middot; Project Gutenberg Public Domain</p>
          </div>

          <div className="flex items-center gap-3">
            {/* Font settings */}
            <div className="flex items-center bg-white border border-stone-300 rounded-lg p-0.5 text-xs">
              <button
                onClick={() => setFontFamily('serif')}
                className={`px-2 py-1 rounded font-serif ${fontFamily === 'serif' ? 'bg-indigo-600 text-white font-bold' : 'text-gray-700'}`}
              >
                Serif
              </button>
              <button
                onClick={() => setFontFamily('sans')}
                className={`px-2 py-1 rounded font-sans ${fontFamily === 'sans' ? 'bg-indigo-600 text-white font-bold' : 'text-gray-700'}`}
              >
                Sans
              </button>
            </div>

            <div className="flex items-center bg-white border border-stone-300 rounded-lg p-0.5 text-xs">
              <button
                onClick={() => setFontSize('sm')}
                className={`px-2 py-1 rounded ${fontSize === 'sm' ? 'bg-indigo-600 text-white' : 'text-gray-700'}`}
              >
                A-
              </button>
              <button
                onClick={() => setFontSize('base')}
                className={`px-2 py-1 rounded ${fontSize === 'base' ? 'bg-indigo-600 text-white' : 'text-gray-700'}`}
              >
                A
              </button>
              <button
                onClick={() => setFontSize('lg')}
                className={`px-2 py-1 rounded ${fontSize === 'lg' ? 'bg-indigo-600 text-white' : 'text-gray-700'}`}
              >
                A+
              </button>
            </div>

            {book.readLink && (
              <a
                href={book.readLink}
                target="_blank"
                rel="noopener noreferrer"
                className="bg-stone-200 hover:bg-stone-300 text-stone-800 text-xs px-3 py-1.5 rounded-lg font-medium flex items-center gap-1 transition"
              >
                <span>Full Book</span> &nearr;
              </a>
            )}

            <button
              onClick={onClose}
              className="text-stone-500 hover:text-stone-800 text-2xl font-light leading-none px-2"
            >
              &times;
            </button>
          </div>
        </div>

        {/* Reader Body */}
        <div className="flex-grow overflow-y-auto px-8 sm:px-16 py-8">
          {loading && (
            <div className="flex flex-col items-center justify-center py-20 space-y-4">
              <div className="w-10 h-10 border-4 border-indigo-600 border-t-transparent rounded-full animate-spin"></div>
              <p className="text-stone-600 text-sm">Loading book text from Gutenberg repository...</p>
            </div>
          )}

          {error && (
            <div className="text-center py-16 space-y-4">
              <p className="text-amber-800 bg-amber-50 p-4 rounded-xl border border-amber-200 inline-block text-sm">
                {error}
              </p>
              {book.readLink && (
                <div>
                  <a
                    href={book.readLink}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-block bg-indigo-600 text-white px-6 py-2.5 rounded-lg text-sm font-semibold hover:bg-indigo-700 shadow"
                  >
                    Open in Official Gutenberg Reader &rarr;
                  </a>
                </div>
              )}
            </div>
          )}

          {!loading && !error && content && (
            <div className={`max-w-2xl mx-auto ${fontClass} ${sizeClass} text-stone-900 whitespace-pre-line tracking-normal`}>
              {content}
            </div>
          )}
        </div>

        {/* Reader Footer */}
        <div className="bg-[#f5f2eb] border-t border-stone-300 px-6 py-3 flex justify-between items-center flex-shrink-0 text-xs text-stone-600">
          <span>Public Domain Literature &middot; Project Gutenberg</span>
          <div className="flex items-center gap-3">
            {onFinishReading && (
              <button
                onClick={() => {
                  onFinishReading();
                  onClose();
                }}
                className="bg-green-600 hover:bg-green-700 text-white font-medium px-4 py-1.5 rounded-lg shadow-sm transition"
              >
                ✓ Mark as Completed
              </button>
            )}
            <button
              onClick={onClose}
              className="border border-stone-300 hover:bg-white text-stone-700 px-3 py-1.5 rounded-lg"
            >
              Close Reader
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

export default BookReaderModal;
