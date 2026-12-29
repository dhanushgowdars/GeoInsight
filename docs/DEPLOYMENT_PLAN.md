# Zero-cost public deployment: plan

Status: **waiting for the owner's approval. Nothing here is deployed or built yet.** Prepared in December 2026 for `main` at `1a47909`.

## Decision in short

| Part | Choice | Cost |
|---|---|---|
| Website | Vercel Hobby, built from `frontend/` | ₹0 |
| Calculations | A **new** Render free web service, from the existing Docker image | ₹0 |
| Database | **None.** SQLite inside the container, deleted with it | ₹0 |
| Addresses | `geoinsight-….vercel.app` for visitors, `geoinsight-….onrender.com` for the API | ₹0 |

The website opens at once, whether or not Render is awake. Examples open from saved results. Render is needed only to measure a visitor's own file, to export, or to recalculate an example.

This keeps all of V4: five workspaces, real calculations, Guide and exports. It needs a small, bounded code change first ([section 4](#4-changes-needed-in-the-code)).

## 1. What blocks the start

| | Blocker | Who |
|---|---|---|
| B1 | **Is a payment card saved in the Render workspace?** With a card, Render bills traffic above the allowance. Without one, it stops the services until next month. ₹0 is only certain without a card. | Owner checks Render → Billing |
| B2 | **How many free hours does Nivaala use?** All free services in one workspace share 750 hours a month and 5 GB of traffic. See [section 6](#6-free-limits). | Owner checks Render → Billing → usage |
| B3 | The code changes in section 4. Without them the website cannot reach a separate API, and one visitor could fill the server's disk. | Claude, after approval |
| B4 | The two names may be taken. Each host tells you when you create the project. | Owner, while creating |

If B1 or B2 has a bad answer, stop before step 3 of the [roadmap](#5-roadmap). Do not change Nivaala to make room.

## 2. Findings

### Frontend and backend apart

The browser calls Render directly, and the API allows only the website's address (CORS). The alternative was to let Vercel forward `/api` to Render. It needs less code, but Vercel [gives up after 120 seconds](https://vercel.com/docs/limits). The largest allowed file took 100 seconds in the test below, before any waking time.

Render runs the same image with another start command, `aereo.api:app`. That application exists already and serves the API without the pages. Docker and local use stay as they are.

### Neon is not needed

- Visitors look at a result and leave. There are no accounts and no list of old work on the server.
- Neon would run short. Render's health check asks the database continually while the service is awake, so Neon could not sleep. At Neon's smallest size (0.25 CU), 100 free CU-hours last 400 hours. A month has up to 744.
- Temporary storage cleans itself: Render [deletes local files](https://render.com/docs/faq) when the service sleeps or restarts.

The cost: a result can disappear while its page is open. The browser still has the file, so the page sends it again when an export or analysis needs it. After a reload the visitor has to choose the file again.

### Speed of a free Render service

Measured with the present image, limited to 512 MB and 0.1 processor. This imitates Render, it is not Render.

| Action | Time |
|---|---|
| Start until healthy | 14 s. Render adds its own time and speaks of [about a minute](https://render.com/docs/faq). |
| 100 m square, zipped Shapefile | 0.2 s |
| Nugu command area, 56 features | 1 s |
| Example village survey, 248 KB | 12 s |
| 2,000 areas, 2.9 MB | 41 s, and 33 s more for the PDF |
| 5,000 areas, 7.2 MB | 100 s |
| Compare, Topology and Routes examples | 0.3 s or less each |
| Memory after the largest file | 193 MB. An earlier test of 9.6 MB peaked at 260 MB. |

In the 100-second case the slowest health check took 6.8 s. Render [allows 5 s](https://render.com/docs/health-checks) and restarts after 60 s of failures. One slow answer is harmless.

### Public uploads

| Question | Today | Plan |
|---|---|---|
| Can visitors see each other's files? | No list exists. A result opens only with its random 128-bit ID. | Keep |
| Is the original file kept? | No, only the result, which contains its shapes and attributes | Keep, and say so beside the upload button |
| When is a result deleted? | **Never** | At sleep or restart. Also after 6 hours, or when 40 newer ones exist. |
| Size limit | 10 MB, but **the whole upload is received first**: a 60 MB test was written to disk before it was refused | Refuse as soon as 11 MB have arrived |
| Work at one time | Settable | 1 upload and 1 analysis |
| Uploads a minute | 120 for each caller. Behind Render's proxy, visitors can look like one caller. | 30 for all together. It cannot be avoided with a false address. |
| Features and corners | 5,000 and 250,000 | Keep |

Someone could still keep the server busy. The website and saved examples would go on working, and the cost would stay ₹0.

### Saved examples

Possible, and small: the results of all prepared examples are about 143 KB compressed, plus four analysis results.

- A script makes them with the real backend. A test calculates them again in CI and fails if any number differs.
- The page says **"Saved result, calculated with GeoInsight 4.0"** and offers **Calculate live**. Afterwards it says **"Calculated just now"**.
- Exports of a saved example start a live calculation first, except the CSV of measurements, which the browser writes itself.
- The samples with known answers always run live. Their message says "the server returned the same values just now", so it must stay true.

### When Render is asleep

The first time a visitor opens an example or chooses a file, the page asks `/health` and repeats until it answers. It does not ask when the page is only opened, and it never keeps the server awake.

| State | What the visitor sees |
|---|---|
| Asleep | "The free server is starting. This takes about a minute." The chosen file is sent when it is ready. |
| Working for more than 10 s | "Still measuring. Large files can take two minutes." |
| No answer after 2 minutes | "The server did not start. The examples still work." with **Try again** |
| Result deleted | Sent again if the browser has the file. If not: "This result is no longer on the server. Open the file again." and it leaves the recent list. |

### Maps

| Source | Allowed for this use? | Needed action |
|---|---|---|
| [OpenStreetMap tiles](https://operations.osmfoundation.org/policies/tiles/) | Yes, for light use with visible credit, a true `Referer` and normal caching. No promise of service, and it can be blocked without notice. | None. Never set a `no-referrer` policy. |
| [AWS Terrain Tiles](https://registry.opendata.aws/terrain-tiles/) | Yes, public without an account; credit needed | None |
| Satellite pictures, streets and heights of the example areas | Yes, part of the build | None |

The examples do not use the OpenStreetMap server near their own area. If a map service stops, the page already shows shapes without it.

[Vercel Hobby](https://vercel.com/legal/terms) is for personal, non-commercial use. A personal portfolio fits, in my reading. Advertising, payments or work for a client would not.

### The old Render service

**Do not reuse it.** Renaming a service [does not change its address](https://community.render.com/t/can-i-change-my-existing-subdomain-onrender-com-to-a-new-one/9999), so `geoinsight-aereo` would stay visible. It may also still point to its old database. Create a new service. When that works, the owner can suspend the old one and later delete it. Both need the owner's decision. In a check on 29 December 2026, it did not answer within 40 seconds.

## 3. Exact settings

Replace the two names if they are taken.

### Render

**New → Web Service**, repository `dhanushgowdars/GeoInsight`. Do not choose a database or a disk.

| Setting | Value |
|---|---|
| Name | `geoinsight-app` |
| Language | Docker |
| Branch | `main` |
| Region | Singapore. It cannot be changed later. |
| Instance type | **Free** |
| Dockerfile path | `./aereo/Dockerfile` |
| Docker build context | `.` |
| Docker command | `uvicorn aereo.api:app --host 0.0.0.0 --port 8000` |
| Health check path | `/health` |
| Auto-Deploy | Off |

| Variable | Value |
|---|---|
| `PORT` | `8000` |
| `AEREO_MAX_CONCURRENT_UPLOADS` | `1` |
| `AEREO_MAX_CONCURRENT_ANALYSES` | `1` |
| `AEREO_UPLOAD_REQUESTS_PER_WINDOW` | `30` |
| `AEREO_ALLOWED_ORIGINS` (new) | `https://geoinsight-app.vercel.app` |
| `AEREO_RESULT_MAX_AGE_HOURS` (new) | `6` |
| `AEREO_RESULT_MAX_COUNT` (new) | `40` |

Do **not** set `AEREO_DATABASE_URL`. There are no secrets.

### Vercel

**Add New → Project**, the same repository. Give the Vercel app access to this repository only.

| Setting | Value |
|---|---|
| Project name | `geoinsight-app` |
| Framework | Vite |
| Root directory | `frontend` |
| Install, build, output | `npm ci`, `npm run build`, `dist` |
| Node.js | 22.x |
| Variable `VITE_API_BASE_URL`, Production | `https://geoinsight-app.onrender.com`, without a final slash |
| Analytics, Speed Insights, integrations, trials | Leave off |

A changed variable works only after a new build. New file `frontend/vercel.json`:

```json
{
  "$schema": "https://openapi.vercel.sh/vercel.json",
  "redirects": [{ "source": "/", "destination": "/geospatial", "permanent": false }],
  "rewrites": [
    { "source": "/geospatial", "destination": "/index.html" },
    { "source": "/geospatial/:page(intelligence|quality|compare|topology|routes|guide)", "destination": "/index.html" }
  ],
  "headers": [
    { "source": "/assets/(.*)", "headers": [{ "key": "Cache-Control", "value": "public, max-age=31536000, immutable" }] },
    { "source": "/(.*)", "headers": [{ "key": "X-Content-Type-Options", "value": "nosniff" }] }
  ]
}
```

It keeps the seven page addresses and still answers 404 for unknown ones. Vercel [compresses](https://vercel.com/docs/compression) scripts, JSON and GeoJSON itself.

### Neon

Nothing to create. If results must survive one day, make a free project, set its address as `AEREO_DATABASE_URL` in Render, and first change `/health` so that it does not ask the database.

## 4. Changes needed in the code

No change to calculations, tables, existing API answers, reports or design. Without the new variables, Docker and local use behave as now.

| | Change | Files |
|---|---|---|
| C1 | Allow the website's address (CORS) and let it read `Retry-After` | `aereo/api.py` |
| C2 | Stop reading a request at 11 MB | `aereo/`, small new middleware |
| C3 | Delete old results after each upload | `aereo/api.py` |
| C4 | Compress answers. The largest measurement list falls from 10.8 MB to 1 MB. | `aereo/api.py`, one line |
| C5 | One API address for all calls and for the three links to the API documentation | `geospatialService.js`, `surveyEvidence.mjs`, `tools.js`, `GeoGuide.jsx`, `Details.jsx` |
| C6 | Waking, slow and expired states; send the file again when its result is gone | `useMeasure.js`, `useAnalysis.js`, `feedback.jsx`, `recent.js` |
| C7 | Saved examples, their label and **Calculate live** | New script in `frontend/tools/`, `frontend/public/saved/`, the two hooks |
| C8 | `vercel.json`, new values in `render.yaml`, `DEPLOYMENT.md` | Configuration |
| C9 | Tests for C1 to C7, in the present CI | Tests |

No new dependency is needed.

## 5. Roadmap

| Step | Who | Done when |
|---|---|---|
| 1. Approve this plan; answer B1 and B2 | Owner | No card, or none needed; enough hours |
| 2. Make C1 to C9 on a branch. Test website and API apart on this machine, with the server stopped, slow and restarted. | Claude | CI passes and the owner merges |
| 3. Create the Render service | Owner | `/health` says healthy; `/health/storage` says `sqlite` |
| 4. Create the Vercel project with Render's real address | Owner | `/geospatial` opens |
| 5. Correct `AEREO_ALLOWED_ORIGINS` if Vercel gave another name | Owner | An upload works in the browser |
| 6. Check the public site | Claude and owner | List below |
| 7. Put the address in the README and the GitHub page; suspend the old service | Owner decides | |

**Check in step 6:** all seven addresses, and a reload of each; every saved example with Render asleep; `plot-utm43n.zip` gives 10,000 m²; one live calculation in each workspace; all exports; an 11 MB file is refused; a phone; the first visit after 20 quiet minutes.

**Going back:** Vercel and Render can both return to an earlier deployment. To stop everything, suspend the Render service and delete the Vercel project. No data is lost, because none is kept.

**Each month:** look at the usage pages of Render and Vercel. Deploy Render by hand, only when the backend changes.

## 6. Free limits

Read in December 2026 through search results of the providers' own pages. The pages themselves could not be opened from the working environment, so confirm the numbers in the dashboards.

| Host | Free allowance | When it is used up |
|---|---|---|
| Render | [750 hours a month for the whole workspace](https://render.com/docs/faq). A sleeping service uses none. | Free services stop until next month |
| Render | [5 GB outgoing traffic a month](https://render.com/docs/outbound-bandwidth) | Without a card: stopped. **With a card: billed at $0.15 per GB.** |
| Render | [500 build minutes a month](https://render.com/docs/build-pipeline) | Without a card, or at the spend limit: no more builds. Running services continue. |
| Render | [Sleeps after 15 minutes](https://render.com/articles/do-render-apps-sleep-or-have-cold-starts), wakes in about one | |
| Vercel | [100 GB of traffic, 1 million requests, 200 projects, 100 deployments a day](https://vercel.com/docs/plans/hobby) | [Paused](https://vercel.com/docs/limits/fair-use-guidelines), not billed. The pause covers **every** project in the account and may need a request to end. |
| Neon, not used | [100 CU-hours, 1 GB, 5 GB of traffic per project](https://neon.com/docs/introduction/plans) | Stopped until next month |

**Hours.** A month has at most 744 hours, so one service fits even if it never sleeps. Two always-awake services need 1,488.

| Nivaala is awake | Left for GeoInsight |
|---|---|
| 4 hours a day | about 625 h, plenty |
| 12 hours a day | about 378 h, enough |
| All day | **about 6 h: both services would stop** |

Every visit that wakes GeoInsight uses at least a quarter of an hour. Ten separate visits a day use about 80 hours a month.

**Traffic.** All files of the website together are about 10 MB, so 100 GB is at least 10,000 first visits. Pages, samples and saved examples never touch Render's 5 GB. With C4, even the largest measurement list can be sent about 5,000 times.

## 7. Risks that remain

- **Providers change their free plans.** Both parts are ordinary (static files, one container), so they can move to another host.
- **The first live calculation is slow.** This is the price of ₹0. The saved examples cover the first impression.
- **Much misuse could stop Render for the rest of a month,** and Nivaala with it if they share a workspace. The limits above make this unlikely, not impossible.
