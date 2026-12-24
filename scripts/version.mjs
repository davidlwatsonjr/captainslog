// Vite emits version.json with the exact identity embedded in the running bundle.
import { copyFileSync } from "node:fs";
copyFileSync("dist/index.html", "dist/404.html");
