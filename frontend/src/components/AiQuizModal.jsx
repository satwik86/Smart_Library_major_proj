import React, { useState } from 'react';
import aiService from '../api/ai';

const AiQuizModal = ({ bookId, bookTitle, isOpen, onClose }) => {
  const [questions, setQuestions] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [selectedAnswers, setSelectedAnswers] = useState({}); // { [questionIdx]: selectedOptionIdx }
  const [showResults, setShowResults] = useState(false);

  // Fetch quiz when modal opens if not loaded yet
  const loadQuiz = async () => {
    try {
      setLoading(true);
      setError(null);
      setSelectedAnswers({});
      setCurrentIndex(0);
      setShowResults(false);
      const data = await aiService.getBookQuiz(bookId);
      setQuestions(data.questions || []);
    } catch (err) {
      console.error('Quiz loading failed:', err);
      setError(err.response?.data?.message || 'Failed to generate quiz. Make sure book content is available.');
    } finally {
      setLoading(false);
    }
  };

  React.useEffect(() => {
    if (isOpen && questions.length === 0 && !loading) {
      loadQuiz();
    }
  }, [isOpen]);

  if (!isOpen) return null;

  const currentQ = questions[currentIndex];
  const hasAnsweredCurrent = selectedAnswers[currentIndex] !== undefined;
  const isCorrect = hasAnsweredCurrent && selectedAnswers[currentIndex] === currentQ?.correctIndex;

  const handleSelectOption = (optIdx) => {
    if (hasAnsweredCurrent) return; // Prevent changing after revealing
    setSelectedAnswers(prev => ({ ...prev, [currentIndex]: optIdx }));
  };

  const calculateScore = () => {
    let score = 0;
    questions.forEach((q, idx) => {
      if (selectedAnswers[idx] === q.correctIndex) {
        score++;
      }
    });
    return score;
  };

  return (
    <div className="fixed inset-0 z-50 overflow-y-auto bg-black/60 backdrop-blur-sm flex items-center justify-center p-4">
      <div className="bg-white rounded-2xl shadow-2xl max-w-2xl w-full overflow-hidden border border-gray-100 animate-fadeIn">
        {/* Header */}
        <div className="bg-gradient-to-r from-indigo-600 via-indigo-700 to-purple-700 px-6 py-4 text-white flex justify-between items-center">
          <div className="flex items-center gap-3">
            <span className="text-2xl">🧠</span>
            <div>
              <h3 className="font-bold text-lg leading-tight">AI Chapter Quiz</h3>
              <p className="text-xs text-indigo-100 line-clamp-1">{bookTitle}</p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="text-white/80 hover:text-white text-2xl font-light leading-none p-1"
          >
            &times;
          </button>
        </div>

        {/* Content */}
        <div className="p-6">
          {loading && (
            <div className="flex flex-col items-center justify-center py-12 space-y-4">
              <div className="w-12 h-12 border-4 border-indigo-600 border-t-transparent rounded-full animate-spin"></div>
              <p className="text-sm font-semibold text-gray-700 animate-pulse">
                Analyzing opening chapter and writing 5 comprehension questions...
              </p>
              <p className="text-xs text-gray-400">Powered by Gemini AI</p>
            </div>
          )}

          {error && (
            <div className="p-6 text-center space-y-4">
              <div className="text-4xl">⚠️</div>
              <p className="text-sm text-red-600 font-medium">{error}</p>
              <button
                onClick={loadQuiz}
                className="bg-indigo-600 text-white px-5 py-2 rounded-lg text-sm font-semibold hover:bg-indigo-700"
              >
                Try Again
              </button>
            </div>
          )}

          {!loading && !error && questions.length > 0 && !showResults && (
            <div>
              {/* Progress */}
              <div className="flex items-center justify-between text-xs font-semibold text-gray-500 mb-2">
                <span>Question {currentIndex + 1} of {questions.length}</span>
                <span>{Object.keys(selectedAnswers).length} answered</span>
              </div>
              <div className="w-full bg-gray-200 h-2 rounded-full overflow-hidden mb-6">
                <div
                  className="bg-indigo-600 h-full transition-all duration-300"
                  style={{ width: `${((currentIndex + 1) / questions.length) * 100}%` }}
                ></div>
              </div>

              {/* Question */}
              <h4 className="text-base font-bold text-gray-900 mb-4 leading-snug">
                {currentQ.question}
              </h4>

              {/* Options */}
              <div className="space-y-3 mb-6">
                {currentQ.options.map((opt, optIdx) => {
                  let btnStyle = 'border-gray-200 hover:border-indigo-300 hover:bg-indigo-50/40 text-gray-800';
                  
                  if (hasAnsweredCurrent) {
                    if (optIdx === currentQ.correctIndex) {
                      btnStyle = 'border-green-500 bg-green-50 text-green-900 font-medium ring-2 ring-green-400';
                    } else if (optIdx === selectedAnswers[currentIndex]) {
                      btnStyle = 'border-red-400 bg-red-50 text-red-900 font-medium ring-2 ring-red-300';
                    } else {
                      btnStyle = 'border-gray-200 text-gray-400 opacity-60';
                    }
                  }

                  return (
                    <button
                      key={optIdx}
                      onClick={() => handleSelectOption(optIdx)}
                      disabled={hasAnsweredCurrent}
                      className={`w-full text-left p-3.5 rounded-xl border transition duration-150 flex items-start gap-3 ${btnStyle}`}
                    >
                      <span className="w-6 h-6 rounded-full bg-gray-100 flex items-center justify-center text-xs font-bold text-gray-600 flex-shrink-0 mt-0.5">
                        {String.fromCharCode(65 + optIdx)}
                      </span>
                      <span className="text-sm flex-grow">{opt}</span>
                      {hasAnsweredCurrent && optIdx === currentQ.correctIndex && (
                        <span className="text-green-600 font-bold text-sm">✓ Correct</span>
                      )}
                      {hasAnsweredCurrent && optIdx === selectedAnswers[currentIndex] && optIdx !== currentQ.correctIndex && (
                        <span className="text-red-600 font-bold text-sm">✗ Incorrect</span>
                      )}
                    </button>
                  );
                })}
              </div>

              {/* Explanation Reveal */}
              {hasAnsweredCurrent && (
                <div className={`p-4 rounded-xl text-xs mb-6 ${isCorrect ? 'bg-green-50 text-green-800 border border-green-200' : 'bg-amber-50 text-amber-900 border border-amber-200'}`}>
                  <p className="font-bold mb-1">
                    {isCorrect ? '🎉 Correct!' : '💡 Explanation:'}
                  </p>
                  <p className="leading-relaxed">{currentQ.explanation}</p>
                </div>
              )}

              {/* Navigation */}
              <div className="flex justify-between items-center pt-2 border-t">
                <button
                  onClick={() => setCurrentIndex(Math.max(0, currentIndex - 1))}
                  disabled={currentIndex === 0}
                  className="px-4 py-2 border rounded-lg text-sm text-gray-600 hover:bg-gray-50 disabled:opacity-40"
                >
                  &larr; Previous
                </button>

                {currentIndex < questions.length - 1 ? (
                  <button
                    onClick={() => setCurrentIndex(currentIndex + 1)}
                    disabled={!hasAnsweredCurrent}
                    className="bg-indigo-600 text-white px-5 py-2 rounded-lg text-sm font-semibold hover:bg-indigo-700 disabled:opacity-40"
                  >
                    Next Question &rarr;
                  </button>
                ) : (
                  <button
                    onClick={() => setShowResults(true)}
                    disabled={!hasAnsweredCurrent}
                    className="bg-green-600 text-white px-6 py-2 rounded-lg text-sm font-semibold hover:bg-green-700 disabled:opacity-40"
                  >
                    Finish & View Score 🏆
                  </button>
                )}
              </div>
            </div>
          )}

          {/* Results Summary Screen */}
          {showResults && (
            <div className="text-center py-6 space-y-6">
              <div className="text-6xl animate-bounce">
                {calculateScore() >= 4 ? '🏆' : calculateScore() >= 2 ? '👏' : '📚'}
              </div>

              <div>
                <h4 className="text-2xl font-black text-gray-900 mb-1">
                  You scored {calculateScore()} / {questions.length}
                </h4>
                <p className="text-sm text-gray-600">
                  {calculateScore() === 5
                    ? 'Flawless! You have mastered the details of this opening chapter.'
                    : calculateScore() >= 3
                    ? 'Well done! Great comprehension of the main story elements.'
                    : 'Good effort! Review the opening chapter to catch finer details.'}
                </p>
              </div>

              <div className="flex justify-center gap-4 pt-4">
                <button
                  onClick={loadQuiz}
                  className="px-5 py-2.5 border border-indigo-600 text-indigo-600 rounded-lg text-sm font-semibold hover:bg-indigo-50"
                >
                  🔄 Retake Quiz
                </button>
                <button
                  onClick={onClose}
                  className="px-6 py-2.5 bg-indigo-600 text-white rounded-lg text-sm font-semibold hover:bg-indigo-700 shadow"
                >
                  Done
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export default AiQuizModal;
