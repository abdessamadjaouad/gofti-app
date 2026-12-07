# gofti-app

Gofti estimates grocery basket costs in MAD. The first pilot covers Casablanca.

Start with the [development plan](PROJECT_PLAN.md) for milestones, ownership,
open decisions and acceptance checks. The [MVP specification](SPECIFICATION.md)
defines the product requirements. The [SQLite schema](contracts/snapshot.draft.sql)
is a proposal pending review by both engineers.

## Local development

Install Python 3.12–3.14 with SQLite 3.37 or newer, uv, and Node.js 24 or newer
with npm. Run these commands from the repository root.

```sh
uv sync --project backend --locked
npm --prefix frontend ci
uv run --project backend python backend/demo/create_snapshot.py
```

The last command generates `data/demo/gofti.sqlite` from the draft schema and
synthetic seed rows. Run it again to rebuild just that file. Its Casablanca
fixture has a price of 12 MAD per kg for carrots and a missing price for
tomatoes. The [HCP source sample](contracts/examples/casablanca-2024.source-sample.json)
is for discussing the production contract.

Start the API in one terminal. The snapshot path is explicit and SQLite opens
it read-only. An absent snapshot makes the API return HTTP 503.

```sh
GOFTI_SNAPSHOT="$PWD/data/demo/gofti.sqlite" uv run --project backend uvicorn app.main:app --app-dir backend --reload
```

Start the frontend in a second terminal.

```sh
npm --prefix frontend run dev
```

Open [the app](http://127.0.0.1:5173). Vite forwards API requests to port 8000.
Inspect the [API docs](http://localhost:8000/docs) or
[readiness check](http://localhost:8000/health).

## Demo basket

Search for **Carottes**, add the product and open **Panier**. Choose **Modifier**,
enter **0,5 kg**, and apply. The estimate is **6,00 MAD**. Save it, reload the page
and open **Historique** to see the saved estimate. Add **Tomates** to see how an
unavailable price affects the known subtotal. Use the same browser and local URL
to reopen saved data.

## Tests and build

```sh
uv run --project backend --locked pytest backend/tests
npm --prefix frontend test
npm --prefix frontend run typecheck
npm --prefix frontend run build
```

Pytest builds temporary synthetic snapshots. Vitest checks the client for the
coverage screen. The build type-checks the frontend and emits static files in
`frontend/dist`. [GitHub Actions](.github/workflows/checks.yml) runs the
backend and frontend checks on pushes and pull requests.
