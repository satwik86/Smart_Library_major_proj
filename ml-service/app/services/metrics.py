import numpy as np
import datetime
from app.services.lightfm_service import lightfm_service
from app.services.data_prep import data_prep

class MetricsCalculator:
    def __init__(self):
        self.last_trained = None
        self.precision_at_k = None
        self.recall_at_k = None
        self.f1_at_k = None
        self.k = 10
    
    def evaluate(self, k: int = 10):
        """
        Evaluate LightFM hybrid model using Precision@K, Recall@K, F1@K
        """
        self.k = k
        if not lightfm_service.is_trained or not lightfm_service.prepared_data:
            return False

        prep = lightfm_service.prepared_data
        user_seen = prep.get('user_seen_items', {})

        precisions = []
        recalls = []

        for u_idx, actual_items in user_seen.items():
            if len(actual_items) < 2:
                continue

            user_id = data_prep.idx_to_user.get(u_idx)
            if not user_id:
                continue

            # Predict top K
            recs = lightfm_service.get_recommendations(user_id, top_n=k)
            rec_indices = set(data_prep.item_to_idx.get(r['bookId']) for r in recs if r['bookId'] in data_prep.item_to_idx)

            if len(rec_indices) == 0:
                continue

            hits = len(actual_items & rec_indices)
            precisions.append(hits / len(rec_indices))
            recalls.append(hits / len(actual_items) if len(actual_items) > 0 else 0)

        if len(precisions) > 0:
            self.precision_at_k = float(np.mean(precisions))
            self.recall_at_k = float(np.mean(recalls))
            if (self.precision_at_k + self.recall_at_k) > 0:
                self.f1_at_k = float(2 * self.precision_at_k * self.recall_at_k / (self.precision_at_k + self.recall_at_k))
            else:
                self.f1_at_k = 0.0
        else:
            self.precision_at_k = 0.0
            self.recall_at_k = 0.0
            self.f1_at_k = 0.0

        self.last_trained = datetime.datetime.now().isoformat()
        return True

    def get_metrics(self):
        return {
            "status": "trained" if lightfm_service.is_trained else "not_trained",
            "model": "LightFM Hybrid",
            "lastTrained": self.last_trained,
            "k": self.k,
            "precisionAtK": self.precision_at_k,
            "recallAtK": self.recall_at_k,
            "f1AtK": self.f1_at_k,
            "contentModelTrained": lightfm_service.is_trained,
            "collaborativeModelTrained": lightfm_service.is_trained,
            "numBooks": lightfm_service.prepared_data['num_items'] if lightfm_service.prepared_data else 0,
            "numUsers": lightfm_service.prepared_data['num_users'] if lightfm_service.prepared_data else 0,
            "lossFunction": "WARP (Weighted Approximate-Rank Pairwise)"
        }

metrics_calculator = MetricsCalculator()
