import { useCallback, useDeferredValue, useMemo, useState } from 'react';
import { CaretRight, ArrowLeft, CheckCircle, MagnifyingGlass, MapPinLine, X } from '@phosphor-icons/react';
import { compact, num } from '../../relief/lib/geo';
import { explain, faultOf } from '../../relief/lib/explain';
import { backTo } from '../../relief/lib/backTo';
import { usePhone } from '../../relief/lib/hooks';
import { useDock } from '../../relief/lib/useDock';
import { usePanel } from '../../relief/lib/usePanel';
import { save, saveJson } from '../../relief/lib/save';
import { exact, symbol } from '../../relief/lib/units';
import { DataTable } from '../../relief/analysis/DataTable';
import { ExampleNote } from '../../relief/analysis/ExampleNote';
import { Failure } from '../../relief/analysis/Failure';
import { SampleCheck } from '../../relief/analysis/SampleCheck';
import { Workspace } from '../../relief/analysis/Workspace';
import { useAnalysis } from '../../relief/analysis/useAnalysis';
import { Copy } from '../../relief/ui/Copy';
import { FeatureFacts } from '../../relief/ui/FeatureFacts';
import { Facts, Fold } from '../../relief/ui/Fold';
import { Side, Stepper } from '../../relief/ui/Panel';
import { Sign } from '../../relief/ui/Sign';
import { Thumb } from '../../relief/ui/Thumb';
import { getDocument, getGeojson, getQuality, getSummary } from '../../services/geospatialService';
import { Key, LevelMark } from './Key';
import { SurveyStrip } from './SurveyStrip';
import { LEVELS, STATUS, causeOf, causesOf, levelOf, resultsOf, verdict, withFindings } from './findings';
import { quality as scene } from '../../relief/start/scenes/quality';
import './quality.css';

const ROLES = [{ key: 'survey', name: 'Survey file', hint: 'Any areas, lines or points' }],
  execute = (files, signal) => getQuality(files.survey.metadata.id, signal),
  NONE = [],
  PAGE = 40,
  FIRST = 10;
const COLOURS = Object.fromEntries(Object.values(LEVELS).map(level => [level.name, level.colour])),
  MARKS = Object.fromEntries(Object.values(LEVELS).map(level => [level.name, level.mark]));
const statusOf = item => STATUS[item.status] || item.status;
const size = item => (item.planar == null ? null : compact(item.planar, item.unit));

const COLUMNS = [
  { key: 'name', label: 'Name', width: 'minmax(170px, 1.6fr)', value: item => item.name },
  { key: 'id', label: 'Record ID', value: item => item.id },
  {
    key: 'finding',
    label: 'Finding',
    width: 'minmax(220px, 2fr)',
    value: item => (item.findings.length ? item.findings.map(issue => causeOf(issue.code)[0]).join('; ') : 'None'),
  },
  { key: 'geometry', label: 'Geometry', value: item => item.geometry_type },
  { key: 'status', label: 'Status', value: statusOf },
  // Areas and lengths are never sorted against each other.
  ...[
    ['m2', 'Area'],
    ['m', 'Length'],
  ].map(([unit, label]) => ({
    key: unit,
    label,
    right: true,
    value: item => (item.unit === unit ? item.planar : null),
    show: item => (item.unit === unit && item.planar != null ? `${num(item.planar)} ${symbol(unit)}` : ''),
  })),
  { key: 'grid', label: 'Grid', value: item => item.measurement_crs },
];

const DOCUMENTS = [
  {
    key: 'csv',
    label: 'Features',
    format: 'CSV',
    detail: 'One row per feature, with its status and error',
    save: async (signal, { files: { survey } }) => {
      save(await getDocument(survey.metadata.id, 'export/?format=csv', signal), 'geoinsight-measurements.csv');
      return 'Features saved as CSV.';
    },
  },
  {
    key: 'geojson',
    label: 'Map features',
    format: 'GeoJSON',
    detail: 'Geometry with results attached',
    save: async (signal, { files: { survey } }) => {
      save(await getDocument(survey.metadata.id, 'export/?format=geojson', signal), 'geoinsight-features.geojson');
      return 'Map features saved as GeoJSON.';
    },
  },
  {
    key: 'json',
    label: 'Quality report',
    format: 'JSON',
    detail: 'Findings, totals and every measurement',
    save: async (signal, { files: { survey }, result: quality }) => {
      const { metadata, measurements, summary } = survey;
      const [totals, geojson] = await Promise.all([summary || getSummary(metadata.id, signal), getGeojson(metadata.id, signal)]);
      saveJson({ info: metadata, quality, summary: totals, measurements, geojson }, 'geoinsight-quality-result.json');
      return 'Quality report saved as JSON.';
    },
  },
];

/** What tells one row from the next: its size, or the record and what the server found there. */
const about = item => {
  if (!item.findings.length) return size(item) ? `${size(item)}, ${item.geometry_type}` : item.geometry_type;
  const reason = faultOf(item.findings[0].message)?.reason || (size(item) ? size(item) : item.geometry_type === 'Unknown' ? '' : item.geometry_type);
  return `Record ${num(item.index + 1)}${reason && `, ${reason[0].toLowerCase()}${reason.slice(1)}`}`;
};

function Row({ item, last, hovered, onSelect, onHover }) {
  return (
    <button
      type="button"
      className="result"
      data-last={last === item.index || undefined}
      data-over={hovered === item.index || undefined}
      style={{ '--c': LEVELS[item.level].colour }}
      onClick={() => onSelect(item.index)}
      onPointerEnter={event => event.pointerType === 'mouse' && onHover(item.index)}
      onPointerLeave={() => onHover(null)}
    >
      {item.sign && !item.geometry ? (
        <span className="row-sign">
          <Sign kind={item.sign} size={18} />
        </span>
      ) : (
        <Thumb item={item} mark={MARKS[item.layer]} width={40} height={40} />
      )}
      <span>
        <b dir="auto">{item.name}</b>
        <small>{about(item)}</small>
      </span>
      <CaretRight />
    </button>
  );
}

function Group({ items, first = PAGE, children, ...rest }) {
  const [limit, setLimit] = useState(items.length > first + 4 ? first : first + 4);
  return (
    <section className="cause">
      {children}
      {items.slice(0, limit).map(item => (
        <Row key={item.index} item={item} {...rest} />
      ))}
      {items.length > limit && (
        <button type="button" className="text" onClick={() => setLimit(limit + PAGE * 4)}>
          Show {num(Math.min(PAGE * 4, items.length - limit))} more
        </button>
      )}
    </section>
  );
}

/** One feature: what is wrong, what to do, what was still measured, and everything the server recorded. */
function Finding({ item, file, onBack, step, place, total }) {
  return (
    <>
      <header className="side-head">
        <button type="button" className="back" onClick={onBack}>
          <ArrowLeft /> All findings
        </button>
        <span className="gap" />
        <Stepper place={place} total={total} step={step} />
      </header>
      <div className="side-body" key={item.index}>
        <div className="side-title">
          <h2 dir="auto">{item.name}</h2>
          <p>
            {item.geometry_type === 'Unknown' ? 'Unknown shape' : item.geometry_type}, record {num(item.index + 1)} of {num(file.feature_count)}
          </p>
        </div>
        {item.findings.map((issue, index) => {
          const [title, fix] = causeOf(issue.code),
            level = levelOf([issue]),
            said = issue.severity === 'ERROR' ? explain({ ...item, issues: [issue], error: issue.message }) : null,
            fault = faultOf(issue.message),
            degrees = item.crs === 'EPSG:4326';
          return (
            <section key={index} className="found" style={{ '--c': LEVELS[level].colour }}>
              <p>
                <Sign kind={level} size={18} />
                <b>{title}</b>
              </p>
              <p>{said ? `${said.what} ${said.fix}` : fix}</p>
              {fault ? (
                <>
                  <Facts
                    rows={[
                      ['Reason', fault.reason],
                      [
                        degrees ? 'Latitude' : 'Y',
                        <span key="y" className="digits">
                          {fault.y}
                        </span>,
                      ],
                      [
                        degrees ? 'Longitude' : 'X',
                        <span key="x" className="digits">
                          {fault.x}
                        </span>,
                      ],
                    ]}
                  />
                  <Fold title="Message from the server">
                    <p className="said">{issue.message}</p>
                  </Fold>
                </>
              ) : (
                <p className="said">Message from the server: {issue.message}</p>
              )}
            </section>
          );
        })}
        {!item.findings.length && (
          <p className="clear-note">
            <CheckCircle weight="fill" /> No findings.{' '}
            {item.status === 'NOT_APPLICABLE' ? 'A point has a position, so there is no area or length to measure.' : ''}
          </p>
        )}
        {!item.geometry && (
          <p className="off-map">
            <MapPinLine />
            {item.shape
              ? 'The sign on the map is the position named in the server’s message. The server did not return the outline.'
              : 'It is not on the map, because the server returned no geometry for it.'}
          </p>
        )}
        {item.planar != null && (
          <div className="measured">
            <p className="amount">{compact(item.planar, item.unit)}</p>
            <p>
              {exact(item.planar)} {symbol(item.unit)}
              <Copy value={item.planar} label="Copy the exact value" />
              <br />
              Planar {item.unit === 'm2' ? 'area' : 'length'}
              {item.findings.length > 0 && ', measured with the warning above'}.
            </p>
          </div>
        )}
        <FeatureFacts item={item} file={file} />
      </div>
    </>
  );
}

/** Survey quality: which features have findings, what the findings mean, and where they are. */
export default function Quality() {
  const work = useAnalysis({ tool: 'quality', roles: ROLES, execute }),
    { files, result } = work,
    phone = usePhone(),
    panel = usePanel('quality'),
    [dock, tall] = useDock();
  const [chosen, setChosen] = useState(null),
    [last, setLast] = useState(null),
    [hovered, setHovered] = useState(null),
    [hidden, setHidden] = useState(() => new Set()),
    [level, setLevel] = useState(null),
    [query, setQuery] = useState(''),
    // Findings gathered in one sign on the map, once that sign is opened.
    [near, setNear] = useState(null),
    [table, setTable] = useState(false);
  const file = files.survey?.metadata,
    asked = useDeferredValue(query);
  // A new file starts with nothing selected or filtered.
  const [seen, setSeen] = useState(file);
  if (seen !== file) {
    setSeen(file);
    setChosen(null);
    setLast(null);
    setHovered(null);
    setHidden(new Set());
    setLevel(null);
    setNear(null);
    setQuery('');
    if (!file) setTable(false);
  }
  const source = files.survey?.items || NONE,
    items = useMemo(() => withFindings(source, result), [source, result]);
  const rows = useMemo(() => {
    const words = asked.trim().toLowerCase().split(/\s+/).filter(Boolean);
    return items.filter(item => (!near || near.has(item.index)) && (!level || item.level === level) && words.every(word => item.text.includes(word)));
  }, [items, level, near, asked]);
  const causes = useMemo(() => causesOf(rows), [rows]),
    clear = useMemo(() => rows.filter(item => item.level === 'CLEAR'), [rows]),
    counts = useMemo(() => Object.fromEntries(Object.keys(LEVELS).map(key => [key, items.filter(item => item.level === key).length])), [items]);
  // Next and previous follow the order of the list on the left.
  const order = useMemo(() => {
    const flagged = [...new Set(causes.flatMap(cause => cause.items))];
    return level === 'CLEAR' || !flagged.length ? clear : flagged;
  }, [causes, clear, level]);
  const selected = items.find(item => item.index === chosen) || null,
    place = order.indexOf(selected);
  const select = useCallback(index => {
    setChosen(index);
    if (index != null) setLast(index);
  }, []);
  const step = useCallback(
    by => {
      if (order.length) select(order[place < 0 ? (by > 0 ? 0 : order.length - 1) : (place + by + order.length) % order.length].index);
    },
    [order, place, select],
  );
  const keys = useMemo(() => ({ arrowleft: () => step(-1), arrowright: () => step(1) }), [step]);
  const layers = Object.entries(LEVELS)
    .filter(([key]) => counts[key])
    .map(([key, entry]) => ({ name: entry.name, count: counts[key], kind: items.find(item => item.level === key).kind }));
  const summary = result?.summary,
    totals = files.survey?.summary?.totals,
    filtering = Boolean(level || near || query.trim()),
    unplaced = items.filter(item => item.findings.length && !item.shape).length,
    around = useMemo(() => (near ? items.filter(item => near.has(item.index)) : null), [near, items]);
  const toggle = name =>
    setHidden(now => {
      const next = new Set(now);
      if (!next.delete(name)) next.add(name);
      return next;
    });
  const list = { onSelect: select, onHover: setHovered, last, hovered },
    clearFilters = () => {
      setQuery('');
      setLevel(null);
      setNear(null);
    };
  return (
    <Workspace
      work={work}
      className="quality"
      items={items}
      // An opened sign frames its findings and leaves everything around them in view.
      shown={level || query.trim() ? rows : items}
      selected={selected}
      focus={selected ? null : around}
      onGroup={group => {
        setChosen(null);
        setNear(new Set(group));
      }}
      hidden={hidden}
      toggleLayer={toggle}
      layers={layers}
      colours={COLOURS}
      marks={MARKS}
      hoveredIndex={hovered}
      hoverText={item => (item.findings.length ? causeOf(item.findings[0].code)[0] : size(item) ? `No findings, ${size(item)}` : 'No findings')}
      onSelect={select}
      onHover={setHovered}
      closest={18}
      padding={phone ? { top: 120, bottom: panel.size + 74, left: 34, right: 60 } : { top: 90, bottom: tall + 44, left: panel.size + 60, right: 110 }}
      keys={keys}
      panel={panel}
      panels={[panel]}
      style={{ '--dock': `${tall}px` }}
      exports={DOCUMENTS}
      findText="Features"
      find={words =>
        items
          .filter(item => words.every(word => item.text.includes(word)))
          .sort((a, b) => b.findings.length - a.findings.length)
          .slice(0, 40)
          .map(item => ({
            id: `feature-${item.index}`,
            label: item.name,
            terms: item.text.slice(0, 300),
            detail: item.findings.length ? causeOf(item.findings[0].code)[0] : 'No findings',
            icon: (
              <span style={{ '--c': LEVELS[item.level].colour, display: 'grid' }}>
                <Thumb item={item} mark={MARKS[item.layer]} width={26} height={26} pad={2} />
              </span>
            ),
            run: () => select(item.index),
          }))
      }
      table={table}
      setTable={setTable}
      data={{ 'data-table': table || undefined }}
      scene={scene}
      start={
        <>
          <h1>Check every feature before you use the file.</h1>
          <p>
            The server checks each geometry and tries to measure it. You see which features have findings, what each finding means, where they are, and what to
            correct in the source file.
          </p>
        </>
      }
    >
      <Side
        panel={panel}
        label={selected ? 'Finding' : 'Findings'}
        title={selected ? selected.name : result ? verdict(result) : work.failure ? 'The file could not be checked' : 'Checking every feature…'}
      >
        {work.failure ? (
          <Failure work={work} title="The file could not be checked" />
        ) : !result ? (
          <p className="side-wait">Checking every feature…</p>
        ) : selected ? (
          <Finding item={selected} file={file} onBack={() => select(null)} step={step} place={Math.max(place, 0)} total={place < 0 ? 0 : order.length} />
        ) : (
          <>
            <div className="side-body" ref={backTo}>
              <div className="verdict">
                <h1>{verdict(result)}</h1>
                {unplaced > 0 && (
                  <p>
                    {num(unplaced)} of them {unplaced === 1 ? 'has' : 'have'} no position, so {unplaced === 1 ? 'it is' : 'they are'} only in this list.
                  </p>
                )}
                <ExampleNote work={work} />
                <SampleCheck check={work.check} />
              </div>
              <Fold title="What was measured" note={`${num(summary.measured)} of ${num(summary.total_features)}`}>
                <ul className="results">
                  {resultsOf(summary).map(([status, count, meaning]) => (
                    <li key={status}>
                      <b>{num(count)}</b>
                      <span>
                        {STATUS[status]}
                        <small>{meaning}</small>
                      </span>
                    </li>
                  ))}
                </ul>
                {(totals?.area_m2 > 0 || totals?.length_m > 0) && (
                  <Facts
                    rows={[
                      totals.area_m2 > 0 && ['Total area', compact(totals.area_m2, 'm2')],
                      totals.length_m > 0 && ['Total length', compact(totals.length_m, 'm')],
                    ]}
                  />
                )}
              </Fold>
              <div className="side-tools">
                <label className="find">
                  <MagnifyingGlass weight="bold" />
                  <input
                    type="search"
                    value={query}
                    onChange={event => setQuery(event.target.value)}
                    placeholder="Search name, ID, cause or attribute"
                    aria-label="Search the features"
                  />
                </label>
                <div className="chips" role="group" aria-label="Show" data-scroll-x>
                  <button type="button" className="cat" aria-pressed={!level} onClick={() => setLevel(null)}>
                    All
                    <small>{num(items.length)}</small>
                  </button>
                  {Object.entries(LEVELS)
                    .filter(([key]) => counts[key])
                    .map(([key, entry]) => (
                      <button key={key} type="button" className="cat" aria-pressed={level === key} onClick={() => setLevel(level === key ? null : key)}>
                        <LevelMark level={key} />
                        {entry.name}
                        <small>{num(counts[key])}</small>
                      </button>
                    ))}
                </div>
                {near && (
                  <button type="button" className="near" onClick={() => setNear(null)}>
                    <span>{num(near.size)} findings from one place on the map</span>
                    <X weight="bold" aria-label="Show all findings" />
                  </button>
                )}
                {filtering && !near && rows.length > 0 && (
                  <p className="filtered" role="status">
                    <span>
                      Showing {num(rows.length)} of {num(items.length)} features{!rows.some(item => item.shape) && ', none with a position on the map'}
                    </span>
                    <button type="button" className="text" onClick={clearFilters}>
                      Clear
                    </button>
                  </p>
                )}
              </div>
              {causes.map(cause => {
                const [title, fix] = causeOf(cause.code),
                  kind = levelOf([cause]);
                return (
                  <Group key={`${cause.code}-${asked}-${filtering}`} items={cause.items} first={filtering || causes.length < 2 ? PAGE : FIRST} {...list}>
                    <header style={{ '--c': LEVELS[kind].colour }}>
                      <Sign kind={kind} size={18} />
                      <h2>{title}</h2>
                      <small>{num(cause.items.length)}</small>
                      <p>{fix}</p>
                    </header>
                  </Group>
                );
              })}
              {!causes.length && !filtering && summary.issue_count === 0 && (
                <p className="clear-note">
                  <CheckCircle weight="fill" /> The server reported nothing. It checks geometry and measurement only, not whether the survey is accurate on the
                  ground.
                </p>
              )}
              {clear.length > 0 &&
                (filtering || !causes.length ? (
                  <Group key={`clear-${asked}`} items={clear} {...list}>
                    <header style={{ '--c': LEVELS.CLEAR.colour }}>
                      <CheckCircle weight="fill" />
                      <h2>No findings</h2>
                      <small>{num(clear.length)}</small>
                    </header>
                  </Group>
                ) : (
                  <button type="button" className="text more" onClick={() => setLevel('CLEAR')}>
                    Show the {num(clear.length)} {clear.length === 1 ? 'feature' : 'features'} with no findings
                  </button>
                ))}
              {!rows.length && (
                <p className="none">
                  No feature matches.{' '}
                  <button type="button" className="text" onClick={clearFilters}>
                    Show all findings
                  </button>
                </p>
              )}
            </div>
          </>
        )}
      </Side>
      {result && !table && (
        <div className="dock-key" ref={dock}>
          <Key counts={counts} hidden={hidden} onToggle={toggle} />
          {items.length > 1 && <SurveyStrip items={items} selected={selected} hoveredIndex={hovered} onSelect={select} onHover={setHovered} />}
        </div>
      )}
      {table && (
        <DataTable
          items={rows}
          columns={COLUMNS}
          colours={COLOURS}
          marks={MARKS}
          selected={selected}
          hoveredIndex={hovered}
          onSelect={select}
          onHover={setHovered}
          onClose={() => setTable(false)}
        />
      )}
    </Workspace>
  );
}
