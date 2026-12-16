import os
import sqlite3
import unicodedata
from contextlib import closing, contextmanager
from pathlib import Path

from pydantic import ValidationError

from .schemas import Publication


class SnapshotUnavailable(Exception):
    """The configured database could not serve the request."""


def search_text(value: str | None) -> str:
    """Ignore accents, Arabic vowel marks and common alef variants during search."""
    text = unicodedata.normalize("NFKD", (value or "").casefold())
    return "".join(char for char in text if not unicodedata.combining(char) and char != "ـ")


def arabic_name(db: sqlite3.Connection, table: str, alias: str = "") -> str:
    """Use the optional label when a snapshot has it and support older snapshots."""
    columns = db.execute("SELECT name FROM pragma_table_info(?)", (table,))
    return f"{alias}name_ar" if any(row[0] == "name_ar" for row in columns) else "NULL"


@contextmanager
def open_snapshot():
    """Open only the configured SQLite file in read-only mode. Close it when the query
    finishes, including when it raises an error."""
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
    """Return city IDs, display names and reference years in a stable order for the
    picker."""
    with open_snapshot() as db:
        return cities_from(db)


def cities_from(db: sqlite3.Connection):
    """Read the city labels and current periods on the caller's connection."""
    label = arabic_name(db, "cities")
    return db.execute(
        f"SELECT id, name, {label} AS name_ar, reference_year FROM cities ORDER BY name, id"
    ).fetchall()


def list_categories():
    """Use the snapshot's stable IDs so the catalog filters survive renamed labels."""
    with open_snapshot() as db:
        return categories_from(db)


def categories_from(db: sqlite3.Connection):
    """Read category labels without opening another generation of the snapshot."""
    label = arabic_name(db, "categories")
    return db.execute(f"SELECT id, name, {label} AS name_ar FROM categories ORDER BY name, id").fetchall()


def read_coverage():
    """Give startup a consistent set of cities, filters and release information."""
    with open_snapshot() as db:
        return cities_from(db), categories_from(db), publication_from(db)


def search_products(city_id: int, query: str, limit: int, offset: int, category_id: int | None = None):
    """Check the city first so the route can distinguish an unknown city from an empty
    search. Use a left join to keep products even when their price is missing."""
    with open_snapshot() as db:
        city = db.execute(
            "SELECT reference_year FROM cities WHERE id = ?", (city_id,)
        ).fetchone()
        if city is None:
            return None
        product_ar = arabic_name(db, "products", "p.")
        category_ar = arabic_name(db, "categories", "c.")
        db.create_function("search_text", 1, search_text, deterministic=True)
        normalized_query = search_text(query.strip())
        rows = db.execute(
            f"""
            SELECT p.id, p.name, {product_ar} AS name_ar, p.slug,
                   c.name AS category, {category_ar} AS category_ar, p.unit,
                   v.reference_quantity, v.price_milli_mad, ? AS reference_period
              FROM products p
              JOIN categories c ON c.id = p.category_id
              LEFT JOIN prices v ON v.product_id = p.id AND v.city_id = ?
             WHERE (instr(search_text(p.name), ?) > 0 OR instr(search_text({product_ar}), ?) > 0)
               AND (? IS NULL OR p.category_id = ?)
             ORDER BY p.name COLLATE NOCASE, p.id
             LIMIT ? OFFSET ?
            """,
            (city["reference_year"], city_id, normalized_query, normalized_query, category_id, category_id, limit, offset),
        ).fetchall()
        return rows, publication_from(db).dataset_version


def lookup_products(city_id: int, ids: list[int]):
    """Read city, metadata and prices from the same snapshot when rebuilding a basket."""
    with open_snapshot() as db:
        db.execute("BEGIN")
        city_ar = arabic_name(db, "cities")
        city = db.execute(
            f"SELECT id, name, {city_ar} AS name_ar, reference_year FROM cities WHERE id = ?", (city_id,)
        ).fetchone()
        if city is None:
            return None
        product_ar = arabic_name(db, "products", "p.")
        category_ar = arabic_name(db, "categories", "c.")
        placeholders = ", ".join("?" for _ in ids)
        rows = db.execute(
            f"""
            SELECT p.id, p.name, {product_ar} AS name_ar, p.slug,
                   c.name AS category, {category_ar} AS category_ar, p.unit,
                   v.reference_quantity, v.price_milli_mad, ? AS reference_period
              FROM products p
              JOIN categories c ON c.id = p.category_id
              LEFT JOIN prices v ON v.product_id = p.id AND v.city_id = ?
             WHERE p.id IN ({placeholders})
             ORDER BY p.id
            """,
            (city["reference_year"], city_id, *ids),
        ).fetchall()
        return city, rows, publication_from(db)


def publication_from(db: sqlite3.Connection) -> Publication:
    """Validate the metadata on a caller's connection so it can travel with prices."""
    fields = dict(db.execute("SELECT key, value FROM metadata"))
    try:
        return Publication.model_validate(fields)
    except ValidationError as error:
        raise SnapshotUnavailable("Invalid publication metadata") from error


def read_publication() -> Publication:
    """Convert the snapshot key-value table into the Publication model. Treat
    validation failures as unavailable data so the API can respond consistently."""
    with open_snapshot() as db:
        return publication_from(db)
