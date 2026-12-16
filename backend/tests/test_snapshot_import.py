import hashlib
import json
import sqlite3
from contextlib import closing
from pathlib import Path

import pytest
from fastapi.testclient import TestClient

from app.main import app
from snapshots.ingest import SnapshotError, convert
from snapshots.publish import catalogue_for, probe, publish, record_pending, switch_link

CONTRACT = Path(__file__).resolve().parents[2] / "contracts/hcp-snapshot-v2.2.sql"


def export_fixture(path, sequence=1, price=7.2015):
    """Write a fictional HCP-shaped export with two years and one missing price."""
    with closing(sqlite3.connect(path)) as db, db:
        db.executescript(CONTRACT.read_text())
        db.execute("INSERT INTO cities VALUES (1, 'Casablanca', 'الدار البيضاء')")
        db.execute("INSERT INTO categories VALUES (1, 'Carottes', 'الجزر')")
        db.executemany("INSERT INTO products VALUES (?, 1, ?, ?, ?, NULL)", [
            (12, "Muscates", "موسكا", "Kg"),
            (13, "Exemple conditionné", "مثال", "1/2 L"),
        ])
        db.executemany("INSERT INTO prices VALUES (1, ?, ?, ?, 'synthetic.xlsx', 't 21')", [
            (12, 2023, 9.0), (13, 2023, 3.0), (12, 2024, price), (13, 2024, None),
        ])
        fields = {
            "schema_version": "2.2", "dataset_version": f"2026-12-16.{sequence}",
            "publication_date": "2026-12-16T13:10:44Z", "source": "HCP",
            "dataset_kind": "hcp", "snapshot_type": "full",
            "coverage": json.dumps([
                {"city_id": 1, "annee": 2023, "rows": 2, "priced": 2},
                {"city_id": 1, "annee": 2024, "rows": 2, "priced": 1},
            ]),
        }
        db.executemany("INSERT INTO metadata VALUES (?, ?)", fields.items())
    return fields["dataset_version"]


def checksum(path):
    """Hash the fixture bytes just as the publisher does."""
    return hashlib.sha256(path.read_bytes()).hexdigest()


def test_convert_latest_year_prices_and_units(tmp_path):
    """Convert REAL prices once using decimal half-up and keep missing prices null."""
    raw, catalogue = tmp_path / "raw.sqlite", tmp_path / "catalogue.sqlite"
    version = export_fixture(raw)
    digest = checksum(raw)
    convert(raw, catalogue, version, digest)
    assert checksum(raw) == digest
    with closing(sqlite3.connect(catalogue)) as db:
        assert db.execute("SELECT id, reference_year FROM cities").fetchall() == [(1, 2024)]
        assert db.execute("SELECT id, slug, unit FROM products ORDER BY id").fetchall() == [
            (12, "hcp-12", "g"), (13, "hcp-13", "ml"),
        ]
        assert db.execute(
            "SELECT product_id, price_milli_mad, reference_quantity FROM prices ORDER BY product_id"
        ).fetchall() == [(12, 7202, 1000), (13, None, 500)]


@pytest.mark.parametrize(("sql", "error"), [
    ("UPDATE metadata SET value='2.1' WHERE key='schema_version'", "schema_version"),
    ("UPDATE metadata SET value='[]' WHERE key='coverage'", "coverage"),
    ("UPDATE prices SET source_sheet='t 1'", "source sheet"),
    ("UPDATE products SET unite_fr='mystery' WHERE id=12", "unit"),
    ("UPDATE prices SET price_mad=1e999 WHERE product_id=12", "price"),
    ("UPDATE prices SET city_id=9", "foreign key"),
    ("CREATE VIEW foo AS SELECT id FROM cities", "schema"),
])
def test_reject_invalid_export(tmp_path, sql, error):
    """A matching digest still requires a valid schema, prices and provenance."""
    raw, catalogue = tmp_path / "raw.sqlite", tmp_path / "catalogue.sqlite"
    version = export_fixture(raw)
    with closing(sqlite3.connect(raw)) as db, db:
        db.execute(sql)
    with pytest.raises(SnapshotError, match=error):
        convert(raw, catalogue, version, checksum(raw))
    assert not catalogue.exists()


def test_reject_wrong_digest_and_version(tmp_path):
    """The release tag and checksum must agree with the exact delivered bytes."""
    raw, catalogue = tmp_path / "raw.sqlite", tmp_path / "catalogue.sqlite"
    version = export_fixture(raw)
    with pytest.raises(SnapshotError, match="checksum"):
        convert(raw, catalogue, version, "0" * 64)
    with pytest.raises(SnapshotError, match="dataset_version"):
        convert(raw, catalogue, "2026-12-16.2", checksum(raw))


def test_running_api_reads_the_next_catalogue_without_a_restart(tmp_path, monkeypatch):
    """Exercise the live publication probe through FastAPI's ordinary read routes."""
    first, second = tmp_path / "first.sqlite", tmp_path / "second.sqlite"
    v1, v2 = export_fixture(first, price=7.0), export_fixture(second, sequence=2, price=8.0)
    store = tmp_path / "store"
    monkeypatch.setenv("GOFTI_SNAPSHOT", str(store / "current.sqlite"))
    with first.open("rb") as stream:
        publish(stream, store, v1, checksum(first), None)
    client = TestClient(app)

    def read_http(url, timeout):
        """Route probe requests to the same mounted app instance used by shoppers."""
        from io import BytesIO

        response = client.get(url)
        assert response.status_code == 200
        return BytesIO(response.content)

    monkeypatch.setattr("snapshots.publish.urlopen", read_http)
    probe("http://testserver", catalogue_for(store, v1), v1)
    with second.open("rb") as stream:
        assert publish(stream, store, v2, checksum(second), "http://testserver") == f"Activated {v2}"
    coverage = client.get("/api/v1/coverage").json()
    assert coverage["cities"][0]["reference_year"] == 2024
    assert coverage["publication"]["dataset_version"] == v2
    page = client.get("/api/v1/products?city_id=1&q=Muscates")
    assert page.headers["X-Gofti-Dataset-Version"] == v2
    assert page.json()[0]["price_milli_mad"] == 8000
    with second.open("rb") as stream:
        assert publish(stream, store, v2, checksum(second), "http://testserver") == f"{v2} is already active"
    with first.open("rb") as stream, pytest.raises(SnapshotError, match="older"):
        publish(stream, store, v1, checksum(first), "http://testserver")


def test_failed_probe_restores_old_catalogue(tmp_path, monkeypatch):
    """A failed health or price check restores the previous link and blocks the bad version."""
    first, second = tmp_path / "first.sqlite", tmp_path / "second.sqlite"
    v1, v2 = export_fixture(first), export_fixture(second, sequence=2, price=8.0)
    store = tmp_path / "store"
    with first.open("rb") as stream:
        publish(stream, store, v1, checksum(first), None)

    def fail_new_probe(url, path, version):
        """Fail only after the new version has become visible through current.sqlite."""
        assert (store / "current.sqlite").resolve() == path
        if version == v2:
            raise SnapshotError("Synthetic failure on new version")

    monkeypatch.setattr("snapshots.publish.probe", fail_new_probe)
    with second.open("rb") as stream, pytest.raises(SnapshotError, match="Synthetic failure"):
        publish(stream, store, v2, checksum(second), "http://testserver")
    assert (store / "current.sqlite").resolve() == catalogue_for(store, v1)
    with second.open("rb") as stream, pytest.raises(SnapshotError, match="failed activation"):
        publish(stream, store, v2, checksum(second), "http://testserver")


def test_interrupted_switch_is_recovered_before_new_delivery(tmp_path, monkeypatch):
    """A pending marker lets the next invocation recover after a killed publisher."""
    files = [tmp_path / f"v{number}.sqlite" for number in (1, 2, 3)]
    first, second, third = files
    v1, v2, v3 = (export_fixture(path, sequence=i) for i, path in enumerate(files, 1))
    store = tmp_path / "store"
    with first.open("rb") as stream:
        publish(stream, store, v1, checksum(first), None)
    candidate = catalogue_for(store, v2)
    candidate.parent.mkdir()
    convert(second, candidate, v2, checksum(second))
    record_pending(store, v1, v2)
    switch_link(store, v2)
    observed = []

    def remember_probe(url, path, version):
        """Observe each version that is actually selected when probed."""
        assert (store / "current.sqlite").resolve() == path
        observed.append(version)

    monkeypatch.setattr("snapshots.publish.probe", remember_probe)
    with third.open("rb") as stream:
        publish(stream, store, v3, checksum(third), "http://testserver")
    assert observed == [v1, v1, v3]
    assert candidate.with_name("rejected").is_file()
    assert not (store / "pending.json").exists()


def test_reject_recycled_identity_and_changed_release_bytes(tmp_path, monkeypatch):
    """An otherwise valid export cannot recycle a product ID or rewrite a released version."""
    first, changed = tmp_path / "first.sqlite", tmp_path / "changed.sqlite"
    v1 = export_fixture(first)
    store = tmp_path / "store"
    with first.open("rb") as stream:
        publish(stream, store, v1, checksum(first), None)
    export_fixture(changed, price=10.0)
    with changed.open("rb") as stream, pytest.raises(SnapshotError, match="different checksum"):
        publish(stream, store, v1, checksum(changed), None)
    with closing(sqlite3.connect(changed)) as db, db:
        db.execute("UPDATE products SET produit_fr='Autre identité' WHERE id=12")
        db.execute("UPDATE metadata SET value='2026-12-16.2' WHERE key='dataset_version'")
    monkeypatch.setattr("snapshots.publish.probe", lambda *_: None)
    with changed.open("rb") as stream, pytest.raises(SnapshotError, match="identity"):
        publish(stream, store, "2026-12-16.2", checksum(changed), "http://testserver")
    assert (store / "current.sqlite").resolve() == catalogue_for(store, v1)
