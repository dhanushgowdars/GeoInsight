> **Historical document.** GeoInsight has changed since; see the [current README](../../README.md). Links to `geoinsight-aereo.onrender.com` lead to a demo that is not available.

# GeoInsight V3 roadmap

Targeted upgrade of the existing project. No rebuild, no new services, no AI features.

## Baseline (before any V3 change, `main` at `65cb699`)

| Check | Result |
| --- | --- |
| `pytest aereo_tests` | 160 passed |
| `pytest tests` (PostGIS 16-3.4) | 43 passed; **not run by CI** |
| Frontend `node --test` | 44 passed |
| `npm run lint` / `npm run build` | clean / builds (one chunk > 500 kB warning) |
| `alembic upgrade head` on an empty database | **fails** unless PostGIS was created by hand |
| `alembic check` | **fails**: three `assets` columns nullable in migrations, required in models |
| `alembic downgrade base` | **fails**: unnamed foreign key |

## Confirmed issues

1. CI never ran `tests/`.
2. `tests/` took its database URL from `DATABASE_URL` / `.env` and calls `drop_all` on it.
3. The three migration failures above.
4. A polygon crossing the antimeridian was measured as ~90.8 million km² (true size ~2.5 km²).
5. Stray files committed: a shell-redirect diff stat, `structure.txt` (~400 kB), an empty root `Dockerfile`.
6. `.gitignore` pattern `.env.*` also matched `.env.example` files.

## Milestones

| # | Milestone | Acceptance criteria | Status |
| --- | --- | --- | --- |
| 1 | Repository cleanup | Stray files removed; `.env.example` not ignored | Done |
| 2 | Database and CI | Tests cannot target a non-`_test` database; migrations upgrade, check and downgrade cleanly; CI runs both suites | Done |
| 3 | Geodesic measurements | Additive field, planar values unchanged, independent reference tests, antimeridian fixed | Done |
| 4 | Reliability and persistence | Restart persistence tested; storage backend reported without credentials | Done |
| 5 | Product identity and UI | The two applications documented separately; UI shows the geodesic comparison | Done |
| 6-7 | Evidence and documentation | Measured results recorded; README matches behaviour | Done |

Further defects found and fixed during milestone 4: a lone Unicode surrogate led to 500 on every read; filenames over 255 characters returned 503 on PostgreSQL; the browser CSV export lacked formula neutralisation.

Results are in the [README](https://github.com/dhanushgowdars/Spatial-Asset-Management-Platform/blob/v3.0.0/README.md#testing-and-reproducibility); CI status is on the pull request.

## Known limitations and deferred work

- No authentication or per-user isolation in GeoInsight; rate limiting and caching are per process.
- Geodesic values assume geodesic edges between vertices and are not stored for pre-V3 records.
- Spatial analyses (compare, topology, route-zone) are projected only.
- The asset platform's `GET /db-test` returns the database user name without authentication. Recommended follow-up: remove it or require an admin.
- The frontend main chunk exceeds 500 kB.
- CI does not build the Docker image.
- V3 has not been deployed.

## Out of scope

AI/LLM features, new infrastructure, paid hosting, frontend redesign, repository rename, production configuration.
