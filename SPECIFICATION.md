# Gofti | MVP Specification

| Field | Value |
| --- | --- |
| Reference | GOFTI-CDC-002 |
| Version | 2.1 application baseline for V1 |
| Date | 2026-12-16 |
| Status | V1 implemented. The Casablanca snapshot is validated locally. Joint pilot acceptance pending. |
| Source | Gofti_Cahier_des_charges_v2.0.pdf and the online-only V1 decisions |
| Team | 1 Software Engineer, 1 Data Engineer |
| Audience | Developers, maintainers and coding agents |
| Market / UI languages | Morocco / French and Moroccan Arabic |

## 0. How to use this specification

This file is the implementation-oriented English counterpart of the Gofti v2.0 cahier des charges. Preserve the functional requirement IDs (`EF-*`), business rule IDs (`RM-*`), non-functional requirement IDs (`ENF-*`) and integration requirement IDs (`DATA-01`, `API-01`) in implementation tasks and acceptance tests. EF-07 and EF-08 retain their IDs for deferred V2 behavior. EF-11 now covers the connection requirement and recovery. EF-12 covers sharing.

- **MUST / MUST NOT:** mandatory requirements of the proposed baseline.
- **Target:** a design goal to verify through measurement, not an existing measured result.
- **TBD:** an unresolved decision requiring team validation. Do not silently treat a proposed implementation as an approved contract.

### Coding agent instructions

1. Read this file, repository instructions, existing code and relevant contracts before making changes.
2. Implement only the requested MVP scope. Prefer the simplest correct implementation and reuse existing code when appropriate.
3. Apply Clean Code, Clean Architecture, SOLID, KISS, YAGNI, DRY and separation of concerns pragmatically. Keep business rules independent of the UI, HTTP and storage mechanisms. Do not create unnecessary layers, interfaces or abstractions.
4. Preserve the selected stack. Do not introduce dependencies or change architecture without a concrete justification. Significant scope or architecture changes require approval from both project owners and an update to the specification.
5. Use English for code, identifiers and technical documentation. Localize shopper-facing text in French and Moroccan Arabic.
6. Add or update tests for critical behavior. Run relevant tests, type checks and builds where available; report failures or checks not performed.
7. Never present fixtures, mock prices or generated data as authentic HCP data. Keep test data clearly separated from production data.
8. Document setup, testing, deployment, important decisions and mobile performance implications. Do not hardcode secrets.
9. If a TBD blocks implementation, surface the missing decision and continue with unrelated work where possible. Do not invent source data, final contracts or unsupported business rules.

## 1. Product overview and scope

Gofti is a free mobile-first web application for Moroccan consumers who want to estimate grocery costs before going to the market. It uses public price data from the Haut-Commissariat au Plan (HCP). Estimates are statistical and do not represent guaranteed merchant prices.

### Objectives

- Estimate the cost of a grocery basket for a covered city.
- Make food products, prices and measurement units easy to find and understand.
- Provide a fast, intuitive experience on inexpensive smartphones with limited memory and connectivity.
- Produce validated, reusable open-data assets independently of the application.
- Minimize development, hosting and maintenance costs.

### Target users

Moroccan households, families, students and consumers planning food expenditure. No registration or payment is required. The website and app offer French and Moroccan Arabic under equivalent locale URLs.

### In scope

City selection, product catalog, text search, category filters, real product photographs, grocery basket, quantity changes, price estimation, basket sharing, History preview, data source information, standalone installation, connection recovery, and an independent data pipeline with a read-only consultation API.

### Out of scope

V2 covers accounts and database-backed baskets and History. V1 excludes offline shopping, persistent shopper state, automatic geolocation, barcode scanning, voice search, AI features, merchant or supermarket comparisons, real-time prices, native mobile apps, background synchronization, push notifications, payments, advanced monthly budgeting, administration UI, languages beyond French and Moroccan Arabic, and microservices.

### Data feasibility gate

Before integrating production prices, verify the actual HCP files contain monetary prices usable by product, measurement unit, city and reference period. Consumer price indices alone are not prices in MAD. The HCP dataset has not been audited as part of this specification. Do not fabricate prices or silently substitute another data source.

## 2. Functional requirements

V1 requires the behavior below. EF-07 and EF-08 retain the V2 saving and reuse requirements.

| ID | Requirement | Expected behavior |
| --- | --- | --- |
| EF-01 | City selection | Load cities from the snapshot. Automatically select the sole city. Allow city selection for the current session when several are available. |
| EF-02 | Catalog | Browse products, search by name, filter by category and paginate results. |
| EF-03 | Product information | Display name, real photograph or fallback, estimated price, unit and reference period. Clearly identify unavailable prices. |
| EF-04 | Basket | Add and remove products, edit quantities, clear the basket. Keep it in app memory. Explain that closing or refreshing clears it and request a browser leave confirmation for a nonempty basket where supported. |
| EF-05 | Estimation | Compute line costs and basket total according to the business rules. Clearly identify incomplete estimates. |
| EF-06 | City change | Preserve basket products and quantities, retrieve prices for the new city and recalculate. Handle failed refreshes without misrepresenting stale prices. |
| EF-07 | History | V1 keeps a clickable History tab with a coming-soon screen. V2 adds account-based saving, viewing and deletion of immutable estimates. |
| EF-08 | Reuse history | Deferred to V2. Reconstruct a basket at currently available prices while keeping the saved estimate intact. |
| EF-09 | Information | Present Gofti, HCP, reference periods, data update date and the estimated nature of prices. |
| EF-10 | Installation | Support a standalone home-screen shortcut on compatible browsers. Launch directly into the app in the language used at installation. Keep normal web access. |
| EF-11 | Connection required | Gate shopping on a successful API startup. Pause when disconnected, offer Retry and recover on reconnection while keeping the running basket. |
| EF-12 | Share basket | Share localized basket text through the device share sheet with a copy-text fallback. Include city, items, quantities, estimated prices and the total or known subtotal. |

**Primary user flow:** select city → search for product → add to basket → adjust quantities → view estimate → optionally share basket.

## 3. User interface and mobile experience

### 3.1 Screens

Use a persistent bottom navigation bar with four localized labels. Use the locale URL as the source of truth. Keep the active view and in-memory basket when shoppers switch languages. Neutral URLs default to French. Mirror reading direction and directional controls in Arabic.

| Screen | Content |
| --- | --- |
| Accueil | City selector, search, category filters, product catalog and prices. |
| Panier | Selected products, quantities, line costs, total or known subtotal, temporary-basket notice and share action. |
| Historique | Coming-soon screen for saving estimates with a future account. |
| Plus | Project information, HCP source, periods, installation and appearance. Follow the device theme by default and allow a session-only override. |

Use the existing visual prototype as the design reference. Keep layouts mobile-first, clean and responsive, with comfortable touch targets, limited animations and no horizontal overflow at 320 CSS pixels or above. Handle loading, empty results, connection and service failures and unavailable prices explicitly.

### 3.2 Visual identity

Logo: green basket with a red motif, consistent with the existing prototype.

| Token | Value |
| --- | --- |
| Primary | `#166534` |
| Secondary | `#22C55E` |
| Background | `#F8FAF8` |
| Card | `#FFFFFF` |
| Text | `#17221B` |
| Warning | `#F59E0B` |

Use Inter with an optimized, locally hosted WOFF2 file and a system font fallback. Use native CSS. Ensure sufficient contrast for text and controls; the palette is not a requirement to use every color for text.

### 3.3 Product images

- Use one generic **real product photograph** per product, shared across cities. Do not use SVG illustrations as the primary product representation.
- Host photos as static application assets, associated with the stable product `slug`. Image management belongs to Gofti App, not the HCP ETL pipeline.
- Use WebP; target 200 × 200 pixels and 10–20 KB per thumbnail.
- Lazy-load images outside the viewport. Reserve image dimensions to avoid layout shifts. Cache static assets through standard browser caching.
- Provide a lightweight fallback when a photo is absent or fails to load. Provide appropriate alternative text.
- Use images with suitable usage rights and retain license/source information. Image sources are TBD.

### 3.4 Installation, connectivity and caching

Serve a web app manifest, install icons and the standalone app over HTTPS.
Preserve existing shortcut identity and legacy entry URLs. New shortcuts open
the matching localized app. Keep the public site on separate routes.

- Load coverage and publication information before enabling shopping. Show loading,
  use a bounded timeout and offer Retry. Distinguish connection loss from an
  unavailable service when the app can determine the cause.
- Pause shopping while disconnected. Retry in place when requested and when the
  browser reports reconnection. Preserve basket contents while the app stays open
  and avoid continuous polling. Use actual request outcomes to detect API failure
  even when the device reports a connection.
- On recovery, compare dataset versions. If the version changed, refresh prices for
  the same products and city, preserve quantities and notify the shopper after
  success. Keep old prices tied to their original city and period until refreshed.
- Keep a failed search and its retry in the catalog. A failed city change preserves
  the previous city, basket and prices. A failed photo uses the existing fallback.
  Missing prices produce an incomplete estimate.
- Allow ordinary HTTP caching for static assets, including lazy-loaded thumbnails
  once viewed. Skip catalog-wide preloading and keep API results out of persistent
  caches. Keep the SQLite file outside the public directory.
- An offline launch with an installed service worker can show a small, branded
  connection screen in the launch language, with Retry. Cache only the assets
  needed for that screen in the service worker. A fresh browser can show its own
  connection error.
- Retire old Gofti offline caches on upgrade. Stop reading and writing the old
  shopper records and leave them untouched. Deletion or export is a separate
  decision. Keep new shopper state out of persistent browser storage and URLs.

## 4. Architecture and technology stack

Two independent projects communicate through a versioned data publication contract.

```text
GOFTI DATA (independent pipeline)

HCP CSV -> DuckDB + dbt -> Validated reusable data
                                   |
                                   v
                          Versioned SQLite snapshot
                                   |
GOFTI APP                          v

                        FastAPI (read-only API)
                                   |
                                   v
                        Preact PWA (browser)
                                   |
                                   v
                        Active basket (app memory)
```

The application must function with the last valid deployed SQLite snapshot while the ETL pipeline is stopped. Curated data remains available for future analysis or other applications. The data pipeline must not depend on Gofti App.

| Layer | Technology |
| --- | --- |
| Frontend | Preact, TypeScript, Vite, native CSS |
| HTTP client | Native Fetch API |
| Mobile web | PWA, manifest and minimal connection fallback service worker |
| Shopper state | In-memory basket and preferences |
| Backend | Python, FastAPI, Pydantic |
| Database access | Python standard library `sqlite3` |
| Published consultation database | SQLite, read-only at API runtime |
| Analytical database | DuckDB |
| Data transformation | dbt |
| Source format | HCP CSV |
| Testing | Vitest, Pytest, dbt tests |
| Mobile performance checks | Lighthouse, Chrome DevTools, physical smartphones |
| Source control and delivery | Git, GitHub, Docker, GitHub Actions |

No runtime dependency on DuckDB, dbt or source CSVs in Gofti App. No SQLAlchemy, Alembic, server-side cache, external frontend state library, server-side basket or distributed architecture for the MVP. Avoid additional dependencies unless a real requirement justifies them.

## 5. Data engineering and publication

### 5.1 Source and pipeline

HCP is the exclusive price data source for the MVP. Ingest CSV files; clean and normalize product and city names; classify products; standardize measurement units; handle missing values and duplicates; validate prices and periods; preserve source traceability; publish validated data.

### 5.2 Logical data model

The following is a logical model, not an approved physical SQL schema.

| Table | Main fields |
| --- | --- |
| `cities` | `id`, `name` |
| `categories` | `id`, `name` |
| `products` | `id`, `category_id`, `name`, `slug`, `unit` |
| `prices` | `id`, `product_id`, `city_id`, `price`, `reference_quantity`, `reference_period`, `source` |
| `metadata` | `key`, `value` |

City, category and product identifiers, and product slugs, must remain stable across publications. Define primary and foreign keys, uniqueness constraints, nullability and indexes for actual lookup and filtering patterns. A reference quantity must be strictly positive. A valid numeric price must be non-negative; missing prices must remain explicitly missing, never converted to zero.

### 5.3 DATA-01: Publication contract

| Area | Requirement |
| --- | --- |
| Schema | Versioned DDL; define data types, keys, nullability, uniqueness, period format and reference units. |
| Metadata | Schema version, dataset version, publication date, reference periods and source information. |
| Quality | Validate schema conformity, referential integrity and data quality before release. |
| Publication | Build a new standalone SQLite snapshot outside the running API. Deploy it through a controlled replacement, restarting or reopening the API database connections as required. |
| Failure recovery | Preserve the last valid deployed snapshot if publication fails. Never modify the live database file directly. |
| Reusability | Maintain validated analytical data independently of the application-specific SQLite export. |

The [HCP delivery guide](docs/hcp-snapshot-delivery.md) describes the SQLite
2.2 export received for Casablanca and the GitHub delivery workflow. The
receiver keeps the original export and builds a separate read-only catalogue
before activation. It converts prices from MAD to integer milli-MAD with
decimal half-up rounding and serves the most recent observation year for
each city. Both engineers review the source mapping and publisher contract
before production automation is enabled.

## 6. Backend and API contract

### 6.1 Responsibilities

Implement a small read-only REST API using FastAPI and Pydantic. Use `sqlite3`, parameterized queries and a read-only SQLite connection. Separate HTTP routes, response/request schemas and SQL access. The application does not need an ORM or database migrations managed by the backend.

### 6.2 Endpoints

| Method | Route | Purpose |
| --- | --- | --- |
| GET | `/api/v1/cities` | Covered cities |
| GET | `/api/v1/categories` | Product categories |
| GET | `/api/v1/products` | Paginated products, filters and prices for a city |
| GET | `/api/v1/metadata` | Dataset version, period, publication date and source |
| GET | `/api/v1/coverage` | Cities, categories and publication from one snapshot generation |
| GET | `/health` | Service health |

V1 exposes a read-only price API. Price lookups can send city and stable product IDs. Quantities, basket totals and History stay with the shopper. V2 will keep user data in a separate writable database alongside the read-only price snapshot.

### 6.3 API-01: Product consultation

| Query parameter | Rule |
| --- | --- |
| `city_id` | Required for price consultation; validate against supported cities. |
| `category_id` | Optional category filter. |
| `q` | Optional product-name search. |
| `limit` | Default 20; validate and bound. Maximum TBD in final API contract. |
| `offset` | Pagination offset; validate and bound. |

Example request: `GET /api/v1/products?city_id=1&q=tomate&limit=20&offset=0`. This is an illustrative request, not evidence of an actual city ID.

Product responses must expose the product ID, name, slug, category, unit, price (or JSON `null`), reference quantity, currency (`MAD`), reference period and image URL if available. Resolve the image URL from application-managed assets independently of ETL. Exact JSON field naming and numeric encoding are subject to the final OpenAPI contract.

Catalogue pages also return `X-Gofti-Dataset-Version` from the same snapshot
as their prices. On a version change, the web app refreshes coverage and
reprices the existing basket before accepting products from the new release.

Use deterministic ordering across pages. Return an empty list for valid searches with no matches. Return consistent HTTP errors for invalid parameters, absent resources and internal failures; never leak sensitive implementation details. Document request and response schemas and errors through OpenAPI.

**TBD / EF-06 and EF-11 integration:** support lookup of prices for stable product identifiers when changing city or repricing after reconnection. EF-08 can reuse the lookup in V2. Agree on an ID-based filter or equivalent endpoint before implementing these features. Do not assume a particular route or query syntax has been approved.

## 7. Frontend and business rules

### 7.1 Application structure

Use a Preact SPA with TypeScript, Vite, CSS and Fetch API. Use `useState`, `useReducer` where needed and Context for shared state. Keep UI components, estimation calculations, HTTP requests and shopper state separate. No external state library is required.

### 7.2 Basket lifetime and sharing

Keep the basket, selected city and manual theme in the running app. In-app
navigation, locale switches and in-place retries preserve the basket. A full
reload or a new app instance starts a fresh basket. A phone may discard the
running app while it is in the background.

Format shared basket text in the current language and identify incomplete
estimates, including when the text is read outside Gofti. Use the platform
share sheet on request where available. Offer a copy-text fallback, with
selectable text when clipboard access is unavailable.

V2 saved estimates retain products, quantities, prices and units, city, save
date, reference period and amounts across data publications. V1 shows the
History preview and omits saving, details, deletion and reuse actions.

### 7.3 Business rules

| ID | Rule |
| --- | --- |
| RM-01 | Currency is MAD. Quantities must be strictly positive. Fractional quantities are allowed only when compatible with the product unit. |
| RM-02 | Line cost = reference price × requested quantity / reference quantity. Total = sum of line costs. |
| RM-03 | Display monetary amounts to two decimal places. Avoid floating-point precision errors. Agree on the precise rounding policy and cover it with tests. |
| RM-04 | Use the latest published reference period for the selected city. Display the period. A missing price is unavailable, not zero. |
| RM-05 | If any basket item lacks a price, mark the estimate incomplete. Never present the known subtotal as a complete total. |
| RM-06 | City changes preserve products and quantities and refresh prices. On failure, identify prices not refreshed; never silently present old-city prices as new-city prices. |
| RM-07 | V2 saved estimates are immutable except for explicit deletion. Reusing an estimate creates an active basket with currently available prices. |
| RM-08 | Prices are statistical estimates, not guaranteed merchant prices. |

Example arithmetic (synthetic test fixture only): a reference price of 12 MAD for 1 kg and a requested quantity of 0.5 kg gives a line cost of 6 MAD. Actual price representation, rounding boundaries and fractional unit rules must be finalized in the data/business contract.

## 8. Non-functional requirements

### ENF-01: Performance

The app must minimize startup cost, network transfers and memory consumption on entry-level smartphones. These are design targets, not verified measurements.

| Metric | Target |
| --- | --- |
| Initial compressed JavaScript | ≤ 30 KB |
| Initial compressed CSS | ≤ 15 KB |
| Initial page transfer including images | ≤ 150 KB |
| Product thumbnail | 10–20 KB, 200 × 200 px |
| Largest Contentful Paint (LCP) | ≤ 2.5 s |
| Interaction to Next Paint (INP) | ≤ 200 ms |
| Cumulative Layout Shift (CLS) | ≤ 0.1 |

Measure production builds on a slow connection and a physical entry-level Android device. Inspect memory stability after repeated searches, basket edits and navigation. Confirm the targets with the prototype; document measurements and deviations. No unvalidated absolute RAM budget is imposed.

### ENF-02: Resource optimization

Paginate product results. Debounce text search by 250 ms and cancel obsolete requests (for example using `AbortController`). Lazy-load offscreen images. Compress HTTP responses and cache static resources. Do not load the entire national dataset into the browser, poll unnecessarily or perform heavy client-side processing.

### ENF-03: Compatibility and accessibility

Support layouts from 320 CSS pixels wide. Test Chrome on Android, Samsung Internet and Safari on iOS. Use modern web standards, semantic HTML, sufficient contrast, alternative text, keyboard navigation, appropriate touch targets and safe-area insets. Minimum supported browser versions are TBD after compatibility testing.

### ENF-04: Security and privacy

Use HTTPS in production. Validate inputs; parameterize SQL; open SQLite read-only; keep secrets outside source control; avoid sensitive error disclosures. Minimize user data collection. V1 has no accounts, identifying cookies or server-side shopper state. The shopper explicitly initiates sharing through the device or clipboard.

### ENF-05: Maintainability

Prefer readable, focused modules, explicit names and small functions. Keep dependencies and abstractions proportional to real needs. Avoid premature generalization and infrastructure unrelated to the MVP.

## 9. Testing, acceptance and delivery

### 9.1 Test strategy

| Area | Checks |
| --- | --- |
| Frontend / Vitest | Estimation calculations, quantity validation, add/remove/clear basket, basket sharing and incomplete totals, city changes and connection recovery. |
| Backend / Pytest | Routes, input validation, search, filters, pagination, price lookup, missing data and error handling. |
| Data / dbt | Referential integrity, uniqueness, valid prices and units, missing values, duplicates and publication contract compliance. |
| Mobile / Lighthouse, DevTools, devices | Startup, interaction, memory stability, transfer size, slow connectivity, online launch, the offline connection screen, worker upgrade and recovery. |

### 9.2 Acceptance matrix

- [ ] **EF-01 to EF-03:** Select a covered city, search and filter products, and show correct prices, units, periods and photos or fallbacks.
- [ ] **EF-04 to EF-06:** Verify basket edits, money rules and city changes. Language changes preserve the basket. A full reload starts fresh. Missing prices result in an incomplete estimate.
- [ ] **EF-07 to EF-09:** Verify the History preview and the source and reference information. Saving and reuse are V2 acceptance checks.
- [ ] **EF-10 to EF-11:** Launch installed Gofti online. Launch offline after installation and see the connection screen. Verify API failures, in-place retry with a filled basket, automatic recovery, changed-version repricing and retirement of older Gofti caches. Verify legacy shopper records remain untouched and new records are never written.
- [ ] **EF-12:** Share a localized estimate on a supported device. Verify the copy-text fallback, including an incomplete estimate.
- [ ] **DATA-01 / API-01:** Verify the read-only price API on a validated snapshot with ETL stopped and retain the last good snapshot on publication failure.
- [ ] **ENF-01 to ENF-05:** Pass the automated checks and document real-device compatibility, performance and accessibility.

The two project owners accept the pilot together after reviewing the release
evidence and resolving or explicitly accepting outstanding issues.

### 9.3 Deliverables

Source code in both repositories, setup and deployment documentation, versioned data contract, OpenAPI documentation, validated SQLite snapshot, production PWA build, automated tests and a concise acceptance report.

### 9.4 Deployment

Start with one application server. Serve the compiled frontend and product images as static assets; expose the FastAPI API on the same origin. Deploy the validated SQLite snapshot with the application. Use Docker and GitHub Actions for containerization, automated tests and builds. Use environment variables for configuration where needed. Hosting provider is TBD based on cost and requirements. No distributed infrastructure is needed.

## 10. Repository organization and responsibilities

Two independent Git repositories. This layout is indicative; create only modules with concrete responsibilities.

```text
gofti-app/
  frontend/
    public/images/
    src/
      components/
      pages/
      hooks/
      services/
      domain/
      styles/
      types/
    tests/
  backend/
    app/
      api/
      repositories/
      schemas/
      database.py
      main.py
    tests/
  contracts/
  README.md
  SPECIFICATION.md
  AGENTS.md

gofti-data/
  ingestion/
  transformations/
  quality/
  exports/
  contracts/
  README.md
  SPECIFICATION.md
  AGENTS.md
```

| Owner | Responsibilities |
| --- | --- |
| Data Engineer | HCP analysis, logical and physical data modeling, DuckDB/dbt pipeline, quality tests, SQLite publication and source documentation. |
| Software Engineer | Application architecture, API, frontend, product photos, basket, history, PWA, tests, optimization and deployment. |
| Both | Data contract, schema validation, technical documentation, integration, change approval and acceptance. |

Keep this specification synchronized across repositories. Reference it from each repository's `AGENTS.md`. Maintain the shared data contract with a single agreed version to avoid schema drift.

## 11. Open decisions and prerequisites

These items are intentionally unresolved in the source baseline. Resolve before dependent implementation or release, as applicable.

| Item | Owner | Required before |
| --- | --- | --- |
| Verify actual HCP monetary price data and coverage by city, product, unit and period | Data Engineer + Software Engineer | Production price integration |
| Finalize SQLite DDL, stable identifiers, price and period representation, reference units | Both | Production data/API integration |
| Finalize API schemas and stable-ID price lookup for EF-06 and EF-11 | Both | Dependent integration |
| Define monetary rounding policy and unit/quantity precision | Both | Final calculation tests |
| Define snapshot publication frequency, controlled replacement and recovery | Both | Production publication |
| Select licensed real product photo sources and retain attribution | Software Engineer | Catalog image release |
| Set minimum browser versions after testing | Software Engineer | Compatibility acceptance |
| Select hosting provider | Both | Deployment |
| Confirm performance targets with a production prototype | Software Engineer | Performance acceptance |

The project owners retain responsibility for formal approval of the pilot baseline. This file does not claim the data has been audited, the contracts finalized, the prototype benchmarked or the MVP implemented.
