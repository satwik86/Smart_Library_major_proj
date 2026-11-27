const mongoose = require('mongoose');
const User = require('../models/User');
const Book = require('../models/Book');
const UserInteraction = require('../models/UserInteraction');
require('dotenv').config({ path: require('path').resolve(__dirname, '../.env') });

/**
 * SYNTHETIC / DEMO DATA
 * This script creates demo users and fake interactions for ML training.
 * All data generated here is explicitly synthetic and for demonstration purposes only.
 */

const GROUPS = [
    { name: 'Fantasy Fans', interests: ['fantasy'], prefix: 'fantasy' },
    { name: 'Tech Nerds', interests: ['programming', 'mathematics'], prefix: 'tech' },
    { name: 'Business Minds', interests: ['business'], prefix: 'business' },
    { name: 'Mystery Lovers', interests: ['mystery'], prefix: 'mystery' },
    { name: 'History Buffs', interests: ['history', 'biography'], prefix: 'history' },
    { name: 'Science Readers', interests: ['science', 'philosophy'], prefix: 'science' }
];

const USERS_PER_GROUP = 8;

const INTERACTION_WEIGHTS = {
    'VIEW': 1,
    'VIEWED': 1,
    'WISHLIST': 2,
    'READING': 3,
    'COMPLETED': 4,
    'RATE': 5
};

async function seedInteractions() {
    try {
        console.log('Connecting to MongoDB...');
        await mongoose.connect(process.env.MONGO_URI || 'mongodb://localhost:27017/smart-library');
        console.log('Connected.');

        // Check if we have books
        const bookCount = await Book.countDocuments();
        if (bookCount === 0) {
            console.error('❌ No books found! Run seedBooks.js first.');
            return;
        }
        console.log(`Found ${bookCount} books in database.`);

        console.log('\nCreating synthetic demo users...');
        const userEntries = [];
        
        for (const group of GROUPS) {
            for (let i = 1; i <= USERS_PER_GROUP; i++) {
                const name = `Demo ${group.name} ${i}`;
                const email = `${group.prefix}_demo_${i}@demo.com`;
                
                let user = await User.findOne({ email });
                if (!user) {
                    user = new User({
                        name,
                        email,
                        password: 'password123', // Will be hashed by User model pre-save hook
                        role: 'USER',
                        interests: group.interests
                    });
                    await user.save();
                    console.log(`  Created user: ${email}`);
                } else {
                    console.log(`  User exists: ${email}`);
                }
                userEntries.push({ user, group });
            }
        }
        console.log(`Total demo users: ${userEntries.length}`);

        console.log('\nGenerating synthetic interactions...');
        let totalInteractions = 0;

        for (const { user, group } of userEntries) {
            // Find books matching the user's primary interests (strong signal)
            const preferredBooks = await Book.find({ 
                categories: { $in: group.interests } 
            }).limit(30);
            
            // Find some random books outside interests (weak signal)
            const randomBooks = await Book.find({ 
                categories: { $nin: group.interests } 
            }).limit(5);

            const booksToInteract = [...preferredBooks, ...randomBooks];

            for (const book of booksToInteract) {
                const isPreferred = group.interests.some(i => 
                    book.categories.map(c => c.toLowerCase()).includes(i.toLowerCase())
                );
                
                // Preferred books get more and stronger interactions
                const rand = Math.random();
                let types = ['VIEW'];

                if (isPreferred) {
                    if (rand > 0.2) types.push('WISHLIST');
                    if (rand > 0.4) types.push('READING');
                    if (rand > 0.7) types.push('COMPLETED');
                    if (rand > 0.5) types.push('RATE');
                } else {
                    if (rand > 0.7) types.push('WISHLIST');
                    if (rand > 0.9) types.push('READING');
                }

                for (const type of types) {
                    const existing = await UserInteraction.findOne({
                        user: user._id,
                        book: book._id,
                        interactionType: type
                    });

                    if (!existing) {
                        const interaction = new UserInteraction({
                            user: user._id,
                            book: book._id,
                            interactionType: type,
                            weight: INTERACTION_WEIGHTS[type]
                        });

                        if (type === 'RATE') {
                            interaction.rating = isPreferred 
                                ? Math.floor(Math.random() * 2) + 4  // 4 or 5
                                : Math.floor(Math.random() * 3) + 2; // 2, 3, or 4
                        }

                        await interaction.save();
                        totalInteractions++;
                    }
                }
            }
        }

        const totalInteractionCount = await UserInteraction.countDocuments();
        console.log(`\n✅ Seeding interactions complete!`);
        console.log(`   New interactions created: ${totalInteractions}`);
        console.log(`   Total interactions in DB: ${totalInteractionCount}`);
        console.log(`\n📝 Demo login credentials:`);
        console.log(`   Email: fantasy_demo_1@demo.com`);
        console.log(`   Password: password123`);
        console.log(`   (Replace "fantasy" with: tech, business, mystery, history, science)`);

    } catch (error) {
        console.error('Seeding interactions error:', error);
    } finally {
        await mongoose.disconnect();
        console.log('Disconnected from MongoDB.');
    }
}

if (require.main === module) {
    seedInteractions();
} else {
    module.exports = seedInteractions;
}
