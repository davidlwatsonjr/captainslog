import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import tailwind from "@tailwindcss/vite";
import { readFileSync } from "node:fs";
import { createReleaseStamp } from './scripts/release-stamp.mjs';

const { version } = JSON.parse(readFileSync(new URL('./package.json', import.meta.url), 'utf8'));
const release = { ...createReleaseStamp(version), commit: process.env.GITHUB_SHA?.toLowerCase() ?? null };

export default defineConfig({
  define: { __APP_RELEASE__: JSON.stringify(release) },
  plugins: [react(), tailwind(), {
    name: "app-release-manifest",
    generateBundle() {
      this.emitFile({ type: "asset", fileName: "version.json", source: JSON.stringify(release) + "\n" });
    },
  }],
  build: {
    rollupOptions: {
      output: {
        manualChunks(id) {
          if (id.includes("node_modules/@firebase/firestore"))
            return "firestore";
          if (id.includes("node_modules/@firebase/auth")) return "auth";
          if (id.includes("node_modules/@firebase")) return "firebase-core";
          if (id.includes("node_modules/react")) return "react";
        },
      },
    },
  },
});
