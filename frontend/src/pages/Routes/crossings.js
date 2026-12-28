import { num } from '../../relief/lib/geo';
import { extentOf } from '../../relief/map/base';
import { resultItem, sourceItems } from '../../relief/analysis/sources';
import { rowsOf, sectionsAlong } from './routePosition.mjs';

export const LOOKS = {
  inside: { name: 'Inside a zone', colour: '#ff4fbc', mark: 'plain', kind: 'line' },
  route: { name: 'Routes', colour: '#ffec3a', mark: 'plain', kind: 'line' },
  zone: { name: 'Zones', colour: '#26e4b0', mark: 'dots', kind: 'polygon' },
};
const measured = (items, kind) => items.filter(item => item.status === 'MEASURED' && item.kind === kind);
const touches = (a, b) => a && b && a[0] <= b[2] && b[0] <= a[2] && a[1] <= b[3] && b[1] <= a[3];

/**
 * Joins the server's lengths with the routes and zones in the files.
 * The server lists routes in file order and crossings in the order of its shapes. Zones are matched by ID; when a file
 * repeats an ID, the zone has to lie at the crossing, and if several do, none is named.
 */
export function crossingsOf(result, files) {
  const zones = sourceItems(files.zone, LOOKS.zone.name, 1000),
    routes = sourceItems(files.route, LOOKS.route.name, 5000);
  if (!result) return { zones, routes, lanes: [], sections: [] };
  const lines = measured(routes, 'line'),
    areas = measured(zones, 'polygon'),
    inOrder = lines.length === result.routes.length && lines.every((line, i) => String(line.id) === String(result.routes[i].route_feature_id)),
    shapes = result.intersection_geojson.features,
    sections = [];
  const lanes = result.routes.map((entry, at) => {
    const same = lines.filter(line => String(line.id) === String(entry.route_feature_id)),
      route = inOrder ? lines[at] : same.length === 1 ? same[0] : null,
      name = route?.name || String(entry.route_feature_id);
    const own = entry.zone_intersections.map(crossing => {
      const index = sections.length,
        feature = shapes[index],
        here = feature && extentOf([{ shape: feature.geometry }]),
        list = areas.filter(zone => String(zone.id) === String(crossing.zone_feature_id)),
        fits = list.length > 1 ? list.filter(zone => touches(extentOf([zone]), here)) : list,
        zone = fits.length === 1 ? fits[0] : null,
        zoneName = zone?.name || String(crossing.zone_feature_id);
      const section = {
        ...(feature ? resultItem(feature, {}) : { kind: 'line', shape: null, geometry_type: 'LineString', state: 'ok', percent: null, id: null, result: true }),
        index,
        section: true,
        lane: at,
        zone,
        zoneName,
        zoneId: crossing.zone_feature_id,
        routeId: entry.route_feature_id,
        name: `${name} in ${zoneName}`,
        layer: LOOKS.inside.name,
        planar: crossing.length_inside_m,
        unit: 'm',
        parts: feature?.geometry.type === 'MultiLineString' ? feature.geometry.coordinates.length : 1,
      };
      sections.push(section);
      return section;
    });
    const placed = route?.shape
      ? sectionsAlong(
          route.shape,
          own.map(section => ({ geometry: section.shape, length: section.planar })),
          entry.length_m,
        )
      : null;
    return { ...entry, at, route, name, sections: own, pieces: placed && rowsOf(placed.map(piece => ({ ...piece, section: own[piece.index] }))) };
  });
  return { zones, routes, lanes, sections };
}

/** The result in one sentence. */
export function outcome({ route_count: all, routes_crossing_zones: crossing }) {
  if (!crossing) return all === 1 ? 'The route stays outside every zone' : `None of the ${num(all)} routes enters a zone`;
  if (all === 1) return 'The route passes through a zone';
  return crossing === all
    ? `All ${num(all)} routes pass through a zone`
    : `${num(crossing)} of ${num(all)} routes ${crossing === 1 ? 'passes' : 'pass'} through a zone`;
}
