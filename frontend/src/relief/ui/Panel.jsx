import { CaretDown, CaretLeft, CaretRight, CaretUp, SidebarSimple } from '@phosphor-icons/react';
import { num } from '../lib/geo';
import { Tip } from './Tip';

/** The edge of a panel. It is dragged, or moved with the arrow keys, and a double click brings the first size back. */
export const Grip = ({ panel, label = 'Resize the panel' }) => <div className="edge" aria-label={label} {...panel.handle} />;

export function PanelToggle({ panel, at = 'left' }) {
  const Icon = !panel.upright ? SidebarSimple : panel.shut ? CaretUp : CaretDown;
  return (
    <Tip label={panel.shut ? 'Show the panel' : 'Hide the panel'} keys="P">
      <button type="button" className="icon toggle" aria-expanded={!panel.shut} onClick={panel.toggle}>
        <Icon weight={panel.upright ? 'bold' : 'regular'} mirrored={at !== 'left'} />
      </button>
    </Tip>
  );
}

/**
 * A panel beside the map, and a sheet under it on a phone. It scrolls by itself, can be resized, and folds to one line that
 * still says what is open. What is inside stays in place while it is folded.
 */
export function Side({ panel, at = 'left', label, title, className = '', children }) {
  return (
    <aside className={`side ${at === 'left' ? '' : 'east'} ${className}`} data-shut={panel.shut || undefined} aria-label={label}>
      {panel.shut ? (
        <button type="button" className="side-shut" aria-expanded={false} onClick={panel.open}>
          <b dir="auto">{title}</b>
          <span>Show</span>
          {panel.upright ? <CaretUp weight="bold" /> : <CaretDown weight="bold" />}
        </button>
      ) : (
        <>
          <Grip panel={panel} />
          <PanelToggle panel={panel} at={at} />
        </>
      )}
      <div className="side-in" hidden={panel.shut}>
        {children}
      </div>
    </aside>
  );
}

/** Previous, next, and where you are among them. The arrow keys do the same. */
export function Stepper({ name, place, total, step }) {
  if (total < 2) return null;
  return (
    <>
      <Tip label="Previous" keys="←">
        <button type="button" className="icon" onClick={() => step(-1)}>
          <CaretLeft />
        </button>
      </Tip>
      <small>
        {name} {num(place + 1)} of {num(total)}
      </small>
      <Tip label="Next" keys="→">
        <button type="button" className="icon" onClick={() => step(1)}>
          <CaretRight />
        </button>
      </Tip>
    </>
  );
}
