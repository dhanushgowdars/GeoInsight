import { useCallback, useDeferredValue, useMemo, useState } from 'react';
import { ArrowLeft, CaretRight, CheckCircle, MagnifyingGlass } from '@phosphor-icons/react';
import { compact, num } from '../../relief/lib/geo';
import { backTo } from '../../relief/lib/backTo';
import { usePhone } from '../../relief/lib/hooks';
import { saveJson } from '../../relief/lib/save';
import { usePanel } from '../../relief/lib/usePanel';
import { exact } from '../../relief/lib/units';
import { ExampleNote } from '../../relief/analysis/ExampleNote';
import { DataTable } from '../../relief/analysis/DataTable';
import { FileSlot } from '../../relief/analysis/FileSlot';
import { LeftOut, Method } from '../../relief/analysis/Notes';
import { SampleCheck } from '../../relief/analysis/SampleCheck';
import { Workspace } from '../../relief/analysis/Workspace';
import { saveResult } from '../../relief/analysis/sources';
import { useAnalysis } from '../../relief/analysis/useAnalysis';
import { Copy } from '../../relief/ui/Copy';
import { FeatureFacts } from '../../relief/ui/FeatureFacts';
import { Facts, Fold } from '../../relief/ui/Fold';
import { Side, Stepper } from '../../relief/ui/Panel';
import { Thumb } from '../../relief/ui/Thumb';
import { Choice } from '../../relief/ui/controls';
import { analyse } from '../../services/geospatialService';
import { PairPicture } from './PairPicture';
import { LOOKS, area, frameOf, outcome, relationsOf } from './relations';
import { topology as scene } from '../../relief/start/scenes/topology';
import './topology.css';

const ROLES = [
    { key: 'survey', name: 'Parcels', hint: 'A file with areas', kind: 'polygon' },
    { key: 'reference', name: 'Site boundary', hint: 'Optional, to find gaps', kind: 'polygon', optional: true },
  ],
  SOURCES = { survey: 'source_parcel', reference: 'reference_outline' },
  execute = (files, signal) => analyse('topology', { file_id: files.survey.metadata.id, reference_file_id: files.reference?.metadata.id || null }, signal);
const COLOURS = Object.fromEntries(Object.values(LOOKS).map(look => [look.name, look.colour])),
  MARKS = Object.fromEntries(Object.values(LOOKS).map(look => [look.name, look.mark]));
const COLUMNS = [
  { key: 'name', label: 'Name', width: 'minmax(220px, 2fr)', value: item => item.name },
  { key: 'layer', label: 'Kind', value: item => item.layer },
  { key: 'first', label: 'First parcel ID', value: item => item.issue?.feature_a ?? null, show: item => item.issue?.feature_a ?? '' },
  { key: 'second', label: 'Second parcel ID', value: item => item.issue?.feature_b ?? null, show: item => item.issue?.feature_b ?? '' },
  { key: 'id', label: 'Record ID', value: item => (item.result ? null : item.id), show: item => (item.result ? '' : item.id) },
  {
    key: 'area',
    label: 'Area',
    right: true,
    value: item => (item.unit === 'm2' ? item.planar : null),
    show: item => (item.unit === 'm2' && item.planar != null ? `${num(item.planar, 6)} m²` : ''),
  },
];
const GAP = {
  uncovered: [
    'Inside the site boundary, but in no parcel',
    'This part of the site lies in none of the parcels that were checked.',
    'The parcels cover the whole site.',
  ],
  outside: [
    'In a parcel, but outside the site boundary',
    'These parts of the parcels lie beyond the site boundary.',
    'No parcel extends beyond the site boundary.',
  ],
};

const Value = ({ value }) => (
  <div className="measured">
    <p className="amount">{area(value)}</p>
    <p>
      {exact(value)} m² <Copy value={value} label="Copy the exact value" />
    </p>
  </div>
);

const Letter = ({ second }) => (
  <i className="letter" style={{ '--c': LOOKS[second ? 'second' : 'first'].colour }} aria-hidden="true">
    {second ? 'B' : 'A'}
  </i>
);

/** One overlap: how large it is, between which parcels, and what the finding does and does not say. */
function Overlap({ item, result, frame, setFrame, onSelect }) {
  const { issue, pair } = item;
  return (
    <>
      <p className="statement">
        These parcel boundaries overlap by <b>{area(item.planar)}</b>.
      </p>
      <p className="exact">
        {exact(item.planar)} m² <Copy value={item.planar} label="Copy the exact value" />
      </p>
      <PairPicture item={item} width={380} height={230} detail />
      {item.shape && pair && (
        <Choice
          label="Map view"
          value={frame}
          options={[
            ['overlap', 'Zoom to overlap'],
            ['pair', 'Zoom to both parcels'],
          ]}
          onChange={setFrame}
        />
      )}
      {pair ? (
        <ul className="pair-list">
          {pair.map((parcel, i) => (
            <li key={parcel.index}>
              <button type="button" className="result" onClick={() => onSelect(parcel.index)}>
                <Letter second={i === 1} />
                <span>
                  <b dir="auto">{parcel.name}</b>
                  <small>{parcel.planar == null ? parcel.geometry_type : `Whole parcel ${compact(parcel.planar, parcel.unit)}`}</small>
                </span>
                <CaretRight />
              </button>
            </li>
          ))}
          <li className="shared-row">
            <i className="swatch" data-mark="strong" style={{ '--c': LOOKS.overlap.colour }} />
            <span>
              <b>Shared area</b>
              <small>Inside both boundaries, {area(item.planar)}</small>
            </span>
          </li>
        </ul>
      ) : (
        <p className="soft">
          The server names them {String(issue.feature_a)} and {String(issue.feature_b)}. This file uses an ID more than once, so the page cannot tell which
          parcels are meant.
        </p>
      )}
      <p className="soft limits">
        This is a finding about geometry only. It does not say which boundary is correct, or anything about ownership. Boundaries that only touch are not
        counted.
      </p>
      <Fold title="Finding as recorded" open>
        <Facts
          rows={[
            [
              'Finding',
              issue.code
                .replaceAll('_', ' ')
                .toLowerCase()
                .replace(/^./, letter => letter.toUpperCase()),
            ],
            ['Severity', issue.severity[0] + issue.severity.slice(1).toLowerCase()],
            ['First parcel ID', String(issue.feature_a)],
            ['Second parcel ID', String(issue.feature_b)],
            ['Grid', result.measurement_crs],
          ]}
        />
      </Fold>
    </>
  );
}

/** One overlap in the list: its plan, its size, and the two parcels in the colours of the plan. */
function Tile({ item, last, hovered, onSelect, onHover }) {
  return (
    <button
      type="button"
      className="tile-pair"
      data-last={last === item.index || undefined}
      data-over={hovered === item.index || undefined}
      onClick={() => onSelect(item.index)}
      onPointerEnter={event => event.pointerType === 'mouse' && onHover(item.index)}
      onPointerLeave={() => onHover(null)}
    >
      <PairPicture item={item} width={132} height={92} />
      <span>
        <b className="amount">
          {area(item.planar)}
          {item.planar >= 1e4 && <small>{num(item.planar, 0)} m²</small>}
        </b>
        {item.names.map((name, i) => (
          <small key={i} className="of" style={{ '--c': LOOKS[i ? 'second' : 'first'].colour }} dir="auto">
            {name}
          </small>
        ))}
      </span>
      <CaretRight />
    </button>
  );
}

/** Topology: where parcel boundaries overlap, and how the parcels fit a site boundary. */
export default function Topology() {
  const work = useAnalysis({ tool: 'topology', roles: ROLES, execute }),
    { files, result } = work,
    phone = usePhone(),
    panel = usePanel('topology', { side: -1 });
  const [chosen, setChosen] = useState(null),
    [last, setLast] = useState(null),
    [hovered, setHovered] = useState(null),
    [hidden, setHidden] = useState(() => new Set()),
    [list, setList] = useState('overlaps'),
    [query, setQuery] = useState(''),
    [table, setTable] = useState(false),
    [frame, setFrame] = useState('overlap'),
    asked = useDeferredValue(query);
  const [seen, setSeen] = useState(result);
  if (seen !== result) {
    setSeen(result);
    setChosen(null);
    setLast(null);
    setHovered(null);
    setHidden(new Set());
    setList('overlaps');
    setQuery('');
    if (!result) setTable(false);
  }
  const { parcels, boundary, overlaps, gaps } = useMemo(() => relationsOf(result, files), [result, files]);
  const items = useMemo(() => [...boundary, ...parcels, ...gaps, ...overlaps], [boundary, parcels, gaps, overlaps]);
  const conflicts = useMemo(() => {
    const map = new Map();
    overlaps.forEach(item => item.pair?.forEach(parcel => map.set(parcel.index, [...(map.get(parcel.index) || []), item])));
    return map;
  }, [overlaps]);
  const sorted = useMemo(() => [...overlaps].sort((a, b) => b.planar - a.planar || a.index - b.index), [overlaps]);
  const words = asked.trim().toLowerCase().split(/\s+/).filter(Boolean),
    tiles = sorted.filter(item => words.every(word => item.text.includes(word))),
    rows = parcels
      .filter(item => words.every(word => `${item.name} ${item.id} ${JSON.stringify(item.properties ?? {})}`.toLowerCase().includes(word)))
      .sort((a, b) => (conflicts.get(b.index)?.length || 0) - (conflicts.get(a.index)?.length || 0) || a.index - b.index);
  const selected = items.find(item => item.index === chosen) || null,
    mine = selected && conflicts.get(selected.index),
    order = selected?.issue ? sorted : null,
    place = order ? order.indexOf(selected) : -1;
  const select = useCallback(index => {
    setChosen(index);
    if (index != null) setLast(index);
    setFrame('overlap');
  }, []);
  const step = by => {
    const all = order || sorted;
    if (all.length) select(all[place < 0 ? (by > 0 ? 0 : all.length - 1) : (place + by + all.length) % all.length].index);
  };
  // An open overlap is shown with its own two parcels in two colours, and an open parcel with what overlaps it.
  const shown = useMemo(() => {
    if (selected?.issue)
      return [...(selected.pair || parcels).map((parcel, i) => (selected.pair ? { ...parcel, layer: LOOKS[i ? 'second' : 'first'].name } : parcel)), selected];
    if (selected?.gap) return [...boundary, ...parcels, selected];
    if (selected && mine) return [...new Set(mine.flatMap(item => item.pair)), ...mine];
    return items;
  }, [selected, mine, items, parcels, boundary]);
  // An overlap is framed with room around it, so its two parcels can be recognised.
  const focus = selected?.issue
    ? !selected.shape || (frame === 'pair' && selected.pair)
      ? selected.pair
      : [frameOf(selected, 2.4)]
    : selected?.gap && selected.shape
      ? [selected]
      : null;
  const layers = [
    ['overlap', overlaps.length],
    ['uncovered', gaps[0]?.shape ? 1 : 0],
    ['outside', gaps[1]?.shape ? 1 : 0],
    ['parcel', parcels.length],
    ['boundary', boundary.length],
  ]
    .filter(([, count]) => count)
    .map(([key, count]) => ({ name: LOOKS[key].name, count, kind: 'polygon' }));
  const toggle = name =>
    setHidden(now => {
      const next = new Set(now);
      if (!next.delete(name)) next.add(name);
      return next;
    });
  const legend =
    selected?.issue && selected.pair
      ? [
          ['first', selected.names[0]],
          ['second', selected.names[1]],
          ['overlap', 'Shared area'],
        ]
      : null;
  const documents = result && [
    {
      key: 'json',
      label: 'Topology report',
      format: 'JSON',
      detail: 'The server’s result and the source files',
      save: async (signal, now) => {
        await saveResult('geoinsight-topology-result.json', now.result, now.files, SOURCES, signal);
        return 'Topology report saved as JSON.';
      },
    },
    {
      key: 'geojson',
      label: 'Findings map',
      format: 'GeoJSON',
      detail: boundary.length ? 'Overlaps, gaps and areas outside' : 'Every overlap as a shape',
      save: async (_, now) => {
        saveJson(now.result.geojson, 'geoinsight-topology.geojson');
        return 'Findings map saved as GeoJSON.';
      },
    },
  ];
  const keys = { arrowleft: () => step(-1), arrowright: () => step(1) };
  const against = result?.boundary_comparison;
  return (
    <Workspace
      work={work}
      className="topology"
      items={items}
      shown={shown}
      selected={selected}
      marked={selected?.result ? null : selected}
      focus={focus}
      hidden={hidden}
      toggleLayer={selected ? null : toggle}
      layers={layers}
      colours={COLOURS}
      marks={MARKS}
      hoveredIndex={hovered}
      hoverText={item =>
        item.issue
          ? `Overlap of ${area(item.planar)}`
          : item.gap
            ? area(item.planar)
            : [
                item.planar != null && compact(item.planar, item.unit),
                conflicts.get(item.index) && `${num(conflicts.get(item.index).length)} ${conflicts.get(item.index).length === 1 ? 'overlap' : 'overlaps'}`,
              ]
                .filter(Boolean)
                .join(', ')
      }
      onSelect={select}
      onHover={setHovered}
      closest={19}
      padding={phone ? { top: 124, bottom: panel.size + 60, left: 34, right: 60 } : { top: 96, bottom: 116, left: 60, right: result ? panel.size + 110 : 110 }}
      style={{ '--dock': '0px' }}
      data={{ 'data-details': Boolean(result) || undefined, 'data-table': table || undefined }}
      keys={keys}
      panel={result ? panel : undefined}
      panels={[panel]}
      failTitle="The parcels could not be checked"
      exports={documents || undefined}
      findText="Overlaps and parcels"
      find={terms =>
        [...sorted, ...parcels]
          .filter(item => terms.every(word => (item.text || `${item.name} ${item.id} ${JSON.stringify(item.properties ?? {})}`.toLowerCase()).includes(word)))
          .slice(0, 40)
          .map(item => ({
            id: `item-${item.index}`,
            label: item.name,
            detail: item.issue ? `Overlap, ${area(item.planar)}` : 'Parcel',
            terms: item.text || `${item.id} ${JSON.stringify(item.properties ?? {})}`.slice(0, 300),
            icon: <i className="swatch" data-mark={MARKS[item.layer]} style={{ '--c': COLOURS[item.layer] }} />,
            run: () => select(item.index),
          }))
      }
      table={table}
      setTable={result ? setTable : undefined}
      scene={scene}
      start={
        <>
          <h1>Find parcel boundaries that overlap.</h1>
          <p>
            Every parcel is compared with every other. Add a site boundary as well to see which parts of the site lie in no parcel, and which parcels extend
            beyond it.
          </p>
        </>
      }
    >
      {result && (
        <>
          <Side panel={panel} at="right" label={selected ? 'Finding' : 'Findings'} title={selected ? selected.name : outcome(result)}>
            {selected && (
              <header className="side-head">
                <button type="button" className="back" onClick={() => select(null)}>
                  <ArrowLeft /> All findings
                </button>
                <span className="gap" />
                {order && <Stepper name="Overlap" place={place} total={order.length} step={step} />}
              </header>
            )}
            <div className="side-body" key={selected ? selected.index : 'list'} ref={selected ? undefined : backTo}>
              {selected ? (
                <>
                  <div className="side-title">
                    <h2 dir="auto">{selected.name}</h2>
                    {!selected.result && (
                      <p>
                        {selected.layer === LOOKS.boundary.name ? 'Site boundary' : 'Parcel'}, record {num(selected.record + 1)}
                        {selected.planar != null && `, ${compact(selected.planar, selected.unit)}`}
                      </p>
                    )}
                    {selected.gap && <p>{GAP[selected.gap][0]}</p>}
                  </div>
                  {selected.issue && <Overlap item={selected} result={result} frame={frame} setFrame={setFrame} onSelect={select} />}
                  {selected.gap && (
                    <>
                      <Value value={selected.planar} />
                      <p className="meaning">
                        {selected.planar > 0 ? GAP[selected.gap][1] : GAP[selected.gap][2]} All parts are measured together, on the same grid as the overlaps.
                      </p>
                    </>
                  )}
                  {!selected.result && (
                    <>
                      {selected.layer === LOOKS.parcel.name &&
                        (mine ? (
                          <section className="conflicts">
                            <h3>Overlaps {mine.length === 1 ? '1 other parcel' : `${num(mine.length)} other parcels`}</h3>
                            <div className="tiles">
                              {mine.map(item => (
                                <Tile key={item.index} item={item} onSelect={select} onHover={setHovered} />
                              ))}
                            </div>
                          </section>
                        ) : (
                          <p className="clear-note">
                            <CheckCircle weight="fill" />
                            {selected.status === 'FAILED'
                              ? 'This geometry was not measured, so it was not compared with the others.'
                              : result.issues_truncated
                                ? 'No overlap in the listed details.'
                                : 'No other parcel overlaps this one.'}
                          </p>
                        ))}
                      <FeatureFacts item={selected} file={(selected.layer === LOOKS.boundary.name ? files.reference : files.survey).metadata} />
                    </>
                  )}
                </>
              ) : (
                <>
                  <div className="verdict">
                    <h1>{outcome(result)}</h1>
                    <p>
                      {num(parcels.filter(item => item.status === 'MEASURED' && item.kind === 'polygon').length)} parcels were checked against each other.
                      {result.issues_truncated && ` Details are listed for the first ${num(overlaps.length)} pairs in file order.`}
                    </p>
                    <SampleCheck check={work.check} />
                    <ExampleNote work={work} />
                  </div>
                  {against ? (
                    <ul className="gaps">
                      {gaps.map(item => (
                        <li key={item.gap}>
                          <button
                            type="button"
                            data-last={last === item.index || undefined}
                            disabled={!item.shape}
                            onClick={() => select(item.index)}
                            onPointerEnter={event => event.pointerType === 'mouse' && setHovered(item.index)}
                            onPointerLeave={() => setHovered(null)}
                          >
                            <i className="swatch" data-mark={LOOKS[item.gap].mark} style={{ '--c': LOOKS[item.gap].colour }} />
                            <span>
                              {item.name}
                              <small>{GAP[item.gap][0]}</small>
                            </span>
                            <b>{item.planar > 0 ? area(item.planar) : 'None'}</b>
                            {item.shape && <CaretRight />}
                          </button>
                        </li>
                      ))}
                    </ul>
                  ) : (
                    <div className="add-boundary">
                      <p>Coverage was not checked. Add a site boundary to find the parts that no parcel covers.</p>
                      <FileSlot work={work} role={ROLES[1]} />
                    </div>
                  )}
                  <LeftOut groups={[['', result.excluded_features]]} />
                  <div className="list-tools">
                    <Choice
                      label="List"
                      value={list}
                      options={[
                        ['overlaps', `Overlaps ${num(overlaps.length)}`],
                        ['parcels', `Parcels ${num(parcels.length)}`],
                      ]}
                      onChange={setList}
                    />
                    <label className="find">
                      <MagnifyingGlass weight="bold" />
                      <input
                        type="search"
                        value={query}
                        onChange={event => setQuery(event.target.value)}
                        placeholder="Name or ID"
                        aria-label="Search parcels and overlaps"
                      />
                    </label>
                  </div>
                  {list === 'overlaps' ? (
                    tiles.length ? (
                      <div className="tiles">
                        <p>Largest first</p>
                        {tiles.map(item => (
                          <Tile key={item.index} item={item} last={last} hovered={hovered} onSelect={select} onHover={setHovered} />
                        ))}
                      </div>
                    ) : (
                      <p className="none">
                        {overlaps.length ? 'No overlap matches.' : 'No parcel boundaries overlap. Boundaries that only touch are not counted.'}
                      </p>
                    )
                  ) : rows.length ? (
                    <div className="rows">
                      {rows.map(item => (
                        <button
                          key={item.index}
                          type="button"
                          className="result"
                          data-last={last === item.index || undefined}
                          data-over={hovered === item.index || undefined}
                          style={{ '--c': conflicts.has(item.index) ? LOOKS.overlap.colour : LOOKS.parcel.colour }}
                          onClick={() => select(item.index)}
                          onPointerEnter={event => event.pointerType === 'mouse' && setHovered(item.index)}
                          onPointerLeave={() => setHovered(null)}
                        >
                          <Thumb item={item} mark="plain" width={40} height={40} />
                          <span>
                            <b dir="auto">{item.name}</b>
                            <small>
                              {conflicts.has(item.index)
                                ? `Overlaps ${num(conflicts.get(item.index).length)} ${conflicts.get(item.index).length === 1 ? 'parcel' : 'parcels'}`
                                : item.status === 'FAILED'
                                  ? 'Not checked'
                                  : 'No overlap'}
                              {item.planar != null && `, ${compact(item.planar, item.unit)}`}
                            </small>
                          </span>
                          <CaretRight />
                        </button>
                      ))}
                    </div>
                  ) : (
                    <p className="none">No parcel matches.</p>
                  )}
                  <Method
                    result={result}
                    how="The server moves all parcels onto one flat grid and measures the area each pair shares. Uncovered parts are found only against a site boundary that you supply. It does not decide which boundary is correct."
                  />
                </>
              )}
            </div>
          </Side>
          {!table && (
            <ul className="legend" aria-label="Map key">
              {(
                legend ||
                layers
                  .filter(layer => shown.some(item => item.layer === layer.name))
                  .map(layer => [Object.keys(LOOKS).find(key => LOOKS[key].name === layer.name), layer.name])
              ).map(([key, label]) => (
                <li key={key} data-off={hidden.has(LOOKS[key].name) || undefined}>
                  <i className="swatch" data-mark={LOOKS[key].mark} style={{ '--c': LOOKS[key].colour }} />
                  <span dir="auto">{label}</span>
                </li>
              ))}
            </ul>
          )}
          {table && (
            <DataTable
              items={items.filter(item => item.shape || item.issue || !item.result)}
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
        </>
      )}
    </Workspace>
  );
}
