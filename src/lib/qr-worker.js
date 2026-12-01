// Decoder worker for picked images (module worker, started by decodeInWorker in qr.js). The pinned
// jsQR build registers itself on the worker global. Nothing is logged or stored; the worker is
// terminated after one image.
import "../vendor/jsqr/jsQR.js";
import { decodeQrFile } from "./qr.js";

self.onmessage = async ({ data: file }) => {
  try {
    self.postMessage({ text: await decodeQrFile(file, self.jsQR.default ?? self.jsQR) });
  } catch (e) {
    self.postMessage({ reason: e?.reason ?? "unknown" });
  }
};
