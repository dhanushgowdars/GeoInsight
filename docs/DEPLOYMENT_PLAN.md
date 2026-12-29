# Zero-cost public deployment: plan

Status: **deployed on 29 December 2026** as [geoinsight-app.vercel.app](https://geoinsight-app.vercel.app) and `geoinsight-app.onrender.com`. This is the plan as it was approved, with the state of each step in [section 5](#5-roadmap). A short description of the running site is in [Deployment](DEPLOYMENT.md).

## Decision in short

| Part | Choice | Cost |
|---|---|---|
| Website | Vercel Hobby, built from `frontend/` | ₹0 |
| Calculations | A **new** Render free web service, from the existing Docker image | ₹0 |
| Database | **None.** SQLite inside the container, deleted with it | ₹0 |
| Addresses | `geoinsight-….vercel.app` for visitors, `geoinsight-….onrender.com` for the API | ₹0 |

The website opens at once, whether or not Render is awake. Examples open from saved results. Render is needed only to measure a visitor's own file, to export, or to recalculate an example.

This keeps all of V4: five workspaces, real calculations, Guide and exports. The code changes for it are listed in [section 4](#4-changes-in-the-code).

## 1. Checked before the start

| | Question | Answer |
|---|---|---|
| B1 | Is a payment card saved in the Render workspace? | **No**, checked by the owner. Keep it so: with a card, Render bills traffic above the allowance. Without one, it stops the services until next month. |
| B2 | Do the free hours suffice beside the other services? | **Yes**, checked by the owner. Less than a tenth of the hours and traffic was used. |
| B3 | Code changes | Done, section 4 |
| B4 | Are the two names free? | Yes. Both are in use now. |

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

| Question | Before | On the public server |
|---|---|---|
| Can visitors see each other's files? | No list exists. A result opens only with its random ID (122 random bits). | Same, with tests. The server log no longer contains IDs, shared caches may not store results, and other websites cannot read them. |
| Is the original file kept? | No, only the result, which contains its shapes and attributes | Same. A note on the start page says when results are deleted. |
| When is a result deleted? | **Never** | At sleep or restart. Also after 6 hours, when 40 newer ones exist, or when all together pass 300 MB. |
| Size limit | 10 MB, but **the whole upload is received first**: a 60 MB test was written to disk before it was refused | Refuse as soon as 11 MB have arrived |
| Work at one time | Settable | 1 upload and 1 analysis. Others wait for a turn, for up to a minute. |
| Uploads a minute | 120 for each caller. Behind Render's proxy, visitors can look like one caller. | 30 for all together. It cannot be avoided with a false address. |
| Features and corners | 5,000 and 250,000 | Same |

Someone could still keep the server busy. The website and saved examples would go on working, and the cost would stay ₹0.

### Saved examples

The results of all examples are about 150 KB compressed, in `frontend/public/saved/`.

- [`make_saved_results.py`](../frontend/tools/make_saved_results.py) makes them with the real backend. A test calculates them again in CI and fails if a number differs by more than rounding. Geodesic values may differ by 0.001 m² there, because their last digits depend on the processor.
- The page says **"Saved result, calculated earlier with GeoInsight 4.0.0"** and offers **Calculate live**. Afterwards it says **"Calculated live on the server"**. While a saved result is open, the header shows **"Saved result"**.
- Exports of a saved example start a live calculation first, except the CSV of measurements, which the browser writes itself.
- The samples with known answers always run live. Their message says "the server returned the same values just now", so it must stay true.

### When Render is asleep

When a visitor opens an example or chooses a file, the page asks `/health` and repeats until it answers. It does not ask when the page is only opened, and it never keeps the server awake.

| State | What the visitor sees |
|---|---|
| Asleep | "The free server is starting. This takes about a minute." The chosen file is sent when it is ready. |
| Another visitor's file is measured | "The server is busy with another file. Waiting for a turn." |
| Working for more than 10 s | "Large files can take two minutes." |
| No answer after 2½ minutes | "The server did not start. The examples still work." with **Try again** |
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
| Docker command | `uvicorn aereo.api:app --host 0.0.0.0 --port 8000 --no-access-log` |
| Health check path | `/health` |
| Auto-Deploy | Off |

| Variable | Value |
|---|---|
| `PORT` | `8000` |
| `AEREO_MAX_CONCURRENT_UPLOADS` | `1` |
| `AEREO_MAX_CONCURRENT_ANALYSES` | `1` |
| `AEREO_UPLOAD_REQUESTS_PER_WINDOW` | `30` |
| `AEREO_UPLOAD_LIMIT_SHARED` | `1` |
| `AEREO_ALLOWED_ORIGINS` | `https://geoinsight-app.vercel.app` |
| `AEREO_RESULT_MAX_AGE_HOURS` | `6` |
| `AEREO_RESULT_MAX_COUNT` | `40` |
| `AEREO_RESULT_MAX_MEGABYTES` | `300` |

Do **not** set `AEREO_DATABASE_URL`. There are no secrets. [`render.yaml`](../render.yaml) holds the same settings for **New → Blueprint**, if you prefer that.

If you change the 6 hours, change the note in `SavedNote.jsx` too.

### Vercel

**Add New → Project**, the same repository. Give the Vercel app access to this repository only.

| Setting | Value |
|---|---|
| Project name | `geoinsight-app` |
| Framework | Vite |
| Root directory | `frontend` |
| Install, build, output | `npm ci`, `npm run build`, `dist` |
| Node.js | 22.x |
| Variable `VITE_API_BASE_URL`, all environments | `https://geoinsight-app.onrender.com`, or the address Render really gave |
| Analytics, Speed Insights, integrations, trials | Leave off |

A changed variable works only after a new build. Without the variable, the build on Vercel stops and says so.

[`frontend/vercel.json`](../frontend/vercel.json) keeps the seven page addresses, answers 404 for unknown ones, and lets browsers keep the built files for a year. A test compares its addresses with those of `aereo/production.py`. Vercel [compresses](https://vercel.com/docs/compression) scripts, JSON and GeoJSON itself.

Vercel also builds previews of other branches. Their addresses are not allowed by the API, so there the examples open and calculations do not work. That is intended.

### Neon

Nothing to create. If results must survive one day, make a free project, set its address as `AEREO_DATABASE_URL` in Render, and first change `/health` so that it does not ask the database.

## 4. Changes in the code

No change to calculations, tables, reports or design. Without the new settings, Docker and local use work as before, with one exception: a request that is too large is refused earlier.

| | Change | Where |
|---|---|---|
| C1 | Only the listed website may read the API from a browser (CORS) | `aereo/api.py` |
| C2 | A body above 11 MB is refused at once, or as soon as that much has arrived | `aereo/request_guard.py` |
| C3 | Old results are deleted by age, number and size | `aereo/retention.py` |
| C4 | Answers are compressed; one upload limit for all visitors together | `aereo/api.py` |
| C5 | One address for the API and its documentation | `frontend/src/services/server.js` |
| C6 | Waking, waiting, time limits, one repeat after a lost connection; a file is sent again if its result was deleted | `connection.mjs`, `useMeasure.js`, `useAnalysis.js` |
| C7 | Saved examples with their labels and **Calculate live** | `saved.js`, `SavedNote.jsx`, `frontend/public/saved/` |
| C8 | Settings of both hosts | `frontend/vercel.json`, `render.yaml` |
| C9 | Tests | below |

**Checked on 29 December 2026, on one machine:**

- 209 backend tests and 68 frontend unit tests pass. 27 and 10 of them are new.
- [`verify-public.cjs`](../frontend/tools/verify-public.cjs): 65 checks in Chromium with pages and API on separate addresses. The server is asleep, wakes, is busy, forgets results and stops. All examples, exports and a phone size are included.
- The existing browser checks of Measure and the four analysis workspaces pass on the single-address build.
- The Docker image with the settings above, 512 MB and 0.1 processor: healthy after 13 s; the village survey takes 11 s; its list of measurements is sent as 72 KB instead of 891 KB; a 60 MB upload is refused before it is sent.

Not checked: the real Vercel and Render, their proxies, and Firefox and Safari with this arrangement.

## 5. Roadmap

| Step | Who | Done when |
|---|---|---|
| 1. Approve this plan, answer B1 and B2 | Owner | Done |
| 2. Make C1 to C9 and test them | Claude | Done |
| 3. Review and merge the pull request | Owner | Done |
| 4. Create the Render service, [settings](#render) | Owner | Done |
| 5. Create the Vercel project with Render's real address, [settings](#vercel) | Owner | Done |
| 6. If Vercel gave another name: correct `AEREO_ALLOWED_ORIGINS` in Render and save | Owner | Not needed, the name was free |
| 7. Check the public site | Claude and owner | Done on 29 December 2026, [results](TESTING.md#live-site). Open: a visit after 20 quiet minutes. |
| 8. Put the address in the README and the GitHub page; suspend the old service | Owner decides | Address: done. Old service: the owner decides. |

**Check in step 7:** all seven addresses, and a reload of each; every saved example with Render asleep; `plot-utm43n.zip` gives 10,000 m²; one live calculation in each workspace; all exports; an 11 MB file is refused; a phone; the first visit after 20 quiet minutes.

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
