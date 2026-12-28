import { csvCell } from './csvCell.mjs';
/** The Aereo assessment API is proxied by Vite in development and same-origin in production. */
const ROOT = '/api/files/';
const MAX_BYTES = 10 * 1024 * 1024;
const SUPPORTED_FORMAT = /\.(kml|zip|geojson|kmz)$/i;

/** Reaches the API. A lost connection becomes a sentence people can act on, and stays separate from a cancelled request. */
async function request(url, options) {
  try {
    return await fetch(url, options);
  } catch (exception) {
    if (exception?.name === 'AbortError') throw exception;
    throw Object.assign(new Error('The measurement server could not be reached. Check your connection, then try again.'), { retry: true });
  }
}

async function check(response) {
  if (response.ok) return response;
  let detail;
  try {
    const body = await response.json();
    detail = body.detail;
  } catch {
    /* response may be plain text */
  }
  if (Array.isArray(detail)) detail = detail.map(x => x.msg || String(x)).join('; ');
  let message = typeof detail === 'string' ? detail : `Request failed (HTTP ${response.status})`;
  // Busy and rate-limited answers say how long to wait.
  const wait = Number(response.headers?.get?.('Retry-After'));
  if ((response.status === 429 || response.status === 503) && wait > 0) message += `. Try again in ${wait} second${wait === 1 ? '' : 's'}.`;
  throw Object.assign(new Error(message), { status: response.status, retry: response.status === 429 || response.status >= 500 });
}

const unwrap = async response => (await check(response)).json();

export async function uploadDataset(file, signal) {
  if (!file) throw new Error('Select a KML, zipped Shapefile, GeoJSON or KMZ file first.');
  if (!SUPPORTED_FORMAT.test(file.name)) throw new Error('This file type is not supported. Choose a .kml, .kmz, .geojson or .zip (Shapefile) file.');
  if (file.size === 0) throw new Error('This file is empty. Choose another file.');
  if (file.size > MAX_BYTES) throw new Error('This file is larger than 10 MB. Split it into smaller files, then try again.');
  const form = new FormData();
  form.append('file', file);
  const response = await request(ROOT, { method: 'POST', body: form, signal });
  return unwrap(response);
}

export async function getDataset(id, signal) {
  const response = await request(`${ROOT}${encodeURIComponent(id)}/`, { signal });
  return unwrap(response);
}

export async function getMeasurements(id, signal) {
  const response = await request(`${ROOT}${encodeURIComponent(id)}/measurements/`, { signal });
  return unwrap(response);
}

/** The API's own totals and counts. */
export async function getSummary(id, signal) {
  const response = await request(`${ROOT}${encodeURIComponent(id)}/summary/`, { signal });
  return unwrap(response);
}

/**
 * Everything the Measure page shows. Measurements already carry their geometry. Totals are a separate
 * request: if only that one fails, the measurements are still shown and `summary` is null.
 */
export async function getMeasuredDataset(id, signal) {
  const [metadata, measurements, summary] = await Promise.all([
    getDataset(id, signal),
    getMeasurements(id, signal),
    getSummary(id, signal).catch(exception => {
      if (exception?.name === 'AbortError') throw exception;
      return null;
    }),
  ]);
  return { metadata, measurements, summary };
}

/** Findings for each feature: code, severity and the server's message. */
export async function getQuality(id, signal) {
  return unwrap(await request(`${ROOT}${encodeURIComponent(id)}/quality/`, { signal }));
}

/** The features that have geometry, as the API draws them. */
export async function getGeojson(id, signal) {
  return unwrap(await request(`${ROOT}${encodeURIComponent(id)}/geojson/`, { signal }));
}

/** `kind` is compare, topology or route-zones. The answer is the server's own result. */
export async function analyse(kind, body, signal) {
  const response = await request(`/api/analysis/${kind}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
    signal,
  });
  return unwrap(response);
}

/** A file the API prepares, for example the survey PDF. */
export async function getDocument(id, path, signal) {
  const response = await request(`${ROOT}${encodeURIComponent(id)}/${path}`, { signal });
  return (await check(response)).blob();
}

/** Real files that go through the same upload API as any other file. */
export const EXAMPLE_DATASETS = [
  {
    id: 'survey',
    name: 'Nugu command area',
    file: 'nugu-command-area.geojson',
    path: '/samples/nugu-command-area.geojson',
    description: '56 features: reservoir, canals, tanks, villages',
    type: 'application/geo+json',
  },
  {
    id: 'mixed',
    name: 'Mixed KML',
    file: 'mixed.kml',
    path: '/samples/mixed.kml',
    description: '3 features: parcel, route, marker',
    type: 'application/vnd.google-earth.kml+xml',
  },
  {
    id: 'plot',
    name: '100 m square',
    file: 'plot-utm43n.zip',
    path: '/samples/plot-utm43n.zip',
    description: '1 feature: zipped Shapefile, EPSG:32643',
    type: 'application/zip',
  },
];

export async function sampleAsFile(sample, signal) {
  const response = await request(sample.path, { signal });
  if (!response.ok) throw new Error('Could not load sample dataset.');
  const blob = await response.blob();
  return new File([blob], sample.file, { type: sample.type });
}

export function downloadCSV(fileName, measurements) {
  const fields = [
    'index',
    'id',
    'geometry_type',
    'status',
    'measurement_type',
    'measurement_value',
    'unit',
    'source_crs',
    'measurement_crs',
    'error',
    'geodesic_value',
    'planar_minus_geodesic',
    'relative_difference_percent',
  ];
  const rows = (measurements?.measurements || []).map(item =>
    [
      item.index,
      item.id,
      item.geometry_type,
      item.status,
      item.measurement?.type,
      item.measurement?.value,
      item.measurement?.unit,
      item.crs,
      item.measurement_crs,
      item.error,
      item.geodesic_measurement?.value,
      item.geodesic_measurement?.difference,
      item.geodesic_measurement?.relative_difference_percent,
    ]
      .map(csvCell)
      .join(','),
  );
  const csv = [fields.join(','), ...rows].join('\r\n');
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = `${fileName.replace(/\.[^.]+$/, '').replace(/[^\w-]+/g, '-')}-measurements.csv`;
  document.body.append(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
}
