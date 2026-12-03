// Live camera feasibility probe (1.1-B3, owner correction 2026-12-01): can an extension page in
// Firefox for Android obtain a camera stream with getUserMedia, and does it deliver frames? No
// product code is involved; the probe runs in the options page of the test build on the
// emulator's emulated back camera (synthetic picture, no host camera). Bug 1878830 reports that
// the permission prompt does not appear for extension pages on Firefox for Android; this
// records what actually happens on the version under test. No manifest permission is added.
export async function liveCameraProbe(h) {
  const { call, evalIn: rawEval, info, adb, sleep, uiNodes, tapNode, shot, ensureForeground, PKG, BASE } = h;
  const step = { name: "start" };
  // Every step has its own deadline and name, so a hang is attributed (run 46621885982 hung 90 s).
  const evalIn = (c, expr, name, ms = 20_000) => { step.name = name; return Promise.race([rawEval(c, expr), sleep(ms).then(() => { throw new Error(`${name}: no answer within ${ms} ms`); })]); };
  const androidCamera = adb("shell", "dumpsys", "package", PKG).includes("android.permission.CAMERA: granted=true");
  // Close a CTA popup overlay only if one is open: an unconditional BACK sent Firefox to the home
  // screen when nothing was open (R-cam mode B, run 47184912954).
  if (uiNodes().some((n) => ["Scan QR code", "Choose an image"].includes(n.text) || n.desc === "Scan QR code" || /^Copy code for /.test(n.text || n.desc))) { adb("shell", "input", "keyevent", "KEYCODE_BACK"); await sleep(800); }
  await ensureForeground?.("live camera probe start");
  // Media APIs wait for a focused document; browsingContext.activate does not bring a tab to the
  // front on Android. Use the foreground tab (the web page from A-launch) and load the options page there.
  const { contexts } = await call("browsingContext.getTree", {});
  const fg = [...contexts].reverse().find((c) => c.url.startsWith("http://10.0.2.2") || c.url.includes("/options/options.html")) ?? contexts.at(-1);
  await call("browsingContext.navigate", { context: fg.context, url: BASE + "options/options.html", wait: "complete" });
  await sleep(1000);
  shot("live-camera-page");
  const ctx = fg.context;
  // Each value separately with its own deadline (run 46627607272 hung on the combined query).
  const part = (expr, name) => evalIn(ctx, expr, name, 6000).catch((e) => `timeout: ${e.message}`);
  const before = {
    hasApi: await part(`Promise.resolve(!!navigator.mediaDevices?.getUserMedia)`, "api"),
    visible: await part(`Promise.resolve(document.visibilityState)`, "visibility"),
    focused: await part(`Promise.resolve(document.hasFocus())`, "focus"),
    tabCaptureApi: await part(`Promise.resolve(typeof browser.tabs?.captureVisibleTab)`, "tab capture api"),
    permission: await part(`navigator.permissions.query({ name: "camera" }).then((p) => p.state).catch((e) => "query failed: " + e.name)`, "permission"),
    devices: await part(`navigator.mediaDevices.enumerateDevices().then((d) => d.filter((x) => x.kind === "videoinput").length)`, "devices"),
  };
  // Start the request without awaiting it, so prompts can be observed and answered meanwhile.
  await evalIn(ctx, `Promise.resolve((() => { window.__lp = { state: "pending" };
    navigator.mediaDevices.getUserMedia({ video: { facingMode: "environment" } })
      .then((s) => { window.__lp = { state: "granted", label: s.getVideoTracks()[0]?.label ?? "", settings: s.getVideoTracks()[0]?.getSettings() ?? {} }; window.__lpStream = s; })
      .catch((e) => { window.__lp = { state: "rejected", name: e.name, message: String(e.message).slice(0, 160) }; });
    return true; })())`, "start getUserMedia");
  const prompts = [];
  let lp = { state: "pending" };
  for (let i = 0; i < 30 && lp.state === "pending"; i++) {
    await sleep(500);
    const nodes = uiNodes();
    const texts = nodes.map((n) => n.text || n.desc).filter(Boolean);
    const camText = texts.find((t) => /camera|kamera|pictures|record video|fotos|videos aufnehmen/i.test(t));
    if (camText && !prompts.some((p) => p.text === camText)) {
      prompts.push({ text: camText.slice(0, 160), buttons: texts.filter((t) => /allow|erlauben|while using|only this time|nur dieses mal|deny|block|don.t allow/i.test(t)).slice(0, 6) });
      shot("live-camera-prompt");
      // Test emulator only: accept the prompt to see whether a stream follows.
      const allow = nodes.find((n) => /^(allow|erlauben|while using the app|only this time|bei nutzung der app|nur dieses mal)$/i.test((n.text || n.desc).trim()));
      if (allow) { tapNode(allow); await sleep(1000); }
    }
    lp = await evalIn(ctx, `Promise.resolve(window.__lp)`, "poll result");
  }
  let frames = null;
  if (lp.state === "granted") {
    frames = await evalIn(ctx, `(async () => { const v = document.createElement("video"); v.muted = true; v.playsInline = true; v.srcObject = window.__lpStream;
      await v.play().catch(() => {}); await new Promise((r) => setTimeout(r, 1500));
      const w = v.videoWidth, h = v.videoHeight; let distinct = 0;
      if (w && h) { const c = new OffscreenCanvas(w, h), g = c.getContext("2d"); g.drawImage(v, 0, 0); const d = g.getImageData(0, 0, w, h).data; const seen = new Set();
        for (let i = 0; i < d.length; i += 4 * 997) seen.add((d[i] >> 4) * 256 + (d[i + 1] >> 4) * 16 + (d[i + 2] >> 4)); distinct = seen.size; d.fill(0); }
      for (const t of window.__lpStream.getTracks()) t.stop(); window.__lpStream = null;
      return { width: w, height: h, distinctColours: distinct }; })()`, "read frames");
  }
  const outcome = { androidCameraPermissionBefore: androidCamera, before, prompts, result: lp, frames };
  info(h.label ? `L-gum-${h.label}` : "L-gum", `live camera: getUserMedia from an extension page on Firefox for Android (emulated back camera)${h.label ? `, ${h.label}` : ""}`, outcome);
  // Feasibility finding, not a product check: INFO only, so a Firefox limitation never fails the gate.
  const usable = lp.state === "granted" && !!frames?.width && frames.distinctColours > 1;
  info(h.label ? `L-stream-${h.label}` : "L-stream", "live camera stream usable in an extension page (granted and delivering frames)", { usable, state: lp.state, reason: lp.state === "pending" ? "no answer within 15 s (no prompt resolved the request)" : lp.name ?? null });
}
