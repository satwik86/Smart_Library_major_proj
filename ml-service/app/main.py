from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel
from typing import List, Optional, Dict, Any
import requests
import numpy as np

from app.services.lightfm_service import lightfm_service
from app.services.hybrid import hybrid_recommender
from app.services.metrics import metrics_calculator
from app.services.data_prep import data_prep

app = FastAPI(title="Smart Library ML Service (LightFM Hybrid)")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Pydantic models
class TrainRequest(BaseModel):
    datasetVersion: Optional[str] = "latest"
    fetchUrl: Optional[str] = None
    booksUrl: Optional[str] = None
    interactionsUrl: Optional[str] = None

class RecommendationItem(BaseModel):
    bookId: str
    score: float
    reason: str

class InvalidateRequest(BaseModel):
    userId: str
    bookId: Optional[str] = None
    interactionType: Optional[str] = "READING"

class RecommendationResponse(BaseModel):
    bookId: Optional[str] = None
    userId: Optional[str] = None
    recommendations: List[RecommendationItem]

@app.get("/health")
def health_check():
    return {
        "status": "ok",
        "service": "ml-service",
        "engine": "LightFM Hybrid Recommender",
        "isTrained": lightfm_service.is_trained
    }

# ── LightFM Hybrid Training Endpoint ─────────────────────────
@app.post("/train/lightfm")
def train_lightfm(req: TrainRequest):
    try:
        # Determine URLs
        interactions_url = req.interactionsUrl or req.fetchUrl
        books_url = req.booksUrl

        # If only fetchUrl was passed (e.g. from trainModels.js), infer books or interactions
        if not books_url:
            base_url = interactions_url.rsplit('/api/', 1)[0] + '/api/internal/dataset/books' if interactions_url and '/api/' in interactions_url else "http://localhost:5000/api/internal/dataset/books"
            books_url = base_url
        if not interactions_url or 'books' in interactions_url:
            base_url = books_url.rsplit('/api/', 1)[0] + '/api/internal/dataset/interactions' if '/api/' in books_url else "http://localhost:5000/api/internal/dataset/interactions"
            interactions_url = base_url

        result = lightfm_service.train_from_backend(interactions_url, books_url)
        # Evaluate model after training
        metrics_calculator.evaluate(k=10)
        result["metrics"] = metrics_calculator.get_metrics()
        return result
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

# Backward-compatibility aliases for train endpoints
@app.post("/train/collaborative")
def train_collaborative_alias(req: TrainRequest):
    return train_lightfm(req)

@app.post("/train/content")
def train_content_alias(req: TrainRequest):
    return train_lightfm(req)

# ── Hybrid Recommendations (LightFM) ─────────────────────────
@app.get("/recommend/hybrid/{user_id}", response_model=RecommendationResponse)
def get_hybrid_recommendations(user_id: str):
    if not lightfm_service.is_trained:
        raise HTTPException(status_code=503, detail="LightFM model not trained yet")
    recs = lightfm_service.get_recommendations(user_id, top_n=8)
    return RecommendationResponse(userId=user_id, recommendations=recs)

@app.post("/recommend/invalidate")
def invalidate_user_recommendations(req: InvalidateRequest):
    if req.bookId:
        lightfm_service.record_user_interaction(req.userId, req.bookId, req.interactionType or "READING")
    return {"status": "invalidated", "userId": req.userId, "bookId": req.bookId}

# Alias for collaborative recommendations
@app.get("/recommend/collaborative/{user_id}", response_model=RecommendationResponse)
def get_collaborative_recommendations(user_id: str):
    if not lightfm_service.is_trained:
        raise HTTPException(status_code=503, detail="LightFM model not trained yet")
    recs = lightfm_service.get_recommendations(user_id, top_n=8)
    return RecommendationResponse(userId=user_id, recommendations=recs)

# Item-to-item similarity based on LightFM item embeddings and features
@app.get("/recommend/similar/{book_id}", response_model=RecommendationResponse)
def get_similar_books(book_id: str):
    if not lightfm_service.is_trained or not lightfm_service.prepared_data:
        raise HTTPException(status_code=503, detail="LightFM model not trained yet")
    
    if book_id not in data_prep.item_to_idx:
        return RecommendationResponse(bookId=book_id, recommendations=[])

    target_idx = data_prep.item_to_idx[book_id]
    item_feats = lightfm_service.prepared_data['item_features']
    
    # Calculate cosine similarity with item features
    target_vec = item_feats[target_idx]
    scores = item_feats.dot(target_vec.T).toarray().ravel()
    scores[target_idx] = -1.0 # exclude self

    top_indices = np.argsort(scores)[::-1][:5]
    recs = []
    for idx in top_indices:
        b_id = data_prep.idx_to_item.get(idx)
        if b_id and scores[idx] > 0:
            recs.append(RecommendationItem(
                bookId=b_id,
                score=float(round(float(scores[idx]), 4)),
                reason="Similar genre and author features (LightFM)"
            ))

    return RecommendationResponse(bookId=book_id, recommendations=recs)

# ── Metrics ──────────────────────────────────────────────────
@app.get("/metrics")
def get_ml_metrics():
    return metrics_calculator.get_metrics()
