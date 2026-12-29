# Testing evidence

What was tested, when, and with which result. What was not tested is listed as well.

**Contents:** [Summary](#summary) · [Live site](#live-site) · [Known answers](#known-answers) · [Backend](#backend) · [Browsers](#browsers) · [Performance](#performance) · [Not tested](#not-tested) · [Run the tests](#run-the-tests)

## Summary

Run on 29 December 2026 with the production build.

| Suite | Result |
|---|---|
| API and geometry, `pytest` | 209 passed |
| Page logic, `node --test` | 68 passed |
| Measure in Chromium, Firefox and WebKit | 163 passed in each |
| Compare, Routes, Survey quality, Topology in the same three | 382 passed in each |
| Guide in the same three, including every number it states | 74 passed in each |
| Website and API apart, with a sleeping, busy and failing server, Chromium | 65 passed |
| Start pages at four sizes, Chromium | passed |
| ESLint, production build, size of each JavaScript file | passed |
| Docker image: built, every page opened and refreshed, results kept in a new container | passed |

**What ran on which version.** The three-browser runs were made with V4.0.0, before the start pages received their pictures. That change touches only the start pages. For it, the start pages and the related groups of the older suites were run again in Chromium: starting, examples, fallback without WebGL, loading, phones and the public arrangement. The backend has not changed since its 209 tests.

GitHub Actions runs the backend tests, the page logic, ESLint and the production build for every pull request and on `main`. It also calculates every saved example again and compares it with the stored one, and checks that the start pages show those results. The browser suites are run by hand.

## Live site

Checked on 29 December 2026 against [geoinsight-app.vercel.app](https://geoinsight-app.vercel.app) and [geoinsight-app.onrender.com](https://geoinsight-app.onrender.com/docs), after the start pages were merged as `dde2df9`. Real requests, in Chromium and with `curl`, without a prepared or imitated answer.

| What | Result |
|---|---|
| **100 m square, uploaded to the live API** | **10,000.0 m² planar** on EPSG:32643, perimeter 400.0 m, 10,008.004802 m² geodesic |
| Seven page addresses, opened directly and reloaded; menu and Back | Passed. Unknown addresses give 404. |
| Saved examples in all five workspaces, desktop and an emulated iPhone 13 | Opened, marked as saved, no sideways scrolling on the phone |
| **Calculate live** for the four analysis examples | The headline result equals the saved one in each |
| **Check with known values** | Quality 5 of 5, Compare 6 of 6, Topology 2 of 2, Routes 5 of 5 |
| Own files uploaded in all five workspaces | Correct results |
| KML, KMZ, GeoJSON and zipped Shapefile through the API | All read. The reservoir measures 9,827,820.32699 m², as stored in the tests. |
| Exports | Measure: CSV, GeoJSON, PDF and verification record. All ten files of the analyses. |
| Refusals | Text file 415, 12 MB file 413, unknown ID 404 |
| Access from other websites | Refused. Only the website's own address is allowed. |
| API description | Identical to the code on `main` |
| Two uploads at once | One waited while the server was busy (503), was sent again by the page, and succeeded |
| Maps of Measure, Compare and Topology | Drawn with imagery, shapes and credits |
| Script errors | None in the runs that recorded them |

**Times seen that day.** A sleeping server answered 502 at first and was healthy about 19 seconds later. Awake, the 100 m square took 0.5 s with the transfer, the Nugu file 1.2 s, and the village survey of 834 features 9.5 s. These are single observations.

Not repeated on the live site: a second visit after a long pause, a file near the size limit, other browsers, and a real phone.

## Known answers

The strongest tests compare with values that do not come from GeoInsight.

| What | Known from | Tolerance |
|---|---|---|
| Area of nine rectangles in latitude and longitude, from 0.01° to 10° | Exact formula on the ellipsoid | Geodesic within 0.0001%; results in [accuracy](SPATIAL_ALGORITHMS.md#accuracy) |
| Length of a line of 54,972.271 m, one degree of the equator, equator to pole | Published values and formula | 2 mm |
| 100 m square in EPSG:32643 | 10,000 m² by construction | 0.05 m² |
| Two squares half apart | 5,000 m² added, removed and unchanged | 0.08 m² |
| Two overlapping parcels | 5,000 m² shared | 0.08 m² |
| Route of 140 m through a zone | 40 m inside, 100 m outside | 0.1 m |

The last four can be repeated on the site with [Check with known values](DEMONSTRATION.md#check-the-arithmetic).

## Backend

The 209 tests in [`aereo_tests/`](../aereo_tests/) cover:

| Subject | Examples |
|---|---|
| Reading files | All four formats, attributes, mixed geometry, missing parts, damaged features beside good ones |
| Hostile files | Paths that leave an archive, ZIP bombs, XML entities, too many features, wrong types |
| Measuring | UTM, equal-area and equidistant grids, holes, several parts, the 180° meridian, missing coordinate systems |
| Analyses | Known overlays, repeated IDs, partial files, limits, areas that are too large |
| Reports | CSV columns, formulas in text, PDF content, verification record |
| Overload | Rate limit, places for uploads and analyses, recovery afterwards |
| Service | Cache and ETags, request IDs, logs without file IDs, access from other websites, deleting old results |

## Browsers

The suites in [`frontend/tools/`](../frontend/tools/) open the built application with Playwright and use it against the real API: they upload files, select shapes, drag the divider, export, and compare what is on the screen with the API's answer.

- Widths from 320 to 1920 pixels, and emulated phones.
- Every file format and all 13 downloads.
- Refused files, a lost connection, a full server, missing map services, no WebGL.
- Keyboard use, contrast and text size.

In WebKit without a graphics card, some checks passed only when repeated: five in the first complete run and three others in the second. Most had read the page before it was drawn, which was corrected in the test. Once the browser crashed.

## Performance

These are measurements on one computer. They describe what was measured and promise nothing for another server.

**Calculations with the limits of the free server** (512 MB, 0.1 processor), in Docker, 29 December 2026:

| Action | Time |
|---|---:|
| 100 m square, zipped Shapefile | 0.2 s |
| Nugu command area, 56 features | 1 s |
| Village survey, 834 features, 248 KB | 12 s |
| 2,000 areas, 2.9 MB | 41 s |
| 5,000 areas, 7.2 MB | 100 s |
| Compare, Topology and Routes examples | 0.3 s or less each |

The highest memory use was 193 MB in this test, and 260 MB in an earlier test with 9.6 MB.

**Loading pages**, empty cache, 10 Mbit/s, 40 ms delay, processor slowed four times, median of three, V4.0.0:

| Page | Heading visible after |
|---|---:|
| Guide | 1.0 s |
| Measure, Compare, Survey quality | 1.5 s |

JavaScript that every page needed went from 335 kB to 241 kB during V4. The map library is another 988 kB, and its worker 505 kB. They load only with a map.

**Repeated reads**, V2, local SQLite, two simulated users, October 2026: the small cache lowered the mean time from 144 to 15 ms and the 95th percentile from 300 to 60 ms, in 62 and 72 requests. This shows that the cache works. It is not a load test. Details are in the [V2 record](history/GEOINSIGHT_V2_VERIFICATION.md).

## Not tested

- Safari itself, and real phones. WebKit is the engine of Safari, but not the same program.
- Many visitors at the same time.
- Security, by someone else.
- Agreement with a field survey. GeoInsight checks calculations, not surveys.

## Run the tests

Install as described under [Run it](../README.md#run-it). Then, in the repository folder:

```bash
python -m pytest aereo_tests -q
```

```bash
python -m benchmarks.v3.spatial_accuracy
```

In `frontend/`:

```bash
node --test src/pages/*/*.test.mjs src/services/*.test.mjs
```

```bash
npm run lint && npm run build && npm run size
```

The browser suites need [Playwright](https://playwright.dev) and a running application:

```bash
node tools/verify-analysis.cjs http://localhost:18140
```

| Suite | Covers |
|---|---|
| `verify-measure.cjs` | Measure |
| `verify-analysis.cjs` | Compare, Routes, Survey quality, Topology |
| `verify-guide.cjs` | Guide and page not found |
| `verify-starts.cjs` | Start pages |
| `verify-public.cjs` | Website and API apart, with a server that sleeps |
