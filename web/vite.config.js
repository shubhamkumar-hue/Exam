import { defineConfig } from 'vite';
import path from 'node:path';

const root = import.meta.dirname;

export default defineConfig(({ mode }) => ({
  root,
  base: mode === 'preview' ? './' : '/',
  oxc: { jsx: { runtime: 'automatic', importSource: 'preact' } },
  resolve: { alias: { '#api': path.join(root, 'src/api', mode === 'preview' ? 'preview.js' : 'server.js') } },
  build: { outDir: path.join(root, mode === 'preview' ? '../preview-dist' : 'dist'), emptyOutDir: true, assetsInlineLimit: 0, target: 'es2020' },
}));
