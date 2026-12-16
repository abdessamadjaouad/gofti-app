"""Validate a complete HCP export and build the integer-price Gofti catalogue."""

import hashlib
import json
import math
import re
import sqlite3
from contextlib import closing, contextmanager
from datetime import date, datetime
from decimal import ROUND_HALF_UP, Decimal
from pathlib import Path

CONTRACTS = Path(__file__).resolve().parents[2] / "contracts"
MAX_BYTES = 64 * 1024 * 1024
MAX_SAFE_INTEGER = 2**53 - 1
VERSION = re.compile(r"([0-9]{4}-[0-9]{2}-[0-9]{2})\.([1-9][0-9]{0,8})")


class SnapshotError(ValueError):
    """A rejected delivery that should leave the running catalogue untouched."""


def version_key(version: str) -> tuple[date, int]:
    """Compare release versions by calendar day and numeric daily sequence."""
    match = VERSION.fullmatch(version)
    if match:
        try:
            return date.fromisoformat(match[1]), int(match[2])
        except ValueError:
            pass
    raise SnapshotError("Invalid dataset version (expected YYYY-MM-DD.N)")


@contextmanager
def read_export(path: Path):
    """Open an independently copied, closed SQLite file without granting write access."""
    if not 100 <= path.stat().st_size <= MAX_BYTES:
        raise SnapshotError("Snapshot exceeds the supported file size or is empty")
    with path.open("rb") as file:
        header = file.read(100)
    # WAL would need a second file, so accept only standalone rollback-journal databases.
    if header[:16] != b"SQLite format 3\0" or header[18:20] != b"\x01\x01":
        raise SnapshotError("Expected a standalone SQLite file in DELETE journal mode")
    if any(Path(str(path) + suffix).exists() for suffix in ("-wal", "-shm", "-journal")):
        raise SnapshotError("Snapshot still has SQLite sidecar files")
    with closing(sqlite3.connect(path.resolve().as_uri() + "?mode=ro&immutable=1", uri=True)) as db:
        db.execute("PRAGMA trusted_schema = OFF")
        db.row_factory = sqlite3.Row
        yield db


def validate_schema(db: sqlite3.Connection) -> None:
    """Check ordinary STRICT tables, keys and foreign keys against the publisher DDL."""
    with closing(sqlite3.connect(":memory:")) as schema:
        schema.executescript((CONTRACTS / "hcp-snapshot-v2.2.sql").read_text())
        expected = list(schema.execute("SELECT name FROM sqlite_schema WHERE type='table'"))
        tables = {name for (name,) in expected}
        objects = db.execute("SELECT name, type FROM sqlite_schema WHERE type <> 'index'").fetchall()
        if {(row["name"], row["type"]) for row in objects} != {(name, "table") for name in tables}:
            raise SnapshotError("Unexpected snapshot schema objects")
        for row in db.execute("PRAGMA table_list"):
            if row["name"] in tables and (row["type"], row["strict"]) != ("table", 1):
                raise SnapshotError(f"Unexpected snapshot schema for {row['name']}")
        for name in sorted(tables):
            for pragma in ("table_info", "foreign_key_list"):
                statement = f'PRAGMA {pragma}("{name}")'
                if [tuple(row) for row in db.execute(statement)] != list(schema.execute(statement)):
                    raise SnapshotError(f"Unexpected snapshot schema for {name}")
    if [row[0] for row in db.execute("PRAGMA integrity_check")] != ["ok"]:
        raise SnapshotError("SQLite integrity check failed")
    if db.execute("PRAGMA foreign_key_check").fetchone() is not None:
        raise SnapshotError("SQLite foreign key check failed")


def latest_periods(db: sqlite3.Connection, declared: str) -> dict[int, int]:
    """Check declared city-year counts and select the newest priced period per city."""
    try:
        entries = json.loads(declared)
        if not isinstance(entries, list):
            raise ValueError
        expected = {}
        keys = ("city_id", "annee", "rows", "priced")
        for entry in entries:
            if not isinstance(entry, dict) or set(entry) != set(keys):
                raise ValueError
            city, year, rows, priced = (entry[key] for key in keys)
            if any(type(value) is not int for value in (city, year, rows, priced)):
                raise ValueError
            if (city, year) in expected or rows < 1 or not 0 <= priced <= rows:
                raise ValueError
            expected[city, year] = (rows, priced)
    except ValueError as error:
        raise SnapshotError("Invalid coverage metadata") from error
    actual = {(city, year): (rows, priced) for city, year, rows, priced in db.execute(
        "SELECT city_id, annee, COUNT(*), COUNT(price_mad) FROM prices GROUP BY city_id, annee"
    )}
    if not actual or actual != expected:
        raise SnapshotError("Declared coverage does not match the observations")
    latest = {}
    for city, year in sorted(actual):
        latest[city] = year
    if set(latest) != {row[0] for row in db.execute("SELECT id FROM cities")} or any(
        actual[city, year][1] == 0 for city, year in latest.items()
    ):
        raise SnapshotError("Each city needs a priced observation in its latest coverage year")
    return latest


def reference_unit(value: str) -> tuple[str, int]:
    """Normalize the quoted Table 17-21 measure while preserving its package size."""
    unit = "".join(value.casefold().split())
    if unit == "unité":
        return "piece", 1
    if unit == "kg":
        return "g", 1000
    if unit in {"l", "litre"}:
        return "ml", 1000
    if unit == "1/2l":
        return "ml", 500
    match = re.fullmatch(r"(?:[bp]\.)?([1-9][0-9]{0,5})(kg|g|cl|ml|l)", unit)
    if match:
        amount = int(match[1])
        base, multiplier = {
            "kg": ("g", 1000), "g": ("g", 1), "l": ("ml", 1000),
            "cl": ("ml", 10), "ml": ("ml", 1),
        }[match[2]]
        return base, amount * multiplier
    raise SnapshotError(f"Unsupported reference unit: {value!r}")


def milli_mad(value: float | None) -> int | None:
    """Keep missing prices null and round REAL values to the nearest thousandth of MAD."""
    if value is None:
        return None
    if not math.isfinite(value) or value < 0 or value > MAX_SAFE_INTEGER / 1000:
        raise SnapshotError("Invalid or out-of-range price in MAD")
    amount = int((Decimal(str(value)) * 1000).quantize(Decimal(1), rounding=ROUND_HALF_UP))
    if amount > MAX_SAFE_INTEGER:
        raise SnapshotError("Converted price exceeds the JavaScript safe integer range")
    return amount


def display_name(category: str | None, variant: str | None) -> str | None:
    """Give variants their heading without repeating a one-name product."""
    if category and variant and category.casefold() != variant.casefold():
        return f"{category} — {variant}"
    return variant


def convert(source: Path, destination: Path, version: str, sha256: str) -> None:
    """Verify a delivery and materialize the latest-period database for the read API."""
    day, _ = version_key(version)
    if source.stat().st_size > MAX_BYTES:
        raise SnapshotError("Snapshot exceeds the supported file size")
    with source.open("rb") as file:
        if hashlib.file_digest(file, "sha256").hexdigest() != sha256:
            raise SnapshotError("Snapshot checksum mismatch")
    with read_export(source) as db:
        validate_schema(db)
        fields = dict(db.execute("SELECT key, value FROM metadata"))
        for key, required in {
            "schema_version": "2.2", "dataset_version": version, "dataset_kind": "hcp",
            "snapshot_type": "full", "source": "HCP",
        }.items():
            if fields.get(key) != required:
                raise SnapshotError(f"Unexpected {key}; expected {required!r}")
        timestamp = fields.get("publication_date", "")
        try:
            if not re.fullmatch(r"[0-9]{4}-[0-9]{2}-[0-9]{2}T[0-9]{2}:[0-9]{2}:[0-9]{2}Z", timestamp):
                raise ValueError
            published = datetime.strptime(timestamp, "%Y-%m-%dT%H:%M:%SZ").date()
        except ValueError as error:
            raise SnapshotError("Invalid UTC publication_date") from error
        if published != day:
            raise SnapshotError("publication_date does not match the dataset version")
        latest = latest_periods(db, fields.get("coverage", ""))
        if max(latest.values()) > published.year:
            raise SnapshotError("Observation year is later than publication")
        for table in ("cities", "categories", "products"):
            if db.execute(f"SELECT 1 FROM {table} WHERE id NOT BETWEEN 1 AND ?", (MAX_SAFE_INTEGER,)).fetchone():
                raise SnapshotError(f"Invalid identifier in {table}")
        groups = {row[0]: tuple(row[1:]) for row in db.execute("SELECT id, name, name_ar FROM categories")}
        products, quantities, identities = [], {}, set()
        for row in db.execute(
            "SELECT id, category_id, produit_fr, produit_ar, unite_fr FROM products ORDER BY id"
        ):
            product, group, fr, ar, quoted = row
            identity = (group, fr, quoted)
            if identity in identities:
                raise SnapshotError("Duplicate product identity")
            identities.add(identity)
            unit, quantities[product] = reference_unit(quoted)
            group_fr, group_ar = groups[group]
            products.append((product, group, display_name(group_fr, fr), display_name(group_ar, ar),
                             f"hcp-{product}", unit))
        prices = []
        for city, product, year, value, workbook, sheet in db.execute(
            "SELECT city_id, product_id, annee, price_mad, source_workbook, source_sheet FROM prices"
        ):
            if sheet != "t 21" or not workbook.strip():
                raise SnapshotError("Unexpected source sheet or missing workbook; expected HCP Table 17-21")
            amount = milli_mad(value)
            if year == latest[city]:
                prices.append((city, product, amount, quantities[product], f"{workbook} · {sheet}"))
        cities = [(*tuple(row), latest[row["id"]]) for row in db.execute("SELECT id, name, name_ar FROM cities")]
    destination.touch(exist_ok=False)
    with closing(sqlite3.connect(destination)) as catalogue, catalogue:
        catalogue.executescript((CONTRACTS / "snapshot.draft.sql").read_text())
        catalogue.executemany("INSERT INTO cities VALUES (?, ?, ?, ?)", cities)
        catalogue.executemany("INSERT INTO categories VALUES (?, ?, ?)", [
            (group, *labels) for group, labels in groups.items()
        ])
        catalogue.executemany("INSERT INTO products VALUES (?, ?, ?, ?, ?, ?)", products)
        catalogue.executemany("INSERT INTO prices VALUES (?, ?, ?, ?, ?)", prices)
        catalogue.executemany("INSERT INTO metadata VALUES (?, ?)", {
            "schema_version": "1", "dataset_version": version, "dataset_kind": "hcp",
            "publication_date": published.isoformat(), "source": "Haut-Commissariat au Plan (HCP)",
            "source_ar": "المندوبية السامية للتخطيط (HCP)", "publisher_schema_version": "2.2",
            "source_sha256": sha256, "publisher_timestamp": timestamp,
        }.items())
        if catalogue.execute("PRAGMA integrity_check").fetchall() != [("ok",)]:
            raise SnapshotError("Generated catalogue failed its SQLite integrity check")
