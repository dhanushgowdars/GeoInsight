# Saved ground

Map context for the sample areas and the start screen. None of it is survey data, and no measurement uses it.

| Files | Source | Licence |
|---|---|---|
| `*.webp` | Copernicus Sentinel-2 L2A, December 2025, 10 m | Free and open; credit "Contains modified Copernicus Sentinel data 2025" |
| `*-heights.png` | AWS Terrain Tiles (Mapzen): SRTM, GMTED2010, ETOPO1 | Open; credit the sources |
| `*-streets.json` | OpenStreetMap and Overture Maps | ODbL; credit OpenStreetMap contributors and Overture Maps Foundation |

Imagery and heights are built by `prototypes/v4-direction/tools/build_ground.py`, streets by `prototypes/v4-measure/tools/fetch_overture.py`. The street files leave out the contours that the prototype held, and `nugu-streets.json` includes the reservoir and tanks of the sample.
