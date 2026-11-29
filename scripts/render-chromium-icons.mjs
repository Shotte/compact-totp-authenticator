// Renders the approved SVG icons to the PNG files Chromium needs (it does not accept SVG icons).
// Output (committed): platforms/chromium/icons/. Run again only when an SVG changes:
//   node scripts/render-chromium-icons.mjs [path-to-firefox]
// action-16/32: the toolbar glyph for light themes (#7a7a85, readable on light and dark
// toolbars; Chromium has no theme icons). icon-16/32/48/128: the neutral icon (icons/icon.svg).
// Uses a throwaway Firefox profile and a canvas, so the PNGs keep the transparent background.
import { readFileSync, writeFileSync, mkdirSync } from "node:fs";
import { join, dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { launchFirefox } from "../test/browser/bidi.mjs";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const OUT = join(root, "platforms/chromium/icons");
const FIREFOX = process.argv[2] ?? process.env.FIREFOX_BIN ?? "C:/Program Files/Mozilla Firefox/firefox.exe";
const JOBS = [
  ["icons/shield-dark.svg", "action", [16, 32]],
  ["icons/icon.svg", "icon", [16, 32, 48, 128]],
];
mkdirSync(OUT, { recursive: true });
const ff = await launchFirefox({ firefox: FIREFOX, port: 9341, prefs: { "browser.shell.checkDefaultBrowser": false } });
try {
  await ff.call("session.new", { capabilities: {} });
  const ctx = (await ff.call("browsingContext.create", { type: "tab" })).context;
  await ff.call("browsingContext.navigate", { context: ctx, url: "data:text/html,<title>icons</title>", wait: "complete" });
  for (const [svgPath, name, sizes] of JOBS) {
    const svg = readFileSync(join(root, "src", svgPath), "utf8");
    for (const size of sizes) {
      const sized = svg.replace("<svg ", `<svg width="${size}" height="${size}" `);
      const r = await ff.call("script.evaluate", { target: { context: ctx }, awaitPromise: true, expression: `new Promise((res, rej) => {
        const c = document.createElement("canvas"); c.width = c.height = ${size};
        const i = new Image(); i.onerror = rej;
        i.onload = () => { c.getContext("2d").drawImage(i, 0, 0, ${size}, ${size}); res(c.toDataURL("image/png")); };
        i.src = "data:image/svg+xml," + encodeURIComponent(${JSON.stringify(sized)}); })` });
      if (r.type === "exception") throw new Error(`render ${name}-${size}: ${r.exceptionDetails.text}`);
      writeFileSync(join(OUT, `${name}-${size}.png`), Buffer.from(r.result.value.split(",")[1], "base64"));
      console.log(`wrote ${name}-${size}.png`);
    }
  }
} finally { await ff.close(); }
