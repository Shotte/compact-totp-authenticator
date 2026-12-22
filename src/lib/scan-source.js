// Source web page of a screen-region recapture on Android (device test 1.0.0.4; owner's safety check
// of 2026-12-02). When the background opens the options page from a capture, it records the tab the
// user opened CTA on: its id and a SHA-256 fingerprint of its address (not the address itself). A
// recapture from the options page captures that tab only while it still shows the same address,
// checked before switching to it, before the capture and after it; a navigated tab (a different
// address, or none visible because the activeTab grant was revoked) or a closed one is never
// captured. No permission beyond activeTab; the store is storage.session (memory, cleared at start).
// tabs: { get, update, query, captureVisibleTab } (browser.tabs); store: browser.storage.session.

export async function addressFingerprint(url) {
  if (typeof url !== "string" || !url) return null;
  const hash = new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(url)));
  return Array.from(hash, (b) => b.toString(16).padStart(2, "0")).join("");
}

const fail = (reason) => ({ ok: false, error: "invalid", reason });

export function createScanSources({ tabs, store, settle = () => new Promise((r) => setTimeout(r, 500)) }) {
  const load = async () => (await store.get("scanSources")).scanSources ?? {};
  async function current(src) {
    let tab;
    try { tab = await tabs.get(src.tabId); } catch { return null; } // closed
    return { tab, same: (await addressFingerprint(tab?.url)) === src.address };
  }
  return {
    // page: the options tab just created or reused; tab: the web page's tab (address visible under the grant).
    async remember(page, tab) {
      if (!page?.id) return;
      const address = await addressFingerprint(tab?.url);
      const all = await load();
      // No address: no recapture, the page explains the way. A reused tab (#84) forgets its earlier source.
      if (tab?.id && tab.id !== page.id && address) all[page.id] = { tabId: tab.id, address };
      else if (page.id in all) delete all[page.id];
      else return;
      await store.set({ scanSources: all });
    },
    async recapture(pageTabId) {
      if (typeof tabs.captureVisibleTab !== "function") return fail("screen-unavailable");
      const src = (await load())[pageTabId];
      if (!src) return fail("screen-no-source");
      let now = await current(src);
      if (!now) return fail("screen-no-source");
      if (!now.same) return fail("screen-source-lost"); // not even switched to
      let image = null;
      try {
        await tabs.update(src.tabId, { active: true });
        await settle(); // let the page paint before the capture
        const [visible] = await tabs.query({ active: true, windowId: now.tab.windowId });
        now = await current(src);
        if (visible?.id === src.tabId && now?.same) {
          image = await tabs.captureVisibleTab(now.tab.windowId, { format: "png" });
          if (!(await current(src))?.same) image = null; // navigated during the capture: discarded
        }
      } catch { image = null; } // grant gone or a restricted page
      finally { await Promise.resolve(tabs.update(pageTabId, { active: true })).catch(() => {}); }
      if (typeof image !== "string" || !image.startsWith("data:image/png;base64,")) return fail("screen-source-lost");
      return { ok: true, result: { image } };
    },
    // Recovery: switch to the recorded tab (whatever it shows now; nothing is captured).
    async show(pageTabId) {
      const src = (await load())[pageTabId];
      if (!src || !(await current(src))) return fail("screen-no-source");
      await tabs.update(src.tabId, { active: true });
      return { ok: true, result: {} };
    },
  };
}
