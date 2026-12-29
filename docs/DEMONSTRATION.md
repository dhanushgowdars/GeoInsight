# Demonstration

**[geoinsight-app.vercel.app](https://geoinsight-app.vercel.app)** needs no account and no installation. All files used here are part of the application.

> The website opens at once. The server for calculations is free and sleeps when nobody uses it, so your first upload can take about a minute. The page tells you. Saved examples do not wait for it.

## Five minutes

| | Do this | You should see |
|---|---|---|
| 1 | [Measure](https://geoinsight-app.vercel.app/geospatial): open **Nugu command area** and select the reservoir | 9.828 km² on a satellite map |
| 2 | Switch between **Planar** and **Geodesic**, then open **Measurement details** | Both exact values, the grid, the method and the difference of −0.0190% |
| 3 | [Compare](https://geoinsight-app.vercel.app/geospatial/compare): **Open the example**, then **Before and after** | A divider between two outlines. The footprint shrank by 1.66 km². |
| 4 | [Survey quality](https://geoinsight-app.vercel.app/geospatial/quality): **Open the example** and select a finding | 49 of 834 features have findings, each with its reason and place |
| 5 | [Topology](https://geoinsight-app.vercel.app/geospatial/topology): **Open the example** and step through the overlaps | 12 pairs of parcels overlap. The largest shares 1.08 ha. |
| 6 | [Routes](https://geoinsight-app.vercel.app/geospatial/routes): **Open the example** and select a route | 5 of 6 routes pass through a zone, 14.98 km in total |
| 7 | In Measure, choose **Export** and then **Survey report** | A PDF with the values, methods and the fingerprint of the file |

The examples mix mapped data with invented parts. The page says which is which. The change in Compare did not happen, and the parcels in Topology are not land records.

## Check the arithmetic

These samples have answers that you can work out by hand. They are always calculated live.

| Where | File | Known answer |
|---|---|---|
| Measure, **100 m square** | `plot-utm43n.zip` | 100 m × 100 m = 10,000 m² planar, perimeter 400 m; 10,008.005 m² geodesic |
| Compare, **Check with known values** | Two 100 m squares, half apart | 5,000 m² added, 5,000 m² removed, 5,000 m² unchanged, one third in common |
| Topology, **Check with known values** | Two parcels | One overlap of 5,000 m² |
| Routes, **Check with known values** | A route of 140 m and a zone | 40 m inside, 100 m outside |
| Survey quality, **Check with known values** | Three features | 1 measured, 1 point, 1 with impossible coordinates |

The page lists each expected value beside the one that the server returned.

## Try your own file

Drop a KML, KMZ, GeoJSON or zipped Shapefile of up to 10 MB anywhere on the page. A Shapefile needs its `.shp`, `.shx`, `.dbf` and `.prj` files together in one ZIP.

The result can be read by anyone who has its ID, and it is deleted within 6 hours. **Do not open confidential files.**

To see how problems are handled, open a file with a crossed outline or a Shapefile without its `.prj`: the features are listed with the reason. A file of another type is refused.

## Without the public site

[Run GeoInsight on your computer](../README.md#run-it) and follow the same steps at `http://localhost:18140/geospatial`.
