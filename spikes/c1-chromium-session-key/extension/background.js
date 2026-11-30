// C1 spike service worker. Holds a non-extractable AES-GCM key only in a module global (option A)
// and reports what happens to it. Test-only; the probe text is synthetic.
const instanceId = crypto.randomUUID();
const startedAt = Date.now();
let key = null; // option A: memory of this worker instance only
let probe = null;
let keepalive = null;
const PROBE = new TextEncoder().encode("synthetic-probe-not-a-secret");
const tag = (v) => Object.prototype.toString.call(v);

async function decryptProbe(k) {
  const pt = await crypto.subtle.decrypt({ name: "AES-GCM", iv: probe.iv }, k, probe.ct);
  return new TextDecoder().decode(pt) === "synthetic-probe-not-a-secret";
}

const handlers = {
  status: async () => ({ instanceId, startedAt, hasKey: !!key }),
  async gen() {
    key = await crypto.subtle.generateKey({ name: "AES-GCM", length: 256 }, false, ["encrypt", "decrypt"]);
    const iv = crypto.getRandomValues(new Uint8Array(12));
    probe = { iv, ct: await crypto.subtle.encrypt({ name: "AES-GCM", iv }, key, PROBE) };
    let exportable = true;
    try { await crypto.subtle.exportKey("raw", key); } catch (e) { exportable = e.name; }
    return { instanceId, extractable: key.extractable, exportKeyRaw: exportable, decrypts: await decryptProbe(key) };
  },
  async decrypt() {
    if (!key) return { instanceId, hasKey: false };
    return { instanceId, hasKey: true, decrypts: await decryptProbe(key) };
  },
  // Does chrome.storage.session keep a CryptoKey? (1.0 stores the key object there on Firefox.)
  async sessionStore() {
    const k = await crypto.subtle.generateKey({ name: "AES-GCM", length: 256 }, false, ["encrypt", "decrypt"]);
    const out = {};
    try { await chrome.storage.session.set({ top: k, nested: { key: k, n: 1 } }); out.set = "resolved"; } catch (e) { out.set = `${e.name}: ${e.message}`; }
    const got = await chrome.storage.session.get(["top", "nested"]);
    out.top = { tag: tag(got.top), json: JSON.stringify(got.top) ?? "undefined" };
    out.nested = { tag: tag(got.nested?.key), json: JSON.stringify(got.nested) ?? "undefined" };
    out.isCryptoKey = got.top instanceof CryptoKey || got.nested?.key instanceof CryptoKey;
    await chrome.storage.session.clear();
    return out;
  },
  // A9: while "unlocked", call a cheap extension API every 20 s. Chrome documents that
  // "calling an extension API resets this timer" (service worker lifecycle).
  async keepaliveOn() { keepalive ??= setInterval(() => chrome.runtime.getPlatformInfo(), 20000); return { ok: true }; },
  async keepaliveOff() { clearInterval(keepalive); keepalive = null; return { ok: true }; },
  async alarmOn() { await chrome.alarms.create("tick", { periodInMinutes: 0.5 }); return { ok: true }; },
  async alarmOff() { await chrome.alarms.clear("tick"); return { ok: true }; },
  // PBKDF2-SHA-256 600,000 as in CTA 1.0, to size the cost of "unlock on every open".
  async kdfTime() {
    const base = await crypto.subtle.importKey("raw", new TextEncoder().encode("Synthetic-Spike-Password-2026"), "PBKDF2", false, ["deriveKey"]);
    const t = performance.now();
    await crypto.subtle.deriveKey({ name: "PBKDF2", hash: "SHA-256", salt: crypto.getRandomValues(new Uint8Array(16)), iterations: 600000 },
      base, { name: "AES-GCM", length: 256 }, false, ["encrypt", "decrypt"]);
    return { ms: Math.round(performance.now() - t) };
  },
};

chrome.alarms.onAlarm.addListener(() => {}); // the event itself is what is measured
chrome.runtime.onMessage.addListener((msg, _sender, reply) => {
  const h = handlers[msg?.cmd];
  if (!h) return false;
  h().then(reply, (e) => reply({ error: `${e.name}: ${e.message}` }));
  return true;
});
chrome.runtime.onConnect.addListener(() => {}); // C1-A6: an open port without traffic
