import { num } from '../../v4-measure/shared/geo';

/** The difference drawn on the ground at true scale, with a 1.7 m person for size. */
export function Patch({ difference, isArea }) {
  const size = isArea ? Math.sqrt(Math.abs(difference)) : Math.abs(difference), wide = 300, floor = 118, reach = Math.max(size * 1.32 + 0.9, 3.4), k = 204 / reach;
  const left = 32 + 0.8 * k, s = size * k, depth = isArea ? Math.min(s * 0.42, 92) : 5, lean = depth * 0.62, person = 1.7 * k, x = left - 0.45 * k - 5;
  return <figure className="patch">
    <svg viewBox={`0 0 ${wide} 152`} role="img" aria-label={`${num(size, 2)} metres ${isArea ? 'along each side' : 'long'}, beside a person 1.7 metres tall`}>
      <line className="patch-floor" x1="0" x2={wide} y1={floor} y2={floor} />
      {isArea ? <path className="patch-area" d={`M${left} ${floor}h${s}l${lean} ${-depth}h${-s}Z`} /> : <path className="patch-area" d={`M${left} ${floor - 5}h${Math.max(s, 1.5)}v5h${-Math.max(s, 1.5)}Z`} />}
      <g className="patch-person" transform={`translate(${x} ${floor}) scale(${person / 100})`}><circle cx="0" cy="-91" r="9" /><path d="M-13 -76q0 -3 3 -3h20q3 0 3 3v34h-6v42h-6v-38h-2v38h-6v-42h-6Z" /></g>
      <path className="patch-rule" d={`M${left} ${floor + 7}v6m0 -3h${s}m0 -3v6`} />
      <text x={left + s / 2} y={floor + 23} textAnchor="middle" className="patch-size">{num(size, size < 1 ? 2 : 1)} m</text>
    </svg>
  </figure>;
}
