// Backup reminder (R4.4, #106; owner decisions D-K1, D-K2). storage.local "backupInfo" holds
// only the time (ms) and vault revision of the last verified encrypted export whose save the
// user confirmed: no secret, no name, no count. It is unauthenticated on purpose: changing or
// deleting it can only hide or show the reminder, never touch the vault (docs/SECURITY.md §16.1).
export const BACKUP_REMINDER_MS = 30 * 24 * 60 * 60 * 1000;

export function validBackupInfo(x) {
  return x && Number.isSafeInteger(x.exportedAt) && x.exportedAt >= 0
    && Number.isSafeInteger(x.revision) && x.revision >= 1
    ? { exportedAt: x.exportedAt, revision: x.revision } : null;
}

// Due when the reminder is on, the vault has entries, and either no encrypted export exists or
// the vault changed since it (other revision) and it is at least 30 days old.
export function backupReminderDue({ enabled, info, revision, count, now }) {
  if (!enabled || !(count > 0)) return false;
  const b = validBackupInfo(info);
  if (!b) return true;
  return b.revision !== revision && now - b.exportedAt >= BACKUP_REMINDER_MS;
}

// Records the mark of one encrypted export ({ exportedAt, revision } from exportVault) once the
// user has confirmed that the file was saved: a started download proves nothing. The mark keeps
// the revision of the exported state, so confirming late never covers a newer vault, and an
// older mark never replaces a newer record (e.g. confirmed in another tab).
export async function recordBackup(local, mark) {
  const b = validBackupInfo(mark);
  if (!b) return false;
  const cur = validBackupInfo((await local.get("backupInfo")).backupInfo);
  if (cur && cur.exportedAt > b.exportedAt) return false;
  await local.set({ backupInfo: b });
  return true;
}
