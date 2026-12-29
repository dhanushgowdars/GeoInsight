/* Patterns for the pictures in the page. The map draws the same ones from marks.js. */
export function MarkDefs() {
  const mask = (id, size, children) => [
    <pattern key={`p-${id}`} id={`p-${id}`} width={size} height={size} patternUnits="userSpaceOnUse">
      {children}
    </pattern>,
    <mask key={`m-${id}`} id={`m-${id}`} maskUnits="userSpaceOnUse" x="-9999" y="-9999" width="29998" height="29998">
      <rect x="-9999" y="-9999" width="29998" height="29998" fill={`url(#p-${id})`} />
    </mask>,
  ];
  return (
    <svg className="visually-hidden" width="0" height="0" aria-hidden="true">
      <defs>
        {mask('hatch', 6, <path d="M-1 7L7 -1M-1 1L1 -1M5 7L7 5" stroke="#fff" strokeWidth="1.5" />)}
        {mask('dots', 6, <circle cx="3" cy="3" r="1.3" fill="#fff" />)}
        {mask('cross', 7, <path d="M3.5 0V7M0 3.5H7" stroke="#fff" strokeWidth="1.2" />)}
      </defs>
    </svg>
  );
}
