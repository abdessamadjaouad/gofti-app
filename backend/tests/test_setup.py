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
    """Give each test its own snapshot so writes in one test cannot affect another."""
    path = tmp_path / "demo #1.sqlite"
    build_demo(path)
    monkeypatch.setenv("GOFTI_SNAPSHOT", str(path))
    return path


def test_serve_demo(snapshot):
    """Exercise the public routes against the same synthetic data used for local
    development."""
    assert client.get("/health").json() == {"status": "ok"}
    assert client.get("/api/v1/cities").json() == [
        {"id": 4, "name": "Agadir", "name_ar": "أكادير", "reference_year": 2024},
        {"id": 1, "name": "Casablanca", "name_ar": "الدار البيضاء", "reference_year": 2024},
        {"id": 5, "name": "Fès", "name_ar": "فاس", "reference_year": 2024},
        {"id": 3, "name": "Marrakech", "name_ar": "مراكش", "reference_year": 2024},
        {"id": 2, "name": "Rabat", "name_ar": "الرباط", "reference_year": 2024},
    ]
    publication = client.get("/api/v1/metadata").json()
    assert publication["dataset_version"] == "demo-5"
    assert "fictifs" in publication["source"]


def test_demo_can_be_rebuilt_with_a_price_for_every_product_and_city(snapshot):
    """Rebuilding should give every product a positive demo price in every city."""
    build_demo(snapshot)
    with open_snapshot() as db:
        prices = db.execute(
            "SELECT price_milli_mad, reference_quantity FROM prices "
            "WHERE city_id = 1 AND product_id IN (1, 2) ORDER BY product_id"
        )
        assert [tuple(row) for row in prices] == [(12000, 1000), (8000, 1000)]
        coverage = db.execute(
            "SELECT COUNT(*), COUNT(price_milli_mad), MIN(price_milli_mad) FROM prices"
        ).fetchone()
        assert tuple(coverage) == (435, 435, 1410)
        products_per_city = db.execute(
            "SELECT COUNT(*) FROM prices GROUP BY city_id ORDER BY city_id"
        ).fetchall()
        assert [row[0] for row in products_per_city] == [87] * 5
        assert db.execute("SELECT COUNT(*) FROM products WHERE length(trim(name_ar)) > 0").fetchone()[0] == 87


def test_api_connection_is_read_only(snapshot):
    """Try a write through the app connection to verify SQLite enforces read-only
    access."""
    with open_snapshot() as db:
        with pytest.raises(sqlite3.OperationalError, match="readonly"):
            db.execute("DELETE FROM products")


@pytest.mark.parametrize(
    "route", ["/health", "/api/v1/cities", "/api/v1/metadata", "/api/v1/products?city_id=1"]
)
def test_unconfigured_snapshot_returns_503(route, monkeypatch):
    """Check every data route reports an unavailable snapshot when configuration is
    missing."""
    monkeypatch.delenv("GOFTI_SNAPSHOT", raising=False)
    assert client.get(route).status_code == 503


def test_missing_snapshot_does_not_create_a_database(tmp_path, monkeypatch):
    """A typo in the snapshot path should produce a safe error and should never create
    an empty database."""
    missing = tmp_path / "private-name.sqlite"
    monkeypatch.setenv("GOFTI_SNAPSHOT", str(missing))
    response = client.get("/health")
    assert response.status_code == 503
    assert missing.name not in response.text
    assert not missing.exists()


def test_invalid_publication_date_fails_readiness(snapshot):
    """Verify malformed release metadata is rejected by readiness and metadata
    endpoints."""
    with closing(sqlite3.connect(snapshot)) as db:
        db.execute("UPDATE metadata SET value = 'unknown' WHERE key = 'publication_date'")
        db.commit()
    assert client.get("/health").status_code == 503
    assert client.get("/api/v1/metadata").status_code == 503


def test_products_search_returns_reference_price_and_period(snapshot):
    """Assert the price comes with its unit, reference quantity and period because the
    UI needs all three to calculate a basket."""
    response = client.get("/api/v1/products", params={"city_id": 1, "q": " CAROT "})
    assert response.status_code == 200
    original, additional = response.json()
    assert original == {
        "id": 1, "name": "Carottes — Muscates", "slug": "carottes-demo", "category": "Légumes",
        "name_ar": "الجزر — موسكا", "category_ar": "الخضر",
        "unit": "g", "reference_quantity": 1000, "price_milli_mad": 12000,
        "currency": "MAD", "reference_period": 2024,
        "image_url": "/images/carottes-demo.webp",
    }
    assert additional["name"] == "Carottes — Tout-venant"


def test_missing_price_and_empty_search(snapshot):
    """Check that a missing price survives pagination and that an empty search result
    is represented by an empty list."""
    # The demo is complete now. Keep exercising the legitimate missing-price case
    # by changing only this test's temporary snapshot.
    with closing(sqlite3.connect(snapshot)) as db:
        db.execute("UPDATE prices SET price_milli_mad = NULL WHERE city_id = 1 AND product_id = 2")
        db.commit()
    response = client.get("/api/v1/products", params={"city_id": 1, "q": "Tomates — Grosses", "limit": 1})
    assert response.json()[0]["name"] == "Tomates — Grosses"
    assert response.json()[0]["price_milli_mad"] is None
    assert client.get("/api/v1/products", params={"city_id": 1, "q": "%"}).json() == []


def test_demo_compares_city_prices_and_reference_units(snapshot):
    """Check that switching cities changes prices while the product ID and unit stay stable."""
    for city_id, price in [(1, 4500), (2, 4860)]:
        response = client.get("/api/v1/products", params={"city_id": city_id, "q": "lait frais"})
        product, = response.json()
        assert product["id"] == 15
        assert (product["unit"], product["reference_quantity"]) == ("ml", 500)
        assert product["price_milli_mad"] == price


def test_categories_and_filtered_pages(snapshot):
    """Catalog pages must stay filtered and ordered even with a small limit."""
    result = client.get("/api/v1/categories")
    assert {"id": 1, "name": "Légumes", "name_ar": "الخضر"} in result.json()
    query = {"city_id": 1, "category_id": 1, "limit": 2}
    first = client.get("/api/v1/products", params=query).json()
    second = client.get("/api/v1/products", params={**query, "offset": 2}).json()
    assert [item["name"] for item in first + second] == [
        "Carottes — Muscates", "Carottes — Tout-venant", "Choux-fleurs — Tout-venant", "Haricots frais — Tout-venant",
    ]
    assert all(item["category"] == "Légumes" for item in first + second)


def test_product_lookup_returns_new_prices_and_omits_unknown_products(snapshot):
    """Use stable IDs and expose the version that supplied the prices."""
    response = client.get("/api/v1/products/lookup?city_id=2&product_id=1&product_id=5&product_id=999")
    assert response.status_code == 200
    result = response.json()
    assert result["city"]["name"] == "Rabat"
    assert result["publication"]["dataset_version"] == "demo-5"
    assert [(item["id"], item["price_milli_mad"]) for item in result["products"]] == [
        (1, 12960), (5, 9180),
    ]
    assert client.get("/api/v1/products/lookup?city_id=2&product_id=0").status_code == 422


def test_expanded_catalog_preserves_packaged_units(snapshot):
    """Return each new package size so the basket can price the source quantity."""
    response = client.get(
        "/api/v1/products/lookup",
        params={"city_id": 1, "product_id": [55, 68, 78, 83, 86]},
    )
    assert response.status_code == 200
    assert [(item["id"], item["unit"], item["reference_quantity"]) for item in response.json()["products"]] == [
        (55, "g", 395),
        (68, "g", 70),
        (78, "ml", 750),
        (83, "piece", 1),
        (86, "g", 215),
    ]


def test_bilingual_search_filters_before_pagination(snapshot):
    """The same carrots should be found by Arabic variants or the French name."""
    params = {"city_id": 1, "limit": 1}
    first = client.get("/api/v1/products", params={**params, "q": "الجَزَر"}).json()
    second = client.get("/api/v1/products", params={**params, "q": "carottes", "offset": 1}).json()
    assert [(item["id"], item["name_ar"]) for item in first + second] == [
        (1, "الجزر — موسكا"), (34, "الجزر — خليط"),
    ]


def test_legacy_snapshot_can_still_serve_french_prices(snapshot):
    """An earlier snapshot without Arabic columns remains readable after deployment."""
    with closing(sqlite3.connect(snapshot)) as db:
        db.executescript(
            "ALTER TABLE products DROP COLUMN name_ar;"
            "ALTER TABLE categories DROP COLUMN name_ar;"
            "ALTER TABLE cities DROP COLUMN name_ar;"
        )
    city = client.get("/api/v1/cities").json()[1]
    assert city["name"] == "Casablanca" and city["name_ar"] is None
    product = client.get("/api/v1/products", params={"city_id": 1, "q": "muscates"}).json()[0]
    assert product["name_ar"] is None and product["price_milli_mad"] == 12000
    assert client.get("/api/v1/products/lookup?city_id=1&product_id=1").status_code == 200


@pytest.mark.parametrize(
    ("query", "expected"),
    [("", 422), ("city_id=999", 404), ("city_id=10000000000000000000", 422),
     ("city_id=1&limit=101", 422), ("city_id=1&offset=-1", 422)],
)
def test_products_validate_input(snapshot, query, expected):
    """Check invalid inputs and unknown cities produce the expected client errors."""
    assert client.get(f"/api/v1/products?{query}").status_code == expected
