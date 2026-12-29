import process from 'node:process';
// Isolated from the application: `npm run build` never sees this folder.
// PROTOTYPE=concept-a or concept-b builds that concept as one self-contained HTML file.
import { resolve } from 'node:path';
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

const here = import.meta.dirname, single = process.env.PROTOTYPE;
const api = { target: 'http://127.0.0.1:18130', configure: proxy => proxy.on('error', () => {}) };
const proxy = { '/api': api, '/health': api };

const oneFile = {
  name: 'one-file', enforce: 'post',
  generateBundle(_, bundle) {
    const files = Object.values(bundle), html = files.find(f => f.fileName.endsWith('.html'));
    files.forEach(f => {
      if (f.fileName.endsWith('.js')) html.source = html.source.replace(/<script type="module"[^>]*><\/script>/, '').replace('</body>', () => `<script type="module">${f.code.replaceAll('__VITE_PRELOAD__', 'void 0').replaceAll('</script', '<\\/script')}</script></body>`);
      else if (f.fileName.endsWith('.css')) html.source = html.source.replace(/<link rel="stylesheet"[^>]*>/, () => `<style>${f.source}</style>`);
      else return;
      delete bundle[f.fileName];
    });
  },
};

export default defineConfig({
  root: here, base: './', publicDir: false,
  plugins: [react(), ...(single ? [oneFile] : [])],
  server: { proxy, fs: { allow: [resolve(here, '../..')] } }, preview: { proxy },
  build: {
    outDir: resolve(here, '../../dist/v4-prototypes', single || 'site'), emptyOutDir: true, chunkSizeWarningLimit: 4000,
    ...(single ? { assetsInlineLimit: 1e8 } : {}),
    rolldownOptions: single
      ? { input: resolve(here, single, 'index.html'), output: { codeSplitting: false } }
      : { input: { index: resolve(here, 'index.html'), a: resolve(here, 'concept-a/index.html'), b: resolve(here, 'concept-b/index.html') } },
  },
});
