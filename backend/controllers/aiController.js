const { GoogleGenAI } = require('@google/genai');
const Book = require('../models/Book');
const { fetchBookTextExcerpt } = require('../services/gutendexService');

const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });

// Resilient model list with fallbacks
const MODELS_TO_TRY = [
  'gemini-3.5-flash-lite',
  'gemini-3.1-flash-lite',
  'gemini-3.8-flash',
  'gemini-2.5-pro'
];

/**
 * Helper to call Gemini with automatic model fallback
 */
const generateWithFallback = async (prompt, systemInstruction = '') => {
  let lastError = null;

  for (const model of MODELS_TO_TRY) {
    try {
      const config = {};
      if (systemInstruction) {
        config.systemInstruction = systemInstruction;
      }
      const response = await ai.models.generateContent({
        model,
        contents: prompt,
        config
      });
      if (response && response.text) {
        return response.text;
      }
    } catch (err) {
      lastError = err;
      console.warn(`Gemini generation on model ${model} failed: ${err.message || err}. Trying next fallback...`);
    }
  }

  throw new Error(`All Gemini models failed. Last error: ${lastError?.message || lastError}`);
};

/**
 * Safely parse JSON from LLM output (removes markdown backticks)
 */
const extractJsonFromResponse = (rawText) => {
  let cleaned = rawText.trim();
  // Strip ```json ... ``` or ``` ... ```
  cleaned = cleaned.replace(/^```json\s*/i, '').replace(/^```\s*/i, '');
  cleaned = cleaned.replace(/\s*```$/i, '');
  return JSON.parse(cleaned.trim());
};

// @desc    Semantic Search: Natural language intent-based book search
// @route   POST /api/ai/semantic-search
// @access  Public
const semanticSearch = async (req, res) => {
  try {
    const { query } = req.body;
    if (!query || query.trim().length === 0) {
      return res.status(400).json({ message: 'Search query is required' });
    }

    const prompt = `Analyze this user's natural language book search query: "${query}".
Extract search intent, relevant literary themes, keywords, synonyms, and character archetypes.
Respond ONLY with a JSON object in this exact schema:
{
  "keywords": ["keyword1", "keyword2", "keyword3"],
  "categories": ["category1", "category2"],
  "themes": ["theme1", "theme2"],
  "interpretation": "Short one-sentence summary of what the user is looking for."
}`;

    let aiAnalysis = { keywords: [query], categories: [], themes: [], interpretation: query };
    try {
      const rawAiText = await generateWithFallback(prompt, 'You are an expert literary librarian and semantic search parser. Respond ONLY in valid JSON.');
      aiAnalysis = extractJsonFromResponse(rawAiText);
    } catch (aiErr) {
      console.warn('Gemini semantic analysis fallback to direct terms:', aiErr.message);
      aiAnalysis = {
        keywords: query.split(/\s+/).filter(w => w.length > 2),
        categories: [],
        themes: [],
        interpretation: `Books matching "${query}"`
      };
    }

    // Build comprehensive MongoDB query matching keywords, categories, and original query
    const searchTerms = Array.from(new Set([
      query.trim(),
      ...(aiAnalysis.keywords || []),
      ...(aiAnalysis.categories || []),
      ...(aiAnalysis.themes || [])
    ])).filter(t => t && t.length > 2);

    const regexArray = searchTerms.map(term => new RegExp(term.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i'));

    const orConditions = [
      { title: { $in: regexArray } },
      { authors: { $in: regexArray } },
      { categories: { $in: regexArray } },
      { description: { $in: regexArray } }
    ];

    const matchingBooks = await Book.find({ $or: orConditions })
      .limit(20)
      .select('title authors coverImage categories availableCopies totalCopies publicationYear description readLink contentUrl');

    // Score and rank results based on how many terms match
    const scoredBooks = matchingBooks.map(book => {
      let score = 0;
      const bTitle = (book.title || '').toLowerCase();
      const bDesc = (book.description || '').toLowerCase();
      const bCats = (book.categories || []).map(c => c.toLowerCase());

      for (const term of searchTerms) {
        const lowerTerm = term.toLowerCase();
        if (bTitle.includes(lowerTerm)) score += 3;
        if (bCats.some(c => c.includes(lowerTerm))) score += 2;
        if (bDesc.includes(lowerTerm)) score += 1;
      }
      if (book.contentUrl) score += 0.5; // slight preference for readable books

      return {
        ...book.toObject(),
        matchScore: score
      };
    }).sort((a, b) => b.matchScore - a.matchScore);

    res.json({
      originalQuery: query,
      aiAnalysis,
      count: scoredBooks.length,
      books: scoredBooks
    });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

// @desc    Instant Spoiler-Free Book Summary
// @route   POST /api/ai/summary
// @access  Public
const getBookSummary = async (req, res) => {
  try {
    const { bookId } = req.body;
    if (!bookId) {
      return res.status(400).json({ message: 'bookId is required' });
    }

    const book = await Book.findById(bookId);
    if (!book) {
      return res.status(404).json({ message: 'Book not found' });
    }

    // Retrieve opening chapter text if available (prefer cachedContent to avoid live gutenberg.org dependency)
    let chapterText = '';
    if (book.cachedContent) {
      chapterText = book.cachedContent.slice(0, 15000);
    } else if (book.contentUrl) {
      try {
        chapterText = await fetchBookTextExcerpt(book.contentUrl, 15000);
      } catch (e) {
        console.warn(`Could not fetch excerpt for "${book.title}":`, e.message);
      }
    }

    const prompt = `You are a world-class literary reviewer. Generate an engaging, spoiler-free summary and study guide for the book:
Title: "${book.title}"
Authors: ${book.authors.join(', ')}
Categories: ${book.categories.join(', ')}
${chapterText ? `\nOpening Chapter Excerpt:\n"""${chapterText.slice(0, 8000)}"""` : `\nDescription: "${book.description}"`}

Instructions:
1. Provide a spoiler-free overview capturing the core conflict, tone, and setting.
2. Outline key themes and philosophical questions explored.
3. Explain why modern readers should pick up this book.
4. Keep the tone insightful, inspiring, and accessible.

Respond ONLY with a valid JSON object matching this schema:
{
  "hook": "One punchy, irresistible hook line.",
  "summary": "2-3 paragraphs of compelling, spoiler-free overview.",
  "keyThemes": ["Theme 1", "Theme 2", "Theme 3", "Theme 4"],
  "readingVibe": "e.g. Atmospheric Gothic Horror / Witty Social Satire / Epic Philosophical Odyssey",
  "whoShouldReadIt": "Description of the ideal reader for this work.",
  "notableQuotes": ["A famous quote from the book or chapter if known"]
}`;

    const rawAiText = await generateWithFallback(prompt, 'You are an expert literary scholar. Output ONLY valid JSON.');
    const summaryData = extractJsonFromResponse(rawAiText);

    res.json({
      bookId: book._id,
      title: book.title,
      authors: book.authors,
      ...summaryData
    });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

// @desc    Auto-Generated Comprehension Quiz
// @route   POST /api/ai/quiz
// @access  Public
const getBookQuiz = async (req, res) => {
  try {
    const { bookId } = req.body;
    if (!bookId) {
      return res.status(400).json({ message: 'bookId is required' });
    }

    const book = await Book.findById(bookId);
    if (!book) {
      return res.status(404).json({ message: 'Book not found' });
    }

    // Retrieve chapter text for the quiz (prefer cachedContent to avoid live gutenberg.org dependency)
    let textToQuizOn = '';
    if (book.cachedContent) {
      textToQuizOn = book.cachedContent.slice(0, 20000);
    } else if (book.contentUrl) {
      try {
        textToQuizOn = await fetchBookTextExcerpt(book.contentUrl, 20000);
      } catch (e) {
        console.warn(`Could not fetch text for quiz on "${book.title}":`, e.message);
      }
    }

    if (!textToQuizOn) {
      textToQuizOn = `Title: ${book.title}. Author: ${book.authors.join(', ')}. Categories: ${book.categories.join(', ')}. Description: ${book.description}`;
    }

    const prompt = `You are an expert literature teacher creating an interactive reading comprehension quiz for students.
Based on the following text from "${book.title}" by ${book.authors.join(', ')}, create EXACTLY 5 multiple-choice questions.

Text excerpt:
"""
${textToQuizOn.slice(0, 10000)}
"""

Rules:
1. Create exactly 5 distinct multiple-choice questions testing reading comprehension, key events, characters, or literary themes.
2. Provide exactly 4 options for each question (strings).
3. "correctIndex" MUST be an integer from 0 to 3 indicating which option is correct.
4. "explanation" must clearly explain why that answer is correct.

Respond ONLY with a valid JSON array of 5 objects:
[
  {
    "id": 1,
    "question": "What happens in the opening scene?",
    "options": ["Option A", "Option B", "Option C", "Option D"],
    "correctIndex": 0,
    "explanation": "Explanation why Option A is correct."
  }
]`;

    const rawAiText = await generateWithFallback(prompt, 'You are an educational quiz generator. Output ONLY a valid JSON array.');
    const quizData = extractJsonFromResponse(rawAiText);

    res.json({
      bookId: book._id,
      title: book.title,
      questions: quizData
    });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

module.exports = {
  semanticSearch,
  getBookSummary,
  getBookQuiz
};
