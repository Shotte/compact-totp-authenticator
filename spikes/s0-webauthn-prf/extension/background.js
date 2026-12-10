// S0 spike: the toolbar/menu entry opens the test page in a tab (Firefox may close an extension
// popup during WebAuthn, bug 2026687). No other background logic.
import "./compat.js";
browser.action.onClicked.addListener(() => browser.tabs.create({ url: browser.runtime.getURL("spike.html") }));
