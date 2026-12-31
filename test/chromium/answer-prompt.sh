#!/bin/bash
# Answers the browser's own permission prompt on a virtual display (Linux, CI only) with real key presses and
# keeps pictures of it: answer-prompt.sh accept|refuse
mkdir -p "$RESULTS_DIR"; n="$RESULTS_DIR/prompt-$(date +%s)-$1"
xdotool search --onlyvisible --name '.*' 2>/dev/null | while read -r w; do echo "     window $w $(xdotool getwindowname "$w" | cut -c1-60)"; done
import -window root "$n-1.png"
if [ "$1" = refuse ]; then xdotool key Escape; else xdotool key Tab; sleep 0.4; import -window root "$n-2.png"; xdotool key Return; fi
sleep 1; import -window root "$n-3.png"
