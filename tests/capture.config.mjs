import { defineConfig, mergeConfig } from 'vite';
import { fileURLToPath } from 'node:url';
import app from '../vite.config.ts';
const fixture = fileURLToPath(new URL('./capture-service.mjs', import.meta.url));
export default mergeConfig(app, defineConfig({
  resolve: { alias: ['firebase/auth', 'firebase/firestore', './firebase'].map(find => ({ find, replacement: fixture })) },
  build: { outDir: 'capture-fixture' }
}));
