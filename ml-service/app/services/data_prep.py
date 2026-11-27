import requests
import numpy as np
import scipy.sparse as sp
from typing import Dict, List, Tuple, Any

# Required interaction weights:
# VIEWED=1, WISHLIST=2, READING=3, COMPLETED=4, RATED (4-5 stars)=5
INTERACTION_WEIGHTS = {
    'VIEWED': 1.0,
    'VIEW': 1.0,
    'WISHLIST': 2.0,
    'READING': 3.0,
    'COMPLETED': 4.0,
    'BORROW': 3.0,
    'RATE': 5.0
}

def extract_weight(interaction: dict) -> float:
    itype = str(interaction.get('interactionType', 'VIEWED')).upper()
    if itype == 'RATE':
        rating = interaction.get('rating', 5)
        if rating is None:
            rating = 5
        try:
            r = float(rating)
            return 5.0 if r >= 4.0 else max(1.0, round((r / 5.0) * 5.0))
        except (ValueError, TypeError):
            return 5.0
    return INTERACTION_WEIGHTS.get(itype, float(interaction.get('weight', 1.0)))

class DataPreparation:
    def __init__(self):
        self.user_to_idx: Dict[str, int] = {}
        self.idx_to_user: Dict[int, str] = {}
        self.item_to_idx: Dict[str, int] = {}
        self.idx_to_item: Dict[int, str] = {}
        self.feature_to_idx: Dict[str, int] = {}
        self.idx_to_feature: Dict[int, str] = {}

    def fetch_datasets(self, interactions_url: str, books_url: str) -> Tuple[List[dict], List[dict]]:
        """Fetch interactions and books datasets from backend endpoints"""
        resp_int = requests.get(interactions_url, timeout=15)
        if resp_int.status_code != 200:
            raise RuntimeError(f"Failed to fetch interactions: {resp_int.status_code}")
        interactions = resp_int.json()

        resp_books = requests.get(books_url, timeout=15)
        if resp_books.status_code != 200:
            raise RuntimeError(f"Failed to fetch books: {resp_books.status_code}")
        books = resp_books.json()

        return interactions, books

    def build_features(self, books_data: List[dict]):
        """Map all unique item feature tags (categories, authors)"""
        self.feature_to_idx = {}
        self.idx_to_feature = {}

        feature_set = set()
        for book in books_data:
            # Add categories as features
            categories = book.get('categories') or []
            if isinstance(categories, list):
                for cat in categories:
                    if cat and str(cat).strip():
                        feature_set.add(f"cat:{str(cat).strip().lower()}")

            # Add primary authors as features
            authors = book.get('authors') or []
            if isinstance(authors, list):
                for auth in authors:
                    if auth and str(auth).strip():
                        feature_set.add(f"author:{str(auth).strip().lower()}")

        for idx, feat in enumerate(sorted(feature_set)):
            self.feature_to_idx[feat] = idx
            self.idx_to_feature[idx] = feat

    def prepare_data(
        self, interactions_data: List[dict], books_data: List[dict]
    ) -> Dict[str, Any]:
        """
        Build sparse matrices:
        1. interactions_matrix (num_users x num_items) with values = 1
        2. weights_matrix (num_users x num_items) with weights:
           VIEWED=1, WISHLIST=2, READING=3, COMPLETED=4, RATED (4-5)=5
        3. item_features_matrix (num_items x num_features) (content-based)
        """
        # 1. Map users
        user_ids = sorted(list(set(str(it['userId']) for it in interactions_data if 'userId' in it and it['userId'])))
        self.user_to_idx = {uid: i for i, uid in enumerate(user_ids)}
        self.idx_to_user = {i: uid for i, uid in enumerate(user_ids)}

        # 2. Map books
        book_ids = sorted(list(set(str(b['id']) for b in books_data if 'id' in b and b['id'])))
        self.item_to_idx = {bid: i for i, bid in enumerate(book_ids)}
        self.idx_to_item = {i: bid for i, bid in enumerate(book_ids)}

        num_users = len(user_ids)
        num_items = len(book_ids)

        if num_items == 0:
            raise ValueError("No books found to prepare data.")

        # 3. Build item features
        self.build_features(books_data)
        num_features = len(self.feature_to_idx)

        # Build item features CSR matrix
        feat_rows, feat_cols, feat_vals = [], [], []
        # Each item also gets an identity feature
        for book in books_data:
            bid = str(book.get('id'))
            if bid not in self.item_to_idx:
                continue
            item_idx = self.item_to_idx[bid]

            categories = book.get('categories') or []
            for cat in categories:
                key = f"cat:{str(cat).strip().lower()}"
                if key in self.feature_to_idx:
                    feat_rows.append(item_idx)
                    feat_cols.append(self.feature_to_idx[key])
                    feat_vals.append(1.0)

            authors = book.get('authors') or []
            for auth in authors:
                key = f"author:{str(auth).strip().lower()}"
                if key in self.feature_to_idx:
                    feat_rows.append(item_idx)
                    feat_cols.append(self.feature_to_idx[key])
                    feat_vals.append(1.0)

        item_features_matrix = sp.csr_matrix(
            (feat_vals, (feat_rows, feat_cols)),
            shape=(num_items, max(1, num_features)),
            dtype=np.float32
        )

        # 4. Build interactions and weights matrices
        rows, cols, weights = [], [], []
        user_seen_items = {u_idx: set() for u_idx in range(num_users)}

        for it in interactions_data:
            uid = str(it.get('userId', ''))
            bid = str(it.get('bookId', ''))
            if uid not in self.user_to_idx or bid not in self.item_to_idx:
                continue

            u_idx = self.user_to_idx[uid]
            i_idx = self.item_to_idx[bid]
            w = extract_weight(it)

            rows.append(u_idx)
            cols.append(i_idx)
            weights.append(w)
            user_seen_items[u_idx].add(i_idx)

        if num_users > 0 and len(rows) > 0:
            interactions_matrix = sp.coo_matrix(
                (np.ones(len(rows), dtype=np.float32), (rows, cols)),
                shape=(num_users, num_items)
            ).tocsr()
            # If multiple interactions for same user-item, take max weight
            weights_matrix = sp.coo_matrix(
                (weights, (rows, cols)),
                shape=(num_users, num_items)
            ).tocsr()
        else:
            interactions_matrix = sp.csr_matrix((num_users, num_items), dtype=np.float32)
            weights_matrix = sp.csr_matrix((num_users, num_items), dtype=np.float32)

        return {
            'num_users': num_users,
            'num_items': num_items,
            'interactions': interactions_matrix,
            'weights': weights_matrix,
            'item_features': item_features_matrix,
            'user_seen_items': user_seen_items
        }

data_prep = DataPreparation()
