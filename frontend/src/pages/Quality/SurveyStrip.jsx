import { useMemo, useState } from 'react';
import { num } from '../../relief/lib/geo';
import { useSize } from '../../relief/lib/useSize';
import { LEVELS } from './findings';

const TALL = 34,
  BASE = 3,
  WORST = ['INVALID', 'ERROR', 'WARNING', 'UNSUPPORTED', 'CLEAR'],
  FAILED = ['INVALID', 'ERROR'];
const STEPS = [1, 2, 5].flatMap((_, i, all) => [1, 10, 100, 1000, 10000].map(power => all[i] * power)).sort((a, b) => a - b);

/**
 * Where in the file the findings are. The file runs from left to right, and a column rises where there are findings.
 * A long file puts several features in one column. It is then as high as the number of findings in it.
 */
export function SurveyStrip({ items, selected, hoveredIndex, onSelect, onHover }) {
  const [ref, width] = useSize(),
    [aim, setAim] = useState(-1),
    slots = Math.min(items.length, Math.max(1, Math.floor(width / 5))),
    grouped = slots < items.length,
    step = width / slots;
  const cells = useMemo(() => {
    const list = Array.from({ length: slots }, (_, slot) => {
      const from = Math.floor((slot * items.length) / slots),
        group = items.slice(from, Math.max(from + 1, Math.floor(((slot + 1) * items.length) / slots))),
        level = WORST.find(key => group.some(item => item.level === key));
      return { from, to: from + group.length, level, count: group.filter(item => item.findings.length).length, pick: group.find(item => item.level === level) };
    });
    const most = Math.max(...list.map(cell => cell.count), 1);
    return list.map(cell => ({
      ...cell,
      most,
      high: !cell.count ? BASE : grouped ? 8 + (26 * cell.count) / most : FAILED.includes(cell.level) ? TALL : 18,
    }));
  }, [items, slots, grouped]);
  const cellAt = index => {
    const place = index == null ? -1 : items.findIndex(item => item.index === index);
    return place < 0 ? -1 : cells.findIndex(cell => place >= cell.from && place < cell.to);
  };
  const on = cellAt(selected?.index),
    over = aim >= 0 && aim < cells.length ? aim : cellAt(hoveredIndex),
    shown = cells[over >= 0 ? over : on];
  const at = event => Math.min(cells.length - 1, Math.max(0, Math.floor((event.clientX - event.currentTarget.getBoundingClientRect().left) / step)));
  const every = STEPS.find(size => (size / items.length) * width >= 90) || items.length,
    ticks = [1, ...Array.from({ length: Math.floor(items.length / every) }, (_, i) => (i + 1) * every)].filter(
      record => record === 1 || (record / items.length) * width > 70,
    );
  const says = cell =>
    cell.to - cell.from === 1
      ? `Record ${num(cell.from + 1)}, ${cell.pick.name}: ${LEVELS[cell.level].name.toLowerCase()}`
      : `Records ${num(cell.from + 1)} to ${num(cell.to)}: ${cell.count ? `${num(cell.count)} with findings` : 'no findings'}`;
  return (
    <figure className="survey-strip">
      <figcaption>
        <b>Where the findings are in the file</b>
        <span>
          {shown
            ? says(shown)
            : grouped
              ? `One column is about ${num(Math.round(items.length / slots))} records. The highest has ${num(cells[0].most)} with findings.`
              : 'One column is one record. The raised ones have findings.'}
        </span>
      </figcaption>
      <div ref={ref}>
        <svg
          width={width}
          height={TALL + 22}
          role="slider"
          tabIndex={0}
          aria-label="Feature in file order"
          aria-valuemin={1}
          aria-valuemax={items.length}
          aria-valuenow={selected ? selected.index + 1 : 1}
          aria-valuetext={
            selected ? `${selected.name}, ${LEVELS[items.find(item => item.index === selected.index)?.level || 'CLEAR'].name}` : 'Nothing selected'
          }
          onClick={event => onSelect(cells[at(event)].pick.index)}
          onPointerMove={event => {
            if (event.pointerType !== 'mouse') return;
            setAim(at(event));
            onHover(cells[at(event)].pick.index);
          }}
          onPointerLeave={() => {
            setAim(-1);
            onHover(null);
          }}
          onKeyDown={event => {
            const by = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[event.key],
              now = selected ? items.findIndex(item => item.index === selected.index) : by > 0 ? -1 : items.length;
            const next = by ? now + by : { Home: 0, End: items.length - 1 }[event.key];
            if (next == null || !items[next]) return;
            event.preventDefault();
            onSelect(items[next].index);
          }}
        >
          {cells.map((cell, index) => {
            const hollow = cell.count > 0 && !FAILED.includes(cell.level),
              inset = hollow ? 0.8 : 0;
            return (
              <rect
                key={index}
                data-level={cell.level}
                x={index * step + 0.5 + inset}
                y={TALL - cell.high + inset}
                width={Math.max(step - (step > 8 ? 2.5 : 1.2) - inset * 2, 1.5)}
                height={cell.high - inset * 2}
                rx={Math.min(1.5, step / 4)}
                fill={hollow ? 'none' : LEVELS[cell.level].colour}
                stroke={hollow ? LEVELS[cell.level].colour : undefined}
                strokeWidth={hollow ? 1.6 : undefined}
                opacity={cell.count ? 1 : 0.42}
              />
            );
          })}
          {on >= 0 && <rect x={on * step - 1} y={0} width={step + 2} height={TALL + 1} rx={2} fill="#fff" fillOpacity={0.16} stroke="#fff" strokeWidth={1.2} />}
          {[...new Set([over, on])]
            .filter(index => index >= 0)
            .map(index => (
              <path key={`at-${index}`} d={`M${index * step + step / 2 - 4.5} ${TALL + 6.5}l4.5 -4.5l4.5 4.5z`} fill="#fff" />
            ))}
          {ticks.map(record => (
            <text
              key={record}
              x={record === 1 ? 0 : (record / items.length) * width - step / 2}
              y={TALL + 19}
              textAnchor={record === 1 ? 'start' : record > items.length * 0.97 ? 'end' : 'middle'}
            >
              {record === 1 ? 'Record 1' : num(record)}
            </text>
          ))}
        </svg>
      </div>
    </figure>
  );
}
