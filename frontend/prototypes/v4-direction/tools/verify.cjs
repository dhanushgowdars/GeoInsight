// usage: node tools/verify.cjs BASE_URL field [group]   Checks Field in a real browser. Relief has its own checks in verify-relief.cjs.
const { chromium } = require('playwright'); const process = require('node:process'); const fs = require('node:fs'); const path = require('node:path');
const [, , base, which = 'field', only] = process.argv; let failures = 0; const url = `${base}/${which}/index.html`;
const check = (name, value, note = '') => { if (!value) failures += 1; console.log(`${value ? 'ok  ' : 'FAIL'} ${which}: ${name}${value ? '' : ` ${note}`}`); };
const pick = async (page, name) => { await page.keyboard.press('Control+k'); await page.locator('[cmdk-input]').fill(name); await page.locator('[cmdk-item]', { hasText: name }).first().waitFor(); await page.keyboard.press('Enter'); };
const groups = {
  async start(page) {
    await page.goto(url); const samples = page.locator('.samples button'); await samples.first().waitFor();
    check('three samples on the first screen', await samples.count() === 3);
    const [chooser] = await Promise.all([page.waitForEvent('filechooser'), page.getByRole('button', { name: /Choose a file/ }).click()]); check('file button opens the file chooser', Boolean(chooser));
    await page.locator('input[type=file]').setInputFiles({ name: 'notes.txt', mimeType: 'text/plain', buffer: Buffer.from('x') }); check('wrong type is explained', /not a supported type/.test(await page.getByRole('alert').innerText()));
    await page.getByRole('button', { name: 'Dismiss' }).click(); check('error can be dismissed', await page.getByRole('alert').count() === 0);
    await page.locator('input[type=file]').setInputFiles({ name: 'broken.geojson', mimeType: 'application/json', buffer: Buffer.from('{"type":') }); await page.getByRole('alert').waitFor(); check('server refusal is shown', (await page.getByRole('alert').innerText()).length > 10);
    let release; await page.route('**/api/files/', async route => { await new Promise(done => { release = done; }); await route.continue(); });
    await page.locator('input[type=file]').setInputFiles(path.resolve(__dirname, '../../../public/samples/mixed.kml')); await page.locator('.working').waitFor(); check('progress names the file and the stage', /mixed\.kml[\s\S]*measuring/i.test(await page.locator('.working').innerText())); release();
    await page.locator('.app[data-open]').waitFor(); check('own upload opens', await page.getByText(/mixed/i).count() > 0); check('three uploaded features', /of 3 features/.test(await page.locator('body').innerText()));
  },
  async browse(page) {
    await page.goto(`${url}?file=survey`); await page.locator('.app[data-open]').waitFor(); check('summary matches the API', /43 of 56/.test(await page.locator('body').innerText()));
    await pick(page, 'Nugu Reservoir'); const text = () => page.locator('body').innerText().then(value => value.replaceAll('\n', '')); check('command menu selects a feature', /98,27,820\.327/.test(await text()) && /1,863\.071/.test(await text()));
    check('both values are shown', /98,29,683\.398/.test(await text()));
    const grip = page.locator('.grip'), before = await grip.getAttribute('aria-valuenow'), box = await grip.boundingBox(), to = 90; await page.mouse.move(box.x + box.width / 2, box.y + 300); await page.mouse.down(); await page.mouse.move(box.x + box.width / 2 + to, box.y + 300, { steps: 4 }); await page.mouse.up(); check('panel resizes by dragging', Math.abs(Number(await grip.getAttribute('aria-valuenow')) - Number(before) - 90) < 4);
    await grip.focus(); const wide = Number(await grip.getAttribute('aria-valuenow')); await page.keyboard.press('ArrowLeft'); check('panel resizes from the keyboard', Number(await grip.getAttribute('aria-valuenow')) === wide - 24);
    await page.evaluate(() => document.activeElement.blur());
    const fold = page.locator('.fold > button').last(); await fold.click(); check('technical details unfold', await fold.getAttribute('aria-expanded') === 'true');
    const heading = () => page.locator('.detail h1').innerText(), first = await heading(); await page.keyboard.press('ArrowDown'); await page.waitForFunction(was => document.querySelector('.detail h1')?.innerText !== was, first); check('arrow key moves to the next feature', await heading() !== first);
    await page.keyboard.press('Escape'); check('Escape returns to the list', await page.locator('.entry').count() === 56);
    await page.getByRole('searchbox').fill('canal'); await page.waitForTimeout(100); check('filter narrows the list', await page.locator('.entry').count() === 5, await page.locator('.entry').count()); await page.getByRole('searchbox').fill('zzz'); check('empty result offers a way back', await page.getByRole('button', { name: 'Show all features' }).isVisible()); await page.getByRole('button', { name: 'Show all features' }).click();
    await page.evaluate(() => document.activeElement.blur()); await page.keyboard.press('['); check('column collapses', await page.locator('.app[data-closed]').count() === 1); await page.keyboard.press('[');
  },
  async map(page) {
    await page.goto(`${url}?file=survey`); await page.locator('.app[data-open]').waitFor(); await page.locator('.map[aria-busy=false]').waitFor(); await page.waitForFunction(() => Number(document.querySelector('.map-canvas').dataset.idle) > 0, null, { timeout: 25000 });
    await page.getByRole('button', { name: 'Map options' }).click(); const tank = page.locator('.options').locator('button', { hasText: 'Tank' }); await tank.click(); check('layer turns off', await tank.getAttribute('aria-checked') === 'false'); await tank.click(); await page.keyboard.press('Escape'); await page.locator('.pop, .layers').first().waitFor({ state: 'detached' });
    await page.keyboard.press('d'); await page.locator('.spread-marks button').first().waitFor(); check('difference key lists every measured feature', await page.locator('.spread-marks button').count() === 43);
    await page.getByRole('button', { name: 'Export' }).click(); const [saved] = await Promise.all([page.waitForEvent('download'), page.getByRole('menuitem', { name: /Measurements/ }).click()]); check('export downloads', saved.suggestedFilename() === 'geoinsight-measurements.csv');
    await pick(page, 'Tank near Venkatachalapura'); await page.getByRole('button', { name: 'Show it on the map' }).click(); await page.locator('.patch-tag').waitFor(); check('difference is drawn at true size', /^9\.7 m/.test(await page.locator('.patch-tag').innerText())); await page.keyboard.press('Escape'); await page.locator('.patch-tag').waitFor({ state: 'detached' }); check('Escape leaves the true-size view first', /Venkatachalapura/.test(await page.locator('.detail h1').innerText())); await page.keyboard.press('Escape');
    await page.waitForTimeout(800); await page.waitForFunction(() => { const now = document.querySelector('.map-canvas').dataset.idle, same = now === window.last; window.last = now; return same; }, null, { polling: 600, timeout: 20000 });
    const size = page.viewportSize(); let hit = false; for (let y = 130; y < size.height - 290 && !hit; y += 32) for (let x = size.width * 0.32; x < size.width * 0.62 && !hit; x += 52) { await page.mouse.move(x, y); if (await page.locator('.hover-label').count()) { hit = true; await page.mouse.click(x, y); } } check('hovering names a feature and clicking opens it', hit && await page.locator('.detail h1').count() === 1);
  },
  async phone(page) {
    await page.goto(`${url}?file=survey`); await page.locator('.app[data-open]').waitFor(); const wide = await page.evaluate(() => document.documentElement.scrollWidth); check('no sideways scroll', wide === 390, wide);
    await page.locator('.rail').evaluate(rail => { rail.dataset.touched = '1'; rail.scrollTo({ left: rail.children[3].offsetLeft - 30 }); }); await page.locator('.card[data-on]').waitFor(); check('swiping the cards selects', /Hadya/.test(await page.locator('.card[data-on]').innerText()), await page.locator('.card[data-on]').innerText()); await page.locator('.card[data-on]').click(); await page.locator('.phone-page h1').waitFor(); check('second tap opens the full page', true); await page.getByRole('button', { name: 'Map', exact: true }).click(); await page.locator('.list-button').click(); check('list lists all', await page.locator('.entry').count() === 56);
    const small = await page.evaluate(() => [...document.querySelectorAll('button, input, a')].filter(node => node.checkVisibility() && node.getClientRects().length).map(node => [node.innerText?.trim() || node.ariaLabel, node.getBoundingClientRect()]).filter(([, box]) => box.height < 40 || box.width < 34).map(([name, box]) => `${name} ${Math.round(box.width)}x${Math.round(box.height)}`)); check('touch targets are large enough', !small.length, small.join('; '));
  },
};
(async () => {
  const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  for (const [name, run] of Object.entries(groups)) { if (only && only !== name) continue; const page = await browser.newPage({ ...(name === 'phone' ? { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true } : { viewport: { width: 1280, height: 760 } }), reducedMotion: 'reduce' }); page.setDefaultTimeout(22000); page.on('pageerror', error => check(`${name} has no script errors`, false, error.message));
    try { await run(page); } catch (error) { check(name, false, error.message.split('\n').slice(0, 3).join(' ')); await page.screenshot({ path: `${process.env.SHOTS || '.'}/fail-${which}-${name}.png` }).catch(() => {}); } await page.close(); }
  await browser.close(); fs.writeSync(1, `${failures} failures\n`); process.exit(failures ? 1 : 0);
})();
