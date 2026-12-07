import os
import sqlite3
from contextlib import closing, contextmanager
from pathlib import Path

from pydantic import ValidationError

from .schemas import Publication


class SnapshotUnavailable(Exception):
    """The configured database could not serve the request."""


@contextmanager
def open_snapshot():
    path = os.environ.get("GOFTI_SNAPSHOT")
    if not path:
        raise SnapshotUnavailable("GOFTI_SNAPSHOT is unset")

    uri = Path(path).resolve().as_uri() + "?mode=ro"
    try:
        with closing(sqlite3.connect(uri, uri=True)) as db:
            db.row_factory = sqlite3.Row
            yield db
    except sqlite3.DatabaseError as error:
        raise SnapshotUnavailable("Unable to read the configured snapshot") from error


def list_cities():
    with open_snapshot() as db:
        return db.execute(
            "SELECT id, name, reference_year FROM cities ORDER BY name, id"
        ).fetchall()


def search_products(city_id: int, query: str, limit: int, offset: int):
    with open_snapshot() as db:
        city = db.execute(
            "SELECT reference_year FROM cities WHERE id = ?", (city_id,)
        ).fetchone()
        if city is None:
            return None
        return db.execute(
            """
            SELECT p.id, p.name, p.slug, c.name AS category, p.unit,
                   v.reference_quantity, v.price_milli_mad, ? AS reference_period
              FROM products p
              JOIN categories c ON c.id = p.category_id
              LEFT JOIN prices v ON v.product_id = p.id AND v.city_id = ?
             WHERE instr(lower(p.name), lower(?)) > 0
             ORDER BY p.name COLLATE NOCASE, p.id
             LIMIT ? OFFSET ?
            """,
            (city["reference_year"], city_id, query.strip(), limit, offset),
        ).fetchall()


def read_publication() -> Publication:
    with open_snapshot() as db:
        fields = dict(db.execute("SELECT key, value FROM metadata"))
    try:
        return Publication.model_validate(fields)
    except ValidationError as error:
        raise SnapshotUnavailable("Invalid publication metadata") from error
