import { CHANGE, ROUNDING, ground, part } from './compareView';

const ORDER = [
  ['removed', 'removed_area_m2'],
  ['unchanged_overlap', 'overlap_area_m2'],
  ['added', 'added_area_m2'],
];
/**
 * Both footprints on one scale. The earlier survey spans removed and unchanged ground, the later one unchanged and added ground.
 * A part too thin to see is drawn a few pixels wide and says so.
 */
export function OverlapRuler({ metrics, selected, hovered, onSelect, onHover, has }) {
  const total = metrics.union_area_m2,
    parts = ORDER.map(([key, field]) => ({ key, value: metrics[field], ...CHANGE[key] })).filter(entry => entry.value > ROUNDING),
    of = key => parts.find(entry => entry.key === key)?.value || 0,
    grow = value => ({ flexGrow: value / total }),
    thin = parts.some(entry => entry.value / total < 0.012);
  return (
    <figure className="ruler" aria-label="How the two footprints overlap, to scale">
      <div className="span" data-dash>
        <p style={grow(of('removed') + of('unchanged_overlap'))}>
          <span>
            Earlier survey <b>{ground(metrics.baseline_area_m2)}</b>
          </span>
        </p>
        <i style={grow(of('added'))} />
      </div>
      <div className="bar">
        {parts.map(({ key, name, value, colour, mark }) => (
          <button
            key={key}
            type="button"
            className="swatch"
            data-mark={mark}
            style={{ '--c': colour, ...grow(value) }}
            aria-pressed={selected === key}
            data-over={hovered === key || undefined}
            disabled={!has(key)}
            aria-label={`${name}: ${ground(value)}, ${part((value / total) * 100)} of the area in either survey`}
            onClick={() => onSelect(selected === key ? null : key)}
            onPointerEnter={event => event.pointerType === 'mouse' && onHover(key)}
            onPointerLeave={() => onHover(null)}
          />
        ))}
      </div>
      <div className="span" data-low>
        <i style={grow(of('removed'))} />
        <p style={grow(of('unchanged_overlap') + of('added'))}>
          <span>
            Later survey <b>{ground(metrics.current_area_m2)}</b>
          </span>
        </p>
      </div>
      <ul>
        {parts.map(({ key, name, value, colour, mark }) => (
          <li key={key} data-over={hovered === key || undefined}>
            <i className="swatch" data-mark={mark} style={{ '--c': colour }} />
            {name} <b>{ground(value)}</b>
            <small>{part((value / total) * 100)}</small>
          </li>
        ))}
      </ul>
      <p className="soft">
        Percentages are shares of the area in either survey, {ground(total)}. Figures here are rounded.
        {thin && ' Very thin parts are drawn wider so they can be seen.'}
      </p>
    </figure>
  );
}
