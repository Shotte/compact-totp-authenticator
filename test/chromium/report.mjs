// Result gating and diagnostics for the Chromium harnesses (1.1-B2, owner rules 2026-11-30):
// - every result names its execution environment; local runs are marked as possibly affected by
//   user input on a shared desktop;
// - an invalid attempt is never PASS; each non-PASS result says whether its cause is the product
//   (a check condition failed) or the test infrastructure (harness error, not measurable);
// - security-critical checks gate the run: FAIL, ERROR, NOT_TESTED or a missing result of a
//   critical check fails the run (exit 1), so a required CI job cannot pass on them;
// - on any gating problem, screenshots of the open extension pages and the target list are kept
//   next to the results as diagnostic evidence.
import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";

export function environment() {
  if (process.env.GITHUB_ACTIONS) {
    return { kind: "ci", label: `GitHub Actions, ${process.env.RUNNER_OS ?? "?"} ${process.env.ImageOS ?? ""}`.trim(),
      isolated: true, run: process.env.GITHUB_RUN_ID ?? null, attempt: process.env.GITHUB_RUN_ATTEMPT ?? null };
  }
  // CTA_TEST_ISOLATED=1: a dedicated test account without a shared desktop (the owner's test VM).
  if (process.env.CTA_TEST_ISOLATED === "1") {
    return { kind: "test-vm", label: process.env.CTA_TEST_ENV ?? "dedicated test account", isolated: true,
      note: "dedicated non-administrative test account; no shared desktop; supplementary compatibility evidence, not a required CI gate" };
  }
  return { kind: "local", label: process.env.CTA_TEST_ENV ?? "local workstation (interactive desktop)", isolated: false,
    note: "local GUI run: mouse clicks or focus changes on this desktop can affect it; not used as unattended regression evidence" };
}

export function gate(results, critical) {
  const byId = new Map(results.checks.map((c) => [c.id, c]));
  for (const c of results.checks) {
    if (c.verdict === "FAIL") c.cause = "product: the check condition failed";
    else if (c.verdict === "ERROR") c.cause = "infrastructure: harness error";
    else if (c.verdict === "NOT_TESTED") c.cause = `infrastructure: not measurable (${c.details?.why ?? c.details?.reason ?? "no reason recorded"})`;
  }
  const failures = results.checks.filter((c) => c.verdict === "FAIL").map((c) => c.id);
  const errors = results.checks.filter((c) => c.verdict === "ERROR").map((c) => c.id);
  const criticalNotTested = critical.filter((id) => byId.get(id)?.verdict === "NOT_TESTED");
  const criticalMissing = critical.filter((id) => !byId.has(id));
  const pass = !failures.length && !errors.length && !criticalNotTested.length && !criticalMissing.length;
  return { pass, critical, failures, errors, criticalNotTested, criticalMissing,
    rule: "FAIL, ERROR, or a critical check that is NOT_TESTED or missing fails the run" };
}

export async function diagnostics(br, outDir, prefix) {
  const saved = [];
  if (!br) return { saved, targets: [] };
  let targets = [];
  try { targets = await br.targets(); } catch { return { saved, targets: [] }; }
  mkdirSync(outDir, { recursive: true });
  for (const t of targets.filter((x) => x.type === "page" && x.url.startsWith(`chrome-extension://${br.extensionId}/`))) {
    try {
      const sid = await br.attach(t.targetId);
      const shot = await br.cdp("Page.captureScreenshot", { format: "png" }, sid);
      const file = `${prefix}-diag-${saved.length + 1}.png`;
      writeFileSync(join(outDir, file), Buffer.from(shot.data, "base64"));
      saved.push({ file, url: t.url.replace(/^chrome-extension:\/\/[^/]+/, "") });
    } catch { /* page gone */ }
  }
  return { saved, targets: targets.map((t) => ({ type: t.type, url: t.url.replace(/^chrome-extension:\/\/[^/]+/, "") })) };
}
