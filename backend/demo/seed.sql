-- Product headings and variants come from HCP Table 17-21, 2025 edition.
-- Coverage and price differences below form a fictional test scenario.
INSERT INTO cities (id, name, reference_year) VALUES
    (1, 'Casablanca', 2024),
    (2, 'Rabat', 2024),
    (3, 'Marrakech', 2024),
    (4, 'Agadir', 2024),
    (5, 'Fès', 2024);

INSERT INTO categories (id, name) VALUES
    (1, 'Légumes'),
    (2, 'Fruits'),
    (3, 'Viandes et poissons'),
    (4, 'Épicerie'),
    (5, 'Produits laitiers et œufs'),
    (6, 'Boissons');

-- The original two IDs and slugs keep existing demo baskets and photos usable.
INSERT INTO products (id, category_id, name, slug, unit) VALUES
    (1, 1, 'Carottes — Muscates', 'carottes-demo', 'g'),
    (2, 1, 'Tomates — Grosses', 'tomates-demo', 'g'),
    (3, 1, 'Pomme de terre — Rouge', 'pomme-de-terre-rouge-demo', 'g'),
    (4, 1, 'Oignons — Secs', 'oignons-secs-demo', 'g'),
    (5, 1, 'Choux-fleurs — Tout-venant', 'choux-fleurs-demo', 'g'),
    (6, 2, 'Oranges — Navels', 'oranges-navels-demo', 'g'),
    (7, 2, 'Bananes — Locales', 'bananes-locales-demo', 'g'),
    (8, 2, 'Pomme — Golden locale', 'pomme-golden-locale-demo', 'g'),
    (9, 3, 'Poulet — Roumi préparé', 'poulet-roumi-prepare-demo', 'g'),
    (10, 3, 'Sardines — Petit', 'sardines-petit-demo', 'g'),
    (11, 4, 'Couscouss — En paquet à base de blé', 'couscouss-en-paquet-demo', 'g'),
    (12, 4, 'Pain — Baguette', 'pain-baguette-demo', 'piece'),
    (13, 4, 'Pates alimentaires — Spaghetti aux oeufs', 'spaghetti-aux-oeufs-demo', 'g'),
    (14, 4, 'Lentilles — En vrac', 'lentilles-en-vrac-demo', 'g'),
    (15, 5, 'Lait frais — Pasteurisé', 'lait-frais-pasteurise-demo', 'ml'),
    (16, 5, 'Oeufs — Oeufs industriels', 'oeufs-industriels-demo', 'piece'),
    (17, 5, 'Yaourt — Vanille', 'yaourt-vanille-demo', 'piece'),
    (18, 6, 'Eaux minerales — Non gazeuses', 'eaux-minerales-non-gazeuses-demo', 'ml');

-- Every base price is invented in thousandths of MAD. Reference quantities
-- preserve the source units, so 250 g of pasta is one reference quantity.
WITH base(product_id, price_milli_mad, reference_quantity) AS (
    VALUES
        (1, 12000, 1000), (2, 8000, 1000), (3, 7000, 1000),
        (4, 6500, 1000), (5, 8500, 1000), (6, 9000, 1000),
        (7, 14000, 1000), (8, 15500, 1000), (9, 39000, 1000),
        (10, 22000, 1000), (11, 21000, 1000), (12, 1500, 1),
        (13, 7000, 250), (14, 21000, 1000), (15, 4500, 500),
        (16, 1600, 1), (17, 3000, 1), (18, 5500, 1500)
), city_scenario(city_id, price_percent) AS (
    VALUES (1, 100), (2, 108), (3, 104), (4, 94), (5, 97)
)
INSERT INTO prices (city_id, product_id, price_milli_mad, reference_quantity, source)
SELECT city_id, product_id,
       price_milli_mad * price_percent / 100,
       reference_quantity,
       'Données synthétiques'
  FROM city_scenario
 CROSS JOIN base;

INSERT INTO metadata (key, value) VALUES
    ('schema_version', 'draft'),
    ('dataset_version', 'demo-3'),
    ('publication_date', '2025-01-01'),
    ('source', 'Données de démonstration · prix fictifs');
