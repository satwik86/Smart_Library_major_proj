const mongoose = require('mongoose');
const axios = require('axios');
const Book = require('../models/Book');
require('dotenv').config({ path: require('path').resolve(__dirname, '../.env') });

const OPEN_LIBRARY_SUBJECT_URL = 'https://openlibrary.org/subjects/';
const SUBJECTS = [
    'fiction', 'science', 'programming', 'business', 
    'fantasy', 'mystery', 'history', 'romance',
    'biography', 'philosophy', 'mathematics', 'psychology'
];
const LIMIT_PER_SUBJECT = 400;

async function delay(ms) {
    return new Promise(resolve => setTimeout(resolve, ms));
}

async function fetchBooksFromSubject(subject, offset = 0) {
    try {
        const url = `${OPEN_LIBRARY_SUBJECT_URL}${subject}.json?limit=${LIMIT_PER_SUBJECT}&offset=${offset}`;
        console.log(`  Fetching: ${url}`);
        const response = await axios.get(url, { timeout: 30000 });
        return response.data.works || [];
    } catch (error) {
        console.error(`  Error fetching subject ${subject} (offset ${offset}):`, error.message);
        return [];
    }
}

async function seedBooks() {
    try {
        console.log('Connecting to MongoDB...');
        await mongoose.connect(process.env.MONGO_URI || 'mongodb://localhost:27017/smart-library');
        console.log('Connected.');

        let totalInserted = 0;
        let totalSkipped = 0;

        for (const subject of SUBJECTS) {
            console.log(`\nFetching books for subject: "${subject}"...`);
            const works = await fetchBooksFromSubject(subject);
            
            let insertedCount = 0;
            let skippedCount = 0;

            for (const work of works) {
                try {
                    // Check if it already exists by openLibraryId
                    const existing = await Book.findOne({ openLibraryId: work.key });
                    if (existing) {
                        skippedCount++;
                        continue;
                    }

                    const title = work.title;
                    if (!title) continue;

                    const authors = work.authors ? work.authors.map(a => a.name).filter(Boolean) : ['Unknown'];
                    const coverId = work.cover_id;
                    const coverImage = coverId 
                        ? `https://covers.openlibrary.org/b/id/${coverId}-L.jpg` 
                        : null;
                    const publicationYear = work.first_publish_year || null;
                    
                    // Build categories from subject + any extra subjects from the work
                    const categories = [subject];
                    if (work.subject && Array.isArray(work.subject)) {
                        categories.push(...work.subject.slice(0, 3));
                    }

                    const totalCopies = Math.floor(Math.random() * 5) + 1;

                    const book = new Book({
                        title,
                        authors,
                        categories,
                        publicationYear,
                        coverImage,
                        openLibraryId: work.key,
                        description: work.description || `A ${subject} book titled "${title}" by ${authors.join(', ')}.`,
                        totalCopies,
                        availableCopies: totalCopies
                    });

                    await book.save();
                    insertedCount++;
                } catch (err) {
                    // Likely duplicate key error, skip
                    if (err.code !== 11000) {
                        console.error(`  Error inserting "${work.title}":`, err.message);
                    }
                }
            }

            totalInserted += insertedCount;
            totalSkipped += skippedCount;
            console.log(`  Inserted: ${insertedCount}, Skipped (existing): ${skippedCount}`);

            // Rate limiting - be nice to Open Library API
            await delay(1000);
        }

        const totalBooks = await Book.countDocuments();
        console.log(`\n✅ Seeding complete!`);
        console.log(`   New books inserted: ${totalInserted}`);
        console.log(`   Skipped (duplicates): ${totalSkipped}`);
        console.log(`   Total books in DB: ${totalBooks}`);
    } catch (error) {
        console.error('Seeding error:', error);
    } finally {
        await mongoose.disconnect();
        console.log('Disconnected from MongoDB.');
    }
}

if (require.main === module) {
    seedBooks();
} else {
    module.exports = seedBooks;
}
