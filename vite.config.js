import { defineConfig, loadEnv } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import { readFileSync } from 'node:fs';
import { published } from './src/features/projects/model.js';
import { createSuggestions } from './server/suggestions.mjs';
import { createApiMiddleware } from './server/api.mjs';

const catalogue = () =>
  JSON.stringify(published(JSON.parse(readFileSync('src/data/projects.json', 'utf8'))));

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), ['AI_', 'SITE_ORIGIN', 'MONGODB_', 'INVENTORY_', 'PAYU_']);
  return {
    build: {
      rollupOptions: {
        output: {
          manualChunks: {
            'react-vendor': ['react', 'react-dom', 'react-router-dom'],
            'lucide': ['lucide-react'],
          },
        },
      },
    },
    plugins: [
      react(),
      tailwindcss(),
      {
        name: 'hashan-projects',
        configureServer(server) {
          server.middlewares.use(createApiMiddleware(env));
          server.middlewares.use(createSuggestions(env));
          server.middlewares.use('/projects.json', (_req, res) => {
            res.setHeader('Content-Type', 'application/json');
            res.end(catalogue());
          });
        },
        configurePreviewServer(server) {
          server.middlewares.use(createSuggestions(env));
        },
        generateBundle() {
          this.emitFile({ type: 'asset', fileName: 'projects.json', source: catalogue() });
        },
      },
    ],
  };
});
