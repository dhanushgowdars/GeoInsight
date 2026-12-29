# Relief with any file, on any device

This page describes the integrated Measure page. Relief's satellite terrain is prepared for two sample areas only. This page records how the workspace behaves everywhere else, what was tested, and what is still open. Nothing here changes the backend, its calculations or its API.

## Which ground the map uses

| Ground | Where it works | Needs | Used by default |
|---|---|---|---|
| Satellite | The two sample areas | Files in this repository | When every shape lies inside a prepared area |
| Terrain | Almost anywhere on land or sea floor | AWS Terrain Tiles | For every other file |
| Streets | Anywhere | OpenStreetMap tiles, as in the current application. In the sample areas, saved data if they fail | Only if chosen |
| Shapes only | Anywhere | Nothing | When a map service cannot be reached |

Before the map depends on a service, the page asks it for one tile. If that fails, the shapes appear on a grid of latitude and longitude, with a note. The choice under Map layers is remembered. Measurements never depend on the ground.

Asking a map service for tiles tells that service roughly where the survey is. This is already true of the street map in the current application. Shapes only avoids it.

## The street map in the hosted preview

The street map failed there because of the page's security rules, not because of OpenStreetMap or this code. The host only lets a page load its own files, so the browser refuses every request to `tile.openstreetmap.org` before it is sent. The page cannot change that rule.

In a normal local browser the same page works: the tiles return status 200 and allow use from any site.

When tiles cannot be loaded:

- **In the two sample areas**, streets are drawn from the OpenStreetMap and Overture data already saved with the samples. They stop at the edge of that data and show less detail.
- **Everywhere else**, the shapes appear on the plain grid.

The note on the map says whether the page is not allowed to contact OpenStreetMap or could not reach it. Live terrain has the same limit in the hosted preview.

## Colours and marks

| Category | Colour | Mark |
|---|---|---|
| Reservoir | Blue | Plain |
| Tank | Mint | Dots |
| Built-up area | Lavender | Diagonal lines |
| Canal | Yellow | Dashed line |
| River | Pale blue | Plain line |
| Village point | White | Point |
| Test case | Magenta | Crossed lines |
| Needs attention | Coral | Warning sign |

Categories in any other file take the same colours in turn, each with its own mark. Beyond that they are white and are told apart by mark and name; marks repeat when there are many. The category colours were compared by calculation for normal, red-weak and green-weak vision, and stay at least 10 units apart where 8 is the usual target. Blue-weak vision was not checked against that target.

## Files and features

| Case | What happens |
|---|---|
| Any attribute names | Categories come from an attribute such as `kind`, `type` or `land_use`, or from the type of shape. The visitor can choose another. |
| Missing or invalid geometry | The feature stays in the Explorer and the table, with a plain explanation and the server's own message. |
| Mixed geometry collections | Drawn, but the API does not measure them. The page says so. |
| Surveys across the 180° line | Drawn in one piece. The API's warning is shown beside the value. |
| Repeated or missing names and IDs | Features are selected by their position in the file, so repeats cannot be confused. |
| 5,000 features, the API's limit | The Explorer and the table draw only what is on screen. |

## Devices

| Case | What happens |
|---|---|
| Software graphics or little memory | Starts with a lighter, flat map. Raised terrain can be switched on. |
| A map that draws slowly | Offers the lighter map once. |
| No WebGL | Draws the same shapes as a plain picture. Selection, search, table and details still work. |
| Reduced motion | The camera and the row jump instead of moving. The slow drift on the first screen stops. |
| Phone | Details and the full list open as sheets. |

`?graphics=light`, `?graphics=none` and `?graphics=full` show each version on any machine.

## Tested

With the live API: the three samples, `quality_demo.geojson`, and generated test files for the Alps, the 180° line, 5,000 features, and long and multilingual names. Live OpenStreetMap tiles were loaded in a local browser, and the hosted page's rules were reproduced locally. With 5,000 features the API took about 4.4 seconds here. The page drew 9 tiles or 11 table rows at a time.

**Not tested:** real phones, real graphics hardware, Safari and Firefox. All map timing came from software rendering, so it says nothing about speed on a normal computer.

## Decisions for later

1. **Satellite imagery everywhere** needs a provider. The options are below. Terrain covers the gap until then.
2. **Tile services in production.** The public OpenStreetMap and AWS tile servers have usage policies and no guarantee. A production release should review them or use a paid service.
3. **Many points.** Points are not grouped at low zoom, so thousands of them overlap.

## Options for satellite imagery everywhere

Nothing here is switched on. Prices and limits were read from search results in December 2026, not from a quotation. Confirm them on the linked pages before deciding.

| Option | Detail | Cost and key | Conditions |
|---|---|---|---|
| Keep terrain only | None beyond the prepared areas | None | Works today |
| [EOX Sentinel-2 cloudless](https://cloudless.eox.at/documentation/license) | 10 m, worldwide. Fields and lakes are clear, buildings are not. | No fee for non-commercial use; a paid licence for commercial use | CC BY-NC-SA 4.0 with a required credit |
| [Esri World Imagery](https://location.arcgis.com/pricing/) | Usually well under 1 m in towns | Account and key. About 2 million tiles a month free, then about $0.15 per 1,000 | Esri credit. A request limit is needed to control cost. |
| [MapTiler Satellite](https://www.maptiler.com/cloud/pricing/) | High in many countries | Account and key. Free plan for non-commercial use; paid plans from roughly $25 to $30 a month | MapTiler credit; the free plan stops at its quota |
| [Mapbox Satellite](https://www.mapbox.com/pricing/) | High in many countries | Account and token, charged by request after a free amount | Use with MapLibre was not confirmed |
| [NASA GIBS](https://www.earthdata.nasa.gov/data/tools/gibs) | Coarse, for regions rather than parcels | Open data | Suitable layers were not confirmed |
| Own Sentinel-2 images | 10 m, as in the prepared areas | No key; processing and hosting costs | Copernicus credit. Most work to run. |

**Recommendation:** EOX if GeoInsight stays non-commercial, because it needs no key and matches the present look. For commercial use, or where buildings must be visible, Esri. Any provider learns roughly where a survey is, so it should stay a choice under Map layers.
