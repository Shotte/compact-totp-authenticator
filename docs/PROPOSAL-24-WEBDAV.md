# Proposed update to issue #24 (synchronization): WebDAV first

Status: **proposal for the owner's review, 2026-11-29. Not posted to #24 and not
implemented.** Synchronization stays in 1.2 (ROADMAP R2.1–R2.8).

**Update 2026-12-04 (owner decision):** synchronization moves to **1.3.0**, WebDAV first is decided,
and automatic synchronization is mandatory (ROADMAP R2.1–R2.14, `docs/PLAN-1.2-1.3.md` §3). The
comment text below is the historical draft; the version actually posted to #24 refers to 1.3.0.

## Why a change is needed

- #24 (opened before 1.0) puts **Firefox Sync (`storage.sync`) first**. It names WebDAV, a cloud
  folder or a file only as the provider-independent path for Android and other clients.
- The approved roadmap names **Nextcloud/WebDAV as the preferred initial backend** (R2.2).
- The issue should record the new priority without losing the earlier analysis.

## Proposed comment text for #24

```text
Roadmap update (owner-approved roadmap, docs/ROADMAP.md, R2.1–R2.8, target 1.2.0):
the preferred initial backend is now Nextcloud/WebDAV. Firefox Sync stays documented above
as the original first option and as a possible later Firefox-only backend.

Why WebDAV first:
- One backend for every 1.1 target. storage.sync exists in Chrome too, but syncs only inside
  one browser vendor's account. Firefox Sync does not connect Firefox to Chrome or Edge.
  On Android, extension storage.sync data is not synced with the Mozilla account (Extension
  Workshop, "Differences between desktop and Android extensions").
- Size: storage.sync quotas (about 100 KB in total, 8 KB per item, as noted above) limit large
  vaults and need chunking. A WebDAV file holds the whole encrypted vault in one object.
- User control: self-hosted Nextcloud, or any WebDAV provider the user chooses. CTA operates
  no server.
- Same security boundary as planned above: only ciphertext leaves the device (vault v1 or a
  versioned cta-export successor). The master password and the key never leave the device.
  The server is untrusted: rollback, replay and deletion must be detectable through revisions
  and generations.

Consequences, each needing approval before implementation:
- First network access in CTA: a host permission for the user's WebDAV URL, requested at
  runtime (optional host permission). Privacy texts and the AMO data-collection declaration
  must be reviewed.
- Credentials for the WebDAV account must be stored. That is a new secret class; options
  (encrypted under the vault key, or entered per session) are part of the 1.2 analysis.
- Offline first: CTA keeps working fully without the server; sync is opt-in.

The questions above (1,000-account vault, merge model, new-device join, threat model) stay
valid and move to the 1.2 analysis. This issue stays open as the 1.2 research issue.
```

## What stays unchanged

- The issue's goal, security requirements and open questions.
- The Firefox Sync analysis: quota, rate limits and the rotation/generation questions.
- No label, milestone or state change without the owner's approval.
