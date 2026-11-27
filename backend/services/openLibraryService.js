const axios = require('axios');

const BASE_URL = process.env.OPEN_LIBRARY_BASE_URL || 'https://openlibrary.org';
const IA_BASE_URL = 'https://archive.org';

const HTTP_HEADERS = {
  'User-Agent': 'SmartLibraryBackend/1.0 (OpenLibrary + InternetArchive integration)',
  'Accept': 'application/json, text/plain, */*'
};

const cleanSearchTitle = (title = '') => {
  return title.split(/[;:]/)[0].trim();
};

const buildOpenLibraryCoverUrl = (coverId, isbn) => {
  if (coverId) {
    return `https://covers.openlibrary.org/b/id/${coverId}-L.jpg`;
  }
  if (isbn) {
    return `https://covers.openlibrary.org/b/isbn/${encodeURIComponent(isbn)}-L.jpg`;
  }
  return null;
};

const searchExternalBooks = async (query) => {
  try {
    const response = await axios.get(`${BASE_URL}/search.json?q=${encodeURIComponent(query)}&limit=10`);
    return response.data.docs.map(doc => ({
      openLibraryId: doc.key,
      title: doc.title,
      authors: doc.author_name || [],
      isbn: doc.isbn ? doc.isbn[0] : null,
      publicationYear: doc.first_publish_year,
      coverImage: doc.cover_i ? `https://covers.openlibrary.org/b/id/${doc.cover_i}-M.jpg` : null,
      categories: doc.subject ? doc.subject.slice(0, 5) : []
    }));
  } catch (error) {
    console.error('Error fetching from Open Library:', error.message);
    throw new Error('Failed to fetch from Open Library API');
  }
};

/**
 * Query Open Library search.json?title=<title>&limit=1 (falling back to stripped subtitle if no match)
 * and extract cover_i, isbn, coverImage, iaId, and full doc.
 */
const lookupOpenLibraryByTitle = async (title, existingIsbn = null) => {
  const queryTitle = async (t) => {
    const url = `${BASE_URL}/search.json?title=${encodeURIComponent(t)}&limit=1`;
    const response = await axios.get(url, { headers: HTTP_HEADERS, timeout: 15000 });
    return response.data?.docs?.[0] || null;
  };

  let doc = await queryTitle(title);
  if (!doc || (!doc.cover_i && !doc.isbn?.length)) {
    const cleaned = cleanSearchTitle(title);
    if (cleaned && cleaned !== title) {
      const fallbackDoc = await queryTitle(cleaned);
      if (fallbackDoc) doc = fallbackDoc;
    }
  }

  if (!doc) {
    return {
      doc: null,
      coverId: null,
      isbn: existingIsbn || null,
      coverImage: buildOpenLibraryCoverUrl(null, existingIsbn),
      iaId: null,
      iaList: []
    };
  }

  const coverId = doc.cover_i || null;
  const isbn = doc.isbn?.[0] || existingIsbn || null;
  const iaList = Array.isArray(doc.ia) ? doc.ia : [];
  const iaId = iaList[0] || null;
  const coverImage = buildOpenLibraryCoverUrl(coverId, isbn);

  return {
    doc,
    coverId,
    isbn,
    coverImage,
    iaId,
    iaList
  };
};

/**
 * Try downloading <iaId>_djvu.txt directly from Internet Archive.
 */
const downloadIaDjvuText = async (iaId, filename = null) => {
  if (!iaId) return null;
  const targetFile = filename || `${iaId}_djvu.txt`;
  const url = `${IA_BASE_URL}/download/${encodeURIComponent(iaId)}/${encodeURIComponent(targetFile)}`;
  const response = await axios.get(url, {
    headers: HTTP_HEADERS,
    timeout: 25000,
    responseType: 'text',
    maxContentLength: 25 * 1024 * 1024
  });
  let text = typeof response.data === 'string' ? response.data : String(response.data || '');
  text = text.replace(/^\uFEFF/, '').trim();
  if (text.length < 200) {
    throw new Error(`Internet Archive text for ${iaId} was too short or empty`);
  }
  return text;
};

/**
 * Fetch plain text from Internet Archive using:
 * 1) Book's stored iaId or Open Library search result's ia[0]
 * 2) Other non-lending IA IDs from Open Library doc.ia
 * 3) Internet Archive public texts advanced search (excluding lending/printdisabled collections)
 */
const fetchTextFromInternetArchive = async (book) => {
  const candidateIds = [];
  if (book.iaId) candidateIds.push(book.iaId);

  let olLookup = null;
  if (!book.iaId) {
    try {
      olLookup = await lookupOpenLibraryByTitle(book.title, book.isbn);
      for (const id of olLookup.iaList) {
        if (id && !candidateIds.includes(id)) {
          candidateIds.push(id);
        }
      }
    } catch (err) {
      console.warn(`Open Library lookup failed for "${book.title}":`, err.message);
    }
  }

  // Try ia[0] first, then skip 0000-style lending-only identifiers that require login
  const prioritized = [
    ...candidateIds.slice(0, 1),
    ...candidateIds.slice(1).filter(id => !/0000/.test(id)).slice(0, 5)
  ];

  for (const id of prioritized) {
    try {
      const text = await downloadIaDjvuText(id);
      if (text) {
        return { text, iaId: id };
      }
    } catch (err) {
      console.warn(`IA djvu download failed for ${id}: ${err.response?.status || err.message}`);
    }
  }

  // Search Internet Archive public-domain texts directly when Open Library's ia[0] is lending-restricted
  const sanitizeLucene = (str) => str.replace(/["'():;,.!?]/g, ' ').replace(/\s+/g, ' ').trim();
  const cleanedTitle = sanitizeLucene(cleanSearchTitle(book.title));
  const rawAuthor = (book.authors?.[0] || '').split(',')[0].trim();
  const lastName = rawAuthor.split(/\s+/).pop() || '';
  const safeAuthor = sanitizeLucene(lastName);

  const runIaSearch = async (withAuthor) => {
    const qParts = [`title:(${cleanedTitle})`, 'mediatype:texts', 'NOT collection:inlibrary', 'NOT collection:printdisabled'];
    if (withAuthor && safeAuthor && safeAuthor.toLowerCase() !== 'author') {
      qParts.push(`creator:(${safeAuthor})`);
    }
    const searchUrl = `${IA_BASE_URL}/advancedsearch.php?q=${encodeURIComponent(qParts.join(' AND '))}&fl[]=identifier&rows=6&output=json`;
    const searchRes = await axios.get(searchUrl, { headers: HTTP_HEADERS, timeout: 15000 });
    return searchRes.data?.response?.docs || [];
  };

  let docs = await runIaSearch(true);
  if (docs.length === 0) {
    docs = await runIaSearch(false);
  }

  for (const d of docs) {
    const id = d.identifier;
    if (!id) continue;
    try {
      const text = await downloadIaDjvuText(id);
      if (text) {
        return { text, iaId: id };
      }
    } catch (_) {
      // Check metadata files in case the _djvu.txt filename uses title casing instead of <iaId>_djvu.txt
      try {
        const metaRes = await axios.get(`${IA_BASE_URL}/metadata/${encodeURIComponent(id)}/files`, {
          headers: HTTP_HEADERS,
          timeout: 10000
        });
        const djvuFile = (metaRes.data?.result || []).find(f => f.name && f.name.endsWith('_djvu.txt'));
        if (djvuFile) {
          const text = await downloadIaDjvuText(id, djvuFile.name);
          if (text) {
            return { text, iaId: id };
          }
        }
      } catch (metaErr) {
        console.warn(`IA metadata fallback failed for ${id}:`, metaErr.message);
      }
    }
  }

  throw new Error(`No downloadable public plain text found on Internet Archive for "${book.title}"`);
};

module.exports = {
  searchExternalBooks,
  cleanSearchTitle,
  buildOpenLibraryCoverUrl,
  lookupOpenLibraryByTitle,
  fetchTextFromInternetArchive
};
