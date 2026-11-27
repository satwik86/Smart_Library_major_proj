/**
 * seedExpandedCatalog.js
 * Populates MongoDB with ~120 books across 6 genres using Open Library.
 * For ~15 public-domain books, fetches plain text via Internet Archive and
 * saves it to cachedContent so they show the "📖 Read Online" badge.
 */
const path = require('path');
const mongoose = require('mongoose');
const axios = require('axios');
require('dotenv').config({ path: path.resolve(__dirname, '../.env') });

const Book = require('../models/Book');

const MONGO_URI = process.env.MONGO_URI || 'mongodb://127.0.0.1:27017/smartlibrary';
const IA_BASE = 'https://archive.org';
const OL_SEARCH = 'https://openlibrary.org/search.json';

const delay = (ms) => new Promise((r) => setTimeout(r, ms));

// ── Genre query plan (20 books each = 120 total) ──────────────────────────────
const GENRE_QUERIES = [
  { genre: 'Fantasy',                   q: 'fantasy magic adventure',         limit: 20 },
  { genre: 'Science Fiction',           q: 'science fiction space future',    limit: 20 },
  { genre: 'Mystery',                   q: 'mystery detective crime thriller', limit: 20 },
  { genre: 'Computer Science',          q: 'computer science programming algorithms', limit: 20 },
  { genre: 'History',                   q: 'world history civilization ancient', limit: 20 },
  { genre: 'Classics',                  q: 'classic literature 19th century novel', limit: 20 },
];

// ── 15 public-domain books with known readable Internet Archive identifiers ───
const IA_READABLE_BOOKS = [
  { title: 'Heart of Darkness',                   author: 'Joseph Conrad',           iaId: 'heart-of-darkness_joseph-conrad',          iaFile: 'Heart-of-Darkness_djvu.txt',           genres: ['Classics'] },
  { title: 'Pride and Prejudice',                 author: 'Jane Austen',             iaId: 'prideprejudice00aust_1',                   iaFile: null,                                   genres: ['Classics', 'Romance fiction'] },
  { title: 'Frankenstein',                        author: 'Mary Shelley',            iaId: 'frankensteinormo00shel_8',                 iaFile: null,                                   genres: ['Classics', 'Science fiction'] },
  { title: 'Alice in Wonderland',                 author: 'Lewis Carroll',           iaId: 'aliceinwonderland00carr',                  iaFile: null,                                   genres: ['Classics', 'Fantasy'] },
  { title: 'The Adventures of Sherlock Holmes',   author: 'Arthur Conan Doyle',      iaId: 'adventuresofsherlo00doyl',                 iaFile: null,                                   genres: ['Mystery'] },
  { title: 'Dracula',                             author: 'Bram Stoker',             iaId: 'draculabr00stok',                          iaFile: null,                                   genres: ['Classics', 'Horror tales'] },
  { title: 'The Great Gatsby',                    author: 'F. Scott Fitzgerald',     iaId: 'greatgatsby0000unse_p9z0',                 iaFile: null,                                   genres: ['Classics', 'American fiction'] },
  { title: 'The Time Machine',                    author: 'H. G. Wells',             iaId: 'timemachine00wellrich',                    iaFile: null,                                   genres: ['Science Fiction'] },
  { title: 'Metamorphosis',                       author: 'Franz Kafka',             iaId: 'metamorphosis0000kafk_m7f4',               iaFile: null,                                   genres: ['Classics', 'Psychological fiction'] },
  { title: 'The Yellow Wallpaper',                author: 'Charlotte Perkins Gilman',iaId: 'yellowwallpaper1901gilm',                  iaFile: 'yellowwallpaper1901gilm_djvu.txt',     genres: ['Classics', 'Feminist fiction'] },
  { title: 'Moby Dick',                           author: 'Herman Melville',         iaId: 'mobydick0000herm_j9u7',                   iaFile: null,                                   genres: ['Classics', 'Adventure fiction'] },
  { title: 'Jane Eyre',                           author: 'Charlotte Brontë',        iaId: 'janeeyre0000bron_s6p5',                   iaFile: null,                                   genres: ['Classics', 'Gothic fiction'] },
  { title: 'Romeo and Juliet',                    author: 'William Shakespeare',     iaId: 'romeoandjulietsha00shak',                  iaFile: null,                                   genres: ['Classics', 'Drama'] },
  { title: 'A Christmas Carol',                   author: 'Charles Dickens',         iaId: 'christmascarol00dick',                     iaFile: null,                                   genres: ['Classics'] },
  { title: 'The War of the Worlds',               author: 'H. G. Wells',             iaId: 'warofworlds00well',                        iaFile: null,                                   genres: ['Science Fiction'] },
];

// ── Helpers ───────────────────────────────────────────────────────────────────

const HTTP_HEADERS = { 'User-Agent': 'SmartLibrarySeedBot/1.0 (catalog expansion)', Accept: 'application/json,text/plain,*/*' };

async function fetchOLPage(query, limit) {
  const url = `${OL_SEARCH}?q=${encodeURIComponent(query)}&limit=${limit}&fields=title,author_name,cover_i,isbn,first_publish_year,subject,ia`;
  const res = await axios.get(url, { headers: HTTP_HEADERS, timeout: 20000 });
  return res.data?.docs || [];
}

function buildCoverUrl(coverId, isbn) {
  if (coverId) return `https://covers.openlibrary.org/b/id/${coverId}-L.jpg`;
  if (isbn && isbn[0]) return `https://covers.openlibrary.org/b/isbn/${isbn[0]}-L.jpg`;
  return null;
}

async function tryFetchIaText(iaId, filename) {
  const f = filename || `${iaId}_djvu.txt`;
  const url = `${IA_BASE}/download/${encodeURIComponent(iaId)}/${encodeURIComponent(f)}`;
  const res = await axios.get(url, { headers: HTTP_HEADERS, timeout: 25000, responseType: 'text', maxContentLength: 20 * 1024 * 1024 });
  const text = typeof res.data === 'string' ? res.data : String(res.data || '');
  if (text.length < 300) throw new Error('Text too short');
  return text.trim();
}

async function fetchIaTextWithFallback(iaId, filename) {
  try {
    return await tryFetchIaText(iaId, filename);
  } catch (_) {
    // Try metadata to discover _djvu.txt filename
    try {
      const meta = await axios.get(`${IA_BASE}/metadata/${encodeURIComponent(iaId)}/files`, { headers: HTTP_HEADERS, timeout: 10000 });
      const f = (meta.data?.result || []).find((x) => x.name && x.name.endsWith('_djvu.txt'));
      if (f) return await tryFetchIaText(iaId, f.name);
    } catch (__) {}
    return null;
  }
}

// ── Main seeder ───────────────────────────────────────────────────────────────

async function seedExpandedCatalog() {
  await mongoose.connect(MONGO_URI, { serverSelectionTimeoutMS: 10000 });
  console.log('Connected to MongoDB.');

  let inserted = 0, skipped = 0, errors = 0;
  const readableTitles = new Set(IA_READABLE_BOOKS.map((b) => b.title.toLowerCase()));

  // ── STEP 1: Seed IA-readable public-domain books ─────────────────────────
  console.log('\n━━━ Step 1: Seeding 15 IA-readable public-domain books ━━━');
  for (const entry of IA_READABLE_BOOKS) {
    try {
      // Check if already exists
      const existing = await Book.findOne({ title: new RegExp(`^${entry.title.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}$`, 'i') });
      if (existing && existing.cachedContent && existing.cachedContent.length > 500) {
        console.log(`  [SKIP] "${entry.title}" – already has cachedContent`);
        skipped++;
        continue;
      }

      // Fetch Open Library metadata
      const olRes = await axios.get(`${OL_SEARCH}?title=${encodeURIComponent(entry.title)}&limit=1&fields=title,author_name,cover_i,isbn,first_publish_year,subject,ia`, { headers: HTTP_HEADERS, timeout: 15000 });
      const doc = olRes.data?.docs?.[0] || {};

      const coverImage = buildCoverUrl(doc.cover_i, doc.isbn);
      const isbn = doc.isbn?.[0] || null;
      const iaId = entry.iaId;

      // Fetch IA text
      console.log(`  Fetching IA text for "${entry.title}" (${iaId})...`);
      const text = await fetchIaTextWithFallback(iaId, entry.iaFile);
      if (!text) {
        console.warn(`  [WARN] Could not fetch text for "${entry.title}", inserting without cachedContent`);
      }

      const bookData = {
        title: existing?.title || entry.title,
        authors: doc.author_name || [entry.author],
        isbn,
        coverImage: coverImage || existing?.coverImage,
        categories: [...new Set([...entry.genres, ...(doc.subject || []).slice(0, 5)])].slice(0, 8),
        publicationYear: doc.first_publish_year || null,
        description: `A classic public-domain work by ${entry.author}.`,
        iaId,
        cachedContent: text ? text.slice(0, 2_000_000) : undefined,
        totalCopies: existing?.totalCopies || 5,
        availableCopies: existing?.availableCopies || 5,
      };

      if (existing) {
        Object.assign(existing, bookData);
        await existing.save();
        console.log(`  [UPDATE] "${entry.title}" – text: ${text ? text.length + ' chars' : 'none'}`);
      } else {
        await new Book(bookData).save();
        console.log(`  [INSERT] "${entry.title}" – text: ${text ? text.length + ' chars' : 'none'}`);
        inserted++;
      }

      await delay(400);
    } catch (err) {
      console.error(`  [ERROR] "${entry.title}":`, err.message);
      errors++;
    }
  }

  // ── STEP 2: Seed ~120 genre books from Open Library ─────────────────────
  console.log('\n━━━ Step 2: Seeding ~120 genre books from Open Library ━━━');
  for (const { genre, q, limit } of GENRE_QUERIES) {
    console.log(`\n  Genre: ${genre} (query: "${q}")`);
    let genreInserted = 0;
    try {
      const docs = await fetchOLPage(q, limit + 10); // fetch extra to compensate dupes

      for (const doc of docs) {
        if (genreInserted >= limit) break;
        const title = doc.title?.trim();
        if (!title) continue;
        if (readableTitles.has(title.toLowerCase())) continue; // skip IA books (already seeded)

        const coverImage = buildCoverUrl(doc.cover_i, doc.isbn);
        if (!coverImage) continue; // skip books with no cover to keep UI clean

        try {
          const existing = await Book.findOne({ title: new RegExp(`^${title.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}$`, 'i') });
          if (existing) {
            // Update cover if it's a Gutenberg URL
            if (existing.coverImage?.includes('gutenberg')) {
              existing.coverImage = coverImage;
              await existing.save();
            }
            skipped++;
            continue;
          }

          const categories = [...new Set([genre, ...(doc.subject || []).slice(0, 6)])].slice(0, 8);
          const isbn = doc.isbn?.[0] || null;
          const iaId = doc.ia?.[0] || null;

          await new Book({
            title,
            authors: doc.author_name || ['Unknown Author'],
            isbn,
            coverImage,
            categories,
            publicationYear: doc.first_publish_year || null,
            description: `A ${genre.toLowerCase()} book. ${doc.subject?.[0] ? 'Subjects: ' + doc.subject.slice(0, 3).join(', ') + '.' : ''}`.trim(),
            iaId,
            totalCopies: Math.floor(Math.random() * 4) + 2,
            availableCopies: Math.floor(Math.random() * 4) + 1,
          }).save();

          genreInserted++;
          inserted++;
        } catch (saveErr) {
          if (saveErr.code !== 11000) errors++;
        }
      }
      console.log(`  Inserted ${genreInserted} new books for genre "${genre}"`);
    } catch (err) {
      console.error(`  [ERROR] Genre "${genre}":`, err.message);
      errors++;
    }
    await delay(600); // be kind to Open Library rate limits
  }

  // ── Summary ───────────────────────────────────────────────────────────────
  const totalBooks = await Book.countDocuments();
  const readableBooks = await Book.countDocuments({ cachedContent: { $exists: true, $ne: '' } });

  console.log('\n✅ Expanded catalog seeding complete!');
  console.log(`   New books inserted : ${inserted}`);
  console.log(`   Skipped (existing) : ${skipped}`);
  console.log(`   Errors             : ${errors}`);
  console.log(`   Total books in DB  : ${totalBooks}`);
  console.log(`   📖 Readable books  : ${readableBooks}`);

  await mongoose.disconnect();
  console.log('Disconnected from MongoDB.');
}

if (require.main === module) {
  seedExpandedCatalog().catch((e) => { console.error(e); process.exit(1); });
} else {
  module.exports = seedExpandedCatalog;
}
