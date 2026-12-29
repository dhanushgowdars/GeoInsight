import { useRef, useState } from 'react';
import { ArrowsHorizontal } from '@phosphor-icons/react';

/** The line between before and after. It moves the edge of the map on top, without drawing the page again. */
export function Divider() {
  const line = useRef(null),
    held = useRef(50),
    [at, setAt] = useState(50);
  const move = value => {
    const next = Math.min(96, Math.max(4, value));
    line.current.closest('.app').style.setProperty('--split', `${next}%`);
    held.current = next;
    return next;
  };
  const follow = event => move((event.clientX / innerWidth) * 100);
  return (
    <div
      ref={line}
      className="divider"
      role="slider"
      tabIndex={0}
      aria-label="Earlier on the left, later on the right"
      aria-valuemin={4}
      aria-valuemax={96}
      aria-valuenow={Math.round(at)}
      aria-valuetext={`Earlier survey on ${Math.round(at)}% of the map`}
      onPointerDown={event => {
        event.currentTarget.setPointerCapture(event.pointerId);
        event.currentTarget.dataset.held = true;
      }}
      onPointerMove={event => {
        if (event.currentTarget.dataset.held) follow(event);
      }}
      onLostPointerCapture={event => {
        delete event.currentTarget.dataset.held;
        // Safari gives this event no position, so the last movement counts.
        setAt(held.current);
      }}
      onKeyDown={event => {
        const by = { ArrowLeft: -4, ArrowRight: 4, Home: -100, End: 100 }[event.key];
        if (!by) return;
        event.preventDefault();
        setAt(move(at + by));
      }}
    >
      <span>
        <ArrowsHorizontal weight="bold" />
      </span>
    </div>
  );
}
