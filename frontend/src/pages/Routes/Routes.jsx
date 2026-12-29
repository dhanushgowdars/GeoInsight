import { useCallback, useEffect, useMemo, useState } from 'react';
import { ArrowLeft, CaretDown, CaretRight, Info, Warning, X } from '@phosphor-icons/react';
import { compact, num } from '../../relief/lib/geo';
import { useCalm, usePhone } from '../../relief/lib/hooks';
import { useMore } from '../../relief/lib/useMore';
import { usePanel } from '../../relief/lib/usePanel';
import { saveJson } from '../../relief/lib/save';
import { exact } from '../../relief/lib/units';
import { useDock } from '../../relief/lib/useDock';
import { DataTable } from '../../relief/analysis/DataTable';
import { LeftOut, Method } from '../../relief/analysis/Notes';
import { ExampleNote } from '../../relief/analysis/ExampleNote';
import { SampleCheck } from '../../relief/analysis/SampleCheck';
import { Workspace } from '../../relief/analysis/Workspace';
import { saveResult } from '../../relief/analysis/sources';
import { useAnalysis } from '../../relief/analysis/useAnalysis';
import { Copy } from '../../relief/ui/Copy';
import { FeatureFacts } from '../../relief/ui/FeatureFacts';
import { Grip, PanelToggle, Stepper } from '../../relief/ui/Panel';
import { Thumb } from '../../relief/ui/Thumb';
import { Tip } from '../../relief/ui/Tip';
import { Choice } from '../../relief/ui/controls';
import { analyse } from '../../services/geospatialService';
import { Lane } from './Lane';
import { LOOKS, crossingsOf, outcome } from './crossings';
import { routes as scene } from '../../relief/start/scenes/routes';
import './routes.css';

const ROLES = [
    { key: 'route', name: 'Routes', hint: 'A file with lines', kind: 'line' },
    { key: 'zone', name: 'Zones', hint: 'A file with areas', kind: 'polygon' },
  ],
  SOURCES = { route: 'source_route', zone: 'source_zone' },
  execute = (files, signal) => analyse('route-zones', { route_file_id: files.route.metadata.id, zone_file_id: files.zone.metadata.id }, signal);
const COLOURS = Object.fromEntries(Object.values(LOOKS).map(look => [look.name, look.colour])),
  MARKS = Object.fromEntries(Object.values(LOOKS).map(look => [look.name, look.mark]));
const metres = item => (item.unit === 'm' ? item.planar : null);
const COLUMNS = [
  { key: 'name', label: 'Name', width: 'minmax(200px, 2fr)', value: item => item.name },
  { key: 'layer', label: 'Kind', value: item => item.layer },
  { key: 'route', label: 'Route ID', value: item => item.routeId ?? null, show: item => item.routeId ?? '' },
  { key: 'zone', label: 'Zone ID', value: item => item.zoneId ?? null, show: item => item.zoneId ?? '' },
  { key: 'id', label: 'Record ID', value: item => (item.result ? null : item.id), show: item => (item.result ? '' : item.id) },
  { key: 'length', label: 'Length', right: true, value: metres, show: item => (metres(item) == null ? '' : `${num(metres(item), 6)} m`) },
];

const Exact = ({ name, value }) => (
  <div>
    <dt>{name}</dt>
    <dd>
      {exact(value)} m <Copy value={value} label={`Copy ${name.toLowerCase()}`} />
    </dd>
  </div>
);
const Crossing = ({ item, title, onSelect, onHover }) => (
  <button
    type="button"
    className="result"
    style={{ '--c': LOOKS.inside.colour }}
    onClick={() => onSelect(item.index)}
    onPointerEnter={event => event.pointerType === 'mouse' && onHover(item.index)}
    onPointerLeave={() => onHover(null)}
  >
    <Thumb item={item} width={40} height={40} />
    <span>
      <b dir="auto">{title}</b>
      <small>
        {compact(item.planar, 'm')} inside{item.parts > 1 && `, in ${num(item.parts)} pieces`}
      </small>
    </span>
    <CaretRight />
  </button>
);

/** Exact values for the whole result, one route, one zone, or one crossing. */
function Details({ panel, selected, lane, result, lanes, sections, files, place, total, step, onSelect, onHover, onClose }) {
  const list = { onSelect, onHover },
    crossing = selected?.section ? selected : null,
    inZone = selected && !crossing && !lane ? sections.filter(item => item.zone === selected) : [],
    { summary } = result;
  return (
    <aside className="side right" aria-label="Exact values">
      <Grip panel={panel} label="Resize the details" />
      <header className="side-head">
        {selected ? (
          <button type="button" className="back" onClick={() => onSelect(null)}>
            <ArrowLeft /> All values
          </button>
        ) : (
          <b>Exact values</b>
        )}
        <span className="gap" />
        {(lane || crossing) && <Stepper name={crossing ? 'Crossing' : 'Route'} place={place} total={total} step={step} />}
        <Tip label="Close" keys="E">
          <button type="button" className="icon" onClick={onClose}>
            <X />
          </button>
        </Tip>
      </header>
      <div className="side-body" key={selected?.index ?? 'all'}>
        {crossing ? (
          <>
            <div className="side-title">
              <h2 dir="auto">{crossing.name}</h2>
              <p>The part of this route that lies in this zone</p>
            </div>
            <div className="measured">
              <p className="amount">{compact(crossing.planar, 'm')}</p>
              <p>
                {exact(crossing.planar)} m <Copy value={crossing.planar} label="Copy the exact value" />
                {crossing.parts > 1 && (
                  <>
                    <br />
                    The route enters the zone more than once. This is the total of {num(crossing.parts)} pieces.
                  </>
                )}
              </p>
            </div>
            <div className="ends">
              {lanes[crossing.lane].route && (
                <button type="button" className="result" style={{ '--c': LOOKS.route.colour }} onClick={() => onSelect(lanes[crossing.lane].route.index)}>
                  <Thumb item={lanes[crossing.lane].route} width={40} height={40} />
                  <span>
                    <b dir="auto">{lanes[crossing.lane].name}</b>
                    <small>Route, {compact(lanes[crossing.lane].length_m, 'm')}</small>
                  </span>
                  <CaretRight />
                </button>
              )}
              {crossing.zone ? (
                <button type="button" className="result" style={{ '--c': LOOKS.zone.colour }} onClick={() => onSelect(crossing.zone.index)}>
                  <Thumb item={crossing.zone} mark="dots" width={40} height={40} />
                  <span>
                    <b dir="auto">{crossing.zoneName}</b>
                    <small>Zone, {compact(crossing.zone.planar, 'm2')}</small>
                  </span>
                  <CaretRight />
                </button>
              ) : (
                <p className="soft">The zone file uses the ID {String(crossing.zoneId)} more than once here, so the page cannot tell which zone is meant.</p>
              )}
            </div>
          </>
        ) : lane ? (
          <>
            <div className="side-title">
              <h2 dir="auto">{lane.name}</h2>
              <p>Route, {compact(lane.length_m, 'm')}</p>
            </div>
            <dl className="values">
              <Exact name="Whole route" value={lane.length_m} />
              <Exact name="Inside any zone" value={lane.inside_any_zone_m} />
              <Exact name="Outside every zone" value={lane.outside_all_zones_m} />
            </dl>
            <h3>{lane.sections.length ? 'Zones on this route' : 'This route enters no zone'}</h3>
            <div className="ends">
              {lane.sections.map(item => (
                <Crossing key={item.index} item={item} title={item.zoneName} {...list} />
              ))}
            </div>
            {lane.sections.length > 1 && (
              <p className="soft">Zones can overlap, so these lengths can add up to more than “Inside any zone”, which counts each part once.</p>
            )}
            {lane.route && <FeatureFacts item={lane.route} file={files.route.metadata} />}
          </>
        ) : selected ? (
          <>
            <div className="side-title">
              <h2 dir="auto">{selected.name}</h2>
              <p>
                {selected.layer === LOOKS.zone.name ? 'Zone' : 'Route file'}, record {num(selected.record + 1)}
                {selected.planar != null && `, ${compact(selected.planar, selected.unit)}`}
              </p>
            </div>
            {selected.layer === LOOKS.zone.name && (
              <>
                <h3>{inZone.length ? 'Routes in this zone' : 'No route enters this zone'}</h3>
                <div className="ends">
                  {inZone.map(item => (
                    <Crossing key={item.index} item={item} title={lanes[item.lane].name} {...list} />
                  ))}
                </div>
              </>
            )}
            <FeatureFacts item={selected} file={(selected.layer === LOOKS.zone.name ? files.zone : files.route).metadata} />
          </>
        ) : (
          <>
            <dl className="values">
              <div>
                <dt>Routes</dt>
                <dd>{num(summary.route_count)}</dd>
              </div>
              <div>
                <dt>Zones</dt>
                <dd>{num(summary.zone_count)}</dd>
              </div>
              <div>
                <dt>Routes that enter a zone</dt>
                <dd>{num(summary.routes_crossing_zones)}</dd>
              </div>
              <Exact name="Length inside any zone" value={summary.total_length_inside_any_zone_m} />
            </dl>
            <LeftOut
              groups={[
                [files.route.metadata.filename, result.excluded_features.routes],
                [files.zone.metadata.filename, result.excluded_features.zones],
              ]}
            />
            <Method
              open
              result={result}
              how="The server moves routes and zones onto one flat grid and measures the parts of each line that lie inside an area. Zones can overlap: the length for a single zone counts all of it, and the totals count each part of a route once. Travel time, direction and traffic are not considered."
            />
          </>
        )}
      </div>
    </aside>
  );
}

/** Routes and zones: how much of each line lies inside which area. */
export default function Routes() {
  const work = useAnalysis({ tool: 'routes', roles: ROLES, execute }),
    { files, result } = work,
    phone = usePhone(),
    calm = useCalm(),
    [dock, tall] = useDock(),
    panel = usePanel('routes', { low: 280, share: 0.46, phoneShare: 0.5 }),
    aside = usePanel('details', { side: -1, phoneShare: 0.72, rise: '--over' }),
    { attach, more, next: scrollOn, show: reveal } = useMore('.lane-row');
  const [chosen, setChosen] = useState(null),
    [hovered, setHovered] = useState(null),
    [hidden, setHidden] = useState(() => new Set()),
    [order, setOrder] = useState('file'),
    [details, setDetails] = useState(false),
    [table, setTable] = useState(false);
  const [seen, setSeen] = useState(result);
  if (seen !== result) {
    setSeen(result);
    setChosen(null);
    setHovered(null);
    setHidden(new Set());
    if (!result) {
      setDetails(false);
      setTable(false);
    }
  }
  const { zones, routes, lanes, sections } = useMemo(() => crossingsOf(result, files), [result, files]);
  const items = useMemo(() => [...zones, ...routes, ...sections], [zones, routes, sections]);
  const selected = items.find(item => item.index === chosen) || null,
    lane = selected && lanes.find(entry => entry.route === selected);
  const select = useCallback(index => {
    setChosen(index);
    if (index != null && !matchMedia('(max-width: 760px)').matches) setDetails(true);
  }, []);
  // A chosen route, zone or crossing stays on the map with what belongs to it.
  const shown = useMemo(() => {
    if (!selected || !result) return items;
    if (selected.section) return [selected.zone, lanes[selected.lane].route, selected].filter(Boolean);
    if (lane) return [...zones, lane.route, ...lane.sections];
    const inside = sections.filter(item => item.zone === selected);
    return [selected, ...new Set(inside.map(item => lanes[item.lane].route).filter(Boolean)), ...inside];
  }, [selected, lane, items, zones, sections, lanes, result]);
  const longest = Math.max(...lanes.map(entry => entry.length_m), 1e-9),
    listed =
      order === 'file'
        ? lanes
        : [...lanes].sort((a, b) => (order === 'inside' ? b.inside_any_zone_m - a.inside_any_zone_m : b.length_m - a.length_m) || a.at - b.at);
  const layers = [
    ['inside', sections.length],
    ['route', routes.length],
    ['zone', zones.length],
  ]
    .filter(([, count]) => count)
    .map(([key, count]) => ({ name: LOOKS[key].name, label: key === 'inside' ? 'Parts inside a zone' : undefined, count, kind: LOOKS[key].kind }));
  const bottom = result ? tall + 34 : phone ? 260 : 120;
  const documents = result && [
    {
      key: 'json',
      label: 'Route report',
      format: 'JSON',
      detail: 'The server’s result and both source files',
      save: async (signal, now) => {
        await saveResult('geoinsight-routes-result.json', now.result, now.files, SOURCES, signal);
        return 'Route report saved as JSON.';
      },
    },
    {
      key: 'geojson',
      label: 'Parts inside zones',
      format: 'GeoJSON',
      detail: 'Every crossing as a line with its length',
      save: async (_, now) => {
        saveJson(now.result.intersection_geojson, 'geoinsight-routes.geojson');
        return 'Parts inside zones saved as GeoJSON.';
      },
    },
  ];
  // A crossing steps to the next crossing in the order of the list, a route to the next route.
  const crossings = listed.flatMap(entry => entry.sections);
  const step = by => {
    if (selected?.section) {
      const at = crossings.indexOf(selected);
      select(crossings[(at + by + crossings.length) % crossings.length].index);
      return;
    }
    const at = listed.findIndex(entry => entry === lane || entry.at === selected?.lane),
      next = listed[at < 0 ? (by > 0 ? 0 : listed.length - 1) : (at + by + listed.length) % listed.length];
    if (next?.route) select(next.route.index);
  };
  // A route picked on the map, or with the keys, comes into view in the list.
  useEffect(() => {
    if (chosen != null) reveal('[data-on]');
  }, [chosen, reveal, order, panel.shut]);
  const keys = {
    e: () => result && setDetails(!details),
    arrowleft: () => step(-1),
    arrowright: () => step(1),
    escape: () => setDetails(false),
  };
  return (
    <Workspace
      work={work}
      className="routes"
      items={items}
      shown={shown}
      selected={selected}
      marked={result ? null : selected}
      focus={selected?.shape ? [selected] : null}
      hidden={hidden}
      toggleLayer={
        selected
          ? null
          : name =>
              setHidden(now => {
                const next = new Set(now);
                if (!next.delete(name)) next.add(name);
                return next;
              })
      }
      layers={layers}
      colours={COLOURS}
      marks={MARKS}
      hoveredIndex={hovered}
      hoverText={item =>
        item.section
          ? `${compact(item.planar, 'm')} inside`
          : [item.layer === LOOKS.zone.name ? 'Zone' : 'Route', item.planar != null && compact(item.planar, item.unit)].filter(Boolean).join(', ')
      }
      onSelect={select}
      onHover={setHovered}
      padding={phone ? { top: 124, bottom, left: 34, right: 60 } : { top: 100, bottom, left: 60, right: details ? aside.size + 110 : 110 }}
      style={{ '--dock': `${tall}px` }}
      data={{ 'data-table': table || undefined, 'data-details': details || undefined, 'data-result': Boolean(result) || undefined }}
      keys={keys}
      panel={result ? panel : undefined}
      panels={[panel, aside]}
      failTitle="The routes could not be checked"
      exports={documents || undefined}
      findText="Routes, zones and crossings"
      find={words =>
        [...routes, ...zones, ...sections]
          .filter(item => words.every(word => `${item.name} ${item.id ?? ''} ${JSON.stringify(item.properties ?? {})}`.toLowerCase().includes(word)))
          .slice(0, 40)
          .map(item => ({
            id: `item-${item.index}`,
            label: item.name,
            detail: item.section ? `${compact(item.planar, 'm')} inside` : item.layer === LOOKS.zone.name ? 'Zone' : 'Route',
            terms: JSON.stringify(item.properties ?? {}).slice(0, 300),
            icon: <i className="swatch" data-kind={item.kind} data-mark={MARKS[item.layer]} style={{ '--c': COLOURS[item.layer] }} />,
            run: () => select(item.index),
          }))
      }
      table={table}
      setTable={result ? setTable : undefined}
      scene={scene}
      start={
        <>
          <h1>See how much of a route lies in each zone.</h1>
          <p>Choose a file with routes and one with zones. Each route is measured inside and outside, and every crossing gets its own length.</p>
        </>
      }
    >
      {result && !table && (
        <section ref={dock} className="dock" aria-label="Routes" data-shut={panel.shut || undefined}>
          {!panel.shut && <Grip panel={panel} />}
          <PanelToggle panel={panel} />
          <div className="dock-in">
            <div className="dock-top">
              <div className="told">
                <h1>{outcome(result.summary)}</h1>
                {result.summary.routes_crossing_zones > 0 && (
                  <p>{compact(result.summary.total_length_inside_any_zone_m, 'm')} of route lies inside at least one zone.</p>
                )}
                {result.partial && (
                  <button
                    type="button"
                    className="partial"
                    onClick={() => {
                      setChosen(null);
                      setDetails(true);
                    }}
                  >
                    <Warning weight="fill" /> Some features were left out. See which
                  </button>
                )}
                <SampleCheck check={work.check} />
                <ExampleNote work={work} />
              </div>
              <div className="dock-side">
                {lanes.length > 1 && (
                  <Choice
                    label="Order of the routes"
                    value={order}
                    options={[
                      ['file', 'File order'],
                      ['length', 'Longest'],
                      ['inside', 'Most inside'],
                    ]}
                    onChange={setOrder}
                  />
                )}
                <button type="button" className="labelled" aria-pressed={details} onClick={() => setDetails(!details)}>
                  <Info />
                  <span>Exact values</span>
                </button>
              </div>
            </div>
            <div ref={attach} className="lanes" role="table" hidden={panel.shut} aria-label="Length of each route inside and outside zones">
              <div className="lane-head" role="row">
                <span role="columnheader">Route</span>
                <span role="columnheader">
                  <i className="swatch" data-kind="line" style={{ '--c': LOOKS.inside.colour, height: 8 }} /> Inside a zone
                  <i className="swatch" data-kind="line" style={{ '--c': LOOKS.route.colour }} /> Outside
                  <small>Drawn to one scale, from the start in the file to the end</small>
                </span>
                <span role="columnheader">Inside</span>
                <span role="columnheader">Outside</span>
              </div>
              {listed.map(entry => {
                const on = entry === lane || entry.at === selected?.lane,
                  over = hovered != null && (entry.route?.index === hovered || entry.sections.some(item => item.index === hovered));
                return (
                  <div
                    key={entry.at}
                    role="row"
                    className="lane-row"
                    data-on={on || undefined}
                    data-over={over || undefined}
                    data-off={(selected && !on && !(selected.layer === LOOKS.zone.name && entry.sections.some(item => item.zone === selected))) || undefined}
                    onClick={() => entry.route && select(entry.route.index)}
                    onPointerEnter={event => event.pointerType === 'mouse' && setHovered(entry.route?.index ?? null)}
                    onPointerLeave={() => setHovered(null)}
                  >
                    <span role="rowheader">
                      <button type="button" dir="auto" title={entry.name} aria-pressed={on} disabled={!entry.route}>
                        {entry.name}
                      </button>
                    </span>
                    <span role="cell">
                      <Lane
                        lane={entry}
                        longest={longest}
                        hovered={hovered}
                        picked={chosen}
                        onSelect={select}
                        onHover={index => setHovered(index ?? entry.route?.index ?? null)}
                      />
                    </span>
                    <b role="cell">{entry.inside_any_zone_m > 0 ? compact(entry.inside_any_zone_m, 'm') : 'None'}</b>
                    <b role="cell">{entry.outside_all_zones_m > 0 ? compact(entry.outside_all_zones_m, 'm') : 'None'}</b>
                    {on && entry.sections.length > 0 && (
                      <div role="cell" className="lane-parts">
                        {entry.sections.map(item => (
                          <button
                            key={item.index}
                            type="button"
                            aria-pressed={item === selected}
                            onClick={event => {
                              event.stopPropagation();
                              select(item === selected ? entry.route.index : item.index);
                            }}
                            onPointerEnter={event => event.pointerType === 'mouse' && setHovered(item.index)}
                            onPointerLeave={() => setHovered(entry.route?.index ?? null)}
                          >
                            <span dir="auto">{item.zoneName}</span> <b>{compact(item.planar, 'm')}</b>
                          </button>
                        ))}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
            {more > 0 && !panel.shut && !phone && (
              <button type="button" className="lanes-more" onClick={() => scrollOn(calm)}>
                {num(more)} more {more === 1 ? 'route' : 'routes'} below <CaretDown weight="bold" />
              </button>
            )}
          </div>
        </section>
      )}
      {result && details && (
        <Details
          panel={aside}
          place={selected?.section ? crossings.indexOf(selected) : listed.indexOf(lane)}
          total={selected?.section ? crossings.length : listed.length}
          step={step}
          selected={selected}
          lane={lane}
          result={result}
          lanes={lanes}
          sections={sections}
          files={files}
          onSelect={select}
          onHover={setHovered}
          onClose={() => setDetails(false)}
        />
      )}
      {table && (
        <DataTable
          items={[...sections, ...routes, ...zones]}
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
