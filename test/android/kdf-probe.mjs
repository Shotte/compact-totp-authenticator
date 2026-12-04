// Android unlock-timing investigation (owner request 2026-11-30): does a successful unlock run
// the real PBKDF2 derivation, with which iteration count, and why is it 8–44 ms on the emulator
// while a direct PBKDF2 600,000 takes about 0.9–1.6 s? Non-secret instrumentation only: the
// background's crypto.subtle.deriveKey/deriveBits are wrapped through the documented remote
// debugging protocol (test only; the shipped code is unchanged) and log function, hash,
// iteration count and salt length per call — never the password, the salt or a key.
import { rdpConnect } from "./rdp.mjs";
import { newKdf, deriveKey } from "../../src/lib/kdf.js";
import { sealVault } from "../../src/lib/vault.js";
import { addAccount } from "../../src/lib/accounts.js";

const HOOK = `(() => {
  if (!globalThis.__ctaKdfProbe) {
    const log = [], s = crypto.subtle;
    for (const fn of ["deriveKey", "deriveBits"]) {
      const orig = s[fn].bind(s);
      s[fn] = (alg, ...rest) => {
        if (alg && alg.name === "PBKDF2") log.push({ fn, hash: typeof alg.hash === "string" ? alg.hash : alg.hash?.name, iterations: alg.iterations, saltBytes: alg.salt?.byteLength ?? null });
        return orig(alg, ...rest);
      };
    }
    globalThis.__ctaKdfProbe = log;
  }
  return "hooked";
})()`;
const READ = `(() => globalThis.__ctaKdfProbe ? JSON.stringify(globalThis.__ctaKdfProbe.splice(0)) : "missing")()`;

export async function kdfProbe(h) {
  const { evalIn, msg, record, notTested, info, sleep, ctx, rdpForward, BASE, EXT_ID, PW, results } = h;
  const timed = async (cmd, args) => { const t = Date.now(); const r = await msg(cmd, args); return { ok: r.ok === true && r.result?.unlocked !== false, error: r.error ?? null, ms: Date.now() - t }; };

  // K-cache: the same PBKDF2 twice in the page, then with another salt (non-secret inputs).
  const cache = await evalIn(ctx, `(async () => {
    const k = await crypto.subtle.importKey("raw", new TextEncoder().encode("probe-not-a-secret"), "PBKDF2", false, ["deriveBits"]);
    const run = async (salt) => { const t = performance.now(); await crypto.subtle.deriveBits({ name: "PBKDF2", hash: "SHA-256", iterations: 600000, salt }, k, 256); return Math.round(performance.now() - t); };
    const a = new Uint8Array(16).fill(7), b = new Uint8Array(16).fill(9);
    return { first: await run(a), sameAgain: await run(a), otherSalt: await run(b) };
  })()`);
  info("K-cache", "direct PBKDF2-SHA-256 600,000 in an extension page: first, same inputs again, other salt (ms)", cache);

  // Remote debugging: wrap the background's derivation functions.
  let rdp = null, bg = null;
  try {
    await rdpForward();
    rdp = await rdpConnect(6111);
    await rdp.waitFor((p) => p.from === "root", 10_000);
    const { addons } = await rdp.request("root", "listAddons");
    const addon = addons.find((a) => a.id === EXT_ID);
    const w = await rdp.request(addon.actor, "getWatcher", { isServerTargetSwitchingEnabled: true });
    const m = rdp.mark();
    await msg("status"); // keeps the event page awake
    await rdp.request(w.actor ?? w.watcher?.actor, "watchTargets", { targetType: "frame" });
    await sleep(500);
    const targets = rdp.since(m).filter((p) => p.type === "target-available-form").map((p) => p.target);
    bg = targets.find((t) => /_generated_background_page\.html|background/.test(t.url ?? "") && t.url.startsWith(BASE));
    results.kdfProbeTargets = targets.map((t) => t.url);
  } catch (e) { results.kdfProbeError = e.message; }
  const evalBg = async (text) => {
    const m = rdp.mark();
    const r = await rdp.request(bg.consoleActor, "evaluateJSAsync", { text });
    const ev = await rdp.waitFor((p) => p.type === "evaluationResult" && p.resultID === r.resultID, 15_000, m);
    if (ev.exceptionMessage) throw new Error(ev.exceptionMessage);
    return ev.result;
  };
  const calls = async () => { const v = await evalBg(READ); return v === "missing" ? null : JSON.parse(v); };

  // A vault sealed in Node with its own salt and password: no derivation of this pair has ever
  // run in the browser process, so its first unlock cannot hit any derivation cache.
  const PW2 = "Synthetic-Sealed-Outside-2026";
  const kdf = newKdf();
  const sealed = await sealVault(await deriveKey(PW2, kdf), { accounts: addAccount([], { name: "Sealed outside", secret: h.sealedSecret }, "sealed-1") }, { revision: 1, kdf });

  if (!bg?.consoleActor) {
    notTested("K-derive", "every unlock attempt runs one PBKDF2 derivation with the vault's iteration count", `background target not reachable over RDP (${results.kdfProbeError ?? "no background frame"})`);
  } else {
    await evalBg(HOOK);
    await msg("lock"); await calls();
    const right = await timed("unlock", { password: PW }); const cRight = await calls();
    await msg("lock");
    const wrong = await timed("unlock", { password: PW + "-wrong" }); const cWrong = await calls();
    // Fresh salt and password (sealed outside): first and second unlock.
    const original = await evalIn(ctx, `browser.storage.local.get(["vault", "vault_backup", "vault_next"]).then((o) => JSON.stringify(o))`);
    await evalIn(ctx, `browser.storage.local.remove(["vault_backup", "vault_next"]).then(() => browser.storage.local.set({ vault: ${JSON.stringify(sealed)} })).then(() => true)`);
    const fresh1 = await timed("unlock", { password: PW2 }); const cFresh1 = await calls();
    await msg("lock");
    const fresh2 = await timed("unlock", { password: PW2 }); const cFresh2 = await calls();
    await msg("lock");
    // Back to the run's own vault.
    await evalIn(ctx, `browser.storage.local.set(${original}).then(() => true)`);
    const back = await timed("unlock", { password: PW }); await calls();

    const one = (c) => Array.isArray(c) && c.length === 1 && c[0].iterations === 600000 && c[0].hash === "SHA-256" && c[0].saltBytes === 16;
    const probeAlive = [cRight, cWrong, cFresh1, cFresh2].every((c) => c !== null);
    if (!probeAlive) notTested("K-derive", "every unlock attempt runs one PBKDF2 derivation with the vault's iteration count", "the event page restarted during the probe (hook lost)");
    else record("K-derive", "every unlock attempt runs exactly one PBKDF2-SHA-256 derivation with 600,000 iterations and a 16-byte salt (right, wrong, fresh vault twice)",
      one(cRight) && one(cWrong) && one(cFresh1) && one(cFresh2) && right.ok && !wrong.ok && fresh1.ok && fresh2.ok && back.ok,
      { right: { ...right, calls: cRight }, wrong: { ...wrong, calls: cWrong }, freshFirst: { ...fresh1, calls: cFresh1 }, freshSecond: { ...fresh2, calls: cFresh2 } });
    info("K-timing", "unlock timings (ms): run vault right/wrong; vault sealed outside the browser: first and second unlock", { right: right.ms, wrong: wrong.ms, freshFirst: fresh1.ms, freshSecond: fresh2.ms, directFirst: cache.first, directRepeat: cache.sameAgain });
  }
  rdp?.close();

  // K-store: after a lock, nothing decrypted or key-like is kept (storage.session empty or
  // without a key; vault ciphertext only; no other storage in the extension origin).
  await msg("lock");
  const store = await evalIn(ctx, `(async () => {
    const s = await browser.storage.session.get(null), l = await browser.storage.local.get(null);
    const lj = JSON.stringify(l);
    const idb = indexedDB.databases ? (await indexedDB.databases()).map((d) => d.name) : "n/a";
    const ck = typeof caches !== "undefined" ? await caches.keys() : "n/a";
    return { sessionKeys: Object.keys(s), sessionHasKey: Object.values(s).some((v) => v && typeof v === "object" && Object.values(v).some((x) => x instanceof CryptoKey)),
      localKeys: Object.keys(l), plaintextNames: ["Example Mail", "Synthetic Bank", "Git Host", "Pasted (bob)"].filter((n) => lj.includes(n)),
      vaultHasCiphertext: typeof l.vault?.ciphertext === "string", indexedDB: idb, localStorage: localStorage.length, caches: ck };
  })()`);
  record("K-store", "after a lock: no session key in storage.session, vault stored as ciphertext only (no plaintext names), no IndexedDB, localStorage or cache data in the extension origin",
    !store.sessionHasKey && store.vaultHasCiphertext && store.plaintextNames.length === 0 && (store.indexedDB === "n/a" || store.indexedDB.length === 0) && store.localStorage === 0 && (store.caches === "n/a" || store.caches.length === 0), store);
  await msg("unlock", { password: PW });
}
