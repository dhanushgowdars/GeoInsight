import { cloneElement, useEffect, useMemo, useRef, useState } from 'react';
import { Tooltip } from '@base-ui/react/tooltip';
import { Dialog } from '@base-ui/react/dialog';
import { Command } from 'cmdk';
import { fixed, thumbnail } from '../../v4-measure/shared/geo';

export function Tip({ label, keys, side = 'bottom', children }) {
  return <Tooltip.Root>
    <Tooltip.Trigger render={cloneElement(children, { 'aria-label': children.props['aria-label'] || label })} />
    <Tooltip.Portal><Tooltip.Positioner side={side} sideOffset={8} className="tip-at"><Tooltip.Popup className="tip">{label}{keys && <kbd>{keys}</kbd>}</Tooltip.Popup></Tooltip.Positioner></Tooltip.Portal>
  </Tooltip.Root>;
}
export const Tips = ({ children }) => <Tooltip.Provider delay={350} closeDelay={60}>{children}</Tooltip.Provider>;

/** The real outline of a feature, or a dot for a point. */
export function Outline({ item, width = 44, height = 44, pad = 4, className = '' }) {
  const drawing = useMemo(() => item.kind === 'point' ? null : thumbnail(item.shape, width, height, pad), [item, width, height, pad]);
  return <svg className={`outline ${className}`} viewBox={`0 0 ${width} ${height}`} width={width} height={height} data-kind={item.kind} aria-hidden="true">
    {drawing ? <path d={drawing.d} fillRule="evenodd" /> : item.status === 'FAILED'
      ? <path className="cross" d={`M${width / 2 - 5} ${height / 2 - 5}l10 10m0 -10l-10 10`} /> : <circle cx={width / 2} cy={height / 2} r="4" />}
  </svg>;
}

/** A number whose digits stand out from the first place where it differs from `other`. */
export function Differing({ value, other, digits = 3 }) {
  const text = fixed(value, digits), against = fixed(other, digits);
  let at = 0;
  if (text.length === against.length) while (at < text.length && text[at] === against[at]) at += 1;
  return <span className="digits"><span className="same">{text.slice(0, at)}</span><span className="differs">{text.slice(at)}</span></span>;
}

/** The command menu. `groups` is [{ heading, items: [{ id, label, detail, icon, keys, run }] }]. */
export function CommandMenu({ open, onOpenChange, groups, placeholder, onQuery }) {
  const [query, setQuery] = useState(''), list = useRef(null);
  useEffect(() => { list.current?.scrollTo(0, 0); }, [query]);
  const change = next => { if (!next) setQuery(''); onOpenChange(next); };
  return <Dialog.Root open={open} onOpenChange={change}>
    <Dialog.Portal>
      <Dialog.Backdrop className="command-back" />
      <Dialog.Popup className="command" aria-label="Search and commands">
        <Command loop label="Search and commands">
          <div className="command-field"><Command.Input autoFocus value={query} onValueChange={value => { setQuery(value); onQuery?.(value); }} placeholder={placeholder} /><Dialog.Close className="command-esc" aria-label="Close"><kbd>Esc</kbd><span>Close</span></Dialog.Close></div>
          <Command.List ref={list}>
            <Command.Empty>Nothing matches “{query}”.</Command.Empty>
            {groups.filter(group => group.items.length).map(group => <Command.Group key={group.heading} heading={group.heading}>
              {(query ? group.items : group.items.slice(0, group.short ?? 99)).map(item => <Command.Item key={item.id} value={`${item.label} ${item.id}`} keywords={[item.detail || '', group.heading, item.terms || '']} onSelect={() => { change(false); item.run(); }}>
                <span className="command-icon">{item.icon}</span><span className="command-label">{item.label}</span>{item.detail && <span className="command-detail">{item.detail}</span>}{item.keys && <kbd>{item.keys}</kbd>}
              </Command.Item>)}
            </Command.Group>)}
          </Command.List>
        </Command>
      </Dialog.Popup>
    </Dialog.Portal>
  </Dialog.Root>;
}
