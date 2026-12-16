# HCP snapshot delivery

Milestone 5 covers DATA-01, API-01, RM-01 to RM-06 and EF-11. Gofti's
receiver implements the separately published [SQLite 2.2 export](../contracts/hcp-snapshot-v2.2.sql)
observed in `hcp-2026-12-16.1.sqlite`. Both engineers should review this
contract and the source mapping before enabling production automation.

## For the data engineer

1. Export a closed, standalone SQLite file after the ETL checks pass.
   Include full history for all covered cities, a unique version of the
   form `YYYY-MM-DD.N`, and the exact city and year counts in `coverage`.
   Use `schema_version=2.2`, `dataset_kind=hcp`, `source=HCP` and
   `snapshot_type=full`. The UTC `publication_date` must match the date
   in the version. Keep city, category and product IDs stable.
2. Export monetary observations from HCP Table 17-21, worksheet `t 21`.
   Preserve the quoted French unit or package, bilingual labels supplied
   by HCP, workbook filename and worksheet. Store the amount per quoted
   unit as `price_mad REAL`. Use SQL `NULL` for an unavailable amount.
   For a correction, keep the observation key and publish a new release.
   Coordinate any withdrawal, identity correction or unit change with the
   app engineer before sending it.
3. Enable [release immutability](https://docs.github.com/en/repositories/releasing-projects-on-github/using-immutable-releases)
   in `Anass-NB/hcp_annuaire_stats`. Use the following publishing step
   after export and source validation. Give that workflow's publisher
   token permission to create releases in the ETL repo. Pass
   `github.token` as the step's `GITHUB_TOKEN` and the dispatch secret
   as `GOFTI_DISPATCH_TOKEN`. Make the dispatch secret available to
   trusted publisher runs.

```bash
set -euo pipefail

# The export job provides this version and the file in its working directory.
version="$DATASET_VERSION"
asset="hcp-$version.sqlite"
tag="hcp-$version"
day_pattern='^[0-9]{4}-[0-9]{2}-[0-9]{2}\.[1-9][0-9]{0,8}$'
[[ "$version" =~ $day_pattern ]]
sha256sum "$asset" > "$asset.sha256"

# release-notes.md records the source editions, coverage, corrections and ETL commit.
GH_TOKEN="$GITHUB_TOKEN" gh release create "$tag" "$asset" "$asset.sha256" \
  --repo "$GITHUB_REPOSITORY" --target "$GITHUB_SHA" --draft \
  --title "HCP retail prices $version" --notes-file release-notes.md
GH_TOKEN="$GITHUB_TOKEN" gh release edit "$tag" --repo "$GITHUB_REPOSITORY" --draft=false

jq -n --arg version "$version" \
  '{event_type: "hcp_snapshot_published", client_payload: {dataset_version: $version}}' |
  GH_TOKEN="$GOFTI_DISPATCH_TOKEN" gh api --method POST \
    repos/abdessamadjaouad/gofti-app/dispatches --input -
```

The notification sends only the version. Gofti fetches the two assets from
the configured ETL repo. If notification delivery fails after a release
is published, resend only the notification for that tag. Use a GitHub App
installation token or a fine-grained token scoped to Gofti App with
`Contents: write`, as required by the [dispatch API](https://docs.github.com/en/rest/repos/repos#create-a-repository-dispatch-event).
Protect Gofti's `main` branch and store deployment SSH access with Gofti
App. The publisher's workflow needs no access to the app host.

## What Gofti checks and converts

- The receiver requires the named immutable release and its SHA-256 asset.
  It verifies the file before opening it read-only, checks the 2.2 schema,
  integrity and foreign keys, and compares the city and year counts against
  the declared coverage. Every city needs prices in its latest year.
- It stores versioned copies of the original export and the app catalogue
  outside the web root. The API serves each city's latest observation year
  and keeps unavailable prices null. It retains prior years in the versioned
  original and leaves older catalogue generations available for recovery.
- At conversion, `Decimal(str(price_mad))` is multiplied by 1,000 and rounded
  half-up to the nearest integer. Gofti's existing API and basket calculations
  use integer milli-MAD. Quantity units are grams, millilitres and pieces.
  For example `1/2 L` is a 500 mL reference and `B. 75 cl` is 750 mL. The
  quoted package price remains the price for that complete reference.
  Product IDs come from the publisher. Photo slugs use `hcp-<product_id>`.
- The updater rejects older versions, changed bytes under an existing
  version, recycled identities, discontinued observations and withdrawals
  of known prices. Existing clients get a dataset version alongside each
  catalogue page and refresh coverage and basket prices if it changes.

## Run the received Casablanca data locally

Python 3.12 or newer with SQLite 3.37 or newer is sufficient for the receiver.
From the repository root, place the supplied file in an accessible location
and run the following with its SHA-256. For an initial attachment received
directly from the data engineer, record the checksum at handoff. Use the
publisher's `.sha256` file for GitHub deliveries.

```sh
python3 -m backend.snapshots apply /path/to/hcp-2026-12-16.1.sqlite \
  --version 2026-12-16.1 \
  --sha256 5c08cb2f758d639b840ce3dcaee52c8cc4592815e351ac5308d5d00e8e7db94c \
  --directory data/hcp

npm --prefix frontend run build
GOFTI_WEB_DIST="$PWD/frontend/dist" GOFTI_SNAPSHOT="$PWD/data/hcp/current.sqlite" \
  uv run --project backend --locked uvicorn app.main:app --app-dir backend --port 4176
```

Open the [French app](http://127.0.0.1:4176/fr/app/) or the
[Arabic app](http://127.0.0.1:4176/ar/app/). The demo startup instructions
continue to use `data/demo/gofti.sqlite`. Use separate origins for the
demo and real catalogue because the two datasets assign different IDs.

## Enable automatic activation

The [receiver workflow](../.github/workflows/hcp-snapshot.yml) validates the
delivery on GitHub and uploads a short-lived artifact. The deploy job runs
only when the Gofti App repository variable `GOFTI_DEPLOY_SNAPSHOTS` is
`true`. A manual workflow run can validate a release by version. GitHub
requires the receiver workflow on the default branch to handle
[repository dispatch](https://docs.github.com/en/actions/reference/workflows-and-actions/events-that-trigger-workflows#repository_dispatch).

On the Linux app host, deploy the Gofti build and prepare a dedicated
checkout of this repo containing the receiver code. Give the SSH deploy
account write access to a separate snapshot directory, for example
`/srv/gofti/snapshots`. The app process needs read and directory traverse
access. Mount the whole directory read-only in the app, for example
`--mount type=bind,source=/srv/gofti/snapshots,target=/data,readonly`, and set
`GOFTI_SNAPSHOT=/data/current.sqlite`. Mounting the individual file would
pin the old file and prevent it from following updates. Bootstrap the
first validated generation before opening the app to shoppers.

| Gofti App configuration | Value |
| --- | --- |
| Repository variable `GOFTI_DEPLOY_SNAPSHOTS` | Set to `true` after staging and both engineers' review. |
| `hcp-production` environment vars | `GOFTI_DEPLOY_HOST`, `GOFTI_DEPLOY_USER`, `GOFTI_REMOTE_CHECKOUT`, `GOFTI_SNAPSHOT_DIR`, `GOFTI_PROBE_URL`. Use absolute host paths. The probe origin must reach the running API from the SSH host, for example `http://127.0.0.1:8000`. |
| `hcp-production` environment secrets | `GOFTI_DEPLOY_KEY` and `GOFTI_DEPLOY_KNOWN_HOSTS`. Pin the host key from a trusted source. Restrict the environment to `main`. |
| Repository secret `HCP_RELEASE_READ_TOKEN` | Needed if the publisher release requires authentication beyond Gofti's workflow token. Grant read access to the publisher repo only. |

Each deployment revalidates the exact bytes on the host. A file lock prevents
overlapping writers. New requests open the updated symlink while requests
already reading a release finish on their original file. After switching,
the updater checks API health and one known price and version. On failure,
it restores and probes the previous generation. An interrupted activation
keeps a pending marker that the next run uses to restore the last verified
generation before processing another file. A failed version stays rejected
and requires a new publisher version. Keep at least the active and previous
verified releases available.
