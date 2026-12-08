-- DATA-01 discussion draft. Build offline in a new file with SQLite 3.37+.
-- Confirm precision, unit vocabulary, period format and release procedure
-- with both engineers before adopting this schema.
PRAGMA foreign_keys = ON;

-- Keep identifiers and slugs stable across releases. Never recycle them.
-- Bilingual demo exports populate name_ar. A legacy French snapshot may omit it.
CREATE TABLE cities (
    id INTEGER PRIMARY KEY,
    name TEXT NOT NULL UNIQUE,
    name_ar TEXT CHECK (length(trim(name_ar)) > 0),
    reference_year INTEGER NOT NULL CHECK (reference_year BETWEEN 1000 AND 9999)
) STRICT;

CREATE TABLE categories (
    id INTEGER PRIMARY KEY,
    name TEXT NOT NULL UNIQUE,
    name_ar TEXT CHECK (length(trim(name_ar)) > 0)
) STRICT;

CREATE TABLE products (
    id INTEGER PRIMARY KEY,
    category_id INTEGER NOT NULL REFERENCES categories(id),
    name TEXT NOT NULL,
    name_ar TEXT CHECK (length(trim(name_ar)) > 0),
    slug TEXT NOT NULL UNIQUE,
    unit TEXT NOT NULL CHECK (unit IN ('g', 'ml', 'piece'))
) STRICT;
CREATE INDEX products_by_category ON products(category_id, name, id);

-- One period per city in the consultation snapshot. All rows for a city
-- must refer to cities.reference_year. Keep older periods in the ETL.
-- Example: reference_quantity = 500 with unit = 'ml' means half a litre.
-- Price is in thousandths of MAD to retain three decimal places.
-- Reject finer source precision until a rounding rule is agreed.
-- A missing row or NULL price means unavailable. Never backfill older years.
CREATE TABLE prices (
    city_id INTEGER NOT NULL REFERENCES cities(id),
    product_id INTEGER NOT NULL REFERENCES products(id),
    price_milli_mad INTEGER CHECK (price_milli_mad >= 0),
    reference_quantity INTEGER NOT NULL CHECK (reference_quantity > 0),
    source TEXT NOT NULL,
    PRIMARY KEY (city_id, product_id)
) STRICT;

-- Required keys to validate before publication: schema_version,
-- dataset_version, publication_date (YYYY-MM-DD), source.
-- Obtain reference periods from cities.reference_year.
CREATE TABLE metadata (
    key TEXT PRIMARY KEY,
    value TEXT NOT NULL
) STRICT;
