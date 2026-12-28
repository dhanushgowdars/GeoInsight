import { useEffect, useState } from 'react';
import { num } from '../lib/geo';
import { barFor } from '../lib/scale';

/** A scale bar for the middle of the map. It is left out while the map is tilted, because the scale then differs across the view. */
export function ScaleBar({ map, mapKey }) {
  const [bar, setBar] = useState(null);
  useEffect(() => {
    let frame = 0,
      watched = null;
    const read = () => {
      const now = map.current;
      if (!now) return;
      setBar(
        now.getPitch() > 1
          ? null
          : barFor((40075016.686 * Math.cos((now.getCenter().lat * Math.PI) / 180)) / (512 * 2 ** now.getZoom()), innerWidth < 1100 ? 74 : 110),
      );
    };
    // The map is made a little after the page, and again whenever the background changes.
    const attach = () => {
      if (!map.current) {
        frame = requestAnimationFrame(attach);
        return;
      }
      watched = map.current;
      watched.on('move', read);
      read();
    };
    attach();
    return () => {
      cancelAnimationFrame(frame);
      watched?.off('move', read);
    };
  }, [map, mapKey]);
  if (!bar) return null;
  return (
    <span className="scale-bar">
      <i style={{ width: bar.width }} />
      {bar.metres >= 1000 ? `${num(bar.metres / 1000)} km` : `${num(bar.metres)} m`}
    </span>
  );
}
