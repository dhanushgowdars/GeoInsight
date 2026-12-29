// Functional and accessibility checks for both concepts, in a real browser against the running prototype.
// usage: node tools/verify.cjs   (BASE=http://127.0.0.1:5180, API must be running for the live checks)
const fs = require('fs'), path = require('path');
const { chromium } = require('playwright');
const base = process.env.BASE || 'http://127.0.0.1:5180', repo = path.resolve(__dirname, '../../../..');
const results = [];
const check = (name, ok, detail = '') => { results.push(ok); console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${detail !== '' ? `  (${detail})` : ''}`); };

// Runs in the page: text contrast and size, touch targets, and horizontal overflow.
const audit = phone => {
  const parse = c => { const m = c.match(/[\d.]+/g).map(Number); return { r: m[0], g: m[1], b: m[2], a: m[3] ?? 1 }; };
  const lum = ({ r, g, b }) => [r, g, b].map(v => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }).reduce((n, v, i) => n + v * [0.2126, 0.7152, 0.0722][i], 0);
  const ground = el => { for (let e = el; e; e = e.parentElement) { const c = parse(getComputedStyle(e).backgroundColor); if (c.a > 0.7) return c; } return { r: 255, g: 255, b: 255 }; };
  const seen = el => { const b = el.getBoundingClientRect(), s = getComputedStyle(el); return b.width > 1 && b.height > 1 && b.bottom > 0 && b.top < innerHeight && s.visibility === 'visible' && !el.closest('.sr, [inert], .leaflet-pane'); };
  let least = 21; const low = new Set(), small = new Set(), tight = new Set(), walk = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  while (walk.nextNode()) {
    const text = walk.currentNode.textContent.trim(), el = walk.currentNode.parentElement; if (!text || !seen(el) || el.closest('option, button:disabled')) continue;
    const s = getComputedStyle(el), svg = el.closest('svg'), a = lum(parse(svg ? s.fill : s.color)), b = lum(ground(el)), ratio = (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
    least = Math.min(least, ratio);
    if (ratio < 4.5) low.add(`${text.slice(0, 24)} ${ratio.toFixed(2)}`);
    const scale = svg ? el.getScreenCTM().a : 1; if (parseFloat(s.fontSize) * scale < 11.9) small.add(`${text.slice(0, 24)} ${(parseFloat(s.fontSize) * scale).toFixed(1)}px`);
  }
  if (phone) document.querySelectorAll('button, select, input:not([type=file], [type=checkbox])').forEach(el => { const b = el.getBoundingClientRect(), wrap = el.matches('input') ? el.parentElement.getBoundingClientRect() : b; if (seen(el) && !el.closest('.stack') && (wrap.height < 43.5 || wrap.width < 40)) tight.add(`${(el.ariaLabel || el.textContent).slice(0, 24)} ${Math.round(wrap.width)}x${Math.round(wrap.height)}`); });
  return { least, low: [...low], small: [...small], tight: [...tight], overflow: document.documentElement.scrollWidth - innerWidth };
};
const audited = async (page, label, phone) => { const a = await page.evaluate(audit, phone); for (const [key, title] of [['low', 'text contrast is at least 4.5:1'], ['small', 'text is at least 12 px'], ...(phone ? [['tight', 'touch targets are at least 44 px']] : [])]) check(`${label}: ${title}`, !a[key].length, key === 'low' && !a.low.length ? `lowest ${a.least.toFixed(2)}` : a[key].slice(0, 6).join('; ')); check(`${label}: no horizontal overflow`, a.overflow <= 0, a.overflow || ''); };

async function desktop(browser, c) {
  const A = c === 'a', page = await browser.newPage({ viewport: { width: 1536, height: 864 }, acceptDownloads: true }), errors = [], is = (name, ok, detail) => check(`${c.toUpperCase()} ${name}`, ok, detail);
  page.on('pageerror', e => errors.push(e.message)); page.on('console', m => m.type() === 'error' && !/favicon/.test(m.location().url) && errors.push(m.text()));
  const input = page.locator('input[type=file]').first(), tab = name => page.getByRole('tab', { name }).click(), heading = A ? '.inspector h2' : '.column h1';
  const settle = () => page.waitForTimeout(350), selected = () => page.locator('tbody tr[aria-selected="true"]');
  await page.goto(`${base}/concept-${c}/?state=empty`); await page.waitForLoadState('networkidle');
  await audited(page, `${c.toUpperCase()} start`, false);
  await input.setInputFiles({ name: 'empty.kml', mimeType: 'text/plain', buffer: Buffer.alloc(0) }); is('empty file is refused', /is empty/.test(await page.getByRole('alert').innerText()));
  await input.setInputFiles({ name: 'large.kml', mimeType: 'text/plain', buffer: Buffer.alloc(10485761) }); is('file above 10 MiB is refused', /limit is 10 MiB/.test(await page.getByRole('alert').innerText()));
  await input.setInputFiles({ name: 'broken.geojson', mimeType: 'text/plain', buffer: Buffer.from('{oops') }); await page.getByRole('alert').filter({ hasNotText: '10 MiB' }).waitFor(); is('server rejection is shown', true, (await page.getByRole('alert').innerText()).replace(/\s+/g, ' ').slice(0, 80));
  const sent = page.waitForResponse(r => r.url().endsWith('/api/files/') && r.status() === 201);
  await input.setInputFiles(path.join(repo, 'frontend/public/samples/mixed.kml')); const id = (await (await sent).json()).id; await page.locator('.feature').first().waitFor({ state: 'attached' });
  is('real upload is measured by the live API', await page.getByText('Live API').count() > 0 && await page.locator('.error').count() === 0, `file ${id}`);

  await page.goto(`${base}/concept-${c}/`); await page.locator('.feature').nth(40).waitFor({ state: 'attached' }); await page.waitForLoadState('networkidle');
  await audited(page, `${c.toUpperCase()} overview`, false);
  if (!A) await tab('Features');
  await page.locator('tbody tr', { hasText: 'Tank near Hadya' }).click(); await settle();
  if (!A) await tab('Findings'); else is('table row opens the inspector', (await page.locator(heading).innerText()) === 'Tank near Hadya');
  // Map to panel. Click a village marker, which sits above the other shapes.
  await page.getByRole('button', { name: A ? /Zoom to selected|Show all/ : 'Show all features' }).click(); await settle();
  const marker = page.locator('path.feature').last(), box = await marker.boundingBox();
  await page.goto(`${base}/concept-${c}/`); await page.locator('.feature').nth(40).waitFor({ state: 'attached' }); await page.waitForLoadState('networkidle'); await settle();
  const at = await page.locator('path.feature').last().boundingBox(); await page.mouse.click(at.x + at.width / 2, at.y + at.height / 2); await settle();
  const name = await page.locator(heading).innerText(); is('map click selects a feature', !/All features|measured,/.test(name), name); void box;
  if (!A) await audited(page, 'B detail', false); else await audited(page, 'A detail', false);
  const next = page.getByRole('button', { name: 'Next feature' }); await next.click(); await next.click(); is('Next keeps keyboard focus', await next.evaluate(el => el === document.activeElement), await page.locator(heading).innerText());
  await page.keyboard.press('Escape'); await settle(); is('Escape clears the selection', (await page.locator(heading).innerText()) !== name && await page.getByRole('button', { name: 'Next feature' }).count() === 0);

  if (!A) await tab('Features'); await settle();
  const table = A ? page.locator('.data-box, .table-scroll, [aria-label^="Feature table."]').first() : page.locator('.table-box'); await table.focus();
  await page.keyboard.press('ArrowDown'); await page.keyboard.press('ArrowDown'); is('arrow keys move through rows', (await selected().innerText()).includes('Venkatachalapura'));
  await page.getByRole('button', { name: 'Planar', exact: true }).click(); const top = await page.locator('tbody tr').first().innerText(); await page.getByRole('button', { name: 'Planar', exact: true }).click(); const bottom = await page.locator('tbody tr').first().innerText();
  is('sorting reverses the table', top.includes('Nugu Reservoir') && top !== bottom);
  await page.getByRole('searchbox').fill('horeyala'); await settle(); const found = await page.locator('tbody tr').count(); is('search narrows the table and clears a hidden selection', found > 0 && found < 5 && await selected().count() === 0, `${found} rows`);
  await page.getByRole('searchbox').fill('zzz'); is('empty search offers a way back', await page.getByRole('button', { name: /Clear/ }).count() === 1); await page.getByRole('button', { name: /Clear/ }).click();
  if (!A) { await audited(page, 'B table', false); await tab('Findings'); await settle(); }
  const before = await page.locator('path.feature').count(); await page.getByRole('switch', { name: /Built-up area/ }).click(); await settle(); is('layer switch hides its features', before - await page.locator('path.feature').count() === 18);
  await page.getByRole('switch', { name: /Built-up area/ }).click();
  if (!A) await page.locator('summary').click(); const pixels = () => page.locator('.leaflet-tile-pane canvas').evaluate(el => el.toDataURL().length); const drawn = await pixels(); await page.getByText('Relief', { exact: true }).click(); await settle(); is('base map layers can be switched', drawn !== await pixels());
  if (A) { const label = () => page.locator('canvas.frame').evaluate(el => el.toDataURL()); const utm = await label(); await page.getByRole('button', { name: 'Degrees' }).click(); await settle(); is('frame switches from UTM to degrees', utm !== await label()); }

  for (const [label, end, test] of [['Measurements', '.csv', t => t.split('\n').length >= 57], ['Map features', '.geojson', t => JSON.parse(t).type === 'FeatureCollection'], ['Verification', '.json', t => Boolean(JSON.parse(t))], ['Survey', '.pdf', t => t.startsWith('%PDF')]]) {
    await page.getByRole('button', { name: 'Export' }).first().click(); const wait = page.waitForEvent('download', { timeout: 8000 }).catch(() => null); await page.locator('.popover[data-open="true"] button', { hasText: label }).first().click({ timeout: 3000 }).catch(() => {}); const file = await wait;
    is(`exports ${label}`, Boolean(file) && file.suggestedFilename().endsWith(end) && test(fs.readFileSync(await file.path(), 'latin1')), file?.suggestedFilename());
  }
  await page.getByRole('button', { name: 'Export' }).first().click(); await page.keyboard.press('Escape'); is('Escape closes the menu and returns focus', await page.getByRole('button', { name: 'Export' }).first().evaluate(el => el === document.activeElement && el.ariaExpanded === 'false'));
  await page.goto(`${base}/concept-${c}/?data=recorded`); await page.locator('.feature').nth(40).waitFor({ state: 'attached' }); is('recorded data is labelled', await page.getByText('Recorded API results').count() === 1);
  is('ran without page errors', errors.filter(e => !/40\d|422/.test(e)).length === 0, errors.filter(e => !/40\d|422/.test(e)).join(' | ')); await page.close();
}

async function phone(browser, c) {
  const A = c === 'a', P = `${c.toUpperCase()} phone`, page = await browser.newPage({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true }), errors = []; page.on('pageerror', e => errors.push(e.message));
  await page.goto(`${base}/concept-${c}/`); await page.locator('.feature').nth(40).waitFor({ state: 'attached' }); await page.waitForLoadState('networkidle'); await page.waitForTimeout(500);
  const level = () => page.locator('.sheet').getAttribute('data-level'), head = await page.locator('.sheet-head').boundingBox();
  await audited(page, `${P} map`, true);
  const cx = head.x + 120, cy = head.y + 30; await page.mouse.move(cx, cy); await page.mouse.down(); for (let i = 1; i <= 12; i++) { await page.mouse.move(cx, cy - i * 24); await page.waitForTimeout(16); } await page.waitForTimeout(120); await page.mouse.move(cx, cy - 289); await page.mouse.up(); await page.waitForTimeout(600);
  check(`${P}: dragging the sheet opens it halfway`, await level() === '1', `level ${await level()}`);
  await page.getByRole('tab', { name: A ? 'Table' : 'Features' }).tap(); await page.waitForTimeout(500);
  const last = page.locator('tbody tr').last(); await last.scrollIntoViewIfNeeded(); await page.waitForTimeout(200); const lb = await last.boundingBox(); check(`${P}: last row can be reached with the sheet halfway`, lb.y + lb.height <= 845 && await page.locator('.phone-main').evaluate(el => el.scrollTop) === 0, `row ends at ${Math.round(lb.y + lb.height)}`);
  await last.tap(); await page.waitForTimeout(900); check(`${P}: selecting a row shows it above the sheet`, /Self-crossing/.test(await page.locator('.sheet-title').innerText()) && await level() === '1');
  await audited(page, `${P} detail`, true);
  for (let i = 0; i < 2 && await level() !== '0'; i++) { await page.locator('.sheet-size').tap(); await page.waitForTimeout(500); }
  check(`${P}: button collapses the sheet`, await level() === '0'); check(`${P}: ran without page errors`, !errors.length, errors.join(' | ')); await page.close();
}

(async () => {
  const browser = await chromium.launch(), newPage = browser.newPage.bind(browser);
  browser.newPage = async options => { const page = await newPage(options); page.setDefaultTimeout(8000); return page; };
  await Promise.all([desktop, phone].flatMap(run => ['a', 'b'].map(c => run(browser, c).catch(e => check(`${c.toUpperCase()} ${run.name} run finished`, false, e.message.split('\n').slice(0, 4).join(' '))))));
  await browser.close(); const failed = results.filter(ok => !ok).length; console.log(`\n${results.length - failed} passed, ${failed} failed`); process.exitCode = failed ? 1 : 0;
})();
