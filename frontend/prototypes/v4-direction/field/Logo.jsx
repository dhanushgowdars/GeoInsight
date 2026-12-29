/** A parcel, and the sliver of ground that a flat map leaves out. */
export function Mark({ size = 30 }) {
  return <svg className="mark" width={size} height={size} viewBox="0 0 32 32" aria-hidden="true"><path d="M3 4h17.5v24H3Z" /><path d="M23.5 4C31 10 31 22 23.5 28Z" className="mark-b" /></svg>;
}
