# GeoInsight V4 frontend roadmap

Status: **M0 to M6, the asset fault of M7, and M8 are complete, and the owner has approved the design. V4 is released as `v4.0.0`, and the [separation into two repositories](#release-and-repository-separation) is finished.** Only a deployment is open, and it needs a decision of the owner. The redesign of GeoAsset Tracker that M7 once included is no longer planned. The last record is [Guide and release](#guide-and-release-m6-to-m8) in section 7. Sections 1 to 3 describe V3 as it was measured.

| | |
|---|---|
| Released | `v4.0.0` = `e0e117e8614bd7bada969ae8a87a628bfaf80176`, 29 December 2026 |
| Baseline of the design work | `v3.0.0` = `d3fc5b8258ad27f72beac582480922e17ff96944` |
| V4 branch | `design/geoinsight-v4`, created from `v3.0.0` |
| Baseline tests | 276 passing: 182 GeoInsight API, 46 PostGIS platform, 48 frontend |
| Baseline captured | 28 December 2026, Chromium, 1440 × 900 desktop and an emulated phone |

Decided so far: GeoAsset Tracker stays in the V4 scope, and its redesign is not part of M1. Light mode only applied to round 1 and is no longer a requirement for concept exploration.

## Contents

1. [Existing functionality](#1-existing-functionality)
2. [Baseline screenshots](#2-baseline-screenshots)
3. [Current design weaknesses](#3-current-design-weaknesses)
4. [Backend preservation requirements](#4-backend-preservation-requirements)
5. [Visual design research](#5-visual-design-research)
6. [Alternative design concepts](#6-alternative-design-concepts)
7. [Owner approval checkpoints](#7-owner-approval-checkpoints)
8. [Implementation milestones](#8-implementation-milestones)
9. [Browser testing and visual acceptance criteria](#9-browser-testing-and-visual-acceptance-criteria)
10. [Rollback strategy](#10-rollback-strategy)
11. [Development environment](#11-development-environment)

## 1. Existing functionality

The React app contains two products. V4 must keep every item below unless the owner agrees to remove it.

| Product | Routes | Backend | Public site |
|---|---|---|---|
| GeoInsight | `/geospatial` and its sub-pages | `aereo.api` (FastAPI, Shapely, PROJ) | Yes |
| GeoAsset Tracker | `/`, `/register`, `/dashboard`, `/assets`, `/map`, `/settings` | `app.main` (FastAPI, PostGIS, JWT) | No, local only |

### 1.1 Measure (`/geospatial`)

- **Upload:** drag and drop or file chooser for `.kml`, `.kmz`, `.zip` and `.geojson`. The browser checks extension, empty files and the 10 MiB limit first. Two sample files go through the real API.
- **Progress and errors:** staged loading text, dismissible error message, and cancellation of a request that a newer one replaces.
- **Results header:** file name, feature count, source CRS, status, Reset analysis, Export CSV. The CSV includes geodesic columns and neutralises spreadsheet formulas.
- **Survey Evidence Passport:** measured and warning counts, source CRS, projection, SHA-256, survey PDF, and a verification JSON whose ID and SHA are checked before download.
- **Totals:** features, area, length, measured count, plus a warning when some features failed.
- **Map:** fit all, show all or selected only, streets or geometry only, legend, tooltips, click to select, zoom to selection.
- **Feature table:** search by ID, type or property; filter by all, polygon, line, point or failed; 50 rows a page; keyboard selection.
- **Inspector:** measurement, status, source and measurement CRS, planar and geodesic values with their difference in units and percent, provenance, source attributes, errors and warnings.
- **Recent analyses:** stored in the browser and reopened through the API.

### 1.2 Survey quality, Compare, Topology, Routes and zones

All four pages share one component, `SpatialIntelligence.jsx`.

- **Inputs:** each role takes a saved dataset (filtered by geometry type) or a new upload.
- **Actions:** Analyze, Reset workspace, and Try verified sample, which checks actual results against known values.
- **Results:** totals, map, record table, inspector with CRS details and calculation evidence, method notes, limits and warnings.
- **Partial results:** a caution appears when some features could not be included.

| Page | Specific features |
|---|---|
| Quality | List of findings that selects the affected feature; server-side CSV and GeoJSON export |
| Compare | Added, removed and unchanged areas; plain-language change brief; stacked bar; coverage and advisories; decision-brief JSON |
| Topology | Overlapping pairs table; optional reference boundary for uncovered and outside areas |
| Routes and zones | Length inside and outside each zone; breakdown per route |

Every page downloads a JSON report. Compare, Topology and Routes also download map GeoJSON.

### 1.3 Guide (`/geospatial/guide`)

Five-step tour, quick start, page summaries, reviewer walkthrough with five checks, engineering approach, limits, REST reference, and 12 searchable FAQ entries in four categories.

### 1.4 GeoAsset Tracker

- **Access:** login, registration with a password-strength meter, protected routes, logout confirmation.
- **Dashboard:** four figures and a status card. Two of the figures show "—" because they are not connected.
- **Assets:** search, create, edit, delete, field validation, loading skeleton, error with retry, empty and no-match states.
- **Map:** a "coming soon" placeholder.
- **Settings:** profile details.

### 1.5 API dependencies

| Used by | Endpoints |
|---|---|
| Uploads and saved datasets | `POST /api/files/`, `GET /api/files/{id}/`, `/measurements/`, `/geojson/`, `/quality/`, `/summary/` |
| Exports and reports | `GET /api/files/{id}/export/?format=csv` or `geojson`, `/verification-report/`, `/verification-report.pdf` |
| Analysis | `POST /api/analysis/compare`, `/topology`, `/route-zones` |
| Samples and API docs | `/samples/*`, `/docs`, `/openapi.json` |
| GeoAsset Tracker | `POST /users/register`, `POST /users/login`, `GET /users/me`, `GET` and `POST /assets/`, `PUT` and `DELETE /assets/{id}` |

Responses the interface must keep handling: 401, 404, 413, 415, 422, 429 and 503. The last two can carry `Retry-After`.

## 2. Baseline screenshots

There are 79 screenshots: 39 desktop and 40 mobile, using the same names in [`desktop`](images/v4-baseline/desktop) and [`mobile`](images/v4-baseline/mobile). All data is synthetic.

| Area | Desktop | Mobile |
|---|---|---|
| Measure, empty | [view](images/v4-baseline/desktop/01-measure-empty.webp) | [view](images/v4-baseline/mobile/01-measure-empty.webp) |
| Measure, loading | [view](images/v4-baseline/desktop/04-measure-loading.webp) | [view](images/v4-baseline/mobile/04-measure-loading.webp) |
| Measure, invalid file | [view](images/v4-baseline/desktop/03-measure-error-invalid-file.webp) | [view](images/v4-baseline/mobile/03-measure-error-invalid-file.webp) |
| Measure, results | [view](images/v4-baseline/desktop/05-measure-results.webp) | [view](images/v4-baseline/mobile/05-measure-results.webp) |
| Map with selection | [view](images/v4-baseline/desktop/06-measure-map-selected.webp) | [view](images/v4-baseline/mobile/06-measure-map-selected.webp) |
| Table and planar vs geodesic | [view](images/v4-baseline/desktop/07-measure-table-geodesic.webp) | [view](images/v4-baseline/mobile/07-measure-table-geodesic.webp) |
| 120 features | [view](images/v4-baseline/desktop/11-measure-120-features.webp) | [view](images/v4-baseline/mobile/11-measure-120-features.webp) |
| Partial failure | [view](images/v4-baseline/desktop/12-measure-partial-failure.webp) | [view](images/v4-baseline/mobile/12-measure-partial-failure.webp) |
| Survey quality | [view](images/v4-baseline/desktop/21-quality-results.webp) | [view](images/v4-baseline/mobile/21-quality-results.webp) |
| Compare | [view](images/v4-baseline/desktop/23-compare-results.webp) | [view](images/v4-baseline/mobile/23-compare-results.webp) |
| Compare, map layers | [view](images/v4-baseline/desktop/28-compare-map-layers.webp) | [view](images/v4-baseline/mobile/28-compare-map-layers.webp) |
| Topology | [view](images/v4-baseline/desktop/25-topology-results.webp) | [view](images/v4-baseline/mobile/25-topology-results.webp) |
| Server busy (503) | [view](images/v4-baseline/desktop/30-topology-error-busy.webp) | [view](images/v4-baseline/mobile/30-topology-error-busy.webp) |
| Routes and zones | [view](images/v4-baseline/desktop/27-routes-results.webp) | [view](images/v4-baseline/mobile/27-routes-results.webp) |
| Guide | [view](images/v4-baseline/desktop/31-guide.webp) | [view](images/v4-baseline/mobile/31-guide.webp) |
| Login | [view](images/v4-baseline/desktop/40-login.webp) | [view](images/v4-baseline/mobile/40-login.webp) |
| Assets | [view](images/v4-baseline/desktop/45-assets-table.webp) | [view](images/v4-baseline/mobile/45-assets-table.webp) |
| Dashboard | [view](images/v4-baseline/desktop/50-dashboard.webp) | [view](images/v4-baseline/mobile/50-dashboard.webp) |
| Page not found | [view](images/v4-baseline/desktop/32-not-found.webp) | [view](images/v4-baseline/mobile/32-not-found.webp) |

Two limits affect these images:

- **Street basemap is grey.** The capture environment blocks OpenStreetMap tiles. This is not an app fault.
- **Text may look different on your computer.** The CSS asks for Inter but the app does not ship it. The capture machine has it installed; many computers do not.

## 3. Current design weaknesses

### 3.1 The map is not the workspace

This is the main problem. Users must scroll past everything else to reach the map, and never see the map, table and inspector together.

| Page, with results | Map starts at (desktop) | Page length (desktop) | Map starts at (mobile) | Page length (mobile) |
|---|---|---|---|---|
| Measure | 1,780 px | 3.6 screens | 3,464 px | 6.8 screens |
| Compare | 2,560 px | 4.6 screens | 5,169 px | 9.0 screens |
| Guide | no map | 8.8 screens | no map | 20.2 screens |

Selecting a feature scrolls the page away from where the user was.

### 3.2 It looks generic

- The pages rely on all-caps labels above headings, numbered markers, two-colour headlines, identical rounded cards and soft gradients.
- Nothing visual refers to surveying. The strongest ideas in the product, traceable evidence and planar versus geodesic measurement, look like ordinary cards.
- Figures repeat. Compare shows the same areas in cards and again in the brief.
- Some text describes the implementation ("FastAPI") instead of the user's task.

### 3.3 Legibility and accessibility

- On Measure, 43 of 145 text elements on desktop are smaller than 12 px; some are 8–9 px.
- 13 text styles on Measure have low contrast, down to 2.97:1. The usual minimum for body text is 4.5:1.
- On mobile, 24 of 33 controls are less than 44 px high.
- Compare uses red and green for removed and added, which many colour-blind users cannot separate.
- GeoAsset Tracker dialogs have no code for closing with Escape or keeping keyboard focus inside.

### 3.4 Interaction faults

- At 1440 × 900 the upload error appears below the visible area.
- The inspector keeps showing a feature after a filter hides it from the table.
- Selecting a point zooms to the maximum level.
- "Not measured" is shown as a large headline for points, where no measurement applies.
- Units change between views: 12,04,520.801 m² in one place and 1.205 km² in another.
- On mobile, the legend covers the attribution, tables cut off columns, and the navigation scrolls sideways with no hint.

### 3.5 GeoAsset Tracker faults

- **Only the first 10 assets load.** With 12 assets, the table shows 10 and the dashboard says "Total Assets 10". Search covers only those 10. **To be corrected separately from the redesign**, in its own commit with a test that uses more than 10 assets. Status: corrected in `1f15122`.
- Edit and Delete are cut off at 1440 px.
- From the code, a failed delete appears in a success-styled notification.
- The page-not-found screen has no styling.

### 3.6 The CSS is hard to change safely

- There are 878 distinct hex colours, 131 font-size declarations, 38 corner radii and 28 distinct media queries.
- Three separate sets of design variables exist, with duplicate map, table and totals implementations.
- `SpatialIntelligence.css` alone is 64 KB. An unused legacy header is still rendered but hidden.
- The main JavaScript bundle is 527 KB (163 KB compressed), above Vite's warning level.

## 4. Backend preservation requirements

V4 is a frontend-only project.

**Do not change:** API paths, request or response shapes, database schemas and migrations, geospatial calculations, tolerances, rounding, status and issue codes, report content, or anything in `aereo/`, `app/` and `alembic/`.

**Rules for the frontend:**

1. **Keep every existing URL.** `aereo/production.py` serves only a fixed list: `/geospatial` and its `intelligence`, `quality`, `compare`, `topology`, `routes` and `guide` sub-pages. A new path would work locally but return 404 on refresh in production. Use query parameters for new view state.
2. **Keep `/assets` and `/samples` in the build output.** Production serves both folders.
3. **Keep the browser storage keys** `token` and `aereo:geospatial:recent:v1`, so that users stay signed in and keep recent analyses.
4. **Keep the tested logic modules** (`.mjs`) and their tests at their current paths. CI runs those tests by exact path.
5. **Show API values as returned.** Format numbers for display only; never recalculate, and always state whether a value is planar or geodesic.
6. **Keep every download** identical in name and content.
7. **Keep the caveats:** partial results, planar versus geodesic, overlapping polygons counted twice in totals, and the limits text.

Loading all assets, instead of the first 10, should use the pagination that the existing API supports. If it needs a backend change, it needs separate approval.

## 5. Visual design research

These findings come from search summaries of the linked pages; not every page was read in full.

| Finding | Source | Use in V4 |
|---|---|---|
| Professional map tools put layers on the left, tools on top, and details in a panel that opens on selection | [Felt interface tour](https://help.felt.com/getting-started/tour-the-interface), [Felt UI update](https://felt.com/blog/ui-upgrades), [ArcGIS app layouts](https://developers.arcgis.com/javascript/latest/creating-app-layouts/) | Map fills the workspace; inspector opens on selection |
| The data table belongs beside the map and follows its filter | [Felt table view](https://help.felt.com/layers/table-view.md) | Shared selection and filtering between map and table |
| On phones, details move to a bottom panel | [SAP Fiori map](https://www.sap.com/design-system/fiori-design-ios/v26-4/patterns/map/usage), [Felt field app](https://help.felt.com/field-app/tour-the-field-app.md) | Bottom sheet with small, half and full heights |
| Map content needs a text alternative and a sensible focus order | [Admiralty design system](https://designsystem.admiralty.co.uk/patterns/find-a-location) | The table stays a complete alternative to the map |
| Survey plats carry a bar scale, north or bearing reference, title information and a legend of line types | [Iowa Code 355.8](https://www.legis.iowa.gov/docs/code/2025/355.8.pdf), [Ohio 4733-37-05](https://codes.ohio.gov/ohio-administrative-code/rule-4733-37-05), [Georgia 180-7-.07](https://www.law.cornell.edu/regulations/georgia/Ga-Comp-R-Regs-R-180-7-.07) | Source for concept A's visual language |
| Pink is the APWA colour for temporary survey markings | [APWA colour code](https://www.apwa.org/wp-content/uploads/Uniform-Color-Code-1.pdf) | Concept A's selection colour |
| Red and green should not carry meaning alone; blue and orange are safer, with line patterns added | [Esri colour-blind maps](https://www.esri.com/about/newsroom/arcuser/design-your-maps-for-color-blind-readability), [NCEAS palettes](https://nceas.ucsb.edu/sites/default/files/2022-06/Colorblind%20Safe%20Color%20Schemes.pdf) | Added is blue with a solid line, removed is orange with a dashed line |
| Public OpenStreetMap tiles are not for heavy use and access can be withdrawn | [OSM tile policy](https://operations.osmfoundation.org/policies/tiles/) | Geometry-only view must look finished; street tiles stay optional |

## 6. Alternative design concepts

All three keep the same URLs, features and API. The hex values are starting points. Each text colour was checked at 4.5:1 or better on its concept's background. Fonts would be self-hosted files, not new packages; licences and equal-width numerals must be confirmed before use.

### Concept A: Survey sheet

The workspace looks like a survey drawing. A title block holds the file name, CRS, projection, feature count and SHA-256, as it would on a printed sheet. This makes the evidence the most memorable part of the product.

| Role | Colour |
|---|---|
| Drafting film (background) | `#EAF0F1` |
| Sheet (panels) | `#FFFFFF` |
| Survey ink (text, boundaries) | `#17324A` |
| Pencil (secondary text) | `#4A6172` |
| Flagging pink (selection only) | `#B8145F` |
| Added / removed | `#1F6FA8` / `#A85200` |

**Type:** [Barlow](https://github.com/jpt/barlow), based on California highway signs and number plates, in normal and semi-condensed widths.

```text
+-----------------------------------------------------------------+
| GeoInsight   Measure  Quality  Compare  Topology  Routes  Guide |
+-----------------------------------------------------------------+
| N                                                               |
| ^            +---------------+                                  |
|              |   Parcel 14   |         map fills the sheet      |
|              +---------------+                                  |
|                                                                 |
| 0 ---- 50 ---- 100 m                +---------------------------+
|                                     | village-north.kml         |
|                                     | EPSG:32643    3 features  |
|                                     | SHA-256 9f2c...     PDF   |
+-------------------------------------+---------------------------+
| ID     Type      Planar        Geodesic      Difference         |
+-----------------------------------------------------------------+
```

- **Strength:** the most distinctive, and specific to surveying.
- **Risk:** it becomes a costume if overdone. No paper textures, stamps or fake signatures, and it must never suggest a certified survey.

### Concept B: Instrument

A dense workspace for repeated professional use, like the software that runs a total station. Data on the left, map in the centre, inspector on the right, table below.

| Role | Colour |
|---|---|
| Housing (background) | `#E6E9E4` |
| Panel | `#FFFFFF` |
| Graphite (text) | `#22302B` |
| Secondary text | `#53625B` |
| Instrument green (selection, actions) | `#0B6B57` |
| Added / removed | `#2F5D9B` / `#8A5A00` |

**Type:** Atkinson Hyperlegible Next, designed so that similar characters are easy to tell apart.

```text
+------------+------------------------------------+---------------+
| Data       |                                    | Parcel 14     |
|  file.kml  |                                    | 10,000.000 m2 |
|            |                map                 | planar        |
| Layers     |                                    | 10,008.005 m2 |
|  [x] Areas |                                    | geodesic      |
|  [x] Lines |                                    | -0.08 %       |
|            +------------------------------------+               |
| Recent     | table, resizable                   | Evidence      |
+------------+------------------------------------+---------------+
```

- **Strength:** the fastest to work in; map, table and details stay visible together.
- **Risk:** intimidating for a first visit, and closest to other GIS tools.

### Concept C: Guided report

Results read as a report. The text runs down one side and the map stays fixed beside it, changing as each finding comes into view.

| Role | Colour |
|---|---|
| Page | `#FFFFFF` |
| Aubergine (text) | `#2B2440` |
| Secondary text | `#625B75` |
| Violet (selection, actions) | `#5B3FA0` |
| Added / removed | `#0F6E84` / `#9A4B00` |

**Type:** Source Serif 4 for findings, Source Sans 3 for controls and data.

```text
+--------------------------------+--------------------------------+
| 5,000 m2 was added and         |                                |
| 5,000 m2 was removed.          |                                |
|                                |       map stays in place       |
| Added to the east              |       and shows the finding    |
| Two parcels extend past ...    |       being read               |
|                                |                                |
| Evidence and downloads         |                                |
+--------------------------------+--------------------------------+
```

- **Strength:** the easiest for reviewers and non-specialists; prints well.
- **Risk:** weak for large files and repeated work; scrolling remains.

### On a phone, for all concepts

The map fills the screen and a bottom sheet holds the content. The sheet has three heights and opens with buttons as well as by dragging. Selecting a feature shows its name and measurement without covering it.

```text
+------------------+     +------------------+
|                  |     |       map        |
|       map        |     +------------------+
|                  |     | Parcel 14        |
|                  |     | 10,000.000 m2    |
+------------------+     | Geodesic  -0.08% |
| Parcel 14        |     | CRS, attributes  |
| 10,000.000 m2    |     | Table  Evidence  |
+------------------+     +------------------+
     small                      half
```

### Comparison and recommendation

| | A: Survey sheet | B: Instrument | C: Guided report |
|---|---|---|---|
| Distinctive look | High | Medium | Medium |
| Large files, repeated work | Medium | High | Low |
| First-time reviewers | High | Medium | High |
| Build effort | Medium | High | Medium |

**Recommendation: A's look on B's layout.** B's arrangement fixes the main problem, because map, table and inspector are visible together. A gives it an identity that no other GIS tool has and puts the evidence where surveyors expect it. The Compare brief can borrow C's plain-language opening sentence.

Light mode only is recommended for V4. A dark theme would double the visual testing. The owner has approved it for the prototypes.

M1 developed these ideas into two prototypes: Concept A joins the survey sheet's look to the instrument layout, and Concept B builds on the guided report. See [`V4_M1_DESIGN_EXPLORATION.md`](V4_M1_DESIGN_EXPLORATION.md).

## 7. Owner approval checkpoints

Work stops at each checkpoint until the owner approves.

| # | Owner receives | Owner decides |
|---|---|---|
| 1 | This roadmap | Visual direction, scope of GeoAsset Tracker, light mode only |
| 2 | Working mock-up of Measure with real sample data, desktop and phone, kept outside the app | Look, fonts, colours, density |
| 3 | Measure built in the app, before and after screenshots | Whether to apply it to the other pages |
| 4 | Compare, Quality, Topology, Routes | Analysis pages and change brief |
| 5 | Guide, supporting pages and GeoAsset Tracker | Wording and remaining pages |
| 6 | Full test results and release candidate | Whether to merge into `main` and deploy |

These always need separate approval: a new dependency, a backend change, a feature removal, a new URL, a different map-tile provider, and any production deployment.

### M1 round 1: rejected

On 28 December 2026 the owner reviewed the desktop and phone screenshots of Concept A (Cartographic Instrument) and Concept B (Spatial Intelligence Studio) and **rejected both visual directions**. A resembles legacy surveying software; B resembles a conventional GIS analytics interface. Both work, but working is not the acceptance criterion.

Reasons given:

- Weak visual identity, branding and product personality
- Ordinary typography and unrefined controls and icons
- Rigid, box-heavy layouts and spreadsheet-like data
- Outdated navigation patterns
- Too little visual hierarchy; too much information without progressive disclosure
- Repeated headings and awkward composition on phones
- Not enough craft in the interactions

The owner asked for two new directions from a fresh foundation, treating GeoInsight as a contemporary, premium spatial intelligence product and not as a digital surveying instrument. Cosmetic changes to A or B are not wanted.

Round 1 is kept unchanged as a checkpoint: commit `3e2c087`, folder `frontend/prototypes/v4-measure`, and [its design document](V4_M1_DESIGN_EXPLORATION.md).

### M1 round 2: Relief approved with refinements

Two new directions, built from a fresh foundation: Field (light) and Relief (dark, 3D terrain). The owner tried both and approved **Relief** as the primary visual direction. Field, both round 1 prototypes and V3 are kept. How to run them, their data and their packages are described in [the prototype README](../frontend/prototypes/v4-direction/README.md).

| Field | Relief |
|---|---|
| ![Field, a selected reservoir on a drawn map](images/v4-round2/field-selected.webp) | ![Relief, a selected reservoir on satellite terrain](images/v4-round2/relief-selected.webp) |

Taste Skill was read but not installed. It adds an automatic hook, which conflicts with keeping unnecessary hooks disabled, and its scripts target marketing pages.

The approved version is commit `ebdde1b` on `design/geoinsight-v4`. To look at it again:

```bash
git worktree add ../relief-approved ebdde1b
```

**Keep:** satellite terrain, the full-screen map, the typography and large measurement, floating controls, the navigation menu, layer controls, feature selection, and the overall identity and flow.

**Refine:**

1. Replace the west to east stems, as the default bottom view, with a compact, collapsible Feature Explorer: real outlines, names, categories, sizes, differences, selected and invalid states, search, filters, previous and next, and a full table. The stems may stay as an optional view if their axes, units and purpose are explained.
2. Show the large measurement in sensible units, with the exact API value within reach. Use the terms Planar and Geodesic. Improve attributes, CRS, evidence and warnings in the details.
3. Work with any uploaded file, not only the samples: areas without prepared imagery, 2D maps, geometry only, weak graphics hardware, reduced motion, phones and large files.

All three were built in the isolated prototype and approved, with four corrections listed below. The stems became an optional chart with axes, units and an explanation. How Relief handles other files and devices, and what is still untested, is in [`V4_RELIEF_SUPPORT.md`](V4_RELIEF_SUPPORT.md).

| A selected feature | A file from elsewhere (generated test data) |
|---|---|
| ![A selected reservoir with the Feature Explorer below](images/v4-relief/selected.webp) | ![Test parcels on live Alpine terrain](images/v4-relief/other-place.webp) |
| ![The full feature table](images/v4-relief/table.webp) | ![Difference by longitude](images/v4-relief/west-to-east.webp) |

### M1 round 2: final corrections to Measure

The owner approved the overall design, terrain, typography, Feature Explorer, navigation and interactions. The version reviewed is commit `d5df0bb` on `design/geoinsight-v4`. To look at it again:

```bash
git worktree add ../relief-explorer d5df0bb
```

| Owner's feedback | Correction |
|---|---|
| Feature colours blend into the imagery, above all the peach built-up areas | New colours with dark outlines, the same on the map and in the Explorer, layers, table and chart. Built-up areas are lavender. Each category also has a pattern or line style, and problems have a warning sign. |
| The street map fails in the hosted preview | The hosted page is not allowed to contact OpenStreetMap. Live streets work in a local browser. The hosted preview now draws streets from the OpenStreetMap data saved with the samples. |
| The vertical lines in the details are unclear | Planar, geodesic, difference and percentage are listed with exact values and one plain sentence. A labelled scale places the feature among others of the same kind, with the lowest and highest. |
| Controls are hard to understand | Map layers, 3D terrain, North up, Fit features, Filter, Sort, Difference chart, Data table and Hide are written on their buttons. |
| Also check clipped categories, long names and map credits | Categories that do not fit move to the Filter menu instead of being cut. Long, Kannada, Hindi, Arabic, Chinese and German names were tested. Credits have a dark backing. |

| | |
|---|---|
| ![The sample file with the new colours](images/v4-relief-final/overview.webp) | ![The measurement comparison](images/v4-relief-final/comparison.webp) |
| ![Live OpenStreetMap in a local browser](images/v4-relief-final/streets-live.webp) | ![Streets drawn from saved data, as in the hosted preview](images/v4-relief-final/streets-hosted.webp) |

![The same corrections on a phone](images/v4-relief-final/phone.webp)

### Measure integrated

**Approved by the owner in the application, commit `d03dbd5`.** This is the checkpoint to return to if M5 has to be undone. Its design is final and is not reopened by M5.

The owner gave final approval to `5a1b9e0`, which stays in the branch history. The prototypes, including Field, are still in `frontend/prototypes/`. V3 is on `main` and in `v3.0.0`.

What changed in the application:

- `frontend/src/relief/` holds the shared foundations: variables and font, map workspace, menus, command menu, facts, sheet, messages and page guard. Its styles apply only while a Relief page is open, so the other pages keep their V3 look.
- `frontend/src/pages/Measure/` replaces the V3 Measure page at the same address.
- No API, calculation, schema or address changed. The [functionality map](V4_FUNCTIONALITY_MAP.md) lists what each part uses.

| | |
|---|---|
| ![Start](images/v4-measure/start.webp) | ![Results](images/v4-measure/overview.webp) |
| ![Measurement details](images/v4-measure/details.webp) | ![Survey Evidence Passport](images/v4-measure/passport.webp) |
| ![Data table](images/v4-measure/table.webp) | ![Difference chart](images/v4-measure/chart.webp) |
| ![A test file in the Alps, on live terrain](images/v4-measure/elsewhere.webp) | |

| Phone | | | |
|---|---|---|---|
| ![Start](images/v4-measure/phone-start.webp) | ![Results](images/v4-measure/phone-overview.webp) | ![Selected](images/v4-measure/phone-selected.webp) | ![Details](images/v4-measure/phone-details.webp) |

**Test results, 28 December 2026**

| Check | Result |
|---|---|
| GeoInsight API tests | 182 passed |
| PostGIS platform tests | 46 passed |
| Frontend unit tests | 48 passed |
| Browser checks on the production build and the real API | 149 passed, in Chromium |
| Lint, clean install and production build | Passed |
| Direct opening and refresh of every GeoInsight address, on the production server | Passed |
| Verified samples in Quality, Compare, Topology and Routes | Ran without errors |
| Known vulnerabilities in production packages | None |

The browser checks are in `frontend/tools/verify-measure.cjs`. They cover KML (Iceland), KMZ (Kenya), a zipped Shapefile in a projected system (Australia), GeoJSON (Brazil, the Alps, the 180° line), 5,000 features, every export, every error state, keyboard use, a phone, missing map services and no WebGL. They need Playwright, which is not a project dependency, and are not yet part of CI.

**Not tested:** Firefox, Safari, real phones and real graphics hardware, because only Chromium with software graphics was available. The Docker image was not built; the same production server was run directly instead.

**Packages added**

| Package | Used for | Licence | Loaded |
|---|---|---|---|
| `maplibre-gl` | Terrain map | BSD-3-Clause | 990 KB (263 KB compressed) and a 505 KB worker, only when a map is shown |
| `@base-ui/react` | Accessible menus, dialogs, sheets | MIT | With Measure |
| `cmdk` | Command menu | MIT | With Measure |
| `@phosphor-icons/react` | Icons | MIT | Only the icons used |

The main bundle went from 527 KB to 334 KB. Measure adds 454 KB (143 KB compressed) when it opens. The saved imagery, heights and streets add about 6 MB to the repository and load only when needed.

`leaflet` and `react-leaflet` are removed since no page uses them. `react-leaflet` had the Hippocratic 2.1 licence, which is not a standard open-source licence.

### Analysis pages integrated

Survey quality, Compare, Topology, and Routes and zones now use the Relief design. Each is its own commit, so each can be undone alone:

| Part | Commit |
|---|---|
| Shared parts | `72f325d` |
| Survey quality | `b730ad0` |
| Compare | `a99ee4a` |
| Topology | `5094ca6` |
| Routes and zones | `005824d` |

The owner accepted the implementation at `dd710f2`, but not yet the look. That commit stays in the history. The corrections follow.

### Checkpoint 4: visual refinement

**Visual direction approved by the owner at commit `ed57288`.** This is the checkpoint to return to if the final refinement has to be undone. Its 16 pictures stay in `docs/images/v4-analysis`.

| Owner's feedback | Correction |
|---|---|
| Topology looks too basic | Thin boundaries, a calmer palette with patterns, and plans drawn to scale from the real outlines. The two parcels are A and B, with the shared area between them. A very thin overlap gets a close-up and a small plan that shows where it is. The map can frame the overlap or both parcels. |
| Overlaps must not suggest an ownership dispute | "These parcel boundaries overlap by 1.08 ha", with the server's exact value below. The page says that this is about geometry only. |
| Blurred imagery at high zoom | In the analysis pages the imagery fades out as the map zooms in. Roads and buildings stay on a plain ground. |
| Warning signs make Survey quality chaotic | Nearby findings are gathered into one numbered sign. Choosing it moves closer and lists exactly those findings. A switch leaves only features with findings, a key counts each kind, and every finding stays in the list. |
| The file-order strip is unclear | It is now titled "Where in the file the findings are", has record numbers, and names the records under the pointer. |
| "Cannot be used" is too broad | See the terms below. |
| Terrain under test polygons looks awkward | All four pages open from above, with a scale. Terrain is one button away. Measure still opens in 3D. |
| Compare, and Routes and zones | Same review: calmer colours, "area" and "outlines" instead of ground gained or lost, and a readable top bar. Compare keeps its overlap bar and linked maps. Routes keeps its lines to scale. |
| Better examples | "Open the example" loads real places near Nugu. The page says which parts are invented. "Check with known values" keeps the V3 samples. |

**Terms, each decided by the server's answer**

| Term | Server's answer |
|---|---|
| Invalid geometry | An error with the code `INVALID_GEOMETRY` |
| Measurement unavailable | Any other error, for example empty geometry or a failed transformation |
| Non-measurable type | `UNSUPPORTED_GEOMETRY`: mixed geometry, drawn but not measured |
| Needs review | A measured feature with a warning. Its value is shown. |
| No findings | No issue was returned for the feature |
| Measured, Position only, Not measured | The counts `measured`, `not_applicable` and `failed` |

| Survey quality | Topology |
|---|---|
| ![Survey quality](images/v4-analysis/quality-1-overview.webp) | ![Topology](images/v4-analysis/topology-1-overview.webp) |
| ![A group of findings opened](images/v4-analysis/quality-2-group-opened.webp) | ![One overlap](images/v4-analysis/topology-2-overlap.webp) |
| ![One finding](images/v4-analysis/quality-3-finding.webp) | ![A thin overlap with its close-up](images/v4-analysis/topology-3-thin-overlap.webp) |
| **Compare** | **Routes and zones** |
| ![Compare](images/v4-analysis/compare-1-overview.webp) | ![Routes and zones](images/v4-analysis/routes-1-overview.webp) |
| ![The removed area](images/v4-analysis/compare-2-removed-area.webp) | ![One route](images/v4-analysis/routes-2-route.webp) |
| ![Side by side](images/v4-analysis/compare-3-side-by-side.webp) | ![One crossing](images/v4-analysis/routes-3-crossing.webp) |

| Phone | | | |
|---|---|---|---|
| ![Survey quality](images/v4-analysis/quality-4-phone.webp) | ![Topology](images/v4-analysis/topology-4-phone.webp) | ![Compare](images/v4-analysis/compare-4-phone.webp) | ![Routes and zones](images/v4-analysis/routes-4-phone.webp) |

**What is real in the examples**

They are in `frontend/public/samples/examples`, built by `frontend/tools/make-examples.py`. Every invented or changed feature says so in its `note` attribute. Map data: Overture Maps and OpenStreetMap contributors, ODbL.

| Example | Real | Invented |
|---|---|---|
| Survey quality | 834 records from Hura, mostly buildings and roads | 46 outlines damaged on purpose, and a few test records |
| Topology | The place | All 25 fields and the site boundary. They are not land records. |
| Compare | The first reservoir outline | The second outline, so the change did not happen |
| Routes and zones | Six roads and Bandipur National Park | The buffer around the reservoir |

The generated files with extreme cases stay in the automated checks.

**Checked on the production build, 28 December 2026**

| Check | Result |
|---|---|
| Backend tests | 182 passed |
| PostGIS tests | 46 passed |
| Frontend unit tests | 56 passed |
| Browser checks of the analysis pages (`frontend/tools/verify-analysis.cjs`) | 201 passed, 39 of them new |
| Browser checks of Measure (`frontend/tools/verify-measure.cjs`) | 149 passed. One failed on the first run because the check read the page too early; the check now waits, and passed three times. |
| Measure compared with pictures from before this work | 13 of 14 identical, one differs only in text smoothing |
| Lint and production build | Passed |

The browser checks compare the counts and numbers shown with the server's answers, and the downloads with the V3 files. No backend file changed. In Measure, only one shared sentence about outlines that cross themselves was reworded.

**Limits**

- Only Chromium was tested. Firefox, Safari, real phones, a real graphics card and the Docker image were not.
- Compare looks at outlines only. Imagery is background and is never compared.
- Topology finds gaps only against a boundary file.
- A failed feature has no outline in the server's answer. It has a sign on the map only if the server's message names a position. Otherwise only the list shows it, and the page says how many.
- A route's crossings are drawn in order from the returned shapes. If that picture would differ from the server's length by more than 2% of the route, only shares are drawn.
- The limits of the server stay: 250 features per file, 120 parcels or routes, and 150 route crossings. The pages explain them when they are reached.

### Final refinement

The owner approved the direction and asked for a last pass over the whole application. It is not a redesign, and it adds no features that the server does not support.

**Kept:** the full-screen map, the dark look and type, the colours and patterns, routes drawn to scale with their zone crossings, the area breakdown, the side-by-side maps, the finding groups and signs, the small overlap plans, the detail panels, the server's own values, and the notes about invented examples.

| Area | Owner's request |
|---|---|
| Whole application | A compact workspace switcher that shows the current workspace. Easier choice of files. Smaller map controls. Panels that scroll on their own, can be collapsed and, where useful, resized without covering the map or its credits. |
| Routes | See more rows, the selected route and the crossings clearly. Map and panel stay in step. Better framing, moving between routes, and phone layout. |
| Compare | Linked maps verified, smoother change of view, clear units, percentage bases, and rounded or exact values. |
| Survey quality | Easier to scan. Clear counts, categories, active filters and records. Less text at once. Readable technical messages and record strip. Phone filters checked. |
| Topology | Clearer categories, selected item, measurements and scrolling. The way of working stays. |
| Review | Every other screen and state looked at, and every V3 feature confirmed. |
| Verification | 1534 × 729, 1366 × 768 and 390 × 844, all suites, and the cause of the blank map in an earlier picture. |

**Done in `9a6f576`, approved by the owner at `c6b5786`.** The approved state before it is `ed57288`, and its 16 pictures stay in [`v4-analysis`](images/v4-analysis). The new pictures are in [`v4-final`](images/v4-final/README.md).

| Area | What changed |
|---|---|
| Finding a workspace | Start pages show all five in a row. With files open, a button names the current one and opens the list. Compare and Routes have shorter names. |
| Files | Each file button shows its role and name. Its menu lists the formats, the size limit and recent files, and marks the one that is open. |
| Map controls | One narrow bar of signs instead of labelled buttons. Each has a name for screen readers and an explanation on hover and on keyboard focus. |
| Panels | They scroll on their own, fold to one line with P, and can be resized by dragging or with the arrow keys. The browser remembers the size. The table can be resized too. The credit always stays visible. |
| Routes | "2 more routes below" when rows are hidden. The selected route is outlined and lists its crossings as buttons. Map and list select, highlight and scroll together. Arrow keys step through routes, or through crossings when one is open. |
| Compare | Linked maps keep the same place whichever is moved. Changing the view or folding the panel keeps a place chosen by hand. The page states what percentages are shares of, and which figures are rounded. |
| Survey quality | One row of filters with counts, and a line that says what a filter leaves. Reason and position are set apart from the sentence, and the server's own text is one press away. Groups show ten records first. Totals are folded. |
| Topology | "Overlap 1 of 12" with next and previous. Coming back, the list is where it was and marks the last item. Square metres stand beside hectares. |

**Faults found by looking at every screen, and corrected.** Some were there before this pass.

- On a phone the layers list was cut off at the left, the loading line was wider than the screen, and Export had no name for screen readers.
- The list of workspaces used the browser's blue, underlined links.
- Shading drew long streaks outside the saved heights.
- On a window of 1024 × 700 the credit lay under a panel or under the map controls.

**The blank map in an earlier picture** was caused by taking many pictures at once, not by a fault in the page. The test opened Compare, chose Before and after, and watched both maps.

| Test | Both maps drawn after | Lost graphics contexts, errors |
|---|---|---|
| One page, normal size | 4 s | None |
| One page, double resolution | 5 s | None |
| One page, processor slowed four times | 7 s | None |
| Four pages at once | 6 to 12 s | None |
| Eight pages at once, double resolution (as when the picture was taken) | 19 to 25 s | None |

Every map was drawn in the end. These times include taking the picture, and this machine draws without a graphics card, so a visitor's computer should be faster; that was not measured. During the wait the map was an empty surface with no explanation. It now says "Drawing the map…" after half a second.

**Results on the production build:** analysis pages 354 browser checks, Measure 156, frontend unit tests 58, backend 182, PostGIS 46, all passing. ESLint and the build are clean. The backend, the database schema and the API are unchanged. What V3 could do is compared in the [functionality map](V4_FUNCTIONALITY_MAP.md#v3-features-and-where-they-are-now).

**Still open at that time:** the Guide kept its V3 look until M6. Tests ran in Chromium only, not Firefox or Safari, and with a software renderer, not a graphics card. Outside the two saved areas, satellite pictures need a map service (see [Measure integrated](#measure-integrated)). The main script is larger than 500 kB; splitting it belongs to M8.

### Guide and release (M6 to M8)

**M6, the guide (`e2ea467`).** One reading page with 13 sections and a list of contents that follows the reader. Real screenshots of the five workspaces, two diagrams of planar and geodesic measurement drawn from the UTM formula and server results, five checks with known answers, and 12 questions with search and topics. The page-not-found screen has the same design. `frontend/tools/verify-guide.cjs` measures every stated value again through the API and reads the stated limits from the server's source, so the guide cannot drift from the code unnoticed.

**M7, all assets (`1f15122`).** The asset list asked for one page of 10. It now reads every page through the existing pagination. Tested with up to 257 assets in unit tests, and with 113 assets against the real API and PostGIS. The other faults in [3.5](#35-geoasset-tracker-faults) belong to the redesign, which waits.

**M8, clean-up (`5d3417a`).**

| | Before (`c6b5786`) | After |
|---|---:|---:|
| JavaScript that every page needs | 335 kB (107 kB gzip) | 241 kB (76 kB gzip) |
| Measure, all JavaScript with the map | 1,817 kB | 1,726 kB |
| Survey quality, the same | 1,775 kB | 1,686 kB |
| Compare, the same | 1,774 kB | 1,685 kB |
| Measure, CSS | 135 kB | 118 kB |
| Largest file apart from the map library | 361 kB | 233 kB |
| Map library (MapLibre) and its worker | 990 and 505 kB | 988 and 505 kB |
| Distinct colours in the CSS of GeoInsight | 92 | 36, of which 35 are named variables |
| Start page: heading visible | 1.51 s | 1.51 s |
| Survey quality: heading visible | 1.60 s | 1.51 s |
| Compare: heading visible | 1.57 s | 1.50 s |
| Guide: heading visible | 0.98 s | 1.01 s |

Times are the median of three loads with an empty cache, 10 Mbit/s, 40 ms delay and a processor slowed four times. Differences below about 0.1 s are within the variation of this test, so the gain is less code, not a visibly faster start. The guide loads more code than before (473 kB, was 364 kB) because it now has the same menu as the workspaces.

- **The file above 500 kB** is MapLibre. It is published as one module and cannot be divided. It loads only when a map is drawn, never with the guide. The build warning is therefore set to 1,000 kB, and `npm run size` checks 500 kB for every other file.
- **Compression.** The sizes sent are the uncompressed ones, because the application's server does not compress. A hosting service usually does. Turning it on in the server would be a backend change and was not made.
- **When parts are missing**, checked by the group `loading`: a slow page says that it is loading; a page that does not arrive offers to reload; without the map library the shapes are drawn as a picture with all values; with no map service at all, the saved areas keep their imagery and terrain.
- **Faults in the test tools** were corrected. An upload helper could press a menu entry later than intended, and some checks waited for a fixed time instead of for the page.

**Faults found while testing other browsers and widths (`2e07b81`, `d3c8066`).** All were there before, and all are corrected and covered by checks.

| Fault | Where |
|---|---|
| The divider jumped to the left edge when it was released | Compare, WebKit |
| The first click on an overlap or parcel after scrolling could be lost | Topology, WebKit |
| "Reload the page" did not bring back a page whose code had not arrived | Every page, WebKit |
| "Compare" and "Export" were squeezed and cut off between 768 and 900 pixels | Compare |
| The file button lay under Search on a 320 pixel phone | Survey quality |
| The search button showed the Mac sign ⌘K on every computer. It now says Ctrl K outside a Mac. | Every workspace |

**Results** are in the [README](../README.md#test-results).

**Section 9, item by item**

| Requirement | State |
|---|---|
| Existing tests, lint, build | Passed |
| Chromium, desktop and phone | Passed |
| Firefox 155 | Passed, all 619 browser checks |
| WebKit 26.6, the engine of Safari | Every one of the 619 browser checks passes. In full runs without a graphics card, five checks failed in the first run and three others in the second. They passed when repeated: most had read the page before it was drawn, which is corrected, and once the browser itself crashed. Safari is pending: it needs a Mac or an iPhone. |
| A real phone | Pending. It needs the owner's device. |
| Docker image, every public address opened and refreshed | Passed. Results are also kept in a new container. |
| Verified samples 5 of 5, 6 of 6, 2 of 2, 5 of 5; the 100 m square | Passed |
| 13 downloads with V3 names and contents | Passed |
| Loading, empty, partial, invalid, too large, rate limited and busy states | Passed |
| 5,000 features, the largest accepted file | Passed |
| Visual and accessibility targets, 320 to 1920 pixels | Passed |

### Release and repository separation

**Approved by the owner on 29 December 2026.** The split was tried in throwaway copies first: without the other's code and packages, GeoInsight passed its 182 backend and 58 frontend tests, and GeoAsset Tracker its 46 and 5. No page or backend module is used by both. The combined repository becomes two portfolio projects:

| | GeoInsight | GeoAsset Tracker |
|---|---|---|
| Repository | This one, now called [`GeoInsight`](https://github.com/dhanushgowdars/GeoInsight). Keeps its history, tags and pull requests. | New: `GeoAsset-Tracker-Platform`, private at the moment. Starts with the original Tracker commits up to `48b34e7`; later Tracker changes are brought over. |
| Backend | `aereo/`, `app/services/geospatial/` (path unchanged) | The rest of `app/`, `alembic/` |
| Frontend | Five workspaces, guide, `relief/`, prototypes, browser checks | Login, dashboard, assets, map, settings |
| Tests | `aereo_tests/` | `tests/` |
| Docker and CI | `aereo/Dockerfile`; backend and frontend jobs | PostGIS compose file, own image; PostGIS and frontend jobs |

| Step | Who | State |
|---|---|---|
| R1. Clean up pull request 4: assistant files, notices, branding, deployment guide | Claude | Done |
| R2. Walk through V4, merge pull request 4 with a **merge commit** | Owner | Merged 29 December 2026 as `e0e117e` |
| R3. Check `main`, tag it `v4.0.0`: the last combined version | Claude, owner | Done: `v4.0.0` is `e0e117e`, the same files as the tested `4e652ea` |
| R4. Create the Tracker repository | Owner | Done: [`GeoAsset-Tracker-Platform`](https://github.com/dhanushgowdars/GeoAsset-Tracker-Platform) |
| R5. Push the Tracker, CI passes there | Claude | Done: `a376566`, 51 backend and 5 frontend tests |
| R6. Second pull request that removes the Tracker from this repository. Not before R5 is verified. | Claude, owner | Merged 29 December 2026 as `9165fbd`. CI passes on `main`. |
| R7. Rename this repository, then update links and commands | Owner, then Claude | Done |
| R8. New services with addresses of their own ([GeoInsight](DEPLOYMENT_PLAN.md)) | Claude, then owner | Plan approved and built. Not deployed: the owner creates the services after the merge. |

**Going back.** Reverting the merge `9165fbd` brings the Tracker back, and `v4.0.0` always has everything. No step touches a database.

**Authorization in the Tracker.** Its original API had five gaps in who may read what. They and their correction are recorded in `docs/KNOWN_ISSUES.md` of its repository. GeoInsight does not contain that code.

**Development of GeoInsight is complete.**

**Decided as well.** The Tracker is not redesigned. The old Render service stays as it is; automatic deployment is off there. Internal names such as `aereo/` stay.

### Start pages that show their purpose (M9)

**Problem, reported by the owner on the public site.** The five start pages differ only in their text. Each shows the same view of the Nugu reservoir from the same camera, with nothing drawn on it.

**Plan.** Each start page shows the result of its own example, drawn on the piece of land it belongs to, in the colours, patterns and signs that the workspace uses for real results.

| Page | Where the camera is | What is drawn | Values shown |
|---|---|---|---|
| Measure | Reservoir and canals, in relief, natural colours | Outline of the reservoir, tanks, canals | Areas and lengths of named features |
| Compare | The reservoir from above, quiet imagery | Earlier and later outline; removed, unchanged and added area | Area of each |
| Routes | Edge of Bandipur National Park, forest | Zones as areas; roads pale outside a zone and coral inside | Length inside each zone |
| Survey quality | A village, close, on a plan of its buildings and roads | All buildings; damaged ones with their signs, one enlarged | Number of findings by kind |
| Topology | Fields, close, plain ground | Parcels, overlaps, uncovered and outside areas | Sizes of the overlap and the gaps |

**Rules.**

- Shapes and values come from the sample files and from the results saved by the server. A script prepares them; nothing is typed by hand or drawn from imagination.
- Invented parts are called invented on the picture.
- The picture is decoration with meaning: it never covers text or controls, loads after them, and does not call the API.
- Without WebGL the same shapes appear as a plain drawing. Before, those visitors saw an empty page.
- Not changed: the design, texts, workspaces with a file open, saved examples, credits, the backend and the hosting.

**Order of work.** One shared part first (camera, drawing, labels, plain drawing, phone layout), then one agent for each of the five pictures, then a check of all of them together.

**Checks.** A new browser check of the start pages; the existing start, phone and fallback checks; screenshots at desktop and phone sizes; unit tests, lint, build and CI. The backend suite and the other browsers are not repeated.

**Result.**

- Before and after: [desktop](images/v4-start/) for each page, and all five on a phone [before](images/v4-start/phone-before.webp) and [after](images/v4-start/phone-after.webp).
- [`make_start_scenes.py`](../frontend/tools/make_start_scenes.py) copies shapes and values from the samples and saved results. CI fails if they no longer match.
- [`verify-starts.cjs`](../frontend/tools/verify-starts.cjs) checks all five pages at four sizes: labels touch nothing, every measured value is one the server saved, what is invented is named, no API call, a drawing without WebGL, and a working page if the shapes do not load.
- Survey quality shows the damaged outlines close enough to see the fault, with the number of damaged outlines. It does not list all kinds of finding, as planned at first.
- On very small phones and phones held sideways there is no room for the picture. It lies faintly behind the text, without labels. The headline no longer runs under the top bar there, which it did before.
- Phones show at most two labels. The drawing without WebGL has none.

## 8. Implementation milestones

Each milestone is a separate set of commits, passes all tests, and leaves the app usable.

| Milestone | Work | Done when | Checkpoint |
|---|---|---|---|
| M0. Preparation | Tools, dev-server patch, baseline, roadmap | This branch is reviewed | 1 |
| M1. Mock-up (**done**, `5a1b9e0` approved) | Two new visual directions for the primary workspace | One is approved | 2 |
| M2. Foundations (**done**) | One set of design variables, fonts, buttons, fields, dialogs, tables, notifications; automated browser checks | Existing pages still work | |
| M3. Workspace shell (**done**) | Navigation, map area, side panels, table, phone bottom sheet | Shell works at all test sizes | |
| M4. Measure (**done**, `d03dbd5` approved) | Upload, results, evidence, inspector, planar and geodesic comparison, recent files | Every item in 1.1 passes | 3 |
| M5. Analysis pages (**done**, approved with the final refinement at `c6b5786`) | M5.0 shared parts, M5.1 Quality, M5.2 Compare, M5.3 Topology, M5.4 Routes and zones | Every item in 1.2 passes; samples match | 4 |
| M6. Guide and supporting pages (**done**, `e2ea467`) | Shorter guide, page not found, wording | Every item in 1.3 passes | |
| M7. GeoAsset Tracker (all assets loaded: **done**, `1f15122`; the redesign was dropped) | Shared design, all assets loaded, dialogs, error notification | Every item in 1.4 passes | 5 |
| M8. Clean-up and release (**done**, `5d3417a`) | Remove unused CSS, split the main bundle, update README images | Section 9 passes in full | 6 |
| M9. Start pages (**done**, waiting for the owner's approval) | A picture of its own purpose for each of the five start pages, see [above](#start-pages-that-show-their-purpose-m9) | The five are told apart at a glance, at desktop and phone size | 7 |

The redesign in M7 was dropped with the decision to [separate the repositories](#release-and-repository-separation). The 10-asset fault in [3.5](#35-geoasset-tracker-faults) was corrected separately in `1f15122`.

### Plan for the remaining pages

Every page uses the same foundations: map, menus, command menu, details panel, messages and phone sheets. Each has its own layout, because each answers a different question. All of them use only the endpoints in [1.5](#15-api-dependencies).

| Step | Page | The question | Workflow and layout |
|---|---|---|---|
| 1 | Survey quality | What must be fixed before this survey is used? | One file. A list of findings, most serious first, beside the map. Choosing one flies to the feature and shows the cause and the affected value. CSV, GeoJSON and JSON exports. |
| 2 | Compare | What changed between two surveys? | Two named slots, earlier and later. The map shows added, removed and unchanged areas, with a switch between before, after and change. The change brief leads, followed by totals and coverage advisories. |
| 3 | Topology | Where do parcels overlap or leave gaps? | One file and an optional boundary. A list of overlapping pairs; choosing one isolates both parcels and their overlap. Uncovered and outside areas appear when there is a boundary. |
| 4 | Routes and zones | How much of each route is inside a restricted zone? | Routes and zones as two slots. Each route is drawn as a line divided into inside and outside lengths, linked to the map. |
| 5 | Guide | How do I use this, and can I trust it? | A reading page. Shorter text, searchable questions, methods and limits, and links that open the right tool. No map workspace. |
| 6 | GeoAsset Tracker | What do we own, and where is it? | Behind login. Asset list and map together, forms in a panel, clear delete confirmation. All existing asset, user and role rules stay. |

Shared work for steps 1 to 4 comes first: a file slot that takes an upload or a recent file of the right shape, a run and result state, and a result list linked to the map. The page with one file is first because it tests this with the least risk. `SpatialIntelligence.jsx` was removed after all four pages had moved. It stays in `main` and in the history; its tested logic modules are still here and in use.

**M5 in detail.** Each part is its own commit, so each can be undone alone. Checkpoint 4 covers all four pages together, so there is no owner stop between them.

| Part | State | What is special to it | What the API does not supply, so the page does not claim it |
|---|---|---|---|
| M5.0 Shared parts | Done | Map controls, messages, file slots, data table and saving, taken out of Measure without changing how Measure looks | |
| M5.1 Survey quality | Done | Findings grouped by cause in a panel on the left. Nearby findings share one sign on the map. A strip shows where in the file the findings are. | No quality score and no repair. A failed feature has no geometry; its position is shown only when the server's message contains one. |
| M5.2 Compare | Done | Three map views: change, before and after with a divider, and side by side with linked movement. One bar shows how the earlier and later footprints overlap, to scale. | Footprints only. No matching of individual parcels or attributes, and no comparison of images. |
| M5.3 Topology | Done | A contact sheet of overlaps drawn from their real outlines. Choosing one shows both parcels and the shared area on a plan to scale, and choosing a parcel lists its overlaps. | Gaps are found only against a boundary file. At most 120 polygons, and details for the first 150 pairs. |
| M5.4 Routes and zones | Done | Each route is a line to scale, with the parts inside zones marked in order along it and linked to the map. | Only lengths per route and zone. No direction, travel time, traffic or better route. |

All four run as soon as the needed files are chosen, keep the last result while a new one is prepared, and share the recent files with Measure.

Each step finishes when its items in section 1 work, its verified sample gives the same values, its downloads are unchanged, and it has browser checks for desktop and phone. For the Tracker, the 10-asset fault is corrected first, and figures appear only where the API supplies them.

## 9. Browser testing and visual acceptance criteria

### Tests for every milestone

- All 276 existing tests pass, and lint and the production build succeed.
- The same journey as the baseline runs in Chromium on desktop and phone, with no uncaught page errors.
- Firefox and WebKit are added from M4, plus one check on a real phone before release.
- The production Docker image is tested by opening and refreshing each public URL.

### Behaviour

- Verified samples match in full: Quality 5 of 5, Compare 6 of 6, Topology 2 of 2, Routes 5 of 5.
- The 100 m square shows 10,000 m² planar and 10,008.005 m² geodesic, a difference of −8.005 m² (−0.08%).
- All 13 baseline downloads work and keep their names and content.
- Loading, empty, partial, invalid file, too large, rate limited and server busy each have a clear state and next step.
- 120 features stay responsive; the largest accepted file is also tried.

### Visual and accessibility targets

| Check | V3 | V4 target |
|---|---|---|
| Map visible after results, 1440 × 900 | No, starts at 1,780 px | Yes, without scrolling |
| Map visible after results, phone | No, starts at 3,464 px | Yes, without scrolling |
| Map, table and inspector together on desktop | No | Yes, from 1280 px wide |
| Smallest text | 8–9 px | 12 px; 16 px in phone inputs |
| Low-contrast text styles on Measure | 13 | 0 (4.5:1 body, 3:1 large text and controls) |
| Phone controls under 44 px high | 24 of 33 | 0, except links within text |
| Colour as the only signal | Yes, in places | Never |
| Distinct colours in CSS | 878 | At most 40, all named variables |
| Sideways page scrolling, 320–1920 px | None | None |
| Main JavaScript bundle | 527 KB | Under 500 KB (now 241 KB) |

Also required: full keyboard use with visible focus, Escape closes dialogs and returns focus, reduced motion respected, and 200% zoom usable.

Screenshots are compared with the approved mock-up at 360, 768, 1280, 1440 and 1920 px. The owner makes the final visual decision.

## 10. Rollback strategy

- **V3 stays untouched.** `main` and the `v3.0.0` tag do not change during V4 work. The tag is never moved.
- **Each milestone can be undone.** Commits are grouped by milestone and tagged, for example `v4-m4`. Undo with `git revert`, not by rewriting history.
- **Dependency patches are separate.** Commit `5502bc0` updates only the dev-server packages and can be kept or reverted on its own.
- **No data to roll back.** V4 changes no database, API or stored browser format, so V3 and V4 can read the same data.
- **Before release:** build and keep a V3 Docker image, record the current production deployment, and check whether the host deploys automatically when `main` changes.
- **After release:** redeploy the V3 image or `v3.0.0` if uploads, measurements, downloads or page refreshes fail. Then revert the merge on `main`.

## 11. Development environment

### Design tools

The design work used Impeccable 4.13.21, Emil Kowalski's design skills, Anthropic's Frontend Design plugin and Playwright CLI 0.1.27. Their files are personal tools for a coding assistant, so they were removed from the repository before the release.

### Run locally

GeoInsight API, in its own terminal (uses local SQLite under `.aereo/`):

```bash
python -m uvicorn aereo.api:app --host 127.0.0.1 --port 18130
```

Frontend, in its own terminal:

```bash
cd frontend
npm ci
npm run dev -- --host localhost --port 5173 --strictPort
```

Measure and the analysis pages need only the GeoInsight API and the frontend. To try the production build on one address instead:

```bash
(cd frontend && npm ci && npm run build)
AEREO_FRONTEND_DIR="$PWD/frontend/dist" python -m uvicorn aereo.production:create_production_app --factory --host 127.0.0.1 --port 8000
```

Then open `http://127.0.0.1:8000`.

Open `http://localhost:5173/geospatial`.

### Known security notices

`npm audit` went from seven notices to five. The remaining five (one high, four moderate) come from ESLint, which runs only when checking code. They are not in the dev server or the built app. Production dependencies have none.
