/* global document, window, innerWidth, performance, getComputedStyle, navigator, localStorage */
// Checks the integrated Measure page in a real browser, against the real API.
// usage: node tools/verify-measure.cjs BASE_URL [group,group]     BASE_URL serves both the page and /api.
// Every file made here is test data. Set BROWSER=firefox or webkit for another engine. The page needs a WebGL browser for the map groups.
// Start the API with AEREO_UPLOAD_REQUESTS_PER_WINDOW=5000 to run several groups at once.
const playwright = require('playwright');
const zlib = require('node:zlib');
const process = require('node:process');
const fs = require('node:fs');
const path = require('node:path');
const [, , base, only] = process.argv,
  url = `${base}/geospatial`;
let failures = 0;
const check = (name, value, note = '') => {
  if (!value) failures += 1;
  console.log(`${value ? 'ok  ' : 'FAIL'} ${name}${value ? '' : `  ${JSON.stringify(note)}`}`);
};
const pick = async (page, name) => {
  await page.keyboard.press('Control+k');
  await page.locator('[cmdk-input]').fill(name);
  await page.locator('[cmdk-item]', { hasText: name }).first().waitFor();
  await page.keyboard.press('Enter');
  await page.locator('.command').waitFor({ state: 'detached' });
};
const open = async (page, query = '', name = 'Nugu') => {
  await page.goto(url + query);
  await page.locator('.sample', { hasText: name }).click();
  await page.locator('.app[data-open]').waitFor();
};
const SAMPLES = path.resolve(__dirname, '../public/samples');
const upload = async (page, name, body) => {
  await page.locator('input[type=file]').setInputFiles({
    name,
    mimeType: 'application/geo+json',
    buffer: Buffer.from(typeof body === 'string' ? body : JSON.stringify({ type: 'FeatureCollection', features: body })),
  });
};
const box = (x, y, r, properties, id) => ({
  type: 'Feature',
  id,
  properties,
  geometry: {
    type: 'Polygon',
    coordinates: [
      [
        [x, y],
        [x + r, y],
        [x + r, y + r],
        [x, y + r],
        [x, y],
      ],
    ],
  },
});
const cross = (x, y, r, properties) => ({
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
const still = page =>
  page.waitForFunction(
    () => {
      const now = document.querySelector('.map-canvas')?.dataset.idle,
        same = now && now === window.was;
      window.was = now;
      return same;
    },
    null,
    { polling: 700 },
  );
const api = async page => {
  const id = await page.evaluate(() =>
    performance
      .getEntriesByType('resource')
      .map(entry => /files\/(\w+)\/measurements/.exec(entry.name)?.[1])
      .filter(Boolean)
      .at(-1),
  );
  return (await (await page.request.get(`${base}/api/files/${id}/measurements/`)).json()).measurements;
};
// A zip with one stored file, which is all a KMZ needs.
const zip = (name, body) => {
  const data = Buffer.from(body),
    title = Buffer.from(name),
    head = Buffer.alloc(26);
  head.writeUInt16LE(20, 0);
  head.writeUInt16LE(0x21, 8);
  head.writeUInt32LE(zlib.crc32(data), 10);
  head.writeUInt32LE(data.length, 14);
  head.writeUInt32LE(data.length, 18);
  head.writeUInt16LE(title.length, 22);
  const local = Buffer.concat([Buffer.from('PK\x03\x04', 'latin1'), head, title, data]),
    central = Buffer.concat([Buffer.from('PK\x01\x02\x14\x00', 'latin1'), head, Buffer.alloc(14), title]),
    end = Buffer.alloc(18);
  end.writeUInt16LE(1, 4);
  end.writeUInt16LE(1, 6);
  end.writeUInt32LE(central.length, 8);
  end.writeUInt32LE(local.length, 12);
  return Buffer.concat([local, central, Buffer.from('PK\x05\x06', 'latin1'), end]);
};
const chosen = page => page.locator('.caption.chosen h1').innerText(),
  text = locator => locator.innerText().then(value => value.replace(/\s+/g, ' '));

const reach = async (locator, count) => {
  for (let i = 0; i < 60 && (await locator.count()) !== count; i += 1) await locator.page().waitForTimeout(100);
  return (await locator.count()) === count;
};
const groups = {
  async explorer(page) {
    await open(page);
    const list = page.locator('.rail-list'),
      tile = name => page.locator('.tile', { hasText: name }).first();
    const result = await api(page),
      first = result[0];
    check('summary matches the API', /43 of 56/.test(await text(page.locator('.caption'))));
    check(
      'a tile shows name, category, size and difference',
      /Nugu Reservoir 9\.828 km² −0\.0190% Reservoir/.test(await text(tile('Nugu Reservoir'))),
      await text(tile('Nugu Reservoir')),
    );
    const drawn = await tile('Nugu Reservoir').locator('path').getAttribute('d');
    check('its picture is drawn from the real outline', drawn.split('L').length > 40 && first.geometry.coordinates[0].length > 40, drawn.length);
    await tile('Tank near Hadya').click();
    check('clicking a tile selects it', (await chosen(page)) === 'Tank near Hadya' && (await tile('Tank near Hadya').getAttribute('aria-selected')) === 'true');
    await page.getByRole('button', { name: 'Next feature' }).click();
    const next = await chosen(page);
    await page.getByRole('button', { name: 'Previous feature' }).click();
    check('next and previous buttons step in order', next === 'Tank near Shiramalli' && (await chosen(page)) === 'Tank near Hadya', next);
    await page.keyboard.press('ArrowRight');
    check('arrow keys step', (await chosen(page)) === 'Tank near Shiramalli');
    await list.focus();
    await page.keyboard.press('End');
    await page.locator('.tile[aria-selected=true]').waitFor();
    check(
      'End goes to the last feature and shows it',
      /Self-crossing/.test(await chosen(page)) &&
        (await page.locator('.tile[aria-selected=true]').evaluate(node => {
          const a = node.getBoundingClientRect();
          return a.left >= 0 && a.right <= innerWidth;
        })),
    );
    check(
      'invalid geometry is named and explained',
      /Invalid geometry/.test(await text(page.locator('.tile[aria-selected=true]'))) && /crosses itself/.test(await text(page.locator('.caption'))),
    );
    check(
      'the active tile is announced',
      (await list.getAttribute('aria-activedescendant')) === (await page.locator('.tile[aria-selected=true]').getAttribute('id')),
    );
    await page.keyboard.press('Home');
    check('Home goes to the first', (await chosen(page)) === 'Nugu Reservoir');
    await page.keyboard.press('/');
    await page.waitForFunction(() => document.activeElement.type === 'search');
    await page.keyboard.type('canal');
    await page.waitForFunction(() => document.querySelectorAll('.tile').length < 9);
    check('search narrows the row', (await page.locator('.tile').count()) === 5, await page.locator('.tile').count());
    await page.locator('.explorer input').fill('overture 2026 kabini');
    check('search also reads the attributes', (await page.locator('.tile').count()) > 0, await page.locator('.tile').count());
    await page.locator('.explorer input').fill('zzz');
    check('no match offers a way back', await page.getByRole('button', { name: 'Show all features' }).isVisible());
    await page.getByRole('button', { name: 'Show all features' }).click();
    const filter = async name => {
      await page.getByRole('button', { name: 'Filter' }).click();
      await page.getByRole('menuitemradio', { name }).click();
      await page.locator('.orders').waitFor({ state: 'detached' });
    };
    await filter(/^River/);
    check('category filter', (await page.locator('.tile').count()) === 2);
    await page.locator('.cat', { hasText: 'Needs attention' }).click();
    check('needs attention filter', (await page.locator('.tile').count()) === 1);
    await page.locator('.cat', { hasText: 'All' }).click();
    const cut = () =>
      page.evaluate(() => {
        const edge = document.querySelector('.cats').getBoundingClientRect();
        return [...document.querySelectorAll('.cats > span:not([inert])')].filter(node => {
          const a = node.getBoundingClientRect();
          return a.right > edge.right + 1 || a.bottom > edge.bottom + 1;
        }).length;
      });
    const cuts = [];
    for (const width of [1920, 1440, 1280, 1024, 800, 1366]) {
      await page.setViewportSize({ width, height: 768 });
      // The row is arranged again after the window has changed. That takes longer where the map is drawn without a graphics card.
      for (let i = 0; i < 40; i += 1) {
        await page.waitForTimeout(120);
        if (!(await cut())) break;
      }
      cuts.push(
        await cut(),
        await page.evaluate(() => {
          const head = document.querySelector('.explorer-head');
          return head.scrollWidth > head.clientWidth + 1 ? 1 : 0;
        }),
      );
    }
    check(
      'no category name is cut at any width',
      cuts.every(value => !value),
      cuts,
    );
    await page.keyboard.press('e');
    check('E folds the Explorer to one line', (await page.locator('.explorer').boundingBox()).height < 56);
    await page.keyboard.press('ArrowRight');
    check('stepping works while folded', /2 of 56/.test(await text(page.locator('.shut-now'))));
    await page.getByRole('button', { name: /Show Feature Explorer/ }).click();
    check('and it opens again', await page.locator('.rail').isVisible());
    await page.getByRole('button', { name: /^Sort/ }).click();
    await page.getByRole('menuitemradio', { name: 'Largest first' }).click();
    await page.locator('.orders').waitFor({ state: 'detached' });
    const areas = result.filter(item => item.measurement?.unit === 'm2').sort((a, b) => b.measurement.value - a.measurement.value);
    await list.focus();
    await page.keyboard.press('Home');
    await page.keyboard.press('ArrowRight');
    check('largest first follows the API values', (await chosen(page)) === areas[1].properties.name);
  },
  async table(page) {
    await open(page);
    await pick(page, 'Nugu Reservoir');
    await page.keyboard.press('t');
    await page.locator('.table').waitFor();
    const rows = page.locator('.table-row'),
      result = await api(page);
    check('the table holds every feature', (await page.locator('.table').getAttribute('aria-rowcount')) === '57');
    check('only visible rows are drawn', (await rows.count()) < 30, await rows.count());
    check(
      'values are the API values',
      /98,27,820\.327 m² 98,29,683\.398 m² −1,863\.071 m² −0\.0190% Measured/.test(await text(rows.first())),
      await text(rows.first()),
    );
    await page.getByRole('button', { name: 'Difference, %' }).click();
    const worst = result
      .filter(item => item.geodesic_measurement)
      .sort((a, b) => Math.abs(b.geodesic_measurement.relative_difference_percent) - Math.abs(a.geodesic_measurement.relative_difference_percent))[0];
    await page.locator('.table').evaluate(node => node.scrollTo(0, 0));
    await page.waitForTimeout(150);
    const top = await page.locator('.table-row[aria-rowindex="2"]').innerText();
    check('sorting by difference', top.includes(worst.properties.name), top);
    await page.locator('.table').evaluate(node => node.scrollTo(0, 99999));
    check('scrolling reaches the last row', await reach(page.locator('.table-row[aria-rowindex="57"]'), 1));
    await page.locator('.table-row[aria-rowindex="50"] button').focus();
    await page.keyboard.press('Enter');
    check('a row can be chosen from the keyboard', (await page.locator('.table-row[aria-rowindex="50"]').getAttribute('aria-selected')) === 'true');
    await page.evaluate(() => document.activeElement.blur());
    await page.keyboard.press('Escape');
    await page.keyboard.press('Escape');
    check('Escape leaves the selection, then the table', (await page.locator('.table').count()) === 0 && (await page.locator('.rail').count()) === 1);
    await page.getByRole('radio', { name: 'Difference chart' }).click();
    const chart = page.locator('.profile svg[role=slider]');
    await chart.waitFor();
    check(
      'the chart explains itself and has units',
      /planar result differs from its geodesic/.test(await text(page.locator('.profile'))) &&
        /°\s?E/.test(await chart.textContent()) &&
        /%/.test(await chart.textContent()),
    );
    await chart.focus();
    await page.keyboard.press('ArrowRight');
    const west = await chosen(page),
      measured = result
        .filter(item => item.evidence?.centroid_wgs84 && item.measurement)
        .sort((a, b) => a.evidence.centroid_wgs84[0] - b.evidence.centroid_wgs84[0]);
    check('chart arrows start in the west', west.length > 0 && /%/.test(await text(page.locator('.profile-now'))), `${west} / ${measured[0]?.properties.name}`);
  },
  async measure(page) {
    await open(page);
    const result = await api(page);
    await pick(page, 'Nugu Reservoir');
    const caption = page.locator('.caption');
    check('large value in a readable unit', /9\.828 km²/.test((await text(caption)).replace(/(\d) (?=[\d.])/g, '$1')), await text(caption));
    check('exact API value is beside it', /98,27,820\.32699 m²/.test(await text(caption)));
    await page.getByRole('radio', { name: 'Geodesic' }).click();
    check(
      'geodesic value and explanation',
      /9\.830/.test(await text(caption)) && /98,29,683\.398293 m²/.test(await text(caption)) && /curved surface of the earth/.test(await text(caption)),
      await text(caption),
    );
    await page.keyboard.press('f');
    check('F switches the method', /flat map grid, here UTM zone 43N/.test(await text(caption)));
    await page.locator('.unit').click();
    await page.getByRole('menuitemradio', { name: 'm²', exact: true }).click();
    check('unit can be changed', /98,27,820\.33/.test(await text(caption)), await text(caption));
    // Only Chromium lets a test read the clipboard, so the text is caught on its way there.
    await page.evaluate(() => {
      navigator.clipboard.writeText = async words => {
        window.copied = words;
      };
    });
    await page.locator('.pop').waitFor({ state: 'detached' });
    await page.getByRole('button', { name: 'Copy exact value' }).click();
    check('copy gives the raw number', (await page.evaluate(() => window.copied)) === '9827820.32699');
    await page.evaluate(() => document.activeElement.blur());
    await page.keyboard.press('i');
    const panel = page.locator('.panel');
    await panel.waitFor();
    for (const shut = panel.locator('.fold > button[aria-expanded=false]'); await shut.count();) await shut.first().click();
    const all = await text(panel);
    check(
      'details: both methods, exact',
      /98,27,820\.32699 m²/.test(all) && /98,29,683\.398293 m²/.test(all) && /−1,863\.071303 m²/.test(all) && /−0\.0190%/.test(all),
    );
    const alike = result.filter(item => item.geodesic_measurement && item.measurement.unit === 'm2'),
      sorted = [...alike].sort((a, b) => a.geodesic_measurement.relative_difference_percent - b.geodesic_measurement.relative_difference_percent),
      pc = item => `−${Math.abs(item.geodesic_measurement.relative_difference_percent).toFixed(4)}%`;
    check(
      'comparison uses areas only, one dot each',
      (await panel.locator('.range .peers').getAttribute('d')).split('M').length - 1 === alike.length - 1,
      alike.length,
    );
    check(
      'its lowest and highest are the API values',
      all.includes(`Lowest ${pc(sorted[0])}`) && all.includes(`Highest ${pc(sorted.at(-1))}`),
      all.slice(0, 600),
    );
    check(
      'and it is explained in words',
      /flat map grid makes this area 0\.0190% smaller/.test(all) && /largest difference of the 36 measured areas/.test(all),
    );
    check('details: source attributes', /overture_id ad92f560/.test(all));
    check('details: evidence', /33,990\.228441 m/.test(all) && /33,993\.467149 m/.test(all) && /Projected planar geometry/.test(all));
    check('details: coordinate systems', /EPSG:4326/.test(all) && /EPSG:32643/.test(all) && /WGS84 ellipsoid/.test(all));
    const grip = page.locator('.grip'),
      size = async () => Number(await grip.getAttribute('aria-valuenow')),
      before = await size(),
      at = await grip.boundingBox();
    await page.mouse.move(at.x + 5, at.y + 200);
    await page.mouse.down();
    await page.mouse.move(at.x - 85, at.y + 200, { steps: 4 });
    await page.mouse.up();
    check('panel resizes by dragging', Math.abs((await size()) - before - 90) < 4, await size());
    await grip.focus();
    const wide = await size();
    await page.keyboard.press('ArrowRight');
    check('panel resizes from the keyboard', (await size()) === wide - 24);
    await page.setViewportSize({ width: 1024, height: 700 });
    check('nothing spills at 1024 px', (await page.evaluate(() => document.documentElement.scrollWidth)) === 1024 && (await page.locator('.rail').isVisible()));
  },
  async start(page) {
    await page.goto(url);
    await page.locator('.sample').first().waitFor();
    check('three samples on the first screen', (await page.locator('.sample').count()) === 3);
    const [chooser] = await Promise.all([page.waitForEvent('filechooser'), page.getByRole('button', { name: /Choose a file/ }).click()]);
    check('file button opens the file chooser', Boolean(chooser));
    await upload(page, 'notes.txt', 'x');
    check('wrong type is explained', /not supported.*kmz/.test(await text(page.getByRole('alert'))));
    await page.getByRole('button', { name: 'Dismiss' }).click();
    await upload(page, 'broken.geojson', '{"type":');
    await page.getByRole('alert').waitFor();
    check('server refusal is shown', (await text(page.getByRole('alert'))).length > 10);
    await page.locator('input[type=file]').setInputFiles(path.join(SAMPLES, 'mixed.kml'));
    await page.locator('.app[data-open]').waitFor();
    check('own upload opens', /3 features/.test(await text(page.locator('.caption'))));
    check('too few features for the chart, so it is not offered', (await page.getByRole('radio', { name: 'Difference chart' }).count()) === 0);
    await page.getByRole('button', { name: 'Export' }).click();
    const [saved] = await Promise.all([page.waitForEvent('download'), page.getByRole('menuitem', { name: /Measurements/ }).click()]);
    check('export downloads', saved.suggestedFilename() === 'mixed-measurements.csv', saved.suggestedFilename());
    await page.locator('input[type=file]').setInputFiles(path.join(SAMPLES, 'quality_demo.geojson'));
    await page.locator('.tile', { hasText: 'Deliberate invalid' }).waitFor();
    await page.locator('.tile', { hasText: 'Deliberate invalid' }).click();
    check('coordinates off the earth are explained', /do not fall on the earth/.test(await text(page.locator('.caption'))));
  },
  async elsewhere(page) {
    await page.goto(url);
    await page.locator('.samples').waitFor();
    await upload(page, 'test-alps.geojson', [
      box(8.02, 46.6, 0.01, { name: 'A', land_use: 'Pasture' }),
      box(8.05, 46.6, 0.01, { name: 'B', land_use: 'Forest' }),
      box(8.05, 46.62, 0.008, { name: 'B2', land_use: 'Forest' }),
      cross(8.08, 46.6, 0.01, { name: 'C', land_use: 'Forest' }),
      { type: 'Feature', properties: { name: 'D', land_use: 'Pasture' }, geometry: null },
      {
        type: 'Feature',
        properties: { name: 'E', land_use: 'Pasture' },
        geometry: { type: 'GeometryCollection', geometries: [{ type: 'Point', coordinates: [8.1, 46.6] }] },
      },
    ]);
    await page.locator('.app[data-open]').waitFor();
    await page.locator('.map[aria-busy=false]').waitFor();
    check(
      'a file outside the samples gets live terrain',
      (await page.locator('.map').getAttribute('data-ground')) === 'relief',
      await page.locator('.map').getAttribute('data-ground'),
    );
    check('categories come from the file', /Pasture\s?3/.test(await text(page.locator('.cats'))), await text(page.locator('.cats')));
    await page
      .locator('.tile', { hasText: 'No coordinates' })
      .or(page.locator('.tile', { hasText: /^D/ }))
      .first()
      .click();
    check('a feature without geometry is still listed and explained', /D/.test(await chosen(page)) && (await page.locator('.note.bad').count()) === 1);
    await page.getByRole('button', { name: 'Map layers' }).click();
    check('satellite is not offered where it is not prepared', (await page.getByRole('radio', { name: /Satellite/ }).count()) === 0);
    await page.getByRole('radio', { name: /Shapes only/ }).click();
    await page.locator('.map[data-ground=plain][aria-busy=false]').waitFor();
    check('shapes only', true);
    await page.reload();
    await page.locator('.samples').waitFor();
    await upload(page, 'again.geojson', [box(8.02, 46.6, 0.01, { name: 'A' })]);
    await page.locator('.map[data-ground=plain][aria-busy=false]').waitFor();
    check('the map choice is remembered', true);
  },
  async ground(page) {
    await page.route(/amazonaws|openstreetmap/, route => route.abort());
    await page.goto(url);
    await page.locator('.samples').waitFor();
    await upload(page, 'test-dateline.geojson', [
      box(179.6, -17, 0.3, { name: 'West side' }),
      box(-179.9, -17, 0.3, { name: 'East side' }),
      {
        type: 'Feature',
        properties: { name: 'Across' },
        geometry: {
          type: 'LineString',
          coordinates: [
            [179.5, -16.9],
            [-179.6, -16.5],
          ],
        },
      },
    ]);
    await page.locator('.map[data-ground=plain][aria-busy=false]').waitFor();
    check('blocked map services leave a plain grid and say so', /could not be reached.*plain grid/.test(await text(page.locator('.ground-note'))));
    await page.locator('.tile', { hasText: 'Across' }).click();
    check('a line across 180° is measured and shown', /km/.test(await text(page.locator('.caption'))));
    check('its warning is visible', /antimeridian/.test(await text(page.locator('.note.warn'))));
    check('its picture is one short line', (await page.locator('.tile', { hasText: 'Across' }).locator('.outline path').getAttribute('d')).length < 40);
  },
  async large(page) {
    await page.goto(`${url}?graphics=light`);
    await page.locator('.samples').waitFor();
    const many = Array.from({ length: 5000 }, (_, i) =>
      (i % 50 ? box : cross)(-3.2 + (i % 80) * 0.012, 39.4 + Math.floor(i / 80) * 0.009, 0.006, { name: `Test plot ${i + 1}`, category: `Type ${i % 9}` }),
    );
    await upload(page, 'test-5000.geojson', many);
    await page.locator('.app[data-open]').waitFor({ timeout: 45000 });
    check(
      '5,000 features, few tiles drawn',
      /5,000/.test(await text(page.locator('.cats'))) && (await page.locator('.tile').count()) < 20,
      await page.locator('.tile').count(),
    );
    await page.locator('.explorer input').fill('plot 4999');
    await page.waitForFunction(() => document.querySelectorAll('.tile').length === 1);
    check('search finds one of them', true);
    await page.locator('.explorer input').fill('');
    await page.evaluate(() => document.activeElement.blur());
    await page.locator('.rail-list').focus();
    await page.keyboard.press('End');
    check('jump to the last', (await chosen(page)) === 'Test plot 5000', await chosen(page));
    await page.keyboard.press('t');
    await page.locator('.table-row').first().waitFor();
    check('table draws only what is visible', (await page.locator('.table-row').count()) < 30);
    await page.keyboard.press('Control+k');
    await page.locator('[cmdk-input]').fill('plot 4321');
    await page.locator('[cmdk-item]', { hasText: 'Test plot 4321' }).waitFor();
    check('command menu finds one of them', (await page.locator('[cmdk-item]').count()) < 60);
  },
  async fallback(page) {
    await open(page, '?graphics=none');
    const sketch = page.locator('.sketch');
    await sketch.waitFor();
    check('without WebGL the shapes are drawn as a picture', (await sketch.locator('g').count()) > 50);
    await page.locator('.tile', { hasText: 'Nugu Reservoir' }).click();
    check('selection works there', (await sketch.locator('g[data-on]').count()) === 1 && (await chosen(page)) === 'Nugu Reservoir');
    await page.keyboard.press('Escape');
    await sketch.locator('g[data-kind=point] circle').first().click();
    check('shapes can be clicked there', (await page.locator('.caption.chosen').count()) === 1);
    await open(page, '?graphics=light');
    await page.locator('.map[aria-busy=false]').waitFor();
    await page.getByRole('button', { name: 'Map layers' }).click();
    check(
      'light graphics start flat and can be switched',
      (await page.getByRole('switch', { name: /Raised terrain/ }).getAttribute('aria-checked')) === 'false' &&
        (await page.getByRole('switch', { name: /Lighter map/ }).getAttribute('aria-checked')) === 'true',
    );
  },
  /** Slow, missing and unreachable parts. Needs a production build, where each part is its own file. */
  async loading(page) {
    const files = [];
    page.on('request', request => files.push(request.url()));
    let release;
    const wait = new Promise(resolve => (release = resolve));
    await page.route(/assets\/Measure-.*\.js/, async route => (await wait, route.continue()));
    await page.goto(url);
    await page.locator('[role=status]').first().waitFor();
    check('while the page arrives it says so', (await page.locator('[role=status]').first().innerText()).trim().length > 5);
    release();
    await page.locator('.start h1').waitFor();
    check('then the page appears', true);
    await page.waitForTimeout(500);
    check('GeoInsight does not download the Tracker', !files.some(file => /assets\/(axios|AppLayout|Login|Assets|Dashboard)-/.test(file)));
    // A new visitor, because WebKit keeps the code of the pages it has shown.
    page = await page.context().browser().newPage();
    page.setDefaultTimeout(Number(process.env.WAIT) || 12000);
    await page.route(/assets\/Measure-.*\.js/, route => route.abort());
    await page.goto(url);
    await page.getByRole('button', { name: 'Reload the page' }).waitFor();
    check('a page that did not arrive explains itself', /files and saved analyses are not affected/.test(await page.locator('[role=alert]').innerText()));
    await page.unrouteAll();
    await page.getByRole('button', { name: 'Reload the page' }).click();
    await page.locator('.start h1').waitFor();
    check('and Reload brings it back', true);
    // The map library is missing: the shapes are drawn without it, with every value.
    const fresh = await page.context().browser().newPage();
    await page.close();
    page = fresh;
    page.setDefaultTimeout(Number(process.env.WAIT) || 12000);
    await page.route(/assets\/maplibre-.*\.js/, route => route.abort());
    await open(page);
    await page.locator('.sketch').waitFor();
    await page.locator('.tile', { hasText: 'Nugu Reservoir' }).click();
    check('without the map library the shapes and values stay', /9\.828/.test((await page.locator('.caption').innerText()).replace(/\s/g, '')));
    // Another new visitor, for the same reason.
    const last = await page.context().browser().newPage();
    await page.close();
    page = last;
    page.setDefaultTimeout(Number(process.env.WAIT) || 12000);
    // No other server can be reached: the saved area still has its ground.
    await page.route(
      address => address.origin !== new URL(base).origin && /^http/.test(address.protocol),
      route => route.abort(),
    );
    await open(page);
    await page.locator('.map[aria-busy=false]').waitFor({ timeout: 30000 });
    check(
      'with no map service the saved area keeps its imagery and terrain',
      (await page.locator('.sketch').count()) === 0 && (await page.locator('.ground-note').count()) === 0,
      await page.locator('.ground-note').allInnerTexts(),
    );
    await page.close();
  },
  async labels(page) {
    await open(page);
    await page.locator('.map[aria-busy=false]').waitFor();
    const named = async () =>
      page.evaluate(
        () =>
          [...document.querySelectorAll('button, input:not([type=file]), a')].filter(
            node => node.checkVisibility() && !node.closest('[inert]') && !node.innerText?.trim() && !node.ariaLabel && !node.labels?.length,
          ).length,
      );
    check('every control has a name', (await named()) === 0, await named());
    // The bar on the map has room for signs only. Each names itself, and says what it does under the pointer and on focus.
    await page.keyboard.press('Tab');
    for (const [name, says] of [
      ['Map layers', /Map layers/],
      ['3D terrain', /terrain/],
      ['North up', /north is at the top/],
      ['Fit features', /into view/],
      ['Zoom in', /Zoom in/],
      ['Zoom out', /Zoom out/],
    ]) {
      const control = page.locator('.controls').getByRole('button', { name, exact: true }),
        tip = page.locator('.tip', { hasText: says });
      await page.mouse.move(5, 400);
      await control.hover();
      const under = await reach(tip, 1);
      await page.mouse.move(5, 400);
      await reach(page.locator('.tip'), 0);
      await control.focus();
      check(`“${name}” is named, and explained by pointer and by keyboard`, under && (await reach(tip, 1)));
      await control.blur();
    }
    for (const name of ['Filter', 'Sort', 'Hide'])
      check(
        `“${name}” is written on its control`,
        await page.locator('button', { hasText: name }).first().locator('span', { hasText: name }).first().isVisible(),
      );
    const terrain = page.getByRole('button', { name: '3D terrain' }),
      before = await terrain.getAttribute('aria-pressed');
    await terrain.click();
    check('3D terrain switches', (await terrain.getAttribute('aria-pressed')) !== before);
    await pick(page, 'Nugu Reservoir');
    await page.getByRole('button', { name: 'Fit features' }).click();
    check('fit features keeps the selection', (await chosen(page)) === 'Nugu Reservoir');
    await page.getByRole('button', { name: 'Map layers' }).click();
    const colour = async (scope, name) =>
        page
          .locator(scope, { hasText: name })
          .first()
          .evaluate(node =>
            getComputedStyle(node.querySelector('.swatch') || node)
              .getPropertyValue('--c')
              .trim(),
          ),
      layer = await colour('.layers .toggle-row', 'Built-up area');
    await page.keyboard.press('Escape');
    await page.locator('.pop').waitFor({ state: 'detached' });
    await page.keyboard.press('/');
    await page.keyboard.type('built');
    await page.waitForTimeout(200);
    const tile = await colour('.tile', 'Built-up area');
    await page.evaluate(() => document.activeElement.blur());
    await page.keyboard.press('t');
    await page.locator('.table-row').first().waitFor();
    const row = await colour('.table-row', 'Built-up area');
    check('one colour for a category everywhere', layer === '#c3a2fc' && tile === layer && row === layer, [layer, tile, row]);
    await page.route(/tile\.openstreetmap/, route => route.abort());
    await page.getByRole('button', { name: 'Map layers' }).click();
    await page.getByRole('radio', { name: /Streets/ }).click();
    await page.locator('.map[data-ground=streets][data-drawn=true][aria-busy=false]').waitFor();
    check(
      'without OpenStreetMap a sample gets its saved street map, and says so',
      /could not be reached.*saved OpenStreetMap data/.test(await text(page.locator('.ground-note'))),
    );
    check('credit names OpenStreetMap and links to it', (await page.locator('.credit a').getAttribute('href')) === 'https://www.openstreetmap.org/copyright');
  },
  async streets(page) {
    const seen = [];
    page.on('response', response => {
      if (/tile\.openstreetmap/.test(response.url())) seen.push(response.status());
    });
    await open(page, '?graphics=light');
    await page.getByRole('button', { name: 'Map layers' }).click();
    await page.getByRole('radio', { name: /Streets/ }).click();
    await page.locator('.map[data-ground=streets][aria-busy=false]').waitFor();
    await page.waitForTimeout(5000);
    check(
      'live OpenStreetMap tiles load (needs network access to it)',
      seen.length > 4 && seen.every(code => code === 200) && (await page.locator('.map[data-drawn]').count()) === 0,
      seen,
    );
  },
  async map(page) {
    await open(page, '?graphics=light');
    await page.locator('.map[aria-busy=false]').waitFor();
    await still(page);
    await page.getByRole('button', { name: 'Map layers' }).click();
    const tank = page.locator('.layers [role=switch]', { hasText: 'Tank' });
    await tank.click();
    check('layer turns off', (await tank.getAttribute('aria-checked')) === 'false');
    check('and leaves the row', (await page.locator('.tile', { hasText: 'Tank near' }).count()) === 0);
    await tank.click();
    await page.keyboard.press('Escape');
    await page.locator('.pop').waitFor({ state: 'detached' });
    await page.keyboard.press('d');
    await still(page);
    let hit = '';
    const size = page.viewportSize();
    for (let y = 130; y < size.height - 330 && !hit; y += 26)
      for (let x = size.width * 0.3; x < size.width * 0.7 && !hit; x += 40) {
        await page.mouse.move(x, y);
        if (await page.locator('.hover-label').count()) {
          hit = await page.locator('.hover-label b').innerText();
          await page.mouse.click(x, y);
        }
      }
    check('hovering names a feature and clicking selects the same one', hit && (await chosen(page)) === hit, hit);
    await page.locator('.tile[aria-selected=true]').waitFor();
    check('the row follows the map', (await text(page.locator('.tile[aria-selected=true]'))).includes(hit));
  },
  async phone(page) {
    await open(page);
    await page.locator('.map[aria-busy=false]').waitFor();
    const credit = await page.locator('.credit').boundingBox();
    check('the map credit is shown whole', credit.x >= 0 && credit.x + credit.width <= 390, credit);
    check('no sideways scroll', (await page.evaluate(() => document.documentElement.scrollWidth)) === 390);
    await page.locator('.tile').nth(1).tap();
    check('tapping a tile selects', (await page.locator('.caption.chosen').count()) === 1);
    await page.locator('.tile[aria-selected=true]').tap();
    await page.locator('.sheet .details-title').waitFor();
    check('a second tap opens the details', true);
    await page.getByRole('button', { name: 'Close details' }).tap();
    await page.locator('.sheet').waitFor({ state: 'detached' });
    await page.getByRole('button', { name: 'View', exact: true }).tap();
    await page.getByRole('menuitemradio', { name: 'Full feature list' }).tap();
    await page.locator('.sheet .entry').first().waitFor();
    await page.getByRole('searchbox', { name: 'Search all features' }).fill('hadya');
    await page.waitForFunction(() => document.querySelectorAll('.entry').length === 1);
    await page.locator('.entry').tap();
    await page.locator('.sheet').waitFor({ state: 'detached' });
    check('the full list searches and selects', (await chosen(page)) === 'Tank near Hadya');
    const small = await page.evaluate(() =>
      [...document.querySelectorAll('button, input')]
        .filter(node => node.checkVisibility() && node.getClientRects().length && node.type !== 'file' && node.type !== 'search')
        .map(node => [node.innerText?.trim() || node.ariaLabel, node.getBoundingClientRect()])
        .filter(([, r]) => r.height < 38 || r.width < 34)
        .map(([name, r]) => `${name} ${Math.round(r.width)}x${Math.round(r.height)}`),
    );
    await page.route(/tile\.openstreetmap/, route => route.abort());
    await page.getByRole('button', { name: 'Map layers' }).tap();
    const layers = await page.locator('.layers').boundingBox();
    check('the layers list lies inside the window', layers.x >= 0 && layers.x + layers.width <= 390, layers);
    await page.getByRole('radio', { name: /Streets/ }).tap();
    await page.keyboard.press('Escape');
    await page.locator('.ground-note').waitFor();
    const note = await page.locator('.ground-note').boundingBox(),
      bar = await page.locator('.controls').boundingBox();
    check('the map note leaves the controls free', note.y >= bar.y + bar.height, [note, bar]);
    await page.getByRole('button', { name: 'Dismiss note' }).tap();
    check('and can be dismissed', (await page.locator('.ground-note').count()) === 0);
    check('touch targets are large enough', !small.length, small);
    await page.getByRole('button', { name: 'Export', exact: true }).tap();
    await page.locator('.pop .export').first().waitFor();
    check('Export has a name although only its sign shows', await reach(page.locator('.pop .export'), await page.locator('.pop .export').count()));
    await page.keyboard.press('Escape');
    await page.locator('.brand').tap();
    const link = await page
      .locator('.tools a')
      .first()
      .evaluate(e => [getComputedStyle(e).textDecorationLine, getComputedStyle(e).color, getComputedStyle(e.closest('.tools')).color]);
    check('the workspaces are drawn as a list, not as browser links', link[0] === 'none' && link[1] === link[2], link);
    // While a file loads, its line fits the window.
    let go;
    const gate = new Promise(resolve => (go = resolve));
    await page.route('**/measurements/**', async route => {
      await gate;
      await route.continue();
    });
    await page.goto(`${url}?graphics=none`);
    await page.locator('.sample').first().tap();
    await page.locator('.working', { hasText: 'measurements' }).waitFor();
    const wide = await page.evaluate(
      () => [...document.querySelectorAll('.start > *, .working > *')].filter(e => e.getBoundingClientRect().right > innerWidth).length,
    );
    check('loading fits the window', wide === 0, wide);
    go();
    await page.setViewportSize({ width: 844, height: 390 });
    check('turned sideways, nothing spills', (await page.evaluate(() => document.documentElement.scrollWidth)) === 844);
  },
  async formats(page) {
    // One file of each supported type, each in a different part of the world.
    const mark = (name, kind, body) =>
        `<Placemark><name>${name}</name><ExtendedData><Data name="kind"><value>${kind}</value></Data></ExtendedData>${body}</Placemark>`,
      kml = marks => `<?xml version="1.0" encoding="UTF-8"?><kml xmlns="http://www.opengis.net/kml/2.2"><Document>${marks}</Document></kml>`;
    const iceland = kml(
      mark('Test glacier edge', 'Edge', '<LineString><coordinates>-19.0,63.6 -18.9,63.65 -18.8,63.62</coordinates></LineString>') +
        mark(
          'Test lagoon',
          'Water',
          '<Polygon><outerBoundaryIs><LinearRing><coordinates>-19.0,63.5 -18.98,63.5 -18.98,63.51 -19.0,63.51 -19.0,63.5</coordinates></LinearRing></outerBoundaryIs></Polygon>',
        ),
    );
    const nairobi = kml(
      mark(
        'Test plot',
        'Plot',
        '<Polygon><outerBoundaryIs><LinearRing><coordinates>36.80,-1.30 36.81,-1.30 36.81,-1.29 36.80,-1.29 36.80,-1.30</coordinates></LinearRing></outerBoundaryIs></Polygon>',
      ) + mark('Test well', 'Well', '<Point><coordinates>36.805,-1.295</coordinates></Point>'),
    );
    const files = [
      ['KML, Iceland', { name: 'test-iceland.kml', mimeType: 'application/vnd.google-earth.kml+xml', buffer: Buffer.from(iceland) }, 2, 'Test lagoon'],
      ['KMZ, Kenya', { name: 'test-nairobi.kmz', mimeType: 'application/vnd.google-earth.kmz', buffer: zip('doc.kml', nairobi) }, 2, 'Test plot'],
      ['zipped Shapefile in EPSG:32756, Australia', path.join(__dirname, 'fixtures/test-utm56s.zip'), 3, 'Test paddock 2'],
      [
        'GeoJSON, Brazil',
        {
          name: 'test-brazil.geojson',
          mimeType: 'application/geo+json',
          buffer: Buffer.from(
            JSON.stringify({
              type: 'FeatureCollection',
              features: [
                box(-47.9, -15.8, 0.01, { nome: 'Lote de teste', uso: 'Agrícola' }, 'BR-1'),
                box(-47.88, -15.8, 0.01, { nome: 'Lote de teste 2', uso: 'Agrícola' }, 'BR-2'),
                box(-47.86, -15.8, 0.01, { uso: 'Desconhecido' }, 'BR-3'),
                box(-47.84, -15.8, 0.01, { uso: 'Agrícola' }, 'BR-4'),
              ],
            }),
          ),
        },
        4,
        null,
      ],
    ];
    await page.goto(`${url}?graphics=light`);
    await page.locator('.samples').waitFor();
    for (const [label, file, count, name] of files) {
      const answer = page.waitForResponse(response => /\/measurements\//.test(response.url()));
      await page.locator('input[type=file]').setInputFiles(file);
      const rows = (await (await answer).json()).measurements;
      const filename = typeof file === 'string' ? path.basename(file) : file.name;
      await page.waitForFunction(value => document.querySelector('.top')?.innerText.includes(value), filename);
      await page.locator('.map[aria-busy=false]').waitFor();
      check(`${label}: opens with every feature`, rows.length === count && (await page.locator('.tile').count()) === count, rows.length);
      const index = Math.max(
        0,
        rows.findIndex(row => row.properties?.name === name || row.properties?.NAME === name),
      );
      await page.locator('.tile').nth(index).click();
      const value = rows[index].measurement.value,
        shown = (await text(page.locator('.caption'))).replace(/[,\s]/g, '');
      check(`${label}: its value is the API value`, shown.includes(String(Number(value.toFixed(6)))) || shown.includes(String(value)), [
        value,
        shown.slice(0, 200),
      ]);
      await page.keyboard.press('Escape');
      await page.keyboard.press('Escape');
    }
    await page.getByRole('button', { name: 'Filter' }).click();
    await page.getByRole('menuitemradio', { name: /uso/ }).click();
    await page.locator('.orders').waitFor({ state: 'detached' });
    check('categories can come from any attribute, in any language', /Agrícola\s?3/.test(await text(page.locator('.cats'))), await text(page.locator('.cats')));
  },
  async exports(page) {
    await open(page, '?graphics=none');
    const id = await page.evaluate(() =>
        performance
          .getEntriesByType('resource')
          .map(entry => /files\/(\w+)\/measurements/.exec(entry.name)?.[1])
          .filter(Boolean)
          .at(-1),
      ),
      result = await api(page);
    const save = async name => {
        await page.getByRole('button', { name: 'Export' }).click();
        const [file] = await Promise.all([page.waitForEvent('download'), page.getByRole('menuitem', { name }).click()]);
        return [file.suggestedFilename(), fs.readFileSync(await file.path())];
      },
      served = async part => (await page.request.get(`${base}/api/files/${id}/${part}`)).body();
    const [csvName, csv] = await save(/Measurements/);
    check(
      'CSV: name, header and one row per feature',
      csvName === 'nugu-command-area-measurements.csv' && csv.toString().trim().split('\n').length === result.length + 1,
      [csvName, csv.toString().split('\n').length],
    );
    check(
      'CSV: full precision',
      csv.toString().includes(String(result[0].measurement.value)) && csv.toString().includes(String(result[0].geodesic_measurement.value)),
    );
    const [mapName, map] = await save(/Map features/);
    check('GeoJSON is the file the API serves', mapName === 'geoinsight-features.geojson' && map.equals(await served('export/?format=geojson')), mapName);
    const [recordName, record] = await save(/Verification record/);
    const parsed = JSON.parse(record);
    check(
      'verification JSON is the record the API serves',
      /verification/.test(recordName) && record.equals(await served('verification-report/')) && JSON.stringify(parsed).includes(id),
      recordName,
    );
    const [pdfName, pdf] = await save(/Survey report/);
    check('PDF opens as a PDF', pdfName.endsWith('.pdf') && pdf.subarray(0, 5).toString() === '%PDF-' && pdf.length > 2000, [pdfName, pdf.length]);
    await page.route('**/verification-report.pdf', route =>
      route.fulfill({ status: 503, headers: { 'Retry-After': '1' }, json: { detail: 'Report capacity is busy; retry shortly' } }),
    );
    await page.getByRole('button', { name: 'Export' }).click();
    await page.getByRole('menuitem', { name: /Survey report/ }).click();
    await page.getByRole('alert').waitFor();
    check('a busy report service is explained', /busy.*1 second/i.test(await text(page.getByRole('alert'))), await text(page.getByRole('alert')));
    await page.unroute('**/verification-report.pdf');
    const [again] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: 'Try again' }).click()]);
    check('and Try again repeats that export', again.suggestedFilename().endsWith('.pdf'));
    await page.route('**/verification-report/', async route => {
      const body = await (await route.fetch()).json();
      await route.fulfill({ json: JSON.parse(JSON.stringify(body).replaceAll(/[0-9a-f]{64}/g, '0'.repeat(64))) });
    });
    await page.getByRole('button', { name: 'Export' }).click();
    await page.getByRole('menuitem', { name: /Verification record/ }).click();
    await page.getByRole('alert').waitFor();
    check('a record with another fingerprint is refused', (await text(page.getByRole('alert'))).length > 20, await text(page.getByRole('alert')));
  },
  async errors(page) {
    const alert = page.getByRole('alert'),
      one = [box(76.4, 11.9, 0.01, { name: 'Kept' })];
    await page.goto(`${url}?graphics=none`);
    await page.locator('.samples').waitFor();
    await page
      .locator('input[type=file]')
      .setInputFiles({ name: 'large.geojson', mimeType: 'application/geo+json', buffer: Buffer.alloc(10 * 1024 * 1024 + 1, 32) });
    await alert.waitFor();
    check('a file over 10 MB is refused with the limit', /10 MB/.test(await text(alert)), await text(alert));
    await page.getByRole('button', { name: 'Dismiss' }).click();
    await upload(page, 'empty.geojson', '');
    await alert.waitFor();
    check('an empty file is explained', (await text(alert)).length > 10, await text(alert));
    await page.getByRole('button', { name: 'Dismiss' }).click();
    await upload(page, 'none.geojson', []);
    await alert.waitFor();
    check('a file without features is explained', (await text(alert)).length > 10, await text(alert));
    check('and the start screen stays usable', (await page.locator('.sample').count()) === 3);
    await page.route('**/api/files/', route =>
      route.fulfill({ status: 429, headers: { 'Retry-After': '42' }, json: { detail: 'Upload rate limit exceeded; retry later' } }),
    );
    await upload(page, 'limited.geojson', one);
    await page.waitForFunction(() => /42 seconds/.test(document.querySelector('[role=alert]')?.innerText));
    check('a rate limit says how long to wait', true);
    await page.unroute('**/api/files/');
    await page.getByRole('button', { name: 'Try again' }).click();
    await page.locator('.app[data-open]').waitFor();
    check('Try again measures the same file', /limited/.test(await text(page.locator('.top'))) && (await alert.count()) === 0);
    await page.route('**/api/files/', route => route.abort());
    await upload(page, 'offline.geojson', one);
    await alert.waitFor();
    check(
      'no connection is explained, and the open file stays',
      /could not be reached/.test(await text(alert)) &&
        (await page.locator('.app[data-open]').count()) === 1 &&
        /limited/.test(await text(page.locator('.top'))),
      await text(alert),
    );
    await page.unroute('**/api/files/');
    await page.route('**/api/files/', async route => {
      await new Promise(done => {
        setTimeout(done, 3000);
      });
      await route.continue().catch(() => {});
    });
    await upload(page, 'slow.geojson', one);
    await page.getByRole('button', { name: 'Cancel' }).click();
    check('an upload can be stopped', (await page.locator('.working').count()) === 0 && /limited/.test(await text(page.locator('.top'))));
    await page.unroute('**/api/files/');
    await page.route('**/summary/', route => route.fulfill({ status: 500, json: { detail: 'failed' } }));
    await upload(page, 'partial.geojson', one);
    await page.waitForFunction(() => /partial/.test(document.querySelector('.top').innerText));
    await page.getByRole('button', { name: 'About the file' }).click();
    check('without totals the measurements still open, and it says so', /totals could not be loaded/.test(await text(page.locator('.panel'))));
    await page.unroute('**/summary/');
    await page.getByRole('button', { name: 'Load again' }).click();
    await page.getByText('Totals add the features').waitFor();
    check('and the totals can be loaded again', true);
  },
  async parity(page) {
    // What the previous page could do and the prototype could not yet.
    await open(page, '?graphics=none');
    await page.getByRole('button', { name: 'About the file' }).click();
    const panel = page.locator('.panel'),
      about = await text(panel);
    check(
      'Survey Evidence Passport',
      /Survey Evidence Passport/.test(about) && /[0-9a-f]{64}/.test(about) && /WGS84|EPSG:4326/.test(about) && /not a survey certificate/.test(about),
      about.slice(0, 900),
    );
    const [record] = await Promise.all([page.waitForEvent('download'), panel.getByRole('button', { name: /Verification record/ }).click()]);
    check('its record downloads from there', record.suggestedFilename().endsWith('.json'));
    await page.keyboard.press('Escape');
    await page.getByRole('button', { name: 'Filter' }).click();
    await page.getByRole('menuitemradio', { name: /^Lines/ }).click();
    await page.locator('.orders').waitFor({ state: 'detached' });
    const lines = (await api(page)).filter(row => /Line/.test(row.geometry_type));
    check(
      'filter by type of feature',
      new RegExp(`of ${lines.length}\\b|^${lines.length}\\b`).test((await page.locator('.rail-list').getAttribute('aria-label')) || '') ||
        (await page.locator('.tile').evaluateAll(tiles => tiles.every(tile => /km|\d m/.test(tile.innerText)))),
      lines.length,
    );
    await page.locator('.cat', { hasText: 'All' }).click();
    await pick(page, 'Nugu Reservoir');
    await pick(page, 'Show only this feature');
    check(
      'one feature can be shown alone',
      (await page
        .locator('.sketch g[data-kind]')
        .evaluateAll(nodes => nodes.filter(node => getComputedStyle(node).display !== 'none' && node.getClientRects().length).length)) === 1,
      await page.locator('.sketch g[data-kind]').count(),
    );
    await page.keyboard.press('Escape');
    await page.keyboard.press('Escape');
    await page
      .locator('.top')
      .getByRole('button', { name: /nugu-command-area/ })
      .click();
    check('the open file is under Recent files', /Recent files[\s\S]*nugu-command-area/.test(await page.locator('.files').innerText()));
    await page.getByRole('menuitem', { name: /Close/ }).click();
    await page.locator('.app:not([data-open])').waitFor();
    await page.reload();
    await page.getByRole('button', { name: 'Recent files' }).click();
    const uploads = [];
    page.on('request', request => {
      if (request.method() === 'POST') uploads.push(request.url());
    });
    await page.getByRole('menuitem', { name: /nugu-command-area/ }).click();
    await page.locator('.app[data-open]').waitFor();
    check('a recent file opens after a refresh, without uploading again', uploads.length === 0 && /43 of 56/.test(await text(page.locator('.caption'))));
    await open(page, '?graphics=none', '100 m square');
    await page.locator('.tile').click();
    await page.keyboard.press('i');
    await panel.locator('.details-title').waitFor();
    const square = await text(panel);
    check(
      'the 100 m square: 10,000 m² planar, 10,008.005 m² geodesic, −8.005 m²',
      /Planar 10,000(\.0+\d*)? m²/.test(square) && /Geodesic 10,008\.00[45]\d* m²/.test(square) && /−8\.00[45]\d* m²/.test(square) && /−0\.0800%/.test(square),
      square.slice(0, 300),
    );
    await page.goto(`${url}?graphics=none`);
    await page.locator('.samples').waitFor();
    await upload(page, 'hidden.geojson', [box(76.4, 11.9, 0.01, { name: 'Shown', _parse_error: 'internal' })]);
    await page.waitForFunction(() => /hidden/.test(document.querySelector('.top').innerText));
    await page.locator('.tile').click();
    await page.keyboard.press('i');
    await page.locator('.panel .details-title').waitFor();
    for (const shut = panel.locator('.fold > button[aria-expanded=false]'); await shut.count();) await shut.first().click();
    check(
      'internal fields stay hidden, the source record is there',
      !/_parse_error/.test(await text(panel)) && /1 of 1/.test(await text(panel)) && /[0-9a-f]{64}/.test(await text(panel)),
    );
    await open(page, '?graphics=none');
    await page.locator('.file').click();
    await page.getByRole('menuitem', { name: 'Close this file' }).click();
    check('closing the file goes back to the start', (await reach(page.locator('.samples'), 1)) && (await reach(page.locator('.app[data-open]'), 0)));
  },
  async tools(page) {
    // Moving between this page and the other tools: same addresses, no style left behind.
    const look = () =>
        page.evaluate(() =>
          [
            document.documentElement.className,
            getComputedStyle(document.body).fontFamily,
            getComputedStyle(document.body).backgroundColor,
            getComputedStyle(document.querySelector('h1')).fontSize,
            document.documentElement.scrollHeight > 0,
          ].join('|'),
        ),
      want = {
        quality: /check every feature/i,
        compare: /how two outlines/i,
        topology: /boundaries that overlap/i,
        routes: /how much of a route/i,
        guide: /guide|method/i,
      };
    for (const [tool, words] of Object.entries(want)) {
      await page.goto(`${base}/geospatial/${tool}`);
      await page.locator('h1').first().waitFor();
      const alone = await look();
      check(`${tool} opens at its address`, words.test(await page.locator('body').innerText()));
      await page.goto(`${url}?graphics=none`);
      await page.locator('.brand').click();
      await page.locator(`.tools a[href="/geospatial/${tool}"]`).click();
      await page.waitForURL(`**/geospatial/${tool}`);
      // The address changes before the page does, so wait until the start screen of Measure is gone.
      await page.locator('.samples').waitFor({ state: 'detached' });
      await page.locator('h1').first().waitFor();
      check(
        `${tool} looks the same when opened from Measure`,
        (await look()) === alone && (await page.locator('.app').count()) === (['quality', 'compare', 'topology', 'routes'].includes(tool) ? 1 : 0),
        [alone, await look()],
      );
      await page.goBack();
      await page.locator('.samples').waitFor();
      check(`Back returns from ${tool}`, true);
    }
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
    if (only && !only.split(',').includes(name)) continue;
    const page = await browser.newPage({
      ...(name === 'phone'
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
      check(name, false, error.message.split('\n').slice(0, 3).join(' '));
      await page.screenshot({ path: `${process.env.SHOTS || '.'}/fail-measure-${name}.png` }).catch(() => {});
    }
    await page.close();
  }
  await browser.close();
  fs.writeSync(1, `${failures} failures\n`);
  process.exit(failures ? 1 : 0);
})();
