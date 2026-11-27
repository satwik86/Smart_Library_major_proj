"""
realtime_tfidf.py
─────────────────
Computes a real-time TF-IDF + genre similarity score for a user based on
their latest MongoDB interactions (VIEWED, WISHLIST, READING, COMPLETED, RATED).

This score is blended with the LightFM model score in lightfm_service.py to
make recommendations immediately reactive to new user activity.
"""

from __future__ import annotations
import math
from collections import Counter, defaultdict
from typing import List, Dict, Any, Set, Tuple


INTERACTION_RECENCY_WEIGHT = {
    "VIEWED": 0.5,
    "VIEW": 0.5,
    "WISHLIST": 1.0,
    "READING": 2.0,
    "COMPLETED": 1.5,
    "RATE": 0.0,   # handled separately via rating value
    "BORROW": 2.0,
}

RATING_WEIGHT_SCALE = 1.5   # max extra weight for 5-star rating


def _interaction_weight(itype: str, rating: float | None) -> float:
    if itype == "RATE":
        r = float(rating or 3)
        return (r / 5.0) * RATING_WEIGHT_SCALE
    return INTERACTION_RECENCY_WEIGHT.get(itype.upper(), 0.5)


def build_user_genre_profile(
    user_interactions: List[Dict[str, Any]],
    book_lookup: Dict[str, Dict[str, Any]],
) -> Tuple[Counter, List[str]]:
    """
    Returns (genre_counter, interacted_book_ids).

    genre_counter maps genre_string -> accumulated weight.
    interacted_book_ids is a list of all book IDs the user has interacted with.
    """
    genre_weights: Counter = Counter()
    interacted_ids: List[str] = []

    for interaction in user_interactions:
        book_id = str(interaction.get("bookId", ""))
        itype = str(interaction.get("interactionType", "VIEWED")).upper()
        rating = interaction.get("rating")

        book = book_lookup.get(book_id)
        if not book:
            continue

        interacted_ids.append(book_id)
        w = _interaction_weight(itype, rating)

        for cat in book.get("categories", []):
            if cat:
                genre_weights[str(cat).strip().lower()] += w

    return genre_weights, interacted_ids


def compute_tfidf_scores(
    candidate_books: List[Dict[str, Any]],
    genre_weights: Counter,
    exclude_ids: Set[str],
    total_books: int,
    genre_doc_freq: Dict[str, int] | None = None,
) -> Dict[str, float]:
    """
    For each candidate book not in exclude_ids, compute a TF-IDF similarity
    score against the user's genre profile.

    TF  = (sum of genre_weight for genres the book shares with user profile)
           / (number of genres in the book)
    IDF = log(total_books / (1 + doc_freq(genre)))   (penalise ubiquitous genres)
    final score = sum over shared genres of TF-IDF contribution, normalized.
    """
    if not genre_weights:
        return {}

    # Pre-compute IDF denominators if not supplied
    if genre_doc_freq is None:
        genre_doc_freq = defaultdict(int)
        for book in candidate_books:
            seen = set()
            for cat in book.get("categories", []):
                g = str(cat).strip().lower()
                if g not in seen:
                    genre_doc_freq[g] += 1
                    seen.add(g)

    scores: Dict[str, float] = {}
    top_user_weight = max(genre_weights.values()) if genre_weights else 1.0

    for book in candidate_books:
        bid = str(book.get("id", book.get("_id", "")))
        if not bid or bid in exclude_ids:
            continue

        cats = [str(c).strip().lower() for c in book.get("categories", []) if c]
        if not cats:
            continue

        score = 0.0
        for cat in cats:
            user_w = genre_weights.get(cat, 0.0)
            if user_w == 0.0:
                continue
            tf = user_w / top_user_weight
            idf = math.log((total_books + 1) / (1 + genre_doc_freq.get(cat, 1)))
            score += tf * max(0.0, idf)

        # Normalise by book genre count so short-genre books aren't disadvantaged
        scores[bid] = score / math.sqrt(len(cats))

    return scores


def top_genre_label(genre_weights: Counter, n: int = 2) -> str:
    """Human-readable label for the user's top genre preferences."""
    top = [g.title() for g, _ in genre_weights.most_common(n) if g]
    return " & ".join(top) if top else "your reading history"
