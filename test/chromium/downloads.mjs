// Export checks from the browser's own download events (#75 B3). A file in the download folder is
// a CTA download only if the browser reported it with Browser.downloadWillBegin. Chrome itself
// writes downloads.htm into the folder about 12 s after start, with no download event and no CTA
// code involved (probe 2026-12-06); such files are recorded as foreign, never counted as exports.

export const EXPORT_NAME = /^cta-export-\d{4}-\d{2}-\d{2}\.json$/;

// Downloads begun at or after `sinceMs`, merged with their latest progress state.
export function downloadsSince(events, sinceMs) {
  const byGuid = new Map();
  for (const e of events) {
    if (e.ms < sinceMs) continue;
    if (e.method === "Browser.downloadWillBegin") byGuid.set(e.guid ?? `#${byGuid.size}`, { guid: e.guid, file: e.file, url: e.url, state: "begun", ms: e.ms });
    else if (e.method === "Browser.downloadProgress" && byGuid.has(e.guid)) byGuid.get(e.guid).state = e.state;
  }
  return [...byGuid.values()];
}

// Files in the folder that no reported download explains (e.g. Chrome's downloads.htm).
export const foreignFiles = (files, begun) => files.filter((f) => !begun.some((d) => d.file && f.startsWith(d.file)));

// C4-1: exactly one download, the CTA export from the extension's own blob URL, completed, on disk.
export function checkExport({ begun, files, extensionId }) {
  const problems = [];
  if (begun.length !== 1) problems.push(`expected exactly one download, saw ${begun.length}`);
  const d = begun[0];
  if (d && !EXPORT_NAME.test(d.file ?? "")) problems.push(`unexpected file name ${d.file}`);
  if (d && !String(d.url ?? "").startsWith(`blob:chrome-extension://${extensionId}/`)) problems.push("download not from the extension's own blob URL");
  if (d && d.state !== "completed") problems.push(`download state ${d.state}`);
  if (d && !files.includes(d.file)) problems.push("downloaded file missing from the folder");
  return { ok: problems.length === 0, file: d?.file ?? null, problems, foreign: foreignFiles(files, begun) };
}

// C4-2: a refused export starts no download at all and leaves no export file.
export function checkNoExport({ begun, files }) {
  const problems = [];
  if (begun.length) problems.push(`download started: ${begun.map((d) => d.file).join(", ")}`);
  const exports = files.filter((f) => /^cta-export-/.test(f));
  if (exports.length) problems.push(`export file present: ${exports.join(", ")}`);
  return { ok: problems.length === 0, problems, foreign: foreignFiles(files, begun) };
}
