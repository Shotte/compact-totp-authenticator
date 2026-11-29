// Driver helpers, called by run-spike.mjs through CDP Runtime.evaluate.
globalThis.send = (cmd) => chrome.runtime.sendMessage({ cmd });
let port = null;
globalThis.openPort = () => { port = chrome.runtime.connect({ name: "idle-port" }); return true; };
globalThis.closePort = () => { port?.disconnect(); port = null; return true; };
