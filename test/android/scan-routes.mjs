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
  // Without the camera grant the camera-app photo only raises Android's permission dialog (runs
  // 46655985371 to 46665504279); dismissing it preceded BiDi hangs (run 46668044876), so it is
  // tapped in the granted variant only.
  const actions = [["qrScreen", /^Capture a screen region/], ["qrChoose", /^Choose an image/], ...(camera ? [["qrScan", /^Take a photo with the camera app/]] : [])];
  for (const [id, re] of actions) {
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
    adb("shell", "rm -f /sdcard/Download/cta-card*");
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

  // The popup route on Android (device test 2026-12-01): the overlay opens the picker itself,
  // decodes offline and hands the link to the options page (#scan=held) for the masked preview.
  // P-image: preference "image" → document picker at once. P-auto: "Automatic" → Firefox's own
  // Camera/Media chooser (camera app preferred), with an image showing code A only.
  if (h.tapLabel && h.SCAN_PAGE_URL) {
    const pngA = await evalIn(ctx, `(async () => {
      const png = await (await fetch("data:image/png;base64,${readFileSync(CARD).toString("base64")}")).blob();
      const bmp = await createImageBitmap(png), c = new OffscreenCanvas(1500, 900), g = c.getContext("2d");
      g.drawImage(bmp, 0, 150, 1500, 900, 0, 0, 1500, 900); bmp.close();
      const b = new Uint8Array(await (await c.convertToBlob({ type: "image/png" })).arrayBuffer()); let s = "";
      for (let i = 0; i < b.length; i += 0x8000) s += String.fromCharCode(...b.subarray(i, i + 0x8000));
      return btoa(s); })()`);
    const pathA = join(tmpdir(), "cta-card-a.png");
    writeFileSync(pathA, Buffer.from(pngA, "base64"));
    const setMethod = async (m) => { const ext = (await tree()).find((c) => c.url.startsWith(BASE + "options/"))?.context ?? ctx;
      await evalIn(ext, `browser.storage.local.get("settings").then(({ settings }) => browser.storage.local.set({ settings: { ...(settings ?? {}), scanMethod: "${m}" } })).then(() => true)`); };
    const openOverlay = async () => {
      await call("browsingContext.navigate", { context: ctx, url: h.SCAN_PAGE_URL, wait: "complete" }).catch(() => {});
      await sleep(1500);
      const path = [];
      for (const [labels, stage, scrolls] of [[["More options", "Menu", "Main menu"], "open the browser menu", 0], [[/^Extensions /, "Add-ons"], "open Extensions", 2], [["Compact TOTP Authenticator"], "open CTA", 3]]) {
        const t = await h.tapLabel(labels, stage, scrolls); path.push(t.text ?? `not found: ${stage}`);
        if (t.notFound) return { path, ok: false };
      }
      await sleep(2000);
      return { path, ok: true };
    };
    for (const [id, method, file, src, want] of [["P-image", "image", "cta-card.png", fileURLToPath(CARD), ["CTA Test B (geraetetest)", "SHA-256", "8", "60"]],
      ["P-auto", "auto", "cta-card-a.png", pathA, ["CTA Test A (geraetetest@example.test)", "SHA-1", "6", "30"]]]) {
      media(file, src);
      await setMethod(method);
      const pre = await tree();
      const o = await openOverlay();
      const scanBtn = o.ok ? uiNodes().find((n) => (n.text === "Scan QR code" || n.desc === "Scan QR code") && n.bounds) : null;
      if (!scanBtn) { notTested(id, `popup route "${method}"`, o.ok ? "scan button not found in the overlay" : `overlay not reached: ${o.path.join(" > ")}`); continue; }
      tapNode(scanBtn);
      await sleep(2500);
      const first = { activity: top(), offers: texts().slice(0, 12) };
      const steps = await pickFlow(file);
      let page = null, v = null;
      for (let i = 0; i < 60 && !v?.preview; i++) {
        await sleep(250);
        page ??= (await tree()).find((c) => !pre.some((b) => b.context === c.context) && c.url.includes("/options/options.html"))?.context ?? null;
        if (page) v = await evalIn(page, `Promise.resolve({ url: location.hash, preview: !document.getElementById("qrPreview").hidden, name: document.getElementById("qrName").value,
          algorithm: document.getElementById("qrAlgorithmValue").textContent, digits: document.getElementById("qrDigitsValue").textContent, period: document.getElementById("qrPeriodValue").textContent,
          masked: !/[A-Z2-7]{4}/.test(document.getElementById("qrSecretValue").textContent), status: document.getElementById("qrStatus").textContent })`).catch(() => null);
      }
      shot(`popup-${method}`);
      const direct = method === "image" ? DOCS.test(first.activity) && !first.offers.some((t) => /^camera$/i.test(t)) : /ChooserActivity|permissioncontroller/.test(first.activity);
      record(id, method === "image"
        ? "popup, preference \"image\": one tap opens the document picker directly (no CTA step, no camera); decoded in the overlay; masked preview in the options page"
        : "popup, \"Automatic\" on Android: one tap opens Firefox's camera/media chooser directly (no CTA step); an image of code A decodes; masked preview",
        direct && !!v?.preview && v.masked && JSON.stringify([v.name, v.algorithm, v.digits, v.period]) === JSON.stringify(want),
        { first, steps, page: v ?? null });
      if (page) await evalIn(page, `Promise.resolve(document.getElementById("qrCancel").click())`).catch(() => {});
    }
    await setMethod("auto");
  }
  media(null);
}
