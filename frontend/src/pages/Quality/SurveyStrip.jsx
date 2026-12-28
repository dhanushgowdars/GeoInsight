import { useMemo } from 'react';
import { num } from '../../relief/lib/geo';
import { useSize } from '../../relief/lib/useSize';
import { LEVELS } from './findings';

const TALL = 30,
  RISE = { ERROR: 30, WARNING: 20, CLEAR: 9 },
  WORST = ['ERROR', 'WARNING', 'CLEAR'];

/**
 * Every feature of the file as one mark, in file order. Height shows how serious it is, so the picture works without colour.
 * Long files put several features in one mark, which then shows the most serious of them.
 */
export function SurveyStrip({ items, selected, hoveredIndex, onSelect, onHover }) {
  const [ref, width] = useSize(),
    slots = Math.min(items.length, Math.max(1, Math.floor(width / 5))),
    step = Math.min(width / slots, 26);
  const cells = useMemo(
    () =>
      Array.from({ length: slots }, (_, slot) => {
        const from = Math.floor((slot * items.length) / slots),
          group = items.slice(from, Math.max(from + 1, Math.floor(((slot + 1) * items.length) / slots))),
          level = WORST.find(key => group.some(item => item.level === key));
        return { from, to: from + group.length, level, pick: group.find(item => item.level === level) };
      }),
    [items, slots],
  );
  const cellAt = index => (index == null ? -1 : cells.findIndex(cell => index >= cell.from && index < cell.to)),
    place = item => items.indexOf(item),
    on = cellAt(selected ? place(items.find(item => item.index === selected.index)) : null),
    over = cellAt(hoveredIndex == null ? null : place(items.find(item => item.index === hoveredIndex)));
  const find = event => {
    const box = event.currentTarget.getBoundingClientRect();
    return cells[Math.min(cells.length - 1, Math.max(0, Math.floor((event.clientX - box.left) / step)))];
  };
  const mark = (cell, index, extra) => (
    <rect
      key={index}
      x={index * step + 0.5}
      y={TALL - RISE[cell.level]}
      width={Math.max(step - (step > 8 ? 2.5 : 1.2), 1.5)}
      height={RISE[cell.level]}
      rx={Math.min(1.5, step / 4)}
      fill={LEVELS[cell.level].colour}
      {...extra}
    />
  );
  return (
    <figure className="survey-strip">
      <figcaption>
        <b>The whole file, in file order</b>
        <span>
          {slots < items.length ? `Each mark is about ${num(Math.round(items.length / slots))} features and shows the most serious. ` : ''}Tall marks cannot be
          used, medium marks need a check.
        </span>
      </figcaption>
      <div ref={ref}>
        <svg
          width={width}
          height={TALL + 6}
          role="slider"
          tabIndex={0}
          aria-label="Feature in file order"
          aria-valuemin={1}
          aria-valuemax={items.length}
          aria-valuenow={selected ? selected.index + 1 : 1}
          aria-valuetext={
            selected ? `${selected.name}, ${LEVELS[items.find(item => item.index === selected.index)?.level || 'CLEAR'].name}` : 'Nothing selected'
          }
          onClick={event => onSelect(find(event).pick.index)}
          onPointerMove={event => event.pointerType === 'mouse' && onHover(find(event).pick.index)}
          onPointerLeave={() => onHover(null)}
          onKeyDown={event => {
            const by = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[event.key],
              now = selected ? items.findIndex(item => item.index === selected.index) : by > 0 ? -1 : items.length;
            const next = by ? now + by : { Home: 0, End: items.length - 1 }[event.key];
            if (next == null || !items[next]) return;
            event.preventDefault();
            onSelect(items[next].index);
          }}
        >
          {cells.map((cell, index) => mark(cell, index, { opacity: on >= 0 && on !== index && over !== index ? 0.6 : 1 }))}
          {[...new Set([over, on])]
            .filter(index => index >= 0)
            .map(index => (
              <path key={`at-${index}`} d={`M${index * step + step / 2 - 4} ${TALL + 6}l4 -4l4 4z`} fill="#fff" />
            ))}
        </svg>
      </div>
    </figure>
  );
}
