// Scan routes with real taps on Firefox for Android (device test 2026-12-01: "no QR code found"
// for photos and stored images; "Capture a screen region" and "Choose an image" both showed the
// Android camera/file chooser). For each scan action of the options page it records, after a real
// tap, which Android activity comes to the front and what the system dialog offers; it then picks
// the synthetic device test card (PNG) and a photo-like JPEG of it through the real Android
// document picker and checks the decoded preview. Emulator only; synthetic codes only. Only
// activity names, visible dialog labels, file sizes/types and page status are recorded; never
// image contents or secrets.
import { readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

const CARD = new URL("../../docs/acceptance/android-qr-testkarte.png", import.meta.url);
const DIR = "/sdcard/Download";
// Secrets printed on the card (Base32 of "CTA-SYNTHETIC-DEVICE-A/B"), for the no-log check.
export const CARD_SECRETS = ["INKECLKTLFHFISCFKREUGLKEIVLESQ2FFVAQ", "INKECLKTLFHFISCFKREUGLKEIVLESQ2FFVBA"];
const DOCS = /documentsui|com\.android\.providers\.media|photopicker/i;

export async function scanRoutes(h) {
  const { call, evalIn, info, record, notTested, adb, sleep, uiNodes, tapNode, shot, BASE, PKG, label } = h;
  const top = () => (adb("shell", "dumpsys", "activity", "activities").match(/topResumedActivity[^\n]*?\{[^}]*?\s(\S+\/\S+)/) ?? adb("shell", "dumpsys", "activity", "activities").match(/mResumedActivity[^\n]*?\s(\S+\/\S+)/) ?? [])[1] ?? "unknown";
  const texts = () => { try { return [...new Set(uiNodes().flatMap((n) => [n.text, n.desc]).filter((t) => t && t.length < 60))].slice(0, 40); } catch { return []; } };
  const back = async () => { for (let i = 0; i < 4 && !top().startsWith(PKG); i++) { adb("shell", "input", "keyevent", "KEYCODE_BACK"); await sleep(1200); } };
  const camera = adb("shell", "dumpsys", "package", PKG).includes("android.permission.CAMERA: granted=true");

  // A new foreground tab with the options page, opened by the extension as the popup does under
  // "Automatic" on Android (camera blocked → camera-app photo). Run 46654058810: a BACK key here
  // left the tab for the home screen, and browsingContext.activate does not bring a tab to the front.
  const tree = async () => (await call("browsingContext.getTree", {})).contexts;
  const before = await tree();
  const ext = before.find((c) => c.url.startsWith(BASE));
  if (!ext) { notTested(`R-${label}`, "scan routes with real taps", "no extension page to open the options tab from"); return; }
  await evalIn(ext.context, `browser.tabs.create({ url: browser.runtime.getURL("options/options.html#scan=photo"), active: true }).then(() => true)`);
  let ctx = null;
  for (let i = 0; i < 40 && !ctx; i++) { await sleep(250); ctx = (await tree()).find((c) => !before.some((b) => b.context === c.context) && c.url.includes("/options/options.html"))?.context ?? null; }
  if (!ctx) { notTested(`R-${label}`, "scan routes with real taps", "options tab did not appear"); return; }
  for (let i = 0; i < 40; i++) { if ((await evalIn(ctx, `Promise.resolve(document.body.dataset.state ?? null)`).catch(() => null)) === "unlocked") break; await sleep(250); }
  // Run 46657939464: after the live-camera probe the home screen stayed in front of the new tab;
  // its "Continue" card (the most recent tab) brings the options page to the front.
  await sleep(1000);
  if (!uiNodes().some((n) => n.text === "Import QR code")) {
    const card = uiNodes().find((n) => n.text === "Compact TOTP Authenticator" && n.bounds);
    if (card) { tapNode(card); await sleep(1500); }
  }
  const state = await evalIn(ctx, `Promise.resolve(document.body.dataset.state ?? null)`).catch(() => null);
  if (state !== "unlocked") { notTested(`R-${label}`, "scan routes with real taps", `options page not unlocked (${state})`); return; }

  // Records the file each input hands over (capture phase: before the page's own handler).
  await evalIn(ctx, `Promise.resolve((() => { window.__picked = [];
    document.addEventListener("change", (e) => { const f = e.target.files?.[0]; if (f) window.__picked.push({ input: e.target.id, type: f.type, size: f.size, accept: e.target.accept }); }, true);
    return true; })())`);
  const pageState = () => evalIn(ctx, `Promise.resolve({ status: document.getElementById("qrStatus").textContent, kind: document.getElementById("qrStatus").dataset.kind ?? null,
    preview: !document.getElementById("qrPreview").hidden, name: document.getElementById("qrName").value, algorithm: document.getElementById("qrAlgorithmValue").textContent,
    digits: document.getElementById("qrDigitsValue").textContent, period: document.getElementById("qrPeriodValue").textContent, picked: window.__picked,
    imageAccept: document.getElementById("qrImageInput").accept, cameraAccept: document.getElementById("qrCameraInput").accept })`);

  // Real tap on a scan action, found by its visible label in the accessibility tree.
  const tapAction = async (id, labelRe) => {
    await evalIn(ctx, `Promise.resolve((() => { document.getElementById("qrGroup").open = true; document.getElementById("${id}").scrollIntoView({ block: "center" }); return true; })())`);
    await sleep(600);
    const node = uiNodes().find((n) => labelRe.test(n.text) || labelRe.test(n.desc));
    if (!node) return { notFound: true, activity: top(), offers: texts() };
    tapNode(node);
    await sleep(2500);
    return { activity: top(), offers: texts() };
  };

  // Walks the Android picker to the only synthetic file: chooser → "Media"/"Files" → entry.
  async function pickFlow(file) {
    const steps = [];
    for (let i = 0; i < 6; i++) {
      const nodes = uiNodes();
      const hit = nodes.find((n) => n.text === file || /^Photo taken on /.test(n.desc || n.text));
      if (hit) {
        tapNode(hit); steps.push(`picked ${file} in ${top()}`);
        await sleep(1500);
        const done = uiNodes().find((n) => /^(Add|Done|Select|Allow)$/i.test(n.text)); // multi-select variants of the picker
        if (done) { tapNode(done); steps.push(`confirmed ${done.text}`); }
        return steps;
      }
      const files = nodes.find((n) => /^(Files|Browse|Documents|Media)$/i.test(n.text));
      const roots = nodes.find((n) => n.desc === "Show roots");
      const downloads = nodes.find((n) => /^Downloads?$/.test(n.text));
      const pick = i === 0 && files ? files : downloads ?? roots;
      if (!pick) { steps.push({ stuck: top(), offers: texts() }); return steps; }
      tapNode(pick); steps.push(`tapped ${pick.text || pick.desc} in ${top()}`);
      await sleep(1500);
    }
    return steps;
  }

  const routes = {};
  for (const [id, re] of [["qrScreen", /^Capture a screen region/], ["qrChoose", /^Choose an image/], ["qrScan", /^Take a photo with the camera app/]]) {
    const r = await tapAction(id, re);
    shot(`route-${label}-${id}`);
    routes[id] = r;
    await back();
    await evalIn(ctx, `Promise.resolve(document.getElementById("qrStatus").textContent = "")`).catch(() => {});
  }
  info(`R-routes-${label}`, `activity in front after a real tap on each scan action (Firefox camera permission: ${camera})`, { camera, routes, page: await pageState() });
  const leftFirefox = (r) => r && !r.notFound && !r.activity.startsWith(PKG);
  record(`R-screen-${label}`, "\"Capture a screen region\" in the options page opens no camera or file dialog (it explains the popup route)",
    !routes.qrScreen.notFound && !leftFirefox(routes.qrScreen), routes.qrScreen);
  const imageOffersCamera = (routes.qrChoose?.offers ?? []).some((t) => /^camera$/i.test(t));
  record(`R-image-${label}`, "\"Choose an image\" opens the document picker directly, without a camera choice",
    leftFirefox(routes.qrChoose) && DOCS.test(routes.qrChoose.activity) && !imageOffersCamera, routes.qrChoose);

  // Real picker: the device test card (PNG, both codes on one picture) and a photo-like JPEG.
  if (label !== "cam") return; // as on the device: Firefox holds the camera permission
  const jpeg = await evalIn(ctx, `(async () => {
    const png = await (await fetch("data:image/png;base64,${readFileSync(CARD).toString("base64")}")).blob();
    const bmp = await createImageBitmap(png), c = new OffscreenCanvas(3000, 4000), g = c.getContext("2d");
    g.fillStyle = "#8a8a80"; g.fillRect(0, 0, 3000, 4000);
    g.translate(1500, 2000); g.rotate(0.05); g.filter = "blur(2px)"; g.drawImage(bmp, -1250, -1905, 2500, 3810); bmp.close();
    const blob = await c.convertToBlob({ type: "image/jpeg", quality: 0.85 });
    const b = new Uint8Array(await blob.arrayBuffer()); let s = ""; for (let i = 0; i < b.length; i += 0x8000) s += String.fromCharCode(...b.subarray(i, i + 0x8000));
    return btoa(s); })()`);
  const jpegPath = join(tmpdir(), "cta-card-photo.jpg");
  writeFileSync(jpegPath, Buffer.from(jpeg, "base64"));
  // One file in the media store at a time: the photo picker names entries "Photo taken on …"
  // (run 46661395353), so the only entry is the file under test.
  const media = (file, src) => {
    adb("shell", "content", "delete", "--uri", "content://media/external/images/media", "--where", "_display_name LIKE 'cta-card%'");
    adb("shell", "rm", "-f", `${DIR}/cta-card.png`, `${DIR}/cta-card-photo.jpg`);
    if (!file) return;
    adb("push", src, `${DIR}/${file}`);
    adb("shell", "am", "broadcast", "-a", "android.intent.action.MEDIA_SCANNER_SCAN_FILE", "-d", `file://${DIR}/${file}`);
  };

  for (const [file, want, src] of [["cta-card.png", "png", fileURLToPath(CARD)], ["cta-card-photo.jpg", "jpeg", jpegPath]]) {
    media(file, src);
    await sleep(2000);
    await evalIn(ctx, `Promise.resolve((() => { document.getElementById("qrCancel").click(); window.__picked = []; return true; })())`).catch(() => {});
    const r = await tapAction("qrChoose", /^Choose an image/);
    const steps = [r.notFound ? "not tapped" : r.activity];
    if (!r.notFound) steps.push(...(await pickFlow(file)));
    shot(`picker-${want}`);
    let s;
    for (let i = 0; i < 80; i++) { await sleep(250); s = await pageState().catch(() => null); if (s && (s.preview || s.kind === "error")) break; }
    await back();
    const ok = !!s?.preview && /^CTA Test [AB] /.test(s.name);
    record(`R-pick-${want}`, `device test card as ${want.toUpperCase()} through the real Android picker (camera/media chooser → photo picker): decoded, masked preview`, ok,
      { steps, picked: s?.picked, status: s?.status, kind: s?.kind, preview: s?.preview, name: s?.name, algorithm: s?.algorithm, digits: s?.digits, period: s?.period });
  }
  await evalIn(ctx, `Promise.resolve(document.getElementById("qrCancel").click())`).catch(() => {});

  // Can the popup overlay itself open the picker and keep the file? (Would remove the extra tap in
  // the options page for "Automatic"/"Always ask".) Test-only button injected into the real overlay.
  if (h.tapLabel && h.SCAN_PAGE_URL) {
    media("cta-card.png", fileURLToPath(CARD));
    await call("browsingContext.navigate", { context: ctx, url: h.SCAN_PAGE_URL, wait: "complete" }).catch(() => {});
    await sleep(1500);
    const pre = await tree();
    const path = [];
    for (const [labels, stage, scrolls] of [[["More options", "Menu", "Main menu"], "open the browser menu", 0], [[/^Extensions /, "Add-ons"], "open Extensions", 2], [["Compact TOTP Authenticator"], "open CTA", 3]]) {
      const t = await h.tapLabel(labels, stage, scrolls); path.push(t.text ?? `not found: ${stage}`);
      if (t.notFound) break;
    }
    await sleep(2000);
    const ov = (await tree()).find((c) => c.url === BASE + "popup/popup.html" && !pre.some((b) => b.context === c.context))?.context ?? null;
    if (!ov) info("R-popup-picker", "file picker opened from the popup overlay", { path, overlay: "not found" });
    else {
      await evalIn(ov, `Promise.resolve((() => { const i = document.createElement("input"); i.type = "file"; i.accept = ".png"; i.hidden = true;
        i.addEventListener("change", () => { const f = i.files[0]; document.body.dataset.probe = f ? f.type + " " + f.size : "none"; });
        const b = document.createElement("button"); b.textContent = "PROBE PICK"; b.style.cssText = "position:fixed;top:0;left:0;width:100%;height:96px;z-index:99999";
        b.addEventListener("click", () => i.click()); document.body.append(i, b); return true; })())`);
      await sleep(800);
      const btn = uiNodes().find((n) => n.text === "PROBE PICK" && n.bounds);
      const steps = [];
      if (btn) { tapNode(btn); await sleep(2500); steps.push(top()); steps.push(...(await pickFlow("cta-card.png"))); await sleep(2500); }
      const alive = await Promise.race([evalIn(ov, `Promise.resolve(document.body.dataset.probe ?? "no file")`), sleep(8000).then(() => "no answer")]).catch((e) => `overlay gone: ${e.message.slice(0, 80)}`);
      shot("popup-picker");
      info("R-popup-picker", "file picker opened from the popup overlay: does the overlay survive and receive the file?", { path, button: !!btn, steps, overlayAfter: alive, front: top() });
      await back();
    }
  }
  media(null);
}
