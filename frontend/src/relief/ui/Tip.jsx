import { cloneElement } from 'react';
import { Tooltip } from '@base-ui/react/tooltip';

/** A short label on hover and focus. It also names an icon button that has no visible text. */
export function Tip({ label, keys, side = 'bottom', children }) {
  return (
    <Tooltip.Root>
      <Tooltip.Trigger render={cloneElement(children, { 'aria-label': children.props['aria-label'] || label })} />
      <Tooltip.Portal>
        <Tooltip.Positioner side={side} sideOffset={8} className="tip-at">
          <Tooltip.Popup className="tip">
            {label}
            {keys && <kbd>{keys}</kbd>}
          </Tooltip.Popup>
        </Tooltip.Positioner>
      </Tooltip.Portal>
    </Tooltip.Root>
  );
}

export const Tips = ({ children }) => (
  <Tooltip.Provider delay={350} closeDelay={60}>
    {children}
  </Tooltip.Provider>
);
