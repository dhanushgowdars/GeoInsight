# Relief with any file, on any device

Relief's satellite terrain is prepared for two sample areas only. This page records how the workspace behaves everywhere else, what was tested, and what is still open. Nothing here changes the backend, its calculations or its API.

## Which ground the map uses

| Ground | Where it works | Needs | Used by default |
|---|---|---|---|
| Satellite | The two sample areas | Files in this repository | When every shape lies inside a prepared area |
| Terrain | Almost anywhere on land or sea floor | AWS Terrain Tiles | For every other file |
| Streets | Anywhere | OpenStreetMap tiles, as in the current application | Only if chosen |
| Shapes only | Anywhere | Nothing | When a map service cannot be reached |

Before the map depends on a service, the page asks it for one tile. If that fails, the shapes appear on a grid of latitude and longitude, with a note. The choice under Layers and view is remembered. Measurements never depend on the ground.

Asking a map service for tiles tells that service roughly where the survey is. This is already true of the street map in the current application. Shapes only avoids it.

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

With the live API: the three samples, `quality_demo.geojson`, and generated test files for the Alps, the 180° line and 5,000 features. With 5,000 features the API took about 4.4 seconds here. The page drew 9 tiles or 11 table rows at a time.

**Not tested:** real phones, real graphics hardware, Safari and Firefox. The street map could not be loaded here, because the test network blocks OpenStreetMap; only its fallback was tested. All map timing came from software rendering, so it says nothing about speed on a normal computer.

## Decisions for later

1. **Satellite imagery everywhere** needs a provider, with its cost, licence and key. Terrain covers the gap until then.
2. **Tile services in production.** The public OpenStreetMap and AWS tile servers have usage policies and no guarantee. A production release should review them or use a paid service.
3. **Many points.** Points are not grouped at low zoom, so thousands of them overlap.
