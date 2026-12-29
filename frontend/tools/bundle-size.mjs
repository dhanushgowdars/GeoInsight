// Lists the built JavaScript and CSS, and fails when a chunk grows past its limit. usage: npm run build && npm run size
import { readdirSync, readFileSync } from 'node:fs';
import { gzipSync } from 'node:zlib';
import process from 'node:process';

const folder = new URL('../dist/assets/', import.meta.url),
  kB = bytes => Math.round(bytes / 1000);
// The map library and its worker each come as one file that cannot be divided. They load only when a map is drawn.
const LIMITS = [
  [/^maplibre-gl-worker-/, 550],
  [/^maplibre-.*\.js$/, 1050],
  [/./, 500],
];
const first = readFileSync(new URL('../dist/index.html', import.meta.url), 'utf8');
let failed = false;
const files = readdirSync(folder)
  .filter(name => /\.(js|css)$/.test(name))
  .map(name => {
    const body = readFileSync(new URL(name, folder)),
      limit = LIMITS.find(([test]) => test.test(name))[1];
    return { name, size: kB(body.length), gzip: kB(gzipSync(body).length), limit, first: first.includes(name) };
  })
  .sort((a, b) => b.size - a.size);
for (const { name, size, gzip, limit, first } of files) {
  const over = size > limit;
  failed ||= over;
  console.log(`${String(size).padStart(5)} kB ${String(gzip).padStart(5)} kB gzip  ${name}${first ? '  (every page)' : ''}${over ? `  OVER ${limit} kB` : ''}`);
}
if (first.includes('maplibre')) {
  failed = true;
  console.log('The map library is loaded by every page. It should load only with a map.');
}
process.exitCode = failed ? 1 : 0;
