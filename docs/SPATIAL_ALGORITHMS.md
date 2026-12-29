# Spatial algorithms

How GeoInsight turns coordinates into areas and lengths, and how far you can trust them. The code is in [`app/services/geospatial/`](../app/services/geospatial/).

**Contents:** [Coordinate systems](#coordinate-systems) · [Validation](#validation) · [Choosing the grid](#choosing-the-grid) · [Planar values](#planar-values) · [Geodesic values](#geodesic-values) · [Why they differ](#why-they-differ) · [Compare](#compare) · [Topology](#topology) · [Routes](#routes) · [Accuracy](#accuracy) · [What it does not do](#what-it-does-not-do)

## Coordinate systems

Longitude and latitude are angles. One degree of longitude is about 111 km at the equator and zero at the poles, so "square degrees" are not an area. Every measurement therefore needs either a projection or the ellipsoid.

| Format | Coordinate system used |
|---|---|
| KML, KMZ | WGS84, as the format requires |
| GeoJSON | WGS84, as RFC 7946 requires. A file with another `crs` is refused. |
| Zipped Shapefile | The one in its `.prj` file. Without a `.prj`, features are shown as failed. |

GeoInsight never guesses. A wrong guess gives a wrong number that looks right.

## Validation

Each feature passes these checks in order. The first failure is recorded with its reason, and the next feature continues.

1. It has a geometry that can be read and is not empty.
2. It has at most 250,000 points.
3. Shapely finds the outline valid: it does not cross itself, holes lie inside. Longitudes on both sides of 180° are first joined, because such outlines only look crossed.
4. Its coordinate system is known.
5. Its coordinates can be converted to WGS84 and lie within ±180° and ±90°.

The outcome is one of four states:

| State | Meaning |
|---|---|
| `MEASURED` | Area or length calculated |
| `NOT_APPLICABLE` | A point. Kept, but there is nothing to measure. |
| `UNSUPPORTED` | A collection of mixed types |
| `FAILED` | One of the checks failed |

Outlines are never repaired. The Survey quality workspace groups the findings by cause.

## Choosing the grid

```mermaid
flowchart TD
    A["Feature in WGS84"] --> B{"At most 5° of longitude wide<br/>and between 79° S and 83° N?"}
    B -- Yes --> C["UTM zone at the feature<br/>EPSG 326xx north, 327xx south"]
    B -- No --> D{"Area or line?"}
    D -- Area --> E["LAEA, equal-area<br/>centred on the feature"]
    D -- Line --> F["AEQD, equidistant<br/>centred on the feature"]
    E --> G["Warning about distortion"]
    F --> G
    C --> H["Measure"]
    G --> H
```

The zone number is `floor((longitude + 180) / 6) + 1`, taken at a point inside the feature. Each feature gets its own grid, so one file can cover several zones. The grid is stored with the value.

## Planar values

The original coordinates are converted directly to the chosen grid. Shapely then calculates:

- **Area** with the shoelace formula, `A = ½ |Σ (xᵢ yᵢ₊₁ − xᵢ₊₁ yᵢ)|`, with holes subtracted and parts added.
- **Length** as the sum of straight distances between points.
- **Perimeter** of all outlines, holes included.
- **Centroid** on the grid, converted back to WGS84.

Values are stored in square metres and metres with six decimals. Six decimals are for comparing results. They are not a statement about the survey.

## Geodesic values

PROJ calculates the same shape on the WGS84 ellipsoid (*a* = 6,378,137 m, 1/*f* = 298.257223563), using its implementation of Karney's geodesic algorithms. Each edge is the shortest path between two points on the ellipsoid. Outer outlines are added and holes subtracted one by one, because files disagree about the direction in which a hole is drawn.

If this value cannot be calculated, the planar one stays valid and the feature carries a warning.

## Why they differ

A flat grid cannot follow a curved surface. UTM uses a scale of 0.9996 in the middle of a zone, so that the error is spread between the middle and the edges.

For a square of 100 m in the middle of zone 43N:

```text
planar       100 m × 100 m            = 10,000.000 m²
geodesic     10,000 m² / 0.9996²      = 10,008.005 m²
difference                            =     −8.005 m²   or −0.08 %
```

PROJ returns 10,008.004802 m² for this square, which agrees with the formula. Towards the edge of a zone the sign turns: near the equator, planar areas there are up to about 0.2% too large.

Use **planar** for plans and construction on that grid. Use **geodesic** for the land surface itself, for large areas, and to compare places in different zones. Neither includes terrain height.

## Compare

Both files are converted to one common UTM grid. The areas of each file are joined first, so that overlaps inside a file do not count twice.

| Result | Operation |
|---|---|
| Added | later − earlier |
| Removed | earlier − later |
| Unchanged | earlier ∩ later |
| Share in common | unchanged ÷ (earlier ∪ later) |

Equal totals do not mean equal shapes. In the known sample, both squares have 10,000 m², and yet 5,000 m² were added and 5,000 m² removed.

## Topology

Every pair of parcels is examined. Pairs whose bounding boxes do not touch are skipped; the others are intersected. A shared area above 0.000001 m² is reported with both IDs, its area and its shape. A common edge has no area and is not a finding.

With a site boundary, two more areas are calculated: *boundary − all parcels* (not covered) and *all parcels − boundary* (outside). Without one, gaps are not reported, because a gap can only be judged against an intended extent.

At most 120 parcels, which is 7,140 pairs.

## Routes

Each line is intersected with each zone, which gives the length in that zone. The total "inside" is measured against all zones joined together. Where zones overlap, a section counts once in the total and once in each zone.

## Accuracy

The area of a rectangle in latitude and longitude on the ellipsoid has an exact formula. The script [`benchmarks/v3/spatial_accuracy.py`](../benchmarks/v3/spatial_accuracy.py) compares both methods with it. Run on 29 December 2026 with PROJ 9.5.1 and GEOS 3.13.1:

| Case | Exact area (m²) | Planar error | Geodesic error | Grid |
|---|---:|---:|---:|---|
| Southern India, 0.01° | 1,203,361 | −0.0046% | below 0.000001% | EPSG:32643 |
| Sydney region, 0.01° | 1,025,996 | −0.0121% | below 0.000001% | EPSG:32756 |
| Alaska, 0.01° | 599,044 | −0.0207% | below 0.000001% | EPSG:32606 |
| Across the equator, 0.01° | 1,230,907 | +0.1954% | below 0.000001% | EPSG:32621 |
| Near the northern limit of UTM, 0.01° | 254,870 | −0.0800% | below 0.000001% | EPSG:32633 |
| Across the 180° meridian, 0.01° | 1,178,501 | +0.1725% | below 0.000001% | EPSG:32701 |
| Central India, 1° | 11,548,376,596 | +0.0878% | below 0.000001% | EPSG:32643 |
| Central India, 4° | 185,320,999,771 | +0.1593% | below 0.000001% | EPSG:32644 |
| Central India, 10° | 1,157,039,330,084 | −0.1895% | below 0.000001% | LAEA |

```bash
python -m benchmarks.v3.spatial_accuracy
```

Lengths are tested against published values, among them a 54,972.271 m line and the distance from the equator to the pole, 10,001,965.729 m, within 2 mm.

**This is the error of the calculation.** The error of the survey, of its instruments and of its drawing is usually much larger, and GeoInsight cannot know it.

## What it does not do

- Terrain height, slope area or volume.
- Image analysis or detection of change in photographs.
- Matching single parcels between two surveys.
- Directions, travel time or traffic.
- Shapes around a pole. Analyses also refuse areas across the 180° meridian, wider than 5°, or longer than 250 km from corner to corner.
- Legal or certified measurements.
