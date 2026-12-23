import { defineConfig, mergeConfig } from 'vite';
import app from '../vite.config.ts';
export default mergeConfig(app, defineConfig({
  build: { outDir: 'visual-fixture', rollupOptions: { input: 'tests/visual-review.html' } },
}));
