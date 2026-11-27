from app.services.lightfm_service import lightfm_service
from typing import List, Dict, Any

class HybridRecommender:
    def get_recommendations(self, user_id: str, top_n: int = 5) -> List[Dict[str, Any]]:
        return lightfm_service.get_recommendations(user_id, top_n=top_n)

hybrid_recommender = HybridRecommender()
