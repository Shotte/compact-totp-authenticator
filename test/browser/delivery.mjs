// Harness message delivery to the extension background (#31).
//
// Cause, from the Firefox source (toolkit/components/extensions/parent/ext-backgroundPage.js
// and ExtensionParent.sys.mjs, Firefox 161):
// - Messages from extension pages do not reset the event page's idle timer (bug 1852317).
//   With the test profile's 3 s timeout the page starts suspending after any short pause.
// - A message that arrives while the page is SUSPENDING goes to the old context. That context
//   is unloaded when the suspension completes, so the sender gets "Receiving end does not
//   exist". It is unknown whether a write in that handler was committed.
//
// Synchronization instead of delays: while a harness message is in flight, an attempt to suspend
// the event page is cancelled. This uses Firefox's own path: "background-script-reset-idle"
// with a reason other than "parentapicall" turns SUSPENDING back into RUNNING.
// - Pauses between messages stay untouched. B6-4, C2-9 scenario 6, R-3 and C5-5 still suspend
//   the page there, and they prove the restart with `startedAt`.
// - A crashed or killed background is not prevented. Its error is returned with diagnostics.
// - Writes are never repeated. Read-only commands are repeated at most twice, as in the
//   product (lib/ui.js call(), SECURITY.md §7.7).

export const REPEATABLE = new Set(["status", "getCodes", "listAccounts", "previousStatus", "importPreview", "lock", "unlock"]);
export const DELIVERY = /Receiving end does not exist/;
const REASON = "cta-harness-inflight";

// Chrome-scope function sources (evaluated with privileged chrome access).
export function guardSources(extId) {
  const ext = `WebExtensionPolicy.getByID(${JSON.stringify(extId)})?.extension`;
  return {
    enter: `async () => {
      const g = (globalThis.__ctaHarness ??= { inflight: 0, cancels: [], hooked: new WeakSet() });
      const e = ${ext};
      if (!e) return "no-extension";
      if (!g.hooked.has(e)) {
        g.hooked.add(e);
        e.on("background-script-suspend", () => {
          if (g.inflight > 0) { g.cancels.push({ at: Date.now(), when: "suspend", inflight: g.inflight });
            e.emit("background-script-reset-idle", { reason: ${JSON.stringify(REASON)} }); }
        });
      }
      g.inflight++;
      const s = e.backgroundState;
      if (s === "suspending") { g.cancels.push({ at: Date.now(), when: "enter", inflight: g.inflight });
        e.emit("background-script-reset-idle", { reason: ${JSON.stringify(REASON)} }); }
      return s;
    }`,
    exit: `async () => { const g = globalThis.__ctaHarness; if (!g || g.inflight < 1) return false; g.inflight--; return true; }`,
    state: `async () => ${ext}?.backgroundState ?? "no-extension"`,
    stats: `async () => ({ inflight: globalThis.__ctaHarness?.inflight ?? 0, cancels: globalThis.__ctaHarness?.cancels ?? [] })`,
  };
}

// send(ctx, message) → the background's answer, or throws the browser's error.
// guard: { enter, exit, state } (async; enter returns the background state) or null when the
// privileged chrome scope is unavailable (Firefox ESR 140): then delivery is unguarded.
// log: an array that receives one diagnostics record per delivery error.
export function createMsg({ send, guard = null, sleep, now = Date.now, log = [] }) {
  let last = 0;
  return async function msg(ctx, cmd, args = {}) {
    for (let attempt = 1; ; attempt++) {
      const t0 = now();
      const gapMs = last ? t0 - last : null;
      const stateBefore = guard ? await guard.enter() : "unguarded";
      try {
        const result = await send(ctx, { cmd, ...args });
        last = now();
        return result;
      } catch (e) {
        last = now();
        if (!DELIVERY.test(e.message)) throw e;
        const stateAfter = guard ? await guard.state().catch((x) => `state-error: ${x.message}`) : "unguarded";
        const d = { cmd, attempt, at: new Date(t0).toISOString(), gapMs, elapsedMs: last - t0, stateBefore, stateAfter };
        log.push(d);
        if (!REPEATABLE.has(cmd) || attempt >= 3) return { ok: false, error: "delivery", reason: e.message.slice(0, 80), diagnostics: d };
      } finally {
        // A failed exit would leave the guard active and silently block later suspensions:
        // fail loudly instead.
        if (guard && !(await guard.exit())) throw new Error(`harness guard: unbalanced exit after ${cmd}`);
      }
      await sleep(300);
    }
  };
}
