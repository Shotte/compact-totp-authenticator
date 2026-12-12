// #112: a lock-setting save (background, vault first, then the storage.local display copy) and a
// following ordinary setting save (page, storage.local) must not interleave. The background's
// read-modify-write could otherwise revert the page's write (seen as browser check L-1 on macOS).
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createService } from "../src/lib/service.js";
import { fakeArea, fakeAlarms, clock } from "./helpers/fakes.mjs";

const PW = "correct horse battery staple";

test("mechanism: a settings write landing inside setSecuritySettings' display-copy update is lost", async () => {
  const local = fakeArea(), clk = clock();
  const svc = createService({ session: fakeArea(), local, alarms: fakeAlarms(), now: clk.now });
  const call = (cmd, a = {}) => svc.handle({ cmd, ...a });
  assert.equal((await call("setup", { password: PW, confirm: PW })).ok, true);
  await local.set({ settings: { language: "auto", autoLockMinutes: 5 } });
  // The page writes the language exactly between the background's read and write of "settings".
  const get = local.get.bind(local);
  let injected = false;
  local.get = async (k) => {
    const r = await get(k);
    if (k === "settings" && !injected && r.settings) { injected = true; await local.set({ settings: { ...r.settings, language: "de" } }); }
    return r;
  };
  assert.equal((await call("setSecuritySettings", { autoLockMinutes: 15, idleLock: false, idleLockMinutes: 5 })).ok, true);
  assert.equal(injected, true);
  assert.equal((await get("settings")).settings.language, "auto", "the concurrent page write was reverted");
});

test("page: ordinary settings are saved only after a pending lock-setting save has finished", () => {
  const js = readFileSync(new URL("../src/options/options.js", import.meta.url), "utf8");
  const save = js.slice(js.indexOf("async function saveSettings("), js.indexOf("\n}\n", js.indexOf("async function saveSettings(")));
  assert.ok(save.indexOf("await securityWrite") >= 0 && save.indexOf("await securityWrite") < save.indexOf("storage.local.set"));
  assert.match(js, /await \(securityWrite = call\("setSecuritySettings", next\)\)/);
  assert.match(save, /await \(plainWrite = browser\.storage\.local\.set\(\{ settings \}\)\)/);
  // A lock-setting save waits for a pending page write, but only after the idle permission
  // request, which must stay the first await of the change handler (user activation).
  const sec = js.slice(js.indexOf("async function saveSecurity("));
  assert.ok(sec.indexOf("permissions.request(IDLE)") < sec.indexOf("await plainWrite"));
  assert.ok(sec.indexOf("await plainWrite") < sec.indexOf("securityWrite = call"));
  // Waiting never rethrows: a failed earlier save cannot block or break the next one.
  assert.match(js, /await securityWrite\?\.catch\(\(\) => \{\}\)/);
  assert.match(js, /await plainWrite\?\.catch\(\(\) => \{\}\)/);
});
