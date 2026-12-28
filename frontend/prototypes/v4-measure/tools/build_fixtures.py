"""Pack the basemaps, build the demonstration survey and record real API responses (step 3 of 3).

usage: build_fixtures.py RAW_DIR API_URL
RAW_DIR holds the output of the two earlier steps. API_URL is a running `aereo.api`.
Nothing here calculates a measurement: every value the prototypes show comes from the API.
"""
import base64
import json
import re
import shutil
import sys
from pathlib import Path

import requests
from shapely.geometry import LineString, Point, box, mapping, shape
from shapely.ops import linemerge, unary_union

RAW, API = Path(sys.argv[1]), sys.argv[2].rstrip('/')
ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / 'fixtures'
SAMPLES = ROOT.parents[1] / 'public' / 'samples'


def load(site, kind):
    path = RAW / f'{site}_{kind}.json'
    if not path.exists():
        return []
    return [(f['properties'], shape(f['geometry'])) for f in json.loads(path.read_text())['features']]


def pack(coords, ox, oy):
    """Delta-encoded 1e-5 degree integers: about 1 m, enough for a backdrop."""
    out, px, py = [], 0, 0
    for x, y in coords:
        ix, iy = round((x - ox) * 1e5), round((y - oy) * 1e5)
        out += [ix - px, iy - py]
        px, py = ix, iy
    return out


def polys(geom):
    geom = geom if geom.is_valid else geom.buffer(0)
    return [g for g in getattr(geom, 'geoms', [geom]) if g.geom_type == 'Polygon' and not g.is_empty]


def lines(geom):
    return [g for g in getattr(geom, 'geoms', [geom]) if g.geom_type == 'LineString' and not g.is_empty]


def basemap(name, base, area, inner, buildings_from, buildings_area, center):
    """Full detail inside `inner`; only main roads and 50 m contours beyond it."""
    terrain = json.loads((RAW / f'{base}_terrain.json').read_text())
    ox, oy = area.bounds[0], area.bounds[1]
    enc = lambda g, tol: [pack(r.coords, ox, oy) for p in polys(g.simplify(tol)) for r in [p.exterior, *p.interiors]]
    data = {'name': name, 'origin': [ox, oy], 'bounds': list(area.bounds), 'center': center,
            'shadeBounds': terrain['bounds'], 'landcover': [], 'water': [], 'streams': [], 'roads': [],
            'buildings': [], 'park': [], 'places': [], 'contours': []}
    for sub in ('crop', 'grass', 'shrub', 'forest', 'wetland', 'urban'):
        parts = [g.intersection(area) for p, g in load(base, 'land_cover') if p['subtype'] == sub]
        parts = [q for g in parts for q in polys(g) if q.area > 4e-7]
        parts = [q for q in parts if inner.intersects(q) or q.area > 6e-6]
        if parts:
            merged = unary_union([q.buffer(1e-6) for q in parts])
            data['landcover'].append([sub, [enc(q, 1.2e-4) for q in polys(merged) if q.area > 4e-7]])
    for p, g in load(base, 'water'):
        if p['class'] in ('sea', 'ocean') or g.area > 1:
            continue
        g = g.intersection(area)
        for q in polys(g):
            data['water'].append([p['name'], enc(q, 3e-5)])
        for q in lines(g):
            data['streams'].append([p['class'], p['name'], pack(q.simplify(3e-5).coords, ox, oy)])
    for p, g in load(base, 'segment'):
        if p['subtype'] != 'road':
            continue
        major = p['class'] in ('motorway', 'trunk', 'primary', 'secondary', 'tertiary')
        for q in lines(g.intersection(area if major else inner)):
            data['roads'].append([p['class'] or 'unknown', pack(q.simplify(3e-5).coords, ox, oy)])
    for p, g in load(buildings_from, 'building'):
        if g.intersects(buildings_area):
            data['buildings'] += [pack(q.exterior.coords, ox, oy) for q in polys(g)]
    for p, g in load(base, 'land_use'):
        if p['class'] == 'national_park':
            data['park'] += [[p['name'], enc(q, 2e-4)] for q in polys(g.intersection(area))]
    for p, g in load(base, 'division'):
        if p['name'] and area.contains(g):
            data['places'].append([p['name'], round(g.x, 5), round(g.y, 5)])
    for level, coords in terrain['contours']:
        for q in lines(LineString(coords).intersection(inner if level % 50 else area)):
            data['contours'].append([level, pack(q.coords, ox, oy)])
    path = OUT / f'basemap-{name}.json'
    path.write_text(json.dumps(data, separators=(',', ':'), ensure_ascii=False))
    shutil.copy(RAW / f'{base}_shade.webp', OUT / f'relief-{name}.webp')
    print(path.name, path.stat().st_size // 1024, 'KB')


def survey():
    area = box(76.425, 11.905, 76.655, 12.115)
    places = [(p['name'], g) for p, g in load('wide', 'division') if p['name']]
    near = lambda g: min(places, key=lambda q: q[1].distance(g))[0]
    feats, used = [], {}

    def add(name, kind, geom, **extra):
        used[name] = used.get(name, 0) + 1
        if used[name] > 1:
            name = f'{name} {used[name]}'
        feats.append({'type': 'Feature', 'id': f'NCA-{len(feats) + 1:03d}',
                      'properties': {'name': name, 'kind': kind, **extra, 'source': 'Overture Maps 2026-12-16'},
                      'geometry': mapping(geom)})

    waters = [(p, g) for p, g in load('wide', 'water') if g.area < 1]
    for p, g in waters:
        if p['name'] == 'Nugu Reservoir':
            add('Nugu Reservoir', 'Reservoir', g, overture_id=p['id'])
    tanks = [(p, g) for p, g in waters if g.geom_type == 'Polygon' and not p['name'] and area.contains(g) and g.area > 1.5e-6]
    for p, g in sorted(tanks, key=lambda q: -q[1].area):
        add(f'Tank near {near(g.centroid)}', 'Tank', g, overture_id=p['id'])
    for name in ('Nugu High Level Canal', 'Kabini right bank canal', 'Kabini Canal 1', 'Nugu', 'Kabini'):
        merged = linemerge(unary_union([g for p, g in waters if p['name'] == name and g.geom_type == 'LineString']))
        parts = [q for q in lines(merged.intersection(area)) if q.length > .01]
        for i, q in enumerate(sorted(parts, key=lambda q: q.bounds[0])):
            label = f'{name} River' if name in ('Nugu', 'Kabini') else name
            add(f'{label}, reach {i + 1}' if len(parts) > 1 else label, 'River' if 'River' in label else 'Canal', q)
    built, seen = [], set()
    for p, g in load('wide', 'land_cover'):
        if p['subtype'] == 'urban' and g.geom_type == 'Polygon' and area.contains(g) and g.is_valid and 1.05e-5 < g.area < 4e-5:
            name, point = min(places, key=lambda q: q[1].distance(g))
            if name not in seen and point.distance(g) < .004:
                seen.add(name)
                built.append((name, g, point, p['id']))
    built = sorted(built, key=lambda q: -q[1].area)[:18]
    for name, g, _, ident in built:
        add(f'{name} built-up area', 'Built-up area', g, overture_id=ident)
    for name, _, point, _ in built[:12]:
        add(name, 'Village point', point)
    x, y = 76.5305, 12.0205
    bow = {'type': 'Polygon', 'coordinates': [[[x, y], [x + .006, y + .005], [x + .006, y], [x, y + .005], [x, y]]]}
    feats.append({'type': 'Feature', 'id': f'NCA-{len(feats) + 1:03d}', 'properties': {
        'name': 'Self-crossing test parcel', 'kind': 'Test case',
        'note': 'Deliberately invalid outline, added to show how a failed feature is reported'}, 'geometry': bow})
    path = OUT / 'nugu-command-area.geojson'
    path.write_text(json.dumps({'type': 'FeatureCollection', 'features': feats}, ensure_ascii=False, separators=(',', ':')))
    print(path.name, len(feats), 'features')
    return path


def record(key, path, note):
    with path.open('rb') as handle:
        reply = requests.post(f'{API}/api/files/', files={'file': (path.name, handle)}, timeout=60)
    reply.raise_for_status()
    ident = reply.json()['id']
    get = lambda tail: requests.get(f'{API}/api/files/{ident}/{tail}', timeout=60)
    # The PDF and both exports are kept so that a preview without a server can still offer them.
    bundle = {'key': key, 'note': note, 'metadata': get('').json(), 'measurements': get('measurements/').json(),
              'summary': get('summary/').json(), 'csv': get('export/?format=csv').text,
              'verification': get('verification-report/').text,
              'pdf': base64.b64encode(get('verification-report.pdf').content).decode()}
    out = OUT / f'recorded-{key}.json'
    out.write_text(json.dumps(bundle, ensure_ascii=False, separators=(',', ':')))
    print(out.name, out.stat().st_size // 1024, 'KB', bundle['metadata']['status'], bundle['summary']['counts'])


OUT.mkdir(exist_ok=True)
basemap('nugu', 'wide', box(76.18, 11.81, 76.90, 12.20), box(76.40, 11.89, 76.67, 12.12), 'kml', box(76.44, 11.96, 76.57, 12.05), [76.505, 12.005])
basemap('paivalike', 'utm', box(74.96, 12.63, 75.04, 12.70), box(74.96, 12.63, 75.04, 12.70), 'utm', box(74.985, 12.65, 75.015, 12.68), [75.00046, 12.66464])
record('survey', survey(), 'Demonstration survey built for this prototype from real Overture Maps geometry')
record('mixed', SAMPLES / 'mixed.kml', 'Existing GeoInsight sample')
record('square', SAMPLES / 'plot-utm43n.zip', 'Existing GeoInsight sample')
