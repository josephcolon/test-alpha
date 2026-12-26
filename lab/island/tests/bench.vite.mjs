// Builds the workshop's own page: ISLAND_OUT=<dir> npx vite build --config tests/bench.vite.mjs, then serve <dir> with vite preview.
import { defineConfig } from 'vite';
export default defineConfig({
  base: './',
  css: { postcss: { plugins: [] } },
  preview: { host: '127.0.0.1' },
  build: {
    target: ['safari16', 'es2020'],
    outDir: process.env.ISLAND_OUT ?? 'dist-bench',
    emptyOutDir: true,
    chunkSizeWarningLimit: 3000,
    rolldownOptions: { input: 'bench-dev.html' },
  },
});
