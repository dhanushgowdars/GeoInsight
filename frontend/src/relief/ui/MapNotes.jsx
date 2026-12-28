import { useState } from 'react';
import { X } from '@phosphor-icons/react';

/** Says when a map service is missing, and what is shown in its place. */
export function GroundNote({ ground, quiet }) {
  const [seen, setSeen] = useState(null);
  if (!ground.lost || quiet || seen === ground.key) return null;
  return (
    <div className="ground-note" role="status">
      <p>
        {ground.lost === 'relief' ? 'The terrain service' : 'OpenStreetMap'}{' '}
        {ground.why === 'policy' ? 'is blocked by this page’s security rules' : 'could not be reached'}, so{' '}
        {ground.drawn ? 'this street map is drawn from saved OpenStreetMap data.' : 'the shapes are on a plain grid.'} Measurements are not affected.{' '}
        <button type="button" className="text" onClick={ground.retry}>
          Try again
        </button>
      </p>
      <button type="button" className="icon" aria-label="Dismiss note" onClick={() => setSeen(ground.key)}>
        <X />
      </button>
    </div>
  );
}

export function SlowNote({ view }) {
  if (!view.slow) return null;
  return (
    <div className="toast" role="status">
      <p>The map is drawing slowly on this device.</p>
      <button type="button" className="text" onClick={view.lighten}>
        Use a lighter map
      </button>
      <button type="button" className="icon" aria-label="Keep the full map" onClick={view.keepFull}>
        <X />
      </button>
    </div>
  );
}
