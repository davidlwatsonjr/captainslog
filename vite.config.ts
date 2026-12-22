import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import tailwind from "@tailwindcss/vite";
export default defineConfig({
  plugins: [react(), tailwind()],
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
