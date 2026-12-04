# 1.1-B5 – Can "Foto aufnehmen" open the camera directly? (investigation)

Status: investigation only (owner request of 2026-12-03). No product change to the camera path.
The signed 1.0.0.5 and production 1.0.0 are unchanged.

## Question

On Firefox for Android, "Foto aufnehmen" opens Firefox's chooser "Kamera / Dateien" (shown on the
emulator as "Camera / Media"). Can an extension-compatible approach open the camera directly?

## Measurements (emulator, real taps, Android 14)

**Runs:** 47157320703 (Firefox 160.0.1, attempt 2) and 47159280067 (Firefox 162.0b4), commit
`a263430`, check `R-photo-variants-cam` (INFO). The shipped values were restored after the probe.

**File input variants**, a real tap on "Take a photo" with Firefox's camera permission granted.
Both Firefox versions behaved identically:

| `accept` | `capture` | Android activity in front | Offers |
|---|---|---|---|
| `image/*` | `environment` (shipped) | `ChooserActivity` | Camera, Media |
| `image/*` | `user` | `ChooserActivity` | Camera, Media |
| `image/jpeg` | `environment` | `ChooserActivity` | Camera, Media |
| `image/*` | none | `ChooserActivity` | Camera, Media |
| `image/*;capture=camera` | none | `GrantPermissionsActivity` | "Allow Firefox to record audio?" |
| empty | `environment` | `GrantPermissionsActivity` | "Allow Firefox to record audio?" |

**Live camera (`getUserMedia`) in the extension page** (checks L-gum-A and L-gum-B in every run,
both versions):
- Without Android's camera permission for Firefox, and also with it granted, the request stays
  **pending**: no prompt, no stream within 15 s.
- `enumerateDevices` does not answer within 6 s.
- This matches bug 1878830 ("navigator.getUserMedia() doesn't request for permission in addon
  ported to firefox android", open) and the earlier decision R1.1-g2.

## Bugzilla (read on 2026-12-03)

| Bug | Status | Content |
|---|---|---|
| **1939616** "[Feature] Ability to force camera on input element type=file" | UNCONFIRMED | Requests that `capture` open the camera directly; describes exactly the Camera/Media chooser |
| **1992270** | NEW | An invalid `accept` shows only the file picker. Comment 3 suggests `capture="user"`/`"environment"` "might be the magic thing"; comment 13: "mostly resolved by bug 1975933" |
| **1975933** | FIXED (146) | Adds camera **and microphone** options when `accept` is empty or invalid. It does not open the camera directly. This explains the microphone prompt in the last two rows above. |
| **1878830** | UNCONFIRMED | `getUserMedia` requests no permission in extensions on Android |

## Findings

1. **No measured variant opens the camera directly** on Firefox 160 or 162 Beta. Firefox always
   shows its chooser for image types, regardless of `capture`.
2. **Invalid or empty `accept` values are worse:** they make Android ask for **microphone**
   recording first.
3. **The live camera** is not usable from Firefox for Android extension pages, so there is no
   in-page camera path.
4. **There is no WebExtension API** for the Android camera.
5. **The remaining routes are not wanted:**
   - a native helper app, which is a new permission and a new component;
   - a web page outside the extension that receives the image, which would break the offline,
     no-network design.

   Neither is wanted or approved.

## Recommendation

Keep the current behaviour: `accept="image/*"`, `capture="environment"`, then Firefox's chooser,
then the camera app, then the existing offline decoder. It works on both versions, keeps the
pipeline unchanged and needs no permission. Re-check when bug 1939616 changes.
