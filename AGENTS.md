# Gofti App

Read SPECIFICATION.md before implementation. It is the proposed MVP baseline.
Use PROJECT_PLAN.md for work order, open decisions, tests and acceptance checks.
Tie each task to its milestone and requirement IDs. Record evidence before
marking a milestone complete.
The pilot covers Casablanca. Load covered cities from the snapshot so new
cities can be added without hardcoding them in the application.

Keep ETL work in the separate data repository. FastAPI reads a validated
SQLite snapshot read-only. Keep baskets and history in the browser.
Write code and technical documentation in English and the UI in French.

contracts/snapshot.draft.sql is a discussion draft for DATA-01. Both engineers
must agree on the contract before production integration. Test with clearly
labeled synthetic fixtures. Never use consumer price indices as MAD prices.
