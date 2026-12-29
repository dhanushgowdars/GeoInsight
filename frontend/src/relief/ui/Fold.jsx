import { Collapsible } from '@base-ui/react/collapsible';
import { CaretDown } from '@phosphor-icons/react';
import { num } from '../lib/geo';

/** A titled section that opens and closes. */
export function Fold({ title, count, note, children, open }) {
  return (
    <Collapsible.Root className="fold" defaultOpen={open}>
      <Collapsible.Trigger>
        <span>
          {title}
          {count != null && <small>{num(count)}</small>}
          {note && <small>{note}</small>}
        </span>
        <CaretDown weight="bold" />
      </Collapsible.Trigger>
      <Collapsible.Panel className="fold-panel">
        <div>{children}</div>
      </Collapsible.Panel>
    </Collapsible.Root>
  );
}

/** Names and values. Rows without a value are left out. */
export const Facts = ({ rows }) => (
  <dl className="facts">
    {rows
      .filter(row => row && row[1] != null && row[1] !== '')
      .map(([key, value], index) => (
        <div key={`${key}-${index}`}>
          <dt>{key}</dt>
          <dd>{value}</dd>
        </div>
      ))}
  </dl>
);
