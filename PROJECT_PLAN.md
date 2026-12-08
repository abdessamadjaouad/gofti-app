# Gofti App development plan

**Start here.** Build a mobile app in which someone in Casablanca can find a grocery product, estimate a basket in MAD and save it on their phone in French or Moroccan Arabic. The demo uses clearly labeled synthetic data. The pilot release will use a validated HCP snapshot.

## How to use this plan

- [SPECIFICATION.md](SPECIFICATION.md) defines the proposed MVP and its requirement IDs. This plan is the shared record of **work order, ownership, open decisions and acceptance evidence**. The two engineers approve product scope and contract changes together.
- The data engineer owns HCP ingestion, DuckDB, dbt tests and SQLite publication in the separate data repo. The software engineer owns the API, PWA, app tests, product photos and deployment here. Both verify that the published file works with the app.
- The Casablanca pilot is agreed. More cities can follow individually. Read city IDs and names from the snapshot. All exclusions in specification §1 still apply.
- Before starting work, pick a milestone below and name the behavior and requirement IDs in the task. When a milestone passes, check it off and add a link beside it to the merged change and test or release evidence. Record outstanding failures. A checkbox means the exit check passed.
- If code, a fixture or a proposal disagrees with the specification, record the discrepancy here before relying on it. For an approved change, update the affected spec, contract version, tests and this plan together. Keep the spec synchronized across the two repos and reference the same approved contract version in both.

**Current state.** FastAPI serves the demo catalog with fictional prices for 87 products in five cities. A user can search for products, estimate a basket and reopen it and saved estimates in the same browser. See [local setup](DEVELOPMENT.md#start-the-app). Both engineers still need to review the [bilingual HCP source mapping](docs/casablanca-bilingual-source.md) against the [draft SQLite schema](contracts/snapshot.draft.sql). The ETL repo extracts the 2020–2025 HCP workbooks. Casablanca retail prices with units come from Table 17-21.

## Design references

Use the approved [Gofti wordmark and basket](frontend/public/gofti-logo.svg) for the app header. Open the [HTML prototype](design/Gofti.html) in a browser to review the proposed layout and interactions. Follow specification §3 for bilingual UI text, accessibility, product photography and offline behavior. Use clearly labeled fixtures for any sample catalog or prices during implementation.

## Decisions that affect the build

| Decision | Owner and deadline | What settles it |
| --- | --- | --- |
| HCP source and pilot coverage | Both, before production data integration | Trace sample items back to the original table, including parent product, variant, package size, city, MAD amount and observation year. The 2025 edition includes 2024 observations. Resolve the XLSX source versus the specification's CSV assumption and document the agreed input. |
| DATA-01 SQLite contract | Both, before production integration | Approve versioned DDL, stable city/category/product IDs and slugs, units, reference quantities, periods, missing-price representation, indexes, source and release metadata. The draft proposes thousandths of MAD, g/ml/piece and one year per city. Each needs validation against real rows. |
| Quantity and money rules | Both, before final calculation tests | Work through a weighed item, a packaged item, a piece and a half-cent boundary by hand. Agree which fractions are valid, how prices are encoded end to end, and whether rounding occurs per line or on the total. Save the agreed examples as tests. |
| API-01 product lookup | Both, before connecting city changes and history reuse | Agree JSON fields, numeric encoding, paging bounds, errors and a way to fetch current prices by stable product IDs. Specify what happens when a product disappears. Document the approved shape in OpenAPI. |
| Publication and recovery | Both, before the first real deployment | Choose release location, cadence, validation, switching and rollback procedure. A pinned GitHub Release asset is a proposal. Test one good replacement and one rejected file. |
| Design, browser support and hosting | Software engineer checks the implementation against the supplied prototype, sources licensed product photos and tests on devices. Both select hosting before deployment. | Review the mobile screens alongside the prototype before visual sign-off. Record photo licenses before release. Use measured compatibility and performance to set minimum browser versions and confirm targets. |

## Milestones

### 0 · [ ] Agree on a sample and prepare the development repo

**Setup verified locally, 2026-12-07.** A clean project copy installed from the lockfiles and generated the fixture. Eight [backend tests](backend/tests/test_setup.py) and two [client tests](frontend/tests/api.test.ts) passed, as did TypeScript and the production build. Chromium displayed the city and synthetic source at 320 CSS pixels and recovered from a failed metadata request using “Réessayer”. The [CI workflow](.github/workflows/checks.yml) awaits its first GitHub run. Joint sample review is open.

Meet with the data engineer using a few real Table 17-21 rows. Pick examples that reveal ambiguity, such as the same variant name under two different foods or a price for half a litre. Record decisions in the table above with date and approval reference as they are made.

In parallel, set up only what the first slice uses. Create a FastAPI backend with Pytest and a Preact/TypeScript/Vite frontend with native CSS and Vitest. Document install, dev, test, type-check and build commands in the README. Run the automated checks in GitHub Actions. Create a tiny, repeatable SQLite fixture in a test or demo location. Label the demo in French and keep fixture loading explicit. Production must never fall back to it.

**Exit check.** From a fresh clone a contributor can run both apps and their checks. The demo contains fictional prices for every product and city. The backend tests still exercise an unavailable price in a temporary snapshot. No HCP download or live ETL is required. Open decisions may stay open while fixture-based work proceeds.

### 1 · [x] Deliver the first basket from screen to storage

**Verified locally, 2026-12-07.** Chromium at 320 CSS pixels confirmed the 6,00 MAD happy path, quantity validation, basket and history restoration, and immutable saved estimates after editing the active basket. Adding tomatoes with no price displayed a known subtotal and an incomplete estimate. The flow sent only GET requests to the API. All 16 Pytest and 22 Vitest tests, TypeScript and the production build passed. [API checks](backend/tests/test_setup.py) · [Basket checks](frontend/tests/basket.test.ts) · [Storage checks](frontend/tests/storage.test.ts)

The demo stores prices in thousandths of MAD and quantities in grams, millilitres or whole pieces. It rounds each line to the nearest centime, with exact halves rounded up. The production quantity and rounding policies are still open.

Start with one path through the system. Read fixture cities and products through FastAPI and standard-library `sqlite3` in read-only mode. Show the current city, search for a product, add it, change its quantity, show the line and basket amount, and save the estimate locally. Use a simple case whose result does not depend on rounding policy.

Keep quantity validation (RM-01) and arithmetic (RM-02) in plain TypeScript functions. Calculate line cost as reference price × requested quantity ÷ reference quantity, using compatible units and precision-safe arithmetic. Keep HTTP, browser storage and rendering outside those functions. Add input validation and parameterized SQL from the first query.

**Exit check.** With synthetic data, 0.5 kg of a product priced at 12 MAD per kg gives 6.00 MAD, displayed using French formatting. Reopening the app restores the basket and saved estimate. No basket or history data goes to the server. This proves a slice of EF-01 through EF-05 and EF-07.

### 2 · [ ] Finish the read-only API and catalog

**Demo verified locally, 2026-12-07.** Category filtering and paging work
through FastAPI. All 18 demo products resolve to local WebP photos with
credits. Settings shows the demo source, period and publication date.
Final OpenAPI examples and agreement on the production API contract are open.

**UX review, 2026-12-07.** The catalog's **Voir plus** control adds the next
batch below the existing items. Changing search or category starts a fresh
list. The demo has all 90 fictional city/product prices. Production
unavailable prices still display as unavailable and remain covered by tests.

**Expanded demo coverage, 2026-12-08 (EF-02, EF-03).** All 87 priced variants
from the three Table 17-21 panels are now in the demo with their source
reference units and 435 synthetic prices across five cities. The original
18 product and price rows matched the previous snapshot. SQLite integrity and
foreign key checks passed, along with all 20 backend tests.

- Complete the GET routes for `/health`, `/api/v1/cities`, `/api/v1/categories`, `/api/v1/products` and `/api/v1/metadata`. Keep routes, Pydantic schemas and SQL access separate. Return the fields in specification §6.3, including reference quantity, MAD, period and a nullable price.
- Validate city, category and paging inputs. Use a default limit of 20 and the agreed bounds. Sort deterministically across pages. Return an empty list for valid searches with no matches. Publish response and error examples through OpenAPI.
- On **Accueil**, persist the chosen city, paginate, filter by category and debounce search by 250 ms. Cancel obsolete requests. Render loading, empty, unavailable and error states. Use the prototype, palette, basket logo and locally hosted Inter from specification §3.
- Match a licensed real WebP photo to each available product asset by slug. Share it across cities, reserve dimensions, add French alt text and lazy-load offscreen photos. Keep a license/source record and handle missing or broken images. On **Plus**, show HCP, reference period, publication date and why estimates can differ from merchant prices.

**Exit check.** Pytest exercises the API on temporary SQLite files. Include a genuine zero and a missing price, tied sort names across pages, invalid input and a missing snapshot. In the UI, the latest search wins even when its response arrives first. A missing photo or price leaves the catalog usable. Covers API-01, EF-01–03, EF-09, RM-04 and RM-08.

### 3 · [ ] Finish basket, city changes and history

**Basket and history display verified locally, 2026-12-07.** The active basket
and read-only estimate details share product rows, photos and price status
(EF-03, EF-04, EF-05, EF-07, RM-05, RM-07). Old saved rows without photo URLs
show the fallback. Clearing the basket and deleting a saved estimate ask for
confirmation. Chromium at 320 CSS pixels verified both actions, saved detail
after reload, the missing-price subtotal and recovery when deleting failed
to write to browser storage. All 24 frontend tests and the production build
passed.

**History layout verified locally (EF-07, ENF-03).** At 320 CSS pixels,
saved cards showed the city, date, product count and stored total or known
subtotal. A saved incomplete estimate opened with its original subtotal,
an unavailable-price notice and read-only product rows. Returning restored
focus to the history heading. All 26 frontend tests and the production build passed.

**Repricing and reuse verified locally, 2026-12-07.** The demo uses
`GET /api/v1/products/lookup` with `city_id` and repeated `product_id`
values. Gofti sends product IDs only and receives prices and their publication
from one snapshot per request. Chromium verified changing a filled basket
from Casablanca to Rabat, preserving the old city and total after a failed
lookup, reusing an estimate at current prices, and reopening the original
estimate unchanged. The production lookup contract and rounding rules
still need joint approval.

- On **Panier**, add, remove, edit and clear items. Enforce the agreed quantity and rounding rules and show money to two decimals (RM-03). An unavailable price makes the estimate incomplete (RM-05). Label the known subtotal and never substitute zero for an unknown amount.
- Reprice on city change using the agreed stable-ID lookup (RM-06). Preserve products and quantities. Keep the old city and period attached to any old prices until fresh results arrive. Handle missing products, failed requests and late responses from an earlier city.
- On **Historique**, save, list, inspect, delete and reuse estimates. Save original quantities, units, reference prices and quantities, city, date, period and total so old estimates remain readable after a new publication. Reuse creates a separate active basket at current prices.
- Store selected city, basket, history and preferences as versioned localStorage records. Handle invalid JSON, unsupported versions, unavailable storage and write failures. If a save fails, tell the user in the selected language and keep the active basket usable.

**Exit check.** Vitest covers RM-01 through RM-07, including the signed-off rounding examples. In a demo with a second **synthetic** city, switch cities during a failed refresh, then retry. Quantities survive, stale prices are identified, and a previously saved estimate is unchanged after reuse. Covers EF-04–08.

### 4 · [ ] Make the app usable offline and on small screens

**Local production preview verified, 2026-12-07.** The manifest, icons and
service worker are part of the build. Chromium reopened the app offline and
recalculated an existing basket using stored prices. The demo also supports
system, light and dark appearance with a saved local preference. Physical
device installation and browser compatibility checks are open.

City, category and appearance choices share a native dialog with custom styling
and keyboard dismissal. The dark theme uses a transparent logo variant.
About and installation details open from separate settings entries.

**Catalogue and header refinements verified locally, 2026-12-08 (EF-02, EF-09, ENF-03).**
Chromium at 320 and 1280 CSS pixels verified the category picker in both
languages, selection and reset, and keyboard dismissal with focus restored.
The Arabic slogan and the link after the language switch also passed browser
checks. All six RTL scans of the affected pages reported zero warnings.

**Bilingual app and website verified locally, 2026-12-08 (EF-01–11, ENF-03).**
The French and Moroccan Arabic website and app use matching URLs and retain
the active view on a language switch. All 87 demo products carry the HCP
Arabic labels. The 22 backend tests, 31 frontend tests, clean npm install,
production build and Docker build passed. Playwright checked the two languages
at 320 px, switching within a saved estimate, Arabic search, missing prices
and reopening history offline. All 14 desktop and mobile RTL scans passed
with zero warnings. The native-speaker review and production snapshot sign-off
remain open. See the [localization plan and checks](docs/arabic-localization-plan.md)
and [native-speaker review notes](docs/translation-review.md).

**Desktop and public pages verified locally, 2026-12-08 (ENF-03, EF-09–11).**
The catalogue adds a product grid, top navigation and a basket summary at
desktop widths. The French landing page and HCP data page use the same
palette. Chromium verified the routes from a 320 px viewport to desktop,
existing history through an old bookmarked link, and a saved estimate
after reloading with the preview server stopped. All 45 tests and the
production build passed.

Keep the four bottom tabs **Accueil**, **Panier**, **Historique** and **Plus**. Add a manifest, icons, standalone display and a service worker that caches what the app needs to open after a successful visit. Show offline status, retain stored price periods, and explain which actions require a connection. Keep standard web access available when installation is unsupported.

**Exit check.** Load online, close the app, disconnect and reopen. View history, edit a basket quantity and recalculate with its stored price. New searches and city changes requiring fresh prices are clearly unavailable. Reconnect and verify recovery. Check keyboard use, focus, contrast, alt text, touch targets, safe areas and no horizontal scrolling at 320 CSS pixels. Covers EF-10–11 and ENF-03.

### 5 · [ ] Integrate the real Casablanca snapshot

Review the [SQLite publication proposal](contracts/SQLITE_PUBLICATION_PROPOSAL.md) for the proposed DATA-01 contract, update schedule, incident owners and rehearsal cases.

**Local feasibility check, 2026-12-08.** A temporary rehearsal verified the three
sample price conversions and switched between synthetic files while an open
connection kept reading the previous version. It also rejected a file with an
unsupported schema version and restored the old file after a manual rollback.
The production updater and staging acceptance tests are still open.

The data engineer builds and validates a new standalone SQLite file outside the live API. Both engineers compare sample API results with HCP and check identifiers across releases, schema version, dataset version, publication date, periods, source, uniqueness, foreign keys, valid units, positive reference quantities, non-negative prices and explicit missing values.

The software engineer deploys the candidate separately from the last good file. Validate before switching, reopen the API connection and check health plus one known product. On failure, retain or restore the previous snapshot. Keep the database outside the public static directory. The API reads the deployed file without DuckDB, dbt or network access to the ETL.

**Exit check.** Record the dataset version, source rows and comparison results. Demonstrate a successful switch with ETL stopped and a rejected incompatible snapshot with the previous dataset still served. No synthetic product or city is visible in the production path. Covers DATA-01, API-01 and RM-04.

### 6 · [ ] Release and accept the pilot

**Local container verified, 2026-12-07.** The Docker image served the built
app, service worker and city lookup from a read-only mounted demo snapshot.
Hosting, HTTPS, rollback with an approved snapshot and the pilot acceptance
checks remain open.

Deploy a production build with Docker and GitHub Actions on one server. Serve static assets and the API on the same origin over HTTPS. Enable compression and static asset caching. Keep secrets outside Git and internal errors out of user responses. Verify the API cannot write the snapshot. Document setup, deployment, health checks and rollback.

Measure on a slow connection and a physical entry-level Android phone. Record initial compressed JS (≤30 KB), compressed CSS (≤15 KB), initial transfer including photos (≤150 KB), and thumbnail sizes (200 × 200 px, target 10–20 KB). Check LCP ≤2.5 s, INP ≤200 ms and CLS ≤0.1. Use Lighthouse, DevTools and real interactions as appropriate. Check memory after repeated searches, navigation and basket edits. Test Chrome on Android, Samsung Internet and Safari on iOS and record device/browser versions.

**Exit check.** Both engineers review the specification §9.2 acceptance matrix against the same app revision and dataset version. Attach test results, mobile measurements, manual offline checks, OpenAPI docs and the snapshot/rollback record to a short release report. Record any untested requirement or missed target with an owner and a decision before sign-off. Covers ENF-01–05 and all MVP deliverables.

### After the pilot · Add one city per validated publication

The data engineer verifies monetary prices for that city's products, units and periods. Run the same contract checks, publish a new version, then test city discovery, switching with a nonempty basket, partial price coverage and history reuse. Previously saved Casablanca estimates must remain unchanged. An index-only city stays out of the published list.

## Everyday code and test decisions

Use Robert C. Martin's [*Clean Code*](https://www.informit.com/store/robert-c.-martin-clean-code-collection-collection-9780132911221) as a design reference. Apply these conventions in review.

| When writing… | What a reviewer should be able to see |
| --- | --- |
| A function | The name states its purpose. `calculateLineCost` can be called with numbers and units without opening a browser or a database. Split a function when its steps have independent responsibilities. |
| A module | Put a rule in one place. Both the live basket and offline edits use the same calculation. Keep components small enough that a reader can follow a user action to its result. Add folders, classes and interfaces when a concrete use warrants them. |
| A comment | Explain a non-obvious reason, unit, source limitation or invariant. For example, “Keep the original period so an offline edit cannot make a stored price look current.” Remove comments that repeat the next line or describe behavior that has changed. |
| An error path | Handle expected failures close to the boundary. A failed storage write produces a visible save failure. An unreadable database produces a safe API error with enough server-side context for debugging. |
| A change | For a new rule, write a small failing example, implement the simplest passing behavior, then refactor with tests green. For a bug, first capture the smallest failing case. Keep unrelated cleanup out of the change. |

**Test behavior at the cheapest level that proves it.** Give each function that owns a business rule direct tests for normal inputs, boundaries and failures. Cover private formatting helpers or pass-through functions through their observable caller when that suffices. Avoid tests tied to implementation details or a coverage percentage as the sole release criterion.

| Tool or setting | Best use in Gofti |
| --- | --- |
| Vitest | Table-driven calculations, allowed quantities, missing prices, persistence, immutable history, stale responses and network or storage failure. Keep inputs short enough to check by hand. |
| Pytest + a temporary SQLite file | Exercise actual SQL and FastAPI routes together. Test deterministic lookup, schema compatibility, read-only access and safe errors. No live service dependency in CI. |
| dbt and snapshot validation | Data engineer tests transformations in the ETL repo. Both sides verify the approved publication contract on the resulting file. App CI uses synthetic data. |
| Browser and device checks | Walk the main flow, installation, offline reload, accessibility and performance on the built app. Record the build, dataset, device, connection and result so a failure can be reproduced. |

## Working agreement for people and future agents

Use one short task brief per change. Include the milestone and requirement IDs, expected user-visible behavior, files or repo in scope, an example to verify, relevant open decisions and a single owner. Separate contributors can work on independent areas. Assign one writer when tasks touch the same contract, module or fixture.

| Future role | Handoff expected |
| --- | --- |
| Implementation | Small diff, tests for changed rules, commands run and remaining limits. |
| Testing | Independent expected results derived from the spec and approved examples. Identify untested failures and make regressions reproducible. |
| Debugging | Reproduction steps, app and snapshot versions, failing test, cause, smallest fix and a passing regression test. |
| Documentation | Update the README, OpenAPI examples, plan or runbook affected by the change. Verify commands and flag any unapproved decision. |

The software engineer reviews app changes. Both owners resolve contract or scope changes and accept releases. Add agents when there is a specific task to hand off. This plan requires no agent framework.

**Before closing any task**, verify its acceptance example, run affected tests, type checks and build as applicable, inspect the diff for unnecessary complexity and update affected docs. Report what passed, failed or was not run. Keep the milestone open until its exit check has evidence.
