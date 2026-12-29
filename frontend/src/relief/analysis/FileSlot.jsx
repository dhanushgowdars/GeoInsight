import { useContext, useEffect, useState } from 'react';
import { Menu } from '@base-ui/react/menu';
import { CaretDown, Check, ClockCounterClockwise, File, FileArrowUp, Plus, X } from '@phosphor-icons/react';
import { getMeasurements } from '../../services/geospatialService';
import { kindOf, num } from '../lib/geo';
import { ChooseFile } from './choose';

const NONE = { polygon: 'No areas in it', line: 'No lines in it' },
  known = new Map();
/** Which kinds of shape each recent file has. Asked once, when the list is first opened. */
function useKinds(recent, wanted) {
  const [, setCount] = useState(0);
  useEffect(() => {
    if (!wanted) return undefined;
    const stop = new AbortController();
    recent
      .filter(file => !known.has(file.id))
      .forEach(file =>
        getMeasurements(file.id, stop.signal)
          .then(({ measurements }) =>
            known.set(file.id, new Set(measurements.filter(item => item.status === 'MEASURED').map(item => kindOf(item.geometry_type)))),
          )
          .catch(error => {
            if (error.status === 404) known.set(file.id, null);
          })
          .finally(() => {
            if (!stop.signal.aborted) setCount(now => now + 1);
          }),
      );
    return () => stop.abort();
  }, [recent, wanted]);
  return known;
}
const RecentFiles = ({ work, role }) => {
  const kinds = useKinds(work.recent, role.kind);
  return (
    <Menu.Group>
      <Menu.GroupLabel className="pop-head">Recent files</Menu.GroupLabel>
      {work.recent.map(file => {
        const here = work.files[role.key]?.metadata.id === file.id;
        const has = kinds.get(file.id),
          why = has === null ? 'No longer on the server' : role.kind && has && !has.has(role.kind) ? NONE[role.kind] : '';
        return (
          <Menu.Item key={file.id} className="line" disabled={Boolean(why) || here} onClick={() => work.reopen(role.key, file)}>
            <ClockCounterClockwise />
            <span dir="auto">{file.filename}</span>
            {(why || here) && <small>{here ? 'Open now' : why}</small>}
            {here && <Check weight="bold" />}
          </Menu.Item>
        );
      })}
    </Menu.Group>
  );
};
const count = (dataset, kind) => {
  const all = dataset.items.length,
    fit = kind ? dataset.items.filter(item => kindOf(item.geometry_type) === kind).length : all,
    word = { polygon: ['area', 'areas'], line: ['line', 'lines'] }[kind] || ['feature', 'features'];
  return `${num(fit)} ${word[fit === 1 ? 0 : 1]}`;
};

/** One input of a tool. `big` is the version on the start screen. It accepts an upload or a recent file with the right kind of shape. */
export function FileSlot({ work, role, big }) {
  const choose = useContext(ChooseFile);
  const dataset = work.files[role.key],
    waiting = work.loading[role.key],
    name = waiting?.filename || dataset?.metadata.filename;
  if (big && !name && !work.recent.length)
    return (
      <button type="button" className="slot" data-big onClick={() => choose(role.key)}>
        <FileArrowUp />
        <span>
          <b>{role.name}</b>
          <small>{role.hint}</small>
        </span>
      </button>
    );
  return (
    <Menu.Root>
      <Menu.Trigger className="slot" data-big={big || undefined} data-empty={!name || undefined} aria-label={`${role.name}: ${name || 'choose a file'}`}>
        {big ? <FileArrowUp /> : name ? <File /> : <Plus weight="bold" />}
        <span>
          <b>{role.name}</b>
          <small dir="auto">{waiting ? waiting.stage : name || role.hint}</small>
        </span>
        <CaretDown weight="bold" className="caret" />
      </Menu.Trigger>
      <Menu.Portal>
        <Menu.Positioner sideOffset={8} align="start" collisionPadding={10} className="over">
          <Menu.Popup className="pop files">
            {dataset && (
              <p className="slot-file" dir="auto">
                <b>{dataset.metadata.filename}</b>
                <small>
                  {role.name}, {count(dataset, role.kind)}
                </small>
              </p>
            )}
            <Menu.Item className="line" onClick={() => choose(role.key)}>
              <FileArrowUp />
              <span>
                {dataset ? 'Choose another file' : 'Choose a file'}
                <small>KML, KMZ, GeoJSON or zipped Shapefile, up to 10 MB</small>
              </span>
            </Menu.Item>
            {work.recent.length > 0 && (
              <>
                <Menu.Separator className="rule" />
                <RecentFiles work={work} role={role} />
              </>
            )}
            {dataset && (
              <>
                <Menu.Separator className="rule" />
                <Menu.Item className="line" onClick={() => work.remove(role.key)}>
                  <X />
                  Remove this file
                </Menu.Item>
              </>
            )}
          </Menu.Popup>
        </Menu.Positioner>
      </Menu.Portal>
    </Menu.Root>
  );
}
