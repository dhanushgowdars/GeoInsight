import { useMemo } from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeft, CaretLeft, CaretRight, FilePdf, SealCheck, Warning, X } from '@phosphor-icons/react';
import { compact, dms, num } from '../../relief/lib/geo';
import { explain, gridOf } from '../../relief/lib/explain';
import { exact } from '../../relief/lib/units';
import { Facts, Fold } from '../../relief/ui/Fold';
import { Tip } from '../../relief/ui/Tip';
import { evidenceSummary } from '../Geospatial/surveyEvidence.mjs';
import { Compare } from './Compare';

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

function Feature({ item, file, peers, colour, onSelect }) {
  const { evidence } = item,
    grid = gridOf(item.measurement_crs),
    reason = item.status !== 'NOT_APPLICABLE' && item.planar == null && explain(item),
    attributes = Object.entries(item.properties || {}).filter(([key]) => !key.startsWith('_'));
  return (
    <>
      {reason && (
        <section className="fault">
          <p>
            <Warning weight="fill" />
            <b>{reason.what}</b>
          </p>
          <p>{reason.fix}</p>
          {reason.message && <p className="said">Server message: {reason.message}</p>}
        </section>
      )}
      {item.notes.length > 0 && !reason && (
        <section className="fault warn">
          {item.notes.map(note => (
            <p key={note}>
              <Warning weight="fill" />
              <b>{note}</b>
            </p>
          ))}
          <p>The value is still the server’s result. Check it before you rely on it.</p>
        </section>
      )}
      {item.planar != null && <Compare item={item} peers={peers} colour={colour} onSelect={onSelect} />}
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

function File({ work }) {
  const { dataset, items, flagged, select } = work,
    { metadata: meta, summary } = dataset,
    totals = summary?.totals,
    curved = summary?.geodesic_totals,
    evidence = evidenceSummary(dataset),
    grids = new Map();
  const without = dataset.measurements.measurements.filter(item => item.status === 'NOT_APPLICABLE').length,
    unsupported = evidence.remaining - without;
  items.forEach(item => {
    if (item.measurement_crs) {
      const { name } = gridOf(item.measurement_crs);
      grids.set(name, (grids.get(name) || 0) + 1);
    }
  });
  const both = (value, unit) => (
    <>
      {compact(value, unit)}
      <br />
      <span className="soft">
        {exact(value)} {unit === 'm2' ? 'm²' : 'm'}
      </span>
    </>
  );
  return (
    <>
      <Fold title="What was measured" open>
        <Facts
          rows={[
            ['Features', num(evidence.featureCount)],
            ['Measured', num(evidence.measured)],
            without > 0 && ['Points', num(without)],
            evidence.failed > 0 && ['Not measured', num(evidence.failed)],
            unsupported > 0 && ['No measurement', num(unsupported)],
            ['With warnings', num(evidence.warnings)],
          ]}
        />
        {evidence.failed > 0 && <p className="soft">Features that could not be measured are left out of the totals. The other results are not affected.</p>}
        {flagged.length > 0 && (
          <button type="button" className="text" onClick={() => select(flagged[0].index)}>
            Go to the first problem
          </button>
        )}
      </Fold>
      <Fold title="Totals" open>
        {!totals ? (
          <p className="soft">
            The totals could not be loaded. Every feature’s own measurement is complete.{' '}
            <button type="button" className="text" onClick={() => work.reopen(meta)}>
              Load again
            </button>
          </p>
        ) : (
          <>
            <Facts
              rows={[
                totals.area_m2 > 0 && ['Area, planar', both(totals.area_m2, 'm2')],
                totals.area_m2 > 0 && curved?.area_m2 != null && ['Area, geodesic', both(curved.area_m2, 'm2')],
                totals.length_m > 0 && ['Length, planar', both(totals.length_m, 'm')],
                totals.length_m > 0 && curved?.length_m != null && ['Length, geodesic', both(curved.length_m, 'm')],
              ]}
            />
            <p className="soft">
              {totals.area_m2 > 0 || totals.length_m > 0
                ? 'Totals add the features one by one, so overlapping areas count twice.'
                : 'This file has no area or length to add up.'}
            </p>
          </>
        )}
      </Fold>
      <Fold title="Survey Evidence Passport" open>
        <p className="soft">
          What an auditor needs to trace these results: the coordinate systems, the fingerprint of the file, and the methods and limits behind each value. It is
          a record of the stored results, not a survey certificate.
        </p>
        <Facts
          rows={[
            ['File name', meta.filename],
            ['Size', meta.size_bytes >= 1048576 ? `${num(meta.size_bytes / 1048576, 1)} MB` : `${num(meta.size_bytes / 1024, 1)} KB`],
            ['Coordinates in the file', evidence.sourceCRS],
            ...(grids.size
              ? [...grids].slice(0, 6).map(([name, count]) => ['Planar grid', `${name[0].toUpperCase() + name.slice(1)}, ${num(count)} measured`])
              : [['Planar grid', 'Not applicable']]),
            grids.size > 6 && ['More grids', num(grids.size - 6)],
            [
              'SHA-256',
              <span key="h" className="hash">
                {evidence.sha256 || 'Not available'}
              </span>,
            ],
          ]}
        />
        <div className="passport-actions">
          <button type="button" className="labelled" onClick={() => work.download('pdf')}>
            <FilePdf />
            Survey report, PDF
          </button>
          <button type="button" className="labelled" onClick={() => work.download('verification')}>
            <SealCheck />
            Verification record, JSON
          </button>
        </div>
      </Fold>
      <Fold title="How the values are calculated">
        <p className="soft">
          Areas and lengths are measured on a flat map grid chosen for each feature, in metres. Each feature is also measured along the curved surface of the
          earth (WGS84). The two answer slightly different questions, so a small difference is expected.
        </p>
        <p className="soft">The map shows longitude and latitude and is for display only. Terrain height is never part of a measurement.</p>
        <p className="soft">
          <Link className="text" to="/geospatial/guide">
            Methods and limits
          </Link>{' '}
          <a className="text" href="/docs" target="_blank" rel="noreferrer">
            API documentation
          </a>
        </p>
      </Fold>
    </>
  );
}

/** Everything the API returned for the chosen feature, or for the file when nothing is chosen. */
export function Details({ work, onClose, phone, step, colourOf }) {
  const { items, selected, select, dataset } = work,
    peers = useMemo(() => items.filter(item => item.percent != null), [items]);
  return (
    <div className="details">
      <header className="details-head">
        {selected ? (
          <button type="button" className="text back" onClick={() => select(null)}>
            <ArrowLeft weight="bold" />
            About the file
          </button>
        ) : (
          <b className="details-name">About the file</b>
        )}
        <span className="gap" />
        {selected && (
          <>
            <Tip label="Previous feature" keys="←">
              <button type="button" className="icon" onClick={() => step(-1)}>
                <CaretLeft />
              </button>
            </Tip>
            <Tip label="Next feature" keys="→">
              <button type="button" className="icon" onClick={() => step(1)}>
                <CaretRight />
              </button>
            </Tip>
          </>
        )}
        <Tip label="Close details" keys={phone ? undefined : 'I'}>
          <button type="button" className="labelled" onClick={onClose}>
            <X />
            Close
          </button>
        </Tip>
      </header>
      <div className="details-body" key={selected?.index ?? 'file'}>
        <div className="details-title">
          <h2 dir="auto">{selected ? selected.name : dataset.metadata.filename}</h2>
          {selected && (
            <p>
              {selected.layer}
              {selected.layer !== selected.form && `, ${selected.geometry_type}`}
            </p>
          )}
        </div>
        {selected ? <Feature item={selected} file={dataset.metadata} peers={peers} colour={colourOf(selected)} onSelect={select} /> : <File work={work} />}
      </div>
    </div>
  );
}
