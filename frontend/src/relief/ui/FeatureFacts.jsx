import { dms, num } from '../lib/geo';
import { gridOf } from '../lib/explain';
import { exact } from '../lib/units';
import { Facts, Fold } from './Fold';

const place = point =>
  point && (
    <>
      {dms(point[1], 'N', 'S')}
      <br />
      {dms(point[0], 'E', 'W')}
    </>
  );
const words = text => {
  const plain = String(text)
    .replaceAll('_', ' ')
    .replace(/\bcrs\b/g, 'CRS')
    .replace(/\bwgs84\b/g, 'WGS84');
  return plain[0].toUpperCase() + plain.slice(1);
};
const show = value =>
  value == null || value === '' ? <span className="empty">Empty</span> : typeof value === 'object' ? JSON.stringify(value) : String(value);

/** Everything the API recorded about one feature, apart from its measured values. */
export function FeatureFacts({ item, file }) {
  const { evidence } = item,
    grid = gridOf(item.measurement_crs),
    attributes = Object.entries(item.properties || {}).filter(([key]) => !key.startsWith('_'));
  return (
    <>
      <Fold title="Attributes from the file" count={attributes.length} open>
        {attributes.length ? (
          <dl className="facts">
            {attributes.map(([key, value]) => (
              <div key={key}>
                <dt data-raw>{key}</dt>
                <dd>{show(value)}</dd>
              </div>
            ))}
          </dl>
        ) : (
          <p className="soft">The file holds no attributes for this feature.</p>
        )}
      </Fold>
      {evidence && (
        <Fold title="Measurement evidence" open={item.planar != null}>
          <Facts
            rows={[
              evidence.perimeter_m != null && ['Perimeter, planar', `${exact(evidence.perimeter_m)} m`],
              item.geodesic_measurement?.perimeter_m != null && ['Perimeter, geodesic', `${exact(item.geodesic_measurement.perimeter_m)} m`],
              ['Separate parts', evidence.polygon_parts ?? evidence.line_parts],
              ['Segments', evidence.segments != null ? num(evidence.segments) : null],
              ['Points', evidence.point_count != null ? num(evidence.point_count) : null],
              evidence.part_details?.length === 1 && ['Starts at', place(evidence.part_details[0].start_wgs84)],
              evidence.part_details?.length === 1 && ['Ends at', place(evidence.part_details[0].end_wgs84)],
              item.measurement_method && ['Planar method', words(item.measurement_method)],
              item.geodesic_measurement?.method && ['Geodesic method', words(item.geodesic_measurement.method)],
              evidence.centroid_method && ['Centre method', words(evidence.centroid_method)],
              ['Status', words(item.status.toLowerCase())],
            ]}
          />
        </Fold>
      )}
      <Fold title="Coordinate systems">
        <Facts
          rows={[
            ['In the file', item.crs || 'Not stated'],
            item.measurement_crs && [
              'Planar grid',
              <span key="g">
                {grid.name === item.measurement_crs ? (
                  grid.name
                ) : (
                  <>
                    {grid.name[0].toUpperCase() + grid.name.slice(1)}
                    <br />
                    <span className="soft">{grid.code}</span>
                  </>
                )}
                {grid.detail && (
                  <>
                    <br />
                    <span className="soft">{grid.detail}</span>
                  </>
                )}
              </span>,
            ],
            item.geodesic != null && ['Geodesic surface', 'WGS84 ellipsoid'],
            ['On the map', 'Longitude and latitude, WGS84'],
          ]}
        />
      </Fold>
      {(item.centre || evidence) && (
        <Fold title="Position">
          <Facts
            rows={[
              [item.geometry ? 'Centre' : 'Fault at', place(item.centre)],
              evidence?.bbox_wgs84 && ['South-west corner', place(evidence.bbox_wgs84.slice(0, 2))],
              evidence?.bbox_wgs84 && ['North-east corner', place(evidence.bbox_wgs84.slice(2))],
            ]}
          />
        </Fold>
      )}
      <Fold title="Source record">
        <Facts
          rows={[
            ['File', file.filename],
            ['Record', `${num(item.index + 1)} of ${num(file.feature_count)}`],
            ['Record ID', item.id],
            [
              'File SHA-256',
              <span key="h" className="hash">
                {file.sha256}
              </span>,
            ],
          ]}
        />
      </Fold>
    </>
  );
}
