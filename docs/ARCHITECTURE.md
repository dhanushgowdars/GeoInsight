# Architecture

GeoInsight has two parts: a FastAPI service that reads files and does all calculations, and a React application that shows the results. They can run at one address, from one Docker image, or apart.

**Contents:** [System](#system) · [What happens to an upload](#what-happens-to-an-upload) · [Modules](#modules) · [Storage](#storage) · [Protection](#protection) · [The interface](#the-interface) · [Technology and reasons](#technology-and-reasons) · [Decisions](#decisions)

## System

```mermaid
flowchart TD
    subgraph Browser
        UI["React pages<br/>five workspaces and guide"]
        MAP["MapLibre GL JS<br/>loaded with the first map"]
        SAVED["Saved examples<br/>part of the website"]
        SAVED --> UI
        UI --- MAP
    end
    subgraph API["FastAPI service, aereo/"]
        GUARD["Request guard<br/>size, origin, rate"]
        ROUTES["Routes<br/>uploads, analyses, exports"]
        GUARD --> ROUTES
    end
    subgraph GEO["Geospatial engine, app/services/geospatial/"]
        READ["Readers<br/>KML, KMZ, Shapefile, GeoJSON"]
        MEASURE["Measuring<br/>Shapely and PROJ"]
        OVERLAY["Overlays<br/>compare, topology, routes"]
        REPORT["Quality and reports"]
        READ --> MEASURE
    end
    DB[("SQLite or PostgreSQL")]
    TILES["Public map services"]
    UI -->|"files and file IDs"| GUARD
    ROUTES --> READ
    ROUTES --> OVERLAY
    ROUTES --> REPORT
    ROUTES --> DB
    MAP -.->|"optional"| TILES
```

The engine knows nothing about HTTP or databases. It takes bytes and returns plain data, so it can be tested without a server.

## What happens to an upload

```mermaid
sequenceDiagram
    participant B as Browser
    participant A as API
    participant E as Engine
    participant D as Database
    B->>A: POST /api/files/ with the file
    A->>A: Check size while it arrives, rate and file type
    A->>A: Wait up to 1 s for a free place
    A->>E: Bytes, in a worker thread
    E->>E: Read features, attributes and coordinate system
    loop every feature
        E->>E: Validate, project, measure twice
        E->>E: Record value, method and warnings, or the reason for failure
    end
    E-->>A: Result
    A->>D: Store result and SHA-256 of the file
    A-->>B: 201 with the file ID
    B->>A: GET measurements and summary
    A-->>B: Values, geometry and evidence
```

1. **The file itself is not kept.** While it arrives it may pass through a temporary file. Only the result is stored, which contains the shapes and attributes.
2. **A broken feature does not stop the others.** The file fails as a whole only if it cannot be read, is unsafe or is too large.
3. **Analyses use stored results.** Compare, Topology and Routes receive file IDs, not coordinates. Their answers are returned once and not stored.
4. **Exports are written from the stored result.** Nothing is measured again, so the PDF, the CSV and the screen always agree.

## Modules

| Path | Responsibility |
|---|---|
| [`aereo/api.py`](../aereo/api.py) | Addresses, database table, limits, settings |
| [`aereo/request_guard.py`](../aereo/request_guard.py) | Refuses a body that is too large before it is complete |
| [`aereo/response_cache.py`](../aereo/response_cache.py) | Small cache in memory with ETags |
| [`aereo/request_telemetry.py`](../aereo/request_telemetry.py) | Request ID, timing and a log line without file IDs, names or addresses of visitors |
| [`aereo/retention.py`](../aereo/retention.py) | Deletes old results by age, number and size, if configured |
| [`aereo/production.py`](../aereo/production.py) | Serves pages and API from one address |
| [`engine.py`](../app/services/geospatial/engine.py) | Reads the four formats, validates, chooses the projection, measures |
| [`geodesic.py`](../app/services/geospatial/geodesic.py) | Areas and lengths on the ellipsoid |
| [`spatial_intelligence.py`](../app/services/geospatial/spatial_intelligence.py) | Compare, Topology, Routes |
| [`quality.py`](../app/services/geospatial/quality.py) | Turns errors and warnings into findings with a code |
| [`reporting.py`](../app/services/geospatial/reporting.py), [`verification_report.py`](../app/services/geospatial/verification_report.py), [`pdf_survey_report.py`](../app/services/geospatial/pdf_survey_report.py) | Summary, CSV, GeoJSON, verification record, PDF |

## Storage

One table, `aereo_geospatial_files`, with one row for each upload: ID, filename, SHA-256, size, state, coordinate system, counts, time, and the full result as JSON.

- SQLite is the default. PostgreSQL works by setting one variable. PostGIS is not used: all geometry work happens in Python, so results do not depend on the database.
- A result is written once and never changed. That makes the cache and ETags simple and correct.
- The ID is a random UUID. No address lists files.

## Protection

An upload is untrusted. These checks run before or during reading:

| Risk | Answer |
|---|---|
| Very large body | Refused at 11 MB while it arrives; the file itself may have 10 MB |
| ZIP bomb | At most 40 entries and 50 MB unzipped; suspicious compression ratios are refused |
| Paths that leave the archive, links, duplicate names | Refused. Archives are read in memory, never extracted. |
| XML attacks | `defusedxml` refuses entities and document types |
| Too much geometry | 5,000 features, 250,000 points |
| Many uploads or analyses at once | A fixed number of places; others get 503 with `Retry-After` |
| Many requests from one caller | 429 with `Retry-After`, 120 uploads a minute by default |
| Formulas in exported CSV | Text that starts like a formula is neutralised |
| Other websites reading results | No cross-origin access unless an address is listed |
| Results in shared caches | `Cache-Control: no-store` or `private` on every API answer |

There are no accounts. A file ID works like a secret link. No security audit was made.

## The interface

- **Pages load on demand.** The guide and the text of each page appear without the map library, which is the largest file.
- **One set of parts.** Map, panels, data table, search and export are shared by the five workspaces, in `frontend/src/relief/`.
- **Every value comes from the API.** The browser formats, sorts and draws. The [functionality map](V4_FUNCTIONALITY_MAP.md) lists the source of each value.
- **It works with less.** Without a map service the shapes stay on a plain grid or on built-in imagery. Without WebGL they are drawn as a picture.
- **A sleeping server is expected.** [`connection.mjs`](../frontend/src/services/connection.mjs) wakes it only when a visitor needs it, waits for a turn when it is busy, and sends the file again if its result was deleted.

## Technology and reasons

| Technology | Why it was chosen |
|---|---|
| **FastAPI, Pydantic** | Checked requests and an OpenAPI page without extra work. Asynchronous uploads, with calculations in worker threads. |
| **Shapely 2 (GEOS)** | Mature validity checks, areas, unions and intersections |
| **pyproj (PROJ)** | The reference library for coordinate systems, and geodesic calculation on the ellipsoid |
| **PyShp, defusedxml** | Read Shapefiles from memory and XML safely, without installing GDAL. The image stays smaller. |
| **SQLAlchemy** | The same code for SQLite and PostgreSQL |
| **ReportLab** | PDF without a browser on the server |
| **React 19, React Router 7, Vite 8** | Separate files for each page and quick builds |
| **MapLibre GL JS 6** | Open source WebGL maps with terrain, without an account or key |
| **Base UI, Phosphor icons** | Accessible menus and dialogs without a ready-made look |
| **Docker** | One image for local use and the server |
| **pytest, `node --test`, Playwright** | Calculations, page logic, and the whole application in real browsers |

## Decisions

| Decision | Alternative | Reason |
|---|---|---|
| Show planar and geodesic values together | One "correct" value | Both are valid for different purposes. The difference shows how much the map grid matters. |
| Fail a feature without a coordinate system | Assume WGS84 | A guess can be wrong by any amount, and nobody would notice |
| Report invalid outlines, do not repair them | Automatic repair | A repair changes the area. The owner of the file has to decide. |
| Measure in Python | PostGIS queries | Works with any database, and tests need no database server |
| Limits in the process | A queue and workers | Enough for one server. More servers would need shared limits. |
| Website and API apart on the public site | One container | Free servers sleep. The website and saved examples are always there. |
| Saved examples made by the real backend | Hand-written example data | CI calculates them again and fails if a number differs |
