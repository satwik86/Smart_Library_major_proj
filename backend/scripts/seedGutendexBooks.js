const mongoose = require('mongoose');
const Book = require('../models/Book');
const { enrichWithOpenLibrary } = require('../services/gutendexService');
require('dotenv').config({ path: require('path').resolve(__dirname, '../.env') });

// Curated list of iconic Project Gutenberg classics
const CLASSIC_GUTENBERG_BOOKS = [
  {
    id: 84,
    title: "Frankenstein; Or, The Modern Prometheus",
    authors: [{ name: "Shelley, Mary Wollstonecraft" }],
    subjects: ["Gothic fiction", "Horror tales", "Science fiction", "Monsters -- Fiction"],
    formats: {
      "text/html": "https://www.gutenberg.org/ebooks/84.html.images",
      "text/plain; charset=utf-8": "https://www.gutenberg.org/cache/epub/84/pg84.txt",
      "application/epub+zip": "https://www.gutenberg.org/ebooks/84.epub3.images",
      "image/jpeg": "https://www.gutenberg.org/cache/epub/84/pg84.cover.medium.jpg"
    }
  },
  {
    id: 1342,
    title: "Pride and Prejudice",
    authors: [{ name: "Austen, Jane" }],
    subjects: ["Romance fiction", "Social classes -- Fiction", "England -- Social life and customs -- Fiction"],
    formats: {
      "text/html": "https://www.gutenberg.org/ebooks/1342.html.images",
      "text/plain; charset=utf-8": "https://www.gutenberg.org/cache/epub/1342/pg1342.txt",
      "application/epub+zip": "https://www.gutenberg.org/ebooks/1342.epub3.images",
      "image/jpeg": "https://www.gutenberg.org/cache/epub/1342/pg1342.cover.medium.jpg"
    }
  },
  {
    id: 11,
    title: "Alice's Adventures in Wonderland",
    authors: [{ name: "Carroll, Lewis" }],
    subjects: ["Fantasy fiction", "Children's stories", "Nonsense literature"],
    formats: {
      "text/html": "https://www.gutenberg.org/ebooks/11.html.images",
      "text/plain; charset=utf-8": "https://www.gutenberg.org/cache/epub/11/pg11.txt",
      "application/epub+zip": "https://www.gutenberg.org/ebooks/11.epub3.images",
      "image/jpeg": "https://www.gutenberg.org/cache/epub/11/pg11.cover.medium.jpg"
    }
  },
  {
    id: 1661,
    title: "The Adventures of Sherlock Holmes",
    authors: [{ name: "Doyle, Arthur Conan" }],
    subjects: ["Detective and mystery stories", "Sherlock Holmes (Fictitious character) -- Fiction", "Crime"],
    formats: {
      "text/html": "https://www.gutenberg.org/ebooks/1661.html.images",
      "text/plain; charset=utf-8": "https://www.gutenberg.org/cache/epub/1661/pg1661.txt",
      "application/epub+zip": "https://www.gutenberg.org/ebooks/1661.epub3.images",
      "image/jpeg": "https://www.gutenberg.org/cache/epub/1661/pg1661.cover.medium.jpg"
    }
  },
  {
    id: 345,
    title: "Dracula",
    authors: [{ name: "Stoker, Bram" }],
    subjects: ["Gothic fiction", "Horror tales", "Vampires -- Fiction", "Transylvania -- Fiction"],
    formats: {
      "text/html": "https://www.gutenberg.org/ebooks/345.html.images",
      "text/plain; charset=utf-8": "https://www.gutenberg.org/cache/epub/345/pg345.txt",
      "application/epub+zip": "https://www.gutenberg.org/ebooks/345.epub3.images",
      "image/jpeg": "https://www.gutenberg.org/cache/epub/345/pg345.cover.medium.jpg"
    }
  },
  {
    id: 174,
    title: "The Picture of Dorian Gray",
    authors: [{ name: "Wilde, Oscar" }],
    subjects: ["Philosophical fiction", "Supernatural -- Fiction", "London -- Fiction"],
    formats: {
      "text/html": "https://www.gutenberg.org/ebooks/174.html.images",
      "text/plain; charset=utf-8": "https://www.gutenberg.org/cache/epub/174/pg174.txt",
      "application/epub+zip": "https://www.gutenberg.org/ebooks/174.epub3.images",
      "image/jpeg": "https://www.gutenberg.org/cache/epub/174/pg174.cover.medium.jpg"
    }
  },
  {
    id: 64317,
    title: "The Great Gatsby",
    authors: [{ name: "Fitzgerald, F. Scott" }],
    subjects: ["American fiction", "Jazz Age -- Fiction", "Rich people -- Fiction"],
    formats: {
      "text/html": "https://www.gutenberg.org/ebooks/64317.html.images",
      "text/plain; charset=utf-8": "https://www.gutenberg.org/cache/epub/64317/pg64317.txt",
      "application/epub+zip": "https://www.gutenberg.org/ebooks/64317.epub3.images",
      "image/jpeg": "https://www.gutenberg.org/cache/epub/64317/pg64317.cover.medium.jpg"
    }
  },
  {
    id: 98,
    title: "A Tale of Two Cities",
    authors: [{ name: "Dickens, Charles" }],
    subjects: ["Historical fiction", "French Revolution -- Fiction", "London and Paris -- Fiction"],
    formats: {
      "text/html": "https://www.gutenberg.org/ebooks/98.html.images",
      "text/plain; charset=utf-8": "https://www.gutenberg.org/cache/epub/98/pg98.txt",
      "application/epub+zip": "https://www.gutenberg.org/ebooks/98.epub3.images",
      "image/jpeg": "https://www.gutenberg.org/cache/epub/98/pg98.cover.medium.jpg"
    }
  },
  {
    id: 2701,
    title: "Moby Dick; Or, The Whale",
    authors: [{ name: "Melville, Herman" }],
    subjects: ["Adventure fiction", "Sea stories", "Whaling -- Fiction", "Ahab, Captain -- Fiction"],
    formats: {
      "text/html": "https://www.gutenberg.org/ebooks/2701.html.images",
      "text/plain; charset=utf-8": "https://www.gutenberg.org/cache/epub/2701/pg2701.txt",
      "application/epub+zip": "https://www.gutenberg.org/ebooks/2701.epub3.images",
      "image/jpeg": "https://www.gutenberg.org/cache/epub/2701/pg2701.cover.medium.jpg"
    }
  },
  {
    id: 35,
    title: "The Time Machine",
    authors: [{ name: "Wells, H. G." }],
    subjects: ["Science fiction", "Time travel -- Fiction", "Dystopian fiction"],
    formats: {
      "text/html": "https://www.gutenberg.org/ebooks/35.html.images",
      "text/plain; charset=utf-8": "https://www.gutenberg.org/cache/epub/35/pg35.txt",
      "application/epub+zip": "https://www.gutenberg.org/ebooks/35.epub3.images",
      "image/jpeg": "https://www.gutenberg.org/cache/epub/35/pg35.cover.medium.jpg"
    }
  },
  {
    id: 43,
    title: "The Strange Case of Dr. Jekyll and Mr. Hyde",
    authors: [{ name: "Stevenson, Robert Louis" }],
    subjects: ["Horror tales", "Science fiction", "Multiple personality -- Fiction"],
    formats: {
      "text/html": "https://www.gutenberg.org/ebooks/43.html.images",
      "text/plain; charset=utf-8": "https://www.gutenberg.org/cache/epub/43/pg43.txt",
      "application/epub+zip": "https://www.gutenberg.org/ebooks/43.epub3.images",
      "image/jpeg": "https://www.gutenberg.org/cache/epub/43/pg43.cover.medium.jpg"
    }
  },
  {
    id: 5200,
    title: "Metamorphosis",
    authors: [{ name: "Kafka, Franz" }],
    subjects: ["Psychological fiction", "Absurdist fiction", "Transformation -- Fiction"],
    formats: {
      "text/html": "https://www.gutenberg.org/ebooks/5200.html.images",
      "text/plain; charset=utf-8": "https://www.gutenberg.org/cache/epub/5200/pg5200.txt",
      "application/epub+zip": "https://www.gutenberg.org/ebooks/5200.epub3.images",
      "image/jpeg": "https://www.gutenberg.org/cache/epub/5200/pg5200.cover.medium.jpg"
    }
  },
  {
    id: 1260,
    title: "Jane Eyre: An Autobiography",
    authors: [{ name: "Brontë, Charlotte" }],
    subjects: ["Gothic fiction", "Romance fiction", "Governesses -- Fiction", "Orphans -- Fiction"],
    formats: {
      "text/html": "https://www.gutenberg.org/ebooks/1260.html.images",
      "text/plain; charset=utf-8": "https://www.gutenberg.org/cache/epub/1260/pg1260.txt",
      "application/epub+zip": "https://www.gutenberg.org/ebooks/1260.epub3.images",
      "image/jpeg": "https://www.gutenberg.org/cache/epub/1260/pg1260.cover.medium.jpg"
    }
  },
  {
    id: 768,
    title: "Wuthering Heights",
    authors: [{ name: "Brontë, Emily" }],
    subjects: ["Gothic fiction", "Tragedy", "Revenge -- Fiction", "Yorkshire (England) -- Fiction"],
    formats: {
      "text/html": "https://www.gutenberg.org/ebooks/768.html.images",
      "text/plain; charset=utf-8": "https://www.gutenberg.org/cache/epub/768/pg768.txt",
      "application/epub+zip": "https://www.gutenberg.org/ebooks/768.epub3.images",
      "image/jpeg": "https://www.gutenberg.org/cache/epub/768/pg768.cover.medium.jpg"
    }
  },
  {
    id: 2591,
    title: "Grimms' Fairy Tales",
    authors: [{ name: "Grimm, Jacob" }, { name: "Grimm, Wilhelm" }],
    subjects: ["Fairy tales", "Folklore -- Germany", "Fantasy"],
    formats: {
      "text/html": "https://www.gutenberg.org/ebooks/2591.html.images",
      "text/plain; charset=utf-8": "https://www.gutenberg.org/cache/epub/2591/pg2591.txt",
      "application/epub+zip": "https://www.gutenberg.org/ebooks/2591.epub3.images",
      "image/jpeg": "https://www.gutenberg.org/cache/epub/2591/pg2591.cover.medium.jpg"
    }
  },
  {
    id: 1513,
    title: "Romeo and Juliet",
    authors: [{ name: "Shakespeare, William" }],
    subjects: ["Tragedy", "Drama", "Conflict of generations -- Drama", "Verona (Italy) -- Drama"],
    formats: {
      "text/html": "https://www.gutenberg.org/ebooks/1513.html.images",
      "text/plain; charset=utf-8": "https://www.gutenberg.org/cache/epub/1513/pg1513.txt",
      "application/epub+zip": "https://www.gutenberg.org/ebooks/1513.epub3.images",
      "image/jpeg": "https://www.gutenberg.org/cache/epub/1513/pg1513.cover.medium.jpg"
    }
  },
  {
    id: 1727,
    title: "The Odyssey",
    authors: [{ name: "Homer" }],
    subjects: ["Epic poetry, Greek", "Odysseus, King of Ithaca (Mythological character)"],
    formats: {
      "text/html": "https://www.gutenberg.org/ebooks/1727.html.images",
      "text/plain; charset=utf-8": "https://www.gutenberg.org/cache/epub/1727/pg1727.txt",
      "application/epub+zip": "https://www.gutenberg.org/ebooks/1727.epub3.images",
      "image/jpeg": "https://www.gutenberg.org/cache/epub/1727/pg1727.cover.medium.jpg"
    }
  },
  {
    id: 74,
    title: "The Adventures of Tom Sawyer",
    authors: [{ name: "Twain, Mark" }],
    subjects: ["Adventure stories", "Boys -- Fiction", "Mississippi River -- Fiction"],
    formats: {
      "text/html": "https://www.gutenberg.org/ebooks/74.html.images",
      "text/plain; charset=utf-8": "https://www.gutenberg.org/cache/epub/74/pg74.txt",
      "application/epub+zip": "https://www.gutenberg.org/ebooks/74.epub3.images",
      "image/jpeg": "https://www.gutenberg.org/cache/epub/74/pg74.cover.medium.jpg"
    }
  },
  {
    id: 76,
    title: "Adventures of Huckleberry Finn",
    authors: [{ name: "Twain, Mark" }],
    subjects: ["Adventure stories", "Fugitive slaves -- Fiction", "Race relations -- Fiction"],
    formats: {
      "text/html": "https://www.gutenberg.org/ebooks/76.html.images",
      "text/plain; charset=utf-8": "https://www.gutenberg.org/cache/epub/76/pg76.txt",
      "application/epub+zip": "https://www.gutenberg.org/ebooks/76.epub3.images",
      "image/jpeg": "https://www.gutenberg.org/cache/epub/76/pg76.cover.medium.jpg"
    }
  },
  {
    id: 1184,
    title: "The Count of Monte Cristo",
    authors: [{ name: "Dumas, Alexandre" }],
    subjects: ["Historical fiction", "Adventure fiction", "Revenge -- Fiction", "Prisoners -- Fiction"],
    formats: {
      "text/html": "https://www.gutenberg.org/ebooks/1184.html.images",
      "text/plain; charset=utf-8": "https://www.gutenberg.org/cache/epub/1184/pg1184.txt",
      "application/epub+zip": "https://www.gutenberg.org/ebooks/1184.epub3.images",
      "image/jpeg": "https://www.gutenberg.org/cache/epub/1184/pg1184.cover.medium.jpg"
    }
  },
  {
    id: 514,
    title: "Little Women",
    authors: [{ name: "Alcott, Louisa May" }],
    subjects: ["Family life -- Fiction", "Sisters -- Fiction", "New England -- Fiction"],
    formats: {
      "text/html": "https://www.gutenberg.org/ebooks/514.html.images",
      "text/plain; charset=utf-8": "https://www.gutenberg.org/cache/epub/514/pg514.txt",
      "application/epub+zip": "https://www.gutenberg.org/ebooks/514.epub3.images",
      "image/jpeg": "https://www.gutenberg.org/cache/epub/514/pg514.cover.medium.jpg"
    }
  },
  {
    id: 16,
    title: "Peter Pan",
    authors: [{ name: "Barrie, J. M." }],
    subjects: ["Fantasy fiction", "Neverland (Imaginary place) -- Fiction", "Pirates -- Fiction"],
    formats: {
      "text/html": "https://www.gutenberg.org/ebooks/16.html.images",
      "text/plain; charset=utf-8": "https://www.gutenberg.org/cache/epub/16/pg16.txt",
      "application/epub+zip": "https://www.gutenberg.org/ebooks/16.epub3.images",
      "image/jpeg": "https://www.gutenberg.org/cache/epub/16/pg16.cover.medium.jpg"
    }
  },
  {
    id: 1952,
    title: "The Yellow Wallpaper",
    authors: [{ name: "Gilman, Charlotte Perkins" }],
    subjects: ["Feminist fiction", "Psychological fiction", "Mental illness -- Fiction"],
    formats: {
      "text/html": "https://www.gutenberg.org/ebooks/1952.html.images",
      "text/plain; charset=utf-8": "https://www.gutenberg.org/cache/epub/1952/pg1952.txt",
      "application/epub+zip": "https://www.gutenberg.org/ebooks/1952.epub3.images",
      "image/jpeg": "https://www.gutenberg.org/cache/epub/1952/pg1952.cover.medium.jpg"
    }
  },
  {
    id: 219,
    title: "Heart of Darkness",
    authors: [{ name: "Conrad, Joseph" }],
    subjects: ["Psychological fiction", "Imperialism -- Fiction", "Africa -- Fiction"],
    formats: {
      "text/html": "https://www.gutenberg.org/ebooks/219.html.images",
      "text/plain; charset=utf-8": "https://www.gutenberg.org/cache/epub/219/pg219.txt",
      "application/epub+zip": "https://www.gutenberg.org/ebooks/219.epub3.images",
      "image/jpeg": "https://www.gutenberg.org/cache/epub/219/pg219.cover.medium.jpg"
    }
  }
];

async function seedGutendexBooks() {
  try {
    console.log('Connecting to MongoDB...');
    await mongoose.connect(process.env.MONGO_URI);
    console.log('Connected to MongoDB successfully.');

    let inserted = 0;
    let updated = 0;

    for (const gBook of CLASSIC_GUTENBERG_BOOKS) {
      console.log(`Processing Gutenberg ID ${gBook.id}: "${gBook.title}"...`);
      const enriched = await enrichWithOpenLibrary(gBook);

      // Check if book exists by gutenbergId, openLibraryId, or title
      const orConditions = [
        { gutenbergId: enriched.gutenbergId }
      ];
      if (enriched.openLibraryId) {
        orConditions.push({ openLibraryId: enriched.openLibraryId });
      }
      orConditions.push({ title: new RegExp(`^${enriched.title.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}$`, 'i') });

      let existingBook = await Book.findOne({ $or: orConditions });

      if (existingBook) {
        // Update with reading links, gutenbergId, and high-res cover
        existingBook.gutenbergId = enriched.gutenbergId;
        existingBook.readLink = enriched.readLink;
        existingBook.contentUrl = enriched.contentUrl;
        existingBook.downloadFormats = enriched.downloadFormats;
        if (!existingBook.coverImage || existingBook.coverImage.includes('No Cover')) {
          existingBook.coverImage = enriched.coverImage;
        }
        await existingBook.save();
        console.log(`  Updated existing book: "${existingBook.title}" with readLink`);
        updated++;
      } else {
        // Create new book
        const newBook = new Book(enriched);
        await newBook.save();
        console.log(`  Inserted new book: "${newBook.title}"`);
        inserted++;
      }
    }

    const totalBooks = await Book.countDocuments();
    const readableBooks = await Book.countDocuments({ contentUrl: { $exists: true, $ne: null } });

    console.log('\n✅ Gutendex Seeding Complete!');
    console.log(`   New books inserted: ${inserted}`);
    console.log(`   Existing books updated: ${updated}`);
    console.log(`   Total books in DB: ${totalBooks}`);
    console.log(`   Readable books in DB: ${readableBooks}`);
  } catch (err) {
    console.error('Seeding error:', err);
  } finally {
    await mongoose.disconnect();
    console.log('Disconnected from MongoDB.');
  }
}

if (require.main === module) {
  seedGutendexBooks();
} else {
  module.exports = seedGutendexBooks;
}
