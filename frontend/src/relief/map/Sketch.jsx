import { useEffect, useMemo, useRef, useState } from 'react';
import { SIGNS } from '../lib/marks';
import { extentOf, unwrap } from './base';

const WOVEN = ['hatch', 'dots', 'cross'];
/** Signs that would touch are gathered into one count, as on the map. The chosen one is always shown by itself. */
function gather(signs, chosen, reach) {
  const groups = [];
  signs.forEach(sign => {
    const near = sign.item.index !== chosen && groups.find(group => !group.alone && Math.hypot(group.x - sign.x, group.y - sign.y) < reach);
    if (near) near.items.push(sign.item);
    else groups.push({ x: sign.x, y: sign.y, items: [sign.item], alone: sign.item.index === chosen });
  });
  return groups;
}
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
  plan,
  exactly,
  near = 30,
  turn = 0,
  nearer = 0,
  onGroup,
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
    // `turn` is the bearing of the map in degrees, `nearer` a change of its zoom.
    const cos = Math.cos((turn / 180) * Math.PI),
      sin = Math.sin((turn / 180) * Math.PI),
      least = exactly ? 0.00001 : 0.0004,
      wide = Math.max((box[2] - box[0]) * squeeze, least),
      high = Math.max(box[3] - box[1], least),
      w = wide * Math.abs(cos) + high * Math.abs(sin),
      h = wide * Math.abs(sin) + high * Math.abs(cos),
      across = size?.width || innerWidth,
      down = size?.height || innerHeight,
      left = exactly ? padding.left : Math.min(padding.left, across / 5),
      right = exactly ? padding.right : Math.min(padding.right, across / 3),
      top = padding.top,
      bottom = exactly ? padding.bottom : Math.min(padding.bottom, down * 0.6);
    const scale = 2 ** nearer * Math.min((across - left - right) / w, (down - top - bottom) / h, closest ? (512 * 2 ** closest) / 360 : 60000),
      cx = ((box[0] + box[2]) / 2) * squeeze,
      cy = (box[1] + box[3]) / 2;
    return {
      at: ([lon, lat]) => {
        const east = (lon * squeeze - cx) * scale,
          north = (lat - cy) * scale;
        return [east * cos - north * sin + left + (across - left - right) / 2, top + (down - top - bottom) / 2 - east * sin - north * cos];
      },
      across,
      down,
    };
  }, [all, selected, focus, closest, size, padding.left, padding.right, padding.top, padding.bottom, exactly, turn, nearer]);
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
                const [x, y] = view.at(p);
                if (i && i < line.length - 1 && Math.abs(x - px) + Math.abs(y - py) < 1) return;
                out += `${out ? 'L' : 'M'}${x.toFixed(1)} ${y.toFixed(1)}`;
                px = x;
                py = y;
              });
              return out;
            })
            .join('');
          return { item, path, dots: dots.map(view.at) };
        }),
    [items, hidden, wrapped, view],
  );
  const groups = useMemo(() => {
    if (!plan) return [];
    const signs = items
      .filter(item => (item.sign || item.state === 'bad') && !hidden.has(item.layer))
      .flatMap(item => {
        const at = item.shape?.type === 'Point' ? item.shape.coordinates : item.centre;
        if (!at) return [];
        const [x, y] = view.at(unwrap({ type: 'Point', coordinates: at }, wrapped).coordinates);
        return [{ item, x, y }];
      });
    return gather(signs, selected?.index, near);
  }, [plan, items, hidden, wrapped, view, selected, near]);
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
              plan && item.state === 'bad' ? null : item.state === 'bad' ? (
                <path key={i} className="fault-mark" d={`M${dot[0]} ${dot[1] - 9}l9 16h-18z`} data-index={item.index} />
              ) : (
                <circle key={i} cx={dot[0]} cy={dot[1]} r="5" data-index={item.index} />
              ),
            )}
          </g>
        ))}
        {groups.map(({ x, y, items: list }) => {
          const [item] = list,
            sign = item.sign || 'ERROR',
            serious = list.some(entry => ['INVALID', 'ERROR', undefined].includes(entry.sign));
          return list.length > 1 ? (
            <g
              key={`group-${item.index}`}
              className="sign-group"
              transform={`translate(${x} ${y})`}
              style={{ '--c': serious ? SIGNS.ERROR.colour : SIGNS.WARNING.colour }}
              onClick={event => {
                event.stopPropagation();
                onGroup?.(list.map(entry => entry.index));
              }}
            >
              <circle r={list.length > 50 ? 19 : 14} />
              <text textAnchor="middle" dy="4.5">
                {list.length}
              </text>
            </g>
          ) : (
            <g
              key={`sign-${item.index}`}
              className="sign-mark"
              transform={`translate(${x - 8} ${y - 8})`}
              data-on={item.index === selected?.index || undefined}
              data-over={item.index === hoveredIndex || undefined}
            >
              {item.index === selected?.index && <circle cx="8" cy="8" r="14" className="sign-ring" />}
              <path className="fault-mark" d={SIGNS[sign].shape} style={{ fill: SIGNS[sign].colour }} data-index={item.index} />
              {SIGNS[sign].cut && <path className="sign-cut" d={SIGNS[sign].cut} data-index={item.index} />}
            </g>
          );
        })}
      </svg>
    </div>
  );
}
