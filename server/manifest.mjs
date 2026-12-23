import { createHash } from "node:crypto";
export function shortcutManifest(entry, shortcut, origin = "", confirm = "") {
  const title = typeof entry === "string" ? entry.trim().slice(0, 200) : "";
  const sid = typeof shortcut === "string" ? shortcut.slice(0, 128) : "";
  const query = new URLSearchParams();
  if (title) query.set("entry", title);
  if (sid) query.set("shortcut", sid);
  // Preserve identity of legacy installs, but all launches require review.
  const legacyAuto = !!title && confirm === "true";
  const id = createHash("sha256")
    .update((sid ? "id:" + sid : "title:" + title) + (legacyAuto ? ":auto" : ""))
    .digest("hex")
    .slice(0, 32);
  return {
    id: origin + "/log-install/" + id,
    name: title
      ? title.slice(0, 50) + " · Captain’s Log"
      : "Log event · Captain’s Log",
    short_name: title.slice(0, 24) || "Log event",
    start_url: origin + "/log" + (query.size ? "?" + query : ""),
    scope: origin + "/",
    display: "standalone",
    background_color: "#f4f7fa",
    theme_color: "#12304b",
    icons: [
      {
        src: origin + "/icon-192.png",
        sizes: "192x192",
        type: "image/png",
        purpose: "any",
      },
      {
        src: origin + "/icon-512.png",
        sizes: "512x512",
        type: "image/png",
        purpose: "any",
      },
      {
        src: origin + "/icon-maskable.png",
        sizes: "512x512",
        type: "image/png",
        purpose: "maskable",
      },
    ],
  };
}
