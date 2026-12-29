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
/** Two surveys of one place. Row A loses a plot, row B moves, and one block is new. */
const surveys = () => {
  const plots = [0, 1, 2, 3, 4, 5].map(i => [8 + (i % 3) * 0.012, 46.5 + Math.floor(i / 3) * 0.009, i]);
  return [
    collection(
      'test-2019.geojson',
      plots.map(([x, y, i]) => area(x, y, 0.01, 0.007, { name: `Plot ${i + 1}` }, `A${i + 1}`)),
    ),
    collection('test-2024.geojson', [
      ...plots.slice(2).map(([x, y, i]) => area(x, y + (i > 2 ? 0.001 : 0), 0.01, 0.007, { name: `Plot ${i + 1}` }, `B${i + 1}`)),
      area(8.04, 46.503, 0.012, 0.009, { name: 'New block', owner: 'Test owner' }, 'B7'),
    ]),
  ];
};
/** Start screens with the map loaded: the map credit stays clear of the text, and everything fits. */
async function starts(page) {
  for (const tool of ['quality', 'compare', 'topology', 'routes']) {
    await go(page, tool, '?graphics=light');
    await page.locator('.credit a').waitFor();
    const found = await page.evaluate(() => {
      const box = element => element.getBoundingClientRect(),
        credit = box(document.querySelector('.credit')),
        parts = [...document.querySelectorAll('.start h1, .start p, .start button, .start a, .top button')].filter(e => box(e).width);
      return {
        covered: parts
          .filter(e => box(e).left < credit.right && credit.left < box(e).right && box(e).top < credit.bottom && credit.top < box(e).bottom)
          .map(e => e.textContent),
        out: parts.filter(e => box(e).bottom > innerHeight || box(e).top < 0).map(e => e.textContent),
        dark: getComputedStyle(document.querySelector('.scrim')).backgroundImage !== 'none',
      };
    });
    check(
      `${tool} start: the map credit covers nothing, all text is in view and has a dark ground`,
      !found.covered.length && !found.out.length && found.dark,
      JSON.stringify(found),
    );
  }
}
/** Seven parcels: a row that is right, and three with faults. */
const parcels = () =>
  collection('test-parcels.geojson', [
    area(8, 46.5, 0.01, 0.007, { name: 'Plot 1' }, 'P1'),
    area(8.01, 46.5, 0.01, 0.007, { name: 'Plot 2' }, 'P2'),
    area(8.02, 46.5, 0.01, 0.007, { name: 'Plot 3' }, 'P3'),
    area(8, 46.507, 0.0122, 0.007, { name: 'Plot 4' }, 'P4'),
    area(8.01, 46.5065, 0.01, 0.007, { name: 'Plot 5' }, 'P5'),
    area(8.0199, 46.508, 0.01, 0.007, { name: 'Plot 6' }, 'P6'),
    area(8.029, 46.5, 0.004, 0.004, { name: 'Plot 7' }, 'P7'),
  ]);
const track = (coordinates, properties = {}, id) => ({
  type: 'Feature',
  ...(id == null ? {} : { id }),
  properties,
  geometry: { type: 'LineString', coordinates },
});
/** Main runs through three zones, of which A and B overlap. Short touches one. Away touches none. */
const paths = () =>
  collection('test-routes.geojson', [
    track(
      [
        [8, 46.5],
        [8.05, 46.5],
        [8.1, 46.5],
      ],
      { name: 'Main' },
      'R1',
    ),
    track(
      [
        [8.06, 46.505],
        [8.1, 46.505],
      ],
      { name: 'Short' },
      'R2',
    ),
    track(
      [
        [8, 46.52],
        [8.03, 46.52],
      ],
      { name: 'Away' },
      'R3',
    ),
  ]);
const plots = () =>
  collection('test-zones.geojson', [
    area(8.01, 46.49, 0.02, 0.012, { name: 'A' }, 'Z1'),
    area(8.025, 46.49, 0.015, 0.012, { name: 'B' }, 'Z2'),
    area(8.06, 46.49, 0.01, 0.02, { name: 'C' }, 'Z3'),
  ]);
/** Uploads a file through the slot with this name. */
const put = async (page, slot, file) => {
  const chooser = page.waitForEvent('filechooser');
  const button = page.locator('.slot', { hasText: slot }).first();
  await button.click();
  // The first time there is no menu. The click on its entry must not stay behind, or it would press a later menu.
  if (
    await Promise.race([
      chooser.then(() => false),
      page
        .locator('.pop')
        .waitFor()
        .then(
          () => true,
          () => false,
        ),
    ])
  )
    await page.getByRole('menuitem', { name: /^Choose (a|another) file/ }).click();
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

/** The sizes the owner named: nothing lies on top of anything else, open, folded, with a selection, or with the table. */
async function sizes(page, only) {
  const apart = (name, extra) =>
    page
      .evaluate(() => {
        const list = ['.top > *:not(.gap)', '.side', '.dock', '.dock-key', '.controls', '.credit', '.legend', '.data-table', '.pane-name'].flatMap(selector =>
          [...document.querySelectorAll(selector)].filter(e => e.checkVisibility()).map(e => [selector, e.getBoundingClientRect()]),
        );
        const bad = [];
        list.forEach(([a, p], i) =>
          list.slice(i + 1).forEach(([b, q]) => {
            const w = Math.min(p.right, q.right) - Math.max(p.left, q.left),
              h = Math.min(p.bottom, q.bottom) - Math.max(p.top, q.top);
            if (w > 2 && h > 2) bad.push(`${a} and ${b}: ${Math.round(w)} by ${Math.round(h)}`);
          }),
        );
        list.forEach(([a, p]) => (p.right > innerWidth + 1 || p.bottom > innerHeight + 1 || p.left < -1) && bad.push(`${a} leaves the window`));
        return bad;
      })
      .then(bad => check(`${name}: ${extra}, nothing overlaps`, !bad.length, bad));
  const sizes = [
    [1534, 729],
    [1366, 768],
    [1024, 700],
    [1920, 1080],
  ];
  const tools = [
    ['quality', '.side', '.cause .result'],
    ['compare', '.dock', '.bar button'],
    ['topology', '.side', '.tile-pair'],
    ['routes', '.dock', '.lane-row button'],
  ];
  for (const [tool, panel, pick] of tools.filter(([name]) => name === only)) {
    await go(page, tool, '?graphics=light');
    await page.getByRole('button', { name: 'Open the example' }).click();
    await page.locator(`${panel} h1`).waitFor();
    for (const [width, height] of sizes) {
      await page.setViewportSize({ width, height });
      await page.waitForTimeout(350);
      const at = `${tool} at ${width} by ${height}`;
      await apart(at, 'as it opens');
      await layout(page, at);
      await page.keyboard.press('p');
      await page.waitForTimeout(250);
      await apart(at, 'folded');
      await page.keyboard.press('p');
      await page.locator(pick).first().click();
      await page.waitForTimeout(250);
      await apart(at, 'with a selection');
      await page.keyboard.press('Escape');
      await page.keyboard.press('Escape');
      await page.keyboard.press('t');
      await page.waitForTimeout(150);
      await apart(at, 'with the table');
      await page.keyboard.press('t');
    }
  }
}
const groups = {
  /** The bar at the top on tablets and narrow windows: every button is whole, and none covers another. */
  async bar(page) {
    for (const tool of ['compare', 'routes', 'topology', 'quality']) {
      await go(page, tool);
      await page.getByRole('button', { name: 'Open the example' }).click();
      await page.locator('.side h1, .dock h1').first().waitFor();
      for (const width of [320, 360, 768, 820, 1024, 1100, 1280]) {
        await page.setViewportSize({ width, height: 800 });
        await page.waitForTimeout(120);
        const bad = await page.evaluate(() => {
          const parts = [...document.querySelectorAll('.top button')].filter(node => node.checkVisibility()),
            boxes = parts.map(node => node.getBoundingClientRect()),
            names = parts.map(node => node.innerText.replace(/\s+/g, ' ').trim() || node.ariaLabel);
          return names.filter(
            (_, i) =>
              parts[i].scrollWidth > parts[i].clientWidth + 1 ||
              boxes[i].right > innerWidth + 0.5 ||
              boxes.some(
                (other, j) =>
                  j > i && other.left < boxes[i].right - 0.5 && other.right > boxes[i].left + 0.5 && other.top < boxes[i].bottom && other.bottom > boxes[i].top,
              ),
          );
        });
        check(`${tool} at ${width}: the bar has room for every button`, !bad.length, bad);
      }
    }
  },
  async quality(page) {
    await go(page, 'quality');
    check(
      'quality starts with one clear input',
      (await page.locator('.start .slot').count()) === 1 && /Check every feature/.test(await text(page.locator('h1'))),
    );
    await page.getByRole('button', { name: 'Check with known values' }).click();
    await page.locator('.verdict').waitFor();
    check('the sample opens with the verdict', /1 of 3 features has findings/.test(await text(page.locator('.verdict'))), await text(page.locator('.verdict')));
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
    const { summary } = report;
    await page.getByRole('button', { name: /^What was measured/ }).click();
    await page.locator('.results', { hasText: 'Position only' }).waitFor();
    const facts = await text(page.locator('.results'));
    check(
      'counts are the server’s',
      facts.includes(`${summary.measured} Measured`) &&
        facts.includes(`${summary.not_applicable} Position only`) &&
        facts.includes(`${summary.failed} Not measured`),
      facts,
    );
    check('a new file no longer claims to be the sample', !(await page.locator('.sample-check').count()));
    check('findings are grouped by cause', (await page.locator('.cause').count()) === new Set(report.issues.map(issue => issue.code)).size);
    await page.locator('.result').first().click();
    check(
      'reason and position are set apart from the sentence',
      /Reason Self-intersection Latitude 12\.023 Longitude 76\.5335/.test(await text(page.locator('.found'))),
      await text(page.locator('.found')),
    );
    await page.getByRole('button', { name: 'Message from the server' }).click();
    await page.locator('.side', { hasText: report.issues[0].message }).waitFor();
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
      (await page.locator('.result').count()) === 40 && (await page.getByRole('button', { name: /^Show 15 more$/ }).count()) === 1,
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
    await page
      .locator('.chips')
      .getByRole('button', { name: /^No findings/ })
      .click();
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
      /No findings for the only feature/.test(await text(page.locator('.verdict'))) &&
        /not whether the survey is accurate on the ground/.test(await text(page.locator('.side'))),
    );
    await put(page, 'Survey file', sample('mixed.kml'));
    await page.locator('.verdict', { hasText: '3 features' }).waitFor();
    check('KML works', /No findings for any of the 3 features/.test(await text(page.locator('.verdict'))));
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
    const level = issue =>
      issue.code === 'INVALID_GEOMETRY'
        ? 'Invalid geometry'
        : issue.severity === 'ERROR'
          ? 'Measurement unavailable'
          : issue.code === 'UNSUPPORTED_GEOMETRY'
            ? 'Non-measurable type'
            : 'Needs review';
    const expected = {};
    report.issues.forEach(issue => {
      expected[level(issue)] = (expected[level(issue)] || 0) + 1;
    });
    expected['No findings'] = report.summary.total_features - new Set(report.issues.map(issue => issue.feature_index)).size;
    const key = Object.fromEntries(
      await page
        .locator('.chips .cat:not(:first-child)')
        .evaluateAll(all => all.map(e => [e.innerText.replace(/[\d,\s]+$/, ''), Number(e.querySelector('small').innerText)])),
    );
    check(
      'the filters count each kind of finding as the server reports it',
      JSON.stringify(Object.entries(key).sort()) === JSON.stringify(Object.entries(expected).sort()),
      [key, expected],
    );
    check('an unavailable measurement is not called an invalid shape', key['Measurement unavailable'] >= 2 && key['Invalid geometry'] === 1, key);
    check('no wording says a feature is useless', !/cannot be used|useless|trusted/i.test(side), side);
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
    // A shape that was measured, but with a warning.
    await put(page, 'Survey file', collection('test-wide.geojson', [area(0, 40, 9, 6, { name: 'Wide' }), area(1, 41, 0.01, 0.01, { name: 'Small' })]));
    await page.locator('.verdict', { hasText: '1 of 2' }).waitFor();
    await page.getByRole('button', { name: /^What was measured/ }).click();
    const wide = await json(page, `/api/files/${(await ids(page)).at(-1)}/quality/`);
    check(
      'a measured feature with a warning needs review, and is still counted as measured',
      /Needs review 1/.test(await text(page.locator('.chips'))) && wide.summary.measured === 2 && /2 Measured/.test(await text(page.locator('.results'))),
      wide.issues,
    );
    await page.locator('.result').first().click();
    check('its value is shown together with the warning', /measured with the warning above/.test(await text(page.locator('.side'))));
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
    check('the strip says it groups features', /One column is about \d+ records/.test(await text(page.locator('.survey-strip'))));
    const started = Date.now();
    await page.getByLabel('Search the features').fill('plot 2008');
    await page.locator('.result', { hasText: 'Plot 2008' }).waitFor();
    check('search in 3,000 features answers quickly', Date.now() - started < 1500, Date.now() - started);
  },
  /** Grouped signs, isolation and the key, on the example with 49 findings close together. */
  async 'quality-groups'(page) {
    await go(page, 'quality');
    await page.getByRole('button', { name: 'Open the example' }).click();
    await page.locator('.verdict').waitFor();
    const report = await json(page, `/api/files/${(await ids(page)).at(-1)}/quality/`),
      found = new Set(report.issues.map(issue => issue.feature_index)).size;
    check('the example says what is invented', /damaged on purpose/.test(await text(page.locator('.example-note'))));
    check(
      'the headline counts features with findings',
      (await text(page.locator('.verdict h1'))) === `${found} of ${report.summary.total_features} features have findings`,
    );
    const signs = () =>
      page.evaluate(() => ({
        groups: [...document.querySelectorAll('.sign-group text')].reduce((sum, e) => sum + Number(e.textContent), 0),
        many: document.querySelectorAll('.sign-group').length,
        single: document.querySelectorAll('.sign-mark').length,
      }));
    const first = await signs(),
      missing = Number(/(\d+) of them ha(?:s|ve) no position/.exec(await text(page.locator('.verdict')))?.[1] || 0);
    check('every finding is on the map, in a group, or named as having no position', first.groups + first.single + missing === found, [first, missing, found]);
    check('close findings are gathered', first.many > 0 && first.many + first.single < found / 3, first);
    check(
      'every finding is in the list',
      (await page.locator('.cause small').evaluateAll(all => all.filter(e => e.closest('header')).reduce((sum, e) => sum + Number(e.innerText), 0))) ===
        report.issues.length,
    );
    const all = await page.locator('.sketch > g').count();
    await page.getByRole('switch', { name: 'Only features with findings' }).click();
    const after = await signs();
    check(
      'the rest can be taken off the map without losing a finding',
      (await page.locator('.sketch > g').count()) < all / 5 && after.groups + after.single === first.groups + first.single,
      after,
    );
    await page.locator('.key button', { hasText: 'Invalid geometry' }).click();
    const fewer = await signs();
    check('each kind of finding has its own switch', fewer.groups + fewer.single < after.groups + after.single, fewer);
    await page.locator('.key button', { hasText: 'Invalid geometry' }).click();
    const group = page.locator('.sign-group').first(),
      size = Number(await group.locator('text').textContent());
    await group.locator('circle').click();
    await page.locator('.near').waitFor();
    check(
      'opening a group lists exactly its findings',
      (await page.locator('.cause .result').count()) === size && (await text(page.locator('.near'))).startsWith(`${size} findings`),
      size,
    );
    const open = await signs();
    check('and moves close enough to tell them apart', open.many + open.single > 3, open);
    await layout(page, 'an open group');
    await page.locator('.near').click();
    check('the whole list comes back', !(await page.locator('.near').count()));
    await page.locator('.survey-strip svg').hover({ position: { x: 5, y: 10 } });
    check(
      'the strip names the records under the pointer',
      /^Where the findings are in the file Records 1 to \d+: no findings$/.test(await text(page.locator('.survey-strip figcaption'))),
      await text(page.locator('.survey-strip figcaption')),
    );
  },
  /** The real map: from above by default, terrain on request, and a group that opens. */
  async 'quality-map'(page) {
    await go(page, 'quality', '?graphics=light');
    await page.getByRole('button', { name: 'Open the example' }).click();
    await page.locator('.verdict').waitFor();
    await page.locator('.map[aria-busy=false]').waitFor({ timeout: 30000 });
    // The scale is only shown while the map is seen straight from above.
    await page.locator('.scale-bar').waitFor();
    check('the map opens from above', (await page.getByRole('button', { name: '3D terrain' }).getAttribute('aria-pressed')) === 'false');
    await page.waitForTimeout(1500);
    const box = await page.locator('.map-canvas').boundingBox();
    let hit = false;
    for (let x = 0.36; x < 0.86 && !hit; x += 0.02)
      for (let y = 0.2; y < 0.66 && !hit; y += 0.035) {
        await page.mouse.click(box.x + box.width * x, box.y + box.height * y);
        await page.waitForTimeout(25);
        hit = (await page.locator('.near').count()) > 0;
        if (!hit && (await page.locator('.back').count())) await page.keyboard.press('Escape');
      }
    check('a group on the map opens its findings', hit && (await page.locator('.cause .result').count()) > 1);
    await page.getByRole('button', { name: '3D terrain' }).click();
    await page.locator('.scale-bar').waitFor({ state: 'detached' });
    check('terrain can still be raised', (await page.getByRole('button', { name: '3D terrain' }).getAttribute('aria-pressed')) === 'true');
    await page.getByRole('button', { name: '3D terrain' }).click();
    await page.locator('.scale-bar').waitFor();
    check('and laid flat again', true);
  },
  /** The examples: each opens through the normal upload, and says what is real and what is invented. */
  async examples(page) {
    for (const [tool, done, note] of [
      ['quality', '.verdict', /outlines damaged on purpose/],
      ['compare', '.dock', /second is invented/],
      ['topology', '.gaps', /not land records/],
      ['routes', '.dock', /buffer is invented/],
    ]) {
      await go(page, tool, '?graphics=light');
      await page.getByRole('button', { name: 'Open the example' }).click();
      await page.locator(done).waitFor();
      check(`${tool}: the example is labelled`, note.test(await text(page.locator('.example-note'))));
      await page.locator('.map[aria-busy=false]').waitFor({ timeout: 30000 });
      check(`${tool}: the map opens from above`, await reach(page.locator('.scale-bar'), 1));
      await layout(page, `${tool} example`);
    }
  },
  async 'examples-phone'(page) {
    for (const [tool, done] of [
      ['quality', '.verdict'],
      ['compare', '.dock'],
      ['topology', '.gaps'],
      ['routes', '.dock'],
    ]) {
      await go(page, tool);
      await page.getByRole('button', { name: 'Open the example' }).tap();
      await page.locator(done).waitFor();
      await layout(page, `${tool} example on a phone`);
    }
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
    check('Try again completes it', /any of the 3 features/.test(await text(page.locator('.verdict'))));
    // A failed replacement keeps the open file.
    await page.route('**/api/files/', route => route.abort());
    await put(page, 'Survey file', sample('plot-utm43n.zip'));
    await page.locator('.toast.bad').waitFor();
    check(
      'a lost connection keeps the open result',
      /could not be reached/.test(await text(page.locator('.toast.bad'))) && /any of the 3 features/.test(await text(page.locator('.verdict'))),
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
    check('a recent file opens', /any of the 3 features/.test(await text(page.locator('.verdict'))));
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
  async compare(page) {
    await go(page, 'compare');
    check(
      'compare asks for an earlier and a later survey',
      (await page.locator('.start .slot').allInnerTexts()).map(t => t.split('\n')[0]).join() === 'Earlier survey,Later survey',
    );
    await page.getByRole('button', { name: 'Check with known values' }).click();
    await page.locator('.dock').waitFor();
    check('the sample matches its known values', /all 6 known values match/.test(await text(page.locator('.sample-check'))));
    check('equal totals are not called “no change”', /Same total area, different outlines/.test(await text(page.locator('.told h1'))));
    const [first, second] = surveys();
    await put(page, 'Earlier survey', first);
    await page.locator('.top .slot', { hasText: first.name }).waitFor();
    await put(page, 'Later survey', second);
    await page.locator('.told h1', { hasText: /grew by|shrank by/ }).waitFor();
    await page.locator('.top .slot', { hasText: second.name }).waitFor();
    await page.locator('.toast.working').waitFor({ state: 'detached' });
    check('other files no longer claim to be the sample', !(await page.locator('.sample-check').count()));
    const [a, b] = (await ids(page)).slice(-2),
      result = await json(page, '/api/analysis/compare', { baseline_file_id: a, current_file_id: b }),
      { metrics } = result;
    // Exact values.
    await page.keyboard.press('e');
    const values = (await page.locator('.values dd').allInnerTexts()).map(value => Number(value.replace('−', '-').replace(/[^\d.-]/g, '')));
    check(
      'all ten values are exactly the server’s',
      values.join() ===
        [
          'baseline_area_m2',
          'current_area_m2',
          'added_area_m2',
          'removed_area_m2',
          'overlap_area_m2',
          'union_area_m2',
          'net_change_m2',
          'overlap_pct_of_baseline',
          'overlap_pct_of_current',
          'intersection_over_union_pct',
        ]
          .map(key => metrics[key])
          .join(),
      values,
    );
    check(
      'it says that parcels and imagery are not compared',
      /does not match single parcels, names or attributes, and it does not look at imagery/.test(await text(page.locator('.side'))),
    );
    await layout(page, 'compare values');
    await page.keyboard.press('Escape');
    check('Escape closes the values', !(await page.locator('.side').count()));
    // The ruler is to scale.
    const widths = await page.locator('.bar button').evaluateAll(list => list.map(e => e.getBoundingClientRect().width)),
      sum = widths.reduce((x, y) => x + y, 0),
      want = [metrics.removed_area_m2, metrics.overlap_area_m2, metrics.added_area_m2].map(value => value / metrics.union_area_m2);
    check(
      'the bar is to scale',
      widths.every((width, i) => Math.abs(width / sum - want[i]) < 0.004),
      [widths, want],
    );
    await page.locator('.bar button').last().click();
    check(
      'a part of the bar selects that ground on the map',
      /Added area: /.test(await text(page.locator('.told h1'))) && (await page.locator('.sketch g').count()) === 1 + 11,
    );
    await page.locator('.bar button').last().click();
    check('pressing it again clears the selection', (await page.locator('.sketch g').count()) === 3 + 11);
    // Views.
    check('the change view uses one map', (await page.locator('.map').count()) === 1);
    await page.keyboard.press('2');
    await page.locator('.divider').waitFor();
    const drawn = () => page.locator('.map').evaluateAll(maps => maps.map(map => map.querySelectorAll('.sketch g').length));
    check('before and after shows each survey on its own map', (await drawn()).join() === '6,5', await drawn());
    const divider = page.locator('.divider'),
      box = await divider.boundingBox();
    await page.mouse.move(box.x + 22, 300);
    await page.mouse.down();
    await page.mouse.move(box.x + 322, 300, { steps: 4 });
    await page.mouse.up();
    await page.waitForTimeout(150);
    const at = Number(await divider.getAttribute('aria-valuenow'));
    check('the divider can be dragged', at > 65 && at < 80, at);
    check(
      'the later map is cut at the divider',
      /inset\(0(px)? 0(px)? 0(px)? 7\d/.test(
        await page
          .locator('.map')
          .nth(1)
          .evaluate(e => getComputedStyle(e).clipPath),
      ),
    );
    await divider.focus();
    await page.keyboard.press('ArrowLeft');
    await page.waitForTimeout(150);
    check(
      'the divider works with the keyboard',
      Number(await divider.getAttribute('aria-valuenow')) === at - 4 || Math.abs(Number(await divider.getAttribute('aria-valuenow')) - at + 4) <= 1,
    );
    await page.keyboard.press('3');
    const halves = await page.locator('.map').evaluateAll(maps => maps.map(map => map.getBoundingClientRect().width));
    check('side by side gives each survey half of the page', halves.length === 2 && Math.abs(halves[0] - halves[1]) < 2, halves);
    await layout(page, 'side by side');
    await page.keyboard.press('1');
    check('returning to change leaves one map', (await page.locator('.map').count()) === 1);
    // Table and search.
    await page.keyboard.press('t');
    check('the table lists the changes and every parcel', (await page.locator('.table').getAttribute('aria-rowcount')) === String(1 + 3 + 6 + 5));
    await page.locator('.table').evaluate(e => e.scrollTo(0, 9999));
    await page.locator('.table-row', { hasText: 'New block' }).click();
    await page.keyboard.press('t');
    check('a parcel says which survey it is from', /From the later survey/.test(await text(page.locator('.told'))));
    await page.getByRole('button', { name: 'About New block' }).click();
    check('its attributes can be read', /owner/.test(await text(page.locator('.side'))) && /Test owner/.test(await text(page.locator('.side'))));
    await page.keyboard.press('Escape');
    await page.keyboard.press('Control+k');
    await page.locator('[cmdk-input]').fill('plot 3');
    check('search finds parcels of both surveys', await reach(page.locator('[cmdk-item]', { hasText: 'Plot 3' }), 2));
    await page.keyboard.press('Escape');
    // Downloads.
    const report = await save(page, /^Comparison report/),
      layers = [
        [a, 'baseline_outline', 'baseline'],
        [b, 'current_outline', 'current'],
      ],
      sources = (
        await Promise.all(
          layers.map(async ([id, category, role]) =>
            (await json(page, `/api/files/${id}/geojson/`)).features
              .filter(f => f.geometry)
              .map((f, i) => ({ ...f, _category: category, _key: `${role}-${i}`, properties: { ...f.properties } })),
          ),
        )
      ).flat();
    check(
      'the report has the V3 name and content',
      report.name === 'geoinsight-compare-result.json' && report.body === JSON.stringify({ ...result, _sourceFeatures: sources }, null, 2),
      report.name,
    );
    const map = await save(page, /^Change map/);
    check(
      'the change map has the V3 name and content',
      map.name === 'geoinsight-compare.geojson' && map.body === JSON.stringify(result.change_geojson, null, 2),
      map.name,
    );
    const brief = await save(page, /^Decision brief/),
      { buildSurveyChangeBrief, changeBriefDownloadName } = await import(path.resolve(__dirname, '../src/pages/SpatialIntelligence/surveyChangeBrief.mjs')),
      made = buildSurveyChangeBrief(result).brief;
    check(
      'the decision brief has the V3 name and content',
      brief.name === changeBriefDownloadName(made) && brief.body === JSON.stringify(made, null, 2),
      brief.name,
    );
    // Swap.
    await page.getByRole('button', { name: 'Swap earlier and later' }).click();
    await page.locator('.told h1', { hasText: metrics.net_change_m2 > 0 ? 'shrank by' : 'grew by' }).waitFor();
    check('swapping the files reverses the change', (await page.locator('.top .slot').first().innerText()).includes(second.name));
    await layout(page, 'compare');
  },
  async 'compare-cases'(page) {
    await go(page, 'compare');
    const [first] = surveys();
    // A file without areas.
    await put(
      page,
      'Earlier survey',
      collection('only-lines.geojson', [
        {
          type: 'Feature',
          properties: {},
          geometry: {
            type: 'LineString',
            coordinates: [
              [8, 46],
              [8.01, 46.01],
            ],
          },
        },
      ]),
    );
    await page.locator('.toast.bad').waitFor();
    check('a file without areas is refused with the reason', /has no measured areas/.test(await text(page.locator('.toast.bad'))));
    await page.keyboard.press('Escape');
    await put(page, 'Later survey', first);
    await page.locator('.ask').waitFor();
    check(
      'one file opens and the page asks for the other',
      /Now choose the earlier survey/.test(await text(page.locator('.ask'))) && !(await page.getByRole('button', { name: 'Export' }).count()),
    );
    await page.locator('.ask .slot').click();
    check('a recent file without areas cannot be chosen', await reach(page.locator('.line[data-disabled]', { hasText: 'only-lines' }), 1));
    await page.getByRole('menuitem', { name: new RegExp(first.name) }).click();
    await page.locator('.told').waitFor();
    check(
      'the same file twice is “no change”',
      /The footprint did not change/.test(await text(page.locator('.told'))) && (await page.locator('.bar button').count()) === 1,
    );
    // Partial, and a sliver of change.
    await put(
      page,
      'Later survey',
      collection('test-partial.geojson', [area(8, 46.5, 0.03, 0.02, { name: 'Whole' }), crossed(8.05, 46.5, 0.01, { name: 'Broken' })]),
    );
    await page.locator('.partial').waitFor();
    await page.locator('.partial').click();
    check(
      'left out features are listed with the reason',
      /1 feature was left out/.test(await text(page.locator('.side'))) && /Self-intersection/i.test(await text(page.locator('.side'))),
      await text(page.locator('.side')),
    );
    await put(page, 'Earlier survey', collection('test-thin.geojson', [area(8, 46.5, 0.03, 0.020002, { name: 'Whole' })]));
    await page.locator('.ruler', { hasText: 'Very thin parts' }).waitFor();
    const thin = await text(page.locator('.ruler'));
    check('a very small change is never shown as nothing', !/ 0%| 0 m²/.test(thin), thin);
    // No common ground, on the other side of the world from each other: the server refuses.
    await put(page, 'Later survey', collection('test-far.geojson', [area(100, 10, 0.03, 0.02)]));
    await page.locator('.failure').waitFor();
    check(
      'surveys of different places are explained and keep their files',
      (await text(page.locator('.failure'))).length > 60 && /test-far/.test(await text(page.locator('.top'))),
      await text(page.locator('.failure')),
    );
    await page.getByRole('button', { name: 'Start again with other files' }).click();
    await page.locator('.start').waitFor();
    // Two files dropped on their own half.
    const drop = (file, x) =>
      page.evaluate(
        ([name, body, clientX]) => {
          const data = new DataTransfer();
          data.items.add(new File([body], name));
          for (const type of ['dragenter', 'dragover', 'drop'])
            document.querySelector('.app').dispatchEvent(new DragEvent(type, { bubbles: true, cancelable: true, clientX, clientY: 300, dataTransfer: data }));
        },
        [file.name, file.buffer.toString(), x],
      );
    await drop(first, 1100);
    await page.locator('.ask').waitFor();
    check('a dropped file goes to the half it was dropped on', /earlier survey/.test(await text(page.locator('.ask'))));
  },
  async 'compare-map'(page) {
    await go(page, 'compare', '?graphics=light');
    await page.getByRole('button', { name: 'Check with known values' }).click();
    await page.locator('.dock').waitFor();
    await page.locator('.map[aria-busy=false]').waitFor({ timeout: 30000 });
    await page.keyboard.press('3');
    await page.locator('.map[aria-busy=false]').nth(1).waitFor({ timeout: 30000 });
    await page.waitForTimeout(1500);
    const shots = async () => {
      const list = await page.locator('.map-canvas').evaluateAll(all => all.map(e => e.dataset.idle || 0));
      return list.join();
    };
    const before = await shots();
    await page.mouse.move(1000, 330);
    await page.mouse.down();
    await page.mouse.move(1080, 390, { steps: 5 });
    await page.mouse.up();
    await page.waitForFunction(
      old => {
        const now = [...document.querySelectorAll('.map-canvas')].map(e => e.dataset.idle || 0),
          was = old.split(',');
        return now.length === 2 && now.every((n, i) => Number(n) > Number(was[i]));
      },
      before,
      { timeout: 25000 },
    );
    check('moving one map redraws the other', true);
    check('the waiting line goes once both maps are drawn', await reach(page.locator('.map-wait'), 0));
    // Both show the same place, whichever of them is moved, and also after turning.
    const views = () => page.locator('.map-canvas').evaluateAll(all => all.map(e => e.dataset.view)),
      same = async () => {
        for (let i = 0; i < 80; i += 1) {
          const [one, two] = await views();
          if (one && one === two) return one;
          await page.waitForTimeout(150);
        }
        return null;
      };
    const right = await same();
    check('both maps show exactly the same place after the right one moved', Boolean(right), await views());
    await page.mouse.move(300, 330);
    await page.mouse.down();
    await page.mouse.move(380, 300, { steps: 5 });
    await page.mouse.up();
    await page.waitForFunction(old => document.querySelector('.map-canvas').dataset.view !== old, right);
    const left = await same();
    check('and after the left one moved', left && left !== right, await views());
    await page.mouse.move(300, 330);
    await page.mouse.wheel(0, -400);
    await page.waitForFunction(old => document.querySelector('.map-canvas').dataset.view !== old, left);
    // Zooming glides to its end.
    for (let last = null; ;) {
      const now = (await views()).join();
      if (now === last) break;
      last = now;
      await page.waitForTimeout(600);
    }
    const near = await same();
    check('and after zooming', near && near !== left, await views());
    // A view chosen by hand is kept when the comparison is looked at in another way, or a panel is folded.
    await page.keyboard.press('2');
    await page.waitForTimeout(1200);
    const kept = await same();
    check('changing the comparison keeps the place', kept && kept.split(',')[2] === near.split(',')[2], [near, kept]);
    await page.keyboard.press('p');
    await page.waitForTimeout(800);
    check('folding the panel keeps the place', (await same())?.split(',')[2] === near.split(',')[2], await views());
    await page.keyboard.press('1');
    check('the second map is taken down', await reach(page.locator('.map'), 1));
  },
  async 'compare-phone'(page) {
    await go(page, 'compare');
    await layout(page, 'compare start on a phone');
    await page.getByRole('button', { name: 'Check with known values' }).tap();
    await page.locator('.dock').waitFor();
    await layout(page, 'compare on a phone');
    await page.getByRole('radio', { name: 'Side by side' }).tap();
    await layout(page, 'side by side on a phone');
    await page.getByRole('button', { name: 'Exact values' }).tap();
    await page.locator('.side').waitFor();
    await layout(page, 'exact values on a phone');
    await page.getByRole('button', { name: 'Close', exact: true }).tap();
    await page.getByRole('button', { name: 'Files' }).tap();
    check(
      'both files can be changed from the header',
      (await page.locator('.slots-pop .slot').count()) === 2 && (await page.locator('.slots-pop').getByRole('button', { name: /Swap/ }).count()) === 1,
    );
  },
  async topology(page) {
    await go(page, 'topology');
    check(
      'topology asks for parcels and an optional boundary',
      /Parcels/.test(await text(page.locator('.start .slot').first())) && /Optional/.test(await text(page.locator('.start .slot').last())),
    );
    await page.getByRole('button', { name: 'Check with known values' }).click();
    await page.locator('.verdict').waitFor();
    check(
      'the sample matches its known values',
      /1 pair of parcels overlaps/.test(await text(page.locator('.verdict'))) && /all 2 known values match/.test(await text(page.locator('.sample-check'))),
    );
    check(
      'without a boundary it says that gaps were not checked',
      /Coverage was not checked/.test(await text(page.locator('.add-boundary'))) && !(await page.locator('.gaps').count()),
    );
    await put(page, 'Parcels', parcels());
    await page.locator('.verdict', { hasText: '7 parcels were checked' }).waitFor();
    await page.locator('.add-boundary .slot').click();
    const chooser = page.waitForEvent('filechooser');
    await page.getByRole('menuitem', { name: /^Choose a file/ }).click();
    await (await chooser).setFiles(collection('test-site.geojson', [area(8.001, 46.499, 0.036, 0.02, { name: 'Site' }, 'S')]));
    await page.locator('.gaps').waitFor();
    const [a, b] = (await ids(page)).slice(-2),
      result = await json(page, '/api/analysis/topology', { file_id: a, reference_file_id: b }),
      issues = [...result.overlap_issues].sort((x, y) => y.overlap_area_m2 - x.overlap_area_m2);
    check('every overlap has a picture', (await page.locator('.tile-pair').count()) === issues.length && issues.length >= 4);
    check(
      'the picture shows both parcels and the shared area',
      (await page.locator('.tile-pair').first().locator('.pair-area').count()) === 2 &&
        (await page.locator('.tile-pair').first().locator('.shared').count()) === 1,
    );
    // Every finding, one after another, against the server.
    await page.locator('.tile-pair').first().click();
    let right = 0;
    for (const issue of issues) {
      const side = (await text(page.locator('.side'))).replace(/,/g, '');
      if (
        side.includes(`${issue.overlap_area_m2} m²`) &&
        side.includes(`First parcel ID ${issue.feature_a}`) &&
        side.includes(`Second parcel ID ${issue.feature_b}`)
      )
        right += 1;
      await page.keyboard.press('ArrowRight');
      await page.waitForTimeout(60);
    }
    check('every finding has the exact area and both IDs of the server', right === issues.length, right);
    check('only the two parcels and their overlap stay on the map', (await page.locator('.sketch g').count()) === 3);
    check('the key names the two parcels', /Plot/.test(await text(page.locator('.legend'))) && /Shared area/.test(await text(page.locator('.legend'))));
    const finding = await text(page.locator('.side'));
    check(
      'the finding is stated as geometry, and says nothing about who is right',
      /These parcel boundaries overlap by [\d.,]+ (ha|m²)\./.test(finding) && /about geometry only/.test(finding) && !/claim/i.test(finding),
      finding,
    );
    check(
      'the plan has both letters and a scale',
      (await page.locator('.pair-letter').count()) === 2 && /\d+ k?m, north up/.test(await page.locator('.pair-bar').textContent()),
    );
    await page.getByRole('radio', { name: 'Zoom to both parcels' }).click();
    check('the map can show both parcels instead', (await page.getByRole('radio', { name: 'Zoom to both parcels' }).getAttribute('aria-checked')) === 'true');
    await layout(page, 'an overlap');
    await page.locator('.pair-list .result').first().click();
    const parcel = await text(page.locator('.side'));
    check(
      'a parcel lists what it overlaps, and its attributes',
      /Overlaps (1|\d+) other parcel/.test(parcel) && /Attributes from the file/.test(parcel),
      parcel,
    );
    await page.keyboard.press('Escape');
    // Boundary.
    const gap = page.locator('.gaps button'),
      against = result.boundary_comparison;
    await gap.first().click();
    check('ground that is not covered has the exact area', (await text(page.locator('.side'))).replace(/,/g, '').includes(`${against.uncovered_area_m2} m²`));
    await page.keyboard.press('Escape');
    await gap.last().click();
    check(
      'ground outside the boundary has the exact area',
      (await text(page.locator('.side'))).replace(/,/g, '').includes(`${against.outside_reference_area_m2} m²`),
    );
    await page.keyboard.press('Escape');
    // Lists and search.
    await page.getByRole('radio', { name: /^Parcels/ }).click();
    await page
      .getByText(/^Overlaps [2-9] parcels/)
      .first()
      .waitFor();
    check(
      'the parcel list has every parcel, most overlaps first',
      (await page.locator('.rows .result').count()) === 7 && /Overlaps [2-9] parcels/.test(await text(page.locator('.rows .result').first())),
    );
    await page.getByLabel('Search parcels and overlaps').fill('zzz');
    await page.locator('.none').waitFor();
    check('an empty search says so', /No parcel matches/.test(await text(page.locator('.none'))));
    await page.getByLabel('Search parcels and overlaps').fill('');
    await page.getByRole('radio', { name: /^Overlaps/ }).click();
    await page.locator('body').click({ position: { x: 500, y: 700 } });
    await page.keyboard.press('t');
    check(
      'the table has overlaps, gaps, parcels and the boundary',
      (await page.locator('.table').getAttribute('aria-rowcount')) === String(1 + issues.length + 2 + 7 + 1),
    );
    await page.keyboard.press('t');
    await page.getByRole('button', { name: 'Map layers' }).click();
    await page.getByRole('switch', { name: /^Parcels/ }).click();
    check('layers can be switched off', (await page.locator('.sketch g').count()) === issues.length + 3);
    await page.keyboard.press('Escape');
    // Downloads.
    const report = await save(page, /^Topology report/),
      sources = (
        await Promise.all(
          [
            [a, 'source_parcel', 'survey'],
            [b, 'reference_outline', 'reference'],
          ].map(async ([id, category, role]) =>
            (await json(page, `/api/files/${id}/geojson/`)).features
              .filter(f => f.geometry)
              .map((f, i) => ({ ...f, _category: category, _key: `${role}-${i}`, properties: { ...f.properties } })),
          ),
        )
      ).flat();
    check(
      'the report has the V3 name and content',
      report.name === 'geoinsight-topology-result.json' && report.body === JSON.stringify({ ...result, _sourceFeatures: sources }, null, 2),
      report.name,
    );
    const map = await save(page, /^Findings map/);
    check(
      'the findings map has the V3 name and content',
      map.name === 'geoinsight-topology.geojson' && map.body === JSON.stringify(result.geojson, null, 2),
      map.name,
    );
    await layout(page, 'topology');
  },
  async 'topology-cases'(page) {
    await go(page, 'topology');
    // No boundary, no overlaps.
    await put(
      page,
      'Parcels',
      collection('test-clean.geojson', [
        area(8, 46.5, 0.01, 0.01),
        area(8.01, 46.5, 0.01, 0.01),
        { type: 'Feature', properties: {}, geometry: { type: 'Point', coordinates: [8, 46.5] } },
      ]),
    );
    await page.locator('.verdict').waitFor();
    check(
      'touching parcels are not overlaps',
      /No parcels overlap/.test(await text(page.locator('.verdict'))) &&
        /2 parcels were checked/.test(await text(page.locator('.verdict'))) &&
        /No parcel boundaries overlap/.test(await text(page.locator('.none'))),
      await text(page.locator('.side')),
    );
    // Repeated IDs. Only place can tell them apart; where it cannot, nothing is claimed.
    await put(
      page,
      'Parcels',
      collection('test-repeated.geojson', [
        area(8, 46.5, 0.01, 0.01, { name: 'North' }, 'same'),
        area(8.008, 46.5, 0.01, 0.01, { name: 'Middle' }, 'other'),
        area(8.1, 46.5, 0.01, 0.01, { name: 'Far' }, 'same'),
      ]),
    );
    await page.locator('.tile-pair', { hasText: /North\s*Middle/ }).waitFor();
    check('a repeated ID is matched to the parcel at the overlap', true);
    await put(
      page,
      'Parcels',
      collection('test-unclear.geojson', [
        area(8, 46.5, 0.01, 0.01, { name: 'One' }, 'same'),
        area(8.008, 46.5, 0.01, 0.01, { name: 'Two' }, 'same'),
        area(8.004, 46.5, 0.01, 0.01, { name: 'Three' }, 'same'),
      ]),
    );
    await page
      .locator('.tile-pair', { hasText: /same\s*same/ })
      .first()
      .click();
    check('when it stays unclear, the page says so', /cannot tell which parcels are meant/.test(await text(page.locator('.side'))));
    // Partial.
    await put(
      page,
      'Parcels',
      collection('test-partial.geojson', [area(8, 46.5, 0.01, 0.01, { name: 'Good' }), crossed(8.02, 46.5, 0.01, { name: 'Broken' })]),
    );
    await page.locator('.fault.warn').waitFor();
    check(
      'left out parcels are listed',
      /1 feature was left out/.test(await text(page.locator('.fault.warn'))) && /1 parcels? w/.test(await text(page.locator('.verdict'))),
      await text(page.locator('.verdict')),
    );
    // More overlaps than the server lists.
    const many = [];
    for (let i = 0; i < 20; i += 1) many.push(area(8 + i * 0.0001, 46.5, 0.01, 0.01, { name: `Plot ${i + 1}` }));
    await put(page, 'Parcels', collection('test-many.geojson', many));
    await page.locator('.verdict', { hasText: '190 pairs' }).waitFor();
    check('a cut list says so', /first 150 pairs/.test(await text(page.locator('.verdict'))) && (await page.locator('.tile-pair').count()) === 150);
    // Too many parcels.
    const crowd = [];
    for (let i = 0; i < 130; i += 1) crowd.push(area(8 + (i % 13) * 0.002, 46.5 + Math.floor(i / 13) * 0.002, 0.001, 0.001));
    await put(page, 'Parcels', collection('test-crowd.geojson', crowd));
    await page.locator('.failure').waitFor();
    check(
      'more than 120 parcels is explained',
      /120/.test(await text(page.locator('.failure'))) && /Split the files/.test(await text(page.locator('.failure'))),
      await text(page.locator('.failure')),
    );
  },
  async 'topology-phone'(page) {
    await go(page, 'topology');
    await layout(page, 'topology start on a phone');
    await put(page, 'Parcels', parcels());
    await page.locator('.verdict').waitFor();
    await layout(page, 'topology on a phone');
    await page.locator('.tile-pair').first().tap();
    await page.locator('.pair-plan').waitFor();
    await layout(page, 'an overlap on a phone');
  },
  async routes(page) {
    await go(page, 'routes');
    await page.getByRole('button', { name: 'Check with known values' }).click();
    await page.locator('.dock').waitFor();
    check(
      'the sample matches its known values',
      /The route passes through a zone/.test(await text(page.locator('.told'))) && /all 5 known values match/.test(await text(page.locator('.sample-check'))),
    );
    await put(page, 'Routes', paths());
    await page.locator('.top .slot', { hasText: 'test-routes' }).waitFor();
    await put(page, 'Zones', plots());
    await page.locator('.told h1', { hasText: '2 of 3' }).waitFor();
    const [a, b] = (await ids(page)).slice(-2),
      result = await json(page, '/api/analysis/route-zones', { route_file_id: a, zone_file_id: b });
    check('every route has a line', (await page.locator('.lane-row').count()) === result.routes.length);
    // Each piece sits where the route really enters and leaves: Main runs from 8.00 to 8.10 along one parallel.
    const pieces = await page
      .locator('.lane-row')
      .first()
      .evaluate(row => {
        const base = row.querySelector('svg > path').getBBox();
        return [...row.querySelectorAll('.piece rect')].map(e => [
          (e.x.baseVal.value - base.x) / base.width,
          (e.x.baseVal.value + e.width.baseVal.value - base.x) / base.width,
        ]);
      });
    const wanted = [
      [0.1, 0.3],
      [0.25, 0.4],
      [0.6, 0.7],
    ];
    check(
      'pieces are drawn in order and to scale',
      pieces.length === 3 && pieces.every((piece, i) => Math.abs(piece[0] - wanted[i][0]) < 0.006 && Math.abs(piece[1] - wanted[i][1]) < 0.006),
      pieces,
    );
    const widths = await page.locator('.lane-row').evaluateAll(rows => rows.map(row => row.querySelector('svg > path').getBBox().width)),
      ratio = widths[1] / widths[0] / (result.routes[1].length_m / result.routes[0].length_m);
    check('routes share one scale', Math.abs(ratio - 1) < 0.01, ratio);
    // Values.
    let right = 0;
    for (let i = 0; i < result.routes.length; i += 1) {
      await page.locator('.lane-row [role=rowheader] button').nth(i).click();
      const side = (await text(page.locator('.side'))).replace(/,/g, ''),
        entry = result.routes[i];
      if ([entry.length_m, entry.inside_any_zone_m, entry.outside_all_zones_m].every(value => side.includes(`${value} m`))) right += 1;
    }
    check('each route has the exact lengths of the server', right === 3, right);
    check('a route outside every zone says so', /This route enters no zone/.test(await text(page.locator('.side'))));
    await page.locator('.piece').nth(1).click();
    const second = (await text(page.locator('.side'))).replace(/,/g, '');
    check(
      'a piece opens its crossing with the exact length',
      second.includes(`${result.routes[0].zone_intersections[1].length_inside_m} m`) && /Main in B/.test(second),
      second,
    );
    check('only the crossing, its route and its zone stay on the map', (await page.locator('.sketch g').count()) === 3);
    await page.locator('.ends .result').last().click();
    check(
      'a zone lists the routes in it',
      /Routes in this zone/.test(await text(page.locator('.side'))) && (await page.locator('.ends .result').count()) === 1,
    );
    await page.keyboard.press('Escape');
    check(
      'all values explain how overlaps are counted',
      /totals count each part of a route once/.test(await text(page.locator('.side'))) &&
        /direction and traffic are not considered/.test(await text(page.locator('.side'))),
    );
    check('the total is exact', (await text(page.locator('.side'))).replace(/,/g, '').includes(`${result.summary.total_length_inside_any_zone_m} m`));
    await layout(page, 'route values');
    await page.keyboard.press('Escape');
    await page.keyboard.press('ArrowRight');
    check('arrow keys step through the routes', /Main/.test(await text(page.locator('.side h2'))));
    await page.keyboard.press('Escape');
    await page.keyboard.press('Escape');
    await page.getByRole('radio', { name: 'Most inside' }).click();
    const inside = await page.locator('.lane-row > b:nth-of-type(1)').allInnerTexts();
    check('routes can be sorted', inside.at(-1) === 'None', inside);
    await page.locator('.told').click();
    await page.keyboard.press('t');
    check('the table has crossings, routes and zones', (await page.locator('.table').getAttribute('aria-rowcount')) === String(1 + 4 + 3 + 3));
    await page.keyboard.press('t');
    const report = await save(page, /^Route report/),
      sources = (
        await Promise.all(
          [
            [a, 'source_route', 'route'],
            [b, 'source_zone', 'zone'],
          ].map(async ([id, category, role]) =>
            (await json(page, `/api/files/${id}/geojson/`)).features
              .filter(f => f.geometry)
              .map((f, i) => ({ ...f, _category: category, _key: `${role}-${i}`, properties: { ...f.properties } })),
          ),
        )
      ).flat();
    check(
      'the report has the V3 name and content',
      report.name === 'geoinsight-routes-result.json' && report.body === JSON.stringify({ ...result, _sourceFeatures: sources }, null, 2),
      report.name,
    );
    const map = await save(page, /^Parts inside zones/);
    check(
      'the crossings have the V3 name and content',
      map.name === 'geoinsight-routes.geojson' && map.body === JSON.stringify(result.intersection_geojson, null, 2),
      map.name,
    );
    await layout(page, 'routes');
  },
  async 'routes-cases'(page) {
    await go(page, 'routes');
    // A route that is out and back, and enters one zone twice.
    await put(
      page,
      'Routes',
      collection('test-back.geojson', [
        track(
          [
            [8, 46.5],
            [8.06, 46.5],
            [8.06, 46.501],
            [8, 46.501],
          ],
          { name: 'Out and back' },
        ),
        { type: 'Feature', properties: { name: 'A point' }, geometry: { type: 'Point', coordinates: [8, 46.5] } },
      ]),
    );
    await page.locator('.ask').waitFor();
    check('one file opens and the page asks for the zones', /Now choose the zones/.test(await text(page.locator('.ask'))));
    await put(page, 'Zones', collection('test-one.geojson', [area(8.02, 46.49, 0.01, 0.02, { name: 'Gate' })]));
    await page.locator('.dock').waitFor();
    check('two passes through one zone are two pieces', (await page.locator('.piece').count()) === 2);
    await page.locator('.piece').first().click();
    check('their total is named as a total', /total of 2 pieces/.test(await text(page.locator('.side'))));
    // Repeated zone IDs at one place, and a broken zone.
    await put(
      page,
      'Zones',
      collection('test-twins.geojson', [
        area(8.02, 46.49, 0.01, 0.02, { name: 'Left' }, 'z'),
        area(8.022, 46.49, 0.01, 0.02, { name: 'Right' }, 'z'),
        crossed(8.04, 46.49, 0.01, { name: 'Broken' }),
      ]),
    );
    await page.locator('.partial').waitFor();
    await page.locator('.piece').first().click();
    check('an unclear zone is not named', /cannot tell which zone is meant/.test(await text(page.locator('.side'))));
    await page.keyboard.press('Escape');
    await page.locator('.partial').click();
    check('a left out zone is listed', /1 feature was left out/.test(await text(page.locator('.side'))));
    await put(page, 'Zones', collection('test-away.geojson', [area(8.02, 46.6, 0.01, 0.01, { name: 'Away' })]));
    await page.locator('.told h1', { hasText: 'stays outside' }).waitFor();
    check('no crossing is a clear result', !(await page.locator('.piece').count()));
    // Many crossings.
    const comb = [];
    for (let i = 0; i < 100; i += 1) comb.push(area(8.001 + i * 0.0005, 46.49, 0.0003, 0.02));
    await put(page, 'Zones', collection('test-comb.geojson', comb));
    await page.locator('.piece').nth(150).waitFor();
    check('a hundred zones are drawn', (await page.locator('.piece').count()) === 200);
    const lines = [
      track([
        [8, 46.5],
        [8.06, 46.5],
      ]),
      track([
        [8, 46.501],
        [8.06, 46.501],
      ]),
    ];
    await put(page, 'Routes', collection('test-two.geojson', lines));
    await page.locator('.failure').waitFor();
    check(
      'too many crossings are explained',
      /Too many/.test(await text(page.locator('.failure'))) && /Split the files/.test(await text(page.locator('.failure'))),
      await text(page.locator('.failure')),
    );
  },
  async 'routes-phone'(page) {
    await go(page, 'routes');
    await layout(page, 'routes start on a phone');
    await page.getByRole('button', { name: 'Check with known values' }).tap();
    await page.locator('.dock').waitFor();
    await layout(page, 'routes on a phone');
    await page.locator('.lane-row button').first().tap();
    check('choosing a route keeps the map in view', !(await page.locator('.side').count()));
    await page.getByRole('button', { name: 'Exact values' }).tap();
    await page.locator('.side').waitFor();
    await layout(page, 'a route on a phone');
  },
  /** The workspace switcher: it names where you are, and leads everywhere. */
  async switcher(page) {
    const all = [
      ['', 'Measure'],
      ['/compare', 'Compare'],
      ['/routes', 'Routes'],
      ['/quality', 'Survey quality'],
      ['/topology', 'Topology'],
    ];
    await page.goto(`${base}/geospatial?graphics=none`);
    for (const [to, name] of all) {
      await page.locator('.workspaces').getByRole('link', { name, exact: true }).click();
      await page.waitForURL(`**/geospatial${to}`);
      await page.locator('.workspaces [aria-current]', { hasText: name }).waitFor();
      check(
        `${name}: the start page shows all five and marks this one`,
        (await page.locator('.workspaces a').count()) === 5 && (await text(page.locator('.workspaces [aria-current]'))) === name,
      );
    }
    await go(page, 'routes');
    await page.getByRole('button', { name: 'Check with known values' }).click();
    await page.locator('.dock').waitFor();
    check('with files open the bar names the workspace', (await text(page.locator('.brand b'))) === 'Routes');
    await page.locator('.brand').focus();
    await page.keyboard.press('Enter');
    await page.locator('.tools').waitFor();
    check(
      'the list has every workspace, the guide and the API documentation',
      (await page.locator('.tools a').count()) === 7 && (await text(page.locator('.tools [aria-current] b'))) === 'Routes',
    );
    await page.locator('.tools [data-highlighted]', { hasText: 'Measure' }).waitFor();
    await page.keyboard.press('ArrowDown');
    await page.locator('.tools [data-highlighted]', { hasText: 'Compare' }).waitFor();
    await page.keyboard.press('Enter');
    await page.waitForURL('**/geospatial/compare');
    check('it works with the keyboard alone', true);
  },
  /** Panels: resizing by hand and by keys, folding, scrolling by themselves, and coming back to the same row. */
  async panels(page) {
    for (const [tool, panel, title] of [
      ['quality', '.side', /49 of 834/],
      ['topology', '.side', /12 pairs/],
      ['routes', '.dock', /5 of 6/],
    ]) {
      await go(page, tool);
      await page.getByRole('button', { name: 'Open the example' }).click();
      await page.locator(`${panel} h1`).waitFor();
      const box = () => page.locator(panel).boundingBox(),
        side = panel === '.side',
        size = async () => (await box())[side ? 'width' : 'height'],
        edge = page.locator(`${panel} > .edge`),
        first = await size();
      await edge.focus();
      await page.keyboard.press(side ? (tool === 'quality' ? 'ArrowRight' : 'ArrowLeft') : 'ArrowDown');
      const stepped = await size();
      check(`${tool}: arrow keys resize the panel`, side ? stepped === first + 32 : stepped < first, [first, stepped]);
      const grip = await edge.boundingBox(),
        x = grip.x + grip.width / 2,
        y = grip.y + grip.height / 2;
      await page.mouse.move(x, y);
      await page.mouse.down();
      await page.mouse.move(x + (side ? (tool === 'quality' ? 60 : -60) : 0), y + (side ? 0 : 40), { steps: 4 });
      await page.mouse.up();
      const dragged = await size();
      check(`${tool}: dragging resizes the panel`, Math.abs(dragged - stepped) > 25, [stepped, dragged]);
      await page.locator('h1').first().click();
      await page.keyboard.press('p');
      check(
        `${tool}: folded, one line still says the result`,
        (await box()).height < 62 && title.test(await text(page.locator(panel))) && !(await page.locator('.side-body, .lanes').first().isVisible()),
        await box(),
      );
      await layout(page, `${tool} folded`);
      await page.keyboard.press('p');
      check(`${tool}: it opens at the size it had`, Math.abs((await size()) - dragged) < 2, [dragged, await size()]);
      await page.reload();
      await page.getByRole('button', { name: 'Open the example' }).click();
      await page.locator(`${panel} h1`).waitFor();
      check(`${tool}: the size is remembered`, Math.abs((await size()) - dragged) < 2, [dragged, await size()]);
    }
    // Back from a result, the list is where it was.
    await go(page, 'topology');
    await page.getByRole('button', { name: 'Open the example' }).click();
    await page.locator('.tile-pair').nth(8).click();
    check('an overlap says which one of how many it is', /Overlap 9 of 12/.test(await text(page.locator('.side-head'))));
    await page.getByRole('button', { name: 'All findings' }).click();
    const back = page.locator('.tile-pair[data-last]');
    check(
      'coming back, the list shows and marks the last overlap',
      await back.evaluate(e => {
        const row = e.getBoundingClientRect(),
          list = e.closest('.side-body').getBoundingClientRect();
        return row.top >= list.top && row.bottom <= list.bottom;
      }),
    );
    // The table can be resized as well.
    await page.keyboard.press('t');
    const table = page.locator('.data-table'),
      tall = (await table.boundingBox()).height;
    await table.locator('.edge').focus();
    await page.keyboard.press('ArrowUp');
    check('the data table can be made taller', (await table.boundingBox()).height > tall);
    await layout(page, 'a taller table');
  },
  /** Routes: the map and the list always show the same selection. */
  async 'routes-sync'(page) {
    await go(page, 'routes');
    await page.getByRole('button', { name: 'Open the example' }).click();
    await page.locator('.lane-row').nth(5).waitFor();
    const visible = () =>
      page.locator('.lane-row[data-on]').evaluate(e => {
        const row = e.getBoundingClientRect(),
          list = e.closest('.lanes').getBoundingClientRect();
        return row.top >= list.top - 1 && row.bottom <= list.bottom + 1;
      });
    const edge = page.locator('.dock > .edge');
    await edge.focus();
    for (let i = 0; i < 6; i += 1) await page.keyboard.press('ArrowDown');
    check('rows that do not fit are counted', /^\d+ more routes? below/.test(await text(page.locator('.lanes-more'))));
    await page.locator('.lanes-more').click();
    check('and one press brings them', await page.locator('.lanes').evaluate(e => e.scrollTop > 0));
    // From the list to the map.
    await page.locator('.lane-row [role=rowheader] button').first().click();
    const name = await text(page.locator('.side h2'));
    check('a route picked in the list is on the map with its crossings', (await page.locator('.sketch g').count()) >= 2);
    check('its row lists each crossing', (await page.locator('.lane-parts button').count()) === (await page.locator('.lane-row[data-on] .piece').count()));
    check('the header says which route it is', /Route 1 of 6/.test(await text(page.locator('.side-head'))));
    // Along the list, one at a time, always in view.
    let seen = 0;
    for (let i = 0; i < 6; i += 1) {
      await page.keyboard.press('ArrowRight');
      if (await visible()) seen += 1;
    }
    check('stepping keeps the selected row in view', seen === 6, seen);
    check('and ends where it began', (await text(page.locator('.side h2'))) === name);
    await page.locator('.lane-parts button').first().click();
    check(
      'a crossing in the row opens it',
      /Crossing 1 of/.test(await text(page.locator('.side-head'))) && (await page.locator('.piece[data-picked]').count()) === 1,
    );
    await page.keyboard.press('ArrowRight');
    check('from a crossing the keys go to the next crossing', /Crossing 2 of/.test(await text(page.locator('.side-head'))));
    await page.keyboard.press('Escape');
    await page.keyboard.press('Escape');
    // From the map to the list. The last route is below the edge of the list.
    await page.locator('.lanes').evaluate(e => e.scrollTo(0, 0));
    const last = await page.locator('.lane-row').last().locator('button').first().innerText();
    await page.keyboard.press('Control+k');
    await page.locator('[cmdk-input]').fill(last);
    await page.locator('[cmdk-item]', { hasText: last }).first().click();
    check(
      'a route found elsewhere scrolls into view in the list',
      (await text(page.locator('.lane-row[data-on] button').first())) === last && (await visible()),
    );
  },
  async 'sizes-quality'(page) {
    await sizes(page, 'quality');
  },
  async 'sizes-compare'(page) {
    await sizes(page, 'compare');
  },
  async 'sizes-topology'(page) {
    await sizes(page, 'topology');
  },
  async 'sizes-routes'(page) {
    await sizes(page, 'routes');
  },
  async 'panels-phone'(page) {
    for (const [tool, panel] of [
      ['quality', '.side'],
      ['topology', '.side'],
      ['routes', '.dock'],
      ['compare', '.dock'],
    ]) {
      await go(page, tool);
      check(`${tool}: the phone names the workspace`, (await text(page.locator('.brand b'))).length > 5);
      await page.getByRole('button', { name: 'Open the example' }).tap();
      await page.locator(`${panel} h1`).waitFor();
      const tall = async () => (await page.locator(panel).boundingBox()).height,
        first = await tall(),
        edge = await page.locator(`${panel} > .edge`).boundingBox();
      await page.mouse.move(edge.x + 150, edge.y + 8);
      await page.mouse.down();
      await page.mouse.move(edge.x + 150, edge.y + 8 - 120, { steps: 4 });
      await page.mouse.up();
      check(`${tool}: the sheet can be pulled up`, (await tall()) > first + 80, [first, await tall()]);
      await page.getByRole('button', { name: 'Hide the panel' }).tap();
      check(`${tool}: and folded to one line`, (await tall()) < 64, await tall());
      await layout(page, `${tool} folded on a phone`);
      const shown = page.locator(panel === '.side' ? '.side-shut' : '.dock > .toggle');
      await shown.tap();
      check(`${tool}: and opened again`, (await tall()) > first + 80);
      const body = page.locator(panel === '.side' ? '.side-body' : '.dock-in');
      check(
        `${tool}: the sheet scrolls to its end by itself`,
        await body.evaluate(e => {
          e.scrollTo(0, 1e6);
          return (
            e.scrollTop + e.clientHeight >= e.scrollHeight - 2 && document.documentElement.scrollTop === 0 && document.querySelector('.app').scrollTop === 0
          );
        }),
      );
    }
    // Filters on a phone stay in reach while the list scrolls.
    await go(page, 'quality');
    await page.getByRole('button', { name: 'Open the example' }).tap();
    await page.locator('.chips').waitFor();
    await page.locator('.side-body').evaluate(e => e.scrollTo(0, 700));
    const chip = page.locator('.cat', { hasText: 'Measurement unavailable' });
    await chip.scrollIntoViewIfNeeded();
    await chip.tap();
    check('a filter says what it leaves', /Showing 2 of 834 features/.test(await text(page.locator('.filtered'))));
    await page.locator('.filtered .text').tap();
    check('and is taken back in one step', (await text(page.locator('.cat[aria-pressed=true]'))) === 'All 834');
  },
  async starts(page) {
    await starts(page);
  },
  async 'starts-phone'(page) {
    await starts(page);
  },
};
(async () => {
  const browser = await playwright[process.env.BROWSER || 'chromium'].launch(
    {
      chromium: { args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] },
      firefox: { firefoxUserPrefs: { 'webgl.force-enabled': true } },
    }[process.env.BROWSER || 'chromium'],
  );
  for (const [name, run] of Object.entries(groups)) {
    if (only && !only.split(',').some(want => name === want)) continue;
    const page = await browser.newPage({
      ...(/phone/.test(name)
        ? { viewport: { width: 390, height: 844 }, ...(process.env.BROWSER === 'firefox' ? {} : { isMobile: true }), hasTouch: true }
        : { viewport: { width: 1366, height: 768 } }),
      reducedMotion: 'reduce',
    });
    page.setDefaultTimeout(Number(process.env.WAIT) || 12000);
    page.on('pageerror', error => {
      // WebKit reports the map's worker this way when the page is left before it has loaded, and a size
      // that is measured again in the next frame as an error. Neither is a fault.
      if (process.env.BROWSER === 'webkit' && /due to access control checks|ResizeObserver loop completed/.test(error.message)) return;
      check(`${name} has no script errors`, false, error.message);
    });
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
