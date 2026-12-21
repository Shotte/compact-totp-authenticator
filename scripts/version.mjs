// Numeric extension versions (release:source): major.minor.patch, plus an optional fourth component that only
// unlisted release candidates use (1.2.0 < 1.2.0.90 < 1.2.1). Missing components count as 0.
export const VERSION_RE = /^\d+\.\d+\.\d+(\.\d+)?$/;
export const isCandidateVersion = (v) => v.split(".").length === 4;
export function compareVersions(a, b) {
  const x = a.split(".").map(Number), y = b.split(".").map(Number);
  for (let i = 0; i < Math.max(x.length, y.length); i++) if ((x[i] ?? 0) !== (y[i] ?? 0)) return (x[i] ?? 0) - (y[i] ?? 0);
  return 0;
}
