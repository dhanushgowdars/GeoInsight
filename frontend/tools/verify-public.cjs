/* global document, localStorage, innerWidth */
// Checks the public arrangement in a real browser: pages on one address, API on another that sleeps and forgets.
// usage: VITE_API_BASE_URL=http://127.0.0.1:18330 npx vite build --outDir /tmp/public
//        node tools/verify-public.cjs /tmp/public PYTHON          PYTHON has the API's packages. SHOTS=folder keeps pictures.
// It serves the pages by the rules of vercel.json and starts and stops the API itself.
const playwright = require('playwright');
const process = require('node:process');
const fs = require('node:fs');
const http = require('node:http');
const os = require('node:os');
const path = require('node:path');
const { spawn, execFileSync } = require('node:child_process');
const [, , dist, python] = process.argv;
const PAGES = 18331,
  API = 18330,
  SITE = `http://127.0.0.1:${PAGES}`,
  ROOT = path.resolve(__dirname, '../..'),
  SAMPLES = path.resolve(__dirname, '../public/samples'),
  folder = fs.mkdtempSync(path.join(os.tmpdir(), 'geoinsight-public-')),
  database = path.join(folder, 'results.db');
let failures = 0,
  total = 0;
const check = (name, value, note = '') => {
  total += 1;
  if (!value) failures += 1;
  console.log(`${value ? 'ok  ' : 'FAIL'} ${name}${value ? '' : `  ${JSON.stringify(note)}`}`);
};

// The pages, by the rules of vercel.json.
const rules = JSON.parse(fs.readFileSync(path.resolve(__dirname, '../vercel.json'), 'utf8'));
const pattern = source => new RegExp(`^${source.replace(/:\w+\(/, '(')}$`);
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.webp': 'image/webp', '.png': 'image/png', '.svg': 'image/svg+xml', '.woff2': 'font/woff2' };
const pages = http.createServer((request, response) => {
  const { pathname } = new URL(request.url, SITE),
    redirect = rules.redirects.find(rule => pattern(rule.source).test(pathname));
  if (redirect) return response.writeHead(redirect.permanent ? 308 : 307, { Location: redirect.destination }).end();
  for (const rule of rules.headers) if (pattern(rule.source).test(pathname)) rule.headers.forEach(({ key, value }) => response.setHeader(key, value));
  const own = path.join(dist, pathname),
    rewrite = rules.rewrites.find(rule => pattern(rule.source).test(pathname)),
    file = own.startsWith(path.resolve(dist)) && fs.existsSync(own) && fs.statSync(own).isFile() ? own : rewrite && path.join(dist, rewrite.destination);
  if (!file) return response.writeHead(404).end('Not found');
  response.writeHead(200, { 'Content-Type': TYPES[path.extname(file)] || 'application/octet-stream' });
  return fs.createReadStream(file).pipe(response);
});

let api = null;
const wakeServer = async () => {
  api = spawn(python, ['-m', 'uvicorn', 'aereo.api:app', '--port', String(API), '--no-access-log'], {
    cwd: ROOT,
    stdio: 'ignore',
    env: {
      ...process.env,
      AEREO_DATABASE_URL: `sqlite:///${database}`,
      AEREO_ALLOWED_ORIGINS: SITE,
      AEREO_MAX_CONCURRENT_UPLOADS: '1',
      AEREO_MAX_CONCURRENT_ANALYSES: '1',
      AEREO_UPLOAD_LIMIT_SHARED: '1',
      AEREO_UPLOAD_REQUESTS_PER_WINDOW: '300',
      AEREO_RESULT_MAX_COUNT: '40',
    },
  });
  for (let i = 0; i < 100; i += 1) {
    if (await fetch(`http://127.0.0.1:${API}/health`).then(answer => answer.ok, () => false)) return;
    await new Promise(done => setTimeout(done, 100));
  }
  throw new Error('The API did not start');
};
const sleepServer = async () => {
  if (!api) return;
  const ended = new Promise(done => api.once('exit', done));
  api.kill();
  await ended;
  api = null;
};
const forget = () => execFileSync(python, ['-c', 'import sqlite3,sys\nd=sqlite3.connect(sys.argv[1]);d.execute("DELETE FROM aereo_geospatial_files");d.commit()', database]);

const text = locator => locator.innerText().then(value => value.replace(/\s+/g, ' ').trim());
const picture = async (page, name) => process.env.SHOTS && page.screenshot({ path: path.join(process.env.SHOTS, `${name}.png`) });
const HEADING = 'div:has(> .example-note) h1, .side .verdict h1';
const TOOLS = {
  quality: { heading: HEADING, saves: ['Features', 'Map features', 'Quality report'] },
  compare: { heading: HEADING, saves: ['Decision brief', 'Comparison report', 'Change map'] },
  topology: { heading: HEADING, saves: ['Topology report', 'Findings map'] },
  routes: { heading: HEADING, saves: ['Route report', 'Parts inside zones'] },
};
const at = (page, tool = '') => page.goto(`${SITE}/geospatial${tool && `/${tool}`}?graphics=none`);
const openExample = async (page, tool) => {
  await at(page, tool);
  if (tool) await page.getByRole('button', { name: 'Open the example' }).click();
  else await page.getByRole('button', { name: /Nugu command area/ }).click();
  await page.locator('.saved-note').waitFor();
};
const download = async (page, name) => {
  await page.getByRole('button', { name: 'Export' }).click();
  const [file] = await Promise.all([page.waitForEvent('download', { timeout: 20_000 }), page.locator('.export').filter({ hasText: name }).first().click()]);
  return fs.readFileSync(await file.path());
};

(async () => {
  await new Promise(done => pages.listen(PAGES, '127.0.0.1', done));
  const browser = await playwright.chromium.launch();
  const context = await browser.newContext({ viewport: { width: 1440, height: 900 }, acceptDownloads: true });
  context.setDefaultTimeout(8000);
  const page = await context.newPage(),
    errors = [],
    asked = [];
  page.on('pageerror', error => errors.push(error.message));
  page.on('request', request => request.url().startsWith(`http://127.0.0.1:${API}`) && asked.push(`${request.method()} ${new URL(request.url()).pathname}`));

  // 1. The server sleeps.
  for (const tool of ['', 'intelligence', 'quality', 'compare', 'topology', 'routes', 'guide']) {
    const answer = await at(page, tool);
    await page.locator('h1').first().waitFor();
    check(`/geospatial/${tool} opens while the server sleeps`, answer.status() === 200);
  }
  check('looking at pages does not wake the server', asked.length === 0, asked);
  check('an unknown address is still 404', (await page.request.get(`${SITE}/geospatial/other`)).status() === 404);
  check('the first address leads to Measure', (await page.request.get(SITE, { maxRedirects: 0 })).headers().location === '/geospatial');
  await at(page);
  check('the public note is on the start page', /deleted within 6 hours/.test(await text(page.locator('.public-note'))));
  await picture(page, 'start');
  const saved = {};
  for (const tool of Object.keys(TOOLS)) {
    const began = Date.now();
    await openExample(page, tool);
    saved[tool] = await text(page.locator(TOOLS[tool].heading));
    check(`${tool}: the example opens at once, marked as saved`, /Saved result, calculated earlier with GeoInsight 4/.test(await text(page.locator('.saved-note'))) && (await page.locator('.saved-tag').isVisible()), Date.now() - began);
    check(`${tool}: a saved result does not claim a check by the server`, !(await page.locator('.sample-check').count()));
    await picture(page, `saved-${tool}`);
  }
  await openExample(page, '');
  const caption = await text(page.locator('.caption p').first());
  check('measure: the example opens, marked as saved', /56 features measured/.test(caption) && (await page.locator('.saved-tag').isVisible()), caption);
  await picture(page, 'saved-measure');
  const posts = asked.filter(entry => entry.startsWith('POST')).length;
  check('measure: the table of measurements is saved without the server', (await download(page, 'Measurements')).toString().split('\n').length === 57 && posts === 0);

  // 2. A visitor's own file, with the server still asleep.
  await at(page);
  await page.locator('input[type=file]').setInputFiles(path.join(SAMPLES, 'plot-utm43n.zip'));
  await page.getByText('The free server is starting').waitFor({ timeout: 5000 });
  check('a chosen file waits for the server and says so', true);
  await picture(page, 'starting');
  await page.getByRole('button', { name: 'Cancel' }).click();
  check('waiting can be cancelled', await page.getByRole('button', { name: 'Choose a file' }).isVisible());
  await page.locator('input[type=file]').setInputFiles(path.join(SAMPLES, 'plot-utm43n.zip'));
  await page.waitForTimeout(1500);
  await wakeServer();
  await page.locator('.caption').filter({ hasText: '1 feature measured' }).waitFor({ timeout: 20_000 });
  check('the file is measured as soon as the server is awake', /10,000 m²|1 ha/.test(await text(page.locator('.caption'))), await text(page.locator('.caption')));
  check('an own file carries no saved mark', !(await page.locator('.saved-tag, .saved-note').count()));

  // 3. Live calculations and exports.
  for (const [tool, { heading, saves }] of Object.entries(TOOLS)) {
    await openExample(page, tool);
    await page.getByRole('button', { name: 'Calculate live' }).click();
    await page.getByText('Calculated live on the server.').waitFor({ timeout: 20_000 });
    check(`${tool}: the live result says the same`, (await text(page.locator(heading))) === saved[tool] && !(await page.locator('.saved-tag').count()), saved[tool]);
    await openExample(page, tool);
    for (const name of saves) {
      const body = (await download(page, name)).toString(),
        fine = name === 'Features' ? body.includes('MEASURED') : Boolean(JSON.parse(body));
      check(`${tool}: ${name} is saved`, fine);
      await page.locator('.toast').waitFor({ state: 'detached', timeout: 10_000 });
    }
    check(`${tool}: exporting a saved example calculated it live`, /Calculated live/.test(await text(page.locator('.saved-note'))));
    await at(page, tool);
    await page.getByRole('button', { name: 'Check with known values' }).click();
    await page.locator('.sample-check').waitFor({ timeout: 20_000 });
    check(`${tool}: the known values match`, /all \d+ known values match/.test(await text(page.locator('.sample-check'))));
  }
  await openExample(page, '');
  check('measure: the survey report is a PDF', (await download(page, 'Survey report')).subarray(0, 5).toString() === '%PDF-');
  check('measure: its example became live', /Calculated live/.test(await text(page.locator('.saved-note'))));
  check('measure: the verification record matches', JSON.parse(await download(page, 'Verification record')).report_type === 'geoinsight_measurement_verification');

  // 4. The server forgets.
  forget();
  check('an export after deletion sends the example again', (await download(page, 'Map features')).toString().includes('FeatureCollection'));
  await at(page);
  await page.locator('input[type=file]').setInputFiles(path.join(SAMPLES, 'plot-utm43n.zip'));
  await page.locator('.caption').filter({ hasText: '1 feature measured' }).waitFor({ timeout: 20_000 });
  forget();
  check('an export after deletion sends the own file again', (await download(page, 'Survey report')).subarray(0, 5).toString() === '%PDF-');
  await at(page, 'topology');
  await page.locator('input[type=file]').setInputFiles(path.join(SAMPLES, 'examples/field-parcels.geojson'));
  await page.locator(HEADING).waitFor({ timeout: 20_000 });
  forget();
  // A second file joins one whose result is gone.
  await page.locator('.slot').nth(1).click();
  const [chooser] = await Promise.all([page.waitForEvent('filechooser'), page.getByRole('menuitem', { name: /Choose a file/ }).click()]);
  await chooser.setFiles(path.join(SAMPLES, 'examples/field-site.geojson'));
  await page.locator('.gaps').waitFor({ timeout: 20_000 });
  check('topology: a new file next to a deleted one still gives a result', !(await page.locator('.failure').count()));
  forget();
  await at(page);
  const listed = await page.evaluate(() => JSON.parse(localStorage.getItem('aereo:geospatial:recent:v1')).length);
  await page.getByRole('button', { name: 'Recent files' }).click();
  await page.locator('.files .line').first().click();
  await page.locator('.toast.bad').waitFor();
  check('a deleted recent file says what to do', /no longer on the server. Open the file again/.test(await text(page.locator('.toast.bad'))));
  check('and leaves the list', (await page.evaluate(() => JSON.parse(localStorage.getItem('aereo:geospatial:recent:v1')).length)) === listed - 1);

  // 5. Two visitors at once on a server that measures one file at a time.
  const second = await (await browser.newContext()).newPage();
  await at(second);
  await at(page);
  const survey = path.join(SAMPLES, 'examples/village-survey.geojson');
  await Promise.all([page, second].map(async one => {
    await one.locator('input[type=file]').setInputFiles(survey);
    await one.locator('.caption').filter({ hasText: 'features measured' }).waitFor({ timeout: 40_000 });
  }));
  check('two visitors at once both get their result', true);
  const seen = await second.evaluate(() => localStorage.getItem('aereo:geospatial:recent:v1'));
  check('a visitor sees no file of the other', JSON.parse(seen).length === 1);

  // 6. The server goes to sleep under an open page, and a live calculation fails.
  await openExample(page, 'compare');
  await sleepServer();
  await page.getByRole('button', { name: 'Calculate live' }).click();
  await page.getByText('The free server is starting').waitFor({ timeout: 10_000 });
  check('the saved result stays while the server starts', (await text(page.locator(HEADING))) === saved.compare);
  await picture(page, 'starting-live');
  await page.locator('.working').getByRole('button', { name: 'Cancel' }).click();
  check('and after cancelling', (await text(page.locator(HEADING))) === saved.compare && (await page.locator('.saved-tag').isVisible()));

  // 7. A phone.
  const phone = await (await browser.newContext({ ...playwright.devices['iPhone 13'] })).newPage();
  for (const tool of ['', ...Object.keys(TOOLS)]) {
    await openExample(phone, tool);
    check(`phone: ${tool || 'measure'} fits, with its saved mark`, (await phone.evaluate(() => document.documentElement.scrollWidth <= innerWidth)) && (await phone.locator('.saved-tag').isVisible()));
    await picture(phone, `phone-${tool || 'measure'}`);
  }
  check('no script errors', errors.length === 0, errors);
  await browser.close();
})()
  .catch(error => {
    failures += 1;
    console.log(`FAIL stopped: ${error.message}`);
  })
  .finally(async () => {
    await sleepServer();
    pages.close();
    fs.rmSync(folder, { recursive: true, force: true });
    console.log(`${total - failures} of ${total} passed`);
    process.exit(failures ? 1 : 0);
  });
