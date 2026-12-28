"""Print planar and geodesic areas against the closed-form WGS84 quadrangle area.

Run from the repository root:  python -m benchmarks.v3.spatial_accuracy
"""
from aereo_tests.test_geodesic_measurement import box, measure, quadrangle_area

CASES = [
    ('Southern India, 0.01 deg', 76.6, 12.3, 0.01),
    ('Sydney region, 0.01 deg', 151.2, -33.9, 0.01),
    ('Alaska, 0.01 deg', -149.9, 61.2, 0.01),
    ('Across the equator, 0.01 deg', -60.0, -0.005, 0.01),
    ('Near UTM north limit, 0.01 deg', 15.0, 78.2, 0.01),
    ('Across the antimeridian, 0.01 deg', 179.995, -17.0, 0.01),
    ('Central India, 1 deg', 77.0, 20.0, 1.0),
    ('Central India, 4 deg', 76.0, 18.0, 4.0),
    ('Central India, 10 deg (LAEA)', 73.0, 15.0, 10.0),
]

print('| Case | Closed form (m2) | Planar error | Geodesic error | Measurement CRS |')
print('| --- | ---: | ---: | ---: | --- |')
for name, west, south, size in CASES:
    reference = quadrangle_area(south, south + size, size)
    feature = measure(box(west, south, size, size, steps=2000))
    planar = 100 * (feature['measurement']['value'] / reference - 1)
    geodesic = 100 * (feature['geodesic_measurement']['value'] / reference - 1)
    crs = feature['measurement_crs']
    crs = crs if crs.startswith('EPSG') else 'local ' + crs.split()[0].split('=')[1].upper()
    print(f'| {name} | {reference:,.0f} | {planar:+.4f}% | {geodesic:+.6f}% | {crs} |')
