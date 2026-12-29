// usage: node tools/shots.cjs OUT_DIR BASE_URL [name,name]   Captures the named states.
const { chromium } = require('playwright'); const process = require('node:process');
const [, , out, base, only] = process.argv;
const L = { w: 1536, h: 864 }, D = { w: 1920, h: 1080 }, S = { w: 1366, h: 768 }, P = { w: 390, h: 844, phone: true };
const pick = async (page, name) => { await page.keyboard.press('Control+k'); await page.locator('[cmdk-input]').fill(name); await page.keyboard.press('Enter'); await page.locator('.command').waitFor({ state: 'detached' }); };
const settle = async page => { await page.waitForTimeout(900); await page.waitForFunction(() => { const now = document.querySelector('.map-canvas')?.dataset.idle; const same = now && now === window.lastIdle; window.lastIdle = now; return same; }, null, { polling: 700, timeout: 12000 }).catch(() => {}); };
const states = {
  start: { q: '' }, overview: { q: '?file=survey' }, selected: { q: '?file=survey', act: page => pick(page, 'Nugu Reservoir') },
  details: { q: '?file=survey', act: async page => { await pick(page, 'Nugu Reservoir'); await page.keyboard.press('i'); } },
  list: { q: '?file=survey', act: page => page.keyboard.press('i') }, failed: { q: '?file=survey', act: page => pick(page, 'Self-crossing') },
  command: { q: '?file=survey', act: page => page.keyboard.press('Control+k') }, layers: { q: '?file=survey', act: async page => { await page.keyboard.press('d'); await page.getByRole('button', { name: /Layers|Map options/ }).first().click(); } },
  patch: { q: '?file=survey', act: async page => { await pick(page, 'Tank near Venkatachalapura'); if (await page.locator('.card').count()) await page.locator('.card[data-on]').click(); await page.getByRole('button', { name: 'Show it on the map' }).click(); } },
  sheet: { q: '?file=survey', act: async page => { await pick(page, 'Nugu Reservoir'); await page.locator('.card[data-on], .more').first().click(); } },
  browse: { q: '?file=survey', act: page => page.locator('.list-button, .more').first().click() },
  table: { q: '?file=survey', act: async page => { await pick(page, 'Nugu Reservoir'); await page.keyboard.press('t'); } }, profile: { q: '?file=survey', act: async page => { await pick(page, 'High Level Canal'); await page.getByRole('radio', { name: 'Difference chart' }).click(); } },
  folded: { q: '?file=survey', act: async page => { await pick(page, 'Nugu Reservoir'); await page.keyboard.press('e'); } }, all: { q: '?file=survey', act: page => (async () => { await page.getByRole('button', { name: 'View', exact: true }).click(); await page.getByRole('menuitemradio', { name: 'Full feature list' }).click(); })() },
  // FILE=path opens a file of your own, live.
  own: { q: '', act: async page => { await page.locator('input[type=file]').setInputFiles(process.env.FILE); await page.locator('.app[data-open]').waitFor({ timeout: 40000 }); } },
  canal: { q: '?file=survey', act: page => pick(page, 'High Level Canal') }, square: { q: '?file=square', act: page => pick(page, '100x100') },
};
(async () => {
  const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  const jobs = []; for (const [size, v] of Object.entries({ L, D, S, P })) for (const name of Object.keys(states)) jobs.push([size, v, name]);
  const wanted = only ? jobs.filter(([size, , name]) => only.split(',').includes(`${name}-${size}`)) : jobs;
  const run = async () => { for (let job; (job = wanted.shift());) {
    const [size, v, name] = job, state = states[name], page = await browser.newPage({ viewport: { width: v.w, height: v.h }, isMobile: v.phone, hasTouch: v.phone, reducedMotion: 'reduce', deviceScaleFactor: Number(process.env.DPR || (v.phone ? 2 : 1)) });
    page.on('pageerror', error => console.log(name, size, 'ERROR', error.message)); page.on('console', m => m.type() === 'error' && console.log(name, size, m.text().slice(0, 300)));
    try { await page.goto(`${base}${state.q}${state.q ? '&' : '?'}graphics=full`); await page.locator('.map[aria-busy=false]').waitFor({ timeout: 20000 }); if (!state.act) await settle(page); else { await page.locator(state.q ? '.app[data-open]' : '.app').waitFor(); await page.waitForTimeout(400); await state.act(page); await settle(page); } await page.screenshot({ path: `${out}/${name}-${size}.png` }); } catch (error) { console.log(name, size, error.message.split('\n')[0]); await page.screenshot({ path: `${out}/${name}-${size}.png` }).catch(() => {}); }
    await page.close();
  } };
  await Promise.all(Array.from({ length: Number(process.env.JOBS || 3) }, run)); await browser.close();
})();
