# Gofti Arabic localization plan

This plan covers the public website and app. It adds bilingual scope to milestone 4 and to catalogue, basket, history and data-information acceptance for EF-01–11 and ENF-03. The approved French/Arabic scope is recorded in the [specification](../SPECIFICATION.md) and [project plan](../PROJECT_PLAN.md).

Audience is Moroccan households and shoppers. Use warm, professional, plain Modern Standard Arabic with Moroccan terms such as «درهم» and the month names from the Moroccan locale. Translate directly from the French source and review the result with a native Moroccan Arabic speaker. The [French copy inventory](french-copy-inventory.md) and [draft glossary](glossary.md) are the starting point.

Use the installed [ArabicSkill](../.agents/skills/arabicskill/SKILL.md) for Arabic copy, glossary consistency, plurals and errors. Use the installed [RTL skill](../.agents/skills/rtl/SKILL.md) for layout, accessible direction and typography. Use the Codex browser plugin for visual review and the pinned `rtl-check` plus Playwright Chromium for repeatable checks.

## URLs and language choice

| Page | French | Arabic | Existing bookmarks |
| --- | --- | --- | --- |
| Landing | `/fr/` | `/ar/` | `/` |
| Data and HCP | `/fr/donnees/` | `/ar/donnees/` | `/donnees/` |
| App | `/fr/app/` | `/ar/app/` | `/app/` and its tab fragments, plus legacy root tab fragments |

- Use static HTML for both public languages and two localized app shells that share the existing Preact entry point. Generate each language pair from shared templates and dictionary values so metadata and copy stay in sync. Use deployment-origin absolute canonical and reciprocal `hreflang` URLs (`fr-MA`, `ar-MA`) on corresponding pages. Use `x-default` on the legacy neutral entry point when it leads to the equivalent page.
- Use visible text links **Français** and **العربية** on the website and on the app header, including at phone widths. On a public page, keep the matching page and section anchor. In the app, switch locale within the mounted Preact app and update the URL so the active tab, open history detail or settings subsection stays visible. Preserve browser Back and direct links without putting basket contents in URLs.
- An explicit localized URL takes precedence. Remember switches for later visits through neutral or legacy URLs and default those URLs to French on a first visit. Keep the one browser-storage origin and existing basket/history record. Cache both app shells and the required Arabic font and copy with the service worker. Retain the existing PWA identity and launch path and route it to the remembered language, including offline.
- Capture service worker coverage, install metadata and older records in the test plan. Localize the app-provided manifest labels while preserving the installed identity. Browser-owned menus and system dialogs may still follow the browser language. Use Gofti's accessible dialog for shopper confirmations when Arabic button text must be guaranteed.

## Implementation after approval

1. Keep the current Preact, Vite, FastAPI and SQLite stack. Give website strings, interface strings and accessible names named keys in a French source dictionary with a matching Arabic dictionary. Use a shared, typed message formatter and `Intl.PluralRules` for counts. Localize entire sentences with named placeholders so Arabic word order can differ from French.
2. Use `lang="ar-MA" dir="rtl"` on the Arabic document. Serve a local variable [Noto Sans Arabic](https://github.com/notofonts/arabic) WOFF2 with its OFL license and keep the existing Inter for French. Every shared component should follow the document direction. Switch physical CSS to logical properties and mirror navigation arrows and chevrons. Keep logos, photos, clocks and check marks in their original orientation. Give Arabic copy generous line height and normal letter spacing. Isolate amounts, codes and mixed-script labels with bidi markup.
3. Format numbers, dates and MAD with Moroccan locale conventions. Use Gregorian dates and Latin digits in Arabic by default. Accept Arabic-Indic, Eastern Arabic and Latin digits in quantity inputs, including appropriate decimal separators. Preserve integer quantities, exact centime calculations, prices, IDs and saved dates.
4. Store the Arabic labels in SQLite. Use the official HCP names for the corresponding product variants and use Arabic catalogue search before pagination. See the proposed data contract below.
5. Review every French string in context. Localize UI errors and statuses, metadata, accessible names and inline example amounts. Put translated photo-credit descriptions in a credits section on each data page and keep the original attribution record linked. Preserve URLs, rights, published attribution names and license codes. Use stable client error messages for Arabic users and retain the current French API error payload for existing clients. Keep the demo and planned HCP pilot clearly distinct. Record ambiguous Arabic terms and wording in `translation-review.md` with French source, proposed wording and the question for the reviewer.

## Bilingual SQLite snapshot (DATA-01)

Add `products.name_ar` beside the existing French `products.name`. Keep one row, one stable ID and one slug per product variant. City and category names have the same optional Arabic field. Existing French snapshots can still be read. The demo tests require nonblank Arabic labels for all 87 products and its prices remain fictional. Both engineers should agree on the bilingual production requirements and assign the schema version in the [publication agreement](../contracts/SQLITE_PUBLICATION_PROPOSAL.md).

The 2025 workbook in the ETL checkout has the French label in column A of sheet `t 21`, the 2024 Casablanca price in C, and the Arabic label in G on the same row. Examples include `G36` «موسكا» under `G35` «الجزر», `G92` «خبز دائري من القمح الصلب», and `G106` «مبستر» under `G105` «الحليب الطري». When the Arabic cell gives only a variant, use its verified Arabic parent heading as context in the full product name. Preserve the source wording and row reference for review. The checked-in monetary staging query selects the French label, so the ETL export needs to retain the Arabic column from the same sheet. The price-index models' Arabic labels cover a separate dataset.

Expose Arabic names through the catalogue and lookup API while preserving existing French fields. Match Arabic and French search terms before paginating. Persist both display names with new saved baskets so Arabic history works offline. For older records, use the known dataset and stable product ID to resolve the label when possible. Cover unavailable label metadata in tests and preserve the original record. Validate both label sets and compare sample API responses with the same workbook rows before pilot release.

The source mapping covers all 87 product variants in the demo and records the official Arabic headings and variants beside the 2024 Casablanca prices and reference units. [Casablanca bilingual product source](casablanca-bilingual-source.md)

## Work order and commit boundaries

| Batch | Work and ownership | Exit condition |
| --- | --- | --- |
| 1. SQLite and API | The app engineer updates the demo schema, fixtures and API. The data engineer reviews how to export the HCP labels for the production contract. | All 87 variants have nonblank Arabic names and stable IDs. French names, prices and reference quantities match the current demo. Arabic and French search work across pages. API tests cover a packaged product and a legacy French snapshot. |
| 2. Public pages | The app engineer adds the shared message catalogue, language preference, and localized landing and HCP pages. | Localized routes serve the expected language and direction. The switch keeps the equivalent page and anchor. Metadata, alternate links and old bookmarks resolve correctly. |
| 3. App and RTL | The app engineer localizes the catalogue, basket, forms, confirmations, history and settings. Apply the RTL rules to the shared layout. | Switching keeps the current view. A saved estimate opens in either language with the same quantities and total. Both app shells work offline after caching, including the Arabic font. |
| 4. Acceptance and review | The app engineer runs the browser matrix, captures evidence and records wording questions in `translation-review.md`. A native Moroccan Arabic speaker reviews the wording. | All acceptance checks have results tied to a build and a viewport. Both engineers still need to approve the production snapshot contract before pilot data is used. |

## Verification and approval

- Add unit tests that compare required message keys and named placeholders, check Arabic plural variants and exercise quantity parsing. Add rendered-page tests for French leakage across titles, metadata, labels, alt text, errors, confirmations and catalogue values. Explicitly allow names, identifiers and attribution fragments listed in the glossary. Include an intentional bad fixture so the test proves it catches leakage.
- Run the pinned checker on `/ar/`, `/ar/donnees/` (including its credits section) and `/ar/app/`, including the app's catalogue, basket, history and settings hashes. Run each URL in desktop and `--mobile` mode with `--fail-on warning`. The pinned checker's mobile preset is 390×844, so separately run Playwright at **320 CSS pixels** and check that button text fits or wraps within each control in both languages.
- Use the Codex browser plugin for a visual pass on the actual pages. Seed a nonempty basket and saved estimate for the browser tests, open the quantity and city dialogs, and exercise invalid quantity, missing price, search, history, theme, about and installation states. Test switching from a specific open view, reloading, using Back and opening offline. Exercise the old French URLs as a regression. Record actual command output and show the Arabic pages after implementation.

| Browser scenario | Pass condition |
| --- | --- |
| Landing, HCP page and credits | Check the French and Arabic titles, descriptions, links and visible copy. Check that HCP provenance and the fictional-demo label stay clear. |
| Catalogue and basket | Search for a product in Arabic, add it, edit the quantity using Arabic digits and switch languages. The total stays the same. A missing-price fixture displays the localized notice and subtotal. |
| History and settings | Open a saved estimate, switch languages inside its detail view and check that the estimate also reopens offline. Check light and dark themes, keyboard navigation through dialogs, Escape and focus return. |
| Layout and direction | Run the checker at desktop and 390 px. At 320 px in both languages, use Playwright to check horizontal overflow and that button labels fit or wrap inside their controls. Inspect arrows, prices and units visually. |
| French and old bookmarks | Check the French pages against the current experience. Open the old landing, data and app links, including an old bookmarked history tab. Check browser Back and the remembered language after reload. |

Run the existing checks and the new localization tests before the visual review. From `frontend/`, run `npm test` and `npm run build`. From the repository root, run `uv run --project backend --locked pytest backend/tests`. For each Arabic URL, run both checker commands against the built preview, with a distinct report directory per route and viewport.

```sh
npx rtl-check http://localhost:4173/ar/ --fail-on warning --out /tmp/gofti-rtl-landing-desktop
npx rtl-check http://localhost:4173/ar/ --mobile --fail-on warning --out /tmp/gofti-rtl-landing-mobile
```

Use Playwright for interactions and populated states that the standalone checker opens without saved data. Save screenshots of the Arabic landing page, HCP page, catalogue and basket, plus a French check at 320 px. Record any failed or untested scenario alongside its reproduction steps.

## Local acceptance evidence

Verified on 2026-12-08 against the built FastAPI preview using demo snapshot
`demo-5`.

| Check | Result |
| --- | --- |
| Pytest | 22 passed, including all 87 bilingual product variants, Arabic search before pagination, and a legacy French snapshot. |
| Vitest | 31 passed, including dictionary parity, named placeholders, plural labels, Arabic digit entry, and old demo names. |
| Playwright Chromium | Passed the 1280 px and 320 px bilingual route checks and control text checks, language switching in a saved estimate, missing prices, and reopening history offline. |
| `rtl-check --fail-on warning` | Passed all seven Arabic targets at both 1280×800 and 390×844 with zero errors and zero warnings. |
| Clean npm install and builds | The clean-lockfile install, Vite build, and Docker build passed. The six HTML pages in the image used the configured public origin for their canonical links. |
| Visual review | The Codex browser displayed the Arabic landing page, HCP page and catalogue. The native-speaker review and physical-device installation check are open. |

Run the checks and capture fresh screenshots using the [development guide](../DEVELOPMENT.md). The [translation review](translation-review.md) lists wording questions for a native speaker.
