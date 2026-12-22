import { readFileSync, writeFileSync, copyFileSync } from "node:fs";
import { execFileSync } from "node:child_process";
const { version } = JSON.parse(readFileSync("package.json", "utf8"));
let commit = process.env.GITHUB_SHA || null;
if (!commit) {
  try {
    commit = execFileSync("git", ["rev-parse", "HEAD"], {
      stdio: ["ignore", "pipe", "ignore"],
    })
      .toString()
      .trim();
  } catch {}
}
writeFileSync("dist/version.json", JSON.stringify({ version, commit }) + "\n");

copyFileSync("dist/index.html", "dist/404.html");
