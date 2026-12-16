# French copy inventory

This inventory records the pre-change demo. Follow the [V1 specification](../SPECIFICATION.md) when replacing copy about saved history, local storage and offline shopping.

This audit covers current text served to shoppers through the website and app, including strings delivered by the API or database. Repeated HTML text is listed where it occurs. HTML text split by markup appears as adjacent fragments. Values in braces below are dynamic fields.

## Public HTML and app entry

### frontend/index.html

- 7, meta description — Préparez vos courses avec Gofti. Composez votre panier, estimez son coût et retrouvez vos listes sur votre appareil.
- 10, text — Gofti · Préparez le budget de vos courses
- 21, text — Aller au contenu
- 24, aria-label — Gofti, accueil
- 25, aria-label — Navigation du site
- 26, text — Comment ça marche
- 27, text — Les données
- 29, text — Ouvrir Gofti
- 36, text — Pour vos courses au Maroc
- 37, text — Faites votre panier.
- 37, text — Prévoyez le budget.
- 38, text — Du pain aux légumes, choisissez vos produits et leurs quantités. Gofti vous donne une estimation en dirhams avant de partir faire vos courses.
- 40, text — Essayer Gofti
- 41, text — Comprendre les prix
- 43, text — Démonstration avec des prix fictifs
- 48, alt — Panier de marché garni de légumes, d’agrumes et de pain
- 52, text — Panier d’exemple
- 52, text — Total estimé
- 53, text — 10,50 MAD
- 60, text — De la liste au budget
- 61, text — Un outil pour les courses du quotidien, sur téléphone et sur ordinateur.
- 66, text — Trouvez vos produits
- 67, text — Choisissez votre ville, cherchez un produit ou explorez les rayons du catalogue.
- 71, text — Estimez votre panier
- 72, text — Ajustez les quantités et voyez le total évoluer. Gofti indique clairement les prix indisponibles.
- 76, text — Retrouvez vos estimations
- 77, text — Enregistrez un panier sur votre appareil et réutilisez la liste lors de vos prochaines courses.
- 84, text — La suite de Gofti
- 85, text — Le premier pilote se prépare à Casablanca.
- 86, text — Découvrir la source des données
- 89, text — Des prix de référence validés
- 89, text — Le pilote démarrera avec des relevés du Haut-Commissariat au Plan vérifiés par ville, produit et unité.
- 90, text — De nouvelles villes
- 90, text — Nous prévoyons d’ajouter les villes progressivement, selon les données disponibles et validées.
- 91, text — Des données actualisées
- 91, text — Les nouvelles données vérifiées pourront arriver dans Gofti au fil des publications.
- 98, aria-label — Gofti, accueil
- 99, text — À propos des données
- 100, text — Ouvrir l’application

### frontend/donnees/index.html

- 7, meta description — Comprendre la source des prix de Gofti, le rôle du HCP et la différence entre la démonstration et le futur pilote de Casablanca.
- 10, text — Gofti · Comprendre les données
- 13, text — Aller au contenu
- 16, aria-label — Gofti, accueil
- 17, aria-label — Navigation du site
- 18, text — Comment ça marche
- 19, text — Les données
- 21, text — Ouvrir Gofti
- 28, text — Retour à l’accueil
- 29, text — D’où viennent
- 29, text — les prix de Gofti ?
- 30, text — Découvrez le Haut-Commissariat au Plan, la source étudiée pour le pilote et ce que signifie le prix affiché dans votre panier.
- 31, text — L’application utilise actuellement des prix fictifs.
- 35, text — La source étudiée pour le pilote
- 37, text — Ville
- 37, text — Casablanca
- 38, text — Année des relevés
- 38, text — 2024
- 39, text — Publication
- 39, text — Annuaire statistique du Maroc, édition 2025
- 40, text — Référence
- 40, text — Tableau 17-21
- 42, text — Consulter les publications du HCP
- 48, text — De la source à l’estimation
- 49, text — Le montant affiché dépend du produit, de la quantité, de la ville et de la période observée.
- 54, text — Qu’est-ce que le HCP ?
- 55, text — Le Haut-Commissariat au Plan publie des statistiques sur le Maroc, notamment sur la population, l’économie et les prix.
- 56, text — Site institutionnel du HCP
- 60, text — Quels relevés sont utilisés ?
- 61, text — Pour le pilote, Gofti retient des prix en dirhams par produit et par unité, par exemple au kilo ou à la pièce. Les indices servent à mesurer l’évolution des prix dans le temps.
- 65, text — Comment Gofti calcule le total ?
- 66, text — Gofti adapte le prix de référence à la quantité choisie. Si un prix manque, le panier affiche un sous-total. Les montants restent indicatifs et peuvent différer des prix en magasin.
- 73, text — Un exemple de calcul
- 74, text — Avec un prix de référence fictif de 12 MAD le kilo, 500 g coûtent environ 6 MAD.
- 75, text — Essayer avec mon panier
- 77, text — 500 g à 12 MAD / kg
- 77, text — 6,00 MAD
- 83, aria-label — Gofti, accueil
- 84, text — À propos des données
- 85, text — Ouvrir l’application

### frontend/app/index.html

- 10, text — Gofti · Mon panier de courses

## App interface

### App shell and notifications

- Navigation labels — Accueil, Panier, Historique, Plus
- Navigation aria-label — Navigation principale
- Header logo alt — Gofti — Accueil
- Header link — Découvrir Gofti
- Home title and introduction — Préparez vos courses · Estimez votre budget avant d’aller au marché.
- Source label with conditional suffix — {source} · Référence {year}
- Basket summary aria-label — Résumé du panier
- Basket summary and bottom bar — Mon panier · 1 autre produit · {count} autres produits · Total estimé · Sous-total connu · Voir mon panier · Ajoutez vos produits pour voir le total estimé.
- Connectivity and loading — Hors connexion. Le panier et l’historique restent disponibles. · Actualisation des prix… · Chargement des villes… · Les villes sont indisponibles pour le moment. · Réessayer · Reconnectez-vous pour rechercher un produit ou changer de ville. · Vérifier la connexion · Choisissez une ville pour consulter les prix. · Aucune ville disponible.
- Storage and basket errors — L’enregistrement sur cet appareil a échoué. · Les données enregistrées ne peuvent pas être chargées. · Impossible d’actualiser les prix. Le panier et la ville sont inchangés. Réessayez. · Aucune ville disponible pour actualiser ce panier. · Les prix ont été mis à jour. Actualisez les prix dans votre panier avant d’ajouter des produits. · La quantité maximale est atteinte.
- Confirmations — Remplacer le panier actuel par cette liste ? · Vider le panier actuel ? · Supprimer cette estimation de l’historique ? · Effacer toutes les estimations enregistrées ?
- Completion notices — Estimation enregistrée dans l’historique. · Estimation supprimée. · Historique effacé.

Source files: `frontend/src/main.tsx`.

### Catalogue, city and photo

- City picker — Ville · Choisir une ville · Fermer · {cityName}
- Filters — Rechercher un produit (aria-label) · Rechercher un produit… (placeholder) · Catégorie · Toutes les catégories · {categoryName}
- Product list — Produits · {categoryName} · {productName} · Prix indisponible · {amount} / {quantity} {unit}
- Add button aria-label — Ajouter {productName}
- Photo alt or fallback aria-label — {productName} · Photo indisponible
- Catalogue statuses and controls — Chargement de la suite… · Chargement des produits… · Impossible de charger la suite du catalogue. · Le catalogue est indisponible. · Aucun produit trouvé. · {count} produits affichés · Réessayer · Voir plus

Source files: `Catalog.tsx`, `CityPicker.tsx`, `ChoicePicker.tsx`, `ProductPhoto.tsx` under `frontend/src/`.

### Basket and quantity form

- Empty state — Mon panier · Votre panier est vide. · Choisir un produit
- Line and total — {cityName} · Référence {year} · {source} · {productName} · Prix indisponible · {quantity} {unit} · Estimation incomplète. Un ou plusieurs prix sont indisponibles. · Total estimé · Sous-total connu
- Basket controls — Modifier · Retirer · Enregistrer l’estimation · Actualiser les prix · Vider le panier
- Button aria-labels — Modifier la quantité de {productName} · Retirer {productName}
- Quantity form — {productName} (dialog title) · Quantité ({unit}) · Saisissez un nombre entier positif. · Saisissez une quantité positive, avec trois décimales au maximum. · Annuler · Appliquer
- Formatters — kg · L · pièce · {amount} MAD · decimal comma and grouping in money and quantities

Source files: `BasketView.tsx`, `BasketDetails.tsx`, `basket.ts` under `frontend/src/`.

### History

- History list — Historique · Aucun panier enregistré · Enregistrez une estimation depuis votre panier pour la retrouver ici.
- Estimate summary — {cityName} · {formattedDate} · {count} produit / {count} produits · {amount} · Total estimé · Sous-total connu
- Detail — Retour à l’historique · {cityName} · Enregistré le {formattedDate} · Référence {year} · {source} · Produits du panier · Réutiliser ce panier · Supprimer cette estimation
- The detail reuses the basket lines and total strings listed above. Dates currently use `fr-FR` for short date and time.

Source file: `frontend/src/HistoryView.tsx`.

### Settings and information

- Settings home — Plus · Préférences · Apparence · Choisir l’apparence · Comme l’appareil · Suit le thème de votre appareil. · Clair · Sombre · Informations · À propos · Gofti et la source des prix · Installation et données · Accès hors connexion et historique
- About Gofti — Retour aux réglages · À propos de Gofti · Estimer le coût de ses courses · Gofti vous aide à préparer votre budget avant d’aller au marché. Les prix sont indicatifs et peuvent différer de ceux des commerçants.
- Source details — Source des prix · Source · {source} · Ville et période · {cityName} · {year} · Mise à jour · {publicationDate} · Les informations sur les prix sont indisponibles pour le moment. · Comprendre les données de Gofti · Crédits photographiques
- Installation — Installation et données locales · Installer Gofti · Ouvrez le menu du navigateur. Sur iPhone, ouvrez le menu de partage. · Choisissez « Installer l’application » ou « Sur l’écran d’accueil » si l’option est proposée.
- Offline and local storage — Hors connexion · Après une première visite en ligne, vous pouvez retrouver vos estimations et modifier les quantités du panier. Rechercher un produit ou actualiser les prix demande une connexion. · Données sur cet appareil · Votre panier et vos estimations restent dans ce navigateur. Effacer les données du site les supprime. · Effacer l’historique

Source file: `frontend/src/SettingsView.tsx`.

## API, snapshot and installed app

- API error responses — Les données sont indisponibles. (503) · Ville inconnue. (404 from catalogue and lookup). FastAPI also generates English validation details for invalid requests. The current client displays its own localized message on request failures.
- Demo cities — Casablanca · Rabat · Marrakech · Agadir · Fès
- Demo categories — Légumes · Fruits · Viandes et poissons · Épicerie · Produits laitiers et œufs · Boissons · Maison
- Demo products — All 87 French product labels are in the [Casablanca product mapping](casablanca-bilingual-source.md).
- Source labels — Données de démonstration · prix fictifs (publication metadata) · Données synthétiques (price provenance). Arbitrary production provenance is dataset content. Saved baskets can contain earlier source text, city and product names.
- Manifest — Gofti · Mon panier de courses (name) · Gofti (short name) · fr (language). The service worker has no user-facing copy. Browser-native dialog buttons and install prompts follow browser or OS language.
- Photo credits — Gofti — Crédits photographiques · Carottes · domaine public · Tomates · licence CC BY-SA 3.0. · Les photos ont été recadrées, redimensionnées et converties en WebP. Les versions adaptées des photos sous CC BY-SA conservent la licence indiquée. Les photos illustrent les produits à titre indicatif. Attribution names, original titles, license codes and URLs are source records.
- No email templates, mail links or email forms were found in the current website, app or API. README guides and their screenshots are repository documentation.

Sources: `backend/app/main.py`, `backend/demo/seed.sql`, `frontend/public/manifest.webmanifest`, `frontend/public/images/credits.txt`.
