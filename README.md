# GeoInsight

[![CI](https://github.com/dhanushgowdars/Spatial-Asset-Management-Platform/actions/workflows/aereo-ci.yml/badge.svg?branch=main)](https://github.com/dhanushgowdars/Spatial-Asset-Management-Platform/actions/workflows/aereo-ci.yml)

**A geospatial analysis and survey intelligence platform for spatial measurements, geographic comparisons, route analysis, survey validation and topology analysis.**

GeoInsight measures the shapes in a survey file and shows how each number was calculated. Upload a KML, KMZ, zipped Shapefile or GeoJSON file. The server checks every feature, chooses a suitable coordinate system, and returns each area and length twice: on a flat map grid and on the curved earth. Four more workspaces compare surveys, check quality, find overlapping parcels, and measure routes through zones.

It is a FastAPI service with a REST API, and a React map application on top of it.

![Measure: Nugu Reservoir selected on a satellite map, 9.828 km² planar, with the difference from the geodesic value](docs/images/v4-final/app-planar-desktop.webp)

> [!NOTE]
> **There is no public demo at the moment.** You can [run GeoInsight on your computer](#run-it) in a few minutes; the examples are included. The earlier demo of V2 is no longer available.

**Contents:** [Five workspaces](#five-workspaces) · [What is behind it](#what-is-behind-it) · [Architecture](#architecture) · [How it measures](#how-it-measures) · [Test results](#test-results) · [Run it](#run-it) · [Demonstration](#demonstration) · [REST API](#rest-api) · [Limits](#limits) · [This repository](#this-repository)

## Five workspaces

| Workspace | The question it answers | What you give it | What you get |
|---|---|---|---|
| **Measure** | How large is each shape, and how long is each line? | One file | Area and perimeter or length, planar and geodesic, with the coordinate systems and method. CSV, GeoJSON, PDF report and verification record. |
| **Compare** | What changed between two surveys? | An earlier and a later file with areas | Added, removed and unchanged area, on a map with a divider or two linked maps |
| **Routes** | How much of a route lies in each zone? | Lines and zones | Length inside and outside, drawn to scale. Overlapping zones are not counted twice. |
| **Survey quality** | Which features need attention before you use the file? | One file | Findings grouped by cause, the server's own message for each, and their place in the file |
| **Topology** | Where do parcels overlap? | Parcels and, if you have one, a boundary | Every overlap with its exact area and a small plan. With a boundary, also what is not covered. |

A [guide](docs/images/v4-final/app-guideworkspaces-desktop.webp) inside the application explains all of them, with five checks whose answers are known.

| Compare: before and after | Routes: length inside zones |
|---|---|
| [![Compare with a divider between the earlier and later outline of a reservoir](docs/images/v4-final/compare-exswipe-desktop.webp)](docs/images/v4-final/compare-exswipe-desktop.webp) | [![Routes drawn to scale with their zone crossings below the map](docs/images/v4-final/routes-ex-desktop.webp)](docs/images/v4-final/routes-ex-desktop.webp) |
| **Survey quality: findings by cause** | **Topology: overlapping parcels** |
| [![Findings grouped by cause beside a map of 834 buildings and roads](docs/images/v4-final/quality-ex-desktop.webp)](docs/images/v4-final/quality-ex-desktop.webp) | [![Parcels with twelve overlaps and small plans of each](docs/images/v4-final/topology-ex-desktop.webp)](docs/images/v4-final/topology-ex-desktop.webp) |

It also works on a phone. All screens, including errors and loading, are in [docs/images/v4-final](docs/images/v4-final/README.md).

**About the example data.** Buildings, roads, the reservoir and the national park are mapped data from OpenStreetMap. The later reservoir outline, the field parcels, the reservoir buffer and the damaged outlines are **invented** for demonstration, and the application says so beside each result. They are not land records, and the change shown in Compare did not happen. [`make-examples.py`](frontend/tools/make-examples.py) records what was changed.

## What is behind it

- **A coordinate system for every feature.** Longitude and latitude are angles, so an area in square degrees means nothing. The server picks the UTM zone at the feature, or an equal-area or equidistant projection centred on it when the shape is too large or too near a pole. It never guesses a missing coordinate system.
- **Two methods, side by side.** Planar values come from Shapely on the projected grid. Geodesic values come from PROJ on the WGS84 ellipsoid. The difference is reported for each feature.
- **Failures stay visible.** A crossing outline or an unknown coordinate system fails that feature alone, with the reason. The others are still measured. Points are kept and marked as not measurable.
- **Difficult geometry is handled.** Shapes across the 180° meridian, parts and holes, files with mixed geometry types, and damaged archives have tests.
- **Results can be checked later.** The SHA-256 fingerprint of the file, the coordinate systems, the method and all warnings are stored with the values. The verification record and the PDF are written from that stored result.
- **Protected against overload and hostile files.** Limits for size, unzipped size, points and features; safe ZIP and XML reading; a rate limit; a fixed number of simultaneous uploads and analyses; ETags and a small cache for repeated reads.
- **An interface that never invents a number.** All measurements come from the API. The browser formats, sorts and draws them. Where it works something out only for a drawing, such as the place of a crossing along a route, it does not show it as a value.
- **It keeps working when map services do not.** Two areas have their imagery and terrain in the application. Elsewhere, if a map service cannot be reached, the shapes stay on a plain grid. Without WebGL they are drawn as a picture. Measuring needs none of these.

## Architecture

```mermaid
flowchart LR
    subgraph Browser
        UI["React 19, React Router<br/>five workspaces and guide"]
        MAP["MapLibre GL JS<br/>loaded only with a map"]
        UI --- MAP
    end
    subgraph Server["One container, one address"]
        HOST["aereo/production.py<br/>serves pages and API"]
        API["aereo/api.py · FastAPI<br/>uploads, limits, cache, reports"]
        GEO["app/services/geospatial<br/>Shapely, pyproj, PyShp"]
        HOST --> API --> GEO
    end
    DB[("SQLite or PostgreSQL<br/>through SQLAlchemy")]
    TILES["Map services<br/>satellite, terrain, streets"]
    UI -->|"file, file IDs"| HOST
    API --> DB
    MAP -.->|optional| TILES
```

| Layer | Used here |
|---|---|
| API | Python 3.11, FastAPI, Pydantic, SQLAlchemy, Uvicorn |
| Geometry | Shapely 2, pyproj (PROJ), PyShp |
| Storage | SQLite by default, PostgreSQL by setting `AEREO_DATABASE_URL` |
| Interface | React 19, Vite 8, React Router 7, MapLibre GL JS 6, Base UI, Phosphor icons |
| Delivery | One Docker image with the built interface and the API |
| Checks | pytest, `node --test`, Playwright, ESLint, GitHub Actions |

```text
aereo/                       API, single-address host, Dockerfile
app/services/geospatial/     reading files, coordinate systems, measuring, quality, overlays, reports
aereo_tests/                 tests of the API and geometry
benchmarks/                  accuracy and speed measurements
frontend/src/pages/          Measure, Compare, Routes, Quality, Topology, GeoGuide
frontend/src/relief/         shared map, panels, menus, styles
frontend/public/samples/     example files
frontend/tools/              browser checks and bundle sizes
docs/                        design record, functionality map, deployment, earlier documents
```

What each part of the interface reads from the API is listed in the [functionality map](docs/V4_FUNCTIONALITY_MAP.md).

## How it measures

1. **Read.** Every feature keeps its ID, attributes, place in the file and stated coordinate system.
2. **Check.** An invalid outline, an empty shape or an unknown system fails that feature with a reason.
3. **Choose a grid.**

   | The feature | Measured on |
   |---|---|
   | Up to 5° of longitude wide, from 79° south to 83° north | The UTM zone at the feature, for example EPSG:32643 |
   | A larger or polar area | An equal-area projection (LAEA) centred on it, with a warning |
   | A larger or polar line | An equidistant projection (AEQD) centred on it, with a warning |
   | No coordinate system in the file | Not measured |

4. **Measure.** Shapely gives the planar value on that grid, PROJ the geodesic value on the ellipsoid.
5. **Store the evidence** with the result.

**Why the two values differ.** A flat grid cannot follow the curved earth. A UTM grid is a little too small in the middle of its zone and too large at its edges. A 100 m square in the middle of UTM zone 43N measures exactly 10,000 m² planar and 10,008.005 m² geodesic, a difference of −0.08%. Neither is wrong: use planar for work on that grid, and geodesic for the surface itself or to compare land in different zones.

**Checked against closed formulas.** The area of a latitude and longitude quadrangle on the ellipsoid has an exact formula. `python -m benchmarks.v3.spatial_accuracy` compares both methods with it:

| Quadrangle | Planar error | Geodesic error |
|---|---:|---:|
| Southern India, 0.01° | −0.0046% | below 0.000001% |
| Across the equator, 0.01° | +0.1954% | below 0.000001% |
| Across the 180° meridian, 0.01° | +0.1725% | below 0.000001% |
| Central India, 4° | +0.1593% | below 0.000001% |
| Central India, 10°, equal-area projection | −0.1895% | below 0.000001% |

This is the error of the calculation. The accuracy of the survey itself is not known to GeoInsight. Compare, Topology and Routes use the planar method on one grid for all their files.

## Test results

Run on 29 December 2026 on this version, with the production build:

| Suite | Result |
|---|---|
| GeoInsight API and geometry, `aereo_tests` | 182 passed |
| Platform API on PostgreSQL 16 with PostGIS, `tests` | 46 passed |
| Frontend unit tests | 63 passed |
| Browser: Measure, all file formats and exports, errors, offline map, phone | 163 passed in each engine |
| Browser: Compare, Routes, Quality, Topology | 382 passed in each engine |
| Browser: guide, including every number it states | 74 passed in each engine |
| ESLint, production build, size limit of each JavaScript file | passed |
| Docker image: built, every page opened and refreshed, results kept in a new container | passed |

The browser checks ran in Chromium, Firefox 155 and WebKit 26.6, at widths from 320 to 1920 pixels, with emulated phones. WebKit is the engine of Safari, but **Safari itself and real phones have not been tested.** The maps were drawn without a graphics card, which is slow in WebKit: a few of its checks passed only when repeated. There was no load test or security audit of V4.

```bash
python -m pytest aereo_tests -q
```

```bash
cd frontend && npm ci && node --test src/pages/*/*.test.mjs src/services/*.test.mjs && npm run lint && npm run build && npm run size
```

The browser checks need [Playwright](https://playwright.dev) and a running application, for example `node tools/verify-analysis.cjs http://localhost:18140` from `frontend/`. The tests in `tests/` need PostGIS; see the [platform's document](docs/SPATIAL_ASSET_MANAGEMENT_PLATFORM.md).

## Run it

### With Docker

You need [Docker Desktop](https://www.docker.com/products/docker-desktop/). These commands work in PowerShell, macOS and Linux.

```bash
git clone https://github.com/dhanushgowdars/Spatial-Asset-Management-Platform.git
```

```bash
cd Spatial-Asset-Management-Platform
```

```bash
docker build -f aereo/Dockerfile -t geoinsight:release .
```

```bash
docker run --rm --name geoinsight-preview -p 18140:8000 -v geoinsight-results:/data geoinsight:release
```

Open **http://localhost:18140/geospatial**. The API documentation is at `/docs`. Results are kept in the volume `geoinsight-results`. Stop with Ctrl+C.

### Without Docker

You need Python 3.11 and Node.js 22. Windows PowerShell, in the repository folder:

```powershell
python -m venv .venv
.\.venv\Scripts\Activate.ps1
python -m pip install -r requirements.txt -r aereo-requirements.txt
python -m uvicorn aereo.api:app --host 127.0.0.1 --port 18130
```

In a second window:

```powershell
cd frontend
npm ci
npm run dev
```

Open **http://localhost:5173/geospatial**. On macOS and Linux, use `source .venv/bin/activate` in place of the second line.

| Setting | Meaning |
|---|---|
| none | SQLite in `.aereo/`, or in `/data` in Docker |
| `AEREO_DATABASE_URL=postgresql://USER:PASSWORD@HOST:PORT/DB` | Results in PostgreSQL |

To put it on a server, see [Deploying GeoInsight](docs/DEPLOYMENT.md).

## Demonstration

Five minutes, with files that are already in the application:

1. **Measure.** Open the Nugu example. Select the reservoir: 9.828 km². Switch between Planar and Geodesic, then open Measurement details for the exact values, grid and method. Press Ctrl+K to search.
2. **Survey quality.** Open the example. 49 of 834 features need attention. Open one to see the reason and its position.
3. **Compare.** Open the example and choose Before and after. Drag the divider.
4. **Topology.** Open the example, then step through the 12 overlaps.
5. **Routes.** Open the example. Select a route to see each crossing on the map.
6. **Check the arithmetic.** In any of the four analyses, choose "Check with known values". The page compares the server's result with answers that are known in advance.
7. **Take the evidence away.** In Measure, export the survey report as PDF.

The guide has the same checks with their expected values.

## REST API

| Method and address | Purpose |
|---|---|
| `POST /api/files/` | Upload a file and measure it |
| `GET /api/files/{id}/` | Details and state |
| `GET /api/files/{id}/measurements/` | Every feature with geometry, both values, coordinate systems, status and evidence |
| `GET /api/files/{id}/summary/` | Totals and counts |
| `GET /api/files/{id}/quality/` | Findings |
| `GET /api/files/{id}/geojson/` | Shapes in WGS84 for a map |
| `GET /api/files/{id}/export/?format=csv` or `geojson` | Downloads |
| `GET /api/files/{id}/verification-report/` and `.pdf` | Verification record and survey report |
| `POST /api/analysis/compare` | `baseline_file_id`, `current_file_id` |
| `POST /api/analysis/topology` | `file_id`, optional `reference_file_id` |
| `POST /api/analysis/route-zones` | `route_file_id`, `zone_file_id` |
| `GET /health` and `/health/storage` | State of the service and its storage |

PowerShell, with one of the example files:

```powershell
$base = "http://localhost:18140"
$file = curl.exe -s -F "file=@frontend/public/samples/plot-utm43n.zip" "$base/api/files/" | ConvertFrom-Json
(Invoke-RestMethod "$base/api/files/$($file.id)/measurements/").measurements | Select-Object id, status, measurement, geodesic_measurement
```

A reply of 201 means that the file was stored, not that every feature could be measured. Look at the `status` of each: `MEASURED`, `NOT_APPLICABLE`, `UNSUPPORTED` or `FAILED`.

## Limits

- **Not a land survey.** Values are calculated from the coordinates in the file. They do not include terrain height, and they are not certified or legal measurements. An overlap between outlines does not show who owns the land.
- **No accounts.** Anyone who knows a file ID can read its result, and stored results are not deleted automatically. Use public or synthetic data on a shared server.
- **Size.** 10 MB for a file and 50 MB unzipped, 5,000 features, 250,000 points. Analyses take 250 features from each file and an area of at most 250 km from corner to corner. Topology takes 120 parcels; Routes takes 120 routes and 120 zones.
- **Compare** looks at outlines. It does not detect changes in images or match single parcels. **Topology** can find gaps only with a boundary file. **Routes** gives lengths only: no directions, travel time or traffic.
- Analyses refuse areas that cross the 180° meridian. Shapes around a pole are not supported.
- **Maps.** Satellite imagery and terrain are built in for the areas of the Nugu and 100 m square examples. Elsewhere they come from public services, and their quality and availability vary.
- Results stored before V3 have no geodesic value.

## This repository

It holds two applications in one React build. The Docker image serves only GeoInsight.

| | GeoInsight | GeoAsset Tracker |
|---|---|---|
| Purpose | Measure and check geospatial files | Keep a list of assets and their places for each user |
| Backend | `aereo.api`, no login | `app.main`, login with roles |
| Database | SQLite or PostgreSQL | PostgreSQL with PostGIS |
| Addresses | `/geospatial` and below | `/`, `/dashboard`, `/assets` and others |
| Documentation | This file | [Spatial Asset Management Platform](docs/SPATIAL_ASSET_MANAGEMENT_PLATFORM.md) |

The Tracker was there first. It keeps its earlier design, and [moves to a repository of its own](docs/V4_FRONTEND_ROADMAP.md#release-and-repository-separation) after this release.

### Origin

GeoInsight began in October 2026 as an internship assignment, a geospatial file measurement API set by Aereo. Versions 2 to 4 were developed independently from it. GeoInsight is not a product of Aereo. The Python package is still called `aereo`, because its name is part of commands, settings and stored data. The [earlier documents](docs/history/README.md) are kept.

### Versions


| Version | State |
|---|---|
| V2 | Tag [`v2.0.0`](https://github.com/dhanushgowdars/Spatial-Asset-Management-Platform/tree/v2.0.0). It ran on the first public demo, which is no longer available. |
| V3 | Tag [`v3.0.0`](https://github.com/dhanushgowdars/Spatial-Asset-Management-Platform/tree/v3.0.0): geodesic values and corrections. |
| V4 | This version: new interface on the unchanged V3 backend |

More: [changelog](CHANGELOG.md) · [V4 design and test record](docs/V4_FRONTEND_ROADMAP.md) · [earlier documents](docs/history/README.md) · [third-party notices](THIRD_PARTY_NOTICES.md) · [MIT licence](LICENSE)
