/** A globe cut by the straight line of a flat map. */
export function Mark({ size = 28 }) {
  return (
    <svg className="mark" width={size} height={size} viewBox="0 0 32 32" aria-hidden="true">
      <g transform="rotate(-24 16 16)">
        <path d="M3.3 13A13 13 0 0 1 28.7 13Z" />
        <path d="M3.1 16.6H28.9A13 13 0 0 1 3.1 16.6Z" className="mark-low" />
      </g>
    </svg>
  );
}
