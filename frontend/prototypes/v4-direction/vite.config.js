// Isolated from the application: the app's build and its dependencies never see this folder.
import { resolve } from 'node:path';
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

const here = import.meta.dirname;
const api = { target: 'http://127.0.0.1:18130', configure: proxy => proxy.on('error', () => {}) };
const proxy = { '/api': api, '/health': api };
const page = name => resolve(here, name, 'index.html');

export default defineConfig({
  root: here, base: './', publicDir: false, plugins: [react()], worker: { format: 'es' },
  resolve: { dedupe: ['react', 'react-dom'] },
  server: { port: 5190, strictPort: true, proxy, fs: { allow: [resolve(here, '../..')] } }, preview: { port: 5191, proxy },
  build: { outDir: resolve(here, '../../dist/v4-direction'), emptyOutDir: true, chunkSizeWarningLimit: 4000, rolldownOptions: { input: { index: resolve(here, 'index.html'), field: page('field'), relief: page('relief') } } },
});
