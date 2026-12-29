"""Prepares the shapes drawn on the five start pages from the sample files and the results saved by the server.

    python frontend/tools/make_start_scenes.py          (from the repository root; needs no packages)
    python frontend/tools/make_start_scenes.py --check  (writes nothing, fails if a file is out of date)

Nothing is measured or invented here: values are copied, and coordinates are only rounded to about 0.1 m.
Run this after make_saved_results.py or make-examples.py.
"""
from __future__ import annotations

import json
from pathlib import Path
import re
import sys

ROOT = Path(__file__).resolve().parents[2] / 'frontend'
SAMPLES, SAVED, OUT = ROOT / 'public/samples', ROOT / 'public/saved', ROOT / 'src/relief/start/data'


def read(path: Path) -> dict:
    return json.loads(path.read_text(encoding='utf-8'))


def rounded(coordinates):
    if isinstance(coordinates, (int, float)):
        return round(coordinates, 6)
    return [rounded(part) for part in coordinates]


def shape(geometry, layer: str, **about) -> dict:
    if geometry['type'] == 'GeometryCollection':  # The server's gaps: areas that may come with lines without width.
        areas = [part for part in geometry['geometries'] if 'Polygon' in part['type']]
        rings = [ring for part in areas for ring in (part['coordinates'] if part['type'] == 'MultiPolygon' else [part['coordinates']])]
        geometry = {'type': 'MultiPolygon', 'coordinates': rings}
    return {
        'type': 'Feature',
        'properties': {'layer': layer, **{key: value for key, value in about.items() if value is not None}},
        'geometry': {'type': geometry['type'], 'coordinates': rounded(geometry['coordinates'])},
    }


def measure() -> list[dict]:
    source = read(SAMPLES / 'nugu-command-area.geojson')['features']
    results = read(SAVED / 'measure-survey.json')['files']['file']['measurements']['measurements']
    out = []
    for feature, result in zip(source, results, strict=True):
        if result['status'] != 'MEASURED':
            continue
        value = result['measurement']
        name = feature['properties']['name']
        out.append(shape(feature['geometry'], feature['properties']['kind'], name=name, value=value['value'], unit=value['unit']))
    return out


def compare() -> list[dict]:
    saved = read(SAVED / 'compare.json')['result']
    before, after = (read(SAMPLES / f'examples/reservoir-outline-{name}.geojson')['features'][0] for name in ('mapped', 'illustrative'))
    out = [
        shape(before['geometry'], 'earlier', value=saved['metrics']['baseline_area_m2'], unit='m2'),
        shape(after['geometry'], 'later', value=saved['metrics']['current_area_m2'], unit='m2'),
    ]
    for feature in saved['change_geojson']['features']:
        out.append(shape(feature['geometry'], feature['properties']['category'], value=feature['properties']['area_m2'], unit='m2'))
    return out


def routes() -> list[dict]:
    saved = read(SAVED / 'routes.json')['result']
    out = [shape(f['geometry'], 'zone', id=f['id'], name=f['properties']['name']) for f in read(SAMPLES / 'examples/park-zones.geojson')['features']]
    for feature, route in zip(read(SAMPLES / 'examples/park-roads.geojson')['features'], saved['routes'], strict=True):
        assert feature['id'] == route['route_feature_id']
        out.append(shape(feature['geometry'], 'route', id=feature['id'], name=feature['properties']['name'], value=route['length_m'], unit='m'))
    for feature in saved['intersection_geojson']['features']:
        about = feature['properties']
        out.append(shape(feature['geometry'], 'inside', route=about['route_feature_id'], zone=about['zone_feature_id'], value=about['length_m'], unit='m'))
    return out


def quality() -> list[dict]:
    source = read(SAMPLES / 'examples/village-survey.geojson')['features']
    results = read(SAVED / 'quality.json')['files']['survey']['measurements']['measurements']
    out = []
    for feature, result in zip(source, results, strict=True):
        geometry = feature['geometry']
        if not geometry or geometry['type'] == 'GeometryCollection' or not geometry['coordinates'] or not geometry['coordinates'][0]:
            continue
        crossing = re.match(r'Invalid geometry: Self-intersection\[(\S+) (\S+)\]', result['error'] or '')
        if result['status'] == 'FAILED' and not crossing:
            continue  # Its position is not on the earth.
        out.append(shape(geometry, 'invalid' if crossing else feature['properties']['kind'], name=feature['properties']['name']))
        if crossing:
            point = {'type': 'Point', 'coordinates': [float(crossing[1]), float(crossing[2])]}
            out.append(shape(point, 'crossing', name=feature['properties']['name']))
    return out


def topology() -> list[dict]:
    saved = read(SAVED / 'topology.json')['result']
    out = [shape(f['geometry'], 'parcel', id=f['id'], name=f['properties']['name']) for f in read(SAMPLES / 'examples/field-parcels.geojson')['features']]
    out.append(shape(read(SAMPLES / 'examples/field-site.geojson')['features'][0]['geometry'], 'boundary'))
    issues = iter(saved['overlap_issues'])
    layers = {'overlap_area': 'overlap', 'uncovered_within_reference': 'uncovered', 'outside_reference': 'outside'}
    for feature in saved['geojson']['features']:
        layer = layers[feature['properties']['category']]
        pair = next(issues) if layer == 'overlap' else {}
        out.append(shape(feature['geometry'], layer, a=pair.get('feature_a'), b=pair.get('feature_b'), value=feature['properties']['area_m2'], unit='m2'))
    return out


if __name__ == '__main__':
    stale = []
    for make in (measure, compare, routes, quality, topology):
        path = OUT / f'{make.__name__}.json'
        text = json.dumps({'type': 'FeatureCollection', 'features': make()}, ensure_ascii=False, separators=(',', ':')) + '\n'
        if '--check' in sys.argv:
            if not path.exists() or path.read_text(encoding='utf-8') != text:
                stale.append(path.name)
        else:
            path.write_text(text, encoding='utf-8')
            print(path.name, f'{len(text) / 1000:.0f} kB')
    if stale:
        sys.exit(f'Out of date: {", ".join(stale)}. Run python frontend/tools/make_start_scenes.py')
