# Gofti App development plan

**Start here.** Build a mobile app in which someone in Casablanca can find a grocery product, estimate a temporary basket in MAD and share it in French or Moroccan Arabic. The demo uses clearly labeled synthetic data. The pilot release will use a validated HCP snapshot.

## How to use this plan

- [SPECIFICATION.md](SPECIFICATION.md) defines the proposed MVP and its requirement IDs. This plan is the shared record of **work order, ownership, open decisions and acceptance evidence**. The two engineers approve product scope and contract changes together.
- The data engineer owns HCP ingestion, DuckDB, dbt tests and SQLite publication in the separate data repo. The software engineer owns the API, PWA, app tests, product photos and deployment here. Both verify that the published file works with the app.
- The Casablanca pilot is agreed. More cities can follow individually. Read city IDs and names from the snapshot. All exclusions in specification §1 still apply.
- Before starting work, pick a milestone below and name the behavior and requirement IDs in the task. When a milestone passes, check it off and add a link beside it to the merged change and test or release evidence. Record outstanding failures. A checkbox means the exit check passed.
- If code, a fixture or a proposal disagrees with the specification, record the discrepancy here before relying on it. For an approved change, update the affected spec, contract version, tests and this plan together. Keep the spec synchronized across the two repos and reference the same approved contract version in both.

**Pre-change demo and evidence.** FastAPI serves the demo catalog with fictional prices for 87 products in five cities. A user can search for products, estimate a basket and reopen it and saved estimates in the same browser. See [local setup](DEVELOPMENT.md#start-the-app). Both engineers still need to review the [bilingual HCP source mapping](docs/casablanca-bilingual-source.md) against the [draft SQLite schema](contracts/snapshot.draft.sql). The ETL repo extracts the 2020–2025 HCP workbooks. Casablanca retail prices with units come from Table 17-21.

## Design references

Use the approved [Gofti wordmark and basket](frontend/public/gofti-logo.svg) for the app header. Open the [HTML prototype](design/Gofti.html) in a browser to review the proposed layout and interactions. Follow specification §3 for bilingual UI text, accessibility, product photography and connection behavior. Use clearly labeled fixtures for any sample catalog or prices during implementation.

## Decisions that affect the build

| Decision | Owner and deadline | What settles it |
| --- | --- | --- |
| HCP source and pilot coverage | Both, before production data integration | Trace sample items back to the original table, including parent product, variant, package size, city, MAD amount and observation year. The 2025 edition includes 2024 observations. Resolve the XLSX source versus the specification's CSV assumption and document the agreed input. |
| DATA-01 SQLite contract | Both, before production integration | Approve versioned DDL, stable city/category/product IDs and slugs, units, reference quantities, periods, missing-price representation, indexes, source and release metadata. The draft proposes thousandths of MAD, g/ml/piece and one year per city. Each needs validation against real rows. |
| Quantity and money rules | Both, before final calculation tests | Work through a weighed item, a packaged item, a piece and a half-cent boundary by hand. Agree which fractions are valid, how prices are encoded end to end, and whether rounding occurs per line or on the total. Save the agreed examples as tests. |
| API-01 product lookup | Both, before production city changes and reconnection repricing | Agree JSON fields, numeric encoding, paging bounds, errors and a way to fetch current prices by stable product IDs for city changes and reconnection repricing. Specify what happens when a product disappears. Document the approved shape in OpenAPI. |
| Publication and recovery | Both, before the first real deployment | Choose release location, cadence, validation, switching and rollback procedure. A pinned GitHub Release asset is a proposal. Test one good replacement and one rejected file. |
| Design, browser support and hosting | Software engineer checks the implementation against the supplied prototype, sources licensed product photos and tests on devices. Both select hosting before deployment. | Review the mobile screens alongside the prototype before visual sign-off. Record photo licenses before release. Use measured compatibility and performance to set minimum browser versions and confirm targets. |

## Online-only V1

The [specification](SPECIFICATION.md) sets the V1 requirements. The
[architecture decision](docs/adr/0001-online-shopping-and-temporary-baskets.md)
records the change from the pre-change demo. The historical checks below still
describe the tested build. Reverify affected behavior against V1 before closing
a milestone or accepting the pilot.

### Stages and evidence

| Stage | Work | Evidence |
| --- | --- | --- |
| 1. Plan | Align the specification, milestone checks, glossary, ADR and contributor guides. Publish a parent GitHub issue with testable sub-issues and native dependency links. | Review this plan and the linked issues together. |
| 2. Implement | Deliver a temporary basket and History preview, basket sharing, connection recovery, and the localized install and worker upgrade. Keep the current design, stack and read-only snapshot boundary. | Each slice has a visible result and keeps the affected unit, integration and build checks passing. |
| 3. Verify | Test the production build and release rehearsal with clearly labeled synthetic data. Check both languages, RTL, accessibility, slow connections, performance, real-device installation and snapshot changes. | Link the commands, outcomes, device and browser versions, slow-network profile, measurements, dataset version and remaining limits. Record a stage exit only after evidence exists. |

Review the plan with the [V1 parent issue](https://github.com/abdessamadjaouad/gofti-app/issues/1).
The Stage 1 plan review cleared Stages 2 and 3. A production deployment and
V2 accounts belong to separate work.

| Issue | Milestone | Blocked by |
| --- | --- | --- |
| [Temporary basket and History preview](https://github.com/abdessamadjaouad/gofti-app/issues/2) | 1, 3, 4 | None |
| [Share a basket estimate](https://github.com/abdessamadjaouad/gofti-app/issues/3) | 3 | #2 |
| [Recover the connection with the same basket](https://github.com/abdessamadjaouad/gofti-app/issues/4) | 3, 4 | #2 |
| [Online installation and worker upgrade](https://github.com/abdessamadjaouad/gofti-app/issues/5) | 4 | #4 |
| [French and Arabic UX review](https://github.com/abdessamadjaouad/gofti-app/issues/6) | 2, 4 | #3, #5 |
| [Release rehearsal and acceptance evidence](https://github.com/abdessamadjaouad/gofti-app/issues/7) | 6 | #6 |

### V1 verification on 2026-12-16

Stage 2 is implemented against the synthetic `demo-5` snapshot. Stage 3
local verification used the production build served by FastAPI on loopback.
The pilot acceptance checks remain open pending the production snapshot and
real-device evidence.

| Check | Evidence |
| --- | --- |
| Unit and build | `uv run --project backend --locked pytest backend/tests -q` passed 22 tests. `npm --prefix frontend test` passed 36 tests. The frontend type check and production build passed. |
| Browser | `npm --prefix frontend run test:browser` passed in Playwright Chromium 159.0.8154.6. It covers both locales at 320 px, basket lifetime and missing prices, History preview, copy fallback and simulated native share, failed retry and startup timeout, repricing, and the offline connection page. |
| Arabic and accessibility | All 16 `rtl-check --fail-on warning` scans passed at 390×844 and 1280×800. The browser suite checks visible text, overflow, keyboard dismissal and focus return for the tested dialogs. |
| Worker upgrade | On the same origin, a build from `95f9ec1` saved a synthetic estimate and installed its worker. The V1 worker took control and removed the old shell cache. The old shopper record and unrelated cache survived. The updated cache held two localized fallback pages and two logos. |
| Independent code review | The integrated diff was reviewed for stale prices, in-memory state, shopper privacy, worker cache cleanup and keyboard access to the share fallback. No blocking defects were found. |
| Deployment rehearsal | `docker build --tag gofti:v1-rehearsal .` passed. The container served health, synthetic metadata and the Arabic manifest with a read-only snapshot mount. A write attempt was rejected. A separate same-origin rehearsal accepted the synthetic update, rejected an incompatible candidate and rolled back to `demo-5`. |

Desktop Chromium, 390×844 viewport, 4× CPU slowdown, 150 ms network latency,
1.6 Mbps down and 0.75 Mbps up. Direct FastAPI served uncompressed responses
and the Playwright context blocked the worker. The compressed sizes below are
gzip measurements of the built assets.

| Locale | Gzip JS | Gzip CSS | Initial transfer | LCP | CLS | Longest sampled interaction |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| French | 21.6 kB | 3.2 kB | 174.3 kB | 1.10 s | 0.050 | 16 ms |
| Moroccan Arabic | 21.6 kB | 3.2 kB | 268.5 kB | 1.28 s | 0.078 | 16 ms |

Both initial transfers in this baseline exceeded the 150 kB target. A separate request
breakdown attributed about 136 kB to fonts on the Arabic route and 36 kB to
product thumbnails on each route. The optimized build below addresses the
local transfer gap. The scripted interaction sample is
a lab check. Field INP and physical Chrome Android, Samsung Internet and
Safari installation and sharing remain open. Desktop WebKit could not start
on this host because its required ICU and XML libraries were unavailable.
In a separate unthrottled run, the post-GC JavaScript heap went from 2.42 MB
after warmup to 2.62 MB after 20 repeat searches, quantity edits and tab
changes. Device memory stability still needs measurement.

### Startup optimization verification

The FastAPI build now negotiates gzip for text and JSON. The two local
typefaces went from 135.5 kB to 64.7 kB together. Inter retains visible
French glyphs, and Noto Sans Arabic retains the letters used in the UI and
demo catalog. Rare extended Arabic characters use the device's fallback fonts.

The [startup check](frontend/tests/browser-performance.mjs) used the same
Chromium profile and the `demo-5` fixture. Both routes passed the 150 kB
startup, 30 kB JavaScript and 15 kB CSS budgets.

| Locale | Initial transfer | Gzip JS | Gzip CSS | LCP | CLS |
| --- | ---: | ---: | ---: | ---: | ---: |
| French | 104.2 kB | 21.4 kB | 3.3 kB | 0.87 s | 0.044 |
| Moroccan Arabic | 135.7 kB | 21.4 kB | 3.3 kB | 0.84 s | 0.048 |

A separate cold visit with the worker enabled transferred 109.9 kB in French
and 139.8 kB in Arabic, counting response headers and encoded bodies. The
optimized build passed 34 Pytest and 36 Vitest tests, Playwright Chromium,
the frontend type check and build, all 16 RTL scans, and the same-origin
legacy worker upgrade. The Docker build passed the transfer budgets and
served the synthetic snapshot from a read-only mount.
The font rebuild reproduced both files byte for byte, and sample text widths
matched the previous build in both languages.

Real-device installation, native sharing, field INP and the approved
Casablanca snapshot remain part of pilot acceptance. Follow the
[phone test checklist](DEVELOPMENT.md#test-on-a-phone).

### Skills by task

Use these skills when the task matches. Follow agreed decisions, repository
conventions and teaching requirements when guidance overlaps. Simplicity must
preserve correctness, security, accessibility and test coverage. Reopen a
settled product decision only when evidence identifies a genuine blocker.

| Skill or tool | When and how |
| --- | --- |
| Matt Pocock workflow | Use the repo's [domain guidance](docs/agents/domain.md) and [issue tracker convention](docs/agents/issue-tracker.md). Use `domain-modeling` when a domain term or durable architecture decision changes. Keep domain terms in the [glossary](GLOSSARY.md). |
| `to-tickets` | Turn accepted requirements into independently testable GitHub sub-issues. Include milestone and requirement IDs, acceptance checks and only the dependencies that block the work. |
| Graphify | Start cross-file work with focused local caller, dependency or impact queries. Check graph results against the relevant source and search directly for missed references and SQL. |
| `ponytail` (full) and `codebase-design` | Reuse the basket calculations and the price lookup. Choose the smallest complete change and keep estimation, requests and rendering separate where that makes behavior easier to test. Keep friendly teaching comments on named functions. Defer authentication, user persistence and speculative V2 interfaces. |
| `tdd` | Start behavioral work with a failing test at the smallest useful public interface. Get the test passing, then refactor. Cover the failure path, and keep relevant existing coverage. |
| `impeccable` | Review mobile readability, touch targets, focus, status messages and responsive layout within the existing design identity. |
| `arabicskill` and `rtl` | Use ArabicSkill for Moroccan Arabic shopper copy and RTL for direction, spacing, controls and mixed-script text. Keep French and Arabic behavior equivalent. |
| `diagnosing-bugs` | Reproduce unexpected failures before changing code. Isolate the cause and add a focused regression check. |
| Playwright | Reuse the built-app browser checks for critical journeys. Cover session state, locales, retry and repricing, share fallback and worker upgrade. Verify home-screen launch and native share on physical devices. |

## Milestones

### 0 · [ ] Agree on a sample and prepare the development repo

**Setup verified locally, 2026-12-07.** A clean project copy installed from the lockfiles and generated the fixture. Eight [backend tests](backend/tests/test_setup.py) and two [client tests](frontend/tests/api.test.ts) passed, as did TypeScript and the production build. Chromium displayed the city and synthetic source at 320 CSS pixels and recovered from a failed metadata request using “Réessayer”. The [CI workflow](.github/workflows/checks.yml) awaits its first GitHub run. Joint sample review is open.

Meet with the data engineer using a few real Table 17-21 rows. Pick examples that reveal ambiguity, such as the same variant name under two different foods or a price for half a litre. Record decisions in the table above with date and approval reference as they are made.

In parallel, set up only what the first slice uses. Create a FastAPI backend with Pytest and a Preact/TypeScript/Vite frontend with native CSS and Vitest. Document install, dev, test, type-check and build commands in the README. Run the automated checks in GitHub Actions. Create a tiny, repeatable SQLite fixture in a test or demo location. Label the demo in French and keep fixture loading explicit. Production must never fall back to it.

**Exit check.** From a fresh clone a contributor can run both apps and their checks. The demo contains fictional prices for every product and city. The backend tests still exercise an unavailable price in a temporary snapshot. No HCP download or live ETL is required. Open decisions may stay open while fixture-based work proceeds.

### 1 · [ ] Deliver the first basket from screen to estimate

**Verified locally, 2026-12-07.** Chromium at 320 CSS pixels confirmed the 6,00 MAD happy path, quantity validation, basket and history restoration, and immutable saved estimates after editing the active basket. Adding tomatoes with no price displayed a known subtotal and an incomplete estimate. The flow sent only GET requests to the API. All 16 Pytest and 22 Vitest tests, TypeScript and the production build passed. [API checks](backend/tests/test_setup.py) · [Basket checks](frontend/tests/basket.test.ts) · [Storage checks in the previous build](https://github.com/abdessamadjaouad/gofti-app/blob/95f9ec164e1ad75f5e20a5f546e03a497c744c83/frontend/tests/storage.test.ts)

The demo stores prices in thousandths of MAD and quantities in grams, millilitres or whole pieces. It rounds each line to the nearest centime, with exact halves rounded up. The production quantity and rounding policies are still open.

The demo previously passed this milestone with local saving. V1 supersedes
that exit check. Keep the existing calculation and read-only fixture API.
Exercise the main path from finding a product through viewing the estimate.

**V1 exit check.** With synthetic data, 0.5 kg at 12 MAD per kg produces
6,00 MAD in French. A full reload starts a fresh basket. The mounted app keeps
quantities across in-app navigation and language changes. No shopper records
are read, written or transmitted as part of estimating. Covers EF-01–05.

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
- On **Accueil**, keep the chosen city for the session, paginate, filter by category and debounce search by 250 ms. Cancel obsolete requests. Render loading, empty, unavailable and error states. Use the prototype, palette, basket logo and locally hosted Inter from specification §3.
- Match a licensed real WebP photo to each available product asset by slug. Share it across cities, reserve dimensions, add French alt text and lazy-load offscreen photos. Keep a license/source record and handle missing or broken images. On **Plus**, show HCP, reference period, publication date and why estimates can differ from merchant prices.

**Exit check.** Pytest exercises the API on temporary SQLite files. Include a genuine zero and a missing price, tied sort names across pages, invalid input and a missing snapshot. In the UI, the latest search wins even when its response arrives first. A missing photo or price leaves the catalog usable. Covers API-01, EF-01–03, EF-09, RM-04 and RM-08.

### 3 · [ ] Finish temporary basket, city changes and sharing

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

- On **Panier**, support editing and clearing, the agreed quantity and rounding
  rules, the temporary-basket notice and a leave prompt where supported.
- On city change, preserve quantities, reprice by stable ID and handle missing
  prices, failed requests and stale responses.
- Keep **Historique** clickable with a localized coming-soon screen. Move
  saving, deletion and reuse acceptance to V2.
- Share localized basket text through the device share sheet, with a copy-text
  fallback. Include the city, quantities, estimates and known subtotal where needed.

**V1 exit check.** Vitest covers money rules and incomplete share text.
Switch cities with a nonempty basket, simulate a failed refresh and prove the
previous city and prices stay consistent. Verify in-app language switching,
the History preview, unchanged legacy records and a fresh basket after reload.
Covers EF-04–08, EF-12 and RM-01–06. RM-07 applies in V2.

### 4 · [ ] Install and use the online app on small screens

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

Keep the four bottom tabs **Accueil**, **Panier**, **Historique** and
**Plus**. Gate shopping on API success. Keep the basket in memory through
lost connectivity, show Retry and recheck the dataset version on recovery.
Maintain the installed identity and localized launch routes. Serve a minimal
offline connection screen and retire the previous Gofti offline caches.

**V1 exit check.** Verify online launch and an offline connection screen in
both languages. Exercise network loss, an unavailable API, slow responses and
recovery with the same quantities. Use an older built app to seed its worker,
cache and shopper records, then upgrade at the same origin. Verify the old
Gofti caches are retired and shopper records are untouched. Check focus,
contrast, touch targets, safe areas and 320 px layout. Covers EF-10–11,
ENF-02–04 and the affected bilingual screens.

### 5 · [ ] Integrate the real Casablanca snapshot

Review the [SQLite publication proposal](contracts/SQLITE_PUBLICATION_PROPOSAL.md) for the proposed DATA-01 contract, update schedule, incident owners and rehearsal cases.

**Casablanca handoff verified locally.** The supplied `2026-12-16.1` SQLite
2.2 file passed the integrity, foreign key, schema and coverage checks.
It contains 707 observations across eight years and 87 priced rows in the
latest year, 2024. The converted catalogue served Casablanca from one
read-only store. API comparisons matched carrots at 7.201 MAD per kg
(`C36`), round durum bread at 1.625 MAD per piece (`C92`), and pasteurized
milk at 4 MAD per 500 mL (`C106`). Older-only prices stayed unavailable in
the current catalogue. A 40-request synthetic rehearsal switched catalogue
versions with a running API and rejected a bad checksum while retaining the
active version. The Docker rehearsal served both generations from a directory
mounted read-only without restarting the container. The browser suite verified
that an online publication reprices a filled basket and preserves its quantities.
The French and Moroccan Arabic previews both rendered the real Casablanca
carrot price and product photo.

**Production setup.** The [HCP snapshot delivery guide](docs/hcp-snapshot-delivery.md)
defines the input and activation workflow. The attachment was received
directly from the data engineer. Publishing an immutable release and
configuring the app host remain prerequisites for GitHub deployment.
Joint pilot acceptance remains open.

**Local feasibility check, 2026-12-08.** A temporary rehearsal verified the three
sample price conversions and switched between synthetic files while an open
connection kept reading the previous version. It also rejected a file with an
unsupported schema version and restored the old file after a manual rollback.
That rehearsal informed the updater used in the December 16 verification.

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

**Exit check.** Both engineers review the specification §9.2 acceptance matrix against the same app revision and dataset version. Attach test results, mobile measurements, installation, connection recovery and upgrade checks, OpenAPI docs and the snapshot/rollback record to a short release report. Record any untested requirement or missed target with an owner and a decision before sign-off. Covers ENF-01–05 and all MVP deliverables.

### After the pilot · Add one city per validated publication

The data engineer verifies monetary prices for that city's products, units and periods. Run the same contract checks, publish a new version, then test city discovery, switching with a nonempty basket, and partial price coverage. When V2 supports saved estimates, confirm those estimates retain their original amounts across publications. An index-only city stays out of the published list.

## Everyday code and test decisions

Use Robert C. Martin's [*Clean Code*](https://www.informit.com/store/robert-c.-martin-clean-code-collection-collection-9780132911221) as a design reference. Apply these conventions in review.

| When writing… | What a reviewer should be able to see |
| --- | --- |
| A function | The name states its purpose. `calculateLineCost` can be called with numbers and units without opening a browser or a database. Split a function when its steps have independent responsibilities. |
| A module | Put a rule in one place. The displayed estimate and the shared basket text use the same calculation. Keep components small enough that a reader can follow a user action to its result. Add folders, classes and interfaces when a concrete use warrants them. |
| A comment | Explain a non-obvious reason, unit, source limitation or invariant. For example, “Keep the original period until repricing succeeds so an older price cannot look current.” Remove comments that repeat the next line or describe behavior that has changed. |
| An error path | Handle expected failures close to the boundary. A failed storage write produces a visible save failure. An unreadable database produces a safe API error with enough server-side context for debugging. |
| A change | For a new rule, write a small failing example, implement the simplest passing behavior, then refactor with tests green. For a bug, first capture the smallest failing case. Keep unrelated cleanup out of the change. |

**Test behavior at the cheapest level that proves it.** Give each function that owns a business rule direct tests for normal inputs, boundaries and failures. Cover private formatting helpers or pass-through functions through their observable caller when that suffices. Avoid tests tied to implementation details or a coverage percentage as the sole release criterion.

| Tool or setting | Best use in Gofti |
| --- | --- |
| Vitest | Table-driven calculations, allowed quantities, missing prices, localized share text, stale responses and network failure. Keep inputs short enough to check by hand. |
| Pytest + a temporary SQLite file | Exercise actual SQL and FastAPI routes together. Test deterministic lookup, schema compatibility, read-only access and safe errors. No live service dependency in CI. |
| dbt and snapshot validation | Data engineer tests transformations in the ETL repo. Both sides verify the approved publication contract on the resulting file. App CI uses synthetic data. |
| Browser and device checks | Walk the main flow, installation, connection recovery, worker upgrade, accessibility and performance on the built app. Record the build, dataset, device, connection and result so a failure can be reproduced. |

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
