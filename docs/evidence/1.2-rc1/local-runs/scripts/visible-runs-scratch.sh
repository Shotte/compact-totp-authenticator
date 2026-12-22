#!/bin/bash
# Visible runs (real mouse/keys, only in the test browsers). Usage: visible-runs.sh rc1|resize
R="C:/Users/Shotte/AppData/Local/Temp/claude/f5c3bbecc05c2229/169b0460-fc23-496d-9bdb-a1aa56a9d733/scratchpad/rc1-checks"
W=/c/Workspace/_worktrees/cta-rc1signed
XPI="C:/Workspace/_cta-1.2-rc1-a/dist/signing/1.1.90/signed/compact_totp_authenticator-1.1.90.xpi"
RC1CR="C:/Workspace/_cta-1.2-rc1-a/dist/targets/chromium"
PROTO="C:/Workspace/_worktrees/cta-resize"
CHROME="C:/Program Files/Google/Chrome/Application/chrome.exe"
EDGE="C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe"
cd "$W" || exit 1
step() { echo "=== $(date +%H:%M:%S) $*"; }
case "$1" in
rc1)
  step B-10;          node test/browser/rc1-b10-space-scratch.mjs "$XPI" "$R/visible-b10.json"
  step Chrome 2-5;    MODE=2-5 node test/chromium/rc1-real-toolbar-scratch.mjs "$CHROME" "$RC1CR" "$R/visible-chrome-2-5.json"
  step Edge 2-5 2-7;  node test/chromium/rc1-real-toolbar-scratch.mjs "$EDGE" "$RC1CR" "$R/visible-edge-2-5-2-7.json" 20 ;;
resize)
  step resize FF;     node test/browser/proto-resize-firefox-scratch.mjs "$PROTO/src" "$R/visible-resize-firefox.json"
  step resize Chrome; MODE=resize node test/chromium/rc1-real-toolbar-scratch.mjs "$CHROME" "$PROTO/dist/targets/chromium" "$R/visible-resize-chrome.json"
  step resize Edge;   MODE=resize node test/chromium/rc1-real-toolbar-scratch.mjs "$EDGE" "$PROTO/dist/targets/chromium" "$R/visible-resize-edge.json" ;;
*) echo "usage: $0 rc1|resize"; exit 2 ;;
esac
step done
