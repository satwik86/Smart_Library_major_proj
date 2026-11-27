const mongoose = require('mongoose');
require('dotenv').config({ path: require('path').resolve(__dirname, '../.env') });
const seedBooks = require('./seedBooks');
const seedInteractions = require('./seedInteractions');

async function setupData() {
    const args = process.argv.slice(2);
    const shouldClear = args.includes('--clear');

    console.log('╔══════════════════════════════════════╗');
    console.log('║     Smart Library - Data Setup        ║');
    console.log('╚══════════════════════════════════════╝\n');

    if (shouldClear) {
        console.log('⚠️  --clear flag detected. Clearing existing data...');
        await mongoose.connect(process.env.MONGO_URI || 'mongodb://localhost:27017/smart-library');
        await mongoose.connection.collection('books').deleteMany({});
        await mongoose.connection.collection('users').deleteMany({});
        await mongoose.connection.collection('userinteractions').deleteMany({});
        await mongoose.disconnect();
        console.log('✅ Collections cleared.\n');
    } else {
        console.log('ℹ️  Running in additive mode (use --clear to wipe data first).\n');
    }

    console.log('━━━ Step 1: Seeding Books from Open Library ━━━');
    await seedBooks();

    console.log('\n━━━ Step 2: Seeding Demo Users & Interactions ━━━');
    await seedInteractions();

    console.log('\n╔══════════════════════════════════════╗');
    console.log('║     ✅ Setup Complete!                ║');
    console.log('║                                      ║');
    console.log('║  Next: npm run train-models           ║');
    console.log('╚══════════════════════════════════════╝');
}

setupData().catch(err => {
    console.error('Setup failed:', err);
    process.exit(1);
});
