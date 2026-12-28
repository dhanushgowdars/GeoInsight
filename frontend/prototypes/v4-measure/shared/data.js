// Live mode sends files to the real API. Recorded mode replays responses that the same API returned
// earlier (see tools/build_fixtures.py). Recorded data is always labelled in the interface.
import surveyFile from '../fixtures/nugu-command-area.geojson?url';
import mixedFile from '../../../public/samples/mixed.kml?url';
import squareFile from '../../../public/samples/plot-utm43n.zip?url';

const MAX_BYTES = 10 * 1024 * 1024;
const TYPES = ['.kml', '.kmz', '.zip', '.geojson'];

export const SAMPLES = [
  { key: 'survey', filename: 'nugu-command-area.geojson', url: surveyFile, title: 'Nugu command area', detail: '56 features: reservoir, canals, tanks, villages', provenance: 'Prototype fixture. Real Overture Maps geometry, one deliberately invalid parcel.', load: () => import('../fixtures/recorded-survey.json') },
  { key: 'mixed', filename: 'mixed.kml', url: mixedFile, title: 'Mixed KML', detail: '3 features: parcel, route, marker', provenance: 'Existing GeoInsight sample.', load: () => import('../fixtures/recorded-mixed.json') },
  { key: 'square', filename: 'plot-utm43n.zip', url: squareFile, title: '100 m square', detail: '1 feature: zipped Shapefile, EPSG:32643', provenance: 'Existing GeoInsight sample.', load: () => import('../fixtures/recorded-square.json') },
];

export async function detectServer() {
  try {
    const response = await fetch('/health', { signal: AbortSignal.timeout(10000) });
    return response.ok && (await response.json()).status === 'healthy';
  } catch { return false; }
}

async function call(url, options) {
  const response = await fetch(url, options);
  if (response.ok) return response;
  let detail = '';
  try { detail = (await response.json()).detail; } catch { /* not JSON */ }
  const retry = response.headers.get('Retry-After');
  if (response.status === 429 || response.status === 503) throw new Error(`The server is busy. Try again${retry ? ` in ${retry} s` : ' shortly'}.`);
  throw new Error(typeof detail === 'string' && detail ? detail : `The server returned an error (HTTP ${response.status}).`);
}

export function checkFile(file) {
  if (!TYPES.some(type => file.name.toLowerCase().endsWith(type))) return `${file.name} is not a supported type. Choose a .kml, .kmz, .geojson or zipped Shapefile.`;
  if (!file.size) return `${file.name} is empty. Export it again and retry.`;
  if (file.size > MAX_BYTES) return `${file.name} is ${(file.size / 1048576).toFixed(1)} MiB. The limit is 10 MiB.`;
  return null;
}

async function fetchBundle(id, signal) {
  const get = async tail => (await call(`/api/files/${id}/${tail}`, { signal })).json();
  const [metadata, measurements, summary] = await Promise.all([get(''), get('measurements/'), get('summary/')]);
  return { metadata, measurements, summary, live: true };
}

export async function measureFile(file, { live, signal, onStage }) {
  if (!live) throw new Error('This preview has no measurement server, so it can only open the three recorded files. Run the prototype locally to measure your own.');
  onStage('Uploading and measuring');
  const body = new FormData();
  body.append('file', file);
  const info = await (await call('/api/files/', { method: 'POST', body, signal })).json();
  onStage('Loading results');
  return fetchBundle(info.id, signal);
}

export async function openSample(key, { live, signal, onStage }) {
  const sample = SAMPLES.find(item => item.key === key);
  if (!live) {
    onStage('Opening recorded result');
    const bundle = (await sample.load()).default;
    return { ...bundle, live: false, key };
  }
  onStage('Reading sample');
  const blob = await (await fetch(sample.url, { signal })).blob();
  return { ...await measureFile(new File([blob], sample.filename), { live, signal, onStage }), key };
}

export const reopen = (id, options) => fetchBundle(id, options.signal);

const saveBlob = async (blob, name) => {
  // A hosted preview runs in a frame that only allows downloads through its host.
  const host = await window.claude?.use?.('downloads');
  if (host) { await host.save({ filename: name, data: blob }); return; }
  const link = document.createElement('a');
  link.href = URL.createObjectURL(blob);
  link.download = name;
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 4000);
};

export const EXPORTS = [
  { key: 'csv', label: 'Measurements', format: 'CSV', detail: 'One row per feature, both methods' },
  { key: 'geojson', label: 'Map features', format: 'GeoJSON', detail: 'Geometry with results attached' },
  { key: 'pdf', label: 'Survey report', format: 'PDF', detail: 'Printable summary' },
  { key: 'verification', label: 'Verification record', format: 'JSON', detail: 'Methods, limits and file fingerprint' },
];

export async function exportDataset(dataset, key) {
  const id = dataset.metadata.id;
  const names = { csv: 'geoinsight-measurements.csv', geojson: 'geoinsight-features.geojson', pdf: `geoinsight-survey-${id}.pdf`, verification: `geoinsight-verification-${id}.json` };
  if (dataset.live) {
    const paths = { csv: 'export/?format=csv', geojson: 'export/?format=geojson', pdf: 'verification-report.pdf', verification: 'verification-report/' };
    await saveBlob(await (await call(`/api/files/${id}/${paths[key]}`)).blob(), names[key]);
  } else if (key === 'csv') await saveBlob(new Blob([dataset.csv], { type: 'text/csv' }), names.csv);
  else if (key === 'verification') await saveBlob(new Blob([dataset.verification], { type: 'application/json' }), names.verification);
  else if (key === 'pdf') await saveBlob(new Blob([Uint8Array.from(atob(dataset.pdf), c => c.charCodeAt(0))], { type: 'application/pdf' }), names.pdf);
  else {
    // Same members as the server export (app/services/geospatial/reporting.py, build_geojson).
    const features = dataset.measurements.measurements.filter(f => f.geometry).map(f => ({
      type: 'Feature', id: f.id, geometry: f.geometry,
      properties: { ...f.properties, _measurement: f.measurement, _measurement_crs: f.measurement_crs, _status: f.status, _error: f.error, _measurement_method: f.measurement_method, _evidence: f.evidence, _geodesic_measurement: f.geodesic_measurement ?? null },
    }));
    await saveBlob(new Blob([JSON.stringify({ type: 'FeatureCollection', features })], { type: 'application/geo+json' }), names.geojson);
  }
  return names[key];
}
