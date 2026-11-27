import React, { useState } from 'react';
import aiService from '../api/ai';

const AiSummaryCard = ({ bookId, bookTitle }) => {
  const [summary, setSummary] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [isOpen, setIsOpen] = useState(false);

  const fetchSummary = async () => {
    try {
      setLoading(true);
      setError(null);
      setIsOpen(true);
      const data = await aiService.getBookSummary(bookId);
      setSummary(data);
    } catch (err) {
      console.error('Failed to generate summary:', err);
      setError(err.response?.data?.message || 'Failed to generate AI summary. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="mt-8 bg-gradient-to-br from-indigo-50 via-purple-50 to-white border border-indigo-100 rounded-xl p-6 shadow-sm">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-lg bg-indigo-600 text-white flex items-center justify-center text-xl shadow">
            ✨
          </div>
          <div>
            <h3 className="text-lg font-bold text-gray-900">Gemini AI Literary Summary</h3>
            <p className="text-xs text-gray-600">Spoiler-free analysis, thematic breakdown, and reading vibe</p>
          </div>
        </div>

        {!summary && !loading && (
          <button
            onClick={fetchSummary}
            className="inline-flex items-center justify-center gap-2 bg-indigo-600 hover:bg-indigo-700 text-white px-5 py-2.5 rounded-lg text-sm font-semibold shadow transition duration-200"
          >
            <span>✨</span> Generate Summary
          </button>
        )}

        {summary && (
          <button
            onClick={() => setIsOpen(!isOpen)}
            className="text-xs font-semibold text-indigo-600 hover:text-indigo-800 bg-white border border-indigo-200 px-3 py-1.5 rounded-md"
          >
            {isOpen ? 'Collapse' : 'Expand'}
          </button>
        )}
      </div>

      {loading && (
        <div className="mt-6 flex flex-col items-center justify-center py-8 space-y-3">
          <div className="w-8 h-8 border-4 border-indigo-600 border-t-transparent rounded-full animate-spin"></div>
          <p className="text-sm text-indigo-900 font-medium animate-pulse">
            Consulting Gemini AI scholar on "{bookTitle}"...
          </p>
        </div>
      )}

      {error && (
        <div className="mt-4 p-4 bg-red-50 border border-red-200 rounded-lg text-sm text-red-700 flex justify-between items-center">
          <span>{error}</span>
          <button onClick={fetchSummary} className="underline font-semibold ml-2">Retry</button>
        </div>
      )}

      {summary && isOpen && (
        <div className="mt-6 space-y-5 border-t border-indigo-100 pt-5">
          {summary.hook && (
            <div className="bg-white/80 border-l-4 border-indigo-600 p-3.5 rounded-r-lg shadow-sm">
              <p className="text-sm font-medium text-gray-900 italic">"{summary.hook}"</p>
            </div>
          )}

          {summary.readingVibe && (
            <div className="flex items-center gap-2 flex-wrap">
              <span className="text-xs font-semibold text-gray-500 uppercase tracking-wider">Atmosphere:</span>
              <span className="inline-block px-3 py-1 bg-purple-100 text-purple-800 text-xs font-semibold rounded-full border border-purple-200">
                🔮 {summary.readingVibe}
              </span>
            </div>
          )}

          {summary.summary && (
            <div>
              <h4 className="text-xs font-bold uppercase tracking-wider text-gray-500 mb-2">Overview</h4>
              <p className="text-sm text-gray-800 leading-relaxed whitespace-pre-line bg-white/70 p-4 rounded-lg border border-gray-100">
                {summary.summary}
              </p>
            </div>
          )}

          {summary.keyThemes && summary.keyThemes.length > 0 && (
            <div>
              <h4 className="text-xs font-bold uppercase tracking-wider text-gray-500 mb-2">Key Themes</h4>
              <div className="flex flex-wrap gap-2">
                {summary.keyThemes.map((theme, idx) => (
                  <span key={idx} className="bg-indigo-100/80 text-indigo-900 text-xs font-medium px-2.5 py-1 rounded-md border border-indigo-200">
                    🏷️ {theme}
                  </span>
                ))}
              </div>
            </div>
          )}

          {summary.whoShouldReadIt && (
            <div className="bg-amber-50/70 border border-amber-200 rounded-lg p-3 text-xs text-amber-900">
              <span className="font-bold">Recommended For: </span>
              {summary.whoShouldReadIt}
            </div>
          )}
        </div>
      )}
    </div>
  );
};

export default AiSummaryCard;
