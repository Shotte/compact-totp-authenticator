// Decoder worker for picked images (module worker, started by decodeInWorker in qr.js). The pinned
// ZXing bundle registers itself on the worker global. Nothing is logged or stored; the worker is
// terminated after one image.
import "../vendor/zxing/zxing.min.js";
import { decodeQrFile, qrReader } from "./qr.js";

self.onmessage = async ({ data: file }) => {
  try {
    self.postMessage({ text: await decodeQrFile(file, qrReader(self.ZXing)) });
  } catch (e) {
    self.postMessage({ reason: e?.reason ?? "unknown" });
  }
};
