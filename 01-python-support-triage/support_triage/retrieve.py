"""Call site 2: embeddings-based knowledge base retrieval (text-embedding-3-small)."""

import json
from functools import lru_cache
from pathlib import Path

import numpy as np
from openai import OpenAI

client = OpenAI()

# Hardcoded inline rather than pulled from config.py -- intentional variation.
EMBEDDING_MODEL = "text-embedding-3-small"
EMBEDDING_DIM = 1536

KB_PATH = Path(__file__).resolve().parent.parent / "data" / "kb.json"


def embed(texts: list[str]) -> np.ndarray:
    """Embed a batch of strings. ~120 input tokens each, no output tokens."""
    response = client.embeddings.create(
        model=EMBEDDING_MODEL,
        input=texts,
    )
    return np.array([item.embedding for item in response.data], dtype=np.float32)


@lru_cache(maxsize=1)
def _kb_index() -> tuple[list[dict], np.ndarray]:
    articles = json.loads(KB_PATH.read_text())
    vectors = embed([f"{a['title']}\n{a['body']}" for a in articles])
    return articles, vectors


def search_kb(query: str, k: int = 3) -> list[dict]:
    """Return the k most similar knowledge base articles for a ticket."""
    articles, vectors = _kb_index()
    q = embed([query])[0]

    norms = np.linalg.norm(vectors, axis=1) * np.linalg.norm(q)
    scores = (vectors @ q) / np.clip(norms, 1e-9, None)

    top = np.argsort(-scores)[:k]
    return [{**articles[i], "score": float(scores[i])} for i in top]
