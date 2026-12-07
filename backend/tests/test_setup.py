import sqlite3
from contextlib import closing

import pytest
from fastapi.testclient import TestClient

from app.database import open_snapshot
from app.main import app
from demo.create_snapshot import build_demo

client = TestClient(app)


@pytest.fixture
def snapshot(tmp_path, monkeypatch):
    path = tmp_path / "demo #1.sqlite"
    build_demo(path)
    monkeypatch.setenv("GOFTI_SNAPSHOT", str(path))
    return path


def test_serve_demo(snapshot):
    assert client.get("/health").json() == {"status": "ok"}
    assert client.get("/api/v1/cities").json() == [
        {"id": 1, "name": "Casablanca", "reference_year": 2024}
    ]
    publication = client.get("/api/v1/metadata").json()
    assert publication["dataset_version"] == "demo-1"
    assert "fictifs" in publication["source"]


def test_demo_can_be_rebuilt_with_known_and_missing_prices(snapshot):
    build_demo(snapshot)
    with open_snapshot() as db:
        prices = db.execute(
            "SELECT price_milli_mad, reference_quantity FROM prices ORDER BY product_id"
        )
        assert [tuple(row) for row in prices] == [(12000, 1000), (None, 1000)]


def test_api_connection_is_read_only(snapshot):
    with open_snapshot() as db:
        with pytest.raises(sqlite3.OperationalError, match="readonly"):
            db.execute("DELETE FROM products")


@pytest.mark.parametrize(
    "route", ["/health", "/api/v1/cities", "/api/v1/metadata", "/api/v1/products?city_id=1"]
)
def test_unconfigured_snapshot_returns_503(route, monkeypatch):
    monkeypatch.delenv("GOFTI_SNAPSHOT", raising=False)
    assert client.get(route).status_code == 503


def test_missing_snapshot_does_not_create_a_database(tmp_path, monkeypatch):
    missing = tmp_path / "private-name.sqlite"
    monkeypatch.setenv("GOFTI_SNAPSHOT", str(missing))
    response = client.get("/health")
    assert response.status_code == 503
    assert missing.name not in response.text
    assert not missing.exists()


def test_invalid_publication_date_fails_readiness(snapshot):
    with closing(sqlite3.connect(snapshot)) as db:
        db.execute("UPDATE metadata SET value = 'unknown' WHERE key = 'publication_date'")
        db.commit()
    assert client.get("/health").status_code == 503
    assert client.get("/api/v1/metadata").status_code == 503


def test_products_search_returns_reference_price_and_period(snapshot):
    response = client.get("/api/v1/products", params={"city_id": 1, "q": " CAROT "})
    assert response.status_code == 200
    assert response.json() == [{
        "id": 1, "name": "Carottes", "slug": "carottes-demo", "category": "Légumes",
        "unit": "g", "reference_quantity": 1000, "price_milli_mad": 12000,
        "currency": "MAD", "reference_period": 2024,
        "image_url": "/images/carottes-demo.webp",
    }]


def test_missing_price_and_empty_search(snapshot):
    response = client.get("/api/v1/products?city_id=1&limit=1&offset=1")
    assert response.json()[0]["name"] == "Tomates"
    assert response.json()[0]["price_milli_mad"] is None
    assert client.get("/api/v1/products", params={"city_id": 1, "q": "%"}).json() == []


@pytest.mark.parametrize(
    ("query", "expected"),
    [("", 422), ("city_id=2", 404), ("city_id=10000000000000000000", 422),
     ("city_id=1&limit=101", 422), ("city_id=1&offset=-1", 422)],
)
def test_products_validate_input(snapshot, query, expected):
    assert client.get(f"/api/v1/products?{query}").status_code == expected
