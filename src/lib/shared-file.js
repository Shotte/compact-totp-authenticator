// The shared vault file (#24): a merge state encrypted with the key of the shared master password
// (PBKDF2 and AES-256-GCM as in the local vault). File and password are all a new device needs.
import { encryptJson, decryptJson } from "./crypto.js";
import { exactKeys, isValidKdf, b64Len, MAX_CIPHERTEXT_LENGTH } from "./vault.js";
import { InputError } from "./accounts.js";
import { validateState } from "./merge.js";

const FORMAT = "cta-shared", VERSION = 1;
export const MAX_SHARED_LENGTH = MAX_CIPHERTEXT_LENGTH + 4096;
// Bound to this format: neither a local vault nor an export can be passed off as a shared file.
const aad = (kdf) => JSON.stringify([FORMAT, VERSION, kdf.name, kdf.hash, kdf.iterations, kdf.salt]);

// Random padding: Nextcloud can derive a file's version tag from its size and the time in seconds, so two
// writes of the same size within one second look like the same version to a conditional upload.
const PAD = 4096;
const padding = () => "0".repeat(crypto.getRandomValues(new Uint16Array(1))[0] % PAD);

export async function sealShared(key, kdf, state) {
  const { iv, ct } = await encryptJson(key, { state, pad: padding() }, aad(kdf));
  if (ct.length > MAX_CIPHERTEXT_LENGTH) throw new InputError("sync-too-large");
  return JSON.stringify({ format: FORMAT, version: VERSION, kdf, iv, ciphertext: ct });
}

// Bounded checks before any key derivation or decryption.
export function parseShared(text) {
  let f;
  try { f = JSON.parse(text); } catch { throw new InputError("sync-damaged"); }
  if (f?.format === FORMAT && Number.isInteger(f.version) && f.version > VERSION) throw new InputError("sync-newer");
  if (!exactKeys(f, ["format", "version", "kdf", "iv", "ciphertext"]) || f.format !== FORMAT || f.version !== VERSION
    || !isValidKdf(f.kdf) || !b64Len(f.iv, 12) || typeof f.ciphertext !== "string" || f.ciphertext.length > MAX_CIPHERTEXT_LENGTH) {
    throw new InputError("sync-damaged");
  }
  return f;
}

// Throws "sync-decrypt" for a wrong password or a changed file (indistinguishable).
export async function openShared(key, f) {
  let state;
  try { ({ state } = await decryptJson(key, { iv: f.iv, ct: f.ciphertext }, aad(f.kdf))); } catch { throw new InputError("sync-decrypt"); }
  try { return validateState(state); } catch { throw new InputError("sync-damaged"); }
}
