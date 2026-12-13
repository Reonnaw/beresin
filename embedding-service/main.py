"""Local embedding service for the Beresin AI assistant.

Serves intfloat/multilingual-e5-small (384 dimensions) over HTTP on localhost. One process loads the
model once at startup and every request reuses it, so the Next.js app and the ingestion script use
exactly the same model and preprocessing:

* the E5 prefix is added here ("query: " for questions, "passage: " for documents),
* vectors are L2-normalised, so cosine similarity in pgvector is well defined.

Optional shared secret: set EMBEDDING_SERVICE_TOKEN and /embed then requires "Authorization: Bearer <token>".
Use it whenever the service is reachable from outside the machine (for example through a tunnel for Vercel).

Run:  uvicorn main:app --host 127.0.0.1 --port 8765
"""

from __future__ import annotations

import hmac
import logging
import os
import threading
from contextlib import asynccontextmanager
from typing import Literal

from fastapi import FastAPI, Header, HTTPException
from pydantic import BaseModel, Field

MODEL_NAME = os.getenv("EMBEDDING_MODEL", "intfloat/multilingual-e5-small")
EXPECTED_DIM = int(os.getenv("EMBEDDING_DIM", "384"))
MAX_BATCH = 64
MAX_CHARS_PER_TEXT = 8000
PREFIX = {"query": "query: ", "passage": "passage: "}

log = logging.getLogger("embedding-service")


def load_model():
    """Loads the SentenceTransformer once. Kept in a function so tests can replace it."""
    import torch
    from sentence_transformers import SentenceTransformer

    threads = int(os.getenv("EMBEDDING_THREADS", str(os.cpu_count() or 1)))
    torch.set_num_threads(max(1, threads))
    model = SentenceTransformer(MODEL_NAME, device="cpu")
    model.max_seq_length = 512
    return model


class State:
    model = None
    lock = threading.Lock()  # one encode at a time: avoids oversubscribing the CPU cores


state = State()


@asynccontextmanager
async def lifespan(_: FastAPI):
    log.info("Loading %s ...", MODEL_NAME)
    state.model = load_model()
    dim = state.model.get_sentence_embedding_dimension()
    if dim != EXPECTED_DIM:
        raise RuntimeError(
            f"{MODEL_NAME} outputs {dim} dimensions but EMBEDDING_DIM={EXPECTED_DIM}; "
            "the pgvector column must match."
        )
    log.info("Model ready (%d dimensions).", dim)
    yield
    state.model = None


app = FastAPI(title="Beresin embedding service", lifespan=lifespan)


class EmbedRequest(BaseModel):
    texts: list[str] = Field(min_length=1, max_length=MAX_BATCH)
    kind: Literal["query", "passage"]


class EmbedResponse(BaseModel):
    model: str
    dimensions: int
    embeddings: list[list[float]]


@app.get("/health")
def health():
    return {"status": "ok" if state.model is not None else "loading", "model": MODEL_NAME, "dimensions": EXPECTED_DIM}


def check_token(authorization: str | None) -> None:
    """When EMBEDDING_SERVICE_TOKEN is set, every /embed call must carry it. Read per request, so tests can change it."""
    expected = os.getenv("EMBEDDING_SERVICE_TOKEN", "").strip()
    if not expected:
        return
    given = (authorization or "").removeprefix("Bearer ").strip()
    if not hmac.compare_digest(given.encode(), expected.encode()):
        raise HTTPException(status_code=401, detail="Invalid or missing token.")


@app.post("/embed", response_model=EmbedResponse)
def embed(request: EmbedRequest, authorization: str | None = Header(default=None)):
    check_token(authorization)
    if state.model is None:
        raise HTTPException(status_code=503, detail="Model is still loading.")
    for text in request.texts:
        if not text.strip():
            raise HTTPException(status_code=422, detail="Empty text is not allowed.")
        if len(text) > MAX_CHARS_PER_TEXT:
            raise HTTPException(status_code=422, detail=f"Text longer than {MAX_CHARS_PER_TEXT} characters.")

    prefixed = [PREFIX[request.kind] + text.strip() for text in request.texts]
    with state.lock:
        vectors = state.model.encode(
            prefixed,
            batch_size=16,
            normalize_embeddings=True,
            convert_to_numpy=True,
            show_progress_bar=False,
        )
    return EmbedResponse(
        model=MODEL_NAME,
        dimensions=EXPECTED_DIM,
        embeddings=[[round(float(value), 6) for value in row] for row in vectors],
    )
