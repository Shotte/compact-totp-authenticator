// Entry-level merge for the shared vault (#24, KeePass 2 model). Pure: no storage, no network, no
// clock, no keys. A state is what one device knows:
//   entries { id: { account, v, at, pos } } live entries; pos = place in the common order (order.js),
//                                          missing in files from before it existed
//   deleted { id: { v, at, k?, merged? } } deletion markers; k = hash of the TOTP configuration
//   review  { "id:edit": { account, at } } versions that lost a conflict, kept until the user decides
//   closed  [ "id:edit" ]                  review items the user has decided
// v is the set of edits a version builds on, newest first; its first edit names the version. An edit
// is a counter plus a random part, so the order never depends on a device clock ("at" is display only).
// A version that another one builds on is superseded; two versions that do not know each other are a
// conflict. The rules are the same on every device and in every order, so all devices end up equal.
import { addAccount, groupFavorites } from "./accounts.js";
import { sorted, movedKeys, appendKeys, isKey } from "./order.js";

// shortcut: an edit older than this many falls out of v; a device that far behind gets a review item
// instead of a silent update. Raise it if that shows up in practice.
export const MAX_EDITS = 50;
const EDIT = /^\d{8}-[0-9a-z]{16}$/;
const ID = /^[0-9A-Za-z][\w-]{0,63}$/; // also keeps "__proto__" out of the objects below
const RID = /^[0-9A-Za-z][\w-]{0,63}:\d{8}-[0-9a-z]{16}$/;

export const emptyState = () => ({ entries: {}, deleted: {}, review: {}, closed: [] });

const content = ({ name, url, secret, algorithm, digits, period, favorite }) =>
  ({ name, url: url ?? "", secret, algorithm, digits, period, ...(favorite === true ? { favorite: true } : {}) });
export const same = (a, b) => JSON.stringify(content(a)) === JSON.stringify(content(b));
export const configOf = (a) => `${a.secret}|${a.algorithm}|${a.digits}|${a.period}`;
// A favorite mark alone is no reason to ask the user.
const sameForUser = (a, b) => configOf(a) === configOf(b) && a.name === b.name && (a.url ?? "") === (b.url ?? "");

export async function configHash(a) {
  const d = new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(configOf(a))));
  return [...d].map((b) => b.toString(16).padStart(2, "0")).join("");
}

const desc = (list) => [...new Set(list)].sort().reverse().slice(0, MAX_EDITS);
const randomPart = () => [...crypto.getRandomValues(new Uint8Array(8))].map((b) => b.toString(16).padStart(2, "0")).join("");
const nextEdit = (v, part) => `${String((v.length ? Number(v[0].slice(0, 8)) : 0) + 1).padStart(8, "0")}-${part}`;
// Entries with new positions; a position is an edit of its own, beside the content.
const placed = (entries, keys, random) => (keys.size === 0 ? entries : { ...entries, ...Object.fromEntries([...keys].map(([id, p]) =>
  [id, { ...entries[id], pos: { p, e: nextEdit(entries[id].pos ? [entries[id].pos.e] : [], random()) } }])) });
const lastMove = (list) => list.map((e) => e.pos).filter(Boolean).sort((x, y) => (x.e < y.e ? 1 : -1))[0];
const knows = (a, b) => a.v.includes(b.v[0]);

// The user's own changes since `state`: compares the vault's entries with it. An entry whose ID was
// deleted before was brought back on purpose (previous vault restored) and gets a new ID, because a
// deletion marker is final. New entries at the end get their position from place().
// Returns the new state and the entry list with those IDs.
export async function capture(state, accounts, { at, newId, random = randomPart }) {
  let entries = {};
  const deleted = { ...state.deleted }, list = [];
  for (const a of accounts) {
    const id = Object.hasOwn(state.deleted, a.id) || !ID.test(a.id) ? newId() : a.id;
    const old = Object.hasOwn(state.entries, id) ? state.entries[id] : null;
    list.push({ ...a, id });
    entries[id] = old && same(old.account, a) ? old
      : { account: content(a), v: desc([nextEdit(old?.v ?? [], random()), ...(old?.v ?? [])]), at, ...(old?.pos ? { pos: old.pos } : {}) };
  }
  for (const [id, old] of Object.entries(state.entries)) {
    if (Object.hasOwn(entries, id)) continue;
    deleted[id] = { v: desc([nextEdit(old.v, random()), ...old.v]), at, k: await configHash(old.account) };
  }
  const blocks = [list.filter((a) => a.favorite === true), list.filter((a) => a.favorite !== true)];
  for (const b of blocks) entries = placed(entries, movedKeys(entries, b.map((a) => a.id)), random);
  return { state: { ...state, entries, deleted }, accounts: list };
}

// Entries without a position go to the end: first those in `ids`, in that order. Run after the merge
// and before storing or uploading, so the order of a file always comes from one device.
export const place = (state, ids, random = randomPart) => ({ ...state, entries: placed(state.entries, appendKeys(state.entries, ids), random) });

// A device with entries joins a shared state it has no history with. An entry with the same TOTP
// configuration is the same entry, and the shared version applies; an entry the shared vault deleted
// earlier goes to review; everything else is added behind the shared entries, in this device's order.
// Returns the state, the entry list and what happens.
export async function join(shared, accounts, { at, newId, random = randomPart }) {
  const byConfig = new Map(Object.entries(shared.entries).map(([id, e]) => [configOf(e.account), id]));
  const gone = new Set(Object.values(shared.deleted).map((d) => d.k).filter(Boolean));
  const local = emptyState(), list = [], taken = new Set();
  const info = { added: [], both: [], review: [] };
  for (const a of accounts) {
    const id = byConfig.get(configOf(a)) ?? (ID.test(a.id) && !Object.hasOwn(shared.entries, a.id) && !Object.hasOwn(shared.deleted, a.id) ? a.id : newId());
    const version = { account: content(a), v: [`00000000-${random()}`], at }; // older than any shared version
    if (Object.hasOwn(shared.entries, id)) {
      if (taken.has(id)) { // twice in this vault (1.0 allowed it)
        if (!sameForUser(local.entries[id].account, a)) { local.review[`${id}:${version.v[0]}`] = { account: version.account, at }; info.review.push(a.name); }
        continue;
      }
      (sameForUser(shared.entries[id].account, a) ? info.both : info.review).push(a.name);
    } else if (gone.has(await configHash(a))) {
      local.review[`${id}:${version.v[0]}`] = { account: version.account, at };
      info.review.push(a.name);
      continue;
    } else info.added.push(a.name);
    taken.add(id);
    local.entries[id] = version;
    list.push({ ...a, id });
  }
  info.incoming = Object.entries(shared.entries).filter(([id]) => !taken.has(id)).map(([, e]) => e.account.name);
  const state = place(merge(shared, local), [...Object.keys(shared.entries), ...list.map((a) => a.id)], random);
  return { state, accounts: project(state), info };
}

// Commutative and idempotent. Nothing is dropped unless a newer version builds on it; everything
// else ends up in review.
export function merge(a, b) {
  const entries = {}, deleted = {}, review = { ...a.review, ...b.review };
  const keep = (id, e) => { review[`${id}:${e.v[0]}`] = { account: e.account, at: e.at }; };
  const ids = new Set([a, b].flatMap((s) => [...Object.keys(s.entries), ...Object.keys(s.deleted)]));
  for (const id of ids) {
    const live = [a, b].filter((s) => Object.hasOwn(s.entries, id)).map((s) => s.entries[id]);
    const gone = [a, b].filter((s) => Object.hasOwn(s.deleted, id)).map((s) => s.deleted[id]);
    const v = desc([...live, ...gone].flatMap((x) => x.v));
    if (gone.length) {
      // Deletion wins; a version the deleting device did not know waits for the user.
      for (const e of live) if (!gone.some((d) => knows(d, e))) keep(id, e);
      // A real deletion outranks a "merged into another entry" marker.
      const d = [...gone].sort((x, y) => !!x.merged - !!y.merged || (x.v[0] < y.v[0] ? 1 : -1))[0];
      deleted[id] = { ...d, v: desc([d.v[0], ...v]) };
      continue;
    }
    const [win, lose] = live.length === 1 || live[0].v[0] >= live[1].v[0] ? live : [live[1], live[0]];
    if (lose && !knows(win, lose) && !sameForUser(win.account, lose.account)) keep(id, lose);
    const pos = lastMove(live);
    entries[id] = { ...win, v, ...(pos ? { pos } : {}) };
  }
  // The same TOTP configuration added on two devices becomes one entry (lowest ID).
  const byConfig = new Map();
  for (const id of Object.keys(entries).sort()) {
    const e = entries[id], first = byConfig.get(configOf(e.account));
    if (!first) { byConfig.set(configOf(e.account), id); continue; }
    if (!sameForUser(entries[first].account, e.account)) keep(id, e);
    deleted[id] = { v: desc([nextEdit(e.v, "0".repeat(16)), ...e.v]), at: e.at, merged: true };
    delete entries[id];
  }
  const closed = [...new Set([...a.closed, ...b.closed])].sort();
  for (const rid of closed) delete review[rid];
  return { entries, deleted, review, closed };
}

// The vault's entry list for a state whose entries all have a position: the same on every device.
export const project = (state) => groupFavorites(sorted(state.entries).map(({ id, account }) => ({ id, ...account })));

const canonical = (x) => (Array.isArray(x) ? x.map(canonical) : x && typeof x === "object"
  ? Object.fromEntries(Object.keys(x).sort().map((k) => [k, canonical(x[k])])) : x);
export const sameState = (a, b) => JSON.stringify(canonical(a)) === JSON.stringify(canonical(b));

// The user decides a review item. "restore" brings the version back: into the entry with the same
// TOTP configuration if there is one, else as an entry of its own. Nothing else is changed.
export function decideReview(state, accounts, rid, restore, newId) {
  if (!Object.hasOwn(state.review, rid)) return null;
  const { [rid]: item, ...review } = state.review;
  let list = accounts;
  if (restore) {
    const i = accounts.findIndex((a) => configOf(a) === configOf(item.account));
    list = i < 0 ? groupFavorites([...accounts, { id: newId(), ...item.account }])
      : accounts.map((a, n) => (n === i ? { ...a, name: item.account.name, url: item.account.url } : a));
  }
  return { state: { ...state, review, closed: [...state.closed, rid].sort() }, accounts: list };
}

// Shape and content check for a decrypted state from outside. Throws; never repairs.
export function validateState(s) {
  const bad = () => { throw new Error("state"); };
  const map = (o) => (o && typeof o === "object" && !Array.isArray(o) ? Object.entries(o) : bad());
  const version = (x) => (x && Number.isFinite(x.at) && Array.isArray(x.v) && x.v.length > 0 && x.v.length <= MAX_EDITS
    && x.v.every((e) => typeof e === "string" && EDIT.test(e)) && JSON.stringify(x.v) === JSON.stringify(desc(x.v))) || bad();
  // Same rules as manual entry; a value they would change is not one CTA wrote.
  const account = (a) => { if (!same(addAccount([], a, "x")[0], { ...a, favorite: undefined })) bad(); };
  if (!s || typeof s !== "object") bad();
  for (const [id, e] of map(s.entries)) { if (!ID.test(id) || Object.hasOwn(s.deleted ?? {}, id)) bad(); version(e); account(e.account);
    if (e.pos !== undefined && !(isKey(e.pos?.p) && EDIT.test(e.pos.e))) bad(); }
  for (const [id, d] of map(s.deleted)) {
    if (!ID.test(id)) bad();
    version(d);
    if (!(d.merged === true || /^[0-9a-f]{64}$/.test(d.k))) bad();
  }
  for (const [rid, r] of map(s.review)) { if (!RID.test(rid) || !Number.isFinite(r?.at)) bad(); account(r.account); }
  if (!Array.isArray(s.closed) || !s.closed.every((r) => typeof r === "string" && RID.test(r))) bad();
  return s;
}
