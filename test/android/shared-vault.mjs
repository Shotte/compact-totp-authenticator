// Shared vault (#24) in Firefox for Android: automatic sync without "Sync now", also after Firefox was in
// the background, the conflict notice and the conflict choices. The second device is the same background
// code in this process. The server is reached over adb reverse; `cut` takes only the phone offline.
// Synthetic data only; the entries added here are removed at the end.
import { createService } from "../../src/lib/service.js";
import { createWebdav, fileUrl } from "../../src/lib/webdav.js";
import { MAX_SHARED_LENGTH } from "../../src/lib/shared-file.js";
import { fakeArea, fakeAlarms } from "../helpers/fakes.mjs";
import { fakeWebdav } from "../helpers/fake-webdav.mjs";
import { httpsServer } from "../helpers/https-server.mjs";
import { syntheticSecret } from "../helpers/fixtures.mjs";

const USER = "tester", APP = "synthetic-app-password", OTHER = "synthetic-second-device-24", SHARED = "synthetic-shared-vault-24", NEXT = "synthetic-next-shared-24"; // three passwords: `password` opens the phone, OTHER the second device, SHARED the shared vault
export const SHARED_SECRETS = [APP, OTHER, SHARED, NEXT, ...[51, 52, 53, 54, 55].map(syntheticSecret)];

export async function sharedVaultChecks({ call, evalIn, record, adb, sleep, shot, topActivity, ensureForeground, PKG, BASE, ctx, password }) {
  const fake = fakeWebdav({ user: USER, password: APP, now: Date.now });
  let cut = false, port = null;
  const server = await httpsServer(async (req, res) => {
    if (cut) { req.socket.destroy(); return; }
    let body = "";
    for await (const c of req) body += c;
    const r = fake.handle(req.method, `https://${req.headers.host}${req.url}`, req.headers, body);
    res.writeHead(r.status, r.headers).end(r.body);
  });
  port = server.address().port;
  adb("reverse", `tcp:${port}`, `tcp:${port}`);
  const address = `https://localhost:${port}`;

  // The two devices, with the same few actions.
  const device = (send) => {
    const ok = async (cmd, args = {}) => { const r = await send({ cmd, ...args }); if (!r?.ok) throw new Error(`${cmd}: ${r?.error} ${r?.reason}`); return r.result; };
    const id = (list, name) => { const a = list.accounts.find((x) => x.name === name); if (!a) throw new Error(`no entry "${name}"`); return a.id; };
    return { ok, names: async () => (await ok("listAccounts")).accounts.map((a) => a.name).sort(),
      order: async () => (await ok("listAccounts")).accounts.map((a) => a.name),
      move: async (name, toIndex) => { const l = await ok("listAccounts"); return ok("moveAccount", { id: id(l, name), toIndex, revision: l.revision }); },
      add: async (name, n) => ok("addAccount", { account: { name, url: "", secret: syntheticSecret(n) }, revision: (await ok("listAccounts")).revision }),
      rename: async (from, name) => { const l = await ok("listAccounts"); return ok("updateAccount", { id: id(l, from), patch: { name }, revision: l.revision }); },
      remove: async (name) => { const l = await ok("listAccounts"); return ok("deleteAccount", { id: id(l, name), revision: l.revision }); } };
  };
  const phone = device((m) => evalIn(ctx, `browser.runtime.sendMessage(${JSON.stringify(m)})`));
  const svc = createService({ session: fakeArea(), local: fakeArea(), alarms: fakeAlarms(), now: Date.now, transport: createWebdav({ fetch: fake.fetch, maxLength: MAX_SHARED_LENGTH }) });
  const pc = device((m) => svc.handle(m));

  const until = async (fn, ms = 45_000) => { for (const end = Date.now() + ms; Date.now() < end; await sleep(500)) if (await Promise.resolve().then(fn).catch(() => false)) return true; return false; };
  const inPage = (c, cond, ms) => until(() => evalIn(c, `Promise.resolve(!!(${cond}))`), ms);
  const contexts = async (path) => (await call("browsingContext.getTree", {})).contexts.filter((c) => c.url.startsWith(BASE + path)).map((c) => c.context);
  const popupTab = async () => {
    const before = await contexts("popup/popup.html");
    await evalIn(ctx, `browser.tabs.create({ url: ${JSON.stringify(BASE + "popup/popup.html")} }).then(() => true)`);
    let c;
    if (!(await until(async () => (c = (await contexts("popup/popup.html")).find((x) => !before.includes(x)))))) throw new Error("no popup page");
    await inPage(c, `document.body?.dataset.state === "unlocked"`);
    return c;
  };
  const shows = (c, name) => `document.getElementById("list").textContent.includes(${JSON.stringify(name)})`;
  const step = async (id, name, fn) => { let d; try { d = await fn(); } catch (e) { d = { error: e.message }; } record(id, name, d === true, d === true ? {} : { detail: d }); };
  const settings = async (hash = "#vault") => { // in front, as for a user
    await call("browsingContext.navigate", { context: ctx, url: `${BASE}options/options.html?${Date.now()}${hash}`, wait: "complete" });
    await evalIn(ctx, `browser.tabs.getCurrent().then((t) => browser.tabs.update(t.id, { active: true })).then(() => true)`);
    await inPage(ctx, `document.body?.dataset.state === "unlocked"`);
  };
  const review = `document.getElementById("syncReviewList").innerText`;
  const fits = `document.documentElement.scrollWidth <= document.documentElement.clientWidth + 1`;
  let popup, list; // list: the settings page the notice led to (any open one, not always ctx)

  try {
    const own = await phone.names();
    await step("V-create", "shared vault created on the phone in the Vault tab; a second device connects", async () => {
      await settings();
      await evalIn(ctx, `(async () => {
        const f = document.getElementById("syncForm"), e = f.elements;
        e.mode.value = "create"; f.dispatchEvent(new Event("change"));
        for (const [k, v] of Object.entries(${JSON.stringify({ address, user: USER, appPassword: APP, sharedPassword: SHARED, sharedConfirm: SHARED, masterPassword: password })})) e[k].value = v;
        document.getElementById("syncSubmit").scrollIntoView({ block: "center" }); return true; })()`);
      // Real taps: permissions.request() needs a user gesture. CTA's own question comes first (#193).
      const tap = async (id) => {
        const { result } = await call("script.evaluate", { target: { context: ctx }, awaitPromise: false, expression: `(document.getElementById("${id}").scrollIntoView({ block: "center" }), document.getElementById("${id}"))`, resultOwnership: "root" });
        await call("input.performActions", { context: ctx, actions: [{ type: "pointer", id: "t", parameters: { pointerType: "touch" }, actions: [
          { type: "pointerMove", x: 0, y: 0, origin: { type: "element", element: { sharedId: result.sharedId } } }, { type: "pointerDown", button: 0 }, { type: "pointerUp", button: 0 }] }] });
      };
      await tap("syncSubmit");
      if (!(await inPage(ctx, `document.getElementById("syncConsent").open`, 15_000))) return "no consent dialog";
      if (!(await evalIn(ctx, `Promise.resolve(((d) => d.scrollWidth <= d.clientWidth && d.getBoundingClientRect().right <= innerWidth)(document.getElementById("syncConsent")))`))) return "consent dialog cut off";
      await tap("syncConsentAgree");
      if (!(await inPage(ctx, `!document.getElementById("syncOn").hidden`, 90_000))) return await evalIn(ctx, `Promise.resolve([document.getElementById("syncSection").innerText.slice(0, 900)])`);
      await pc.ok("setup", { password: OTHER, confirm: OTHER });
      const { token } = await pc.ok("syncPreview", { address, user: USER, appPassword: APP, masterPassword: OTHER, sharedPassword: SHARED });
      await pc.ok("syncConnect", { token });
      await pc.ok("syncNow");
      const names = await pc.names();
      return JSON.stringify(names) === JSON.stringify(own) || names.length;
    });
    await step("V-auto", "changes arrive in both directions without the button", async () => {
      popup = await popupTab();
      await pc.add("Shared one", 51); await pc.ok("syncNow");
      if (!(await inPage(popup, shows(popup, "Shared one")))) return "not shown in the open popup";
      await phone.add("Shared two", 52);
      return await until(async () => { await pc.ok("syncNow"); return (await pc.names()).includes("Shared two"); }) || "not uploaded";
    });
    await step("V-background", "a change made while Firefox was in the background is there after returning", async () => {
      adb("shell", "input", "keyevent", "KEYCODE_HOME");
      await sleep(1500);
      const away = !topActivity().startsWith(PKG);
      await pc.add("Shared three", 53); await pc.ok("syncNow");
      await sleep(20_000); // long enough for Android to freeze the app (about 10 s, see ensureForeground)
      await ensureForeground("V-background");
      const start = Date.now(), shown = await inPage(popup, shows(popup, "Shared three"));
      return (away && shown) || { away, shown, ms: Date.now() - start };
    });
    await step("V-offline", "a change made offline is uploaded by itself once the server can be reached", async () => {
      cut = true;
      await phone.add("Shared four", 54);
      const failed = await until(async () => (await phone.ok("syncInfo")).error === "sync-network", 30_000);
      const early = (await pc.names()).includes("Shared four");
      cut = false;
      const there = await until(async () => { await pc.ok("syncNow"); return (await pc.names()).includes("Shared four"); }, 90_000);
      return (failed && !early && there) || { failed, early, there };
    });
    await step("V-order", "manual order: moved on the phone with the arrow button and on the PC, both lists are equal", async () => {
      await settings("#entries");
      const equal = () => until(async () => { await pc.ok("syncNow"); return JSON.stringify(await phone.order()) === JSON.stringify(await pc.order()); });
      if (!(await equal())) return { start: [await phone.order(), await pc.order()] };
      const before = await phone.order(), last = before.length - 1;
      await evalIn(ctx, `Promise.resolve(document.querySelectorAll("#accounts tbody tr")[${last}].querySelectorAll("button.move")[1].click() ?? true)`);
      const up = await until(async () => { await pc.ok("syncNow"); return (await pc.order())[last - 1] === before[last]; });
      await pc.move(before[last - 1], last - 1); // back to where it was
      const back = await until(async () => { await pc.ok("syncNow"); return JSON.stringify(await phone.order()) === JSON.stringify(before); });
      return (up && back && await equal()) || { up, back, before, phone: await phone.order(), pc: await pc.order() };
    });
    await step("V-notice", "the popup notice counts the open conflict and leads to the list in Settings", async () => {
      await settings("#general"); // an open settings page in another tab
      cut = true;
      await pc.remove("Shared one"); await pc.ok("syncNow");
      await phone.rename("Shared one", "Edited on the phone");
      cut = false;
      if (!(await inPage(popup, `!document.getElementById("conflicts").hidden`, 90_000))) return "no notice";
      const text = await evalIn(popup, `Promise.resolve(document.getElementById("conflictsText").textContent)`);
      shot("V-notice");
      const before = (await contexts("options/options.html")).length;
      await evalIn(popup, `Promise.resolve(document.getElementById("conflictsBtn").click() ?? true)`).catch(() => {}); // the page closes itself
      const there = await until(async () => {
        for (const c of await contexts("options/options.html")) if (await inPage(c, `document.activeElement?.id === "syncReviewTitle" && document.visibilityState === "visible"`, 400)) { list = c; return true; }
      }, 20_000);
      const pages = (await contexts("options/options.html")).length;
      return (/1/.test(text) && there && pages === before) || { text, there, before, pages };
    });
    await step("V-deleted", "deletion conflict: both versions shown, restoring brings the entry back on the second device", async () => {
      if (!(await inPage(list, `document.querySelector("#syncReviewList button")`))) return "no conflict list";
      const shown = await evalIn(list, `Promise.resolve(${review})`), wide = !(await evalIn(list, `Promise.resolve(${fits})`));
      shot("V-deleted");
      const before = (await pc.names()).includes("Edited on the phone");
      await evalIn(list, `Promise.resolve(document.querySelector("#syncReviewList button").click() ?? true)`);
      const after = await until(async () => { await pc.ok("syncNow"); return (await pc.names()).includes("Edited on the phone") && !(await pc.ok("syncInfo")).review.length; });
      const gone = await inPage(list, `document.getElementById("syncReview").hidden`);
      popup = await popupTab();
      const quiet = await inPage(popup, `document.getElementById("conflicts").hidden`);
      return (shown.includes("Edited on the phone") && !wide && !before && after && gone && quiet) || { shown, wide, before, after, gone, quiet };
    });
    await step("V-edited", "competing edits: fields side by side; keeping the shared version leaves both devices equal", async () => {
      cut = true;
      await pc.rename("Shared two", "Edit on the PC"); await pc.ok("syncNow");
      await phone.rename("Shared two", "Edit on the phone");
      cut = false;
      await settings();
      if (!(await inPage(ctx, `document.querySelector("#syncReviewList button")`, 60_000))) return "no conflict list";
      const shown = await evalIn(ctx, `Promise.resolve(${review})`), wide = !(await evalIn(ctx, `Promise.resolve(${fits})`));
      shot("V-edited");
      const live = (await phone.names()).find((n) => n.startsWith("Edit on the"));
      await evalIn(ctx, `Promise.resolve([...document.querySelectorAll("#syncReviewList button")].at(-1).click() ?? true)`);
      let x, y; // equal and nothing open: no open conflict alone could mean that the PC has not heard of it yet
      const after = await until(async () => { await pc.ok("syncNow"); [x, y] = [await phone.names(), await pc.names()];
        return JSON.stringify(x) === JSON.stringify(y) && !(await pc.ok("syncInfo")).review.length && !(await phone.ok("syncInfo")).review.length; });
      return (["Edit on the PC", "Edit on the phone"].every((n) => shown.includes(n)) && !wide && after && x.includes(live)) || { shown, wide, live, after, x, y };
    });
    await step("V-password", "shared password changed on the PC: the popup says so, the phone keeps its own password and an offline edit, refuses a wrong shared password and takes over the new one", async () => {
      const before = await phone.names();
      await pc.ok("syncRekey", { current: SHARED, next: NEXT, confirm: NEXT });
      await phone.ok("syncWake");
      if (!(await inPage(popup, `/./.test(document.getElementById("conflictsText").textContent) && !document.getElementById("conflicts").hidden`, 60_000))) return "no notice in the popup";
      shot("V-password-notice");
      cut = true;
      await phone.ok("lock"); await phone.ok("unlock", { password }); // its own password, offline
      await phone.add("Added while asked", 55);
      cut = false;
      await settings();
      const submit = (form, values) => evalIn(ctx, `(async () => { const f = document.getElementById(${JSON.stringify(form)}); for (const [k, v] of Object.entries(${JSON.stringify(values)})) f.elements[k].value = v; f.requestSubmit(); return true; })()`);
      if (!(await inPage(ctx, `!document.getElementById("syncAdoptForm").hidden`))) return "not asked for the new password";
      const wide = !(await evalIn(ctx, `Promise.resolve(${fits})`));
      await submit("syncAdoptForm", { password: "synthetic-wrong-24-x" });
      const wrong = await inPage(ctx, `document.querySelector("#syncAdoptForm .field-error")`, 60_000);
      shot("V-password-adopt");
      const early = (await pc.names()).includes("Added while asked");
      await submit("syncAdoptForm", { password: NEXT });
      if (!(await inPage(ctx, `document.getElementById("syncAdoptForm").hidden && document.getElementById("syncStatus").dataset.kind === "ok"`, 90_000))) return await evalIn(ctx, `Promise.resolve(document.getElementById("syncSection").innerText.slice(0, 900))`);
      const quiet = await inPage(popup, `document.getElementById("conflicts").hidden`, 60_000);
      const equal = await until(async () => { await pc.ok("syncNow"); return JSON.stringify(await pc.names()) === JSON.stringify([...before, "Added while asked"].sort()); });
      return (!wide && wrong && !early && quiet && equal) || { wide, wrong, early, quiet, equal };
    });
    await step("V-password-phone", "shared password changed on the phone in the Vault tab: the phone keeps its own password, the PC is asked and keeps its own", async () => {
      await settings();
      await evalIn(ctx, `(async () => { document.getElementById("syncRekey").open = true; const f = document.getElementById("syncRekeyForm"); f.scrollIntoView(); for (const [k, v] of Object.entries(${JSON.stringify({ current: NEXT, next: SHARED, confirm: SHARED })})) f.elements[k].value = v; return true; })()`);
      const wide = !(await evalIn(ctx, `Promise.resolve(${fits})`));
      shot("V-password-phone");
      await evalIn(ctx, `Promise.resolve(document.getElementById("syncRekeyForm").requestSubmit() ?? true)`);
      if (!(await inPage(ctx, `!document.getElementById("syncRekey").open && document.getElementById("syncStatus").dataset.kind === "ok"`, 90_000))) return await evalIn(ctx, `Promise.resolve(document.getElementById("syncSection").innerText.slice(0, 900))`);
      await phone.ok("lock"); await phone.ok("unlock", { password });
      const asked = await svc.handle({ cmd: "syncNow" });
      await pc.ok("lock"); await pc.ok("unlock", { password: OTHER });
      await pc.ok("syncAdopt", { password: SHARED }); await pc.ok("syncNow");
      return (!wide && asked.reason === "sync-password-changed" && JSON.stringify(await phone.names()) === JSON.stringify(await pc.names())) || { wide, asked };
    });
    await step("V-stop", "disconnecting keeps the entries", async () => {
      const before = await phone.names();
      await phone.ok("syncStop");
      const kept = JSON.stringify(await phone.names()) === JSON.stringify(before);
      for (const n of before) if (!own.includes(n)) await phone.remove(n);
      return (kept && JSON.stringify(await phone.names()) === JSON.stringify(own)) || { kept };
    });
  } finally {
    cut = false;
    await evalIn(ctx, `browser.permissions.remove({ origins: ["https://localhost/*"] })`).catch(() => {});
    for (const c of await contexts("popup/popup.html").catch(() => [])) await call("browsingContext.close", { context: c }).catch(() => {});
    adb("reverse", "--remove", `tcp:${port}`);
    server.closeAllConnections?.(); server.close();
  }
}
