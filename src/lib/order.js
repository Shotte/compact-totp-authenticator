// The common order of the shared vault (#24). Pure. Every entry carries its own position
//   pos { p: sort key, e: edit }
// so moving one entry changes only that entry, and moves of different entries on two devices both
// count. For the same entry the higher edit wins (merge.js). The order is by p, then by ID.
// p is 8 base-36 digits (one step per entry at either end) plus a fraction for places in between that
// never ends in "0", so there is always room between two different keys.
// shortcut: about every 5th move into the same shrinking gap makes a key one character longer and
// nothing shortens it again. Renumber all entries if files grow from that.
const DIGITS = "0123456789abcdefghijklmnopqrstuvwxyz", KEY = /^[0-9a-z]{8}([0-9a-z]*[1-9a-z])?$/;
const START = 36 ** 7;
export const isKey = (p) => typeof p === "string" && KEY.test(p);

const head = (n) => n.toString(36).padStart(8, "0");
const after = (p) => head(p === undefined ? START : parseInt(p.slice(0, 8), 36) + 1);
const before = (p) => head(parseInt(p.slice(0, 8), 36) - 1);
export function between(lo, hi) {
  let out = "", open = false; // open: already below hi
  for (let i = 0; ; i++) {
    const a = i < lo.length ? DIGITS.indexOf(lo[i]) : 0, b = open ? 36 : DIGITS.indexOf(hi[i]);
    if (b - a > 1) return out + DIGITS[(a + b) >> 1];
    if (b > a) open = true;
    out += DIGITS[a];
  }
}

// Keys for `n` places between two keys; either may be missing.
function keys(n, lo, hi) {
  const out = [];
  if (hi === undefined) for (let p = lo; out.length < n;) out.push(p = after(p));
  else if (lo === undefined) for (let p = hi; out.length < n;) out.unshift(p = before(p));
  else if (n > 0) {
    const half = n >> 1, p = between(lo, hi); // halving keeps the keys short
    out.push(...keys(half, lo, p), p, ...keys(n - 1 - half, p, hi));
  }
  return out;
}

// Indexes of a longest strictly rising run in `list`: the entries that can keep their position.
function rising(list) {
  const ends = [], previous = [];
  list.forEach((p, i) => {
    let lo = 0, hi = ends.length;
    while (lo < hi) { const m = (lo + hi) >> 1; if (list[ends[m]] < p) lo = m + 1; else hi = m; }
    previous[i] = ends[lo - 1];
    ends[lo] = i;
  });
  const out = new Set();
  for (let i = ends.at(-1); i !== undefined; i = previous[i]) out.add(i);
  return out;
}

const byPosition = (a, b) => (a.pos.p < b.pos.p ? -1 : a.pos.p > b.pos.p ? 1 : a.id < b.id ? -1 : 1);
export const sorted = (entries) => Object.entries(entries).map(([id, e]) => ({ id, ...e })).sort(byPosition);

// The user's moves: new keys for the entries that left their place in `ids` (one favorites block).
// Entries without a position at the end stay without one: append() puts them behind everything the
// other devices added meanwhile. Returns Map(id -> key).
export function movedKeys(entries, ids) {
  const has = (id) => !!entries[id].pos, out = new Map();
  const list = ids.slice(0, ids.findLastIndex(has) + 1), placed = list.filter(has);
  if (placed.length === list.length && placed.every((id, i) => !i || byPosition({ id: placed[i - 1], ...entries[placed[i - 1]] }, { id, ...entries[id] }) < 0)) return out;
  const stay = rising(placed.map((id) => entries[id].pos.p)), fixed = new Set(placed.filter((_, i) => stay.has(i)));
  let gap = [], lo;
  const fill = (hi) => { keys(gap.length, lo, hi).forEach((p, i) => out.set(gap[i], p)); gap = []; lo = hi; };
  for (const id of list) if (fixed.has(id)) fill(entries[id].pos.p); else gap.push(id);
  fill(undefined);
  return out;
}

// Keys at the end for all entries without a position, in the order of `ids`, then of the object.
export function appendKeys(entries, ids) {
  let last;
  for (const e of Object.values(entries)) if (e.pos && !(e.pos.p <= last)) last = e.pos.p;
  const open = [...new Set([...ids, ...Object.keys(entries)])].filter((id) => Object.hasOwn(entries, id) && !entries[id].pos);
  return new Map(keys(open.length, last, undefined).map((p, i) => [open[i], p]));
}
