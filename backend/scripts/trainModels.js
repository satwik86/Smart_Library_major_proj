/**
 * trainModels.js
 * 
 * This Node.js script triggers the Python FastAPI ML training endpoints via HTTP.
 * Models train INSIDE Python/FastAPI, NOT inside Node.js.
 * The Express backend must be running (to serve data) and the FastAPI ML service must be running.
 */

const axios = require('axios');
require('dotenv').config({ path: require('path').resolve(__dirname, '../.env') });

const ML_SERVICE_URL = process.env.ML_SERVICE_URL || 'http://localhost:8000';
const BACKEND_URL = `http://localhost:${process.env.PORT || 5000}`;

async function trainModels() {
    console.log('╔══════════════════════════════════════╗');
    console.log('║     Smart Library - Train ML Models   ║');
    console.log('╚══════════════════════════════════════╝\n');
    console.log(`ML Service: ${ML_SERVICE_URL}`);
    console.log(`Backend:    ${BACKEND_URL}\n`);

    // 1. Check ML service health
    console.log('Checking ML service health...');
    try {
        const health = await axios.get(`${ML_SERVICE_URL}/health`, { timeout: 5000 });
        console.log(`✅ ML Service: ${health.data.status}\n`);
    } catch (err) {
        console.error('❌ ML Service is not running!');
        console.error('   Start it with: cd ml-service && uvicorn app.main:app --reload --port 8000');
        process.exit(1);
    }

    // 2. Check Express backend health
    console.log('Checking Express backend...');
    try {
        const health = await axios.get(`${BACKEND_URL}/health`, { timeout: 5000 });
        console.log(`✅ Backend: ${health.data.status}\n`);
    } catch (err) {
        console.error('❌ Express backend is not running!');
        console.error('   Start it with: cd backend && npm start');
        process.exit(1);
    }

    // 3. Train LightFM Hybrid Model (Interaction Weights + Item Features with WARP Loss)
    console.log('━━━ Training LightFM Hybrid Model (Interaction Matrix + Book Features) ━━━');
    try {
        const lightfmRes = await axios.post(`${ML_SERVICE_URL}/train/lightfm`, {
            datasetVersion: 'latest',
            interactionsUrl: `${BACKEND_URL}/api/internal/dataset/interactions`,
            booksUrl: `${BACKEND_URL}/api/internal/dataset/books`
        }, { timeout: 180000 });
        console.log('✅ LightFM Hybrid model trained successfully:');
        console.log(JSON.stringify(lightfmRes.data, null, 2));
    } catch (err) {
        console.error('❌ LightFM model training failed:', err.response?.data || err.message);
    }

    // 5. Get metrics
    console.log('\n━━━ ML Evaluation Metrics ━━━');
    try {
        const metricsRes = await axios.get(`${ML_SERVICE_URL}/metrics`);
        console.log(JSON.stringify(metricsRes.data, null, 2));
    } catch (err) {
        console.error('Could not fetch metrics:', err.message);
    }

    console.log('\n✅ Training pipeline complete!');
}

trainModels().catch(err => {
    console.error('Training error:', err.message);
    process.exit(1);
});
