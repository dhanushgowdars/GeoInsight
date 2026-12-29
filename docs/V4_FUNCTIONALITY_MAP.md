# What the interface uses from the backend

> GeoAsset Tracker moved to [its own repository](https://github.com/dhanushgowdars/GeoAsset-Tracker-Platform) after `v4.0.0`. Rows about it describe that version.

This maps every part of the V4 pages to the API that supplies it. Measure (`/geospatial`) comes first, then each analysis page. The backend is unchanged. All measured values, totals, warnings and reports come from its responses; the page only formats, sorts and draws them.

## Requests

| In the interface | Request | Fields used | If it fails |
|---|---|---|---|
| Choose, drop or try a sample | `POST /api/files/` | `id`, `filename`, `status`, `created_at` | The server's own message. "Try again" for no connection, 429 and 5xx, with the waiting time from `Retry-After`. The open file stays. |
| Open a file or a recent file | `GET /api/files/{id}/` and `/measurements/` | File details; per feature `geometry`, `measurement`, `geodesic_measurement`, `measurement_crs`, `status`, `issues`, `evidence`, `properties` | As above |
| Totals | `GET /api/files/{id}/summary/` | `totals`, `geodesic_totals` | Everything else still opens. The page says the totals are missing and offers to load them again. |
| Export: Map features | `/export/?format=geojson` | Saved exactly as served | Message with "Try again" |
| Export: Survey report | `/verification-report.pdf` | Saved exactly as served | Same |
| Export: Verification record | `/verification-report/` | Saved exactly as served, after its file ID, SHA-256 and feature count match the open file | Refused if they do not match |
| Export: Measurements | None. Built in the browser from the measurements, as in V3 | Full precision, spreadsheet formulas neutralised | |

## V3 capabilities

| V3 | V4 |
|---|---|
| Upload checks, stages, cancel | Kept. The drop area is now the whole page. |
| Planar and geodesic values, difference, percent | Kept, with exact values and copy buttons |
| Map: fit, all or selected only, streets or shapes only, tooltips, click to select | Kept: Fit features, layers, "Show only the selected feature", Streets, Shapes only |
| Search by ID, type or property; filter by type of shape or failed | Kept, and can be combined with categories |
| Table, 50 rows a page | One table with every feature. Only visible rows are drawn, so there are no pages. |
| Inspector: CRS, methods, provenance, attributes, errors, warnings | Kept in Measurement details |
| Survey Evidence Passport | Kept in About the file, with both downloads |
| Recent analyses | Kept, with the same browser storage, so V3 entries still open |
| Reset analysis | "Close this file" in the file menu |

## Worked out in the browser

These use returned values and are not measurements: the order and filters, categories from an attribute, readable units, the lowest and highest difference among features of the same kind, and the shape pictures.

The tested modules `surveyEvidence.mjs` and `csvCell.mjs` are still used. `measurementPagination.mjs` and `geodesic.mjs` are no longer used by Measure. They and their tests stay, because CI runs them.

# Analysis pages

Every page opens its files with the same requests as Measure (`POST /api/files/`, `GET /api/files/{id}/`, `/measurements/`, `/summary/`). The page then asks for its result once, as soon as the files it needs are chosen. A result is replaced only when the next one has arrived. If a file opens but its result fails, the file stays and the page shows the server's message with "Try again".

"Check with known values" uses the V3 samples. The known answers stay in `demoContracts.mjs`, and the page lists each known value beside the value the server returned. "Open the example" uploads the files in `frontend/public/samples/examples` in the normal way, and the page says which parts are invented.

The map opens from above. This and 3D terrain change only the drawing, never a position or a value. The scale on the map and on the plans is for reading distances by eye and is not a measurement.

## Survey quality (`/geospatial/quality`)

| In the interface | Source |
|---|---|
| Verdict and counts | `GET /api/files/{id}/quality/`: `summary` |
| Kind of finding: Invalid geometry, Measurement unavailable, Non-measurable type, Needs review, No findings | `code` and `severity` of the same issues, and features without any. The table of terms is in the [roadmap](V4_FRONTEND_ROADMAP.md#checkpoint-4-visual-refinement). |
| Numbered signs on the map | Findings close together on the screen. Only the drawing is grouped; the list and the counts are complete. |
| Findings grouped by cause, severity, message | `issues[]`: `code`, `severity`, `message`, `feature_index` |
| Strip of the whole file | The same findings, in file order. In a large file a column covers several records and rises with the number of findings. |
| Finding: what is wrong, what to do | A plain sentence for each code, written in the page. The server's message is always shown under it. |
| Finding: value, attributes, evidence, coordinate systems, source record | `/measurements/` |
| Position of a failed feature | Only when the server's message contains one. Otherwise the page says that the feature is not on the map. |
| Export: Features, Map features | `/export/?format=csv` and `?format=geojson`, saved exactly as served |
| Export: Quality report | `{info, quality, summary, measurements, geojson}`, the V3 file |

V3 features kept: counts, issue list, verified sample, both exports, the JSON report. New: search, filters, grouping by cause, moving between findings, table, a sign on the map. Not supplied by the API, so not claimed: a quality score, a repair, or the outline of a failed feature.

## Compare (`/geospatial/compare`)

| In the interface | Source |
|---|---|
| Added, removed and unchanged area on the map | `POST /api/analysis/compare`: `change_geojson`, one shape for each kind |
| Earlier and later outlines, names, attributes | `/measurements/` of each file |
| Overlap bar | `metrics`: the lengths of the parts are the returned areas divided by `union_area_m2`. A part thinner than 5 px is widened, and the page says so. |
| Outcome sentence and share of the earlier survey | `surveyChangeBrief.mjs`, the tested V3 module |
| Exact values | All ten `metrics`, unrounded, each with a copy button |
| Left out features, method, warnings | `excluded_features`, `partial`, `method`, `measurement_crs`, `warnings` |
| Before and after, Side by side | The same two files on two linked maps. Nothing is calculated for them. |
| Export: Decision brief, Comparison report, Change map | The three V3 files, with the same names and content |

V3 features kept: both inputs, metrics, decision brief, map layers, verified sample, JSON and GeoJSON. New: the two paired views, swapping the files, the bar, the table. Not supplied by the API, so not claimed: matching single parcels, changed attributes, dates, or change seen in imagery. The page states this under Exact values.

## Topology (`/geospatial/topology`)

| In the interface | Source |
|---|---|
| Number of overlapping pairs | `POST /api/analysis/topology`: `overlap_pair_count` |
| Plan, area, IDs and severity of each overlap | `overlap_issues[]` and the `overlap_area` shapes in `geojson`, which the server returns in the same order |
| The two parcels of an overlap | `/measurements/`, matched by the returned IDs. If a file repeats an ID, the parcel that lies at the overlap is used. If that is still unclear, the page says so and names no parcel. |
| Not covered, Outside the boundary | `boundary_comparison` and its two shapes, only with a site boundary. Without one the page says that coverage was not checked. |
| "Details are listed for the first … pairs" | `issues_truncated` |
| Left out features, method, warnings | `excluded_features`, `method`, `measurement_crs`, `warnings` |
| Export: Topology report, Findings map | The two V3 files, with the same names and content |

V3 features kept: survey and optional boundary, overlap list, map layers, verified sample, JSON and GeoJSON. New: pictures, moving between findings, all overlaps of one parcel, search, table. Not supplied by the API, so not claimed: which outline is right, gaps without a boundary, who owns the land, or a list of single gaps.

## Routes and zones (`/geospatial/routes`)

| In the interface | Source |
|---|---|
| Sentence with the outcome, total inside | `POST /api/analysis/route-zones`: `summary` |
| Inside, outside and whole length of a route | `routes[].inside_any_zone_m`, `outside_all_zones_m`, `length_m` |
| Length of a route in one zone | `zone_intersections[].length_inside_m`. If the route enters the zone more than once, this is the total, and the page says so. |
| Parts inside a zone, on the map | `intersection_geojson`, which the server returns in the same order |
| Position of those parts on the straight line | Worked out in the browser from the route and the returned shapes (`routePosition.mjs`, 8 tests). For drawing only, never shown as a number. If the drawn share of a part differs from the server's length by more than 2% of the route, only the shares are drawn and the line says so. |
| Names of routes and zones | `/measurements/`, matched by order and by ID. If a repeated zone ID stays unclear, no zone is named. |
| Left out features, method, warnings | `excluded_features`, `method`, `measurement_crs`, `warnings` |
| Export: Route report, Parts inside zones | The two V3 files, with the same names and content |

V3 features kept: both inputs, map layers, lengths per route and zone, verified sample, JSON and GeoJSON. New: routes to scale, sorting, routes per zone, search, table. Not supplied by the API, so not offered: direction, travel time, traffic, better routes, or shapes of the parts outside.

## Needs a backend change, so not built

| Idea | Missing today |
|---|---|
| List every stored file, or open one from another computer | No endpoint lists files. Recent files live in one browser. |
| Reopen or share a finished Compare, Topology or Routes result | Analysis results are returned once and not stored |
| Measure mixed geometry collections | The API marks them unsupported |

# V3 features and where they are now

Each row was checked in the running production build by `verify-measure.cjs`, `verify-analysis.cjs` or `verify-guide.cjs` in `frontend/tools`. The last column names the group of checks.

| V3 feature | Where it is in V4 | Checked by |
|---|---|---|
| Upload of KML, KMZ, zipped Shapefile and GeoJSON; size and type checked first | Choose a file, or drop it anywhere | `formats`, `errors` |
| Samples through the real API | Start page and file menu | `start`, `parity` |
| Loading text, cancel, messages, replaced requests | Loading line with Cancel; message with "Try again" | `errors`, `phone` |
| Planar and geodesic values, difference, percent | Selected feature, details, table | `measure`, `parity` |
| CSV, GeoJSON, survey PDF, verification record with ID and SHA-256 check | Export; About the file | `exports` |
| Totals, counts, warnings, source CRS, projection | Caption, About the file | `measure`, `parity` |
| Fit, only the selection, streets or shapes only, legend, tooltip, click to select | Map controls, layers list, command menu | `labels`, `streets`, `map`, `parity` |
| Search, filter by type or failed, table | Feature Explorer, data table | `explorer`, `table` |
| CRS, methods, provenance, attributes, errors | Measurement details | `measure` |
| Recent analyses, close | File menu | `parity`, `quality-errors` |
| Quality: counts, findings, CSV, GeoJSON, JSON report, known values | Survey quality | `quality`, `quality-groups`, `quality-errors` |
| Compare: areas, change brief, coverage, warnings, decision brief, report, map file | Compare | `compare`, `compare-cases`, `compare-map` |
| Topology: overlaps, optional boundary, report, map file | Topology | `topology`, `topology-cases` |
| Routes: length inside and outside, per zone, report, map file | Routes | `routes`, `routes-cases`, `routes-sync` |
| Partial results, limits, method notes | Every analysis page | the `-cases` groups |
| Addresses, Back, links between pages | Unchanged | `tools`, `switcher` |
| Guide: tour, quick start, page summaries, reviewer checks, engineering, limits, API, questions | The new guide, one page with 13 sections | `verify-guide.cjs`, `tools` |
| Page not found | Same design as the rest. The server answers unknown addresses with a JSON 404, so this page appears only for links followed inside the application. | `verify-guide.cjs` |
| GeoAsset Tracker | Same design. It now loads all assets, not the first 10. | PostGIS suite; `everyPage.test.mjs` |
