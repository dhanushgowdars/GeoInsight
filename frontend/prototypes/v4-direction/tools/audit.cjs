// usage: node tools/audit.cjs BASE_URL   Text contrast and size on plain backgrounds; text over the map is judged by eye.
const { chromium } = require('playwright'); const process = require('node:process');
(async () => {
  const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] }); let bad = 0;
  await Promise.all([['field', 1280], ['relief', 1280], ['field', 390], ['relief', 390]].map(async ([which, width]) => {
    const page = await browser.newPage({ viewport: { width, height: 844 }, reducedMotion: 'reduce' });
    for (const query of ['', '?file=survey', ...(which === 'relief' && width > 760 ? ['?file=survey&view=table', '?file=survey&view=profile'] : [])]) {
      await page.goto(`${process.argv[2]}/${which}/index.html${query}`); await page.locator(query ? '.app[data-open]' : '.samples button').first().waitFor(); await page.waitForTimeout(600);
      if (query) { await page.locator('.app[data-open]').waitFor(); await page.keyboard.press('Control+k'); await page.locator('[cmdk-input]').fill('Nugu Reservoir'); await page.locator('[cmdk-item]', { hasText: 'Nugu Reservoir' }).first().waitFor(); await page.keyboard.press('Enter'); await page.waitForTimeout(500); await page.locator('.card[data-on], .more').first().click({ timeout: 1500 }).catch(() => {}); await page.waitForTimeout(1300); if (/view=/.test(query)) { await page.getByRole('radio', { name: /table/.test(query) ? 'Data table' : 'Difference chart' }).click(); await page.waitForTimeout(400); } }
      const found = await page.evaluate(() => {
        const read = value => { const canvas = document.createElement('canvas'); canvas.width = canvas.height = 1; const c = canvas.getContext('2d'); c.fillStyle = value; c.fillRect(0, 0, 1, 1); const d = c.getImageData(0, 0, 1, 1).data; return [d[0], d[1], d[2], d[3] / 255]; };
        const light = rgb => rgb.slice(0, 3).map(v => v / 255).map(v => v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4).reduce((sum, v, i) => sum + v * [0.2126, 0.7152, 0.0722][i], 0), out = new Set();
        document.querySelectorAll('.app *, [role=dialog] *').forEach(node => { const text = [...node.childNodes].filter(child => child.nodeType === 3 && child.data.trim()).map(child => child.data.trim()).join(' '); if (!text || !node.checkVisibility({ visibilityProperty: true }) || node.closest('svg, [aria-hidden=true], :disabled, .maplibregl-map')) return;
          const style = getComputedStyle(node); let back = null; for (let at = node; at; at = at.parentElement) { const c = read(getComputedStyle(at).backgroundColor); if (c[3] > 0.95) { back = c; break; } } if (!back) back = [255, 255, 255, 1];
          const over = node.closest('.stage, .credit, .top, .scrim'); const a = light(read(style.color)), b = light(back), ratio = (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05), size = parseFloat(style.fontSize), need = size >= 24 ? 3 : 4.5; if (!over && ratio < need) out.add(`${text.slice(0, 40)} ${ratio.toFixed(2)}`); if (size < 12 && !node.closest('.credit')) out.add(`${text.slice(0, 40)} ${size}px`); });
        return [...out]; });
      bad += found.length; console.log(which, width, query || 'start', found.length ? found.join(' | ') : 'ok');
    }
  }));
  await browser.close(); process.exit(bad ? 1 : 0);
})();
