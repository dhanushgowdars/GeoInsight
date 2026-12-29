import { heightSource, imageSources, vectorSources } from './engine';
import { DASHES, NEUTRAL, RAMP, SIGNS, signPicture, tile, warningSign } from '../lib/marks';
import { AREAS, HOME } from './areas';
import { HEIGHT_TILES, STREET_TILES, extentOf, graticule } from './base';

const byLayer = colours => {
  const pairs = Object.entries(colours);
  return pairs.length ? ['match', ['get', 'layer'], ...pairs.flat(), NEUTRAL] : NEUTRAL;
};
const byDifference = worst => [
  'case',
  ['get', 'compared'],
  ['interpolate', ['linear'], ['abs', ['get', 'percent']], 0, RAMP[0], worst / 2, RAMP[1], worst, RAMP[2]],
  '#8b8d88',
];
const isPolygon = ['==', ['get', 'kind'], 'polygon'],
  isLine = ['==', ['get', 'kind'], 'line'],
  isPoint = ['==', ['get', 'kind'], 'point'];
const hovered = ['boolean', ['feature-state', 'hover'], false];
const zoomed = (...stops) => ['interpolate', ['exponential', 1.5], ['zoom'], ...stops];

// A plan is read from above, so its lines are finer and its ground is quieter than in the 3D view.
const PLAN = {
  'edge-shadow': { 'line-width': ['case', hovered, 4.4, 2.8], 'line-opacity': 0.55 },
  edges: { 'line-width': ['case', hovered, 2.8, 1.4] },
  'line-shadow': { 'line-width': 5, 'line-opacity': 0.6 },
  lines: { 'line-width': ['case', hovered, 4, 2.6] },
  points: { 'circle-radius': ['case', hovered, 6.5, 4], 'circle-stroke-width': 1.6 },
  'chosen-shadow': { 'line-width': 6.5, 'line-blur': 2 },
  'chosen-line': { 'line-width': 2.4 },
  'chosen-point': { 'circle-radius': 14, 'circle-color': 'rgba(255,255,255,0)', 'circle-stroke-color': '#ffffff', 'circle-stroke-width': 2 },
};
const SIGN_TEXT = { 'text-max-width': 40, 'text-font': ['Mona Sans'], 'text-size': 13 };
const PLAN_LAYERS = [
  {
    id: 'signs',
    type: 'symbol',
    source: 'signs',
    filter: ['!', ['has', 'point_count']],
    layout: {
      ...SIGN_TEXT,
      'icon-image': ['concat', 'sign-', ['get', 'sign']],
      'icon-allow-overlap': true,
      'icon-ignore-placement': true,
      // The cause is written beside the sign once there is room for it.
      'text-field': ['step', ['zoom'], '', 18, ['get', 'label']],
      'text-anchor': 'left',
      'text-offset': [0.95, 0],
      'text-optional': true,
    },
    paint: { 'text-color': '#f4f1e6', 'text-halo-color': '#121512', 'text-halo-width': 1.6 },
  },
  {
    id: 'groups',
    type: 'circle',
    source: 'signs',
    filter: ['has', 'point_count'],
    paint: {
      'circle-radius': ['interpolate', ['linear'], ['get', 'point_count'], 2, 13, 50, 19, 400, 25],
      'circle-color': '#171b17',
      'circle-stroke-width': 2.4,
      'circle-stroke-color': ['case', ['>', ['get', 'errors'], 0], SIGNS.ERROR.colour, SIGNS.WARNING.colour],
    },
  },
  {
    id: 'group-counts',
    type: 'symbol',
    source: 'signs',
    filter: ['has', 'point_count'],
    layout: { ...SIGN_TEXT, 'text-field': ['get', 'point_count_abbreviated'], 'text-allow-overlap': true, 'text-ignore-placement': true },
    paint: { 'text-color': '#ffffff' },
  },
  // The chosen finding is never inside a group.
  {
    id: 'chosen-sign',
    type: 'symbol',
    source: 'chosen',
    filter: ['has', 'sign'],
    layout: {
      ...SIGN_TEXT,
      'icon-image': ['concat', 'sign-', ['get', 'sign']],
      'icon-allow-overlap': true,
      'icon-ignore-placement': true,
      'text-field': ['get', 'label'],
      'text-anchor': 'left',
      'text-offset': [1.5, 0],
      'text-allow-overlap': true,
    },
    paint: { 'text-color': '#ffffff', 'text-halo-color': '#121512', 'text-halo-width': 1.8 },
  },
];

const SKY = {
  'sky-color': '#5f7f92',
  'horizon-color': '#d6cdb4',
  'fog-color': '#c3bfa6',
  'sky-horizon-blend': 0.7,
  'horizon-fog-blend': 0.9,
  'fog-ground-blend': 0.42,
  'atmosphere-blend': 0,
};

const round = { 'line-cap': 'round', 'line-join': 'round' };
/** A street map from the OpenStreetMap and Overture data saved with the samples, for pages that may not contact a tile server. */
async function drawnStreets(site) {
  const [data] = await Promise.all([vectorSources(site), document.fonts.load('500 16px "Mona Sans"')]),
    { cover, park, water, streams, roads, buildings, places } = data;
  const wide = ['match', ['get', 'kind'], ['trunk', 'primary'], 2.4, 'secondary', 1.7, 'tertiary', 1.2, 0.6],
    text = { 'text-font': ['Mona Sans'], 'text-field': ['get', 'name'] };
  return {
    version: 8,
    sources: { cover, park, water, streams, roads, buildings, places },
    layers: [
      { id: 'ground', type: 'background', paint: { 'background-color': '#343a35' } },
      {
        id: 'cover',
        type: 'fill',
        source: 'cover',
        paint: { 'fill-color': ['match', ['get', 'kind'], 'forest', '#2c3a2e', 'shrub', '#313b32', 'urban', '#454744', '#343a35'], 'fill-antialias': false },
      },
      { id: 'park', type: 'fill', source: 'park', paint: { 'fill-color': '#2f4032', 'fill-opacity': 0.6 } },
      { id: 'water', type: 'fill', source: 'water', paint: { 'fill-color': '#1f3440' } },
      {
        id: 'streams',
        type: 'line',
        source: 'streams',
        layout: round,
        paint: { 'line-color': '#29475a', 'line-width': ['match', ['get', 'kind'], 'river', 1.6, 0.8] },
      },
      { id: 'buildings', type: 'fill', source: 'buildings', minzoom: 13.6, paint: { 'fill-color': '#5b5d58', 'fill-opacity': zoomed(13.6, 0, 15, 0.9) } },
      {
        id: 'roads',
        type: 'line',
        source: 'roads',
        layout: round,
        paint: {
          'line-color': ['match', ['get', 'kind'], ['trunk', 'primary'], '#a29d8e', 'secondary', '#878479', '#6b6e67'],
          'line-width': zoomed(10, wide, 15, ['*', wide, 3]),
        },
      },
      {
        id: 'water-names',
        type: 'symbol',
        source: 'water',
        filter: ['!=', ['get', 'name'], null],
        layout: { ...text, 'text-size': 12, 'text-max-width': 7, 'text-padding': 12 },
        paint: { 'text-color': '#9cc3d6', 'text-halo-color': '#1f3440', 'text-halo-width': 1.2 },
      },
      {
        id: 'labels-start',
        type: 'symbol',
        source: 'places',
        minzoom: 9.6,
        layout: { ...text, 'text-size': zoomed(10, 11.5, 15, 15), 'symbol-sort-key': ['get', 'rank'], 'text-padding': 22 },
        paint: { 'text-color': '#dcdcd2', 'text-halo-color': '#262b27', 'text-halo-width': 1.4 },
      },
    ],
  };
}

export const theme = {
  async style({ base, site, extent, range, drawn }) {
    const faint = { 'text-color': 'rgba(226,228,218,.62)', 'text-halo-color': 'rgba(18,21,18,.8)', 'text-halo-width': 1.2 };
    if (base === 'plain') {
      await document.fonts.load('500 16px "Mona Sans"');
      return {
        version: 8,
        sources: { grid: { type: 'geojson', data: graticule(extent), tolerance: 0 } },
        layers: [
          { id: 'ground', type: 'background', paint: { 'background-color': '#1c211d' } },
          { id: 'grid', type: 'line', source: 'grid', paint: { 'line-color': '#4b554d', 'line-width': 0.8 } },
          {
            id: 'grid-labels',
            type: 'symbol',
            source: 'grid',
            layout: {
              'symbol-placement': 'line',
              'symbol-spacing': 420,
              'text-field': ['get', 'label'],
              'text-font': ['Mona Sans'],
              'text-size': 11,
              'text-offset': [0, -0.8],
            },
            paint: faint,
          },
        ],
      };
    }
    if (drawn) return drawnStreets(site);
    if (base === 'streets')
      return {
        version: 8,
        sources: { streets: { type: 'raster', tiles: [STREET_TILES], tileSize: 256, maxzoom: 19 } },
        layers: [
          { id: 'ground', type: 'background', paint: { 'background-color': '#2a2f2b' } },
          { id: 'streets', type: 'raster', source: 'streets', paint: { 'raster-saturation': -0.65, 'raster-brightness-max': 0.6, 'raster-contrast': 0.12 } },
        ],
      };
    if (base === 'relief') {
      const heights = site ? heightSource(site) : { type: 'raster-dem', tiles: [HEIGHT_TILES], tileSize: 256, maxzoom: 13, encoding: 'terrarium' },
        [low, high] = range || [0, 1500],
        span = Math.max(high - low, 60),
        at = part => low + span * part;
      return {
        version: 8,
        sources: { heights, shading: heights },
        sky: SKY,
        layers: [
          { id: 'ground', type: 'background', paint: { 'background-color': '#2b332c' } },
          {
            id: 'tint',
            type: 'color-relief',
            source: 'shading',
            paint: {
              'color-relief-color': [
                'interpolate',
                ['linear'],
                ['elevation'],
                ...(low > 0 ? [] : [Math.min(at(0), 0) - 200, '#16272d', -0.5, '#20393f']),
                ...[
                  [0.02, '#2f4234'],
                  [0.3, '#4d5b3f'],
                  [0.6, '#7b7350'],
                  [0.85, '#a08f6c'],
                  [1.25, '#cfc4a8'],
                ].flatMap(([part, colour]) => [Math.max(at(part), 0) + part, colour]),
              ],
            },
          },
          {
            id: 'shading',
            type: 'hillshade',
            source: 'shading',
            paint: {
              'hillshade-exaggeration': 0.5,
              'hillshade-shadow-color': '#0c1512',
              'hillshade-highlight-color': '#f7ecd2',
              'hillshade-accent-color': '#1a221b',
              'hillshade-illumination-direction': 300,
            },
          },
        ],
      };
    }
    const [vectors] = await Promise.all([vectorSources(site), document.fonts.load('500 16px "Mona Sans"')]),
      images = imageSources(site);
    const label = { 'text-font': ['Mona Sans'], 'text-letter-spacing': 0.01, 'text-padding': 30 },
      halo = { 'text-color': 'rgba(248,245,236,.88)', 'text-halo-color': 'rgba(16,20,16,.72)', 'text-halo-width': 1.3, 'text-halo-blur': 0.6 };
    return {
      version: 8,
      sources: {
        ...images,
        heights: heightSource(site),
        shading: heightSource(site),
        roads: vectors.roads,
        buildings: vectors.buildings,
        places: vectors.places,
      },
      sky: SKY,
      layers: [
        { id: 'ground', type: 'background', paint: { 'background-color': '#3a3f30' } },
        ...Object.keys(images).map(name => ({ id: name, type: 'raster', source: name, paint: { 'raster-fade-duration': 0, 'raster-resampling': 'linear' } })),
        {
          id: 'shading',
          type: 'hillshade',
          source: 'shading',
          paint: {
            'hillshade-exaggeration': 0.24,
            'hillshade-shadow-color': '#0c1512',
            'hillshade-highlight-color': '#ffe9c4',
            'hillshade-accent-color': '#1a221b',
            'hillshade-illumination-direction': 300,
          },
        },
        { id: 'buildings', type: 'fill', source: 'buildings', minzoom: 14, paint: { 'fill-color': '#f1dfc8', 'fill-opacity': zoomed(14, 0, 15.5, 0.5) } },
        {
          id: 'roads',
          type: 'line',
          source: 'roads',
          layout: { 'line-cap': 'round', 'line-join': 'round' },
          paint: {
            'line-color': '#f3e7d3',
            'line-opacity': ['match', ['get', 'kind'], ['trunk', 'primary'], 0.5, 'secondary', 0.36, 0.2],
            'line-width': zoomed(10, 0.5, 14, 1.4, 17, 5),
          },
        },
        {
          id: 'labels-start',
          type: 'symbol',
          source: 'places',
          minzoom: 10.6,
          layout: {
            ...label,
            'text-field': ['get', 'name'],
            'text-size': zoomed(10, 11, 15, 15),
            'symbol-sort-key': ['get', 'rank'],
            'text-variable-anchor': ['top', 'bottom', 'left', 'right'],
            'text-radial-offset': 0.4,
          },
          paint: halo,
        },
      ],
    };
  },
  /** A plan may move past the edge of the saved imagery, because fitting the whole survey beside the panels matters more. */
  camera({ base, site, extent, drawn }, start, plan) {
    const phone = innerWidth <= 760,
      saved = AREAS[site],
      limits =
        !plan && saved?.limits && base !== 'plain' && (base !== 'streets' || drawn)
          ? { ...saved.limits, minZoom: phone ? saved.phoneZoom : saved.limits.minZoom }
          : {};
    if (start) return { ...(phone ? HOME.phone : HOME.desktop), ...limits };
    return { center: extent ? [(extent[0] + extent[2]) / 2, (extent[1] + extent[3]) / 2] : [0, 20], zoom: 9, maxZoom: base === 'relief' ? 17 : 19, ...limits };
  },
  targets: ['faults', 'points', 'lines', 'areas'],
  layers: [
    { id: 'areas', type: 'fill', source: 'survey', filter: isPolygon, paint: { 'fill-opacity': 0.3 } },
    {
      id: 'edge-shadow',
      type: 'line',
      source: 'survey',
      filter: isPolygon,
      layout: { 'line-join': 'round' },
      paint: { 'line-color': '#0a100d', 'line-opacity': 0.8, 'line-width': ['case', hovered, 5.6, 4], 'line-blur': 0.5 },
    },
    { id: 'edges', type: 'line', source: 'survey', filter: isPolygon, layout: { 'line-join': 'round' }, paint: { 'line-width': ['case', hovered, 3.6, 2.3] } },
    {
      id: 'line-shadow',
      type: 'line',
      source: 'survey',
      filter: isLine,
      layout: { 'line-cap': 'round', 'line-join': 'round' },
      paint: { 'line-color': '#0a100d', 'line-opacity': 0.78, 'line-width': 5.6, 'line-blur': 1 },
    },
    {
      id: 'lines',
      type: 'line',
      source: 'survey',
      filter: isLine,
      layout: { 'line-cap': 'butt', 'line-join': 'round' },
      paint: { 'line-width': ['case', hovered, 4.6, 2.8] },
    },
    { id: 'chosen-area', type: 'fill', source: 'chosen', filter: isPolygon, paint: { 'fill-color': '#ffffff', 'fill-opacity': 0.07 } },
    {
      id: 'chosen-shadow',
      type: 'line',
      source: 'chosen',
      filter: ['!', isPoint],
      layout: { 'line-cap': 'round', 'line-join': 'round' },
      paint: { 'line-color': '#0a100d', 'line-opacity': 0.8, 'line-width': 10, 'line-blur': 3 },
    },
    {
      id: 'chosen-line',
      type: 'line',
      source: 'chosen',
      filter: ['!', isPoint],
      layout: { 'line-cap': 'round', 'line-join': 'round' },
      paint: { 'line-color': '#ffffff', 'line-width': 3.6 },
    },
    {
      id: 'points',
      type: 'circle',
      source: 'survey',
      filter: isPoint,
      paint: { 'circle-radius': ['case', hovered, 7.5, 4.8], 'circle-stroke-color': '#0a100d', 'circle-stroke-width': 2.2 },
    },
    {
      id: 'faults',
      type: 'symbol',
      source: 'survey',
      filter: ['all', isPoint, ['get', 'bad']],
      layout: { 'icon-image': 'fault', 'icon-allow-overlap': true, 'icon-size': 0.95 },
    },
    {
      id: 'chosen-point',
      type: 'circle',
      source: 'chosen',
      filter: isPoint,
      paint: { 'circle-radius': 9, 'circle-color': '#ffffff', 'circle-stroke-color': 'rgba(255,255,255,.35)', 'circle-stroke-width': 7 },
    },
  ],
  paint(map, { colourBy, colours, marks, hidden, dim, worst = 0.02, plan = false }) {
    const colour = colourBy === 'difference' ? byDifference(worst) : byLayer(colours),
      shown = ['!', ['in', ['get', 'layer'], ['literal', hidden]]],
      fade = dim ? 0.7 : 1;
    [
      ['areas', 'fill-color', isPolygon],
      ['edge-shadow', null, isPolygon],
      ['edges', 'line-color', isPolygon],
      ['lines', 'line-color', isLine],
      ['points', 'circle-color', ['all', isPoint, ['!', ['get', 'bad']]]],
      ['faults', null, ['all', isPoint, ['get', 'bad']]],
      ['line-shadow', null, isLine],
    ].forEach(([id, property, kind]) => {
      map.setFilter(id, ['all', kind, shown]);
      if (property) map.setPaintProperty(id, property, colour);
    });
    const names = Object.keys(colours),
      match = value => (names.length ? ['match', ['get', 'layer'], ...names.flatMap(name => [name, value(name)]), value()] : value()),
      byMark = colourBy !== 'difference';
    names.forEach(name => {
      const id = `mark-${marks[name]}-${colours[name]}`;
      if (!map.hasImage(id)) map.addImage(id, tile(marks[name], colours[name], plan), { pixelRatio: 2 });
    });
    if (!map.hasImage('mark-none')) map.addImage('mark-none', tile('plain', NEUTRAL), { pixelRatio: 2 });
    map.setPaintProperty(
      'areas',
      'fill-pattern',
      byMark ? match(name => (name === undefined ? 'mark-none' : `mark-${marks[name]}-${colours[name]}`)) : undefined,
    );
    map.setPaintProperty('areas', 'fill-opacity', ['case', hovered, 1, (plan ? 1 : byMark ? 0.85 : 0.6) * fade]);
    map.setPaintProperty('lines', 'line-dasharray', byMark ? match(name => ['literal', DASHES[marks[name]] || DASHES.plain]) : ['literal', DASHES.plain]);
    // Boundaries of an earlier survey, a site or a zone are dashed. Nothing else is, so those pages keep a plain edge.
    if (Object.values(marks).includes('outline-dash'))
      map.setPaintProperty(
        'edges',
        'line-dasharray',
        match(name => ['literal', marks[name] === 'outline-dash' ? [3, 1.6] : DASHES.plain]),
      );
    ['edges', 'lines'].forEach(id => map.setPaintProperty(id, 'line-opacity', ['case', hovered, 1, fade]));
    map.setPaintProperty('points', 'circle-opacity', fade);
  },
  /** Pictures the layers refer to. */
  prepare(map) {
    if (!map.hasImage('fault')) map.addImage('fault', warningSign(), { pixelRatio: 2 });
  },
  /** Turns the survey layers into a plan, with findings gathered into groups where they lie close together. */
  plan(map, data) {
    Object.entries(PLAN).forEach(([id, paint]) => Object.entries(paint).forEach(([key, value]) => map.setPaintProperty(id, key, value)));
    map.setLayoutProperty('faults', 'visibility', 'none');
    map.addSource('signs', {
      type: 'geojson',
      data,
      cluster: true,
      clusterRadius: 44,
      clusterMaxZoom: 16,
      clusterProperties: { errors: ['+', ['case', ['in', ['get', 'sign'], ['literal', ['INVALID', 'ERROR']]], 1, 0]] },
    });
    Object.keys(SIGNS).forEach(kind => map.addImage(`sign-${kind}`, signPicture(kind), { pixelRatio: 2 }));
    PLAN_LAYERS.forEach(layer => map.addLayer(layer));
    map.moveLayer('chosen-point');
  },
  look(map, { ground, solid, names, plan, height = 1.7 }) {
    const quiet = ground === 'quiet';
    map
      .getStyle()
      .layers.map(layer => layer.id)
      .filter(id => id.startsWith('image-'))
      .forEach(id => {
        map.setPaintProperty(id, 'raster-saturation', quiet ? -0.72 : ['interpolate', ['linear'], ['zoom'], 14, -0.02, 16, -0.45]);
        map.setPaintProperty(id, 'raster-brightness-max', quiet ? 0.46 : ['interpolate', ['linear'], ['zoom'], 14, 1, 16, 0.66]);
        map.setPaintProperty(id, 'raster-contrast', quiet ? 0 : 0.12);
        // The imagery shows 10 m per dot. Closer than that it only blurs, so a plan leaves it for a plain ground with roads and buildings.
        if (plan) {
          map.setPaintProperty(id, 'raster-saturation', quiet ? -0.85 : -0.42);
          map.setPaintProperty(id, 'raster-brightness-max', quiet ? 0.4 : 0.66);
          map.setPaintProperty(id, 'raster-opacity', ['interpolate', ['linear'], ['zoom'], 13.2, 1, 14.4, 0.55, 16, 0]);
        }
      });
    if (plan) {
      if (map.getLayer('shading') && !map.getLayer('tint')) {
        map.setPaintProperty('ground', 'background-color', '#262c27');
        map.setPaintProperty('shading', 'hillshade-exaggeration', ['interpolate', ['linear'], ['zoom'], 13.2, 0.2, 14.4, 0.1, 16, 0]);
      }
    }
    if (map.getSource('heights')) map.setTerrain(solid ? { source: 'heights', exaggeration: height } : null);
    if (map.getLayer('tint')) map.setPaintProperty('tint', 'color-relief-opacity', quiet ? 0.45 : 1);
    ['labels-start', 'grid-labels'].filter(id => map.getLayer(id)).forEach(id => map.setLayoutProperty(id, 'visibility', names ? 'visible' : 'none'));
  },
  move(map, { items, selected, focus, closest = 16.4, loose, plan, padding, instant }) {
    const box = extentOf(focus || (selected ? [selected] : items));
    if (!box) return;
    // The window may have changed size in the same step.
    map.resize();
    // On a small window the padding must leave some map to fit into.
    const { clientWidth: across, clientHeight: down } = map.getContainer(),
      room = { ...padding };
    if (room.left + room.right > across - 120) {
      room.left = 30;
      room.right = 30;
    }
    if (room.top + room.bottom > down - 120) {
      room.top = Math.min(room.top, 70);
      room.bottom = Math.max(0, down - room.top - 120);
    }
    if (closest > map.getMaxZoom()) map.setMaxZoom(closest);
    const phone = innerWidth <= 760,
      flat = !map.getTerrain(),
      wide = box[2] - box[0] > 0.1,
      target = map.cameraForBounds(
        [
          [box[0], box[1]],
          [box[2], box[3]],
        ],
        { padding: room, maxZoom: selected?.kind === 'point' && !focus ? (plan ? 17.4 : 14) : closest, bearing: flat ? 0 : selected ? 18 : 4 },
      );
    if (!target) return;
    // Panels on both sides leave less room for the near edge of a tilted view, so those pages come less close.
    const gain = loose ? (wide ? 0.4 : 0.08) : wide ? 0.86 : 0.5,
      level = flat || target.zoom < 7,
      camera = {
        ...target,
        pitch: level ? 0 : phone ? (selected && !wide ? 44 : 24) : selected ? 56 : 42,
        zoom: target.zoom + (level ? 0 : wide ? (phone ? 0.3 : gain) : phone ? 0.12 : gain),
      };
    if (instant) map.jumpTo(camera);
    else map.flyTo({ ...camera, duration: Math.min(2200, 900 + Math.abs(map.getZoom() - camera.zoom) * 260), curve: 1.25, essential: true });
  },
};
