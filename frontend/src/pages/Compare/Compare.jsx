import { useCallback, useMemo, useRef, useState } from 'react';
import { ArrowLeft, ArrowsLeftRight, Info, Warning, X } from '@phosphor-icons/react';
import { compact, num } from '../../relief/lib/geo';
import { usePhone } from '../../relief/lib/hooks';
import { usePanel } from '../../relief/lib/usePanel';
import { saveJson } from '../../relief/lib/save';
import { exact } from '../../relief/lib/units';
import { useDock } from '../../relief/lib/useDock';
import { DataTable } from '../../relief/analysis/DataTable';
import { LeftOut, Method } from '../../relief/analysis/Notes';
import { ExampleNote } from '../../relief/analysis/ExampleNote';
import { SampleCheck } from '../../relief/analysis/SampleCheck';
import { Workspace } from '../../relief/analysis/Workspace';
import { resultItem, saveResult, sourceItems } from '../../relief/analysis/sources';
import { useAnalysis } from '../../relief/analysis/useAnalysis';
import { Copy } from '../../relief/ui/Copy';
import { FeatureFacts } from '../../relief/ui/FeatureFacts';
import { Grip, PanelToggle } from '../../relief/ui/Panel';
import { Tip } from '../../relief/ui/Tip';
import { Choice } from '../../relief/ui/controls';
import { analyse } from '../../services/geospatialService';
import { buildSurveyChangeBrief, changeBriefDownloadName } from '../SpatialIntelligence/surveyChangeBrief.mjs';
import { Divider } from './Divider';
import { OverlapRuler } from './OverlapRuler';
import { CHANGE, SURVEYS, ground, outcome, part } from './compareView';
import { compare as scene } from '../../relief/start/scenes/compare';
import './compare.css';

const ROLES = [
    { key: 'baseline', name: 'Earlier survey', hint: 'A file with areas', kind: 'polygon' },
    { key: 'current', name: 'Later survey', hint: 'A file with areas', kind: 'polygon' },
  ],
  SOURCES = { baseline: 'baseline_outline', current: 'current_outline' },
  execute = (files, signal) => analyse('compare', { baseline_file_id: files.baseline.metadata.id, current_file_id: files.current.metadata.id }, signal);
const LOOKS = { ...CHANGE, ...SURVEYS },
  COLOURS = Object.fromEntries(Object.values(LOOKS).map(entry => [entry.name, entry.colour])),
  MARKS = Object.fromEntries(Object.values(LOOKS).map(entry => [entry.name, entry.mark])),
  // On their own map the surveys are solid shapes, so each one can be read as a whole.
  WHOLE = { ...COLOURS, 'Earlier survey': '#ffc46b', 'Later survey': '#8fd0ff' },
  WHOLE_MARKS = { ...MARKS, 'Earlier survey': 'hatch', 'Later survey': 'plain' };
const VIEWS = [
  ['change', 'Change'],
  ['swipe', 'Before and after'],
  ['side', 'Side by side'],
];
const COLUMNS = [
  { key: 'name', label: 'Name', width: 'minmax(180px, 1.6fr)', value: item => item.name },
  { key: 'layer', label: 'Part of', value: item => item.layer },
  { key: 'id', label: 'Record ID', value: item => (item.result ? null : item.id), show: item => (item.result ? '' : item.id) },
  { key: 'geometry', label: 'Geometry', value: item => item.geometry_type },
  {
    key: 'area',
    label: 'Area',
    right: true,
    value: item => (item.unit === 'm2' ? item.planar : null),
    show: item => (item.unit === 'm2' && item.planar != null ? `${num(item.planar)} m²` : ''),
  },
];
/** Two maps that show the same place. Moving either one moves the other. */
function useLinked() {
  const maps = useRef({});
  return useCallback((key, map) => {
    maps.current[key] = map;
    const other = () => {
      const found = maps.current[key === 'main' ? 'after' : 'main'];
      return found && found !== map && found.getCanvas()?.isConnected ? found : null;
    };
    const view = from => ({ center: from.getCenter(), zoom: from.getZoom(), bearing: from.getBearing(), pitch: from.getPitch() });
    map.on('move', event => {
      const target = other();
      // The map that answers must not answer back.
      if (!target || map.linking) return;
      target.linking = true;
      target.setMaxZoom(map.getMaxZoom());
      // A move by hand counts as one on both maps, so neither jumps back later.
      target.jumpTo(view(map), event.originalEvent && { originalEvent: event.originalEvent });
      target.linking = false;
    });
    if (key === 'after' && other()) {
      map.linking = true;
      map.setMaxZoom(other().getMaxZoom());
      map.jumpTo(view(other()));
      map.linking = false;
    }
  }, []);
}

const METRICS = [
  [
    'Area in square metres',
    [
      ['Earlier survey', 'baseline_area_m2'],
      ['Later survey', 'current_area_m2'],
      ['Added', 'added_area_m2', 'Only in the later survey'],
      ['Removed', 'removed_area_m2', 'Only in the earlier survey'],
      ['Unchanged', 'overlap_area_m2', 'In both surveys'],
      ['In either survey', 'union_area_m2', 'The three above together'],
      ['Overall change', 'net_change_m2', 'Later survey minus earlier survey'],
    ],
  ],
  [
    'How much of it is unchanged',
    [
      ['Of the earlier survey', 'overlap_pct_of_baseline'],
      ['Of the later survey', 'overlap_pct_of_current'],
      ['Of the area in either survey', 'intersection_over_union_pct'],
    ],
  ],
];
function Details({ panel, result, item, file, files, onClose, onClear }) {
  const { metrics } = result;
  return (
    <aside className="side right" aria-label="Exact values">
      <Grip panel={panel} label="Resize the details" />
      <header className="side-head">
        {item ? (
          <button type="button" className="back" onClick={onClear}>
            <ArrowLeft /> All values
          </button>
        ) : (
          <b>Exact values</b>
        )}
        <span className="gap" />
        <Tip label="Close" keys="E">
          <button type="button" className="icon" onClick={onClose}>
            <X />
          </button>
        </Tip>
      </header>
      <div className="side-body">
        {item ? (
          <>
            <div className="side-title">
              <h2 dir="auto">{item.name}</h2>
              <p>
                {item.layer}, record {num(item.record + 1)} of {num(file.feature_count)}
              </p>
            </div>
            {item.planar != null && (
              <div className="measured">
                <p className="amount">{compact(item.planar, item.unit)}</p>
                <p>
                  {exact(item.planar)} m² <Copy value={item.planar} label="Copy the exact value" />
                </p>
              </div>
            )}
            <FeatureFacts item={item} file={file} />
          </>
        ) : (
          <>
            <p className="soft">Every value as the server returned it. The figures under the map are the same values, rounded.</p>
            {METRICS.map(([title, rows]) => (
              <section key={title} className="metrics">
                <h3>{title}</h3>
                <dl className="values">
                  {rows.map(([name, key, meaning]) => (
                    <div key={key}>
                      <dt>
                        {name}
                        {meaning && <small>{meaning}</small>}
                      </dt>
                      <dd>
                        {key === 'net_change_m2' && metrics[key] > 0 && '+'}
                        {exact(metrics[key])} {key.endsWith('m2') ? 'm²' : '%'}
                        <Copy value={metrics[key]} label={`Copy ${name.toLowerCase()}`} />
                      </dd>
                    </div>
                  ))}
                </dl>
              </section>
            ))}
            <LeftOut
              groups={[
                [files.baseline.metadata.filename, result.excluded_features.baseline],
                [files.current.metadata.filename, result.excluded_features.current],
              ]}
            />
            <Method
              open
              result={result}
              how="The server joins all areas of each file into one footprint on a flat grid, then compares the two footprints. It does not match single parcels, names or attributes, and it does not look at imagery."
            />
          </>
        )}
      </div>
    </aside>
  );
}

/** Compare: how the outlines of two surveys differ. */
export default function Compare() {
  const work = useAnalysis({ tool: 'compare', roles: ROLES, execute }),
    { files, result } = work,
    phone = usePhone(),
    [dock, tall] = useDock(),
    link = useLinked(),
    panel = usePanel('compare', { low: 250, share: 0.6, phoneShare: 0.5 }),
    aside = usePanel('details', { side: -1, phoneShare: 0.72, rise: '--over' });
  const [view, setView] = useState('change'),
    [chosen, setChosen] = useState(null),
    [hovered, setHovered] = useState(null),
    [hidden, setHidden] = useState(() => new Set()),
    [details, setDetails] = useState(false),
    [table, setTable] = useState(false);
  const [seen, setSeen] = useState(files);
  if (seen !== files) {
    setSeen(files);
    setChosen(null);
    setHovered(null);
    setHidden(new Set());
    if (!result) {
      setDetails(false);
      setTable(false);
    }
  }
  const { baseline: before, current: after } = files;
  const items = useMemo(() => {
    const earlier = sourceItems(before, SURVEYS.baseline.name, 10),
      later = sourceItems(after, SURVEYS.current.name, 10 + earlier.length),
      change = Object.keys(CHANGE).flatMap((key, index) => {
        const feature = result?.change_geojson.features.find(entry => entry.properties.category === key && entry.geometry);
        return feature
          ? [resultItem(feature, { index, change: key, name: CHANGE[key].name, layer: CHANGE[key].name, planar: feature.properties.area_m2, unit: 'm2' })]
          : [];
      });
    return [...change, ...earlier, ...later];
  }, [before, after, result]);
  const brief = useMemo(() => (result ? buildSurveyChangeBrief(result) : null), [result]);
  const selected = items.find(item => item.index === chosen) || null,
    only = name => items.filter(item => item.layer === name),
    isChange = view === 'change' || !result;
  const select = index => {
    setChosen(index);
    // A piece of change is only visible on the change map.
    if (index != null && index < 10) setView('change');
  };
  const look = key => {
    setView(key);
    setHovered(null);
    if (key !== 'change' && chosen != null && chosen < 10) setChosen(null);
  };
  const layers = [...new Set(items.map(item => item.layer))].map(name => ({
    name,
    count: only(name).length,
    kind: 'polygon',
  }));
  const earlier = useMemo(() => items.filter(item => item.layer === SURVEYS.baseline.name), [items]),
    later = useMemo(() => items.filter(item => item.layer === SURVEYS.current.name), [items]);
  const panes = isChange
    ? undefined
    : [
        { key: 'main', shown: earlier, label: 'Earlier survey', style: view === 'side' ? { right: '50%' } : undefined },
        {
          key: 'after',
          shown: later,
          label: 'Later survey',
          style: view === 'side' ? { left: '50%' } : { clipPath: 'inset(0 0 0 var(--split))' },
          offset: view === 'side' ? { x: innerWidth / 2 } : undefined,
        },
      ];
  const out = brief?.ok ? outcome(brief.brief) : result && ['The two footprints', brief.error],
    metrics = result?.metrics,
    bottom = result ? tall + 34 : phone ? 260 : 120;
  const documents =
    result &&
    [
      brief.ok && {
        key: 'brief',
        label: 'Decision brief',
        format: 'JSON',
        detail: 'What changed, with totals, shares and limits',
        save: async (_, now) => {
          const { brief: report } = buildSurveyChangeBrief(now.result);
          saveJson(report, changeBriefDownloadName(report));
          return 'Decision brief saved as JSON.';
        },
      },
      {
        key: 'json',
        label: 'Comparison report',
        format: 'JSON',
        detail: 'The server’s result and both source files',
        save: async (signal, now) => {
          await saveResult('geoinsight-compare-result.json', now.result, now.files, SOURCES, signal);
          return 'Comparison report saved as JSON.';
        },
      },
      {
        key: 'geojson',
        label: 'Change map',
        format: 'GeoJSON',
        detail: 'Added, removed and unchanged areas',
        save: async (_, now) => {
          saveJson(now.result.change_geojson, 'geoinsight-compare.geojson');
          return 'Change map saved as GeoJSON.';
        },
      },
    ].filter(Boolean);
  const keys = {
    e: () => result && setDetails(!details),
    1: () => look('change'),
    2: () => result && look('swipe'),
    3: () => result && look('side'),
    escape: () => setDetails(false),
  };
  return (
    <Workspace
      work={work}
      className="compare"
      items={items}
      shown={selected?.result ? items.filter(item => item === selected || !item.result) : items}
      marked={selected?.result ? null : selected}
      focus={selected?.result ? [selected] : null}
      panes={panes}
      onMap={link}
      selected={selected}
      hidden={hidden}
      toggleLayer={
        isChange
          ? name =>
              setHidden(now => {
                const next = new Set(now);
                if (!next.delete(name)) next.add(name);
                return next;
              })
          : null
      }
      layers={layers}
      colours={isChange && result ? COLOURS : WHOLE}
      marks={isChange && result ? MARKS : WHOLE_MARKS}
      hoveredIndex={hovered}
      hoverText={item => [item.layer !== item.name && item.layer, item.planar != null && compact(item.planar, item.unit)].filter(Boolean).join(', ')}
      onSelect={select}
      onHover={setHovered}
      padding={
        phone
          ? { top: 124, bottom, left: 30, right: 60 }
          : view === 'side' && result
            ? { top: 130, bottom, left: 110, right: 110 }
            : { top: 96, bottom, left: 110, right: details ? aside.size + 110 : 110 }
      }
      style={{ '--split': '50%', '--dock': `${tall}px` }}
      data={{
        'data-view': isChange ? 'change' : view,
        'data-table': table || undefined,
        'data-details': details || undefined,
        'data-result': Boolean(result) || undefined,
      }}
      keys={keys}
      panel={result ? panel : undefined}
      panels={[panel, aside]}
      between={
        <Tip label="Swap earlier and later">
          <button type="button" className="icon" disabled={!files.baseline || !files.current} onClick={() => work.swap('baseline', 'current')}>
            <ArrowsLeftRight />
          </button>
        </Tip>
      }
      failTitle="The two surveys could not be compared"
      exports={documents || undefined}
      commands={
        result
          ? VIEWS.map(([key, label], index) => ({
              id: `view-${key}`,
              label: `Map view: ${label.toLowerCase()}`,
              icon: <ArrowsLeftRight />,
              keys: String(index + 1),
              run: () => look(key),
            }))
          : []
      }
      findText="Changes and parcels"
      find={words =>
        items
          .filter(item =>
            words.every(word => `${item.name} ${item.id ?? ''} ${item.layer} ${JSON.stringify(item.properties ?? {})}`.toLowerCase().includes(word)),
          )
          .slice(0, 40)
          .map(item => ({
            id: `item-${item.index}`,
            label: item.name,
            detail: item.result ? compact(item.planar, 'm2') : item.layer,
            terms: `${item.layer} ${JSON.stringify(item.properties ?? {})}`.slice(0, 300),
            icon: <i className="swatch" data-mark={MARKS[item.layer]} style={{ '--c': COLOURS[item.layer] }} />,
            run: () => select(item.index),
          }))
      }
      table={table}
      setTable={result ? setTable : undefined}
      scene={scene}
      start={
        <>
          <h1>See how two outlines of one place differ.</h1>
          <p>
            Choose two surveys of the same place. The server compares their outlines and measures the area that was added, removed or unchanged. It compares
            shapes, not photographs.
          </p>
        </>
      }
    >
      {result && !isChange && (
        <>
          <p className="pane-name" data-first>
            Earlier <span dir="auto">{files.baseline.metadata.filename}</span>
          </p>
          <p className="pane-name">
            Later <span dir="auto">{files.current.metadata.filename}</span>
          </p>
          {view === 'swipe' && <Divider />}
        </>
      )}
      {result && !table && (
        <section ref={dock} className="dock" aria-label="Comparison" data-shut={panel.shut || undefined}>
          {phone && !panel.shut && <Grip panel={panel} />}
          <PanelToggle panel={panel} />
          <div className="dock-in">
            <div className="dock-bar">
              <Choice label="Map view" value={view} options={VIEWS} onChange={look} />
              {panel.shut && <b className="dock-title">{selected ? selected.name : out[0]}</b>}
              <span className="gap" />
              {selected && !selected.result && !details && (
                <button type="button" className="labelled" onClick={() => setDetails(true)}>
                  <Info />
                  <span>About {selected.name}</span>
                </button>
              )}
              <button type="button" className="labelled" aria-pressed={details} onClick={() => setDetails(!details)}>
                <Info />
                <span>Exact values</span>
              </button>
            </div>
            <div className="dock-main" hidden={panel.shut}>
              <div className="told">
                {selected ? (
                  <>
                    <h1 dir="auto">{selected.result ? `${selected.name}: ${ground(selected.planar)}` : selected.name}</h1>
                    <p>
                      {selected.result
                        ? `${CHANGE[selected.change].where}. ${part((selected.planar / metrics.union_area_m2) * 100)} of the area in either survey.`
                        : `From the ${selected.layer.toLowerCase()}${selected.planar == null ? '' : `, ${compact(selected.planar, selected.unit)}`}. Parcels are not matched between the files.`}
                    </p>
                  </>
                ) : (
                  <>
                    <h1>{out[0]}</h1>
                    <p>
                      {out[1]}
                      {brief.ok &&
                        metrics.net_change_m2 !== 0 &&
                        ` ${part(brief.brief.derived_display.net_change_pct_of_baseline)} ${metrics.net_change_m2 > 0 ? 'more' : 'less'} than the earlier survey.`}
                    </p>
                  </>
                )}
                {result.partial && (
                  <button type="button" className="partial" onClick={() => setDetails(true)}>
                    <Warning weight="fill" /> Some features were left out. See which
                  </button>
                )}
                <SampleCheck check={work.check} />
                <ExampleNote work={work} />
              </div>
              <OverlapRuler
                metrics={metrics}
                selected={selected?.change}
                hovered={items.find(item => item.index === hovered)?.change}
                has={key => items.some(item => item.change === key)}
                onSelect={key => select(key ? items.find(item => item.change === key).index : null)}
                onHover={key => setHovered(key ? (items.find(item => item.change === key)?.index ?? null) : null)}
              />
            </div>
          </div>
        </section>
      )}
      {result && details && (
        <Details
          panel={aside}
          result={result}
          files={files}
          item={selected && !selected.result ? selected : null}
          file={selected?.layer === SURVEYS.current.name ? files.current.metadata : files.baseline.metadata}
          onClose={() => setDetails(false)}
          onClear={() => setChosen(null)}
        />
      )}
      {table && (
        <DataTable
          items={items}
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
