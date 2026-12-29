import { SIGNS } from '../lib/marks';

/** The sign of a finding, the same drawing as on the map. */
export function Sign({ kind, size = 16 }) {
  const { colour, shape, cut } = SIGNS[kind];
  return (
    <svg className="sign" viewBox="0 0 16 16" width={size} height={size} aria-hidden="true">
      <path d={shape} fill={colour} />
      {cut && <path d={cut} fill="#121512" />}
    </svg>
  );
}
