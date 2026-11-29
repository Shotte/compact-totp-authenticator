# Roadmap 1.1–1.4

Status: **approved planning targets** (owner approval 2026-11-29). Version assignments are
targets, not release promises. Each version still needs its own analysis, review and release
approval (RELEASE.md). The published 1.0.0 (tag `v1.0.0`, AMO listed) stays unchanged.

Analysis and implementation packages for 1.1: [PLAN-1.1-CROSS-PLATFORM.md](PLAN-1.1-CROSS-PLATFORM.md).

## Requirements that apply to every version

- Firefox users keep their encrypted vault, settings and extension ID across updates.
- The compact popup stays the default.
- No plaintext TOTP secret, master password or derived key leaves the device.
- No new network access, permission or telemetry without the owner's explicit approval.
- Accessibility (keyboard, focus, contrast) and the de/en localization are not reduced.

## 1.1.0 — Cross-platform and multilingual support

| # | Requirement | Related |
|---|---|---|
| R1.1 | Firefox for Android | – |
| R1.2 | Google Chrome | #22 (Chromium feasibility study, Chrome and Edge) |
| R1.3 | Microsoft Edge | #22 |
| R1.4 | Brave, Vivaldi and Opera compatibility | #22 ("other Chromium-based browsers where compatible") |
| R1.5 | Shared browser-independent codebase | #22 |
| R1.6 | Touch optimization | – |
| R1.7 | Additional languages: French, Spanish, Italian, Brazilian Portuguese, Dutch, Polish | – |
| R1.8 | Automatic browser-language detection | – |
| R1.9 | Optional manual language selection | – |
| R1.10 | Localized store descriptions | – |
| R1.11 | Cross-browser and cross-platform test matrix | #31 (Windows CI flake in the browser suite) is to be resolved or re-classified as part of the new matrix |

## 1.2.0 — Secure synchronization

| # | Requirement | Related |
|---|---|---|
| R2.1 | End-to-end encrypted vault synchronization | #24 (research: Firefox Sync first, provider-independent for Android) |
| R2.2 | Nextcloud/WebDAV as the preferred initial backend | #24 lists WebDAV as a provider-independent option. **Changes #24's first priority** (Firefox Sync); #24 is to be updated after the 1.2 analysis |
| R2.3 | Multiple devices | #24 |
| R2.4 | Conflict detection and resolution | #24 (revision and conflict model) |
| R2.5 | Previous-state recovery | builds on the 1.0 previous-vault copy (#25 V2) |
| R2.6 | Device management and revocation | – |
| R2.7 | Full offline operation | – |
| R2.8 | No transmission of master passwords or plaintext secrets | #24 security requirements |

Synchronization is the first feature that needs network access. It needs a separate
permission, privacy and threat-model approval before implementation.

## 1.3.0 — User experience

| # | Requirement | Related |
|---|---|---|
| R3.1 | Configurable popup width and height | – |
| R3.2 | Investigate mouse-based resizing | – |
| R3.3 | Arrow-key navigation | #46 |
| R3.4 | Popup search | – |
| R3.5 | Favorites | – |
| R3.6 | Drag-and-drop ordering | – |
| R3.7 | Improved screen-reader and keyboard accessibility | #46; 1.0 limitation "screen-reader output not verified" |

## 1.4.0 — Import, export and backups

| # | Requirement | Related |
|---|---|---|
| R4.1 | QR-code import | – |
| R4.2 | Additional authenticator import formats | – |
| R4.3 | Additional export formats | – |
| R4.4 | Backup reminders | – |
| R4.5 | Improved recovery workflows | #17 (import an encrypted export into a non-empty vault) |

## Fallback

| # | Requirement |
|---|---|
| RF.1 | Investigate a standalone Android application only if Firefox for Android proves inadequate (decision after the 1.1-B Android prototype) |

## Existing issues, checked 2026-11-29

| Issue | Actual subject | Placement |
|---|---|---|
| #17 | Import an encrypted cta-export into a non-empty vault (preview, selective, no overwrite) | 1.4 (R4.5) |
| #22 | Chromium support (Chrome, Edge): feasibility study, target 1.1.0 | 1.1 (R1.2–R1.5); the analysis in PLAN-1.1 answers its study questions |
| #24 | Encrypted synchronization: evaluate Firefox Sync, keep Android provider-independent | 1.2 (R2.1–R2.8); its backend priority needs updating (R2.2) |
| #31 | Browser check C4-6: intermittent seeding conflict on Windows CI | 1.1 test matrix (R1.11); not a feature |
| #46 | Arrow-key navigation in the TOTP popup | 1.3 (R3.3) |

## Open point

The owner's request names "24 previously discussed roadmap requirements". This document lists
the 32 items of the approved version allocation (R1.1–RF.1). The separate list of 24 is not
in the repository or in this request. **The owner should confirm that nothing from it is
missing.**
