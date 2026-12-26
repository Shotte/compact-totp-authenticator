// An HTTPS server on localhost with a certificate made for this run. Tests only.
import { createServer } from "node:https";
import { execFileSync } from "node:child_process";
import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

export async function httpsServer(handler, { port = 0, host = "localhost" } = {}) {
  const dir = mkdtempSync(join(tmpdir(), "cta-dav-"));
  try {
    execFileSync("openssl", ["req", "-x509", "-newkey", "rsa:2048", "-nodes", "-days", "1", "-subj", `/CN=${host}`, "-addext", `subjectAltName=DNS:${host}`,
      "-keyout", join(dir, "key.pem"), "-out", join(dir, "cert.pem")], { stdio: "ignore", env: { ...process.env, MSYS_NO_PATHCONV: "1" } });
    const server = createServer({ key: readFileSync(join(dir, "key.pem")), cert: readFileSync(join(dir, "cert.pem")) }, handler);
    await new Promise((ok, no) => server.once("error", no).listen(port, "localhost", ok));
    return server;
  } finally { rmSync(dir, { recursive: true, force: true }); }
}
