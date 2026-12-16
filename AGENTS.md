# Gofti App

Read SPECIFICATION.md before implementation. It is the proposed MVP baseline.
Use PROJECT_PLAN.md for work order, open decisions, tests and acceptance checks.
Tie each task to its milestone and requirement IDs. Record evidence before
marking a milestone complete.
The pilot covers Casablanca. Load covered cities from the snapshot so new
cities can be added without hardcoding them in the application.

Keep ETL work in the separate data repository. FastAPI reads a validated
SQLite snapshot read-only. Keep the V1 basket in memory in the running app.
History is a preview until accounts and server-side saving arrive in V2.
Write code and technical documentation in English. Maintain French and Moroccan
Arabic UI copy. Use ArabicSkill for Arabic copy and the RTL skill for layout.

Gofti is also a teaching project. Add a short, friendly comment or docstring
to each named function. Explain why it exists, what assumptions or tradeoffs
matter, and where to follow the call when that helps a beginner. Explain
important decisions near the code that makes them. Remove unused code unless
it supports a specific planned feature, then explain that link in a comment.

contracts/snapshot.draft.sql is a discussion draft for DATA-01. Both engineers
must agree on the contract before production integration. Test with clearly
labeled synthetic fixtures. Never use consumer price indices as MAD prices.

## Agent skills

Apply skills when their work is relevant. Follow the accepted product decisions,
project conventions and teaching requirements when guidance overlaps. Keep the
existing design and stack. See the [online-only V1 plan](PROJECT_PLAN.md#online-only-v1)
for when to use each skill and what evidence to record.

### Issue tracker

Track issues and feature specifications in GitHub Issues.
See `docs/agents/issue-tracker.md`.

### Domain docs

Gofti uses a single-context domain documentation layout.
See `docs/agents/domain.md`.

### Graphify

Use the local Graphify skill for cross-file questions and impact analysis
when available. From the repo root, start with a focused lookup such as
`rtk proxy /home/jao/.local/bin/graphify callers addProduct`.
Queries refresh the private index outside the repo. Read just the relevant
source lines to verify results. Use direct search for a single definition,
SQL, missing references or when the isolated launcher is unavailable.
