# GeoInsight

[![CI](https://github.com/dhanushgowdars/GeoInsight/actions/workflows/aereo-ci.yml/badge.svg?branch=main)](https://github.com/dhanushgowdars/GeoInsight/actions/workflows/aereo-ci.yml)

**Measure, compare and check survey files on a map, and see how every number was calculated.**

GeoInsight reads KML, KMZ, zipped Shapefile and GeoJSON files. It measures every area and line twice, on a flat map grid and on the curved earth, and records the coordinate system, the method and any warning beside the value. Four more workspaces compare two surveys, find damaged features, find overlapping parcels, and measure how much of a route lies in each zone.

It is a complete web application: a Python calculation service with a REST API, and a React map interface.

### [Open GeoInsight](https://geoinsight-app.vercel.app) · [API documentation](https://geoinsight-app.onrender.com/docs) · [Five-minute tour](docs/DEMONSTRATION.md)

No account needed. Examples open at once. Your own files need the free calculation server, which sleeps when unused and can take about a minute to start.

[![Start page of GeoInsight: the Nugu reservoir, a canal and a tank on satellite terrain, each with its measured size](docs/images/v4-start/measure-after-desktop.webp)](https://geoinsight-app.vercel.app)

**Contents**

- [The problem](#the-problem) · [Who it is for](#who-it-is-for) · [Five workspaces](#five-workspaces) · [On a phone](#on-a-phone)
- [From file to result](#from-file-to-result) · [How it measures](#how-it-measures) · [Architecture](#architecture)
- [Challenges](#challenges) · [Evidence](#evidence) · [Skills shown](#skills-shown)
- [Try it](#try-it) · [Run it](#run-it) · [API](#api) · [Repository](#repository) · [Deployment](#deployment)
- [Limits and privacy](#limits-and-privacy) · [Credits](#credits) · [About the project](#about-the-project)

## The problem

A survey file is easy to open and hard to trust.

- **An area depends on the method.** Two programs can give different areas for the same outline, because each uses its own map grid. Most show one number and do not say which method they used.
- **Files are damaged in ways that a map hides.** An outline that crosses itself still draws. Its area is wrong.
- **A missing coordinate system is often guessed.** If the guess is wrong, so is every value.
- **Totals hide change.** A site can lose land on one side and gain it on the other, and the total stays the same.

GeoInsight shows both methods and their difference, reports what is wrong with a feature instead of repairing it silently, refuses to guess, and keeps the evidence with the result.

## Who it is for

| | Typical question |
|---|---|
| **Survey and drone mapping** | Do the areas in this delivery hold, and which outlines are damaged? |
| **Land and property** | Which parcel outlines overlap, and is the whole site covered? |
| **Water and environment** | How much did this outline of a lake or forest change? |
| **Roads, pipelines, haulage** | How many metres of the route lie in a protected or restricted zone? |
| **Construction and mining** | How large is the site on our grid, and how large on the ground? |
| **GIS and software teams** | Can a program check and measure files through an API? |

These are the uses it was designed for. No organisation is known to use it, and its results are not certified measurements.

## Five workspaces

### Measure

*How large is each shape, and how long is each line?*

Select a feature on the map to see its planar and geodesic value, the difference, and the grid that was used. Search, filter and sort all features, compare them in a table or chart, and export CSV, GeoJSON, a PDF report or a verification record.

![Measure: Nugu Reservoir selected, 9.828 km² planar, 1,863 m² less than geodesic](docs/images/v4-final/app-planar-desktop.webp)

| Every value with its method | Every feature in one table |
|---|---|
| [![Measurement details with exact planar and geodesic values, difference and explanation](docs/images/v4-final/app-details-desktop.webp)](docs/images/v4-final/app-details-desktop.webp) | [![Table of 56 features with planar and geodesic values and their difference](docs/images/v4-final/app-table-desktop.webp)](docs/images/v4-final/app-table-desktop.webp) |

### Compare

*What changed between two surveys?*

See the added, removed and unchanged area of two outlines. Drag a divider between them or look at two linked maps. Useful for reservoirs, land use, excavation or a corrected boundary.

![Compare: a divider between the earlier and later outline of a reservoir, with the removed, unchanged and added area](docs/images/v4-final/compare-exswipe-desktop.webp)

### Survey quality

*Which features need attention before you use the file?*

Findings are grouped by cause, with the server's own message, their place on the map and their position in the file. Useful before a delivery is accepted.

| 49 of 834 features have findings | One finding, with reason and attributes |
|---|---|
| [![Findings grouped by cause beside a map of a village](docs/images/v4-final/quality-ex-desktop.webp)](docs/images/v4-final/quality-ex-desktop.webp) | [![One finding open: a collection of mixed types that has no single measurement](docs/images/v4-final/quality-expick-desktop.webp)](docs/images/v4-final/quality-expick-desktop.webp) |

### Topology

*Where do parcels overlap, and what is not covered?*

Every pair of parcels is checked. Each overlap has its exact area and a small plan. With a site boundary you also see what lies in no parcel and what extends beyond the site.

| 12 overlaps among 25 parcels | One overlap and its two parcels |
|---|---|
| [![Parcels with their overlaps, uncovered and outside areas](docs/images/v4-final/topology-ex-desktop.webp)](docs/images/v4-final/topology-ex-desktop.webp) | [![Field 13 and Field 14 overlap by 1.08 hectares](docs/images/v4-final/topology-expick-desktop.webp)](docs/images/v4-final/topology-expick-desktop.webp) |

### Routes

*How much of a route lies in each zone?*

Each route is drawn to scale with its parts inside and outside. Where zones overlap, a section is not counted twice in the total. Useful for roads, pipelines and haul routes near protected land.

![Routes: five of six roads pass through a zone, each drawn to scale with its length inside and outside](docs/images/v4-final/routes-ex-desktop.webp)

> **About these pictures.** They show the examples in the application. Buildings, roads, the reservoir and the national park are mapped data from OpenStreetMap. The later reservoir outline, the parcels, the zone around the reservoir and the damaged outlines are **invented** for demonstration, and the application says so. They are not land records, and the change in Compare did not happen.

## On a phone

| Measure | Compare | Survey quality | Topology | Routes |
|---|---|---|---|---|
| ![Measure on a phone](docs/images/v4-final/app-planar-phone.webp) | ![Compare on a phone](docs/images/v4-final/compare-ex-phone.webp) | ![Survey quality on a phone](docs/images/v4-final/quality-ex-phone.webp) | ![Topology on a phone](docs/images/v4-final/topology-ex-phone.webp) | ![Routes on a phone](docs/images/v4-final/routes-ex-phone.webp) |

Emulated phone. Every other screen, with loading and errors, is in the [collection of screenshots](docs/images/v4-final/README.md).

## From file to result

```mermaid
flowchart TD
    F["Your file<br/>KML, KMZ, GeoJSON,<br/>zipped Shapefile"] --> S["Safety checks<br/>size, archive, XML"]
    S --> R["Read<br/>features, attributes,<br/>coordinate system"]
    R --> V{"Valid<br/>feature?"}
    V -- No --> X["Kept with<br/>the reason"]
    V -- Yes --> G["Choose a grid<br/>for this feature"]
    G --> P["Planar value<br/>Shapely"]
    G --> D["Geodesic value<br/>PROJ"]
    P --> E["Stored result<br/>values, methods, warnings,<br/>file fingerprint"]
    D --> E
    X --> E
    E --> M["Map and table"]
    E --> A["Compare, Quality,<br/>Topology, Routes"]
    E --> O["CSV, GeoJSON,<br/>PDF, verification record"]
```

| Format | What is read | Coordinate system |
|---|---|---|
| `.kml`, `.kmz` | Placemarks with points, lines, areas and groups; attributes | WGS84 |
| `.geojson` | A feature or a collection, RFC 7946 | WGS84 |
| `.zip` | One Shapefile: `.shp`, `.shx`, `.dbf`, `.prj` | From the `.prj`. Without it, nothing is measured. |

One damaged feature does not stop the others. Exports are written from the stored result, so the PDF, the table and the screen always agree.

## How it measures

Longitude and latitude are angles, so an area cannot be calculated from them directly. GeoInsight chooses a grid for each feature:

| The feature | Measured on |
|---|---|
| Up to 5° of longitude wide, from 79° south to 83° north | The UTM zone at the feature, for example EPSG:32643 |
| A larger or polar area | An equal-area projection (LAEA) centred on it, with a warning |
| A larger or polar line | An equidistant projection (AEQD) centred on it, with a warning |

Shapely calculates the **planar** value on that grid. PROJ calculates the **geodesic** value on the WGS84 ellipsoid.

**An example you can check by hand.** A square of 100 m in the middle of UTM zone 43N has exactly 10,000 m² on the grid. The grid is drawn there at a scale of 0.9996, so the ground area is 10,000 ÷ 0.9996² = 10,008.005 m². GeoInsight returns both. Neither is wrong: use planar for plans on that grid, and geodesic for the land itself.

The analyses are set operations on one common grid:

| Workspace | Operation |
|---|---|
| Compare | *later − earlier*, *earlier − later*, and what both share |
| Topology | Every pair of parcels intersected. *Boundary − parcels* for gaps, *parcels − boundary* for what lies outside. |
| Routes | Each line cut by each zone, and by all zones joined |

Outlines are checked for crossings, holes outside their area, empty geometry and impossible coordinates. They are reported and never changed. More: [Spatial algorithms](docs/SPATIAL_ALGORITHMS.md).

## Architecture

```mermaid
flowchart LR
    subgraph Browser
        UI["React 19<br/>five workspaces and guide"]
        MAP["MapLibre GL JS<br/>3D map"]
        UI --- MAP
    end
    subgraph Service["FastAPI service"]
        API["Uploads, limits,<br/>cache, exports"]
        ENGINE["Geospatial engine<br/>Shapely, PROJ, PyShp"]
        API --> ENGINE
    end
    DB[("SQLite or<br/>PostgreSQL")]
    TILES["Public map services"]
    UI -->|"REST"| API
    API --> DB
    MAP -.->|"optional"| TILES
```

| Layer | Technology | Why |
|---|---|---|
| API | Python 3.11, FastAPI, Pydantic | Checked requests and an OpenAPI page from the code |
| Geometry | Shapely 2, pyproj, PyShp | Proven libraries (GEOS and PROJ), and Shapefiles without installing GDAL |
| Storage | SQLAlchemy with SQLite or PostgreSQL | Nothing to set up locally, one setting for a server |
| Interface | React 19, Vite 8, React Router 7, Base UI | Each page loads on demand; accessible menus and dialogs |
| Map | MapLibre GL JS 6 | Open source, 3D terrain, no key or account |
| Reports | ReportLab | PDF without a browser on the server |
| Delivery | Docker, GitHub Actions, Vercel, Render | One image for everything, automatic checks, free hosting |

All measurements happen on the server. The browser formats, sorts and draws them. The engine does not know about HTTP or the database, so it is tested on its own. More: [Architecture](docs/ARCHITECTURE.md).

## Challenges

| Problem | Solution |
|---|---|
| **A shape across the 180° meridian was measured around the whole globe.** Its longitudes jump from +180 to −180. | Longitudes are joined before validation and before the grid is chosen. Tested against an exact formula. |
| **A hole can be added instead of subtracted.** Formats disagree about the direction in which a hole is drawn, and PROJ depends on it. | Each outline is measured without its direction, and holes are subtracted explicitly. |
| **Uploads can be hostile:** ZIP bombs, paths that leave the archive, XML attacks. | Archives are read in memory with limits, never extracted. XML entities are refused. |
| **A file that is too large was received completely before it was refused.** | The body is counted while it arrives and refused at 11 MB. |
| **One long calculation could block all visitors.** | Calculations run in worker threads with a fixed number of places. Others wait or are told when to try again. |
| **The free server sleeps, and the first visit would show nothing.** | Examples open from results that the real backend calculated. CI calculates them again and fails if a number differs. |
| **Results disappear when that server restarts.** | The browser still has the file, and sends it again when an export needs it. |
| **A map library of 1 MB delays every page.** | It loads only with a map. Text appears first, and a drawing replaces the map without WebGL. |

## Evidence

Tested on 29 December 2026. The full record, with what ran on which version, is in [Testing evidence](docs/TESTING.md).

| | Result |
|---|---|
| API and geometry tests | 209 passed |
| Tests of the page logic | 68 passed |
| Checks in Chromium, Firefox and WebKit | 619 passed in each; a few in WebKit only when repeated |
| Checks with a sleeping, busy and failing server | 65 passed in Chromium |
| [Live site](docs/TESTING.md#live-site), all five workspaces with real uploads and exports | passed; the 100 m square gives 10,000 m² |

**Accuracy of the calculation**, compared with the exact formula for a rectangle in latitude and longitude on the ellipsoid:

| Rectangle | Planar error | Geodesic error |
|---|---:|---:|
| Southern India, 0.01° | −0.0046% | below 0.000001% |
| Across the equator, 0.01° | +0.1954% | below 0.000001% |
| Across the 180° meridian, 0.01° | +0.1725% | below 0.000001% |
| Central India, 4° | +0.1593% | below 0.000001% |
| Central India, 10°, equal-area projection | −0.1895% | below 0.000001% |

This is the error of the arithmetic. The accuracy of the survey itself is not known to GeoInsight.

**Speed**, measured in Docker with the limits of the free server (a tenth of a processor, 512 MB): 0.2 s for the 100 m square, 12 s for a village survey of 834 features, 100 s for 5,000 areas in 7.2 MB. Memory peaked at 260 MB.

## Skills shown

| | In this project |
|---|---|
| **Geospatial engineering** | Projections, ellipsoid geometry, validity rules, overlays, and tests against exact formulas |
| **Backend** | API design, safe file handling, concurrency, caching, rate limits, reports |
| **Frontend** | A map application with shared parts, keyboard and phone use, and useful errors |
| **Testing** | Known answers, hostile input, three browser engines, and CI that recalculates the examples |
| **Delivery** | Docker, two hosts, limits of free services, and recovery from a sleeping server |
| **Judgement** | Stating what a number means, what is invented and what was not tested |

## Try it

The [five-minute tour](docs/DEMONSTRATION.md) covers all workspaces with files that are already in the application. In short:

1. Open [Measure](https://geoinsight-app.vercel.app/geospatial), choose **Nugu command area** and select the reservoir: 9.828 km².
2. Open [Compare](https://geoinsight-app.vercel.app/geospatial/compare), [Survey quality](https://geoinsight-app.vercel.app/geospatial/quality), [Topology](https://geoinsight-app.vercel.app/geospatial/topology) and [Routes](https://geoinsight-app.vercel.app/geospatial/routes), and choose **Open the example** in each.
3. In Measure, open **100 m square**. The server calculates it live: 10,000 m².

## Run it

### With Docker

You need [Docker Desktop](https://www.docker.com/products/docker-desktop/). These commands work in Windows PowerShell, macOS and Linux.

```bash
git clone https://github.com/dhanushgowdars/GeoInsight.git
```

```bash
cd GeoInsight
```

```bash
docker build -f aereo/Dockerfile -t geoinsight:release .
```

```bash
docker run --rm --name geoinsight-preview -p 18140:8000 -v geoinsight-results:/data geoinsight:release
```

Open **http://localhost:18140/geospatial**. The API documentation is at `/docs`. Results are kept in the volume `geoinsight-results`. Stop with Ctrl+C.

### For development

You need Python 3.11 and Node.js 22. In Windows PowerShell, in the repository folder:

```powershell
python -m venv .venv
.\.venv\Scripts\Activate.ps1
python -m pip install -r requirements.txt -r aereo-requirements.txt
python -m uvicorn aereo.api:app --host 127.0.0.1 --port 18130
```

On macOS and Linux, use `source .venv/bin/activate` as the second line. Then, in a second window:

```powershell
cd frontend
npm ci
npm run dev
```

Open **http://localhost:5173/geospatial**. Results are stored in SQLite in `.aereo/`. For PostgreSQL, set `AEREO_DATABASE_URL`; all settings are listed under [Deployment](docs/DEPLOYMENT.md#settings).

### Tests

```bash
python -m pytest aereo_tests -q
```

```bash
cd frontend && node --test src/pages/*/*.test.mjs src/services/*.test.mjs && npm run lint && npm run build
```

## API

| Request | Purpose |
|---|---|
| `POST /api/files/` | Upload a file and measure it |
| `GET /api/files/{id}/measurements/` | Every feature with both values, status and evidence |
| `GET /api/files/{id}/summary/`, `/quality/`, `/geojson/` | Totals, findings, shapes |
| `GET /api/files/{id}/export/?format=csv` or `geojson` | Downloads |
| `GET /api/files/{id}/verification-report/` or `.pdf` | Verification record and printable report |
| `POST /api/analysis/compare`, `/topology`, `/route-zones` | The three analyses, with IDs of uploaded files |
| `GET /health` | State of the service |

```powershell
$base = "https://geoinsight-app.onrender.com"
$file = curl.exe -s -F "file=@frontend/public/samples/plot-utm43n.zip" "$base/api/files/" | ConvertFrom-Json
(Invoke-RestMethod "$base/api/files/$($file.id)/measurements/").measurements | Select-Object id, status, measurement, geodesic_measurement
```

Requests, answers, status codes and limits are in the [API reference](docs/API.md).

## Repository

```text
aereo/                       API, host for pages and API together, Dockerfile
app/services/geospatial/     reading, measuring, quality, overlays, reports
aereo_tests/                 tests of the API and geometry
benchmarks/                  accuracy and speed
frontend/src/pages/          Measure, Compare, Routes, Quality, Topology, GeoGuide
frontend/src/relief/         shared map, panels, start pages, styles
frontend/public/samples/     example files
frontend/public/saved/       saved results of the examples
frontend/tools/              browser checks and scripts that make the examples
docs/                        documentation and records
```

| Documentation | |
|---|---|
| [Architecture](docs/ARCHITECTURE.md) | Parts, data flow, protection, decisions |
| [Spatial algorithms](docs/SPATIAL_ALGORITHMS.md) | Projections, formulas, accuracy |
| [API](docs/API.md) | Reference with real answers |
| [Testing evidence](docs/TESTING.md) | Results, performance, gaps |
| [Demonstration](docs/DEMONSTRATION.md) | Tour and known answers |
| [Deployment](docs/DEPLOYMENT.md) | Hosts and settings |
| [All documents](docs/README.md) | With design and history records |

## Deployment

```mermaid
flowchart TD
    M["main on GitHub"] -->|"automatic"| W["Vercel<br/>website, samples,<br/>saved examples"]
    M -->|"by hand"| R["Render<br/>Docker container with the API"]
    R --> T[("Temporary SQLite")]
    W -->|"pages"| V["Visitor's browser"]
    V <-->|"own files, live calculations"| R
```

Both hosts are free. The website is always available. The API sleeps after about 15 minutes without use, and the page wakes it when it is needed. No database is kept. The same Docker image can also serve the website and API together. More: [Deployment](docs/DEPLOYMENT.md).

## Limits and privacy

- **Not a land survey.** Values come from the coordinates in the file. They do not include terrain height, and they are not certified or legal measurements. An overlap does not show who owns the land.
- **No accounts.** Anyone who has the ID of a result can read it. The IDs are random and are not listed anywhere. **Do not upload confidential files to the public site.**
- **What is stored.** The public server keeps the result, with the shapes and attributes of your file, for at most 6 hours, or until it sleeps or restarts. The file itself is not kept. Your browser remembers the names of recent files. There is no analytics.
- **Size.** 10 MB for a file, 50 MB unzipped, 5,000 features, 250,000 points. Analyses take 250 features from each file and at most 250 km from corner to corner. Topology takes 120 parcels; Routes takes 120 routes and 120 zones.
- **Free hosting is slow.** One upload is calculated at a time, and a file near the limit takes about two minutes.
- **Compare** looks at outlines, not photographs, and does not match single parcels. **Topology** finds gaps only with a boundary. **Routes** gives lengths, not directions.
- **Maps come from public services.** They receive the area you look at, and can fail. Shapes and values still appear.
- **Not tested:** Safari itself, real phones, many visitors at once, and security by an outside party.

## Credits

Map data © [OpenStreetMap contributors](https://www.openstreetmap.org/copyright) and Overture Maps Foundation, under the ODbL. Satellite imagery contains modified Copernicus Sentinel data 2025. Terrain from AWS Terrain Tiles by Mapzen. The font is Mona Sans, under the SIL Open Font License. Files, licences and libraries are listed in the [third-party notices](THIRD_PARTY_NOTICES.md).

The code is under the [MIT licence](LICENSE).

## About the project

GeoInsight began in October 2026 as an internship assignment set by Aereo, a geospatial file measurement API. Versions 2 to 4 were developed independently from it. It is not a product of Aereo, and Aereo does not endorse it. The Python package is still called `aereo`, because commands, settings and stored data use that name.

| Version | |
|---|---|
| [V2](https://github.com/dhanushgowdars/GeoInsight/tree/v2.0.0) | Protection against overload, verification record, PDF report |
| [V3](https://github.com/dhanushgowdars/GeoInsight/tree/v3.0.0) | Geodesic values, corrections at the 180° meridian |
| [V4](https://github.com/dhanushgowdars/GeoInsight/tree/v4.0.0) | New interface. The last version that also contained GeoAsset Tracker, now a separate project. |
| `main` | V4 with the public site, saved examples and new start pages |

[Changelog](CHANGELOG.md) · [Design and test record](docs/V4_FRONTEND_ROADMAP.md) · [Earlier documents](docs/history/README.md)

Made by [Dhanush R S](https://github.com/dhanushgowdars).
