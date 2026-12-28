import { defineConfig } from 'vite';
import path from 'node:path';

const root = import.meta.dirname;

// Two builds run in the browser with no server: 'preview' (private, all papers) and 'demo' (public, free sample only).
const browserOnly = (mode) => mode === 'preview' || mode === 'demo';
const out = { preview: '../preview-dist', demo: '../docs' };

export default defineConfig(({ mode }) => ({
  root,
  base: browserOnly(mode) ? './' : '/',
  oxc: { jsx: { runtime: 'automatic', importSource: 'preact' } },
  resolve: { alias: { '#api': path.join(root, 'src/api', browserOnly(mode) ? 'preview.js' : 'server.js') } },
  build: { outDir: path.join(root, out[mode] ?? 'dist'), emptyOutDir: true, assetsInlineLimit: 0, target: 'es2020' },
}));
