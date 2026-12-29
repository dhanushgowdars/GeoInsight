/* global document, window, getComputedStyle, location */
// Checks the guide and the page-not-found screen in a real browser, and measures again every value that the guide states.
// usage: node tools/verify-guide.cjs BASE_URL [group,group]     BASE_URL serves both the page and /api. BROWSER=firefox or webkit for another engine.
const playwright = require('playwright');
const process = require('node:process');
const fs = require('node:fs');
const path = require('node:path');
const [, , base, only] = process.argv,
  url = `${base}/geospatial/guide`,
  root = path.resolve(__dirname, '../..');
let failures = 0;
const check = (name, value, note = '') => {
  if (!value) failures += 1;
  console.log(`${value ? 'ok  ' : 'FAIL'} ${name}${value ? '' : `  ${JSON.stringify(note)}`}`);
};
const open = async (page, end = '') => {
  await page.goto(url + end);
  await page.locator('.guide h1').waitFor();
};
const api = async (route, body) => {
  const reply = await fetch(base + route, body);
  if (!reply.ok) throw new Error(`${route} ${reply.status}`);
  return reply.json();
};
const send = async name => {
  const form = new FormData();
  form.append('file', new Blob([fs.readFileSync(path.join(root, 'frontend/public/samples', name))]), name);
  return (await api('/api/files/', { method: 'POST', body: form })).id;
};
const analyse = (kind, body) => api(`/api/analysis/${kind}`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) });

const groups = {
  async content(page) {
    await open(page);
    check('there is one main heading', (await page.locator('h1').count()) === 1);
    const titles = await page.locator('main section > h2').allTextContents(),
      links = await page.locator('.contents a').allTextContents();
    check('the contents list every section in order', titles.length === 13 && titles.join() === links.join(), [titles, links]);
    const lost = await page.evaluate(() =>
      [...document.querySelectorAll('.contents a')].map(link => link.getAttribute('href').slice(1)).filter(id => !document.getElementById(id)),
    );
    check('every entry in the contents leads to a section', !lost.length, lost);
    const tools = await page.locator('.workspace-note .go').evaluateAll(all => all.map(link => link.getAttribute('href')));
    check(
      'all five workspaces are explained and linked',
      tools.join() === ['', '/compare', '/routes', '/quality', '/topology'].map(end => `/geospatial${end}`).join(),
      tools,
    );
    const jumps = await page.evaluate(() => {
      const levels = [...document.querySelectorAll('h1,h2,h3,h4')].map(head => +head.tagName[1]);
      return levels.filter((level, index) => index && level > levels[index - 1] + 1);
    });
    check('no heading level is skipped', !jumps.length, jumps);
    await page.evaluate(() => document.querySelectorAll('img').forEach(image => (image.loading = 'eager')));
    await page.waitForFunction(() => [...document.images].every(image => image.complete));
    const images = await page.evaluate(() => [...document.images].map(image => [image.naturalWidth > 0, image.alt.length > 30]));
    check('every picture loads and is described', images.length === 6 && images.flat().every(Boolean), images);
    const drawings = await page.locator('svg.drawing').evaluateAll(all => all.map(one => one.getAttribute('aria-label') || one.getAttribute('aria-hidden')));
    check('every drawing has a description, or its text is beside it', drawings.length === 7 && drawings.every(Boolean), drawings);
    const shouting = await page.evaluate(
      () => [...document.querySelectorAll('.guide *')].filter(node => getComputedStyle(node).textTransform === 'uppercase').length,
    );
    check('no label is set in capitals', !shouting);
  },

  async facts(page) {
    await open(page);
    const text = async id => (await page.locator(`#${id}`).innerText()).replace(/\s+/g, ' ');
    const nugu = await api(`/api/files/${await send('nugu-command-area.geojson')}/measurements/`),
      lake = nugu.measurements[0],
      group = value => {
        const [whole, part] = String(Math.abs(value)).split('.');
        return `${value < 0 ? '−' : ''}${Number(whole).toLocaleString('en-IN')}${part ? `.${part}` : ''}`;
      };
    const methods = await text('planar-geodesic');
    check('the reservoir’s planar value is the server’s', methods.includes(`${group(lake.measurement.value)} m²`), lake.measurement);
    check('the reservoir’s geodesic value is the server’s', methods.includes(`${group(lake.geodesic_measurement.value)} m²`), lake.geodesic_measurement);
    check('the difference is the server’s', methods.includes(`${group(lake.geodesic_measurement.difference)} m²`), lake.geodesic_measurement);
    check('the first example has the number of features stated', nugu.feature_count === 56, nugu.feature_count);
    const square = (await api(`/api/files/${await send('plot-utm43n.zip')}/measurements/`)).measurements[0];
    check('the square measures 10,000 m² with a perimeter of 400 m', square.measurement.value === 10000 && square.evidence.perimeter_m === 400, square);
    check('the square differs by the share in the drawing', square.geodesic_measurement.relative_difference_percent.toFixed(4) === '-0.0800', square);
    const quality = await api(`/api/files/${await send('quality_demo.geojson')}/quality/`);
    check(
      'the quality file has the three outcomes',
      JSON.stringify(quality).includes('TRANSFORM_FAILED') && quality.summary.total_features === 3,
      quality.summary,
    );
    const change = await analyse('compare', { baseline_file_id: await send('c4a_baseline.geojson'), current_file_id: await send('c4a_current.geojson') });
    check(
      'the comparison gives 5,000 m² three times',
      ['added_area_m2', 'removed_area_m2', 'overlap_area_m2'].every(key => Math.abs(change.metrics[key] - 5000) < 0.01),
      change.metrics,
    );
    const overlap = await analyse('topology', { file_id: await send('c4a_topology.geojson') });
    check(
      'the topology file has one overlap of 5,000 m²',
      overlap.overlap_pair_count === 1 && Math.abs(overlap.overlap_issues[0].overlap_area_m2 - 5000) < 0.01,
      overlap,
    );
    const crossing = await analyse('route-zones', { route_file_id: await send('c4a_route.geojson'), zone_file_id: await send('c4a_zone.geojson') }),
      line = crossing.routes[0];
    check(
      'the route has 40 m inside and 100 m outside',
      [line.length_m, line.inside_any_zone_m, line.outside_all_zones_m].every((value, index) => Math.abs(value - [140, 40, 100][index]) < 0.01),
      line,
    );
    const source = name => fs.readFileSync(path.join(root, 'app/services/geospatial', name), 'utf8'),
      limit = (file, name) => {
        const value = source(file).match(new RegExp(`^${name} = ([\\d_* ]+)`, 'm'))[1];
        return value
          .replaceAll('_', '')
          .split('*')
          .reduce((all, one) => all * Number(one), 1);
      };
    const files = await text('files'),
      engine = 'engine.py',
      overlay = 'spatial_intelligence.py';
    const stated = {
      upload: [`${limit(engine, 'MAX_UPLOAD_BYTES') / 2 ** 20} MB`, `${limit(engine, 'MAX_EXPANDED_BYTES') / 2 ** 20} MB once unzipped`],
      features: [`Features in Measure and Survey quality ${group(limit(engine, 'MAX_FEATURES'))}`],
      points: [`Points in one shape ${group(limit(engine, 'MAX_VERTICES'))}`],
      analysis: [`Features in Compare, Topology and Routes ${limit(overlay, 'MAX_ANALYSIS_FEATURES')} in each file`],
      parcels: [`Parcels in Topology ${limit(overlay, 'MAX_TOPOLOGY_POLYGONS')}`],
      routes: [`Routes or zones ${limit(overlay, 'MAX_ROUTE_GEOMETRIES')} of each`],
      extent: [`${limit(overlay, 'MAX_STUDY_DIAGONAL_M') / 1000} km from corner to corner`],
    };
    for (const [name, values] of Object.entries(stated))
      check(
        `the stated limit is the server’s: ${name}`,
        values.every(value => files.includes(value)),
        [values, files],
      );
    const listed = await page.locator('.endpoints th code').allTextContents(),
      known = Object.keys((await api('/openapi.json')).paths);
    const absent = listed.map(route => route.split('?')[0]).filter(route => !known.includes(route));
    check('every address in the API table exists', listed.length === 12 && !absent.length, absent);
    const missing = [];
    for (const [name, count] of [
      ['village-survey', 834],
      ['field-parcels', 25],
      ['park-roads', 6],
    ]) {
      const found = JSON.parse(fs.readFileSync(path.join(root, `frontend/public/samples/examples/${name}.geojson`))).features.length;
      if (found !== count || !(await text('examples')).includes(String(count))) missing.push([name, found]);
    }
    check('the examples have the numbers of features stated', !missing.length, missing);
  },

  async questions(page) {
    await open(page);
    const ask = page.locator('.ask-one'),
      count = page.locator('.ask-tools [role=status]');
    check('there are twelve questions', (await ask.count()) === 12 && (await count.innerText()) === '12 of 12');
    const search = page.getByRole('searchbox', { name: 'Search the questions' });
    await search.fill('zone');
    const some = await ask.count();
    check('search narrows the list and says how many are left', some > 0 && some < 12 && (await count.innerText()) === `${some} of 12`, some);
    await search.fill('qqq');
    check('an empty search says so', await page.getByText('No question matches.').isVisible());
    await page.getByRole('button', { name: 'Show all questions' }).click();
    check('and one press brings them back', (await ask.count()) === 12 && (await search.inputValue()) === '');
    await page.getByRole('button', { name: 'Measurements', exact: true }).click();
    check(
      'a topic filters the list',
      (await ask.count()) === 4 && (await page.locator('.ask-tools [aria-pressed=true]').innerText()) === 'Measurements',
      await ask.count(),
    );
    await page.getByRole('button', { name: 'All', exact: true }).click();
    await ask.first().locator('summary').focus();
    await page.keyboard.press('Enter');
    check('a question opens from the keyboard', await ask.first().locator('p').isVisible());
  },

  async moving(page) {
    await open(page);
    const at = id => page.evaluate(name => document.getElementById(name).getBoundingClientRect().top, id);
    await page.locator('.contents a', { hasText: 'Keyboard shortcuts' }).click();
    await page.waitForFunction(() => Math.abs(document.getElementById('keys').getBoundingClientRect().top - 88) < 3);
    await page.locator('.contents a[aria-current]', { hasText: 'Keyboard shortcuts' }).waitFor();
    check('the contents jump to a section and mark it', page.url().endsWith('#keys'));
    await page.goBack();
    check('Back returns to the start of the guide', page.url() === url || page.url().endsWith('/guide'), page.url());
    await open(page, '#limits');
    await page.waitForFunction(() => Math.abs(document.getElementById('limits').getBoundingClientRect().top - 88) < 3).catch(() => {});
    check('a link to a section opens it there', Math.abs((await at('limits')) - 88) < 3, await at('limits'));
    await page.keyboard.press('End');
    await page.locator('.contents a[aria-current]', { hasText: 'REST API' }).waitFor();
    check('End scrolls to the last section', true);
    await page.locator('.brand').click();
    await page.getByRole('menuitem', { name: /^Measure/ }).click();
    await page.locator('.start h1').waitFor();
    check(
      'leaving the guide gives the workspace its fixed page back',
      await page.evaluate(() => !document.documentElement.classList.contains('reading') && document.documentElement.scrollHeight === window.innerHeight),
    );
    await page.goto(url);
    await page.locator('.workspace-note .go').nth(3).click();
    await page.locator('.start h1').waitFor();
    check('“Open Survey quality” opens it', page.url().endsWith('/geospatial/quality'), page.url());
  },

  async phone(page) {
    await page.setViewportSize({ width: 390, height: 844 });
    await open(page);
    check('the contents are behind a button on a phone', !(await page.locator('.contents').isVisible()));
    await page.getByRole('button', { name: 'Contents' }).click();
    await page.getByRole('menuitem', { name: 'Limits' }).click();
    await page.waitForFunction(() => Math.abs(document.getElementById('limits').getBoundingClientRect().top - 88) < 3);
    check('it leads to a section', page.url().endsWith('#limits'));
    const small = await page.evaluate(() =>
      [...document.querySelectorAll('.guide button, .go, summary, .ask-search')]
        .filter(node => node.offsetParent && node.getBoundingClientRect().height < 40)
        .map(node => node.textContent),
    );
    check('buttons are large enough for a finger', !small.length, small);
    const zoom = await page.evaluate(() => parseFloat(getComputedStyle(document.querySelector('.ask-search input')).fontSize));
    check('typing in the search does not zoom the page', zoom >= 16, zoom);
    await page.locator('.shot img').first().scrollIntoViewIfNeeded();
    await page.waitForFunction(() => document.querySelector('.shot img').currentSrc);
    const picture = await page
      .locator('.shot img')
      .first()
      .evaluate(image => image.currentSrc);
    check('a phone gets the pictures made for a phone', /phone/.test(picture), picture);
  },

  async sizes(page) {
    for (const width of [320, 360, 390, 768, 1024, 1280, 1440, 1920]) {
      await page.setViewportSize({ width, height: 800 });
      await open(page);
      const { wide, tiny, cut } = await page.evaluate(() => {
        const shown = [...document.querySelectorAll('.guide :is(p, a, h1, h2, h3, td, th, dt, dd, li, button, code, kbd, caption, text)')].filter(
          node => node.getClientRects().length,
        );
        return {
          wide: document.documentElement.scrollWidth - window.innerWidth,
          tiny: shown
            .filter(node => {
              const scale = node.ownerSVGElement ? node.ownerSVGElement.getBoundingClientRect().width / node.ownerSVGElement.viewBox.baseVal.width : 1;
              return parseFloat(getComputedStyle(node).fontSize) * scale < 10.5;
            })
            .map(node => node.textContent.slice(0, 30)),
          cut: shown
            .filter(node => node.getBoundingClientRect().right > window.innerWidth + 1 || node.getBoundingClientRect().left < -1)
            .map(node => node.textContent.slice(0, 40)),
        };
      });
      check(`${width}: nothing is cut off or scrolls sideways`, wide <= 0 && !cut.length, { wide, cut });
      check(`${width}: all text is large enough to read`, !tiny.length, tiny);
    }
  },

  async colours(page) {
    await open(page);
    const weak = await page.evaluate(() => {
      const parse = value => value.match(/[\d.]+/g).map(Number),
        light = ([r, g, b]) => {
          const [x, y, z] = [r, g, b].map(v => ((v /= 255) <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
          return 0.2126 * x + 0.7152 * y + 0.0722 * z;
        };
      const behind = node => {
        for (let one = node; one; one = one.parentElement) {
          const colour = parse(getComputedStyle(one).backgroundColor);
          if (colour.length === 3 || colour[3] > 0.9) return colour;
        }
        return [18, 21, 18];
      };
      return [...document.querySelectorAll('.guide-body *')]
        .filter(node => !node.ownerSVGElement && [...node.childNodes].some(child => child.nodeType === 3 && child.data.trim()) && node.getClientRects().length)
        .map(node => {
          const [a, b] = [light(parse(getComputedStyle(node).color)), light(behind(node))].sort((x, y) => y - x);
          return [(a + 0.05) / (b + 0.05), node.textContent.slice(0, 30)];
        })
        .filter(([ratio]) => ratio < 4.5);
    });
    check('all text has enough contrast', !weak.length, weak.slice(0, 5));
    await page.emulateMedia({ reducedMotion: 'reduce' });
    check('scrolling is immediate with reduced motion', (await page.evaluate(() => getComputedStyle(document.documentElement).scrollBehavior)) === 'auto');
  },

  async lost(page) {
    // The server answers unknown addresses itself, so this goes through the application.
    await open(page);
    await page.evaluate(() => {
      window.history.pushState({}, '', '/geospatial/nowhere');
      window.dispatchEvent(new window.PopStateEvent('popstate', { state: {} }));
    });
    await page.getByRole('heading', { name: 'There is no page here' }).waitFor();
    check('an unknown address has a page that names it', await page.getByText('/geospatial/nowhere').isVisible());
    check('it offers the five workspaces and the guide', (await page.locator('.lost nav a').count()) === 6);
    await page.setViewportSize({ width: 320, height: 640 });
    check('it fits a small phone', await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth));
    await page.locator('.lost nav a', { hasText: 'Topology' }).click();
    await page.locator('.start h1').waitFor();
    check('and a link leads on', await page.evaluate(() => location.pathname === '/geospatial/topology'));
  },
};

(async () => {
  const browser = await playwright[process.env.BROWSER || 'chromium'].launch(
    {
      chromium: { args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] },
      firefox: { firefoxUserPrefs: { 'webgl.force-enabled': true } },
    }[process.env.BROWSER || 'chromium'],
  );
  for (const name of only ? only.split(',') : Object.keys(groups)) {
    const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
    page.setDefaultTimeout(Number(process.env.WAIT) || 15000);
    const errors = [];
    page.on('pageerror', error => errors.push(error.message));
    page.on('console', message => message.type() === 'error' && errors.push(message.text()));
    console.log(`\n${name}`);
    try {
      await groups[name](page);
    } catch (error) {
      check(`${name} runs to the end`, false, error.message.slice(0, 400));
    }
    // WebKit reports the map's worker as an error when a workspace is left before it has loaded.
    const faults = process.env.BROWSER === 'webkit' ? errors.filter(text => !/access control checks|Worker failed to load/.test(text)) : errors;
    check('no errors in the console', !faults.length, faults.slice(0, 3));
    await page.close();
  }
  await browser.close();
  console.log(failures ? `\n${failures} failed` : '\nAll passed');
  process.exitCode = failures ? 1 : 0;
})();
