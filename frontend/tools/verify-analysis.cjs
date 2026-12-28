/* global document, performance, innerWidth, innerHeight, localStorage */
// Checks the analysis pages (Survey quality, Compare, Topology, Routes and zones) in a real browser, against the real API.
// usage: node tools/verify-analysis.cjs BASE_URL [group,group]     BASE_URL serves both the pages and /api.
// Every file made here is test data. Set BROWSER=firefox or webkit for another engine, SHOTS for a folder to keep pictures of failures.
// Start the API with AEREO_UPLOAD_REQUESTS_PER_WINDOW=5000 to run several groups at once.
const playwright = require('playwright');
const process = require('node:process');
const fs = require('node:fs');
const path = require('node:path');
const [, , base, only] = process.argv;
let failures = 0,
  total = 0;
const check = (name, value, note = '') => {
  total += 1;
  if (!value) failures += 1;
  console.log(`${value ? 'ok  ' : 'FAIL'} ${name}${value ? '' : `  ${JSON.stringify(note)}`}`);
};
const SAMPLES = path.resolve(__dirname, '../public/samples'),
  sample = name => path.join(SAMPLES, name);
const go = async (page, tool, query = '?graphics=none') => {
  await page.goto(`${base}/geospatial/${tool}${query}`);
  await page.locator('.start h1').waitFor();
};
/** Waits until a locator matches this many elements. */
const reach = async (locator, count) => {
  for (let i = 0; i < 60 && (await locator.count()) !== count; i += 1) await locator.page().waitForTimeout(100);
  return (await locator.count()) === count;
};
const text = locator => locator.innerText().then(value => value.replace(/\s+/g, ' '));
const collection = (name, features) => ({
  name,
  mimeType: 'application/geo+json',
  buffer: Buffer.from(typeof features === 'string' ? features : JSON.stringify({ type: 'FeatureCollection', features })),
});
const area = (x, y, w, h, properties = {}, id) => ({
  type: 'Feature',
  ...(id == null ? {} : { id }),
  properties,
  geometry: {
    type: 'Polygon',
    coordinates: [
      [
        [x, y],
        [x + w, y],
        [x + w, y + h],
        [x, y + h],
        [x, y],
      ],
    ],
  },
});
const crossed = (x, y, r, properties = {}) => ({
  type: 'Feature',
  properties,
  geometry: {
    type: 'Polygon',
    coordinates: [
      [
        [x, y],
        [x + r, y + r],
        [x + r, y],
        [x, y + r],
        [x, y],
      ],
    ],
  },
});
/** Uploads a file through the slot with this name. */
const put = async (page, slot, file) => {
  const chooser = page.waitForEvent('filechooser');
  const button = page.locator('.slot', { hasText: slot }).first();
  await button.click();
  await Promise.race([chooser, page.getByRole('menuitem', { name: /^Choose (a|another) file$/ }).click()]);
  await (await chooser).setFiles(file);
};
const saved = async (page, label) => {
  const [download] = await Promise.all([page.waitForEvent('download'), page.getByRole('menuitem', { name: label }).click()]);
  return { name: download.suggestedFilename(), body: fs.readFileSync(await download.path(), 'utf8') };
};
const save = async (page, label) => {
  await page.getByRole('button', { name: 'Export' }).click();
  return saved(page, label);
};
/** The IDs of the files this page asked about, newest last. */
const ids = page =>
  page.evaluate(() => [
    ...new Set(
      performance
        .getEntriesByType('resource')
        .map(entry => /api\/files\/(\w{32})\/measurements/.exec(entry.name)?.[1])
        .filter(Boolean),
    ),
  ]);
const json = async (page, url, data) => (await (data ? page.request.post(base + url, { data }) : page.request.get(base + url))).json();
/** Nothing may be cut off at the side, smaller than 12px, or a touch target under 40px on a phone. */
const layout = async (page, name) => {
  const found = await page.evaluate(() => {
    const seen = element => {
      const box = element.getBoundingClientRect();
      return box.width > 1 && box.height > 1 && box.bottom > 0 && box.top < innerHeight && element.checkVisibility();
    };
    const all = [...document.querySelectorAll('.app *')].filter(seen);
    return {
      wide: document.documentElement.scrollWidth > innerWidth,
      small: [
        ...new Set(
          all
            .filter(
              e =>
                [...e.childNodes].some(n => n.nodeType === 3 && n.data.trim()) && parseFloat(getComputedStyle(e).fontSize) < 12 && !e.closest('.credit, .map'),
            )
            .map(e => e.innerText),
        ),
      ].slice(0, 5),
      targets:
        innerWidth > 760
          ? []
          : all
              .filter(e => e.matches('button, a, input') && !e.closest('p, .credit') && !e.matches('.text'))
              .filter(e => e.getBoundingClientRect().height < 40)
              .map(e => e.innerText || e.ariaLabel)
              .slice(0, 5),
      outside: all
        .filter(
          e =>
            e.matches('button, h1, h2') &&
            (e.getBoundingClientRect().right > innerWidth + 1 || e.getBoundingClientRect().left < -1) &&
            !e.closest('[data-scroll-x]'),
        )
        .map(e => e.innerText)
        .slice(0, 5),
    };
  });
  check(
    `${name}: nothing is cut off, text is readable, targets are large enough`,
    !found.wide && !found.small.length && !found.targets.length && !found.outside.length,
    found,
  );
};

const groups = {
  async quality(page) {
    await go(page, 'quality');
    check(
      'quality starts with one clear input',
      (await page.locator('.start .slot').count()) === 1 && /Find what is wrong/.test(await text(page.locator('h1'))),
    );
    await page.getByRole('button', { name: 'Try the sample' }).click();
    await page.locator('.verdict').waitFor();
    check(
      'the sample opens with the verdict',
      /1 of 3 features cannot be used/.test(await text(page.locator('.verdict'))),
      await text(page.locator('.verdict')),
    );
    check('the sample matches its known values', /all 5 known values match/.test(await text(page.locator('.sample-check'))));
    await page.locator('.sample-check').click();
    check(
      'the known and returned values can be read',
      /TRANSFORM_FAILED/.test(await text(page.locator('.checks'))) && (await page.locator('.checks tbody tr').count()) === 5,
    );
    await page.keyboard.press('Escape');
    // A real survey, compared with the server's own report.
    await put(page, 'Survey file', sample('nugu-command-area.geojson'));
    await page.locator('.verdict', { hasText: '1 of 56' }).waitFor();
    const id = (await ids(page)).at(-1),
      report = await json(page, `/api/files/${id}/quality/`),
      { measurements } = await json(page, `/api/files/${id}/measurements/`);
    const { summary } = report,
      facts = await text(page.locator('.verdict'));
    check(
      'counts are the server’s',
      facts.includes(`${summary.measured} measured`) && facts.includes(`${summary.not_applicable} points`) && facts.includes(`${summary.failed} not measured`),
      facts,
    );
    check('a new file no longer claims to be the sample', !(await page.locator('.sample-check').count()));
    check('findings are grouped by cause', (await page.locator('.cause').count()) === new Set(report.issues.map(issue => issue.code)).size);
    await page.locator('.result').first().click();
    const finding = await text(page.locator('.side'));
    check(
      'a finding shows the cause, the fix and the server’s message',
      /crosses itself/.test(finding) && /Fix the crossing/.test(finding) && finding.includes(report.issues[0].message),
      finding,
    );
    check('it says what the sign on the map is', /position named in the server’s message/.test(finding));
    check('the feature is marked on the map', (await page.locator('.sketch [data-on] .fault-mark').count()) === 1);
    await page.getByRole('button', { name: 'All findings' }).click();
    await page.getByRole('button', { name: /^Show the 55 features/ }).click();
    check(
      'features without findings can be listed',
      (await page.locator('.result').count()) === 40 && (await page.getByRole('button', { name: /Show 15 more of 55/ }).count()) === 1,
    );
    await page.locator('.result', { hasText: 'Nugu Reservoir' }).click();
    const first = measurements.find(item => item.properties.name === 'Nugu Reservoir'),
      record = await text(page.locator('.side'));
    check('the measured value is exact', record.replace(/,/g, '').includes(String(first.measurement.value)), record);
    check(
      'attributes, evidence and coordinate systems are kept',
      ['Attributes from the file', 'Measurement evidence', 'Coordinate systems', 'Position', 'Source record'].every(name => record.includes(name)),
    );
    await page.keyboard.press('ArrowRight');
    check('arrow keys step through the list', !/Nugu Reservoir/.test(await text(page.locator('.side h2'))));
    await page.keyboard.press('Escape');
    check('Escape goes back to the list', (await page.locator('.verdict').count()) === 1);
    await page.getByRole('button', { name: /^No findings/ }).click();
    const search = page.getByLabel('Search the features');
    await search.fill('self-intersection');
    await page.waitForFunction(() => document.querySelectorAll('.result').length === 1);
    check('search finds a feature by the server’s message', /Self-crossing/.test(await text(page.locator('.result'))));
    await search.fill('nothing like this');
    await page.locator('.none').waitFor();
    await page.locator('.none .text').click();
    check('an empty search offers the way back', (await page.locator('.verdict').count()) === 1 && (await search.inputValue()) === '');
    // The strip and the table show the same features.
    const strip = page.locator('.survey-strip [role=slider]');
    check('the strip has a mark for every feature', (await strip.locator('rect').count()) === 56);
    const heights = await strip.locator('rect').evaluateAll(list => [...new Set(list.map(rect => Number(rect.getAttribute('height'))))]);
    check('height as well as colour tells marks apart', heights.length === 2, heights);
    await strip.focus();
    await page.keyboard.press('End');
    check('the strip works with the keyboard', /Self-crossing/.test(await text(page.locator('.side h2'))));
    await page.keyboard.press('Escape');
    await page.keyboard.press('t');
    await page.locator('.data-table').waitFor();
    check('the data table has every feature', (await page.locator('.table').getAttribute('aria-rowcount')) === '57');
    await page.getByRole('columnheader', { name: 'Area' }).getByRole('button').click();
    check(
      'the table sorts by size',
      /Nugu Reservoir/.test(await text(page.locator('.table-row').first())) &&
        (await page.getByRole('columnheader', { name: 'Area' }).getAttribute('aria-sort')) === 'descending',
    );
    await layout(page, 'quality table');
    await page.keyboard.press('t');
    // Downloads.
    const csv = await save(page, /^Features/);
    check(
      'CSV is the server’s file',
      csv.name === 'geoinsight-measurements.csv' && csv.body === (await (await page.request.get(`${base}/api/files/${id}/export/?format=csv`)).text()),
    );
    const geo = await save(page, /^Map features/);
    check(
      'GeoJSON is the server’s file',
      geo.name === 'geoinsight-features.geojson' && geo.body === (await (await page.request.get(`${base}/api/files/${id}/export/?format=geojson`)).text()),
    );
    const out = await save(page, /^Quality report/),
      want = {
        info: await json(page, `/api/files/${id}/`),
        quality: report,
        summary: await json(page, `/api/files/${id}/summary/`),
        measurements: await json(page, `/api/files/${id}/measurements/`),
        geojson: await json(page, `/api/files/${id}/geojson/`),
      };
    check('the JSON report has the V3 name and content', out.name === 'geoinsight-quality-result.json' && out.body === JSON.stringify(want, null, 2), out.name);
    await layout(page, 'quality');
  },
  async 'quality-files'(page) {
    await go(page, 'quality');
    await put(page, 'Survey file', sample('plot-utm43n.zip'));
    await page.locator('.verdict').waitFor();
    check(
      'a clean Shapefile passes',
      /The only feature passed every check/.test(await text(page.locator('.verdict'))) &&
        /not whether the survey is right on the ground/.test(await text(page.locator('.side'))),
    );
    await put(page, 'Survey file', sample('mixed.kml'));
    await page.locator('.verdict', { hasText: '3 features' }).waitFor();
    check('KML works', /All 3 features passed/.test(await text(page.locator('.verdict'))));
    const long = 'ನುಗು ಜಲಾಶಯದ ಎಡದಂಡೆ ಕಾಲುವೆಯ ಅತಿ ಉದ್ದವಾದ ಹೆಸರು '.repeat(4);
    await put(
      page,
      'Survey file',
      collection('test-hard.geojson', [
        crossed(8, 46.5, 0.01, { name: long }),
        area(8.02, 46.5, 0.01, 0.01, { name: 'Fine' }),
        { type: 'Feature', properties: { name: 'Mixed' }, geometry: { type: 'GeometryCollection', geometries: [{ type: 'Point', coordinates: [8, 46.5] }] } },
        { type: 'Feature', properties: { name: 'Empty' }, geometry: { type: 'Polygon', coordinates: [] } },
        { type: 'Feature', properties: { name: 'No shape' }, geometry: null },
        { type: 'Feature', properties: { name: 'Swapped' }, geometry: { type: 'Point', coordinates: [12, 176] } },
        area(8.05, 46.5, 0.01, 0.01, { name: '=1+1' }, 'same-id'),
        area(8.07, 46.5, 0.01, 0.01, { name: 'Repeated ID' }, 'same-id'),
      ]),
    );
    await page.locator('.verdict', { hasText: 'of 8' }).waitFor();
    const report = await json(page, `/api/files/${(await ids(page)).at(-1)}/quality/`),
      side = await text(page.locator('.side'));
    check(
      'every code the server returns has its own group',
      (await page.locator('.cause header').count()) === new Set(report.issues.map(issue => issue.code)).size,
      report.issues.map(issue => issue.code),
    );
    check('no code is shown raw', !/[A-Z]+_[A-Z]+/.test(side), side);
    await page.locator('.result', { hasText: 'No shape' }).click();
    check('a feature without a place says so', /not on the map/.test(await text(page.locator('.side'))));
    await page.getByRole('button', { name: 'All findings' }).click();
    await layout(page, 'long names');
    // Two features with one ID stay two features.
    await page.getByLabel('Search the features').fill('same-id');
    await page.waitForFunction(() => document.querySelectorAll('.result').length === 2);
    await page.locator('.result', { hasText: 'Repeated ID' }).click();
    check('repeated IDs are kept apart', /record 8 of 8/.test(await text(page.locator('.side-title'))));
    // A large file.
    const many = [];
    for (let i = 0; i < 3000; i += 1)
      many.push(
        i % 50 === 7
          ? crossed(8 + (i % 60) * 0.004, 46.5 + Math.floor(i / 60) * 0.004, 0.003, { name: `Plot ${i + 1}` })
          : area(8 + (i % 60) * 0.004, 46.5 + Math.floor(i / 60) * 0.004, 0.003, 0.003, { name: `Plot ${i + 1}` }),
      );
    await put(page, 'Survey file', collection('test-large.geojson', many));
    await page.locator('.verdict', { hasText: '60 of 3,000' }).waitFor({ timeout: 40000 });
    check('3,000 features open', await reach(page.locator('.result'), 40));
    check('the strip says it groups features', /Each mark is about \d+ features/.test(await text(page.locator('.survey-strip'))));
    const started = Date.now();
    await page.getByLabel('Search the features').fill('plot 2008');
    await page.locator('.result', { hasText: 'Plot 2008' }).waitFor();
    check('search in 3,000 features answers quickly', Date.now() - started < 1500, Date.now() - started);
  },
  async 'quality-errors'(page) {
    await go(page, 'quality');
    await put(page, 'Survey file', { name: 'notes.txt', mimeType: 'text/plain', buffer: Buffer.from('x') });
    await page.locator('.toast.bad').waitFor();
    check('a wrong file type is explained on the start screen', /not supported/.test(await text(page.locator('.toast.bad'))));
    await page.keyboard.press('Escape');
    check('Escape closes the message', !(await page.locator('.toast.bad').count()));
    await put(page, 'Survey file', collection('broken.geojson', '{"type":'));
    await page.locator('.toast.bad').waitFor();
    check('the server’s message is shown for a damaged file', (await text(page.locator('.toast.bad'))).length > 20);
    // The report fails once, then works.
    let fail = true;
    await page.route('**/quality/', route =>
      fail ? route.fulfill({ status: 503, headers: { 'Retry-After': '2' }, json: { detail: 'Server is busy' } }) : route.continue(),
    );
    await put(page, 'Survey file', sample('mixed.kml'));
    await page.locator('.failure').waitFor();
    check(
      'a busy server is explained, with the file still open',
      /Server is busy\. Try again in 2 seconds/.test(await text(page.locator('.failure'))) && /mixed\.kml/.test(await text(page.locator('.top'))),
    );
    fail = false;
    await page.getByRole('button', { name: 'Try again' }).click();
    await page.locator('.verdict').waitFor();
    check('Try again completes it', /All 3 features/.test(await text(page.locator('.verdict'))));
    // A failed replacement keeps the open file.
    await page.route('**/api/files/', route => route.abort());
    await put(page, 'Survey file', sample('plot-utm43n.zip'));
    await page.locator('.toast.bad').waitFor();
    check(
      'a lost connection keeps the open result',
      /could not be reached/.test(await text(page.locator('.toast.bad'))) && /All 3 features/.test(await text(page.locator('.verdict'))),
    );
    await page.unroute('**/api/files/');
    await page.locator('.toast.bad').getByRole('button', { name: 'Try again' }).click();
    await page.locator('.verdict', { hasText: 'only feature' }).waitFor();
    check('Try again repeats the upload', true);
    // Recent files are shared with Measure. One of them is gone from the server.
    await page.evaluate(() => {
      const key = 'aereo:geospatial:recent:v1',
        list = JSON.parse(localStorage.getItem(key));
      localStorage.setItem(key, JSON.stringify([...list, { id: 'f'.repeat(32), filename: 'gone.kml' }]));
    });
    await go(page, 'quality');
    await page.locator('.start .slot').click();
    check('recent files are offered', await reach(page.getByRole('menuitem', { name: /mixed\.kml/ }), 1));
    await page.getByRole('menuitem', { name: /gone\.kml/ }).click();
    await page.locator('.toast.bad').waitFor();
    check('a file that is gone is explained', (await text(page.locator('.toast.bad'))).length > 10 && (await page.locator('.start').count()) === 1);
    await page.locator('.start .slot').click();
    await page.getByRole('menuitem', { name: /mixed\.kml/ }).click();
    await page.locator('.verdict').waitFor();
    check('a recent file opens', /All 3 features/.test(await text(page.locator('.verdict'))));
    await page.keyboard.press('Control+k');
    await page.locator('[cmdk-input]').fill('start again');
    await page.keyboard.press('Enter');
    await page.locator('.start').waitFor();
    check('Start again clears the page', !(await page.locator('.side').count()));
  },
  async 'quality-phone'(page) {
    await go(page, 'quality');
    await layout(page, 'quality start on a phone');
    await put(page, 'Survey file', sample('nugu-command-area.geojson'));
    await page.locator('.verdict').waitFor();
    await layout(page, 'quality on a phone');
    await page.locator('.result').first().tap();
    await page.locator('.side h2', { hasText: 'Self-crossing' }).waitFor();
    await layout(page, 'a finding on a phone');
    const [map, side] = await page.evaluate(() => [innerHeight, document.querySelector('.side').getBoundingClientRect().top]);
    check('the map keeps close to half of the phone', side > map * 0.44, [side, map]);
  },
};
(async () => {
  const browser = await playwright[process.env.BROWSER || 'chromium'].launch(
    process.env.BROWSER ? {} : { args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] },
  );
  for (const [name, run] of Object.entries(groups)) {
    if (only && !only.split(',').some(want => name === want)) continue;
    const page = await browser.newPage({
      ...(/phone/.test(name)
        ? { viewport: { width: 390, height: 844 }, ...(process.env.BROWSER === 'firefox' ? {} : { isMobile: true }), hasTouch: true }
        : { viewport: { width: 1366, height: 768 } }),
      reducedMotion: 'reduce',
    });
    page.setDefaultTimeout(12000);
    page.on('pageerror', error => check(`${name} has no script errors`, false, error.message));
    console.log(`-- ${name}`);
    try {
      await run(page);
    } catch (error) {
      check(name, false, error.message.split('\n').slice(0, 4).join(' '));
      await page.screenshot({ path: `${process.env.SHOTS || '.'}/fail-${name}.png` }).catch(() => {});
    }
    await page.close();
  }
  await browser.close();
  fs.writeSync(1, `${total} checks, ${failures} failures\n`);
  process.exit(failures ? 1 : 0);
})();
