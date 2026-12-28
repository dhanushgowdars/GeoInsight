// Screenshots of both concepts. usage: node capture.cjs OUT_DIR [concept] [size] [state]
const { chromium } = require('playwright');
const [, , out, onlyConcept, onlySize, onlyState] = process.argv, base = process.env.BASE || 'http://127.0.0.1:5180';
const SIZES = { '1920x1080': [1920, 1080], '1536x864': [1536, 864], '1366x768': [1366, 768], '390x844': [390, 844] };
const row = (page, name) => page.locator('tbody tr', { hasText: name }).first().click();
const tab = (page, name) => page.getByRole('tab', { name }).click();
const expand = page => page.getByRole('button', { name: 'Expand panel' }).click();
const pickOnPhone = async (page, c, name) => { await expand(page); await tab(page, c === 'a' ? 'Table' : 'Features'); await row(page, name); };
const STATES = {
  overview: async () => {},
  selected: async (page, c, phone) => { if (phone) return pickOnPhone(page, c, 'Nugu Reservoir'); if (c === 'a') return row(page, 'Nugu Reservoir'); await page.getByRole('button', { name: /63% of the summed/ }).click(); },
  table: async (page, c, phone) => { if (phone) { await expand(page); await expand(page); } if (phone || c === 'b') await tab(page, c === 'a' ? 'Table' : 'Features'); else { await page.getByRole('button', { name: 'Planar', exact: true }).click(); await page.getByRole('combobox', { name: 'Layer' }).selectOption('Built-up area'); } },
  failed: async (page, c, phone) => { if (phone) return pickOnPhone(page, c, 'Self-crossing'); if (c === 'a') return row(page, 'Self-crossing'); await page.getByRole('button', { name: /could not be measured/ }).click(); },
  layers: async (page, c, phone) => { if (phone) { await expand(page); if (c === 'a') await tab(page, 'Layers'); else await page.getByRole('button', { name: 'Layers' }).click(); } else { await page.getByRole('switch', { name: /Canal/ }).click(); await page.getByRole('switch', { name: /River/ }).click(); if (c === 'b') await page.locator('summary').click(); } },
  evidence: async (page, c, phone) => { if (phone) await expand(page); if (c === 'b') await tab(page, 'Evidence'); else if (phone) await tab(page, 'File'); else await page.getByRole('button', { name: 'Export' }).click(); },
  empty: async () => {}, square: async (page, c, phone) => { if (!phone && c === 'a') await row(page, '100x100'); if (!phone && c === 'b') await page.getByRole('button', { name: /two methods differ/ }).click(); },
  error: async page => { await page.locator('input[type=file]').first().setInputFiles({ name: 'survey-notes.docx', mimeType: 'text/plain', buffer: Buffer.from('x') }); },
};
(async () => {
  const browser = await chromium.launch(), jobs = [];
  for (const c of ['a', 'b']) for (const [size, [width, height]] of Object.entries(SIZES)) for (const state of Object.keys(STATES)) {
    if ((onlyConcept && onlyConcept !== '-' && c !== onlyConcept) || (onlySize && onlySize !== '-' && size !== onlySize) || (onlyState && !onlyState.split(',').includes(state))) continue;
    jobs.push(async () => {
      const phone = width < 500, page = await browser.newPage({ viewport: { width, height }, deviceScaleFactor: Number(process.env.DPR || 1), hasTouch: phone, isMobile: phone }), errors = [];
      page.on('pageerror', e => errors.push(e.message)); page.on('console', m => m.type() === 'error' && !/favicon/.test(m.location().url) && errors.push(m.text()));
      try {
        await page.goto(`${base}/concept-${c}/?${state === 'empty' || state === 'error' ? 'state=empty' : state === 'square' ? 'file=square' : ''}${process.env.QUERY || ''}`);
        if (state !== 'empty' && state !== 'error') await page.locator('.feature').first().waitFor({ state: 'attached' });
        await page.waitForLoadState('networkidle'); await page.waitForTimeout(700); await STATES[state](page, c, phone); await page.waitForTimeout(1000);
        await page.screenshot({ path: `${out}/concept-${c}-${size}-${state}.png` });
      } catch (e) { errors.push(e.message.split('\n')[0]); }
      if (errors.length) console.log(c, size, state, errors);
      await page.close();
    });
  }
  const run = async () => { while (jobs.length) await jobs.shift()(); };
  await Promise.all(Array.from({ length: 4 }, run)); await browser.close();
})();
