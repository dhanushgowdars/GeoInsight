// Everything the guide says, apart from the drawings. The limits are the server's own: app/services/geospatial/engine.py and
// spatial_intelligence.py. The expected values belong to the check files in public/samples, and tools/verify-guide.cjs measures them again.
import measure from './pictures/measure.webp';
import measurePhone from './pictures/measure-phone.webp';
import compare from './pictures/compare.webp';
import comparePhone from './pictures/compare-phone.webp';
import routes from './pictures/routes.webp';
import routesPhone from './pictures/routes-phone.webp';
import quality from './pictures/quality.webp';
import qualityPhone from './pictures/quality-phone.webp';
import topology from './pictures/topology.webp';
import topologyPhone from './pictures/topology-phone.webp';

export const SECTIONS = [
  ['quick-start', 'Quick start'],
  ['pages', 'The five workspaces'],
  ['planar-geodesic', 'Planar and geodesic'],
  ['trust', 'How a value is calculated'],
  ['files', 'Files you can open'],
  ['examples', 'Example files'],
  ['map', 'Moving around the map'],
  ['keys', 'Keyboard shortcuts'],
  ['exports', 'Reports and exports'],
  ['reviewer', 'Check it yourself'],
  ['limits', 'Limits'],
  ['troubleshooting', 'Questions'],
  ['api', 'REST API'],
];

export const STEPS = [
  ['Choose a workspace', 'Start with Measure for areas and lengths. The other four answer one question each about one or two files.'],
  ['Open a file', 'Choose it or drop it on the page. If you have none, open the example. The file goes to the GeoInsight server and to no other service.'],
  ['Read the result', 'The sentence beside the map gives the answer. Select a shape on the map or in a list to see only that one.'],
  ['Look at the evidence', 'Every value has its exact number, its coordinate systems, its method and any warning from the server.'],
  ['Export', 'Save a table, a map file or a report. The numbers in it are the server’s own.'],
];

export const WORKSPACE_NOTES = {
  measure: {
    question: 'How large is each shape, and how long is each line?',
    text: 'Every area and length appears twice, planar and geodesic, with the difference between them. The Feature Explorer below the map lists every shape in the file, and filters, sorts and charts them.',
    needs: 'One file with areas, lines or points',
    gives: 'Area and perimeter, or length, for each feature',
    pictures: [measure, measurePhone],
    alt: 'Measure with the Nugu Reservoir selected on a satellite map. Its planar area is 9.828 square kilometres, and the row below lists the other features.',
  },
  compare: {
    question: 'What changed between two surveys?',
    text: 'Compare lays a later outline over an earlier one and separates what was added, removed and unchanged. A total of zero does not mean that nothing moved, so all three parts are always shown. It compares outlines. It does not look for changes in imagery.',
    needs: 'Two files with areas',
    gives: 'Added, removed and unchanged area, the overall change and the overlap',
    pictures: [compare, comparePhone],
    alt: 'Compare with a divider between the earlier and the later reservoir outline. The footprint shrank by 1.66 square kilometres overall.',
  },
  routes: {
    question: 'How much of each route lies inside a zone?',
    text: 'Each route is drawn as a straight strip, to one scale, with its parts inside a zone marked. Where zones overlap, a stretch of route counts once in the total.',
    needs: 'One file with lines and one with areas',
    gives: 'Length inside and outside, for each route and each zone',
    pictures: [routes, routesPhone],
    alt: 'Routes with roads crossing a national park and a buffer. Five of six routes pass through a zone.',
  },
  quality: {
    question: 'Which records need repair before you rely on the file?',
    text: 'Survey quality groups the records that could not be measured by cause, and shows where they are on the map and in the file. The valid records keep their measurements.',
    needs: 'One file of any supported format',
    gives: 'Each finding with its cause, position and source record',
    pictures: [quality, qualityPhone],
    alt: 'Survey quality with 49 findings among 834 features, listed by cause beside a map of a village.',
  },
  topology: {
    question: 'Do any parcels overlap, and is the site covered?',
    text: 'Topology checks every pair of parcels and draws the area they share. Add a site boundary to find land that no parcel covers. Without a boundary, gaps are not checked, and the page says so.',
    needs: 'One file with areas, and a site boundary if you have one',
    gives: 'Each overlap with its two parcels, and uncovered or outside areas',
    pictures: [topology, topologyPhone],
    alt: 'Topology with the overlap between Field 13 and Field 14, an area of 1.08 hectares.',
  },
};

export const METHOD_STEPS = [
  ['Read', 'Each feature keeps its ID, its attributes, its place in the file and the coordinate system that the file states.'],
  [
    'Check',
    'A crossing outline, an empty shape or an unknown coordinate system stops that one feature. It is listed with the reason, and the others continue.',
  ],
  ['Choose a flat grid', 'The grid depends on where the feature is and how far it extends. The table below has the rules.'],
  [
    'Measure',
    'Shapely calculates the planar value on that grid. PROJ calculates the geodesic value on the WGS84 ellipsoid. No value is estimated or generated by AI.',
  ],
  ['Save the evidence', 'The result is stored with the coordinate systems, the method, the warnings and a SHA-256 fingerprint of your file.'],
];

export const GRIDS = [
  ['Up to 5° of longitude wide, from 79° south to 83° north', 'The UTM zone at the feature, for example EPSG:32643'],
  ['A larger or polar area', 'An equal-area projection centred on the feature, with a warning'],
  ['A larger or polar line', 'An equidistant projection centred on the feature, with a warning'],
  ['No coordinate system in the file', 'Not measured. The system is never guessed.'],
];

export const STATUSES = [
  ['Measured', 'An area with its perimeter, or a line length.'],
  ['Not applicable', 'A point. It has a position, but nothing to measure.'],
  ['Unsupported', 'A valid shape with no single measurement, such as a collection that mixes a point and a line.'],
  ['Failed', 'Not measured, with the reason. The record stays in every list and export.'],
];

export const FORMATS = [
  ['GeoJSON', '.geojson', 'Coordinates are longitude and latitude in WGS84. A file that names another system is refused.'],
  ['KML', '.kml', 'Placemarks with points, lines, areas and groups of them. Always WGS84.'],
  ['KMZ', '.kmz', 'A zipped KML file.'],
  ['Shapefile', '.zip', 'The .shp, .shx and .dbf files together in one ZIP. Include the .prj file, because it holds the coordinate system.'],
];

export const FILE_LIMITS = [
  ['File size', '10 MB, and 50 MB once unzipped'],
  ['Features in Measure and Survey quality', '5,000'],
  ['Points in one shape', '2,50,000'],
  ['Features in Compare, Topology and Routes', '250 in each file'],
  ['Parcels in Topology', '120'],
  ['Routes or zones', '120 of each'],
  ['Study area in Compare, Topology and Routes', '250 km from corner to corner'],
];

export const EXAMPLES = [
  ['Measure', '/geospatial', 'Nugu command area', '56 features around a reservoir in Karnataka, India', 'Mapped, with one record broken on purpose'],
  ['Measure', '/geospatial', 'Mixed KML', 'A parcel, a route and a marker', 'Invented'],
  ['Measure', '/geospatial', '100 m square', 'A zipped Shapefile of exactly 10,000 m²', 'Invented'],
  ['Survey quality', '/geospatial/quality', 'Village survey', '834 buildings and roads', 'Mapped, with some outlines damaged on purpose'],
  [
    'Compare',
    '/geospatial/compare',
    'Reservoir outlines',
    'Two outlines of the same reservoir',
    'The first is mapped. The second is invented, so the change did not happen',
  ],
  ['Topology', '/geospatial/topology', 'Field parcels', '25 fields and a site boundary', 'Invented. These are not land records'],
  ['Routes', '/geospatial/routes', 'Park roads', '6 roads, a national park and a buffer', 'Roads and park are mapped. The buffer is invented'],
];

export const BACKGROUNDS = [
  ['Satellite', 'Saved with GeoInsight for the area around the examples. Beyond it, imagery is not available.'],
  ['Terrain', 'Shaded heights, anywhere in the world. Needs a connection beyond the saved area.'],
  ['Streets', 'OpenStreetMap. Beyond the saved area it needs a connection.'],
  ['Shapes only', 'Your shapes on a plain grid with degrees. Works anywhere, with no map service.'],
];

export const KEYS = [
  [
    'In every workspace',
    [
      [['Ctrl', 'K'], 'Search features and actions'],
      [['/'], 'Search'],
      [['←', '→'], 'Previous and next feature, finding or route'],
      [['T'], 'Open or close the data table'],
      [['P'], 'Show or hide the panel, in the four analysis workspaces'],
      [['Esc'], 'Clear the selection or close the table'],
    ],
  ],
  [
    'Measure',
    [
      [['F'], 'Switch between planar and geodesic'],
      [['D'], 'Colour the map by difference'],
      [['I'], 'Measurement details'],
      [['E'], 'Feature Explorer'],
    ],
  ],
  [
    'Compare',
    [
      [['1'], 'Change'],
      [['2'], 'Before and after'],
      [['3'], 'Side by side'],
      [['E'], 'Exact values'],
    ],
  ],
  ['Routes', [[['E'], 'Exact values']]],
];

export const EXPORTS = [
  [
    'Measure',
    [
      ['Measurements', 'CSV', 'One row per feature, with both methods'],
      ['Map features', 'GeoJSON', 'Shapes with their results, for QGIS or another map tool'],
      ['Survey report', 'PDF', 'A summary to print or send'],
      ['Verification record', 'JSON', 'Methods, limits and the fingerprint of your file'],
    ],
  ],
  [
    'Survey quality',
    [
      ['Features', 'CSV', 'One row per feature, with its status and error'],
      ['Map features', 'GeoJSON', 'Shapes with their results'],
      ['Quality report', 'JSON', 'Findings, totals and every measurement'],
    ],
  ],
  [
    'Compare',
    [
      ['Decision brief', 'JSON', 'What changed, with totals, shares and limits'],
      ['Comparison report', 'JSON', 'The server’s full result and both source files'],
      ['Change map', 'GeoJSON', 'Added, removed and unchanged areas'],
    ],
  ],
  [
    'Topology',
    [
      ['Topology report', 'JSON', 'The server’s full result and the source files'],
      ['Findings map', 'GeoJSON', 'Overlaps, gaps and areas outside'],
    ],
  ],
  [
    'Routes',
    [
      ['Route report', 'JSON', 'The server’s full result and both source files'],
      ['Parts inside zones', 'GeoJSON', 'Every crossing as a line with its length'],
    ],
  ],
];

export const LIMITS = [
  ['Two dimensions only', 'Heights are not used. A slope is measured by its footprint, and the raised terrain is only a view.'],
  ['Not a legal survey', 'Results do not establish ownership or certify a boundary. They are as accurate as the file you open.'],
  [
    'Totals add single features',
    'If two shapes in a file overlap, their shared land counts twice in the file’s total. Compare and Routes merge shapes first, so there it counts once.',
  ],
  ['Analyses are planar', 'Compare, Topology and Routes use one UTM zone for both files. They do not calculate a geodesic value.'],
  ['Vector files only', 'GeoInsight does not read photographs, point clouds or elevation models, and it does not detect changes in imagery.'],
  ['No accounts', 'Anyone who has the ID of an opened file can read its results from the same server. Do not open confidential data on a public one.'],
];

export const TOPICS = ['Files', 'Measurements', 'Findings'];
export const QUESTIONS = [
  ['Findings', 'Why does a point say “Not applicable”?', 'A point has a position, but no area or length. This is the expected result and not a failure.'],
  [
    'Findings',
    'Why is a record missing from the map?',
    'Its coordinates are unusable, for example outside the range of longitude and latitude, so it has no place to be drawn. It stays in the lists, the data table and the exports, with the reason.',
  ],
  [
    'Measurements',
    'Why does Compare show no added area?',
    'The later outline adds nothing to the earlier one. If you expected a change, make sure that the two files are different and in the right order. The button between the files swaps them.',
  ],
  [
    'Files',
    'Why can’t I choose a recent file as a zone or a route?',
    'Zones need areas and routes need lines. A file that has only lines is not offered as a zone, and a file that has only areas is not offered as a route.',
  ],
  [
    'Findings',
    'What does it mean when features are left out?',
    'Records that could not be measured are left out of the analysis, and the page says how many. The result covers only the rest. Open the file in Survey quality to see why.',
  ],
  [
    'Files',
    'Can I return to an earlier file?',
    'Yes, in the same browser. The file name at the top opens the recent files. How long the server keeps them depends on where it runs.',
  ],
  [
    'Measurements',
    'Why do two surveys overlap completely with no change?',
    'Their outlines are identical, so nothing was added or removed. Make sure that you did not open the same file twice.',
  ],
  [
    'Measurements',
    'Why does the map use degrees when the result is in metres?',
    'Web maps place shapes by longitude and latitude. The measurement uses a flat grid in metres. Measurement details names both systems.',
  ],
  [
    'Measurements',
    'What should I do about a distortion warning?',
    'The feature is very large or near a pole, so a flat grid stretches it. Compare the planar value with the geodesic one, and use the geodesic value if they differ by more than you can accept.',
  ],
  [
    'Findings',
    'Why was a feature not measured?',
    'The usual causes are an outline that crosses itself, a missing coordinate system or coordinates out of range. Survey quality names the cause for each record. Repair the source file and open it again.',
  ],
  [
    'Findings',
    'Is this a certified survey or a drone image processor?',
    'Neither. GeoInsight measures two-dimensional shapes from files. It does not certify boundaries, process photographs or calculate volumes.',
  ],
  [
    'Files',
    'Do I have to use the examples?',
    'No. They go through the same upload and the same calculations as your own files, and exist so that you can try a workspace at once.',
  ],
];

export const ENDPOINTS = [
  ['POST', '/api/files/', 'Open a file. The form field is named file'],
  ['GET', '/api/files/{file_id}/', 'Its name, status, counts and fingerprint'],
  ['GET', '/api/files/{file_id}/measurements/', 'Every feature with both measurements'],
  ['GET', '/api/files/{file_id}/quality/', 'Findings and statuses'],
  ['GET', '/api/files/{file_id}/summary/', 'Totals and counts'],
  ['GET', '/api/files/{file_id}/geojson/', 'Shapes in longitude and latitude'],
  ['GET', '/api/files/{file_id}/export/?format=csv', 'A CSV file, or format=geojson'],
  ['GET', '/api/files/{file_id}/verification-report/', 'The verification record'],
  ['GET', '/api/files/{file_id}/verification-report.pdf', 'The survey report'],
  ['POST', '/api/analysis/compare', 'baseline_file_id and current_file_id'],
  ['POST', '/api/analysis/topology', 'file_id, and reference_file_id if you have a boundary'],
  ['POST', '/api/analysis/route-zones', 'route_file_id and zone_file_id'],
];
