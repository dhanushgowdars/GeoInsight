"""Geodesic comparison values, checked against references that do not use PROJ.

References used here:
* Geoscience Australia's Flinders Peak to Buninyong test line (54 972.271 m).
* Defining WGS84 quantities: one equatorial degree and the quarter meridian.
* The closed-form area of an ellipsoidal latitude/longitude quadrangle.
* The transverse Mercator point scale factor series for UTM.
"""
from __future__ import annotations

from io import BytesIO
import json
from math import cos, log, pi, radians, sin, sqrt
import zipfile

from pyproj import CRS
import pytest
import shapefile

from app.services.geospatial import process_upload
from app.services.geospatial.reporting import build_csv, build_summary

A = 6378137.0
F = 1 / 298.257223563
E2 = F * (2 - F)


def quadrangle_area(south, north, width_deg):
    """Exact WGS84 area between two parallels and two meridians."""
    e = sqrt(E2)
    b2 = A * A * (1 - E2)

    def zone(lat):
        s = sin(radians(lat))
        return s / (1 - E2 * s * s) + log((1 + e * s) / (1 - e * s)) / (2 * e)

    return b2 / 2 * radians(width_deg) * (zone(north) - zone(south))


def measure(geometry):
    document = {'type': 'Feature', 'properties': {}, 'geometry': geometry}
    feature = process_upload('case.geojson', json.dumps(document).encode())['features'][0]
    assert feature['status'] == 'MEASURED', feature['error']
    return feature


def box(west, south, width, height, steps=200):
    """Quadrangle whose east-west edges are densified so they follow parallels."""
    def along(i):
        lon = west + width * i / steps
        return (lon + 180) % 360 - 180

    bottom = [[along(i), south] for i in range(steps + 1)]
    top = [[along(i), south + height] for i in range(steps, -1, -1)]
    return {'type': 'Polygon', 'coordinates': [bottom + top + [bottom[0]]]}


def line(*points):
    return {'type': 'LineString', 'coordinates': [list(p) for p in points]}


@pytest.mark.parametrize('points,expected', [
    ([(144 + 25 / 60 + 29.52440 / 3600, -(37 + 57 / 60 + 3.72030 / 3600)),
      (143 + 55 / 60 + 35.38390 / 3600, -(37 + 39 / 60 + 10.15610 / 3600))], 54972.271),
    ([(0, 0), (1, 0)], A * pi / 180),
    ([(10, 0), (10, 90)], 10001965.729),
])
def test_line_length_matches_published_references(points, expected):
    result = measure(line(*points))['geodesic_measurement']

    assert result['value'] == pytest.approx(expected, abs=0.002)
    assert result['method'] == 'geodesic_wgs84_ellipsoid'
    assert result['unit'] == 'm'


@pytest.mark.parametrize('west,south', [
    (76.6, 12.3),       # southern India
    (151.2, -33.9),     # southern hemisphere
    (-149.9, 61.2),     # high latitude, western hemisphere
    (-60.0, -0.005),    # straddling the equator
    (15.0, 78.2),       # near the UTM northern limit
    (179.995, -17.0),   # crossing the antimeridian
])
def test_polygon_area_matches_closed_form_and_planar_stays_close(west, south):
    expected = quadrangle_area(south, south + 0.01, 0.01)

    feature = measure(box(west, south, 0.01, 0.01))

    geodesic = feature['geodesic_measurement']
    assert geodesic['value'] == pytest.approx(expected, rel=1e-6)
    # Small shapes in their local UTM zone differ only by the grid scale factor.
    assert feature['measurement']['value'] == pytest.approx(expected, rel=2.5e-3)
    assert abs(geodesic['relative_difference_percent']) < 0.25


def test_antimeridian_polygon_is_no_longer_measured_across_the_globe():
    ring = [[179.99, 0], [-179.99, 0], [-179.99, 0.01], [179.99, 0.01], [179.99, 0]]

    feature = measure({'type': 'Polygon', 'coordinates': [ring]})

    expected = quadrangle_area(0, 0.01, 0.02)
    assert feature['measurement']['value'] == pytest.approx(expected, rel=3e-3)
    assert feature['geodesic_measurement']['value'] == pytest.approx(expected, rel=1e-4)
    assert feature['measurement_crs'] in ('EPSG:32601', 'EPSG:32660')
    assert any('antimeridian' in warning for warning in feature['warnings'])


@pytest.mark.parametrize('reverse_hole', [False, True])
def test_holes_are_subtracted_whatever_their_winding(reverse_hole):
    outer = box(76.6, 12.3, 0.02, 0.02)['coordinates'][0]
    hole = box(76.605, 12.305, 0.01, 0.01)['coordinates'][0]
    if reverse_hole:
        hole = hole[::-1]

    feature = measure({'type': 'Polygon', 'coordinates': [outer, hole]})

    expected = quadrangle_area(12.3, 12.32, 0.02) - quadrangle_area(12.305, 12.315, 0.01)
    assert feature['geodesic_measurement']['value'] == pytest.approx(expected, rel=1e-6)
    assert feature['geodesic_measurement']['perimeter_m'] == pytest.approx(
        feature['evidence']['perimeter_m'], rel=2.5e-3)


def test_multipart_geometries_are_summed():
    first, second = box(76.6, 12.3, 0.01, 0.01), box(76.7, 12.3, 0.01, 0.01)
    polygons = measure({'type': 'MultiPolygon',
                        'coordinates': [first['coordinates'], second['coordinates']]})
    lines = measure({'type': 'MultiLineString', 'coordinates': [[[0, 0], [1, 0]], [[2, 0], [3, 0]]]})

    assert polygons['geodesic_measurement']['value'] == pytest.approx(
        2 * quadrangle_area(12.3, 12.31, 0.01), rel=1e-6)
    assert lines['geodesic_measurement']['value'] == pytest.approx(2 * A * pi / 180, abs=0.002)


def shapefile_square(epsg, west, south, side):
    shp, shx, dbf = BytesIO(), BytesIO(), BytesIO()
    writer = shapefile.Writer(shp=shp, shx=shx, dbf=dbf)
    writer.field('name', 'C')
    writer.poly([[[west, south], [west, south + side], [west + side, south + side],
                  [west + side, south], [west, south]]])
    writer.record('square')
    writer.close()
    archive = BytesIO()
    with zipfile.ZipFile(archive, 'w') as zf:
        for ext, stream in (('shp', shp), ('shx', shx), ('dbf', dbf)):
            zf.writestr(f'square.{ext}', stream.getvalue())
        zf.writestr('square.prj', CRS.from_epsg(epsg).to_wkt())
    feature = process_upload('square.zip', archive.getvalue())['features'][0]
    assert feature['status'] == 'MEASURED', feature['error']
    return feature


def test_utm_square_differs_from_ground_area_by_the_grid_scale_factor():
    # On the zone 43N central meridian the point scale factor is exactly 0.9996,
    # so 10 000 m2 of grid is 10 000 / 0.9996**2 m2 on the ellipsoid.
    feature = shapefile_square(32643, 499950, 1400000, 100)

    assert feature['measurement']['value'] == pytest.approx(10_000, abs=1e-3)
    geodesic = feature['geodesic_measurement']
    assert geodesic['value'] == pytest.approx(10_000 / 0.9996 ** 2, abs=0.01)
    assert geodesic['difference'] == pytest.approx(-8.0, abs=0.02)
    assert geodesic['relative_difference_percent'] == pytest.approx(-0.08, abs=0.001)


def test_web_mercator_source_is_reported_as_ground_area():
    # A "1 km" Web Mercator square at 60 degrees north covers about 0.25 km2.
    northing = A * log((1 + sin(radians(60))) / cos(radians(60)))

    feature = shapefile_square(3857, 0, northing, 1000)

    geodesic = feature['geodesic_measurement']['value']
    assert geodesic == pytest.approx(250_000, rel=0.01)
    assert feature['measurement']['value'] == pytest.approx(geodesic, rel=3e-3)


def test_large_extent_line_reports_a_visible_difference():
    feature = measure(line((0, 50), (30, 60), (50, 40), (80, 50)))

    geodesic = feature['geodesic_measurement']
    assert geodesic['difference'] == pytest.approx(
        feature['measurement']['value'] - geodesic['value'], abs=1e-5)
    assert geodesic['relative_difference_percent'] > 0.1
    assert any('Large or polar extent' in warning for warning in feature['warnings'])


def test_points_and_failed_features_have_no_geodesic_value():
    features = process_upload('case.geojson', json.dumps({'type': 'FeatureCollection', 'features': [
        {'type': 'Feature', 'properties': {}, 'geometry': {'type': 'Point', 'coordinates': [1, 1]}},
        {'type': 'Feature', 'properties': {}, 'geometry': None},
    ]}).encode())['features']

    assert [f['geodesic_measurement'] for f in features] == [None, None]


def test_exports_include_comparison_and_tolerate_older_records():
    data = process_upload('case.geojson', json.dumps(
        {'type': 'Feature', 'properties': {}, 'geometry': box(76.6, 12.3, 0.01, 0.01)}).encode())

    header, row = build_csv(data).splitlines()[:2]
    assert header.endswith(
        'geodesic_value,geodesic_method,planar_minus_geodesic,relative_difference_percent')
    assert 'geodesic_wgs84_ellipsoid' in row
    totals = build_summary(data, file_id='a' * 32)['geodesic_totals']
    assert totals['features_compared'] == 1
    assert totals['area_m2'] == data['features'][0]['geodesic_measurement']['value']

    for feature in data['features']:
        del feature['geodesic_measurement']
    older = build_summary(data, file_id='a' * 32)['geodesic_totals']
    assert older == {'area_m2': None, 'length_m': None, 'features_compared': 0}
    assert build_csv(data).splitlines()[1].endswith(',,,,')
