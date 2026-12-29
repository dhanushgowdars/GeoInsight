import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// Development-only reverse proxy. Production serves FastAPI and React under one origin.
export default defineConfig({
  plugins: [react()],
  // The design prototypes have their own packages, so only the application is scanned for dependencies.
  optimizeDeps: { entries: ['index.html'] },
  build: {
    // The licence texts of all bundled libraries, served at /licenses.md.
    license: { fileName: 'licenses.md' },
    // The map library is one module of 990 kB that cannot be divided. It loads only when a map is drawn. Every
    // other chunk has to stay under 500 kB, which `npm run size` checks.
    chunkSizeWarningLimit: 1000,
    rolldownOptions: {
      output: {
        // Libraries change less often than the pages, so a browser can keep them after an update.
        codeSplitting: {
          groups: [
            { name: 'maplibre', test: /node_modules[\\/]maplibre-gl/ },
            { name: 'react', test: /node_modules[\\/](react|react-dom|react-router|react-router-dom|scheduler)[\\/]/ },
          ],
        },
      },
    },
  },
  server: {
    proxy: {
      '/api/files': 'http://127.0.0.1:18130',
      '/api/analysis': 'http://127.0.0.1:18130',
      '/health': 'http://127.0.0.1:18130',
      '/docs': 'http://127.0.0.1:18130',
      '/openapi.json': 'http://127.0.0.1:18130',
    },
  },
});
