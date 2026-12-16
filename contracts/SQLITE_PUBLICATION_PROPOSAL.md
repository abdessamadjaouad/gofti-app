# Gofti Casablanca SQLite publication proposal

For the received SQLite 2.2 export and implemented activation flow, see the
[HCP snapshot delivery guide](../docs/hcp-snapshot-delivery.md). The proposal
below records the earlier v1 design discussion.

Both engineers review this proposal before approving it. It applies to milestone 5, DATA-01, API-01 and RM-01–08. The companion SQL defines the starting table layout. [Draft SQL](snapshot.draft.sql)

## SQLite contract v1

Deliver one complete, closed SQLite file built with SQLite 3.37 or newer. Enable foreign keys when building it. Publish a standalone file in DELETE journal mode. The API opens it read-only.

| Table | Required contents |
| --- | --- |
| `cities` | Positive stable `id`, unique display `name`, integer `reference_year`. The first pilot file contains Casablanca only. Each city has one observation year per file. |
| `categories` | Positive stable `id` and unique display `name`. |
| `products` | Positive stable `id`, valid `category_id`, French display `name`, unique stable `slug` and a unit of `g`, `ml` or `piece`. Distinct variants get distinct identities. The app maps photos by slug. |
| `prices` | One row per `(city_id, product_id)` with valid foreign keys, a nullable nonnegative integer `price_milli_mad`, a positive integer `reference_quantity` in the product's unit, and a row-level `source` that can be traced back to the workbook, sheet and cell or range. Prices inherit the city's observation year. |
| `metadata` | Text keys and values. Require `schema_version` = `1`, ordered `dataset_version` in `YYYY-MM-DD.N` form, `publication_date` as the UTC date Gofti's dataset was published, `source` as the HCP display label, and `dataset_kind` = `hcp`. The demo continues to use its draft fixture. |

The ETL maintains the mapping from source product and variant to ID and slug across releases. Enforce the API's positive safe-integer bounds for IDs, quantities and price integers. Preserve an ID through display-name corrections and changes in the quoted amount or package size when the underlying product and unit are the same. A new product or incompatible unit gets a new ID. Retire IDs without recycling them.

Store exactly 1,000 integer units per MAD. Convert the input with decimal arithmetic and reject precision finer than 0.001 MAD pending a team decision. A missing price uses NULL when the reference quantity is known. A missing row also means unavailable and covers cases with no usable reference quantity. A true zero is valid. Keep older observations in the ETL and leave gaps in the chosen year visible. Quarantine rows with unmapped units or ambiguous identities for the data engineer to review before approving coverage.

| Casablanca 2024 example | Product unit | Reference quantity | Stored price | Expected line result |
| --- | --- | ---: | ---: | --- |
| Muscates carrots, 7.201 MAD/kg | `g` | 1000 | 7201 | 500 g costs 3.60 MAD |
| Round durum-wheat bread, 1.625 MAD each | `piece` | 1 | 1625 | 1 piece costs 1.63 MAD |
| Pasteurized milk, 4.000 MAD per half litre | `ml` | 500 | 4000 | 1 litre costs 8.00 MAD |

These rows come from the [Casablanca source sample](examples/casablanca-2024.source-sample.json). HCP's 2025 workbook edition reports 2024 observations in Table 17-21. Review the plan's XLSX-versus-CSV discrepancy and record the agreed input. To trace the pilot export, use the monetary product-price extract for this table. The checked-in `stg_prix_produits.sql` currently selects the 2020 source, so the ETL export needs an explicit 2025 input and 2024 observation mapping.

Use the app's current demo arithmetic as the proposed production rule. Let users enter weight and volume to the nearest gram or millilitre and pieces as whole numbers. Round each line to the nearest centime with halves up, then add the rounded lines. Keep saved estimates at their captured prices. Reuse fetches the active prices for the saved product IDs.

## Release and activation

1. **Data engineer.** Build a fresh SQLite file after a suitable HCP workbook edition or source correction. Run the ETL quality tests and compare the sample rows, identifiers and product counts against the approved coverage. Publish the reviewed file once under a versioned release in the ETL GitHub repository. Attach `gofti-<dataset_version>.sqlite` and its SHA-256 checksum. Record the source edition, observation year and ETL commit in the release notes.
2. **App engineer.** Add a one-shot Python updater on the Gofti host. Accept a release version explicitly. Download into a temporary location beside the final files. Verify the checksum and the release/version match, then open the candidate read-only. Require `PRAGMA integrity_check` to return `ok` and `PRAGMA foreign_key_check` to return zero rows. Check expected tables and columns, supported schema, required metadata, approved city coverage, valid units and ranges, uniqueness, stable IDs and a nonempty priced catalogue. Run the app's data queries against the candidate to check compatibility. Record rejected versions and retry temporary download failures on the next check.
3. **App engineer.** Keep versioned files under a separate data directory. On the proposed single Linux host, mount that directory read-only in the app container and set `GOFTI_SNAPSHOT=/data/current.sqlite`. The updater holds an exclusive lock from the active-version check through completion. Before switching, record the previous and candidate versions on disk. Create a temporary relative symlink to the validated file in that directory and atomically replace `current.sqlite` with `os.replace`. Gofti resolves the link when it opens each database connection, so requests already reading the old file can finish on it.
4. **App engineer.** Verify `GET /health`, the expected version at `GET /api/v1/metadata` and a known Casablanca product through the price lookup endpoint. If any probe fails, restore the previous link and verify recovery. Suppress automatic reactivation of that rejected version. On the next run, use the pending activation record to finish the checks or restore service after an interrupted update. Keep at least the active file and the previous known-good file once both exist. For the first production activation, verify the candidate in staging before opening the pilot to users.

The link switch relies on same-filesystem atomic rename. Retaining each closed, read-only version under its original filename also keeps it available to requests that already opened it. See [Python's os.replace documentation](https://docs.python.org/3/library/os.html#os.replace) and [SQLite's guidance on open database files](https://www.sqlite.org/howtocorrupt.html).

Start with a manually triggered update on staging and for the first pilot release. After both engineers sign off on the tests below, run the same updater once daily at 09:00 Africa/Casablanca on the app server, with a manual trigger for corrections. The job checks for an approved newer release and exits successfully if the active version is already current. The source controls the actual price release cadence. The data engineer checks for an applicable HCP edition or correction weekly during the pilot. A new schema version requires an app release that supports it before any data activation.

For an already-open app, include the dataset version on catalogue responses and use the existing version in product lookup. If a version changes between pages or between metadata and a product response, reload the catalogue for the new version and use the existing repricing action for an active basket. Verify this before enabling automatic production updates. Use a separate production origin from the demo so locally saved demo product IDs cannot be reused against real prices.

## Monitoring and ownership

| Signal | Starting trigger and action | First owner |
| --- | --- | --- |
| ETL build or source validation failure | Alert both engineers on failure. Include the edition, ETL run and failed rule or source row. The data engineer fixes or documents the source before publishing another release. | Data engineer |
| Download, validation, activation or rollback failure | Notify both engineers on failure and log the stage, timestamp, candidate version, active version and reason. The app engineer handles delivery and rollback. The data engineer investigates a rejected data file. | App engineer |
| Updater stops running | Send a heartbeat after each completed check, including when no new release exists. Alert if there is no heartbeat for 36 hours, or if an approved release is still unapplied after 26 hours. Record successful checks separately from successful activations. | App engineer |
| App availability | An external monitor checks `/health` every 5 minutes and alerts after two consecutive failures. Treat a failed rollback as urgent and check the last known-good file. | App engineer |

Use one shared project email address or chat channel for alerts and link to the job logs. Each engineer covers the other's alerts when agreed in advance. Review the active version, observation year, last updater check and unresolved failures together before pilot launch. An old observation year alone does not signal a failed job. An approved release waiting to be deployed does.

## Tests before Casablanca pilot sign-off

Start on staging with the production container layout and two small synthetic snapshots, A and B. Use the same Casablanca city and product IDs and give one product different prices in the two files. Then verify the real candidate against the three HCP source rows.

| Test | Pass condition |
| --- | --- |
| Valid release A → B | Leave the ETL stopped and send repeated health and product lookup requests during activation. Every request returns 200 and each lookup has a matching pair of version and price. New requests see B after the switch. Gofti keeps running. A product added following an in-session update uses consistent prices, and saved estimates still show their original values. |
| Invalid candidate | Submit an unsupported schema version and a file with invalid content, one at a time. Both are rejected before changing the link. A still serves the original price and version, and a failure alert reaches both engineers. |
| Failed probe after switching | Simulate a post-switch probe failure on staging. The updater restores A, proves A is served again and reports the failure. Re-running the updater does not reactivate the rejected version. |
| Repeat or interrupted run | Submit the same approved release twice and interrupt a staging run during activation. Verify that jobs cannot run concurrently, successful versions are not activated twice, and the next run recovers any pending switch. |
| Real pilot candidate | Confirm Casablanca is the only listed city and compare the API prices, units and period against the three workbook cells. Confirm that any missing prices display as unavailable and the app points to the HCP dataset. |

Record the app commit, release versions, source row comparisons, probe results and alerts in the pilot release notes. Both engineers sign off before enabling automatic production updates.
