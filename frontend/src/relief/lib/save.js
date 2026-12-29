/** Saves a file from the browser. */
export function save(blob, name) {
  const link = document.createElement('a');
  link.href = URL.createObjectURL(blob);
  link.download = name;
  document.body.append(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(link.href), 4000);
}
export const saveJson = (data, name) => save(new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' }), name);
