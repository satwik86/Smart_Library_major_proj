# Entry point for the ML service
# Run with: uvicorn main:app --reload --port 8000
# Or: uvicorn app.main:app --reload --port 8000

from app.main import app
