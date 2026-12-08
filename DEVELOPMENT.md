# Gofti development guide

Use this guide to run the fictional catalog locally, verify your setup, or give
the setup task to a coding agent. The [project plan](PROJECT_PLAN.md) tracks the
work and the [specification](SPECIFICATION.md) defines the requirements. Read
[AGENTS.md](AGENTS.md) before changing code.

## Prerequisites

- Git to clone the repository.
- Python 3.12–3.14 with SQLite 3.37 or newer.
- uv for the backend. GitHub Actions uses Python 3.14 and uv 0.13.12.
- Node.js 24 or newer with npm for the frontend.

Check the tools in your terminal. The commands below use a POSIX shell. A
PowerShell example is included for the snapshot environment variable.

```sh
git --version
uv --version
python -c "import sys, sqlite3; print(sys.version); print(sqlite3.sqlite_version)"
node --version
npm --version
```

If your system spells the Python command `python3`, use that in the version
check. If uv selects a different Python interpreter, verify the interpreter
inside the backend environment with `uv run --project backend --locked python -V`.

## Install dependencies and create the demo data

Clone the project if you need a checkout. Run all subsequent commands from
the repository root, which contains `backend/` and `frontend/`.

```sh
git clone https://github.com/abdessamadjaouad/gofti-app.git
cd gofti-app
```

```sh
uv sync --project backend --locked
npm --prefix frontend ci
uv run --project backend --locked python backend/demo/create_snapshot.py
```

The last command creates `data/demo/gofti.sqlite`. Run it again to rebuild
that synthetic database. It contains five cities and all 87 product variants from the three panels of Table 17-21. The French and Arabic product names and variants come from the 2025 HCP Table 17-21 for Casablanca. All
demo prices and city differences are fictional. Every demo product has a
price in each city. Casablanca has 12 MAD/kg carrots and 8 MAD/kg tomatoes.
The file is ignored by Git.
The [source sample](contracts/examples/casablanca-2024.source-sample.json) and
[draft publication schema](contracts/snapshot.draft.sql) are for review of the
production data contract. The demo runs independently of the ETL.

## Start the app

Start FastAPI in the first terminal. Keep this process running while you use
the app. Set `GOFTI_SNAPSHOT` to the absolute path of the demo file. FastAPI
opens the file read-only.

```sh
GOFTI_SNAPSHOT="$PWD/data/demo/gofti.sqlite" uv run --project backend --locked uvicorn app.main:app --app-dir backend --reload
```

In PowerShell, use these two lines for the first terminal instead.

```powershell
$env:GOFTI_SNAPSHOT = Join-Path (Get-Location) 'data/demo/gofti.sqlite'
uv run --project backend --locked uvicorn app.main:app --app-dir backend --reload
```

From the repository root in a second terminal, start Vite.

```sh
npm --prefix frontend run dev
```

Open the [French app](http://127.0.0.1:5173/fr/app/) or the [Arabic app](http://127.0.0.1:5173/ar/app/). The [public site](http://127.0.0.1:5173/)
introduces Gofti and links to its data page. Each landing, data, and app page
has a French and Arabic URL. The original URLs follow the saved language.
Vite proxies API requests to
`127.0.0.1:8000`. Check [API health](http://127.0.0.1:8000/health) for
`{"status":"ok"}` and use the [API docs](http://127.0.0.1:8000/docs) to inspect
the endpoints.

As a browser check, search for **Carottes**, use **+**, then open **Panier**.
Choose **Modifier**, enter **0,5**, and choose **Appliquer**. Expect **6,00 MAD**.
Save the estimate, reload, and verify it in **Historique**. Use the same URL
and browser when checking saved data. Stop the servers with Ctrl+C in each
terminal when you finish.

For that example, choose **Casablanca** first. Then change the city to **Rabat**
from **Accueil** with the basket still filled. Expect **6,48 MAD** for the
same quantity. Reusing the saved estimate should open an active basket at the
Rabat price and preserve the original **6,00 MAD** in history.

## Preview the built app and offline mode

Run the following from the repository root after creating the demo snapshot.
FastAPI serves the API and static files together. Port 4173 keeps the installed
service worker and local storage separate from the Vite development site.

```sh
npm --prefix frontend run build
GOFTI_WEB_DIST="$PWD/frontend/dist" GOFTI_SNAPSHOT="$PWD/data/demo/gofti.sqlite" \
  uv run --project backend --locked uvicorn app.main:app --app-dir backend --port 4173
```

Open [the production app preview](http://127.0.0.1:4173/app/), add a product, and save
an estimate. After the initial online visit, go offline and reload. Check
that the basket, its saved prices and history reopen. Search and price refresh
require a connection. Browser storage belongs to each address and port.

## Build the release container

The image includes the compiled app and API. Configure a snapshot explicitly.
The following example uses the fictional local database and binds only to
loopback. For the real pilot, supply the validated snapshot and put HTTPS in
front of the app.

```sh
docker build -t gofti:preview .
docker run --rm --publish 127.0.0.1:4173:8000 \
  --mount "type=bind,source=$PWD/data/demo,target=/data,readonly" \
  --env GOFTI_SNAPSHOT=/data/gofti.sqlite gofti:preview
```

Before a real release, approve the snapshot contract with the data engineer.
Validate the new file separately, check HCP sample prices against the API and
keep the previous release available. Switch the configured snapshot and verify
the health check and a known product before sending users to the new release.
Set `GOFTI_PUBLIC_URL` to the public origin at build time. Docker accepts
`--build-arg GOFTI_PUBLIC_URL=https://your-host.example` to generate canonical
and language alternate links for the deployed site.

## Run the checks

To learn the code, start with `lineCents()` in [basket.ts](frontend/src/basket.ts)
and its [half-kilo test](frontend/tests/basket.test.ts). Then follow the search
from [Catalog.tsx](frontend/src/Catalog.tsx) to [api.ts](frontend/src/api.ts),
[main.py](backend/app/main.py), and [database.py](backend/app/database.py).
Finally, start at `save()` in [main.tsx](frontend/src/main.tsx) and follow the
estimate into [storage.ts](frontend/src/storage.ts).

```sh
uv run --project backend --locked pytest backend/tests
npm --prefix frontend test
npm --prefix frontend run typecheck
npm --prefix frontend run build
```

Pytest uses temporary synthetic snapshots. Vitest checks the API client,
basket calculations, and browser storage logic. Vite builds static files under
`frontend/dist/`. These commands can run with the development servers stopped.
The [GitHub Actions workflow](.github/workflows/checks.yml) runs the main checks
on pushes and pull requests.

### Check the two languages in Chromium

Start the built preview on port 4173. From `frontend/`, run the following.
Set `GOFTI_PREVIEW_URL` if you started the preview on a different origin.

```sh
npx playwright install chromium
npm run test:browser
```

The browser test checks the public routes in both languages, text and controls
at 320 CSS pixels, language switching inside a saved estimate, missing prices,
and offline startup. Set `GOFTI_REVIEW_DIR` to save screenshots.

Run the pinned RTL checker on each Arabic page and app view. A warning is a
failure. Check the resulting mirror and annotated screenshots when reviewing
spacing, typography, and controls.

```sh
preview_url=${GOFTI_PREVIEW_URL:-http://localhost:4173}
for path in /ar/ /ar/donnees/ '/ar/donnees/#credits' '/ar/app/#accueil' \
  '/ar/app/#panier' '/ar/app/#historique' '/ar/app/#plus'; do
  npx rtl-check "$preview_url$path" --fail-on warning || exit 1
  npx rtl-check "$preview_url$path" --mobile --fail-on warning || exit 1
done
```

Use the [glossary](docs/glossary.md) for app wording, and record open translation
questions in the [native-speaker review](docs/translation-review.md).

## Landing page imagery

The landing page uses an original image made with the built-in Imagegen tool.
The [desktop](frontend/public/media/gofti-market.webp) and
[mobile](frontend/public/media/gofti-market-640.webp) WebP files share the same
source image.

> Photorealistic-natural website hero photograph for a Moroccan grocery-budget app. Warm editorial overhead still life on a soft sage green surface: an open natural woven market tote containing carrots, ripe tomatoes and oranges, with leafy greens, a round Moroccan khobz bread and loose produce spilling gently alongside. Strong natural soft sunshine from upper left, authentic tactile woven fibres and textured produce, rich leafy green and warm citrus accents, premium contemporary food photography. Fill the central frame, allow an easy crop to landscape 4:3 and square. No people, lettering, labels, brands, watermark or UI.

## Troubleshoot setup

| Symptom | Check |
| --- | --- |
| A page is blank when opened directly from the filesystem | Start Vite and open [the local site](http://127.0.0.1:5173/). |
| API health returns HTTP 503 | Generate the demo snapshot and check that `GOFTI_SNAPSHOT` points to it in the same terminal that starts FastAPI. |
| The catalog fails to load | Check API health first, then confirm both servers are running and Vite can reach the API on port 8000. |
| Port 5173 or 8000 is already in use | Check whether the existing process is a Gofti server you can reuse. If a different app owns port 8000, choose a free port and update the local Vite proxy target to match. |
| Dependencies fail to install | Check runtime versions, repository root, and access to the npm and Python package registries. Keep the lockfiles when setting up a fresh checkout. |

## Copyable task for a coding agent

> Set up Gofti in this checkout using DEVELOPMENT.md. Read AGENTS.md and the
> current milestone in PROJECT_PLAN.md. Verify prerequisites, install from the
> existing lockfiles, and generate the synthetic SQLite snapshot. Start the
> API and frontend on loopback, verify API health, and check that half a kilo
> of carrots shows 6,00 MAD and a saved estimate reappears after reload.
> Run the backend tests, frontend tests, type check, and build. Report the
> app URL, which checks passed or failed, and whether the servers are still
> running. Use the synthetic snapshot and keep setup changes local to this
> checkout.
