// Example files that show a real place. Built by tools/make-examples.py, which also says what was changed or invented.
// `note` is shown beside the result, so nobody takes an invented shape for a record.
export const EXAMPLES = Object.freeze({
  quality: {
    files: [{ role: 'survey', name: 'examples/village-survey.geojson' }],
    note: 'Example. Mapped buildings and roads near Nugu, with some outlines damaged on purpose.',
  },
  compare: {
    files: [
      { role: 'baseline', name: 'examples/reservoir-outline-mapped.geojson' },
      { role: 'current', name: 'examples/reservoir-outline-illustrative.geojson' },
    ],
    note: 'Example. The first outline is mapped. The second is invented, so the change did not happen.',
  },
  topology: {
    files: [
      { role: 'survey', name: 'examples/field-parcels.geojson' },
      { role: 'reference', name: 'examples/field-site.geojson' },
    ],
    note: 'Example. These fields are invented. They are not land records.',
  },
  routes: {
    files: [
      { role: 'route', name: 'examples/park-roads.geojson' },
      { role: 'zone', name: 'examples/park-zones.geojson' },
    ],
    note: 'Example. The roads and the national park are mapped. The reservoir buffer is invented.',
  },
});
