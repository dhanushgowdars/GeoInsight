// Quote one CSV cell. Uploaded files control IDs and error text, so strings that
// a spreadsheet would treat as a formula are prefixed, as in the server export.
export function csvCell(value) {
  let text = String(value ?? '');
  if (typeof value === 'string' && /^\s*[=+\-@]/.test(value)) text = `'${text}`;
  return `"${text.replaceAll('"', '""')}"`;
}
