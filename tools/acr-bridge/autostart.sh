#!/bin/sh
# Start the bridge by itself (the user: "I dont wanna have to run the script all the time"): a macOS LaunchAgent
# that runs it at login and keeps it running. Run once from the goban-trainer folder:
#   sh tools/acr-bridge/autostart.sh          # install (sets up the venv if needed) and start it now
#   sh tools/acr-bridge/autostart.sh off      # stop it and remove it
#   sh tools/acr-bridge/autostart.sh status   # is it running? the last lines of its log
set -e
LABEL=com.goban-trainer.acr-bridge
PLIST="$HOME/Library/LaunchAgents/$LABEL.plist"
LOG="$HOME/Library/Logs/acr-bridge.log"
DIR="$(cd "$(dirname "$0")" && pwd)"
case "${1:-on}" in
  off)
    launchctl bootout "gui/$(id -u)/$LABEL" 2>/dev/null || true
    rm -f "$PLIST"; echo "The bridge no longer starts by itself."; exit 0 ;;
  status)
    if launchctl print "gui/$(id -u)/$LABEL" >/dev/null 2>&1; then echo "Installed."; else echo "Not installed."; fi
    curl -s -m 2 http://127.0.0.1:8899/ping >/dev/null && echo "Running on 127.0.0.1:8899." || echo "Not answering on 127.0.0.1:8899."
    [ -f "$LOG" ] && { echo "--- $LOG"; tail -n 8 "$LOG"; }; exit 0 ;;
  on) ;;
  *) echo "usage: sh $0 [on|off|status]"; exit 1 ;;
esac
if [ ! -x "$DIR/.venv/bin/python" ]; then
  echo "Setting up the virtual environment…"
  python3 -m venv "$DIR/.venv"
  "$DIR/.venv/bin/pip" install -q pyobjc-framework-Quartz pyobjc-framework-Cocoa pyobjc-framework-ApplicationServices
fi
mkdir -p "$HOME/Library/LaunchAgents" "$HOME/Library/Logs"
cat > "$PLIST" <<PL
<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0"><dict>
  <key>Label</key><string>$LABEL</string>
  <key>ProgramArguments</key><array><string>$DIR/.venv/bin/python</string><string>$DIR/bridge.py</string></array>
  <key>RunAtLoad</key><true/>
  <key>KeepAlive</key><true/>
  <key>ThrottleInterval</key><integer>10</integer>
  <key>StandardOutPath</key><string>$LOG</string>
  <key>StandardErrorPath</key><string>$LOG</string>
  <key>ProcessType</key><string>Interactive</string>
</dict></plist>
PL
launchctl bootout "gui/$(id -u)/$LABEL" 2>/dev/null || true
launchctl bootstrap "gui/$(id -u)" "$PLIST"
sleep 2
echo "The bridge now starts by itself at login and restarts if it stops."
echo "Your token: $(cat "$HOME/.acr-bridge-token" 2>/dev/null || echo '(see the log)')"
echo
echo "Running in the background, it asks macOS for permission as Python, not Terminal:"
echo "if the site says macOS refused, turn on 'python3' (or 'Python') in System Settings > Privacy & Security >"
echo "Screen & System Audio Recording and in Accessibility, then run: sh $0 off && sh $0"
echo "Log: $LOG"
