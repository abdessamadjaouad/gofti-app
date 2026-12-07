# Gofti development guide

Use this guide to run the Casablanca demo locally, verify your setup, or give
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
that synthetic database. It supplies Casablanca with a fictional carrot price
of 12 MAD/kg and an unavailable tomato price. The file is ignored by Git.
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

Open the [app](http://127.0.0.1:5173/). Vite proxies API requests to
`127.0.0.1:8000`. Check [API health](http://127.0.0.1:8000/health) for
`{"status":"ok"}` and use the [API docs](http://127.0.0.1:8000/docs) to inspect
the endpoints.

As a browser check, search for **Carottes**, use **+**, then open **Panier**.
Choose **Modifier**, enter **0,5**, and choose **Appliquer**. Expect **6,00 MAD**.
Save the estimate, reload, and verify it in **Historique**. Use the same URL
and browser when checking saved data. Stop the servers with Ctrl+C in each
terminal when you finish.

## Run the checks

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

## Troubleshoot setup

| Symptom | Check |
| --- | --- |
| The browser shows a blank page after opening `frontend/index.html` directly | Start Vite and open [the app URL](http://127.0.0.1:5173/). |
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
