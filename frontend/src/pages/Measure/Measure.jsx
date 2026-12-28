import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Menu } from '@base-ui/react/menu';
import { Popover } from '@base-ui/react/popover';
import {
  ArrowsOutSimple,
  CaretDown,
  Check,
  ClockCounterClockwise,
  Command as CommandIcon,
  Compass,
  DownloadSimple,
  Eye,
  FileArrowUp,
  FolderOpen,
  MagnifyingGlass,
  Minus,
  Mountains,
  Plus,
  Rows,
  SidebarSimple,
  StackSimple,
  Table,
  Warning,
  X,
} from '@phosphor-icons/react';
import { EXAMPLE_DATASETS } from '../../services/geospatialService';
import { compact, fixed, num } from '../../relief/lib/geo';
import { gridOf } from '../../relief/lib/explain';
import { GRAPHICS } from '../../relief/lib/graphics';
import { useCalm, useDrop, useMedia, usePhone, useResize, useShortcuts } from '../../relief/lib/hooks';
import { RAMP, coloursFor, marksFor, rampAt } from '../../relief/lib/marks';
import { recall, remember } from '../../relief/lib/storage';
import { useReliefPage } from '../../relief/lib/useReliefPage';
import { ReliefMap } from '../../relief/map/ReliefMap';
import { creditFor } from '../../relief/map/credits';
import { useBase } from '../../relief/map/base';
import { CommandMenu } from '../../relief/ui/CommandMenu';
import { Choice, SwitchRow } from '../../relief/ui/controls';
import { DropTarget, Notice, Problem, Working } from '../../relief/ui/feedback';
import { MarkDefs } from '../../relief/ui/MarkDefs';
import { Sheet } from '../../relief/ui/Sheet';
import { Thumb } from '../../relief/ui/Thumb';
import { Tip, Tips } from '../../relief/ui/Tip';
import { ToolMenu } from '../../relief/ui/ToolMenu';
import { API_DOCS, TOOLS } from '../../relief/ui/tools';
import { Caption } from './Caption';
import { Details } from './Details';
import { Explorer } from './Explorer';
import { EXPORTS } from './exports';
import { List } from './List';
import { SAMPLE_SHAPES } from './sampleShapes';
import { useMeasure } from './useMeasure';
import '../../relief/relief.css';
import './measure.css';

const START_LOOK = { ground: 'natural', solid: true, names: false };

const when = date => {
  const at = new Date(date);
  return date && !Number.isNaN(+at) ? at.toLocaleDateString(undefined, { day: 'numeric', month: 'short' }) : '';
};
const RecentItems = ({ work }) => (
  <Menu.Group>
    <Menu.GroupLabel className="pop-head">Recent files</Menu.GroupLabel>
    {work.recent.map(item => (
      <Menu.Item key={item.id} className="line" onClick={() => work.reopen(item)}>
        <ClockCounterClockwise />
        <span dir="auto">{item.filename}</span>
        <small>{when(item.created_at)}</small>
      </Menu.Item>
    ))}
  </Menu.Group>
);

/** GeoInsight's measurement workspace: open a file, see it on its ground, compare planar and geodesic results. */
export default function Measure() {
  useReliefPage();
  const navigate = useNavigate();
  const work = useMeasure(),
    { dataset, items, layers, rows, busy, selected, select, hoveredIndex, hover, hidden, flagged, alone } = work;
  const phone = usePhone(),
    narrow = useMedia('(max-width: 1600px)'),
    roomy = useMedia('(min-width: 1560px)'),
    short = useMedia('(max-height: 800px)'),
    calm = useCalm(),
    map = useRef(null),
    input = useRef(null),
    search = useRef(null);
  const [command, setCommand] = useState(false),
    [asked, setAsked] = useState(''),
    [details, setDetails] = useState(false),
    [method, setMethod] = useState('planar'),
    [colourBy, setColourBy] = useState('layer'),
    [units, setUnits] = useState({});
  const [view, setView] = useState('shapes'),
    [explorer, setExplorer] = useState(true),
    [wanted, setWanted] = useState(() => recall('ground')),
    [light, setLight] = useState(GRAPHICS === 'light'),
    [slow, setSlow] = useState(false);
  const [look, setLook] = useState({ ground: 'natural', solid: GRAPHICS === 'full', names: true }),
    [pointer, setPointer] = useState(null),
    [bearing, setBearing] = useState(0);
  const panel = useResize('geoinsight:relief:panel', { initial: 392, min: 320, max: 620, side: -1, collapseBelow: 220, onCollapse: () => setDetails(false) });
  const open = Boolean(dataset),
    ground = useBase(items, wanted, !open),
    sketch = GRAPHICS === 'none';
  const choose = useCallback(() => input.current?.click(), []),
    over = useDrop(work.upload);
  const worst = useMemo(() => Math.max(...items.map(item => Math.abs(item.percent ?? 0)), 1e-9), [items]),
    colours = useMemo(() => coloursFor(layers), [layers]),
    marks = useMemo(() => marksFor(layers), [layers]);
  const step = useCallback(
    by => {
      if (!rows.length) return;
      const at = rows.indexOf(selected);
      select(rows[at < 0 ? (by > 0 ? 0 : rows.length - 1) : (at + by + rows.length) % rows.length].index);
    },
    [rows, selected, select],
  );
  const colourOf = item => (colourBy === 'difference' && item.percent != null ? rampAt(item.percent, worst) : colours[item.layer]);
  // The west to east view needs a few measured features in different places.
  const profile = useMemo(() => {
    const list = items.filter(item => item.percent != null && item.centre);
    if (list.length < 3 || new Set(list.map(item => item.centre[0].toFixed(4))).size < 3) return null;
    const grids = new Set(list.map(item => item.measurement_crs));
    return { zone: grids.size === 1 && /^EPSG:32[67]/.test([...grids][0]) ? gridOf([...grids][0]).name : null };
  }, [items]);
  const fit = useCallback(() => select(null), [select]),
    find = useCallback(() => {
      setExplorer(true);
      requestAnimationFrame(() => search.current?.focus());
    }, []);
  const chooseGround = key => {
    setWanted(key);
    remember('ground', key);
  };
  const shortcuts = useMemo(
    () => ({
      'mod+k': () => setCommand(now => !now),
      '/': () => (dataset ? find() : setCommand(true)),
      arrowleft: () => step(-1),
      arrowright: () => step(1),
      escape: () => {
        if (work.problem) work.setProblem(null);
        else if (selected) select(null);
        else if (view === 'table') setView('shapes');
      },
      i: () => dataset && setDetails(now => !now),
      f: () => setMethod(now => (now === 'planar' ? 'geodesic' : 'planar')),
      d: () => setColourBy(now => (now === 'layer' ? 'difference' : 'layer')),
      e: () => setExplorer(now => !now),
      t: () => {
        if (dataset) {
          setExplorer(true);
          setView(now => (now === 'table' ? 'shapes' : 'table'));
        }
      },
    }),
    [step, select, selected, view, work, dataset, find],
  );
  useShortcuts(shortcuts);

  // A slow drift over the landscape, only while no file is open.
  const resting = !dataset && !calm && !light;
  const ready = useCallback(instance => {
    instance.on('rotate', () => setBearing(instance.getBearing()));
    setBearing(instance.getBearing());
  }, []);
  useEffect(() => {
    if (!resting) return undefined;
    let frame,
      last = performance.now();
    const drift = now => {
      const m = map.current;
      if (m?.loaded() && !m.isMoving() && !document.hidden) m.setBearing(m.getBearing() + (now - last) * 0.0009);
      last = now;
      frame = requestAnimationFrame(drift);
    };
    frame = requestAnimationFrame(drift);
    return () => cancelAnimationFrame(frame);
  }, [resting]);

  // Imagery steps back when the colours carry the numbers.
  const height = ground.base === 'relief' && ground.range && ground.range[1] - ground.range[0] > 700 ? 1.15 : 1.7;
  const shownLook = useMemo(
    () => (!dataset ? START_LOOK : colourBy === 'difference' ? { ...look, height, ground: 'quiet' } : { ...look, height }),
    [dataset, look, colourBy, height],
  );
  const panelOpen = open && details && !phone,
    table = explorer && view === 'table' && !phone;
  const strip = !open
    ? phone || short
      ? 118
      : 126
    : !explorer
      ? 52
      : table
        ? Math.round(Math.min(innerHeight * 0.5, 520))
        : view === 'profile' && profile
          ? phone
            ? 260
            : 206
          : phone
            ? 136
            : 140;
  const beside = table && !panelOpen,
    padding = phone
      ? { top: 124, bottom: Math.min(strip + (selected ? (selected.name.length > 30 ? 350 : 325) : 200), innerHeight - 214), left: 36, right: 36 }
      : { top: 90, bottom: strip + (beside || (panelOpen && selected) ? 40 : 210), left: beside ? 560 : 80, right: (panelOpen ? panel.size : 0) + 90 };
  const totals = dataset?.summary?.totals,
    measured = useMemo(() => items.filter(item => item.status === 'MEASURED').length, [items]),
    hovered = items.find(item => item.index === hoveredIndex);
  // The command menu holds a short list of matches, so a file with thousands of features opens it just as fast.
  const matches = useMemo(() => {
    const words = asked.trim().toLowerCase().split(/\s+/).filter(Boolean),
      found = [];
    for (const item of items) {
      if (words.every(word => item.text.includes(word))) found.push(item);
      if (found.length === 40) break;
    }
    return found;
  }, [items, asked]);
  const [noteSeen, setNoteSeen] = useState(null),
    [refit, setRefit] = useState(0),
    fitAll = () => {
      if (sketch) fit();
      else setRefit(now => now + 1);
    };
  const closeFile = () => {
    setDetails(false);
    setView('shapes');
    work.close();
  };
  const groups = [
    {
      heading: 'Features',
      short: 5,
      items: matches.map(item => ({
        id: `feature-${item.index}`,
        label: item.name,
        terms: asked,
        detail: item.planar != null ? compact(item.planar, item.unit) : item.layer,
        icon: (
          <span style={{ '--c': colours[item.layer], display: 'grid' }}>
            <Thumb item={item} mark={marks[item.layer]} width={26} height={26} pad={2} />
          </span>
        ),
        run: () => work.reveal(item),
      })),
    },
    {
      heading: 'View',
      items: open
        ? [
            { id: 'fit', label: 'Fit all features', icon: <ArrowsOutSimple />, run: fitAll },
            selected && { id: 'alone', label: alone ? 'Show every feature' : 'Show only this feature', icon: <Eye />, run: () => work.setAlone(!alone) },
            selected && { id: 'clear', label: 'Clear the selection', icon: <X />, keys: 'Esc', run: fit },
            { id: 'details', label: details ? 'Hide details' : 'Show details', icon: <SidebarSimple mirrored />, keys: 'I', run: () => setDetails(!details) },
            {
              id: 'colour',
              label: colourBy === 'layer' ? 'Colour by difference' : 'Colour by category',
              icon: <StackSimple />,
              keys: 'D',
              run: () => setColourBy(colourBy === 'layer' ? 'difference' : 'layer'),
            },
            {
              id: 'table',
              label: 'Open the data table',
              icon: <Table />,
              keys: 'T',
              run: () => {
                setExplorer(true);
                setView('table');
              },
            },
            {
              id: 'explorer',
              label: explorer ? 'Hide the Feature Explorer' : 'Show the Feature Explorer',
              icon: <Rows />,
              keys: 'E',
              run: () => setExplorer(!explorer),
            },
            ...ground.options
              .filter(item => item.key !== ground.base && !sketch)
              .map(item => ({
                id: `ground-${item.key}`,
                label: `Map: ${item.label.toLowerCase()}`,
                detail: item.detail,
                icon: <StackSimple />,
                run: () => chooseGround(item.key),
              })),
            ['satellite', 'relief'].includes(ground.base) &&
              !sketch && {
                id: 'terrain',
                label: look.solid ? 'Lay the map flat' : 'Raise the terrain',
                icon: <Mountains />,
                run: () => setLook({ ...look, solid: !look.solid }),
              },
          ].filter(Boolean)
        : [],
    },
    {
      heading: 'File',
      items: [
        { id: 'open', label: 'Open a file', icon: <FileArrowUp />, run: choose },
        ...EXAMPLE_DATASETS.map(item => ({
          id: item.id,
          label: `Open ${item.name}`,
          detail: item.description,
          icon: <FolderOpen />,
          run: () => work.sample(item.id),
        })),
        ...work.recent.map(item => ({
          id: `recent-${item.id}`,
          label: `Open ${item.filename}`,
          detail: 'Recent analysis',
          icon: <ClockCounterClockwise />,
          run: () => work.reopen(item),
        })),
        ...(open
          ? EXPORTS.map(item => ({
              id: `save-${item.key}`,
              label: `Download ${item.label.toLowerCase()}`,
              detail: item.format,
              icon: <DownloadSimple />,
              run: () => work.download(item.key),
            }))
          : []),
        ...(open ? [{ id: 'close', label: 'Close this file', icon: <X />, run: closeFile }] : []),
      ],
    },
    {
      heading: 'Go to',
      items: [
        ...TOOLS.filter(tool => tool.key !== 'measure').map(({ key, to, label, detail: text, icon: Icon }) => ({
          id: `go-${key}`,
          label,
          detail: text,
          icon: <Icon />,
          run: () => navigate(to),
        })),
        {
          id: 'go-docs',
          label: API_DOCS.label,
          detail: API_DOCS.detail,
          icon: <API_DOCS.icon />,
          run: () => window.open(API_DOCS.href, '_blank', 'noreferrer'),
        },
      ],
    },
  ];
  const detail = open && <Details work={work} onClose={() => setDetails(false)} phone={phone} step={step} colourOf={colourOf} />;
  const credit = sketch ? '' : creditFor(open ? ground : null, narrow),
    shown = useMemo(() => (alone && selected ? [selected] : work.filtering ? rows : items), [alone, selected, work.filtering, rows, items]);

  return (
    <Tips>
      <MarkDefs />
      <div
        className="app"
        data-open={open || undefined}
        data-panel={panelOpen || undefined}
        data-table={table || undefined}
        style={{ '--panel': `${panel.size}px`, '--strip': `${strip}px` }}
      >
        <input
          ref={input}
          type="file"
          hidden
          aria-label="Choose a geographic file"
          accept=".kml,.kmz,.zip,.geojson"
          onChange={event => {
            work.upload(event.target.files[0]);
            event.target.value = '';
          }}
        />
        <ReliefMap
          ground={ground}
          start={!open}
          items={items}
          shown={shown}
          fileId={dataset?.metadata.id}
          selected={selected}
          hoveredIndex={hoveredIndex}
          hidden={hidden}
          colourBy={colourBy}
          colours={colours}
          marks={marks}
          padding={padding}
          calm={calm}
          light={light}
          noGl={sketch}
          look={shownLook}
          refit={refit}
          mapRef={map}
          onReady={ready}
          onSlow={() => {
            if (!light && !recall('slow-seen')) setSlow(true);
          }}
          onSelect={index => {
            if (open) select(index);
          }}
          onHover={(index, point) => {
            hover(index);
            setPointer(index != null && point ? point : null);
          }}
        />
        <div className="scrim" aria-hidden="true" />

        <header className="top">
          <ToolMenu current="measure" />
          {open && (
            <Menu.Root>
              <Menu.Trigger className="file">
                <span>{dataset.metadata.filename}</span>
                <CaretDown weight="bold" className="caret" />
              </Menu.Trigger>
              <Menu.Portal>
                <Menu.Positioner sideOffset={8} align="start" className="over">
                  <Menu.Popup className="pop files">
                    <Menu.Item className="line" onClick={choose}>
                      <FileArrowUp />
                      Open another file
                    </Menu.Item>
                    <Menu.Separator className="rule" />
                    <Menu.Group>
                      <Menu.GroupLabel className="pop-head">Samples</Menu.GroupLabel>
                      {EXAMPLE_DATASETS.map(item => (
                        <Menu.Item key={item.id} className="line" onClick={() => work.sample(item.id)}>
                          <FolderOpen />
                          <span>{item.name}</span>
                          {dataset.sample?.id === item.id && <Check weight="bold" />}
                        </Menu.Item>
                      ))}
                    </Menu.Group>
                    {work.recent.length > 0 && (
                      <>
                        <Menu.Separator className="rule" />
                        <RecentItems work={work} />
                      </>
                    )}
                    <Menu.Separator className="rule" />
                    <Menu.Item className="line" onClick={closeFile}>
                      <X />
                      Close this file
                    </Menu.Item>
                  </Menu.Popup>
                </Menu.Positioner>
              </Menu.Portal>
            </Menu.Root>
          )}
          <span className="gap" />
          <button type="button" className="search" onClick={() => setCommand(true)} aria-label="Search and commands">
            <MagnifyingGlass weight="bold" />
            <span>Search</span>
            <kbd>
              <CommandIcon />K
            </kbd>
          </button>
          {open && (
            <Menu.Root>
              <Menu.Trigger className="solid">
                <DownloadSimple weight="bold" />
                <span>Export</span>
              </Menu.Trigger>
              <Menu.Portal>
                <Menu.Positioner sideOffset={8} align="end" className="over">
                  <Menu.Popup className="pop exports">
                    {EXPORTS.map(item => (
                      <Menu.Item key={item.key} className="export" onClick={() => work.download(item.key)}>
                        <span>
                          <b>{item.label}</b>
                          <small>{item.detail}</small>
                        </span>
                        <em>{item.format}</em>
                      </Menu.Item>
                    ))}
                  </Menu.Popup>
                </Menu.Positioner>
              </Menu.Portal>
            </Menu.Root>
          )}
        </header>

        {open && (
          <nav className="controls" aria-label="Map controls">
            <Popover.Root>
              <Popover.Trigger className="tool-button">
                <StackSimple />
                <span>Map layers</span>
              </Popover.Trigger>
              <Popover.Portal>
                <Popover.Positioner side="left" align="start" sideOffset={10} collisionPadding={12} className="over">
                  <Popover.Popup className="pop layers">
                    {!sketch && (
                      <>
                        <p className="pop-head">Background map</p>
                        <div className="grounds" role="radiogroup" aria-label="Map">
                          {ground.options.map(item => (
                            <button key={item.key} type="button" role="radio" aria-checked={ground.base === item.key} onClick={() => chooseGround(item.key)}>
                              <b>{item.label}</b>
                              <small>{ground.lost === item.key ? (ground.drawn ? 'Saved copy of this area' : 'Not available here') : item.detail}</small>
                            </button>
                          ))}
                        </div>
                      </>
                    )}
                    <p className="pop-head">Colour features by</p>
                    <Choice
                      label="Colour features by"
                      value={colourBy}
                      onChange={setColourBy}
                      options={[
                        ['layer', 'Category'],
                        ['difference', 'Difference'],
                      ]}
                    />
                    {colourBy === 'difference' && (
                      <div className="ramp">
                        <i style={{ background: `linear-gradient(90deg, ${RAMP.join(',')})` }} />
                        <span>0%</span>
                        <span>{fixed(-worst, 4).replace('-', '−')}%</span>
                      </div>
                    )}
                    {selected && (
                      <SwitchRow on={alone} onClick={() => work.setAlone(!alone)}>
                        <span>Show only the selected feature</span>
                      </SwitchRow>
                    )}
                    <p className="pop-head">Layers</p>
                    <div className="layer-rows">
                      {layers.map(layer => (
                        <SwitchRow key={layer.name} on={!hidden.has(layer.name)} onClick={() => work.toggleLayer(layer.name)}>
                          {colourBy === 'layer' && (
                            <i className="swatch" data-kind={layer.kind} data-mark={marks[layer.name]} style={{ '--c': colours[layer.name] }} />
                          )}
                          <span>{layer.name}</span>
                          <small>{num(layer.count)}</small>
                        </SwitchRow>
                      ))}
                    </div>
                    {!sketch && ground.base !== 'streets' && <hr className="rule" />}
                    {!sketch && ['satellite', 'relief'].includes(ground.base) && (
                      <SwitchRow on={look.solid} onClick={() => setLook({ ...look, solid: !look.solid })}>
                        <span>Raised terrain, {height} times height</span>
                      </SwitchRow>
                    )}
                    {colourBy === 'layer' && ground.base === 'satellite' && !sketch && (
                      <SwitchRow on={look.ground === 'quiet'} onClick={() => setLook({ ...look, ground: look.ground === 'quiet' ? 'natural' : 'quiet' })}>
                        <span>Dim the imagery</span>
                      </SwitchRow>
                    )}
                    {!sketch && ['satellite', 'plain'].includes(ground.base) && (
                      <SwitchRow on={look.names} onClick={() => setLook({ ...look, names: !look.names })}>
                        <span>{ground.base === 'plain' ? 'Degree labels' : 'Place names'}</span>
                      </SwitchRow>
                    )}
                    {!sketch && (
                      <SwitchRow
                        on={light}
                        onClick={() => {
                          setLight(!light);
                          setLook({ ...look, solid: light });
                        }}
                      >
                        <span>Lighter map for slow devices</span>
                      </SwitchRow>
                    )}
                  </Popover.Popup>
                </Popover.Positioner>
              </Popover.Portal>
            </Popover.Root>
            {!sketch && !phone && ['satellite', 'relief'].includes(ground.base) && (
              <button type="button" className="tool-button" aria-pressed={look.solid} onClick={() => setLook({ ...look, solid: !look.solid })}>
                <Mountains />
                <span>3D terrain</span>
              </button>
            )}
            {!sketch && !phone && (
              <Tip label="Turn the map so north is at the top" side="left">
                <button
                  type="button"
                  className="tool-button"
                  aria-label="North up"
                  onClick={() => map.current?.easeTo({ bearing: 0, duration: calm ? 0 : 500 })}
                >
                  <Compass style={{ rotate: `${-bearing}deg` }} />
                  <span>North up</span>
                </button>
              </Tip>
            )}
            <Tip label="Bring every feature into view" side="left">
              <button type="button" className="tool-button" aria-label="Fit features" onClick={fitAll}>
                <ArrowsOutSimple />
                <span>Fit features</span>
              </button>
            </Tip>
            {!sketch && !phone && (
              <span className="pair">
                <Tip label="Zoom out">
                  <button type="button" onClick={() => map.current?.zoomOut()}>
                    <Minus />
                  </button>
                </Tip>
                <Tip label="Zoom in">
                  <button type="button" onClick={() => map.current?.zoomIn()}>
                    <Plus />
                  </button>
                </Tip>
              </span>
            )}
          </nav>
        )}

        {hovered && pointer && !phone && hovered !== selected && (
          <div className="hover-label" style={{ translate: `${pointer.x}px ${pointer.y}px` }}>
            <b dir="auto">{hovered.name}</b>
            {hovered.planar != null && <span>{compact(hovered.planar, hovered.unit)}</span>}
          </div>
        )}

        <main className="stage">
          {!open ? (
            <section className="caption start">
              <h1>Measure land from the files you already have.</h1>
              <p>
                Open a KML, KMZ, GeoJSON or zipped Shapefile. Every area and length is measured twice, planar on a flat map grid and geodesic on the curved
                earth, so you can see how far they differ.
              </p>
              {busy ? (
                <Working name={busy.filename} stage={busy.stage} onCancel={work.cancel} />
              ) : (
                <div className="start-actions">
                  <button type="button" className="solid big" onClick={choose}>
                    <FileArrowUp weight="bold" />
                    Choose a file
                  </button>
                  <span>{phone ? 'Up to 10 MB' : 'or drop one anywhere on the page, up to 10 MB'}</span>
                  {work.recent.length > 0 && (
                    <Menu.Root>
                      <Menu.Trigger className="labelled recent">
                        <ClockCounterClockwise />
                        <span>Recent files</span>
                        <CaretDown weight="bold" className="caret" />
                      </Menu.Trigger>
                      <Menu.Portal>
                        <Menu.Positioner side="top" align="start" sideOffset={8} collisionPadding={10} className="over">
                          <Menu.Popup className="pop files">
                            <RecentItems work={work} />
                          </Menu.Popup>
                        </Menu.Positioner>
                      </Menu.Portal>
                    </Menu.Root>
                  )}
                </div>
              )}
            </section>
          ) : selected ? (
            !panelOpen && (
              <Caption
                item={selected}
                method={method}
                setMethod={setMethod}
                units={units}
                setUnit={(kind, key) => setUnits({ ...units, [kind]: key })}
                onDetails={() => setDetails(true)}
              />
            )
          ) : (
            <section className="caption">
              <h1 dir="auto">{dataset.sample?.name || dataset.metadata.filename.replace(/\.\w+$/, '')}</h1>
              <p>
                {items.length === 1 && measured === 1 ? '1 feature measured' : `${num(measured)} of ${num(items.length)} features measured`}
                {totals?.area_m2 > 0 && (
                  <>
                    : <b>{compact(totals?.area_m2, 'm2')}</b> of area
                  </>
                )}
                {totals?.length_m > 0 && (
                  <>
                    {totals.area_m2 > 0 ? ' and ' : ': '}
                    <b>{compact(totals?.length_m, 'm')}</b> of lines
                  </>
                )}
                .
              </p>
              <div className="caption-actions">
                {flagged.length > 0 && (
                  <button
                    type="button"
                    className="alert"
                    onClick={() => {
                      work.setCategory(null);
                      work.setAttention(flagged.length > 1);
                      setExplorer(true);
                      select(flagged[0].index);
                    }}
                  >
                    <Warning weight="fill" />
                    {flagged.length === 1 ? '1 feature needs attention' : `${num(flagged.length)} features need attention`}
                  </button>
                )}
                {!panelOpen && (
                  <button type="button" className="text more" onClick={() => setDetails(true)}>
                    About the file
                  </button>
                )}
              </div>
            </section>
          )}
        </main>

        {open ? (
          <Explorer
            work={work}
            view={view}
            setView={setView}
            open={explorer}
            setOpen={setExplorer}
            colourOf={colourOf}
            colours={colours}
            marks={marks}
            units={units}
            step={step}
            calm={calm}
            phone={phone}
            roomy={roomy}
            profile={profile}
            searchRef={search}
            onOpen={() => setDetails(true)}
          />
        ) : (
          <section className="strip samples" aria-label="Samples">
            {EXAMPLE_DATASETS.map(item => (
              <button key={item.id} type="button" className="sample" disabled={Boolean(busy)} onClick={() => work.sample(item.id)}>
                <svg viewBox="0 0 64 64" width="64" height="64" aria-hidden="true">
                  {SAMPLE_SHAPES[item.id].map((path, index) => (
                    <path key={index} d={path.d} data-line={path.line || undefined} />
                  ))}
                </svg>
                <span>
                  <b>{item.name}</b>
                  <small>{item.description}</small>
                </span>
              </button>
            ))}
          </section>
        )}

        {panelOpen && (
          <aside className="panel" data-dragging={panel.dragging || undefined}>
            <div className="grip" aria-label="Resize details" {...panel.handle} />
            {detail}
          </aside>
        )}
        {phone && (
          <Sheet
            open={open && (details || view === 'table')}
            onClose={() => {
              setDetails(false);
              setView('shapes');
            }}
          >
            {details ? detail : open && <List work={work} colourOf={colourOf} marks={marks} units={units} onClose={() => setView('shapes')} />}
          </Sheet>
        )}

        {credit && <p className="credit">{credit}</p>}
        {open && busy && <Working className="toast" name={busy.filename} stage={busy.stage} onCancel={work.cancel} />}
        {work.problem && (
          <Problem action={work.problem.again && { label: 'Try again', run: work.retry }} onDismiss={() => work.setProblem(null)}>
            {work.problem.text}
          </Problem>
        )}
        {work.notice && <Notice>{work.notice}</Notice>}
        {ground.lost && open && !work.notice && !work.problem && noteSeen !== ground.key && (
          <div className="ground-note" role="status">
            <p>
              {ground.lost === 'relief' ? 'The terrain service' : 'OpenStreetMap'}{' '}
              {ground.why === 'policy' ? 'is blocked by this page’s security rules' : 'could not be reached'}, so{' '}
              {ground.drawn ? 'this street map is drawn from saved OpenStreetMap data.' : 'the shapes are on a plain grid.'} Measurements are not affected.{' '}
              <button type="button" className="text" onClick={ground.retry}>
                Try again
              </button>
            </p>
            <button type="button" className="icon" aria-label="Dismiss note" onClick={() => setNoteSeen(ground.key)}>
              <X />
            </button>
          </div>
        )}
        {slow && (
          <div className="toast" role="status">
            <p>The map is drawing slowly on this device.</p>
            <button
              type="button"
              className="text"
              onClick={() => {
                setLight(true);
                setLook({ ...look, solid: false });
                setSlow(false);
              }}
            >
              Use a lighter map
            </button>
            <button
              type="button"
              className="icon"
              aria-label="Keep the full map"
              onClick={() => {
                setSlow(false);
                remember('slow-seen', '1');
              }}
            >
              <X />
            </button>
          </div>
        )}
        {over && <DropTarget>Drop to measure</DropTarget>}
        <CommandMenu
          open={command}
          onOpenChange={next => {
            setCommand(next);
            if (!next) setAsked('');
          }}
          onQuery={setAsked}
          groups={groups}
          placeholder={open ? 'Find a feature or run a command' : 'Open a sample or run a command'}
        />
      </div>
    </Tips>
  );
}
