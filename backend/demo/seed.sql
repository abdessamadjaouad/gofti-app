INSERT INTO cities (id, name, reference_year) VALUES (1, 'Casablanca', 2024);
INSERT INTO categories (id, name) VALUES (1, 'Légumes');
INSERT INTO products (id, category_id, name, slug, unit) VALUES
    (1, 1, 'Carottes', 'carottes-demo', 'g'),
    (2, 1, 'Tomates', 'tomates-demo', 'g');
INSERT INTO prices (city_id, product_id, price_milli_mad, reference_quantity, source) VALUES
    (1, 1, 12000, 1000, 'Données synthétiques'),
    (1, 2, NULL, 1000, 'Données synthétiques');
INSERT INTO metadata (key, value) VALUES
    ('schema_version', 'draft'),
    ('dataset_version', 'demo-1'),
    ('publication_date', '2025-01-01'),
    ('source', 'Données de démonstration · prix fictifs');
