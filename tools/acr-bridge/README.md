# ACR bridge

Your own view of your ACR or Ignition table on the site (`#/acr`), played from there. ACR support, asked in live chat, said personal
clients are allowed (bots are not) and that Screen Shield may be disabled. Ignition's support said yes to the same
question.

It is a remote view of one window: it streams the table window you pick and sends back the clicks and keys you make on
the site. It never reads cards, never decides and never acts on its own. There's no assistance of any kind on that page.

## On the Mac where ACR runs

```sh
python3 -m venv tools/acr-bridge/.venv     # once (Homebrew's Python won't install packages system-wide)
tools/acr-bridge/.venv/bin/pip install pyobjc-framework-Quartz pyobjc-framework-Cocoa pyobjc-framework-ApplicationServices
tools/acr-bridge/.venv/bin/python tools/acr-bridge/bridge.py     # each time
```

1. It prints a token, which is kept in `~/.acr-bridge-token`. Paste it into the site's ACR page (Poker → "Your ACR table →").
2. macOS asks once for **Screen Recording** (to see the window) and **Accessibility** (to click in it) for your terminal
   app. Allow both in System Settings → Privacy & Security, then restart the bridge.
3. In ACR, turn **Screen Shield** off, or the picture is black. Ignition plays in the browser: drag its table tab
   into a **window of its own** and pick that window. Each room keeps its own button spots.
4. Use Chrome or Firefox. If the browser asks to reach devices on your local network, allow it. Safari may refuse to
   connect to a local server from an https page.

The first time, press each big button (Fold, Check/Call, Bet/Raise, Bet box), then click where it is on the table.
After that, the buttons and the keys f / c / r / b click those spots. You can also click anywhere on the picture to
click there, and type a bet amount on it (Enter confirms).

A click raises that exact table window (even when the site is open in the same browser) and brings its app forward for an instant, then gives focus back to your browser. The table window must not
be minimized. It can sit behind the browser or on another screen.

## Start it by itself

So you don't have to run it each time:

```sh
sh tools/acr-bridge/autostart.sh          # once: starts it now, and at every login, and restarts it if it stops
sh tools/acr-bridge/autostart.sh status   # running? last log lines (~/Library/Logs/acr-bridge.log)
sh tools/acr-bridge/autostart.sh off      # undo
```

Running in the background, it asks macOS for permission as **Python**, not Terminal. Turn on Python (or python3) in
Screen & System Audio Recording and in Accessibility, then run `sh tools/acr-bridge/autostart.sh off` and
`sh tools/acr-bridge/autostart.sh` to restart it. After a Homebrew Python upgrade you may need to allow it again.

## Safety

- Listens on 127.0.0.1 only. Every request but `/ping` needs the token, so other pages and machines can't see your
  table or click in it.
- To make a new token, delete `~/.acr-bridge-token`.

## Testing without a Mac

`python3 tools/acr-bridge/bridge.py --fake` serves a drawn test picture and logs clicks and keys (at `/log`).
`tests/playtest/acr-table.js` drives the page against it.
