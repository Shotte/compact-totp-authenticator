// #84: a QR scan from the popup reuses an open settings tab instead of opening one more, but only a
// tab that reports it holds nothing the user could lose. The background asks the open settings
// pages, brings the chosen tab to the front and tells that page to start; the page checks again. No
// answer, a page in use or any error: the caller opens a new tab, as before.
// A BroadcastChannel reaches only this extension's own pages. The messages carry the scan method and
// tab ids, never the captured image or a link; the page still takes those once with "scanTake".
// (runtime messages would also reach the listening pages and hide an unreachable background, #80/#86.)
const CHANNEL = "cta-scan";
export const SCAN_METHODS = ["camera", "photo", "screen", "image", "link", "ask", "held"];
const REPLY_MS = 1000; // a page that does not answer in time counts as not reusable

// Background side. pages(): number of open extension tabs, so nothing waits when there is none.
export function createScanTabs({ tabs, windows, pages, open = () => new BroadcastChannel(CHANNEL), replyMs = REPLY_MS }) {
  // Posts a message and collects the replies to it until `enough` says so or the time is up.
  const ask = (channel, message, enough) => new Promise((resolve) => {
    const id = crypto.randomUUID(), replies = [];
    const done = () => { clearTimeout(timer); channel.removeEventListener("message", onMessage); resolve(replies); };
    const onMessage = ({ data }) => { if (data?.re === id) { replies.push(data); if (enough(replies)) done(); } };
    const timer = setTimeout(done, replyMs);
    channel.addEventListener("message", onMessage);
    channel.postMessage({ ...message, id });
  });
  return {
    // source: the tab the user scans from. beforeStart(tab) runs before the page starts the scan.
    async reuse(method, source, beforeStart = async () => {}) {
      let channel;
      try {
        const count = await pages();
        if (!count) return null;
        channel = open();
        const replies = await ask(channel, { type: "probe" }, (r) => r.length >= count);
        for (const { page, tabId } of replies.filter((r) => r.free)) {
          const tab = await tabs.get(tabId).catch(() => null);
          if (!tab || (source && tab.incognito !== source.incognito)) continue; // never across private browsing
          await tabs.update(tab.id, { active: true });
          if (windows?.update) await windows.update(tab.windowId, { focused: true }).catch(() => {});
          await beforeStart(tab);
          const [r] = await ask(channel, { type: "start", page, method }, (x) => x.length > 0);
          if (r?.started) return tab;
        }
      } catch { /* a new tab opens instead */ } finally { channel?.close(); }
      return null;
    },
  };
}

// Page side. isFree(): nothing unsaved and no operation running; start(method) begins the scan.
export function answerScans({ tabId, isFree, start, channel = new BroadcastChannel(CHANNEL) }) {
  const page = crypto.randomUUID();
  channel.addEventListener("message", ({ data }) => {
    if (data?.type === "probe") channel.postMessage({ re: data.id, page, tabId, free: isFree() });
    if (data?.type === "start" && data.page === page) {
      const started = SCAN_METHODS.includes(data.method) && isFree();
      channel.postMessage({ re: data.id, started });
      if (started) start(data.method);
    }
  });
  return channel;
}
