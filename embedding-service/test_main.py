"""Service tests with a fake model: they check prefixes, validation and plumbing, not embedding quality."""

import numpy as np
import pytest
from fastapi.testclient import TestClient

import main


class FakeModel:
    def __init__(self, dim=384):
        self.dim = dim
        self.calls = []

    def get_sentence_embedding_dimension(self):
        return self.dim

    def encode(self, texts, **kwargs):
        self.calls.append((list(texts), kwargs))
        return np.full((len(texts), self.dim), 1.0 / np.sqrt(self.dim))


@pytest.fixture
def client(monkeypatch):
    fake = FakeModel()
    monkeypatch.setattr(main, "load_model", lambda: fake)
    with TestClient(main.app) as test_client:
        test_client.fake = fake
        yield test_client


def test_health(client):
    assert client.get("/health").json()["status"] == "ok"


def test_query_prefix_and_normalisation(client):
    response = client.post("/embed", json={"texts": ["laptop panas"], "kind": "query"})
    assert response.status_code == 200
    body = response.json()
    assert body["dimensions"] == 384 and len(body["embeddings"][0]) == 384
    texts, kwargs = client.fake.calls[-1]
    assert texts == ["query: laptop panas"]
    assert kwargs["normalize_embeddings"] is True


def test_passage_prefix(client):
    client.post("/embed", json={"texts": ["isi dokumen"], "kind": "passage"})
    assert client.fake.calls[-1][0] == ["passage: isi dokumen"]


@pytest.mark.parametrize(
    "payload",
    [
        {"texts": [], "kind": "query"},
        {"texts": ["a"], "kind": "other"},
        {"texts": ["   "], "kind": "query"},
        {"texts": ["x" * 8001], "kind": "query"},
        {"texts": ["a"] * 65, "kind": "query"},
    ],
)
def test_rejects_bad_input(client, payload):
    assert client.post("/embed", json=payload).status_code == 422


def test_dimension_mismatch_stops_startup(monkeypatch):
    monkeypatch.setattr(main, "load_model", lambda: FakeModel(dim=768))
    with pytest.raises(RuntimeError, match="384"):
        with TestClient(main.app):
            pass


def test_token_not_required_by_default(client, monkeypatch):
    monkeypatch.delenv("EMBEDDING_SERVICE_TOKEN", raising=False)
    assert client.post("/embed", json={"texts": ["a"], "kind": "query"}).status_code == 200


def test_token_required_when_configured(client, monkeypatch):
    monkeypatch.setenv("EMBEDDING_SERVICE_TOKEN", "rahasia")
    body = {"texts": ["a"], "kind": "query"}
    assert client.post("/embed", json=body).status_code == 401
    assert client.post("/embed", json=body, headers={"Authorization": "Bearer salah"}).status_code == 401
    assert client.post("/embed", json=body, headers={"Authorization": "Bearer rahasia"}).status_code == 200
    assert client.get("/health").status_code == 200  # health stays open for uptime checks
