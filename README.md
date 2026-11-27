# AI-Enhanced Digital Library — MERN + Gemini AI + LightFM ML System

A full-stack digital library and reading platform with public domain literature, Google Gemini AI study tools, and LightFM hybrid machine learning recommendations.

**Stack:** React (Vite) · Node.js/Express · MongoDB · Python/FastAPI · Google Gemini API · LightFM

---

## Features

### Digital Library & Reading Experience
- **Public Domain Classics** — Curated full-text reading directly in the app powered by Project Gutenberg & Gutendex
- **Open Library Covers & Metadata** — High-resolution cover artwork, descriptions, and categories
- **In-App Reader** — Distraction-free typography with custom font sizing, serif/sans toggle, and external Gutenberg reader access
- **Personal Reading Shelves** — Three distinct visual sections: *Currently Reading*, *My Wishlist*, and *Finished Books*
- **Event-Driven Telemetry** — Fine-grained telemetry tracking reading milestones (`VIEWED`, `WISHLIST`, `READING`, `COMPLETED`, `RATE`)

### Gemini AI Layer (`@google/genai`)
- **Semantic Search** — Natural language intent search translating query semantics into database filters
- **Instant Spoiler-Free Summaries** — Hook line, atmospheric reading vibe, key themes, and scholarly overview based on chapter text
- **Auto-Quizzes** — 5-question multiple choice reading comprehension quizzes with instant grading and explanations

### ML Recommendation Engine (LightFM)
- **Hybrid Recommendation (LightFM)** — Collaborative user telemetry combined with content-based book metadata tags
- **Implicit Telemetry Sparse Matrix** — Weighted matrix: `VIEWED`=1, `WISHLIST`=2, `READING`=3, `COMPLETED`=4, `RATE`=5
- **WARP Ranking Loss** — Weighted Approximate-Rank Pairwise loss maximizing top-N recommendation precision
- **Cold-Start Handling** — Seamless fallback using content feature tags and popularity for new readers

---

## Architecture

```
React (Vite) + Tailwind CSS
    ↓
Node.js + Express (API Gateway & Gemini AI Client)
    ↓
MongoDB Atlas (Books + Enriched Telemetry)
    ↓
Python FastAPI (ML Service)
    ↓
LightFM Hybrid Engine (Collaborative Interactions + Item Feature Tags)
```

---

## Data

| Data | Source | Type |
|------|--------|------|
| Book metadata | Open Library API | Real public data |
| Book covers | Open Library Covers API | Real cover images |
| Demo users | `seedInteractions.js` | **Synthetic / Demo Data** |
| User interactions | `seedInteractions.js` | **Synthetic / Demo Data** |

> **Note:** Demo users and interactions are explicitly synthetic, created for ML training demonstration purposes. They are NOT real student data.

---

## Setup Instructions

### Prerequisites
- Node.js (v18+)
- Python (3.9+)
- MongoDB (running locally or Atlas connection string in `.env`)

### 1. Clone & Install

```bash
# Backend
cd backend
npm install

# Frontend
cd ../frontend
npm install

# ML Service
cd ../ml-service
pip install -r requirements.txt
```

### 2. Configure Environment

Copy `.env.example` to `.env` in the root and `backend/` directories. Set your MongoDB URI.

### 3. Start MongoDB

Make sure MongoDB is running (locally or via Atlas).

### 4. Seed Data

```bash
cd backend
npm run setup-data
```

This will:
1. Fetch ~2,000–5,000 real books from Open Library
2. Create demo users across 6 interest groups
3. Generate synthetic interactions (VIEW, BORROW, WISHLIST, RATE)

Use `npm run setup-data -- --clear` to wipe existing data first.

### 5. Start Backend

```bash
cd backend
npm start
```

Backend runs on `http://localhost:5000`.

### 6. Start ML Service

```bash
cd ml-service
uvicorn app.main:app --reload --port 8000
```

ML service runs on `http://localhost:8000`.

### 7. Train ML Models

```bash
cd backend
npm run train-models
```

This triggers the Python FastAPI training endpoints:
1. Trains Content-Based model (TF-IDF + Cosine Similarity)
2. Trains Collaborative model (User-User Cosine Similarity)
3. Runs evaluation (Precision@K, Recall@K, F1@K)

### 8. Start Frontend

```bash
cd frontend
npm run dev
```

Frontend runs on `http://localhost:5173`.

---

## Demo Login

```
Email:    fantasy_demo_1@demo.com
Password: password123
```

Replace `fantasy` with: `tech`, `business`, `mystery`, `history`, `science`

Each demo user group has different reading preferences, resulting in different recommendations.

---

## ML Details

### Content-Based Filtering
- Combines book title, authors, categories, and description into a single text field
- Applies TF-IDF vectorization
- Computes pairwise Cosine Similarity
- Returns top-N similar books for any given book

### Collaborative Filtering
- Builds a User-Item interaction matrix from VIEW/BORROW/WISHLIST/RATE events
- Computes User-User Cosine Similarity
- Predicts scores for unseen books based on similar users' interactions
- Excludes already-interacted books from recommendations

### Hybrid Recommendation
- Combines Collaborative scores (weighted 50%)
- Returns ranked list of recommended books per user
- Falls back to popular books for users with no interaction history

### Evaluation
- 80/20 train/test split on interaction data
- Precision@K: fraction of recommended items that are relevant
- Recall@K: fraction of relevant items that are recommended
- F1@K: harmonic mean of Precision and Recall

---

## API Endpoints

| Method | Endpoint | Description |
|--------|----------|-------------|
| GET | `/api/books` | List books (paginated) |
| GET | `/api/books/:id` | Book details |
| GET | `/api/search?q=<query>` | Search books |
| POST | `/api/auth/login` | Login |
| POST | `/api/auth/register` | Register |
| POST | `/api/interactions` | Record interaction |
| GET | `/api/recommendations/similar/:bookId` | Similar books (Content-Based) |
| GET | `/api/recommendations/user/:userId` | User recommendations (Hybrid) |
| GET | `/api/analytics/stats` | DB statistics |
| GET | `/health` | Backend health check |

### ML Service (FastAPI)

| Method | Endpoint | Description |
|--------|----------|-------------|
| POST | `/train/content` | Train content-based model |
| POST | `/train/collaborative` | Train collaborative model |
| GET | `/recommend/similar/:bookId` | Content-based recommendations |
| GET | `/recommend/collaborative/:userId` | Collaborative recommendations |
| GET | `/recommend/hybrid/:userId` | Hybrid recommendations |
| GET | `/metrics` | ML evaluation metrics |
| GET | `/health` | ML service health check |

---

## Project Structure

```
smart-library/
├── backend/
│   ├── controllers/        # Route handlers
│   ├── models/             # Mongoose schemas (Book, User, UserInteraction, BorrowTransaction)
│   ├── routes/             # Express routes
│   ├── scripts/
│   │   ├── seedBooks.js        # Fetch books from Open Library
│   │   ├── seedInteractions.js # Generate synthetic demo data
│   │   ├── setupData.js        # Master setup script
│   │   └── trainModels.js      # Trigger ML training via HTTP
│   └── index.js            # Express entry point
├── frontend/
│   ├── src/
│   │   ├── api/            # Axios API clients
│   │   ├── components/     # Shared components
│   │   ├── context/        # Auth context
│   │   └── pages/          # React pages
│   └── index.html
├── ml-service/
│   ├── app/
│   │   ├── main.py         # FastAPI entry point
│   │   └── services/
│   │       ├── content_based.py    # TF-IDF + Cosine Similarity
│   │       ├── collaborative.py   # User-User Cosine Similarity
│   │       ├── hybrid.py          # Hybrid recommender
│   │       └── metrics.py         # Precision@K, Recall@K, F1@K
│   └── requirements.txt
└── README.md
```
