# Third-party notices

The [MIT licence](LICENSE) of this repository covers its source code and documentation. It does not cover the data, fonts and libraries below, which keep their own licences.

## Map data in this repository

| Files | Source | Licence and credit |
|---|---|---|
| `frontend/public/samples/nugu-command-area.geojson`<br>`frontend/public/samples/examples/` | Shapes from OpenStreetMap and Overture Maps, some changed or invented for demonstration, as each feature's attributes say | [ODbL 1.0](https://opendatacommons.org/licenses/odbl/1-0/). © OpenStreetMap contributors, Overture Maps Foundation. If you publish a changed version of these files, it must stay under the ODbL. |
| `frontend/src/relief/map/ground/*-streets.json` | OpenStreetMap and Overture Maps | ODbL 1.0, same credit |
| `frontend/src/relief/map/ground/*.webp` | Copernicus Sentinel-2, December 2025 | Free and open. "Contains modified Copernicus Sentinel data 2025" |
| `frontend/src/relief/map/ground/*-heights.png` | AWS Terrain Tiles by Mapzen, from SRTM, GMTED2010 and ETOPO1 | Open data. Credit the [sources](https://github.com/tilezen/joerd/blob/master/docs/attribution.md) |
| `frontend/prototypes/**/fixtures/` | The same sources | As above |
| Screenshots in `docs/images/` and `frontend/src/pages/GeoGuide/pictures/` | They show the data above | Same credits |

The small geometric samples (`c4a_*`, `mixed.kml`, `plot-utm43n.zip`, `quality_demo.*`) were made for this project.

## Map services used while the application runs

| Service | Used for | Terms |
|---|---|---|
| [OpenStreetMap tiles](https://operations.osmfoundation.org/policies/tiles/) | Streets | Credit shown on the map. Suited to light use only; a busy site needs its own tile provider. |
| [AWS Terrain Tiles](https://registry.opendata.aws/terrain-tiles/) | Terrain outside the saved areas | Open data, credit shown on the map |

## Fonts

Mona Sans is used in the application. Mona Sans, Host Grotesk, Newsreader and the fonts of the first prototypes are under the [SIL Open Font License 1.1](https://openfontlicense.org). The licence texts are beside the font files.

## Libraries

The browser part uses React, React Router, Base UI, Phosphor Icons and cmdk (MIT) and MapLibre GL JS (BSD 3-Clause). The build writes the full licence texts of everything it includes to `dist/licenses.md`, and the application serves them at `/licenses.md`. The Python libraries are installed from PyPI, not copied here; their licences come with each package.

## Tools that were in the history

Commit `ace533e` on the V4 branch added copies of design instructions for coding assistants: Impeccable (Apache 2.0), Emil Kowalski's skills and the Playwright CLI skill (Apache 2.0 project). They were removed before the V4 release and are not part of GeoInsight. Those copies had no licence text beside them.
