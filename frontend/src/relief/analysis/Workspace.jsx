import { useCallback, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Menu } from '@base-ui/react/menu';
import { Popover } from '@base-ui/react/popover';
import {
  ArrowsOutSimple,
  CaretDown,
  ClockCounterClockwise,
  DownloadSimple,
  FileArrowUp,
  Files,
  SidebarSimple,
  Flask,
  MagnifyingGlass,
  MapTrifold,
  StackSimple,
  Table,
  X,
} from '@phosphor-icons/react';
import { num } from '../lib/geo';
import { useCalm, useDrop, useMedia, usePhone, useShortcuts } from '../lib/hooks';
import { usePanel } from '../lib/usePanel';
import { useGround } from '../lib/useGround';
import { useReliefPage } from '../lib/useReliefPage';
import { ReliefMap } from '../map/ReliefMap';
import { creditFor } from '../map/credits';
import { CommandMenu } from '../ui/CommandMenu';
import { SearchKeys } from '../ui/SearchKeys';
import { SwitchRow } from '../ui/controls';
import { SceneNote } from '../start/SceneNote';
import { server } from '../../services/server';
import { Notice, Problem, Saving, Working } from '../ui/feedback';
import { PublicNote, SavedTag } from '../ui/SavedNote';
import { MapControls } from '../ui/MapControls';
import { ScaleBar } from '../ui/ScaleBar';
import { GroundNote, SlowNote } from '../ui/MapNotes';
import { MarkDefs } from '../ui/MarkDefs';
import { Tips } from '../ui/Tip';
import { ToolMenu } from '../ui/ToolMenu';
import { API_DOCS, TOOLS } from '../ui/tools';
import { Failure } from './Failure';
import { FileSlot } from './FileSlot';
import { ChooseFile, TablePanel } from './choose';
import '../relief.css';
import '../workspace.css';
import './analysis.css';

const NOTHING = new Set(),
  NO_PANELS = [],
  ONE = [{ key: 'main' }];

/**
 * The frame of an analysis page: files, map, layers, search, saving and messages. What the result looks like is up to the page.
 * `panel` is the main panel of the page, which P folds, and `panels` are all that change the space for the map.
 * `start` and the picture `scene` are shown before a file is open, `children` after. `panes` are maps drawn over each other, for before and after.
 */
export function Workspace({
  work,
  className,
  start,
  scene,
  items,
  shown = items,
  panes = ONE,
  selected,
  marked = selected,
  focus,
  hidden = NOTHING,
  toggleLayer,
  layers,
  colours,
  marks,
  layerChoices,
  hoveredIndex,
  hoverText,
  onSelect,
  onHover,
  onGroup,
  padding,
  closest = 18,
  mapRef,
  onMap,
  exports: documents = [],
  commands = [],
  keys,
  find,
  findText,
  table,
  setTable,
  panel,
  panels = NO_PANELS,
  style,
  data,
  between,
  failTitle,
  children,
}) {
  useReliefPage();
  const navigate = useNavigate(),
    phone = usePhone(),
    calm = useCalm(),
    narrow = useMedia('(max-width: 1600px)'),
    grid = usePanel('table', { share: 0.46, phoneShare: 0.62, rise: '--table' }),
    room = table && !phone ? { ...padding, bottom: grid.size + 30 } : padding;
  const own = useRef(null),
    map = mapRef || own,
    input = useRef(null),
    target = useRef(work.roles[0].key);
  const [command, setCommand] = useState(false),
    [asked, setAsked] = useState(''),
    [pointer, setPointer] = useState(null),
    [refit, setRefit] = useState(0),
    [aim, setAim] = useState(null);
  const { open, roles } = work,
    view = useGround(items, !open, true),
    { ground, look, light, sketch, height } = view;
  const mapLook = useMemo(() => (open ? { ...look, height, plan: true } : scene.look), [open, look, height, scene]);

  const choose = useCallback(role => {
    target.current = role;
    server.wake();
    input.current?.click();
  }, []);
  // A file dropped on a page with two inputs goes to the half of the page it was dropped on.
  const { upload } = work,
    at = useCallback(
      event => roles[Math.min(roles.length - 1, Math.floor((phone ? event.clientY / innerHeight : event.clientX / innerWidth) * roles.length))].key,
      [roles, phone],
    );
  const over = useDrop(useCallback((file, event) => upload(at(event), file), [upload, at]));
  const fit = () => {
    if (sketch) onSelect(null);
    else setRefit(now => now + 1);
  };
  const shortcuts = useMemo(
    () => ({
      'mod+k': () => setCommand(now => !now),
      '/': () => setCommand(true),
      ...(open ? { t: () => setTable?.(!table), p: () => !table && panel?.toggle(), ...keys } : {}),
      escape: () => {
        if (work.problem) work.setProblem(null);
        else if (table) setTable(false);
        else if (selected) onSelect(null);
        else keys?.escape?.();
      },
    }),
    [keys, open, work, table, setTable, selected, onSelect, panel],
  );
  useShortcuts(shortcuts);
  const groups = [
    { heading: findText || 'Results', short: 5, items: open && find ? find(asked.trim().toLowerCase().split(/\s+/).filter(Boolean)) : [] },
    {
      heading: 'View',
      items: open
        ? [
            { id: 'fit', label: 'Fit all features', icon: <ArrowsOutSimple />, run: fit },
            selected && { id: 'clear', label: 'Clear the selection', icon: <X />, keys: 'Esc', run: () => onSelect(null) },
            setTable && { id: 'table', label: table ? 'Close the data table' : 'Open the data table', icon: <Table />, keys: 'T', run: () => setTable(!table) },
            panel && !table && { id: 'panel', label: panel.shut ? 'Show the panel' : 'Hide the panel', icon: <SidebarSimple />, keys: 'P', run: panel.toggle },
            ...commands,
            ...(sketch
              ? []
              : ground.options
                  .filter(item => item.key !== ground.base)
                  .map(item => ({
                    id: `ground-${item.key}`,
                    label: `Map: ${item.label.toLowerCase()}`,
                    detail: item.detail,
                    icon: <StackSimple />,
                    run: () => view.choose(item.key),
                  }))),
          ].filter(Boolean)
        : [],
    },
    {
      heading: 'Files',
      items: [
        ...roles.map(role => ({
          id: `open-${role.key}`,
          label: roles.length > 1 ? `Choose a file: ${role.name}` : 'Open a file',
          icon: <FileArrowUp />,
          run: () => choose(role.key),
        })),
        { id: 'sample', label: 'Check with known values', detail: 'A small test with worked-out answers', icon: <Flask />, run: work.sample },
        { id: 'example', label: 'Open the example', detail: 'A real place near the Nugu reservoir', icon: <MapTrifold />, run: work.example },
        ...(roles.length === 1
          ? work.recent.map(file => ({
              id: `recent-${file.id}`,
              label: `Open ${file.filename}`,
              detail: 'Recent file',
              icon: <ClockCounterClockwise />,
              run: () => work.reopen(roles[0].key, file),
            }))
          : []),
        ...(work.result
          ? documents.map(item => ({
              id: `save-${item.key}`,
              label: `Download ${item.label.toLowerCase()}`,
              detail: item.format,
              icon: <DownloadSimple />,
              run: () => work.download(item.save),
            }))
          : []),
        ...(open ? [{ id: 'reset', label: 'Start again', detail: 'Clears the files on this page', icon: <X />, run: work.reset }] : []),
      ],
    },
    {
      heading: 'Go to',
      items: [
        ...TOOLS.filter(tool => tool.key !== work.tool).map(({ key, to, label, detail, icon: Icon }) => ({
          id: `go-${key}`,
          label,
          detail,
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
  const hovered = hoveredIndex == null || hoveredIndex === selected?.index ? null : items.find(item => item.index === hoveredIndex),
    credit = sketch ? '' : creditFor(open ? ground : null, narrow),
    slots = roles.map(role => <FileSlot key={role.key} work={work} role={role} />);
  return (
    <ChooseFile value={choose}>
      <Tips>
        <MarkDefs />
        <div
          className={`app analysis ${className}`}
          data-open={open || undefined}
          style={Object.assign({}, grid.style, ...panels.map(entry => entry.style), style)}
          data-folded={panel?.shut || undefined}
          {...data}
          onDragOver={event => roles.length > 1 && setAim(at(event))}
        >
          <input
            ref={input}
            type="file"
            hidden
            aria-label="Choose a geographic file"
            accept=".kml,.kmz,.zip,.geojson"
            onChange={event => {
              work.upload(target.current, event.target.files[0]);
              event.target.value = '';
            }}
          />
          {(open ? panes : ONE).map((pane, index) => (
            <ReliefMap
              key={pane.key}
              ground={ground}
              start={!open}
              scene={scene}
              items={items}
              shown={pane.shown || shown}
              fileId={roles.map(role => work.files[role.key]?.metadata.id).join()}
              selected={marked}
              focus={focus}
              hoveredIndex={hoveredIndex}
              hidden={hidden}
              colourBy="layer"
              colours={colours}
              marks={marks}
              padding={pane.padding || room}
              closest={closest}
              loose
              plan={open}
              onGroup={onGroup}
              calm={calm}
              light={light}
              noGl={sketch}
              look={mapLook}
              refit={refit}
              follow={index > 0 && !sketch}
              label={open ? pane.label : scene.about}
              style={pane.style}
              mapRef={index ? pane.mapRef : map}
              onReady={instance => {
                if (!index) view.ready(instance);
                onMap?.(pane.key, instance);
              }}
              onSlow={view.reportSlow}
              onSelect={next => {
                if (open) onSelect(next);
              }}
              onHover={(next, point) => {
                onHover(next);
                setPointer(next != null && point ? { ...point, x: point.x + ((!sketch && pane.offset?.x) || 0) } : null);
              }}
            />
          ))}
          <div className="scrim" aria-hidden="true" />

          <header className="top">
            <ToolMenu current={work.tool} start={!open} />
            {open &&
              (phone && roles.length > 1 ? (
                <Popover.Root>
                  <Popover.Trigger className="slot" aria-label="Files">
                    <Files />
                    <span>
                      <b>Files</b>
                      <small>
                        {work.missing.length
                          ? `Add: ${work.missing[0].name.toLowerCase()}`
                          : Object.values(work.files)
                              .map(file => file.metadata.filename)
                              .join(', ')}
                      </small>
                    </span>
                    <CaretDown weight="bold" className="caret" />
                  </Popover.Trigger>
                  <Popover.Portal>
                    <Popover.Positioner sideOffset={8} align="start" collisionPadding={10} className="over">
                      <Popover.Popup className="pop slots-pop">
                        {slots}
                        {between && <div className="slots-between">{between}</div>}
                      </Popover.Popup>
                    </Popover.Positioner>
                  </Popover.Portal>
                </Popover.Root>
              ) : (
                <div className="slots">
                  {slots[0]}
                  {between}
                  {slots.slice(1)}
                </div>
              ))}
            <SavedTag saved={work.saved} />
            <span className="gap" />
            <button type="button" className="search" onClick={() => setCommand(true)} aria-label="Search and commands">
              <MagnifyingGlass weight="bold" />
              <span>Search</span>
              <SearchKeys />
            </button>
            {work.result && documents.length > 0 && (
              <Menu.Root>
                <Menu.Trigger className="solid" aria-label="Export">
                  <DownloadSimple weight="bold" />
                  <span>Export</span>
                </Menu.Trigger>
                <Menu.Portal>
                  <Menu.Positioner sideOffset={8} align="end" className="over">
                    <Menu.Popup className="pop exports">
                      {documents.map(item => (
                        <Menu.Item key={item.key} className="export" onClick={() => work.download(item.save)}>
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
            <MapControls view={view} map={map} phone={phone} calm={calm} onFit={fit}>
              {layerChoices}
              {toggleLayer && layers.length > 0 && (
                <>
                  <p className="pop-head">Layers</p>
                  <div className="layer-rows">
                    {layers.map(layer => (
                      <SwitchRow key={layer.name} on={!hidden.has(layer.name)} onClick={() => toggleLayer(layer.name)}>
                        <i className="swatch" data-kind={layer.kind} data-mark={marks[layer.name]} style={{ '--c': colours[layer.name] }} />
                        <span>{layer.label || layer.name}</span>
                        <small>{num(layer.count)}</small>
                      </SwitchRow>
                    ))}
                  </div>
                </>
              )}
            </MapControls>
          )}

          {hovered && pointer && !phone && (
            <div className="hover-label" style={{ translate: `${pointer.x}px ${pointer.y}px` }}>
              <b dir="auto">{hovered.name}</b>
              <span>{hoverText?.(hovered)}</span>
            </div>
          )}

          {open && failTitle && work.failure && (
            <aside className="side" aria-label="Problem">
              <Failure work={work} title={failTitle} />
            </aside>
          )}
          {open && work.missing.length > 0 && !work.busy && (
            <section className="side ask" aria-label="Next step">
              <h1>Now choose the {work.missing.map(role => role.name.toLowerCase()).join(' and the ')}</h1>
              <p>The result appears as soon as every file is here.</p>
              {work.missing.map(role => (
                <FileSlot key={role.key} big work={work} role={role} />
              ))}
            </section>
          )}
          {open ? (
            <TablePanel value={grid}>{children}</TablePanel>
          ) : (
            <main className="stage">
              <section className="caption start">
                {start}
                {work.busy ? (
                  <Working name={work.busy.filename} stage={work.busy.stage} onCancel={work.cancel} />
                ) : (
                  <>
                    <div className="start-slots">
                      {roles.map(role => (
                        <FileSlot key={role.key} big work={work} role={role} />
                      ))}
                    </div>
                    <p className="start-or">
                      <button type="button" className="text" onClick={work.example}>
                        Open the example
                      </button>
                      <button type="button" className="text" onClick={work.sample}>
                        Check with known values
                      </button>
                      {!phone && <span>or drop a file anywhere on the page. KML, KMZ, GeoJSON or zipped Shapefile, up to 10 MB.</span>}
                    </p>
                    <PublicNote />
                  </>
                )}
              </section>
            </main>
          )}

          {(credit || !open || !sketch) && (
            <p className="credit">
              {!open && <SceneNote scene={scene} />}
              {open && !sketch && <ScaleBar map={map} mapKey={ground.key} />}
              {credit}
            </p>
          )}
          {open && work.busy && <Working className="toast" name={work.busy.filename} stage={work.busy.stage} onCancel={work.cancel} />}
          {work.preparing && !work.busy && <Saving onCancel={work.stopSaving} />}
          {work.problem && (
            <Problem action={work.problem.again && { label: 'Try again', run: work.tryAgain }} onDismiss={() => work.setProblem(null)}>
              {work.problem.text}
            </Problem>
          )}
          {work.notice && <Notice>{work.notice}</Notice>}
          {open && <GroundNote ground={ground} quiet={Boolean(work.notice || work.problem || work.busy)} />}
          <SlowNote view={view} />
          {over && (
            <div className="drop" data-split={roles.length > 1 || undefined}>
              {roles.map(role => (
                <p key={role.key} data-aim={aim === role.key || undefined}>
                  {roles.length > 1 ? role.name : 'Drop to check'}
                </p>
              ))}
            </div>
          )}
          <CommandMenu
            open={command}
            onOpenChange={next => {
              setCommand(next);
              if (!next) setAsked('');
            }}
            onQuery={setAsked}
            groups={groups}
            placeholder={open ? 'Find a result or run a command' : 'Open the sample or run a command'}
          />
        </div>
      </Tips>
    </ChooseFile>
  );
}
