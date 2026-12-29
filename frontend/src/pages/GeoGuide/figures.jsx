import { useId } from 'react';
import { Sign } from '../../relief/ui/Sign';

/** The surface of the earth and the flat grid that cuts through it. The bend is drawn much stronger than it is. */
export function GridFigure() {
  return (
    <svg
      className="drawing"
      viewBox="0 0 520 250"
      role="img"
      aria-label="Cross-section of the earth’s curved surface with a flat grid that cuts through it at two places."
    >
      <path className="earth" d="M20 214Q260 -18 500 214V250H20Z" />
      <path className="surface" d="M20 214Q260 -18 500 214" />
      <path className="grid" d="M30 128H490" />
      <path className="ticks" d="M70 122v12M108 122v12M146 122v12M184 122v12M222 122v12M260 122v12M298 122v12M336 122v12M374 122v12M412 122v12M450 122v12" />
      <circle className="cut" cx="133" cy="128" r="5" />
      <circle className="cut" cx="387" cy="128" r="5" />
      <text x="260" y="82" textAnchor="middle">
        Curved surface: geodesic
      </text>
      <text x="260" y="154" textAnchor="middle">
        Flat grid: planar
      </text>
      <text x="22" y="106" className="quiet">
        Equal here
      </text>
      <text x="498" y="106" textAnchor="end" className="quiet">
        Equal here
      </text>
      <path className="lead" d="M100 112 127 124M420 112 393 124" />
    </svg>
  );
}

// The scale of a UTM grid at a distance from the middle of its zone, squared because it applies to areas.
const EARTH = 6371,
  shareAt = km => ((0.9996 * (1 + (km / EARTH) ** 2 / 2)) ** 2 - 1) * 100;
const X = km => 60 + ((km + 330) / 660) * 440,
  Y = percent => 176 - ((percent + 0.14) / 0.36) * 160;
const CURVE = Array.from({ length: 67 }, (_, index) => -330 + index * 10)
  .map((km, index) => `${index ? 'L' : 'M'}${X(km).toFixed(1)} ${Y(shareAt(km)).toFixed(1)}`)
  .join('');

/** How far planar and geodesic areas differ across one UTM zone. The two marked values come from the server. */
export function DifferenceFigure() {
  return (
    <svg
      className="drawing"
      viewBox="0 0 520 250"
      role="img"
      aria-label="Planar area minus geodesic area across a UTM zone. It is 0.08% too small in the middle, equal about 180 kilometres from it, and 0.19% too large at the edge."
    >
      {[-0.1, 0, 0.1, 0.2].map(value => (
        <g key={value}>
          <path className={value ? 'rule-line' : 'zero-line'} d={`M60 ${Y(value)}H500`} />
          <text x="52" y={Y(value) + 4} textAnchor="end" className="quiet">
            {value > 0 ? '+' : value < 0 ? '−' : ''}
            {Math.abs(value)}%
          </text>
        </g>
      ))}
      {[-300, -150, 0, 150, 300].map(km => (
        <text key={km} x={X(km)} y="200" textAnchor="middle" className="quiet">
          {Math.abs(km)}
        </text>
      ))}
      <text x={X(0)} y="224" textAnchor="middle" className="quiet">
        Kilometres from the middle of the zone
      </text>
      <path className="curve" d={CURVE} />
      <circle className="known" cx={X(0)} cy={Y(-0.079984)} r="6" />
      <circle className="known" cx={X(157)} cy={Y(-0.018954)} r="6" />
      <text x={X(0)} y={Y(-0.08) + 27} textAnchor="middle">
        100 m square, −0.0800%
      </text>
      <text x={X(157) - 12} y={Y(0) - 12} textAnchor="end">
        Nugu Reservoir, −0.0190%
      </text>
      <path className="lead" d={`M${X(157) - 10} ${Y(0) - 14}L${X(157) - 3} ${Y(-0.019) - 8}`} />
    </svg>
  );
}

const Marks = ({ id }) => (
  <defs>
    <pattern id={`${id}h`} width="8" height="8" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
      <path d="M0 0V8" stroke="#ff9176" strokeWidth="4" />
    </pattern>
    <pattern id={`${id}c`} width="10" height="10" patternUnits="userSpaceOnUse">
      <path d="M0 5H10M5 0V10" stroke="#5fe3a4" strokeWidth="1.6" />
    </pattern>
    <pattern id={`${id}d`} width="11" height="11" patternUnits="userSpaceOnUse">
      <circle cx="5.5" cy="5.5" r="1.7" fill="#7fd8b6" />
    </pattern>
  </defs>
);
const Size = ({ x, y, width, children }) => (
  <>
    <path className="size" d={`M${x} ${y}h${width}M${x} ${y - 5}v10M${x + width} ${y - 5}v10`} />
    <text x={x + width / 2} y={y + 20} textAnchor="middle" className="quiet">
      {children}
    </text>
  </>
);

/** The check files, drawn to one scale. Their correct answers follow from the drawn sizes. */
const CHECKS = {
  square: () => (
    <svg className="drawing" viewBox="0 0 260 190" aria-hidden="true">
      <path className="plain" d="M65 14h130v130H65z" />
      <text x="130" y="84" textAnchor="middle">
        10,000 m²
      </text>
      <Size x={65} y={158} width={130}>
        100 m
      </Size>
    </svg>
  ),
  quality: () => (
    <svg className="drawing" viewBox="0 0 260 190" aria-hidden="true">
      <path className="plain" d="M24 34h60v60H24z" />
      <circle className="point" cx="130" cy="64" r="7" />
      <g transform="translate(192 50)">
        <Sign kind="ERROR" size={28} />
      </g>
      <text x="54" y="124" textAnchor="middle">
        Measured
      </text>
      <text x="130" y="124" textAnchor="middle">
        A point
      </text>
      <text x="206" y="124" textAnchor="middle">
        Failed
      </text>
      <text x="130" y="178" textAnchor="middle" className="quiet">
        Three records, three outcomes
      </text>
    </svg>
  ),
  compare: function Compare() {
    const id = useId();
    return (
      <svg className="drawing" viewBox="0 0 260 190" aria-hidden="true">
        <Marks id={id} />
        <path fill={`url(#${id}h)`} stroke="#ff9176" d="M32 14h65v130H32z" />
        <path fill="#86b4f8" fillOpacity=".34" stroke="#86b4f8" d="M97 14h65v130H97z" />
        <path fill={`url(#${id}c)`} stroke="#5fe3a4" d="M162 14h65v130h-65z" />
        {[
          [64.5, 48, 'Removed'],
          [129.5, 83, 'Unchanged'],
          [194.5, 118, 'Added'],
        ].map(([x, y, name]) => (
          <text key={name} x={x} y={y} textAnchor="middle" className="over-mark">
            {name}
          </text>
        ))}
        {[32, 97, 162].map(x => (
          <Size key={x} x={x} y={158} width={65}>
            50 m
          </Size>
        ))}
      </svg>
    );
  },
  topology: () => (
    <svg className="drawing" viewBox="0 0 260 190" aria-hidden="true">
      <path fill="#f0d28a" fillOpacity=".16" stroke="#f0d28a" d="M32 14h130v130H32z" />
      <path fill="#7cc4f5" fillOpacity=".16" stroke="#7cc4f5" d="M97 14h130v130H97z" />
      <path fill="#ff8a66" fillOpacity=".75" stroke="#ff8a66" d="M97 14h65v130H97z" />
      <text x="64.5" y="83" textAnchor="middle">
        A
      </text>
      <text x="129.5" y="83" textAnchor="middle" className="over-mark">
        Overlap
      </text>
      <text x="194.5" y="83" textAnchor="middle">
        B
      </text>
      <Size x={97} y={158} width={65}>
        50 m
      </Size>
    </svg>
  ),
  routes: function Routes() {
    const id = useId();
    return (
      <svg className="drawing" viewBox="0 0 260 190" aria-hidden="true">
        <Marks id={id} />
        <path fill={`url(#${id}d)`} stroke="#7fd8b6" d="M104 14h52v130h-52z" />
        <path stroke="#f3ecd2" strokeWidth="4" d="M39 79h65M156 79h65" />
        <path stroke="#ff8f73" strokeWidth="9" d="M104 79h52" />
        <text x="130" y="42" textAnchor="middle" className="over-mark">
          Zone
        </text>
        <Size x={39} y={158} width={65}>
          50 m
        </Size>
        <Size x={104} y={158} width={52}>
          40 m
        </Size>
        <Size x={156} y={158} width={65}>
          50 m
        </Size>
      </svg>
    );
  },
};

export function CheckFigure({ kind }) {
  const Drawing = CHECKS[kind];
  return <Drawing />;
}
