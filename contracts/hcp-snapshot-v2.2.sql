-- DATA-01 publisher format observed in hcp-2026-12-16.1.sqlite.
PRAGMA foreign_keys = ON;
PRAGMA journal_mode = DELETE;

CREATE TABLE cities (
    id INTEGER PRIMARY KEY CHECK (id > 0),
    name TEXT NOT NULL UNIQUE CHECK (length(trim(name)) > 0),
    name_ar TEXT CHECK (length(trim(name_ar)) > 0)
) STRICT;

CREATE TABLE categories (
    id INTEGER PRIMARY KEY CHECK (id > 0),
    name TEXT NOT NULL UNIQUE CHECK (length(trim(name)) > 0),
    name_ar TEXT CHECK (length(trim(name_ar)) > 0)
) STRICT;

CREATE TABLE products (
    id INTEGER PRIMARY KEY CHECK (id > 0),
    category_id INTEGER NOT NULL REFERENCES categories(id),
    produit_fr TEXT NOT NULL CHECK (length(trim(produit_fr)) > 0),
    produit_ar TEXT CHECK (length(trim(produit_ar)) > 0),
    unite_fr TEXT NOT NULL CHECK (length(trim(unite_fr)) > 0),
    unite_ar TEXT CHECK (length(trim(unite_ar)) > 0),
    UNIQUE (category_id, produit_fr, unite_fr)
) STRICT;

CREATE TABLE prices (
    city_id INTEGER NOT NULL REFERENCES cities(id),
    product_id INTEGER NOT NULL REFERENCES products(id),
    annee INTEGER NOT NULL CHECK (annee BETWEEN 1900 AND 2100),
    price_mad REAL CHECK (price_mad >= 0),
    source_workbook TEXT NOT NULL CHECK (length(trim(source_workbook)) > 0),
    source_sheet TEXT NOT NULL CHECK (length(trim(source_sheet)) > 0),
    PRIMARY KEY (city_id, product_id, annee)
) STRICT;

CREATE INDEX prices_by_product_year ON prices(product_id, annee);
CREATE INDEX prices_by_city_year ON prices(city_id, annee);

CREATE TABLE metadata (
    key TEXT PRIMARY KEY CHECK (length(trim(key)) > 0),
    value TEXT NOT NULL CHECK (length(trim(value)) > 0)
) STRICT;
