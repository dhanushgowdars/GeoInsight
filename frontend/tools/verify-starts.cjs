/* global document, innerWidth, innerHeight, getComputedStyle */
// Checks the pictures of the five start pages. usage: node tools/verify-starts.cjs URL [page...]
// It needs only the built pages, not the API. SHOTS=folder keeps pictures of what it saw.
const playwright = require('playwright');
const process = require('node:process');
const fs = require('node:fs');
const path = require('node:path');
const [, , url, ...asked] = process.argv;
const read = name => JSON.parse(fs.readFileSync(path.resolve(__dirname, '../public/saved', `${name}.json`), 'utf8'));
let failures = 0,
  total = 0;
const check = (name, value, note = '') => {
  total += 1;
  if (!value) failures += 1;
  console.log(`${value ? 'ok  ' : 'FAIL'} ${name}${value ? '' : `  ${JSON.stringify(note)}`}`);
};

// Every number the server saved for an example. A picture may show no other.
const numbers = value => (typeof value === 'number' ? [value] : value && typeof value === 'object' ? Object.values(value).flatMap(numbers) : []);
const PAGES = {
  measure: { to: '', saved: 'measure-survey', labels: 2 },
  compare: { to: '/compare', saved: 'compare', labels: 2, invented: true },
  routes: { to: '/routes', saved: 'routes', labels: 2, invented: true },
  quality: { to: '/quality', saved: 'quality', labels: 1, invented: /damaged on purpose/ },
  topology: { to: '/topology', saved: 'topology', labels: 3, invented: true },
};
const SIZES = {
  desktop: { viewport: { width: 1440, height: 900 } },
  laptop: { viewport: { width: 1366, height: 768 } },
  small: { viewport: { width: 1024, height: 700 } },
  phone: playwright.devices['iPhone 13'],
};

/** What the page looks like once its picture is there: overlaps, and text that fell out of the window. */
const look = page =>
  page.evaluate(() => {
    const words = element => {
        const range = document.createRange();
        range.selectNodeContents(element);
        return range.getBoundingClientRect();
      },
      meet = (a, b) => a.left < b.right - 1 && b.left < a.right - 1 && a.top < b.bottom - 1 && b.top < a.bottom - 1;
    const tags = [...document.querySelectorAll('.start-tag [data-on="true"] p')].map(element => ({
        text: element.innerText,
        box: element.getBoundingClientRect(),
      })),
      texts = [...document.querySelectorAll('.start > *, .top button, .top a, .samples, .credit')].map(element => ({
        text: element.innerText,
        box: element.matches('.start > *') ? words(element) : element.getBoundingClientRect(),
      }));
    return {
      tags: tags.map(tag => tag.text),
      covered: tags.flatMap(tag =>
        [...texts, ...tags.filter(other => other !== tag)].filter(other => meet(tag.box, other.box)).map(other => [tag.text, other.text]),
      ),
      credit: texts
        .filter(({ box, text }) => meet(box, document.querySelector('.credit').getBoundingClientRect()) && text !== document.querySelector('.credit').innerText)
        .map(({ text }) => text),
      out: texts.filter(({ box }) => box.width && (box.top < 0 || box.bottom > innerHeight + 1 || box.left < 0)).map(({ text }) => text),
      wide: document.documentElement.scrollWidth > innerWidth,
      note: document.querySelector('.scene-note')?.innerText || '',
      hidden: [...document.querySelectorAll('.start-tag')].every(
        tag => tag.getAttribute('aria-hidden') === 'true' && getComputedStyle(tag).pointerEvents === 'none',
      ),
      label: document.querySelector('.map')?.getAttribute('aria-label') || '',
    };
  });

async function pageChecks(browser, name) {
  const { compact } = await import('../src/relief/lib/geo.js');
  const { to, saved, labels, invented } = PAGES[name],
    known = new Set(numbers(read(saved)).flatMap(value => [compact(value, 'm2'), compact(value, 'm')])),
    about = new Set();
  for (const [size, options] of Object.entries(SIZES)) {
    const context = await browser.newContext(options),
      page = await context.newPage(),
      problems = [],
      calls = [];
    page.on('pageerror', error => problems.push(error.message));
    page.on('request', request => /\/(api|health)\b/.test(new URL(request.url()).pathname) && calls.push(request.url()));
    await page.goto(`${url}/geospatial${to}?graphics=light`);
    await page.locator('[data-scene=drawn]').waitFor({ timeout: 45_000 });
    await page.waitForTimeout(600);
    const seen = await look(page);
    if (process.env.SHOTS) await page.screenshot({ path: path.join(process.env.SHOTS, `${name}-${size}.png`) });
    about.add(seen.label);
    if (size !== 'phone') check(`${name}, ${size}: the picture has its labels`, seen.tags.length >= (size === 'small' ? 1 : labels), seen.tags);
    check(`${name}, ${size}: labels cover no text, control or other label`, !seen.covered.length, seen.covered);
    check(`${name}, ${size}: text and credit are in the window and apart`, !seen.out.length && !seen.credit.length && !seen.wide, seen);
    const measured = seen.tags.map(tag => tag.split('\n')[0]).filter(value => /^[\d.,]+ (m|km|m²|ha|km²)$/.test(value));
    check(
      `${name}, ${size}: every value is one the server saved`,
      measured.every(value => known.has(value)) && (name === 'quality' || size === 'phone' || measured.length >= 1),
      seen.tags,
    );
    if (size === 'desktop') {
      check(
        `${name}: the picture says what is invented`,
        /example/i.test(seen.note) && (!invented || (invented === true ? /invented/ : invented).test(seen.note)),
        seen.note,
      );
      check(`${name}: labels are left out for screen readers and clicks, and the map describes itself`, seen.hidden && seen.label.length > 40, seen.label);
      check(`${name}: the picture asks nothing of the API`, !calls.length, calls);
    }
    check(`${name}, ${size}: no script errors`, !problems.length, problems);
    await context.close();
  }
  // Without WebGL, and without the shapes.
  for (const [size, options] of [
    ['desktop', SIZES.desktop],
    ['phone', SIZES.phone],
  ]) {
    const page = await (await browser.newContext(options)).newPage();
    await page.goto(`${url}/geospatial${to}?graphics=none`);
    await page.locator('.paper-scene .sketch path').first().waitFor();
    const seen = await look(page);
    if (process.env.SHOTS) await page.screenshot({ path: path.join(process.env.SHOTS, `${name}-paper-${size}.png`) });
    check(
      `${name}, ${size}, without WebGL: the shapes are drawn`,
      (await page.locator('.paper-scene .sketch path').count()) >= 3 && !seen.out.length && !seen.wide,
      seen,
    );
    await page.context().close();
  }
  const page = await (await browser.newContext(SIZES.desktop)).newPage(),
    errors = [];
  page.on('pageerror', error => errors.push(error.message));
  let blocked = 0;
  await page.route(new RegExp(`/assets/${name}-[^/]*\\.json`), route => {
    blocked += 1;
    return route.abort();
  });
  const missed = page.waitForEvent('requestfailed', { predicate: request => /\.json$/.test(request.url()), timeout: 45_000 });
  await page.goto(`${url}/geospatial${to}?graphics=light`);
  await missed;
  await page.waitForTimeout(500);
  check(`${name}: without its shapes the page still works`, blocked && !errors.length && (await page.locator('.start button').first().isEnabled()), [
    blocked,
    errors,
  ]);
  await page.context().close();
  return [...about];
}

(async () => {
  const browser = await playwright.chromium.launch(),
    list = asked.length ? asked : Object.keys(PAGES);
  if (process.env.SHOTS) fs.mkdirSync(process.env.SHOTS, { recursive: true });
  const abouts = (await Promise.all(list.map(name => pageChecks(browser, name)))).flat();
  check('every page describes a picture of its own', new Set(abouts).size === list.length, abouts);
  await browser.close();
})()
  .catch(error => {
    failures += 1;
    console.log(`FAIL stopped: ${error.message}`);
  })
  .finally(() => {
    console.log(`${total - failures} of ${total} passed`);
    process.exit(failures ? 1 : 0);
  });
