"""Ellipsoidal (WGS84) comparison values for the projected planar measurements.

Edges are treated as geodesics between consecutive vertices, taking the shorter
way around. This is one interpretation of the geometry, not a ground truth: a
boundary that follows a parallel of latitude or a straight line on a particular
grid is a different curve, and the difference grows with edge length.
"""
from __future__ import annotations

from math import fsum, isfinite
from typing import Any

from pyproj import Geod

GEODESIC_METHOD = 'geodesic_wgs84_ellipsoid'
_GEOD = Geod(ellps='WGS84')


def _lon_lat(coords: Any) -> tuple[list[float], list[float]]:
    points = list(coords)
    return [p[0] for p in points], [p[1] for p in points]


def _ring(ring: Any) -> tuple[float, float]:
    """Unsigned area and perimeter of one ring, independent of its winding."""
    area, perimeter = _GEOD.polygon_area_perimeter(*_lon_lat(ring.coords))
    return abs(area), perimeter


def _area_and_perimeter(geometry: Any) -> tuple[float, float]:
    polygons = geometry.geoms if geometry.geom_type == 'MultiPolygon' else [geometry]
    areas: list[float] = []
    perimeters: list[float] = []
    for polygon in polygons:
        # Holes are subtracted explicitly. Geod.geometry_area_perimeter relies
        # on ring winding, which KML, GeoJSON and Shapefile inputs do not share.
        area, perimeter = _ring(polygon.exterior)
        areas.append(area)
        perimeters.append(perimeter)
        for hole in polygon.interiors:
            area, perimeter = _ring(hole)
            areas.append(-area)
            perimeters.append(perimeter)
    return fsum(areas), fsum(perimeters)


def _length(geometry: Any) -> float:
    lines = geometry.geoms if geometry.geom_type == 'MultiLineString' else [geometry]
    return fsum(_GEOD.line_length(*_lon_lat(line.coords)) for line in lines)


def geodesic_measurement(geometry_wgs84: Any, planar_value: float) -> dict[str, Any]:
    """Measure a WGS84 lon/lat polygonal or linear geometry and compare.

    ``difference`` is planar minus geodesic, in the measurement unit.
    """
    is_area = geometry_wgs84.geom_type in ('Polygon', 'MultiPolygon')
    result: dict[str, Any] = {'type': 'area' if is_area else 'length'}
    if is_area:
        value, perimeter = _area_and_perimeter(geometry_wgs84)
        result['perimeter_m'] = round(float(perimeter), 6)
    else:
        value = _length(geometry_wgs84)
    if not isfinite(value) or value < 0:
        raise ValueError('Geodesic measurement is not a finite non-negative number')
    difference = planar_value - value
    result.update({
        'value': round(float(value), 6),
        'unit': 'm2' if is_area else 'm',
        'method': GEODESIC_METHOD,
        'difference': round(float(difference), 6),
        'relative_difference_percent': round(100.0 * difference / value, 6) if value > 0 else None,
    })
    return result
