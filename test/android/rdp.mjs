// Minimal Firefox remote debugging protocol client (length-prefixed JSON over TCP), for the
// Android smoke test. Unlike a request/reply client it keeps every packet, so event packets
// (target-available-form, evaluationResult) from the watcher-based DevTools API are not lost.
import { connect as tcp } from "node:net";

// Splits a buffer into complete "<byte length>:<json>" packets; the incomplete tail is returned.
export function parsePackets(buf) {
  const packets = [];
  for (;;) {
    const i = buf.indexOf(0x3a);
    if (i < 0) break;
    const len = Number(buf.subarray(0, i).toString());
    if (!Number.isInteger(len) || len < 0) throw new Error("RDP: bad frame header");
    if (buf.length < i + 1 + len) break;
    packets.push(JSON.parse(buf.subarray(i + 1, i + 1 + len).toString()));
    buf = buf.subarray(i + 1 + len);
  }
  return { packets, rest: buf };
}

export async function rdpConnect(port, host = "127.0.0.1") {
  const sock = tcp(port, host);
  const log = [], waiters = [];
  let buf = Buffer.alloc(0);
  sock.on("data", (d) => {
    const r = parsePackets(Buffer.concat([buf, d]));
    buf = r.rest;
    for (const p of r.packets) {
      log.push(p);
      for (const w of [...waiters]) if (w.match(p)) { waiters.splice(waiters.indexOf(w), 1); w.res(p); }
    }
  });
  await new Promise((res, rej) => { sock.once("connect", res); sock.once("error", rej); });
  const mark = () => log.length;
  const since = (m) => log.slice(m);
  const waitFor = (match, ms = 30_000, from = 0) => {
    const hit = log.slice(from).find(match);
    if (hit) return Promise.resolve(hit);
    return new Promise((res, rej) => {
      const w = { match, res };
      waiters.push(w);
      setTimeout(() => { const i = waiters.indexOf(w); if (i >= 0) { waiters.splice(i, 1); rej(new Error(`RDP: no matching packet within ${ms} ms`)); } }, ms);
    });
  };
  // A reply is the next packet from the actor without an event "type" (or with an error).
  const request = async (to, type, extra = {}, ms = 30_000) => {
    const m = mark();
    const s = JSON.stringify({ to, type, ...extra });
    sock.write(`${Buffer.byteLength(s)}:${s}`);
    const p = await waitFor((x) => x.from === to && (x.error || !x.type), ms, m);
    if (p.error) throw new Error(`RDP ${type}: ${p.error} ${p.message ?? ""}`.trim());
    return p;
  };
  return { request, waitFor, mark, since, close: () => sock.destroy() };
}

// Self-check of the framing (run: node test/android/rdp.mjs --self-test).
if (process.argv.includes("--self-test")) {
  const a = JSON.stringify({ from: "root", ü: 1 }), b = JSON.stringify({ from: "x" });
  const whole = Buffer.from(`${Buffer.byteLength(a)}:${a}${Buffer.byteLength(b)}:${b}`);
  const one = parsePackets(whole.subarray(0, whole.length - 3));
  const two = parsePackets(Buffer.concat([one.rest, whole.subarray(whole.length - 3)]));
  if (one.packets.length !== 1 || one.packets[0].ü !== 1 || two.packets.length !== 1 || two.packets[0].from !== "x" || two.rest.length) throw new Error("rdp self-test failed");
  let bad = false; try { parsePackets(Buffer.from("x1:{}")); } catch { bad = true; }
  if (!bad) throw new Error("rdp self-test: bad header accepted");
  console.log("rdp self-test ok");
}
