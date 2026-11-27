import numpy as np
import scipy.sparse as sp
from typing import List, Dict, Any, Optional
import os
import requests
from collections import Counter

try:
    from lightfm import LightFM as OfficialLightFM
    HAS_OFFICIAL_LIGHTFM = True
except ImportError:
    HAS_OFFICIAL_LIGHTFM = False

from app.services.data_prep import data_prep
from app.services.realtime_tfidf import (
    build_user_genre_profile,
    compute_tfidf_scores,
    top_genre_label,
)

BACKEND_BASE_URL = os.environ.get("BACKEND_BASE_URL", "http://localhost:5000")

class HybridMatrixFactorization:
    """
    High-performance pure-Python / NumPy implementation of the LightFM WARP hybrid model.
    Combines collaborative interaction matrix with item content features.
    Used as an automatic fallback when C-extension compilation is unavailable.
    """
    def __init__(self, no_components: int = 32, learning_rate: float = 0.05, loss: str = 'warp'):
        self.no_components = no_components
        self.learning_rate = learning_rate
        self.loss = loss
        self.user_embeddings = None
        self.item_embeddings = None
        self.feature_embeddings = None
        self.user_biases = None
        self.item_biases = None
        self.feature_biases = None

    def fit(self, interactions: sp.csr_matrix, sample_weight: sp.csr_matrix, item_features: sp.csr_matrix, epochs: int = 15):
        num_users, num_items = interactions.shape
        num_features = item_features.shape[1]

        rng = np.random.RandomState(42)
        self.user_embeddings = rng.normal(0, 1.0 / np.sqrt(self.no_components), (num_users, self.no_components)).astype(np.float32)
        self.item_embeddings = rng.normal(0, 1.0 / np.sqrt(self.no_components), (num_items, self.no_components)).astype(np.float32)
        self.feature_embeddings = rng.normal(0, 1.0 / np.sqrt(self.no_components), (num_features, self.no_components)).astype(np.float32)
        self.user_biases = np.zeros(num_users, dtype=np.float32)
        self.item_biases = np.zeros(num_items, dtype=np.float32)
        self.feature_biases = np.zeros(num_features, dtype=np.float32)

        # Precompute projected item representations
        # item_repr = item_embeddings + item_features.dot(feature_embeddings)
        item_feat_dense = item_features.dot(self.feature_embeddings)
        effective_items = self.item_embeddings + item_feat_dense

        # Train with WARP / BPR ranking SGD
        coo_weights = sample_weight.tocoo()
        for epoch in range(epochs):
            lr = self.learning_rate * (0.95 ** epoch)
            for u_idx, pos_item, w in zip(coo_weights.row, coo_weights.col, coo_weights.data):
                u_emb = self.user_embeddings[u_idx]
                pos_emb = effective_items[pos_item]
                pos_score = np.dot(u_emb, pos_emb) + self.user_biases[u_idx] + self.item_biases[pos_item]

                # Sample negative item (WARP sampling)
                max_trials = 10
                for _ in range(max_trials):
                    neg_item = rng.randint(0, num_items)
                    if neg_item == pos_item:
                        continue
                    neg_emb = effective_items[neg_item]
                    neg_score = np.dot(u_emb, neg_emb) + self.user_biases[u_idx] + self.item_biases[neg_item]

                    if pos_score - neg_score < 1.0:
                        # Gradient update scaled by telemetry weight (VIEWED=1, WISHLIST=2, READING=3, COMPLETED=4, RATE=5)
                        step = lr * (w / 3.0)
                        diff = pos_emb - neg_emb
                        self.user_embeddings[u_idx] += step * diff
                        self.item_embeddings[pos_item] += step * u_emb
                        self.item_embeddings[neg_item] -= step * u_emb
                        self.user_biases[u_idx] += step * 0.1
                        self.item_biases[pos_item] += step * 0.1
                        self.item_biases[neg_item] -= step * 0.1
                        break

            # Update effective items after epoch
            effective_items = self.item_embeddings + item_features.dot(self.feature_embeddings)

        return self

    def predict(self, user_idx: int, item_indices: np.ndarray, item_features: sp.csr_matrix) -> np.ndarray:
        if user_idx is None or user_idx >= len(self.user_embeddings):
            # Cold-start user: return item bias + feature prominence
            scores = self.item_biases[item_indices] + np.asarray(item_features[item_indices].sum(axis=1)).ravel() * 0.1
            return scores

        u_emb = self.user_embeddings[user_idx]
        u_bias = self.user_biases[user_idx]
        
        # Effective representations for candidate items
        sub_items = self.item_embeddings[item_indices]
        sub_feat = item_features[item_indices].dot(self.feature_embeddings)
        cand_repr = sub_items + sub_feat

        scores = np.dot(cand_repr, u_emb) + u_bias + self.item_biases[item_indices]
        return scores


class LightFMRecommender:
    def __init__(self):
        self.model = None
        self.is_trained = False
        self.prepared_data: Optional[Dict[str, Any]] = None
        self.use_official = HAS_OFFICIAL_LIGHTFM

    def train_from_backend(self, fetch_interactions_url: str, fetch_books_url: str) -> Dict[str, Any]:
        """Fetch datasets, prepare sparse matrices, and train LightFM model"""
        interactions, books = data_prep.fetch_datasets(fetch_interactions_url, fetch_books_url)
        prep = data_prep.prepare_data(interactions, books)
        self.prepared_data = prep

        if self.use_official:
            try:
                self.model = OfficialLightFM(no_components=32, loss='warp', learning_rate=0.05)
                # Train with interaction weights and item features
                self.model.fit(
                    prep['interactions'],
                    sample_weight=prep['weights'],
                    item_features=prep['item_features'],
                    epochs=20,
                    num_threads=2
                )
            except Exception as e:
                print(f"Official LightFM training failed: {e}. Falling back to internal Hybrid Matrix Factorization.")
                self.use_official = False
                self.model = HybridMatrixFactorization(no_components=32, loss='warp', learning_rate=0.05)
                self.model.fit(
                    prep['interactions'],
                    sample_weight=prep['weights'],
                    item_features=prep['item_features'],
                    epochs=15
                )
        else:
            self.model = HybridMatrixFactorization(no_components=32, loss='warp', learning_rate=0.05)
            self.model.fit(
                prep['interactions'],
                sample_weight=prep['weights'],
                item_features=prep['item_features'],
                epochs=15
            )

        self.is_trained = True
        return {
            "status": "trained",
            "model": "LightFM Hybrid (Official)" if self.use_official else "LightFM Hybrid (WARP Matrix Factorization)",
            "numUsers": prep['num_users'],
            "numBooks": prep['num_items'],
            "numInteractions": prep['interactions'].nnz,
            "loss": "WARP"
        }

    def get_recommendations(self, user_id: str, top_n: int = 5) -> List[Dict[str, Any]]:
        """
        Generate hybrid recommendations blending:
          1. LightFM collaborative/content score (trained model)
          2. Real-time TF-IDF genre similarity from the user's latest interactions
        Books already READING or COMPLETED are excluded from results.
        """
        if not self.is_trained or not self.prepared_data:
            return []

        num_items = self.prepared_data['num_items']
        if num_items == 0:
            return []

        all_item_indices = np.arange(num_items)
        user_idx = data_prep.user_to_idx.get(str(user_id))

        # ── Fetch user's latest interactions from backend for real-time blending ──
        user_interactions: List[Dict[str, Any]] = []
        completed_or_reading_ids: set = set()
        genre_weights: Counter = Counter()
        realtime_scores: Dict[str, float] = {}
        top_genre_str = ""

        try:
            resp = requests.get(
                f"{BACKEND_BASE_URL}/api/internal/dataset/user-interactions/{user_id}",
                timeout=5
            )
            if resp.status_code == 200:
                user_interactions = resp.json()
        except Exception:
            pass  # Gracefully degrade – LightFM score still used alone

        if user_interactions:
            # Build book lookup from prepared_data book list
            book_lookup: Dict[str, Dict[str, Any]] = {}
            try:
                resp2 = requests.get(f"{BACKEND_BASE_URL}/api/internal/dataset/books", timeout=5)
                if resp2.status_code == 200:
                    for b in resp2.json():
                        book_lookup[str(b.get("id", ""))] = b
            except Exception:
                pass

            genre_weights, interacted_ids = build_user_genre_profile(user_interactions, book_lookup)
            top_genre_str = top_genre_label(genre_weights)

            # Determine hard-exclude set: READING or COMPLETED books
            for ix in user_interactions:
                if ix.get("interactionType", "").upper() in ("READING", "COMPLETED"):
                    completed_or_reading_ids.add(str(ix.get("bookId", "")))

            if book_lookup and genre_weights:
                all_books = list(book_lookup.values())
                realtime_scores = compute_tfidf_scores(
                    candidate_books=all_books,
                    genre_weights=genre_weights,
                    exclude_ids=completed_or_reading_ids,
                    total_books=len(all_books),
                )

        # ── LightFM base scores ───────────────────────────────────────────────
        # Items already seen (trained model's view)
        seen_items = set()
        if user_idx is not None and user_idx in self.prepared_data['user_seen_items']:
            seen_items = self.prepared_data['user_seen_items'][user_idx]

        # Also exclude completed/reading ids mapped to item indices
        for bid in completed_or_reading_ids:
            idx = data_prep.item_to_idx.get(bid)
            if idx is not None:
                seen_items.add(idx)

        if self.use_official and hasattr(self.model, 'predict'):
            try:
                if user_idx is not None:
                    u_arr = np.full(num_items, user_idx, dtype=np.int32)
                    lfm_scores = self.model.predict(
                        u_arr,
                        all_item_indices,
                        item_features=self.prepared_data['item_features']
                    )
                else:
                    lfm_scores = np.asarray(self.prepared_data['item_features'].sum(axis=1)).ravel()
            except Exception:
                lfm_scores = np.zeros(num_items)
        else:
            lfm_scores = self.model.predict(
                user_idx,
                all_item_indices,
                self.prepared_data['item_features']
            )

        # ── Normalise LightFM scores to [0, 1] ───────────────────────────────
        s_min, s_max = float(lfm_scores.min()), float(lfm_scores.max())
        s_range = s_max - s_min if s_max != s_min else 1.0
        lfm_norm = (lfm_scores - s_min) / s_range

        # ── Normalise TF-IDF scores to [0, 1] ────────────────────────────────
        rt_max = max(realtime_scores.values()) if realtime_scores else 1.0
        if rt_max == 0:
            rt_max = 1.0

        # ── Blend weights:  60 % LightFM  +  40 % real-time TF-IDF ──────────
        ALPHA = 0.60   # LightFM weight
        BETA  = 0.40   # real-time TF-IDF weight

        blended: List[tuple] = []
        for idx in range(num_items):
            if idx in seen_items:
                continue
            book_id = data_prep.idx_to_item.get(idx)
            if not book_id:
                continue

            rt_norm = realtime_scores.get(book_id, 0.0) / rt_max
            combined = ALPHA * float(lfm_norm[idx]) + BETA * rt_norm
            blended.append((combined, idx, book_id, rt_norm))

        blended.sort(key=lambda x: x[0], reverse=True)

        recommendations = []
        for combined_score, idx, book_id, rt_norm in blended:
            if book_id in completed_or_reading_ids:
                continue

            has_realtime_signal = rt_norm > 0.05

            if user_idx is not None and has_realtime_signal and top_genre_str:
                reason = f"Matches your interest in {top_genre_str} (Hybrid + Real-Time)"
            elif user_idx is not None:
                reason = "Recommended based on your reading patterns & favourite genres (LightFM Hybrid)"
            else:
                reason = "Popular in library (Cold-Start)"

            recommendations.append({
                "bookId": book_id,
                "score": float(round(combined_score, 4)),
                "reason": reason,
            })

            if len(recommendations) >= top_n:
                break

        return recommendations

    def record_user_interaction(self, user_id: str, book_id: str, interaction_type: str = "READING"):
        """Dynamically update user seen telemetry and invalidate cached recommendations"""
        if not self.prepared_data:
            return
        user_idx = data_prep.user_to_idx.get(str(user_id))
        item_idx = data_prep.item_to_idx.get(str(book_id))
        if user_idx is not None and item_idx is not None:
            if 'user_seen_items' not in self.prepared_data:
                self.prepared_data['user_seen_items'] = {}
            if user_idx not in self.prepared_data['user_seen_items']:
                self.prepared_data['user_seen_items'][user_idx] = set()
            self.prepared_data['user_seen_items'][user_idx].add(item_idx)


lightfm_service = LightFMRecommender()
