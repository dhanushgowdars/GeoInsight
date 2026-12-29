# API

The API measures files and compares their results. It needs no key. Interactive documentation, made from the code, is at `/docs` of a running server and as OpenAPI at `/openapi.json`.

| Server | Address |
|---|---|
| Public | `https://geoinsight-app.onrender.com` |
| Docker on your computer | `http://localhost:18140` |
| Development | `http://127.0.0.1:18130` |

The public server sleeps when nobody uses it. The first request can take about a minute. It deletes results within 6 hours. Do not send confidential files.

**Contents:** [Quick start](#quick-start) · [Files](#files) · [Analyses](#analyses) · [Service](#service) · [A measured feature](#a-measured-feature) · [Status codes](#status-codes) · [Limits](#limits) · [Stability](#stability)

## Quick start

From the repository folder. In PowerShell, write `curl.exe` instead of `curl`.

```bash
curl -s -F "file=@frontend/public/samples/plot-utm43n.zip" https://geoinsight-app.onrender.com/api/files/
```

The answer contains the ID of the result:

```json
{
  "id": "ab5b8a695f3149f293015ad9184bdc9f",
  "filename": "plot-utm43n.zip",
  "size_bytes": 1223,
  "sha256": "d7c43a9d17d329e3721b6d85209f81436b53968847f0cd298640a882e0fdf12c",
  "feature_count": 1,
  "crs": "EPSG:32643",
  "status": "COMPLETED",
  "successful_measurements": 1,
  "failed_features": 0,
  "created_at": "2026-12-29T11:03:35.981058",
  "measurements_url": "/api/files/ab5b8a695f3149f293015ad9184bdc9f/measurements/"
}
```

It also has the addresses of the other results. Then read the values, with your own ID:

```bash
curl -s https://geoinsight-app.onrender.com/api/files/YOUR_ID/measurements/
```

## Files

| Request | Answer |
|---|---|
| `POST /api/files/` | Form field `file`: `.kml`, `.kmz`, `.geojson`, or `.zip` with one Shapefile (`.shp`, `.shx`, `.dbf`, and `.prj` for its coordinate system). 201 with the details above. |
| `GET /api/files/{id}/` | The same details, without the addresses |
| `GET /api/files/{id}/measurements/` | Every feature with geometry, values and evidence. Supports `ETag`. |
| `GET /api/files/{id}/summary/` | Counts and totals, planar and geodesic. Totals are sums: overlapping areas count more than once. |
| `GET /api/files/{id}/quality/` | Findings, each with `code`, `severity`, `message` and the feature |
| `GET /api/files/{id}/geojson/` | A GeoJSON collection in WGS84 with the results attached. Supports `ETag`. |
| `GET /api/files/{id}/export/?format=csv` | Table with one row for each feature, 23 columns |
| `GET /api/files/{id}/export/?format=geojson` | The GeoJSON collection as a download |
| `GET /api/files/{id}/verification-report/` | JSON record: fingerprint of the file, methods, values, warnings, limits |
| `GET /api/files/{id}/verification-report.pdf` | The same as a printable report |

**201 means that the file was read and stored, not that every feature could be measured.** Look at `status`: `COMPLETED` or `COMPLETED_WITH_ERRORS`.

Codes of findings: `INVALID_GEOMETRY`, `EMPTY_GEOMETRY`, `CRS_MISSING`, `TRANSFORM_FAILED`, `PARSE_FAILED`, `UNSUPPORTED_GEOMETRY`, `VERTEX_LIMIT_EXCEEDED`, `FEATURE_PROCESSING_FAILED`, `PROJECTION_DISTORTION_WARNING`, `MEASUREMENT_WARNING`.

## Analyses

Analyses take IDs of files that were uploaded before. Send JSON.

| Request | Body |
|---|---|
| `POST /api/analysis/compare` | `{"baseline_file_id": "…", "current_file_id": "…"}` |
| `POST /api/analysis/topology` | `{"file_id": "…", "reference_file_id": "…"}`. The second is optional. |
| `POST /api/analysis/route-zones` | `{"route_file_id": "…", "zone_file_id": "…"}` |

Part of each answer, for the small samples with known values:

```json
{
  "measurement_crs": "EPSG:32643",
  "method": "projected_planar_polygon_overlay",
  "partial": false,
  "metrics": {
    "baseline_area_m2": 10000.0,
    "current_area_m2": 10000.0,
    "added_area_m2": 5000.0,
    "removed_area_m2": 5000.0,
    "overlap_area_m2": 5000.0,
    "union_area_m2": 15000.0,
    "intersection_over_union_pct": 33.3333
  }
}
```

```json
{
  "overlap_pair_count": 1,
  "overlap_issues": [
    { "code": "POLYGON_OVERLAP", "severity": "WARNING", "feature_a": "parcel-a", "feature_b": "parcel-b", "overlap_area_m2": 5000.0 }
  ],
  "gaps_evaluated": false,
  "boundary_comparison": null
}
```

```json
{
  "summary": { "route_count": 1, "zone_count": 1, "routes_crossing_zones": 1, "total_length_inside_any_zone_m": 40.0 },
  "routes": [
    {
      "route_feature_id": "haul-route",
      "length_m": 140.0,
      "inside_any_zone_m": 40.0,
      "outside_all_zones_m": 100.0,
      "zone_intersections": [{ "zone_feature_id": "restricted-zone", "length_inside_m": 40.0 }]
    }
  ]
}
```

Each answer also has the resulting shapes as GeoJSON (`change_geojson`, `geojson` or `intersection_geojson`) and `warnings`. If features were left out, `partial` is `true` and `excluded_features` names them.

## Service

| Request | Answer |
|---|---|
| `GET /health` | 200 if the database answers, otherwise 503 |
| `GET /health/storage` | Kind of storage: `sqlite` or `postgresql`. Never its address. |

## A measured feature

One element of `measurements`, shortened:

```json
{
  "id": "1",
  "index": 0,
  "geometry_type": "Polygon",
  "status": "MEASURED",
  "crs": "EPSG:32643",
  "measurement_crs": "EPSG:32643",
  "measurement_method": "projected_planar_geometry",
  "measurement": { "type": "area", "value": 10000.0, "unit": "m2" },
  "geodesic_measurement": {
    "type": "area",
    "value": 10008.004802,
    "unit": "m2",
    "perimeter_m": 400.160064,
    "method": "geodesic_wgs84_ellipsoid",
    "difference": -8.004802,
    "relative_difference_percent": -0.079984
  },
  "evidence": { "perimeter_m": 400.0, "polygon_parts": 1, "centroid_wgs84": [75.000460468, 12.664640028] },
  "warnings": [],
  "error": null,
  "issues": []
}
```

`difference` is planar minus geodesic. Results stored before version 3 have no geodesic value.

## Status codes

| Code | Meaning | What to do |
|---|---|---|
| 201 | File read and stored | Check `status` |
| 304 | Unchanged since your `ETag` | Use your copy |
| 404 | No such result, or it was deleted | Upload the file again |
| 413 | Body or file too large, or empty | At most 10 MB |
| 415 | File type not accepted | See [Files](#files) |
| 422 | File cannot be read, or the analysis is not possible | `detail` gives the reason |
| 429 | Too many uploads | Wait as `Retry-After` says |
| 503 | All places are busy, or the database does not answer | Try again after `Retry-After` |

Errors have the form `{"detail": "…"}`. Every answer has an `X-Request-ID` and the time to its start in `Server-Timing`.

## Limits

| | |
|---|---|
| File | 10 MB, 50 MB unzipped, 40 entries in an archive |
| Geometry | 5,000 features, 250,000 points |
| Analyses | 250 features and 30,000 points for each file; at most 5° wide and high, and 250 km from corner to corner |
| Topology | 120 parcels |
| Routes | 120 routes and 120 zones |
| Rate | 120 uploads a minute for each caller. Public server: 30 a minute for all together. |
| At one time | 4 uploads and 4 analyses. Public server: 1 of each. |

Rate and places can be [set](DEPLOYMENT.md#settings).

## Stability

The answers have kept their form since version 2. Version 3 added fields and changed none. CSV columns were added at the end.
