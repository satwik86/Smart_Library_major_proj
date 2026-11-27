const axios = require('axios');

const GUTENDEX_BASE_URL = 'https://gutendex.com/books/';
const OPEN_LIBRARY_BASE_URL = 'https://openlibrary.org';

const HTTP_HEADERS = {
  'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/122.0.0.0 Safari/537.36',
  'Accept': 'application/json, text/plain, */*'
};

/**
 * Fetch books from Gutendex API
 * @param {Object} options - { search, topic, languages, page }
 */
const fetchGutendexBooks = async (options = {}) => {
  const { search, topic, languages = 'en', page = 1 } = options;
  const params = new URLSearchParams();

  if (search) params.append('search', search);
  if (topic) params.append('topic', topic);
  if (languages) params.append('languages', languages);
  if (page) params.append('page', page);

  try {
    const url = `${GUTENDEX_BASE_URL}?${params.toString()}`;
    const response = await axios.get(url, {
      headers: HTTP_HEADERS,
      timeout: 15000,
      maxRedirects: 5
    });
    return response.data;
  } catch (error) {
    console.warn('Gutendex API request failed or timed out:', error.message);
    // If search was provided or request failed, return empty or fallback
    return { count: 0, results: [] };
  }
};

/**
 * Format author names from Gutenberg ("Last, First" -> "First Last")
 */
const formatAuthorName = (rawName) => {
  if (!rawName) return 'Unknown Author';
  if (rawName.includes(',')) {
    const parts = rawName.split(',').map(p => p.trim());
    if (parts.length >= 2) {
      return `${parts[1]} ${parts[0]}`;
    }
  }
  return rawName.trim();
};

/**
 * Clean book title (e.g. remove "The Project Gutenberg eBook of ...")
 */
const cleanTitle = (rawTitle) => {
  if (!rawTitle) return 'Untitled';
  return rawTitle
    .replace(/^The Project Gutenberg eBook of\s+/i, '')
    .replace(/\r?\n/g, ' ')
    .trim();
};

/**
 * Enrich a Gutendex book with Open Library metadata (cover, ISBN, description)
 * @param {Object} gBook - Raw book from Gutendex
 */
const enrichWithOpenLibrary = async (gBook) => {
  const title = cleanTitle(gBook.title);
  const authors = (gBook.authors || []).map(a => formatAuthorName(a.name));
  const primaryAuthor = authors[0] || '';

  // Extract readLink and contentUrl
  const formats = gBook.formats || {};
  const htmlUrl = formats['text/html'] || formats['text/html; charset=utf-8'];
  const textUrl = formats['text/plain; charset=utf-8'] || formats['text/plain'] || formats['text/plain; charset=us-ascii'];
  const epubUrl = formats['application/epub+zip'];
  const gutendexCover = formats['image/jpeg'];

  // Best link for in-browser reading
  const readLink = htmlUrl || `https://www.gutenberg.org/ebooks/${gBook.id}`;
  // Direct text/html link for AI analysis / reading
  const contentUrl = textUrl || htmlUrl || readLink;

  // Clean subjects into categories
  const categories = [];
  if (Array.isArray(gBook.subjects)) {
    for (const sub of gBook.subjects) {
      const cleaned = sub.split('--')[0].trim();
      if (cleaned && !categories.includes(cleaned)) {
        categories.push(cleaned);
      }
    }
  }
  if (Array.isArray(gBook.bookshelves)) {
    for (const shelf of gBook.bookshelves) {
      const cleaned = shelf.trim();
      if (cleaned && !categories.includes(cleaned)) {
        categories.push(cleaned);
      }
    }
  }

  // Attempt to enrich with Open Library
  let coverImage = gutendexCover || null;
  let openLibraryId = null;
  let isbn = null;
  let publicationYear = null;
  let description = null;

  try {
    const searchQuery = primaryAuthor ? `${title} ${primaryAuthor}` : title;
    const olRes = await axios.get(
      `${OPEN_LIBRARY_BASE_URL}/search.json?q=${encodeURIComponent(searchQuery)}&limit=1`,
      { headers: HTTP_HEADERS, timeout: 1500 }
    );

    const doc = olRes.data?.docs?.[0];
    if (doc) {
      openLibraryId = doc.key || null;
      if (doc.cover_i) {
        coverImage = `https://covers.openlibrary.org/b/id/${doc.cover_i}-L.jpg`;
      }
      if (doc.isbn && doc.isbn.length > 0) {
        isbn = doc.isbn[0];
      }
      if (doc.first_publish_year) {
        publicationYear = doc.first_publish_year;
      }
      if (doc.subject && Array.isArray(doc.subject)) {
        for (const s of doc.subject.slice(0, 5)) {
          if (!categories.includes(s)) categories.push(s);
        }
      }
    }
  } catch (olErr) {
    // Open Library enrichment failure should be non-blocking
    console.warn(`Open Library lookup skipped for "${title}":`, olErr.message);
  }

  if (!description) {
    description = `A classic public domain literary work titled "${title}" by ${authors.join(', ') || 'Unknown Author'}. Available in full text via Project Gutenberg.`;
  }

  const result = {
    title,
    authors: authors.length > 0 ? authors : ['Unknown Author'],
    gutenbergId: gBook.id,
    isbn,
    coverImage: coverImage || gutendexCover || null,
    categories: categories.length > 0 ? categories.slice(0, 8) : ['Classic Literature'],
    publicationYear: publicationYear || null,
    description,
    readLink,
    contentUrl,
    downloadFormats: formats,
    languages: gBook.languages || ['en'],
    totalCopies: 5,
    availableCopies: 5
  };
  if (openLibraryId) {
    result.openLibraryId = openLibraryId;
  }
  return result;
};

/**
 * Fetch text content of a book from Gutenberg for Reader or AI Processing
 * Safely extracts the first portion / chapter if text is huge
 * @param {String} contentUrl 
 * @param {Number} maxChars - Default 25,000 characters (sufficient for chapter 1)
 */
const fetchBookTextExcerpt = async (contentUrl, maxChars = 25000) => {
  if (!contentUrl) {
    throw new Error('No content URL available for this book');
  }

  try {
    const response = await axios.get(contentUrl, {
      timeout: 20000,
      responseType: 'text',
      maxContentLength: 10 * 1024 * 1024 // 10MB limit
    });

    let rawText = response.data;
    if (typeof rawText !== 'string') {
      rawText = String(rawText);
    }

    // Strip HTML tags if contentUrl is HTML
    if (rawText.includes('<html') || rawText.includes('<body') || rawText.includes('</div>')) {
      rawText = rawText
        .replace(/<style[^>]*>[\s\S]*?<\/style>/gi, '')
        .replace(/<script[^>]*>[\s\S]*?<\/script>/gi, '')
        .replace(/<[^>]+>/g, ' ')
        .replace(/&nbsp;/g, ' ')
        .replace(/&quot;/g, '"')
        .replace(/&amp;/g, '&')
        .replace(/\s+/g, ' ')
        .trim();
    }

    // Attempt to skip the Project Gutenberg header license preamble
    const startMarkers = [
      '*** START OF THE PROJECT GUTENBERG',
      '*** START OF THIS PROJECT GUTENBERG',
      'CHAPTER I',
      'CHAPTER 1',
      'Chapter 1',
      'Chapter I',
      'STAVE I',
      'BOOK I',
      'ACT I'
    ];

    let startIndex = 0;
    for (const marker of startMarkers) {
      const idx = rawText.indexOf(marker);
      if (idx !== -1) {
        startIndex = idx;
        break;
      }
    }

    const trimmedText = rawText.slice(startIndex, startIndex + maxChars).trim();
    return trimmedText || rawText.slice(0, maxChars).trim();
  } catch (error) {
    console.error('Error fetching book content:', error.message);
    throw new Error(`Failed to fetch book content: ${error.message}`);
  }
};

module.exports = {
  fetchGutendexBooks,
  enrichWithOpenLibrary,
  fetchBookTextExcerpt,
  cleanTitle,
  formatAuthorName
};
