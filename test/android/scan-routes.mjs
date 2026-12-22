// Scan routes with real taps on Firefox for Android (device tests 2026-12-01: "no QR code found"
// for photos and stored images; system choosers before CTA's own choice; the choice unusable after
// repeated attempts). Options page: after a real tap on each card, which Android activity comes to
// the front and what it offers; a picker can be opened again after a cancel; the device test card
// (PNG), a photo-like JPEG and a phone screenshot of it decode through the real document picker.
// Popup overlay: "Scan QR code" shows CTA's choice and opens no system dialog; "Take a photo" and
// "Choose an image" can be repeated after a cancel; both routes decode and hand over to the masked
// preview. Emulator only; synthetic codes only. Only activity names, visible dialog labels, file
// sizes/types, timings and page status are recorded; never image contents or secrets.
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
  const { call, evalIn, info, record, notTested, adb, sleep, uiNodes, tapNode, shot, ensureForeground, BASE, PKG, label } = h;
  const top = () => (adb("shell", "dumpsys", "activity", "activities").match(/topResumedActivity[^\n]*?\{[^}]*?\s(\S+\/\S+)/) ?? adb("shell", "dumpsys", "activity", "activities").match(/mResumedActivity[^\n]*?\s(\S+\/\S+)/) ?? [])[1] ?? "unknown";
  const texts = () => { try { return [...new Set(uiNodes().flatMap((n) => [n.text, n.desc]).filter((t) => t && t.length < 60))].slice(0, 40); } catch { return []; } };
  // Android's "Set Firefox as your default browser app?" (RequestRoleActivity) can appear at any
  // time and cover the page (runs 46774082147, 46774084689): dismissed with "Cancel".
  const dismissRole = async () => {
    for (let i = 0; i < 2 && /RequestRoleActivity/.test(top()); i++) {
      const cancel = uiNodes().find((n) => n.text === "Cancel" && n.bounds);
      if (!cancel) break;
      tapNode(cancel); await sleep(1500);
    }
  };
  const back = async () => { await dismissRole(); for (let i = 0; i < 4 && !top().startsWith(PKG); i++) { adb("shell", "input", "keyevent", "KEYCODE_BACK"); await sleep(1200); } await ensureForeground?.("scan routes back"); };
  const camera = adb("shell", "dumpsys", "package", PKG).includes("android.permission.CAMERA: granted=true");
  // Firefox 162 Beta (run 46733844571): an earlier step left the browser menu open over the page.
  if (uiNodes().some((n) => n.desc === "Close menu" || n.text === "Close menu")) { adb("shell", "input", "keyevent", "KEYCODE_BACK"); await sleep(1200); }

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
    await dismissRole();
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
  // tapped in the granted variant only. The screen region has no card on this page on Android.
  const actions = [["qrChoose", /^Choose an image/], ...(camera ? [["qrPhoto", /^Take a photo/]] : [])];
  for (const [id, re] of actions) {
    const r = await tapAction(id, re);
    shot(`route-${label}-${id}`);
    routes[id] = r;
    await back();
    await evalIn(ctx, `Promise.resolve(document.getElementById("qrStatus").textContent = "")`).catch(() => {});
  }
  info(`R-routes-${label}`, `activity in front after a real tap on each scan card (Firefox camera permission: ${camera})`, { camera, routes, page: await pageState() });
  const leftFirefox = (r) => r && !r.notFound && !r.activity.startsWith(PKG);
  const imageOffersCamera = (routes.qrChoose?.offers ?? []).some((t) => /^camera$/i.test(t));
  record(`R-image-${label}`, "\"Choose an image\" opens the document picker directly, without a camera choice",
    leftFirefox(routes.qrChoose) && DOCS.test(routes.qrChoose.activity) && !imageOffersCamera, routes.qrChoose);
  if (routes.qrPhoto) info(`R-photo-${label}`, "\"Take a photo\": the system dialog Firefox shows first (Firefox ignores capture; browser-imposed)", routes.qrPhoto);
  // Owner's question (2026-12-03): can "Take a photo" open the camera directly? Investigation only
  // (INFO): the same real tap with other accept/capture values on the camera input (bugs 1939616,
  // 1992270 comment 3); the shipped values are restored afterwards.
  if (camera) {
    const variants = [["image/*", "environment"], ["image/*", "user"], ["image/jpeg", "environment"], ["image/*", null], ["image/*;capture=camera", null], ["", "environment"]];
    const seen = [];
    for (const [accept, capture] of variants) {
      await evalIn(ctx, `Promise.resolve((() => { const i = document.getElementById("qrCameraInput"); i.accept = ${JSON.stringify(accept)}; ${capture ? `i.setAttribute("capture", ${JSON.stringify(capture)})` : `i.removeAttribute("capture")`}; return true; })())`);
      const r = await tapAction("qrPhoto", /^Take a photo/);
      seen.push({ accept, capture, activity: r?.activity ?? null, offers: r?.offers ?? null, directCamera: !!r?.activity && /camera/i.test(r.activity) && !/Chooser|Resolver/i.test(r.activity) });
      await back();
    }
    await evalIn(ctx, `Promise.resolve((() => { const i = document.getElementById("qrCameraInput"); i.accept = "image/*"; i.setAttribute("capture", "environment"); return true; })())`).catch(() => {});
    info(`R-photo-variants-${label}`, "\"Take a photo\" with other accept/capture values: which Android activity opens (direct camera or chooser)", { variants: seen });
  }
  // R-repeat: a cancelled picker leaves the page usable; the same card opens the picker again.
  const again = [];
  for (let i = 0; i < 2; i++) { const r = await tapAction("qrChoose", /^Choose an image/); again.push(r.activity); await back(); }
  const after = await evalIn(ctx, `Promise.resolve({ status: document.getElementById("qrStatus").textContent, disabled: document.getElementById("qrChoose").disabled })`).catch(() => null);
  record(`R-repeat-${label}`, "options page: \"Choose an image\" opens the picker again after a cancel; the card stays usable",
    again.length === 2 && again.every((a) => DOCS.test(a)) && !!after && !after.disabled, { activities: again, after });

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
  // Phone screenshot (FHD+ 1080 x 2340, as the S24 Ultra stores them) with the card at half the
  // screen width, as inside a web page: the previous single pass found nothing here (unit test).
  const shotPath = join(tmpdir(), "cta-card-shot.png");
  writeFileSync(shotPath, Buffer.from(await evalIn(ctx, `(async () => {
    const png = await (await fetch("data:image/png;base64,${readFileSync(CARD).toString("base64")}")).blob();
    const bmp = await createImageBitmap(png), c = new OffscreenCanvas(1080, 2340), g = c.getContext("2d");
    g.fillStyle = "#ffffff"; g.fillRect(0, 0, 1080, 2340); g.fillStyle = "#202124"; g.fillRect(0, 0, 1080, 230);
    g.drawImage(bmp, 270, 900, 540, 823); bmp.close();
    const b = new Uint8Array(await (await c.convertToBlob({ type: "image/png" })).arrayBuffer()); let s = "";
    for (let i = 0; i < b.length; i += 0x8000) s += String.fromCharCode(...b.subarray(i, i + 0x8000));
    return btoa(s); })()`), "base64"));
  // One file in the media store at a time: the photo picker names entries "Photo taken on …"
  // (run 46661395353), so the only entry is the file under test.
  const media = (file, src) => {
    adb("shell", "content", "delete", "--uri", "content://media/external/images/media", "--where", "_display_name LIKE 'cta-card%'");
    adb("shell", "rm -f /sdcard/Download/cta-card*");
    if (!file) return;
    adb("push", src, `${DIR}/${file}`);
    adb("shell", "am", "broadcast", "-a", "android.intent.action.MEDIA_SCANNER_SCAN_FILE", "-d", `file://${DIR}/${file}`);
  };

  for (const [file, want, src] of [["cta-card.png", "png", fileURLToPath(CARD)], ["cta-card-photo.jpg", "jpeg", jpegPath], ["cta-card-shot.png", "shot", shotPath]]) {
    media(file, src);
    await sleep(2000);
    await evalIn(ctx, `Promise.resolve((() => { document.getElementById("qrCancel").click(); window.__picked = []; return true; })())`).catch(() => {});
    const r = await tapAction("qrChoose", /^Choose an image/);
    const steps = [r.notFound ? "not tapped" : r.activity];
    if (!r.notFound) steps.push(...(await pickFlow(file)));
    shot(`picker-${want}`);
    let s;
    const t0 = Date.now();
    for (let i = 0; i < 160; i++) { await sleep(250); s = await pageState().catch(() => null); if (s && (s.preview || s.kind === "error")) break; }
    const pickToResultMs = Date.now() - t0;
    await back();
    const ok = !!s?.preview && /^CTA Test [AB] /.test(s.name);
    const what = { png: "device test card as PNG", jpeg: "photo-like JPEG of the card (3000 x 4000)", shot: "phone screenshot 1080 x 2340 with the card at half width" }[want];
    record(`R-pick-${want}`, `${what} through the real Android document picker: decoded, masked preview`, ok,
      { steps, pickToResultMs, picked: s?.picked, status: s?.status, kind: s?.kind, preview: s?.preview, name: s?.name, algorithm: s?.algorithm, digits: s?.digits, period: s?.period });
  }
  await evalIn(ctx, `Promise.resolve(document.getElementById("qrCancel").click())`).catch(() => {});

  // The popup overlay on Android (device test 2026-12-01, build 1.0.0.2): "Scan QR code" opened a
  // system chooser before CTA's choice. Now the tap shows CTA's choice (even with the preference
  // "auto"), and a picker opens only from "Take a photo" or "Choose an image".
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
    const ext = (await tree()).find((c) => c.url.startsWith(BASE + "options/"))?.context ?? ctx;
    await evalIn(ext, `browser.storage.local.get("settings").then(({ settings }) => browser.storage.local.set({ settings: { ...(settings ?? {}), scanMethod: "auto" } })).then(() => true)`);
    // Release 160: menu → "Extensions …" → CTA. Beta 162: the menu lists CTA under "Extensions".
    const openOverlay = async () => {
      await call("browsingContext.navigate", { context: ctx, url: h.SCAN_PAGE_URL, wait: "complete" }).catch(() => {});
      await sleep(1500);
      const path = [];
      // An overlay left open by the previous check covers the menu button (run 46740088654).
      for (let i = 0; i < 3 && uiNodes().some((n) => ["Scan QR code", "Choose an image"].includes(n.text) || n.desc === "Scan QR code"); i++) { adb("shell", "input", "keyevent", "KEYCODE_BACK"); await sleep(1200); }
      const step = async (labels, stage, scrolls = 0) => { const t = await h.tapLabel(labels, stage, scrolls, stage === "open CTA"); path.push(t.text ?? `not found: ${stage}`); return !t.notFound; };
      if (!(await step(["More options", "Menu", "Main menu"], "open the browser menu"))) return { path, ok: false };
      if (!uiNodes().some((n) => n.text === "Compact TOTP Authenticator" && n.bounds) && !(await step([/^Extensions\b/, "Add-ons"], "open Extensions", 2))) return { path, ok: false };
      if (!(await step(["Compact TOTP Authenticator"], "open CTA", 3))) return { path, ok: false };
      await sleep(2000);
      return { path, ok: true };
    };
    const choiceShown = () => { const t = texts(); return ["Take a photo", "Choose an image", "Capture a screen region", "Paste a link"].every((x) => t.includes(x)) && !t.includes("Use the camera"); };
    const tapText = async (text) => { const n = uiNodes().find((x) => (x.text === text || x.desc === text) && x.bounds); if (!n) return false; tapNode(n); await sleep(2500); return true; };
    // #84: the preview appears in an open settings tab without unsaved input, else in a new one.
    const settingsPages = async () => (await tree()).filter((c) => c.url.includes("/options/options.html")).map((c) => c.context);
    const waitPreview = async (pre) => {
      let page = null, v = null; const t0 = Date.now();
      for (let i = 0; i < 160 && !v?.preview; i++) {
        await sleep(250);
        for (page of await settingsPages()) {
          v = await evalIn(page, `Promise.resolve({ url: location.hash, preview: !document.getElementById("qrPreview").hidden, name: document.getElementById("qrName").value,
          algorithm: document.getElementById("qrAlgorithmValue").textContent, digits: document.getElementById("qrDigitsValue").textContent, period: document.getElementById("qrPeriodValue").textContent,
          masked: !/[A-Z2-7]{4}/.test(document.getElementById("qrSecretValue").textContent), status: document.getElementById("qrStatus").textContent })`).catch(() => null);
          if (v?.preview) break;
        }
      }
      if (page) await evalIn(page, `Promise.resolve(document.getElementById("qrCancel").click())`).catch(() => {});
      return { v: v && { ...v, reusedTab: pre.some((b) => b.context === page) }, pickToPreviewMs: Date.now() - t0 };
    };
    const scanBtn = () => uiNodes().find((n) => (n.text === "Scan QR code" || n.desc === "Scan QR code") && n.bounds);

    // P-entry and P-repeat: the tap shows the choice; Take a photo and Choose an image open their
    // dialog, a cancel (BACK) returns to the choice, and the same card opens the dialog again.
    let o = await openOverlay();
    if (!o.ok || !scanBtn()) {
      notTested("P-entry", "popup: Scan QR code shows CTA's choice", o.ok ? "scan button not found in the overlay" : `overlay not reached: ${o.path.join(" > ")}`);
    } else {
      tapNode(scanBtn()); await sleep(2500);
      const entry = { activity: top(), choice: choiceShown(), offers: texts().slice(0, 16) };
      record("P-entry", "popup, preference \"auto\": Scan QR code shows CTA's choice (Take a photo, Choose an image, Capture a screen region, Paste a link; no live camera) and opens no system dialog",
        entry.activity.startsWith(PKG) && entry.choice, entry);
      const rounds = [];
      for (const card of [...(camera ? ["Take a photo", "Take a photo"] : []), "Choose an image", "Choose an image"]) {
        const tapped = await tapText(card);
        const dialog = top();
        // Cancel only an opened system dialog; without one, BACK would close CTA's choice or leave Firefox.
        if (!dialog.startsWith(PKG)) { adb("shell", "input", "keyevent", "KEYCODE_BACK"); await sleep(1500); }
        await ensureForeground?.(`after ${card}`);
        rounds.push({ card, tapped, dialog, backTo: top(), choice: choiceShown() });
      }
      const opened = (r) => r.tapped && !r.dialog.startsWith(PKG) && (r.card === "Choose an image" ? DOCS.test(r.dialog) : /ChooserActivity/.test(r.dialog));
      record("P-repeat", "popup: Take a photo and Choose an image open their dialog again after a cancel; the choice stays usable (Firefox's Camera/Media chooser for the photo is browser-imposed)",
        rounds.every((r) => opened(r) && r.backTo.startsWith(PKG) && r.choice), { rounds });
    }

    // P-image and P-photo: decode through the real dialogs; masked preview with the right account.
    for (const [id, card, file, src, check] of [
      ["P-image", "Choose an image", "cta-card.png", fileURLToPath(CARD), (v) => /^CTA Test [AB] /.test(v.name)],
      ["P-photo", "Take a photo", "cta-card-a.png", pathA, (v) => JSON.stringify([v.name, v.algorithm, v.digits, v.period]) === JSON.stringify(["CTA Test A (geraetetest@example.test)", "SHA-1", "6", "30"])]]) {
      if (card === "Take a photo" && !camera) continue;
      media(file, src);
      for (const c of await settingsPages()) await evalIn(c, `Promise.resolve(document.getElementById("qrCancel").click())`).catch(() => {}); // no preview left from before
      const pre = await tree();
      o = await openOverlay();
      if (!o.ok || !scanBtn()) { notTested(id, `popup route "${card}"`, o.ok ? "scan button not found" : `overlay not reached: ${o.path.join(" > ")}`); continue; }
      tapNode(scanBtn()); await sleep(2000);
      const tapped = await tapText(card);
      const first = { activity: top(), offers: texts().slice(0, 12) };
      const steps = tapped ? await pickFlow(file) : ["card not found"];
      const { v, pickToPreviewMs } = await waitPreview(pre);
      shot(`popup-${id}`);
      const direct = card === "Choose an image" ? DOCS.test(first.activity) && !first.offers.some((t) => /^camera$/i.test(t)) : /ChooserActivity/.test(first.activity);
      record(id, card === "Choose an image"
        ? "popup: Choose an image opens the document picker directly (no camera); the test card (both codes) decodes; masked preview, nothing saved before confirmation"
        : "popup: Take a photo opens Firefox's Camera/Media chooser; an image of code A decodes to SHA-1/6/30; masked preview",
        tapped && direct && !!v?.preview && v.masked && check(v), { first, steps, pickToPreviewMs, page: v ?? null });
    }
  }
  media(null);
}
