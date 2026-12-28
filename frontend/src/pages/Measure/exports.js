import { downloadCSV, getDocument } from '../../services/geospatialService';
import { reportFilename, retrieveVerificationReport } from '../Geospatial/surveyEvidence.mjs';

export const EXPORTS = [
  { key: 'csv', label: 'Measurements', format: 'CSV', detail: 'One row per feature, both methods' },
  { key: 'geojson', label: 'Map features', format: 'GeoJSON', detail: 'Geometry with results attached' },
  { key: 'pdf', label: 'Survey report', format: 'PDF', detail: 'Printable summary' },
  { key: 'verification', label: 'Verification record', format: 'JSON', detail: 'Methods, limits and file fingerprint' },
];

function save(blob, name) {
  const link = document.createElement('a');
  link.href = URL.createObjectURL(blob);
  link.download = name;
  document.body.append(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(link.href), 4000);
}

/** Saves one document and returns a sentence for the notice. Content always comes from the API's stored result. */
export async function exportDataset({ metadata, measurements }, key, signal) {
  const { id, filename } = metadata;
  if (key === 'csv') {
    downloadCSV(filename, measurements);
    return 'Measurements saved as CSV.';
  }
  if (key === 'geojson') {
    save(await getDocument(id, 'export/?format=geojson', signal), 'geoinsight-features.geojson');
    return 'Map features saved as GeoJSON.';
  }
  if (key === 'pdf') {
    save(await getDocument(id, 'verification-report.pdf', signal), `geoinsight-survey-${id}.pdf`);
    return 'Survey report saved as PDF.';
  }
  // The record is saved only after its file ID, fingerprint and feature count match this dataset.
  const text = await retrieveVerificationReport(metadata, { signal });
  save(new Blob([text], { type: 'application/json;charset=utf-8' }), reportFilename(id));
  return 'Verification record saved. Its ID and fingerprint match this file.';
}
