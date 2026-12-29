# Deploying GeoInsight

GeoInsight is one container. It serves the pages and the API from the same address, so there is one service to run and no cross-origin setup. Nothing in this document has been deployed.

**For the free public site, follow [Zero-cost public deployment](DEPLOYMENT_PLAN.md).** It puts the website on Vercel, only the API on Render, and uses no database. The arrangement with Neon below is the earlier proposal.

## What the host needs

| | |
|---|---|
| Build | `docker build -f aereo/Dockerfile -t geoinsight .` from the repository root |
| Start | Set in the image: `uvicorn aereo.production:create_production_app --factory --host 0.0.0.0 --port 8000 --proxy-headers` |
| Port | 8000. Set `PORT=8000` where the host expects that variable. |
| Health check | `GET /health` returns 200 when the database answers, otherwise 503. `GET /health/storage` names the kind of database. |
| Memory | 99 MB at rest and 260 MB at the highest point, measured with one file of 5,000 features and 9.6 MB. 512 MB is enough when uploads run one at a time. |
| Image size | 534 MB |

| Variable | Needed | Meaning |
|---|---|---|
| `AEREO_DATABASE_URL` | Yes on a host without a disk | `postgresql://USER:PASSWORD@HOST/DB?sslmode=require`. Without it, SQLite in `/data`. |
| `AEREO_MAX_CONCURRENT_UPLOADS`, `AEREO_MAX_CONCURRENT_ANALYSES` | No, default 4 | Set both to 1 on a small server |
| `AEREO_UPLOAD_REQUESTS_PER_WINDOW`, `AEREO_UPLOAD_RATE_WINDOW_SECONDS` | No, default 120 in 60 s | Upload limit for each caller |
| `AEREO_UPLOAD_LIMIT_SHARED` | No, default 0 | 1 counts all callers together. Use it behind a proxy that hides them. |
| `AEREO_RESULT_MAX_AGE_HOURS`, `AEREO_RESULT_MAX_COUNT`, `AEREO_RESULT_MAX_MEGABYTES` | No, default 0 | Delete old results by age, number, or size of an SQLite database. 0 keeps everything. |
| `AEREO_ALLOWED_ORIGINS` | No, default none | Websites on other addresses that may use the API, separated by commas |

The database can be any PostgreSQL. PostGIS is not needed, and there are no migrations: the one table is created at the first start. Keep the database address in the host's secret settings, never in this repository. The names keep the prefix `AEREO_` because existing installations use it.

## Earlier proposal: one container with a database

A free Render web service for the container, and a free Neon database for the results.

- **Why not a free Render database:** it [expires 30 days after creation](https://render.com/articles/from-side-project-to-production-scaling-your-first-app). GeoInsight does not start without its database, so the site then stops working.
- **Render, free web service:** 512 MB of memory. It [sleeps after 15 minutes](https://render.com/docs/your-first-deploy) without visitors, and the next visitor waits about a minute.
- **Neon, free plan:** [1 GB for each project](https://neon.com/faqs/free-plan-limits-and-quotas), no expiry date stated, and it sleeps when idle.
- **Cost:** none. An always-on Render service starts at about 7 US dollars a month. Prices were read in December 2026; check them before you decide.

Stored results are deleted only if you set one of the limits above.

### Steps

1. Create a Neon project and copy its connection address.
2. In Render, choose **New → Web Service** and this repository: Docker, `./aereo/Dockerfile`, health check `/health`, `PORT=8000`, both concurrency limits 1. Do not use `render.yaml`; it is for the public arrangement.
3. Add the connection address as `AEREO_DATABASE_URL`.
4. Deploy, then open `/health`, `/health/storage` and `/geospatial`, and upload `frontend/public/samples/plot-utm43n.zip`. It must show 10,000 m².

### Address

The service name becomes the address, for example `https://geoinsight-app.onrender.com`. Suggested names, in order: `geoinsight-app`, `geoinsight-platform`, `geoinsight-gis`. Whether they are free was not checked; Render tells you when you create the service. An address cannot be reserved without creating a service. For a name that you control, add a domain of your own.

## Before it is public

There are no accounts: anyone with a file ID can read its result. Say so to visitors, and use public or synthetic data only. The OpenStreetMap tile server is for light use. The server compresses its answers.

## Going back

Keep the previous image or commit. V2, V3 and V4 read the same table, so an older version can start on the same database.
