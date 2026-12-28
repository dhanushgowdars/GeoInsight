import { useEffect, useMemo, useRef, useState } from 'react';
import { extentOf, unwrap } from './base';

const WOVEN = ['hatch', 'dots', 'cross'];
/** The survey as a picture, for browsers that cannot draw the 3D map. It needs no graphics hardware and no network. */
export function Sketch({
  items,
  all,
  selected,
  focus,
  closest,
  label = 'Drawing of the survey',
  style,
  hidden,
  colours,
  marks,
  wrapped,
  padding,
  hoveredIndex,
  onSelect,
  onHover,
}) {
  const holder = useRef(null),
    [size, setSize] = useState(null);
  useEffect(() => {
    const watch = new ResizeObserver(([entry]) => setSize({ width: entry.contentRect.width, height: entry.contentRect.height }));
    watch.observe(holder.current);
    return () => watch.disconnect();
  }, []);
  const view = useMemo(() => {
    const box = extentOf(focus || (selected?.shape ? [selected] : all)) || [-1, -1, 1, 1],
      middle = extentOf(all) || box,
      squeeze = Math.max(Math.cos(((middle[1] + middle[3]) / 360) * Math.PI), 0.05);
    const w = Math.max((box[2] - box[0]) * squeeze, 0.0004),
      h = Math.max(box[3] - box[1], 0.0004),
      across = size?.width || innerWidth,
      down = size?.height || innerHeight,
      left = Math.min(padding.left, across / 5),
      right = Math.min(padding.right, across / 3),
      top = padding.top,
      bottom = Math.min(padding.bottom, down * 0.6);
    const scale = Math.min((across - left - right) / w, (down - top - bottom) / h, closest ? (512 * 2 ** closest) / 360 : 60000),
      cx = ((box[0] + box[2]) / 2) * squeeze,
      cy = (box[1] + box[3]) / 2;
    return {
      x: lon => (lon * squeeze - cx) * scale + left + (across - left - right) / 2,
      y: lat => (cy - lat) * scale + top + (down - top - bottom) / 2,
      across,
      down,
    };
  }, [all, selected, focus, closest, size, padding.left, padding.right, padding.top, padding.bottom]);
  const drawn = useMemo(
    () =>
      items
        .filter(item => item.shape && !hidden.has(item.layer))
        .map(item => {
          const shape = unwrap(item.shape, wrapped),
            lines = [],
            dots = [];
          const add = g => {
            const c = g.coordinates;
            if (g.geometries) g.geometries.forEach(add);
            else if (g.type === 'Point') dots.push(c);
            else if (g.type === 'MultiPoint') dots.push(...c);
            else if (g.type === 'LineString') lines.push(c);
            else if (g.type === 'MultiPolygon') lines.push(...c.flat());
            else lines.push(...c);
          };
          add(shape);
          const path = lines
            .map(line => {
              let px = 1e9,
                py = 1e9,
                out = '';
              line.forEach((p, i) => {
                const x = view.x(p[0]),
                  y = view.y(p[1]);
                if (i && i < line.length - 1 && Math.abs(x - px) + Math.abs(y - py) < 1) return;
                out += `${out ? 'L' : 'M'}${x.toFixed(1)} ${y.toFixed(1)}`;
                px = x;
                py = y;
              });
              return out;
            })
            .join('');
          return { item, path, dots: dots.map(p => [view.x(p[0]), view.y(p[1])]) };
        }),
    [items, hidden, wrapped, view],
  );
  const order = [...drawn.filter(entry => entry.item.index !== selected?.index), ...drawn.filter(entry => entry.item.index === selected?.index)];
  return (
    <div ref={holder} className="map" role="application" aria-label={label} style={style} aria-busy="false" data-ground="sketch">
      <svg
        className="sketch"
        width="100%"
        height="100%"
        onClick={event => onSelect(event.target.dataset.index ? Number(event.target.dataset.index) : null)}
        onPointerLeave={() => onHover(null)}
        onPointerMove={event =>
          event.pointerType === 'mouse' &&
          onHover(event.target.dataset.index ? Number(event.target.dataset.index) : null, { x: event.clientX, y: event.clientY })
        }
      >
        {order.map(({ item, path, dots }) => (
          <g
            key={item.index}
            data-kind={item.kind}
            data-mark={marks[item.layer]}
            data-on={item.index === selected?.index || undefined}
            data-over={item.index === hoveredIndex || undefined}
            style={{ '--c': colours[item.layer] }}
          >
            {path && <path d={path} data-index={item.index} fillRule="evenodd" data-mark={item.kind === 'line' ? marks[item.layer] : undefined} />}
            {path && item.kind === 'polygon' && WOVEN.includes(marks[item.layer]) && (
              <path className="weave" d={path} fillRule="evenodd" mask={`url(#m-${marks[item.layer]})`} />
            )}
            {dots.map((dot, i) =>
              item.state === 'bad' ? (
                <path key={i} className="fault-mark" d={`M${dot[0]} ${dot[1] - 9}l9 16h-18z`} data-index={item.index} />
              ) : (
                <circle key={i} cx={dot[0]} cy={dot[1]} r="5" data-index={item.index} />
              ),
            )}
          </g>
        ))}
      </svg>
    </div>
  );
}
