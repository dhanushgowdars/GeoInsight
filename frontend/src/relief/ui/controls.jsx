import { Menu } from '@base-ui/react/menu';
import { CaretDown, Check } from '@phosphor-icons/react';
import { Tip } from './Tip';

/** Two or three alternatives side by side. `options` is [[key, label]]. */
export function Choice({ label, value, options, onChange }) {
  return (
    <div className="choice" role="radiogroup" aria-label={label}>
      {options.map(([key, text]) => (
        <button key={key} type="button" role="radio" aria-checked={value === key} onClick={() => onChange(key)}>
          {text}
        </button>
      ))}
    </div>
  );
}

/** A setting that is on or off, with its name in front of the switch. */
export function SwitchRow({ on, onClick, children, disabled }) {
  return (
    <button type="button" className="toggle-row" role="switch" aria-checked={on} disabled={disabled} onClick={onClick}>
      {children}
      <span className="switch" aria-hidden="true" />
    </button>
  );
}

/** A labelled button that opens a menu of choices. */
export function MenuButton({ icon: Icon, label, tip, on, children }) {
  return (
    <Menu.Root>
      <Tip label={tip} side="top">
        <Menu.Trigger className="labelled" aria-label={label} data-on={on || undefined}>
          <Icon />
          <span>{label}</span>
          <CaretDown weight="bold" className="caret" />
        </Menu.Trigger>
      </Tip>
      <Menu.Portal>
        <Menu.Positioner side="top" align="start" sideOffset={10} collisionPadding={10} className="over">
          <Menu.Popup className="pop orders">{children}</Menu.Popup>
        </Menu.Positioner>
      </Menu.Portal>
    </Menu.Root>
  );
}

/** One entry of a menu where a single choice is active. */
export function Pick({ value, children }) {
  return (
    <Menu.RadioItem closeOnClick value={value} className="line">
      {children}
      <Menu.RadioItemIndicator>
        <Check weight="bold" />
      </Menu.RadioItemIndicator>
    </Menu.RadioItem>
  );
}
