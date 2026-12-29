"""Builds the example files in public/samples/examples. Run from frontend/ with Python and Shapely.

Real shapes come from the Overture Maps and OpenStreetMap extract that is already saved with the map, and from the
Nugu command area sample. Everything changed or invented says so in its properties. Nothing here is a land record.
"""
import json
import random
from collections import defaultdict
from pathlib import Path

from shapely import affinity, union_all
from shapely.geometry import LineString, Point, Polygon, box, mapping, shape
from shapely.ops import linemerge, polygonize, split, unary_union

OUT = Path('public/samples/examples')
raw = json.loads(Path('src/relief/map/ground/nugu-streets.json').read_text())
ox, oy = raw['origin']
sample = {f['properties']['name']: f for f in json.loads(Path('public/samples/nugu-command-area.geojson').read_text())['features']}
SOURCE = 'Overture Maps and OpenStreetMap contributors, ODbL'
MADE = 'Illustrative. Invented for this example, not a land record.'
random.seed(12)


def path(flat):
    x = y = 0
    out = []
    for i in range(0, len(flat), 2):
        x += flat[i]
        y += flat[i + 1]
        out.append((round(ox + x / 1e5, 6), round(oy + y / 1e5, 6)))
    return out


def feature(ident, geometry, **properties):
    if geometry is not None and not isinstance(geometry, dict):
        geometry = json.loads(json.dumps(mapping(geometry)))
    return {'type': 'Feature', 'id': ident, 'properties': properties, 'geometry': geometry}


def write(name, features):
    text = json.dumps({'type': 'FeatureCollection', 'features': features}, separators=(',', ':'), ensure_ascii=False)
    (OUT / name).write_text(text)
    print(name, len(features), 'features', len(text) // 1000, 'KB')


# 1. Survey quality: the buildings and roads of one village, with faults added on purpose.
area = box(76.5335, 11.9905, 76.5535, 12.0055)
buildings = [Polygon(path(flat)) for flat in raw['buildings']]
buildings = sorted((b for b in buildings if b.is_valid and area.contains(b)), key=lambda b: (-round(b.centroid.y, 3), b.centroid.x))[:820]
# Two groups that were digitised badly, and a few single ones.
bad = {i for i, b in enumerate(buildings) if any(Point(x, y).distance(b.centroid) < r for x, y, r in ((76.5398, 12.0028, 0.0005), (76.5436, 12.0012, 0.0004), (76.5527, 11.9972, 0.0006)))}
bad |= set(random.sample([i for i in range(len(buildings)) if i not in bad], 9))
rows = []
for i, b in enumerate(buildings):
    ident, points = f'B{i + 1:03}', list(b.exterior.coords)
    if i in bad and len(points) >= 5:
        points[1], points[2] = points[2], points[1]
        if not Polygon(points).is_valid:
            shape_ = {'type': 'Polygon', 'coordinates': [points]}
            rows.append(feature(ident, shape_, name=f'Building {i + 1}', kind='Building', source=SOURCE, note='Two corners were swapped on purpose to show an invalid outline.'))
            continue
    rows.append(feature(ident, b, name=f'Building {i + 1}', kind='Building', source=SOURCE))
roads = [LineString(path(flat)) for kind, flat in raw['roads'] if kind in ('tertiary', 'residential', 'secondary', 'unclassified', 'primary')]
for i, line in enumerate([r for r in roads if area.contains(r) and r.length > 0.0012][:42]):
    rows.append(feature(f'R{i + 1:02}', line, name=f'Road section {i + 1}', kind='Road', source=SOURCE))
for name, x, y in [p for p in raw['places'] if area.contains(Point(p[1], p[2]))][:4]:
    rows.append(feature(f'P-{name}', Point(x, y), name=name, kind='Place', source=SOURCE))
at = buildings[300].centroid
rows.append(
    feature(
        'X1',
        {'type': 'GeometryCollection', 'geometries': [mapping(Point(at.x, at.y)), mapping(LineString([(at.x, at.y), (at.x + 0.0008, at.y + 0.0003)]))]},
        name='Well and pipe',
        kind='Mixed',
        note=MADE,
    )
)
rows.append(feature('X2', {'type': 'Polygon', 'coordinates': []}, name='Building without coordinates', kind='Building', note=MADE))
rows.append(feature('X3', {'type': 'Point', 'coordinates': [12.0, 176.54]}, name='Survey mark with swapped coordinates', kind='Mark', note=MADE))
write('village-survey.geojson', rows)

# 2. Topology: fields that follow the lie of a real road, then a few corners moved.
site = Polygon([(76.5602, 12.0052), (76.5662, 12.0037), (76.5727, 12.0044), (76.5771, 12.0071), (76.5763, 12.0123), (76.5718, 12.0151), (76.5651, 12.0147), (76.5607, 12.0112)])


def bent_cut(p):
    """Splits a field with a slightly bent line across its long side."""
    r = p.minimum_rotated_rectangle.exterior.coords
    a, b, c = (Point(r[i]) for i in range(3))
    if a.distance(b) < b.distance(c):
        a, b, c = b, c, Point(r[3])
    t = random.uniform(0.4, 0.6)
    ux, uy = b.x - a.x, b.y - a.y
    vx, vy = c.x - b.x, c.y - b.y
    start = (a.x + ux * t - vx * 0.1, a.y + uy * t - vy * 0.1)
    end = (a.x + ux * (t + random.uniform(-0.06, 0.06)) + vx * 1.1, a.y + uy * t + vy * 1.1)
    middle = ((start[0] + end[0]) / 2 + ux * random.uniform(-0.03, 0.03), (start[1] + end[1]) / 2 + uy * random.uniform(-0.03, 0.03))
    return [g for g in split(p, LineString([start, middle, end])).geoms]


fields = [site]
while len(fields) < 26:
    fields.sort(key=lambda p: -p.area)
    fields = bent_cut(fields[0]) + fields[1:]
# Neighbours share every corner, so only the edits below make them overlap.
fields = polygonize(union_all([f.exterior for f in fields], grid_size=1e-6))
fields = sorted((Polygon([(round(x, 6), round(y, 6)) for x, y in f.exterior.coords]) for f in fields if f.area > 1e-8), key=lambda p: (-round(p.centroid.y, 3), p.centroid.x))
# The site boundary follows the outer edge of the fields exactly, so every gap in the example is a deliberate one.
site = unary_union([f.buffer(2e-6, join_style=2) for f in fields]).buffer(-2e-6, join_style=2)
site = Polygon([(round(x, 6), round(y, 6)) for x, y in site.exterior.coords])
edited = {}


def push(i, towards, amount):
    """Moves the boundary of field i into its neighbour, as a survey from another date might."""
    target = fields[towards].centroid
    shared = fields[i].intersection(fields[towards]).envelope.centroid
    points = []
    for x, y in list(fields[i].exterior.coords)[:-1]:
        near = max(0, 1 - Point(x, y).distance(shared) / 0.0016)
        points.append((round(x + (target.x - shared.x) * amount * near, 6), round(y + (target.y - shared.y) * amount * near, 6)))
    edited[i] = Polygon(points)


def neighbours(i):
    return sorted((j for j in range(len(fields)) if j != i and fields[i].intersection(fields[j]).length > 0.0004), key=lambda j: -fields[i].intersection(fields[j]).length)


for i, amount in ((3, 0.5), (8, 0.34), (12, 0.62), (17, 0.07), (20, 0.8), (23, 0.03)):
    push(i, neighbours(i)[0], amount)
# One field reaches a little past the site boundary.
edge = max((i for i in range(len(fields)) if i not in edited), key=lambda i: fields[i].centroid.x)
centre = site.centroid
edited[edge] = Polygon(
    [
        (round(x + (x - centre.x) * 0.06, 6), round(y + (y - centre.y) * 0.02, 6)) if site.exterior.distance(Point(x, y)) < 3e-6 else (x, y)
        for x, y in list(fields[edge].exterior.coords)[:-1]
    ]
)
fields = [edited.get(i, f) for i, f in enumerate(fields)]
missing = 15
write(
    'field-parcels.geojson',
    [feature(f'F{i + 1:02}', f, name=f'Field {i + 1}', kind='Field', note=MADE) for i, f in enumerate(fields) if i != missing],
)
write('field-site.geojson', [feature('SITE', site, name='Site outline', note=MADE)])

# 3. Compare: the real reservoir outline, and an invented later one with less water in its upper arms.
lake = shape(sample['Nugu Reservoir']['geometry'])
cut = lake.buffer(-0.0019).buffer(0.0015)
low = unary_union([lake.intersection(box(76.0, 11.955, 77.0, 12.3)).buffer(-0.00035), cut])
low = max(low.geoms, key=lambda g: g.area) if low.geom_type == 'MultiPolygon' else low
shore = lake.exterior.interpolate(0.31, normalized=True)
inlet = affinity.rotate(affinity.scale(Point(shore.x, shore.y).buffer(0.0034), 1.6, 0.8), 28)
later = unary_union([low, inlet]).simplify(0.00004)
later = max(later.geoms, key=lambda g: g.area) if later.geom_type == 'MultiPolygon' else later
write('reservoir-outline-mapped.geojson', [feature('NUGU', lake, name='Nugu Reservoir', kind='Water outline', source=SOURCE)])
write('reservoir-outline-illustrative.geojson', [feature('NUGU', later, name='Nugu Reservoir', kind='Water outline', note='Illustrative later outline. Invented for this example, not an observation.')])

# 4. Routes and zones: real roads, the national park they cross, and an invented buffer around the reservoir.
name, rings = raw['park'][1]
park = Polygon(path(rings[0]), [path(hole) for hole in rings[1:]]).buffer(0)
by_kind = defaultdict(list)
for kind, flat in raw['roads']:
    if kind in ('trunk', 'primary', 'secondary', 'tertiary'):
        line = LineString(path(flat))
        if line.intersects(box(76.2, 11.8, 76.62, 12.0)):
            by_kind[kind].append(line)
chains = []
for kind, lines in by_kind.items():
    merged = linemerge(unary_union(lines))
    chains += [(kind, g) for g in (merged.geoms if merged.geom_type == 'MultiLineString' else [merged])]
buffer = lake.buffer(0.0085).simplify(0.0002)
through = sorted((c for c in chains if c[1].length > 0.03), key=lambda c: -c[1].intersection(park).length)
picked = through[:4] + [c for c in sorted(chains, key=lambda c: -c[1].intersection(buffer).length) if c not in through[:4]][:2]
write(
    'park-roads.geojson',
    [feature(f'ROAD-{i + 1}', g.simplify(0.00002), name=f'{kind.capitalize()} road {i + 1}', kind=kind, source=SOURCE) for i, (kind, g) in enumerate(picked)],
)
write(
    'park-zones.geojson',
    [
        feature('BANDIPUR', park.simplify(0.00005), name=name, kind='Protected area', source=SOURCE, note='Only the part inside the saved map extract.'),
        feature('BUFFER', buffer, name='Reservoir buffer', kind='Buffer', note='Illustrative. About 900 m around the mapped reservoir, invented for this example.'),
    ],
)
