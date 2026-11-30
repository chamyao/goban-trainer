#!/usr/bin/env python3
"""ACR bridge: your own view of your ACR (or Ignition) table on the site, played from there.

The user: "I just want to be able to play on my own UI on the site"; ACR support, asked in live chat, said personal
clients are allowed (bots are not) and that Screen Shield may be disabled; Ignition's support said yes to the same
question. Ignition plays in the browser on a Mac: give its table a window of its own and pick that window. So this is a remote view of ONE window,
nothing more: it streams the ACR table window you pick to the site's #/acr page and sends back the clicks and keys
YOU make there. It never reads the cards, never decides, never acts on its own, and carries no assistance of any kind.

Runs on the Mac where ACR runs:
    python3 -m venv tools/acr-bridge/.venv        # once
    tools/acr-bridge/.venv/bin/pip install pyobjc-framework-Quartz pyobjc-framework-Cocoa pyobjc-framework-ApplicationServices
    tools/acr-bridge/.venv/bin/python tools/acr-bridge/bridge.py   # prints a token: paste it into the site's page once
macOS asks once for Screen Recording (to see the window) and Accessibility (to click in it) for your terminal app.
In ACR, turn Screen Shield off (allowed by ACR support), or the window comes out black.

    python3 tools/acr-bridge/bridge.py --fake     # no ACR, no Mac: a test picture, clicks logged (for tests)

Listens on 127.0.0.1 only. Every request needs the token (header X-Token or ?token=), so other pages and other
machines can't see your table or click in it.
"""
import argparse, json, os, secrets, struct, subprocess, sys, tempfile, threading, time, zlib
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from urllib.parse import urlparse, parse_qs

PORT = 8899


def room_of(owner, title):
    """which poker room a window belongs to (the site keeps each room's buttons apart), or None"""
    o, t = owner.lower(), title.lower()
    if any(k in o for k in ("acr", "americas", "winning poker")): return "ACR"
    if "ignition" in o or "ignition" in t or "bovada" in t: return "Ignition"
    return None


# ---------------------------------------------------------------- the Mac: Quartz windows, capture, clicks, keys
class MacBackend:
    def __init__(self):
        import Quartz, AppKit   # pyobjc
        self.Q, self.A = Quartz, AppKit
        self.lock = threading.Lock()

    def windows(self):
        Q = self.Q
        out = []
        for w in Q.CGWindowListCopyWindowInfo(Q.kCGWindowListOptionOnScreenOnly | Q.kCGWindowListExcludeDesktopElements, Q.kCGNullWindowID) or []:
            owner, title = str(w.get("kCGWindowOwnerName", "")), str(w.get("kCGWindowName", "") or "")
            b = w.get("kCGWindowBounds", {})
            if w.get("kCGWindowLayer", 0) != 0 or b.get("Width", 0) < 300 or b.get("Height", 0) < 200:
                continue
            out.append({"id": int(w["kCGWindowNumber"]), "owner": owner, "title": title, "pid": int(w.get("kCGWindowOwnerPID", 0)),
                        "w": int(b["Width"]), "h": int(b["Height"]),
                        "x": int(b["X"]), "y": int(b["Y"]), "room": room_of(owner, title)})
            out[-1]["acr"] = out[-1]["room"] is not None   # (older pages read this)
        out.sort(key=lambda x: (x["room"] is None, x["owner"], x["title"]))
        return out

    def info(self, wid):
        for w in self.Q.CGWindowListCopyWindowInfo(self.Q.kCGWindowListOptionIncludingWindow, wid) or []:
            if int(w["kCGWindowNumber"]) == wid:
                b = w["kCGWindowBounds"]
                return {"x": b["X"], "y": b["Y"], "w": b["Width"], "h": b["Height"], "pid": int(w.get("kCGWindowOwnerPID", 0))}
        return None

    REFUSED = ("macOS refused to capture the window. Allow Screen Recording for your terminal app (System Settings > "
               "Privacy & Security > Screen & System Audio Recording), quit the terminal with Cmd-Q and reopen it, restart "
               "the bridge, and check that ACR's Screen Shield is off.")

    def frame(self, wid, quality):
        Q, A = self.Q, self.A
        try:   # Quartz's window image (works while the window is covered by others, not while minimized)
            img = Q.CGWindowListCreateImage(Q.CGRectNull, Q.kCGWindowListOptionIncludingWindow, wid,
                                            Q.kCGWindowImageBoundsIgnoreFraming | Q.kCGWindowImageNominalResolution)
            if img is not None and Q.CGImageGetWidth(img) > 1:
                rep = A.NSBitmapImageRep.alloc().initWithCGImage_(img)
                data = rep.representationUsingType_properties_(A.NSBitmapImageFileTypeJPEG, {A.NSImageCompressionFactor: quality})
                return bytes(data), "image/jpeg"
        except Exception:
            pass
        # the system's screencapture, if Quartz's capture isn't available on this macOS
        fd, path = tempfile.mkstemp(suffix=".jpg"); os.close(fd)
        try:
            r = subprocess.run(["screencapture", "-x", "-o", "-l", str(wid), "-t", "jpg", path], capture_output=True, timeout=5)
            if r.returncode != 0 or os.path.getsize(path) == 0:
                raise PermissionError(self.REFUSED)
            with open(path, "rb") as f:
                return f.read(), "image/jpeg"
        finally:
            os.unlink(path)

    def _raise(self, pid, i):
        """raise the exact window (an app like Chrome has several, and the site's own window may be one of them): the
        app's Accessibility window at the same place and size, told to come to the top"""
        try:
            import ApplicationServices as AS
        except ImportError:
            return False
        try:
            app = AS.AXUIElementCreateApplication(pid)
            err, wins = AS.AXUIElementCopyAttributeValue(app, AS.kAXWindowsAttribute, None)
            for w in (wins or []) if not err else []:
                e1, pos = AS.AXUIElementCopyAttributeValue(w, AS.kAXPositionAttribute, None)
                e2, size = AS.AXUIElementCopyAttributeValue(w, AS.kAXSizeAttribute, None)
                if e1 or e2: continue
                _, p = AS.AXValueGetValue(pos, AS.kAXValueCGPointType, None)
                _, z = AS.AXValueGetValue(size, AS.kAXValueCGSizeType, None)
                if abs(p.x - i["x"]) < 3 and abs(p.y - i["y"]) < 3 and abs(z.width - i["w"]) < 3 and abs(z.height - i["h"]) < 3:
                    AS.AXUIElementPerformAction(w, AS.kAXRaiseAction)
                    AS.AXUIElementSetAttributeValue(w, AS.kAXMainAttribute, True)
                    return True
        except Exception:
            pass
        return False

    def _front(self, pid, i=None):
        """bring the table's window forward for the click; returns the app that was in front, to give focus back"""
        A = self.A
        ws = A.NSWorkspace.sharedWorkspace()
        was = ws.frontmostApplication()
        app = A.NSRunningApplication.runningApplicationWithProcessIdentifier_(pid)
        raised = self._raise(pid, i) if i else False
        if app is not None and (was is None or was.processIdentifier() != pid):
            app.activateWithOptions_(A.NSApplicationActivateIgnoringOtherApps)
            time.sleep(0.12)
        elif raised:
            time.sleep(0.08)
        if i and not raised: self._raise(pid, i)   # (once more, after the app came forward)
        return was

    def _back(self, was, pid):
        if was is not None and was.processIdentifier() != pid:
            time.sleep(0.05)
            was.activateWithOptions_(self.A.NSApplicationActivateIgnoringOtherApps)

    def click(self, wid, fx, fy):
        Q = self.Q
        with self.lock:
            i = self.info(wid)
            if not i:
                raise LookupError("that window is gone")
            x, y = i["x"] + max(0.0, min(1.0, fx)) * i["w"], i["y"] + max(0.0, min(1.0, fy)) * i["h"]
            was = self._front(i["pid"], i)
            for kind in (Q.kCGEventMouseMoved, Q.kCGEventLeftMouseDown, Q.kCGEventLeftMouseUp):
                e = Q.CGEventCreateMouseEvent(None, kind, (x, y), Q.kCGMouseButtonLeft)
                Q.CGEventPost(Q.kCGHIDEventTap, e)
                time.sleep(0.03)
            self._back(was, i["pid"])

    KEYS = {"Enter": 36, "Return": 36, "Backspace": 51, "Delete": 117, "Tab": 48, "Escape": 53,
            "ArrowLeft": 123, "ArrowRight": 124, "ArrowDown": 125, "ArrowUp": 126}

    def key(self, wid, text=None, key=None):
        Q = self.Q
        with self.lock:
            i = self.info(wid)
            if not i:
                raise LookupError("that window is gone")
            was = self._front(i["pid"], i)
            if key:
                code = self.KEYS.get(key)
                if code is None:
                    raise ValueError("unknown key")
                for down in (True, False):
                    Q.CGEventPost(Q.kCGHIDEventTap, Q.CGEventCreateKeyboardEvent(None, code, down)); time.sleep(0.02)
            for ch in (text or "")[:16]:
                for down in (True, False):
                    e = Q.CGEventCreateKeyboardEvent(None, 0, down)
                    Q.CGEventKeyboardSetUnicodeString(e, 1, ch)
                    Q.CGEventPost(Q.kCGHIDEventTap, e); time.sleep(0.02)
            self._back(was, i["pid"])


# ---------------------------------------------------------------- the test stand-in: a drawn picture, clicks logged
def png(w, h, px):
    raw = b"".join(b"\x00" + b"".join(bytes(px(x, y)) for x in range(w)) for y in range(h))
    chunk = lambda t, d: struct.pack(">I", len(d)) + t + d + struct.pack(">I", zlib.crc32(t + d) & 0xffffffff)
    return b"\x89PNG\r\n\x1a\n" + chunk(b"IHDR", struct.pack(">IIBBBBB", w, h, 8, 2, 0, 0, 0)) + chunk(b"IDAT", zlib.compress(raw, 6)) + chunk(b"IEND", b"")


class FakeBackend:
    def __init__(self):
        self.log, self.n = [], 0

    def windows(self):
        return [{"id": 4242, "owner": "ACR Poker", "title": "Test table - $0.01/$0.02", "pid": 1, "w": 800, "h": 560, "room": "ACR", "acr": True},
                {"id": 5151, "owner": "Google Chrome", "title": "Ignition Poker - Hold'em $0.02/$0.05", "pid": 3, "w": 900, "h": 640, "room": "Ignition", "acr": True},
                {"id": 7, "owner": "Finder", "title": "Downloads", "pid": 2, "w": 700, "h": 400, "room": None, "acr": False}]

    def frame(self, wid, quality):
        if wid not in (4242, 5151):
            raise LookupError("that window is gone")
        self.n += 1
        g = 90 + (self.n * 7) % 60   # the felt shifts a little each frame, so a test can see it's live
        def px(x, y):
            if 40 <= x < 120 and 120 <= y < 150: return (180, 40, 40)    # a "Fold" button
            if (x - 160) ** 2 / 9 + (y - 80) ** 2 < 2500: return (20, g, 50)
            return (30, 30, 34)
        return png(320, 160, px), "image/png"

    def click(self, wid, fx, fy):
        if wid not in (4242, 5151): raise LookupError("that window is gone")
        self.log.append({"click": [round(fx, 3), round(fy, 3)], "wid": wid})

    def key(self, wid, text=None, key=None):
        if wid not in (4242, 5151): raise LookupError("that window is gone")
        self.log.append({"key": key, "text": text, "wid": wid})


# ---------------------------------------------------------------- the local server
def serve(backend, token, port):
    class H(BaseHTTPRequestHandler):
        def log_message(self, *a): pass

        def cors(self):
            self.send_header("Access-Control-Allow-Origin", self.headers.get("Origin") or "*")
            self.send_header("Access-Control-Allow-Headers", "Content-Type, X-Token")
            self.send_header("Access-Control-Allow-Methods", "GET, POST, OPTIONS")
            self.send_header("Access-Control-Allow-Private-Network", "true")   # (a public page asking a local server)
            self.send_header("Cache-Control", "no-store")
            self.send_header("Vary", "Origin")

        def reply(self, code, body, ctype="application/json"):
            if isinstance(body, (dict, list)): body = json.dumps(body).encode()
            self.send_response(code); self.cors()
            self.send_header("Content-Type", ctype); self.send_header("Content-Length", str(len(body)))
            self.end_headers(); self.wfile.write(body)

        def do_OPTIONS(self):
            self.send_response(204); self.cors(); self.end_headers()

        def ok(self, q):
            t = self.headers.get("X-Token") or (q.get("token") or [""])[0]
            if not secrets.compare_digest(t, token):
                self.reply(401, {"error": "wrong or missing token"}); return False
            return True

        def do_GET(self):
            u = urlparse(self.path); q = parse_qs(u.query)
            if u.path == "/ping": return self.reply(200, {"ok": True, "app": "acr-bridge", "fake": isinstance(backend, FakeBackend)})
            if not self.ok(q): return
            try:
                if u.path == "/windows": return self.reply(200, backend.windows())
                if u.path == "/frame":
                    data, ctype = backend.frame(int(q["wid"][0]), max(0.3, min(0.95, float((q.get("q") or ["0.7"])[0]))))
                    return self.reply(200, data, ctype)
                if u.path == "/log" and isinstance(backend, FakeBackend): return self.reply(200, backend.log)
                self.reply(404, {"error": "no such thing"})
            except (LookupError, KeyError, ValueError) as e: self.reply(404, {"error": str(e)})
            except PermissionError as e:
                if not getattr(H, "warned", False): print(e, flush=True); H.warned = True   # (once, not every frame)
                self.reply(403, {"error": str(e)})
            except Exception as e: self.reply(500, {"error": f"{type(e).__name__}: {e}"})

        def do_POST(self):
            u = urlparse(self.path); q = parse_qs(u.query)
            if not self.ok(q): return
            try:
                n = int(self.headers.get("Content-Length") or 0)
                b = json.loads(self.rfile.read(min(n, 4096)) or b"{}")
                if u.path == "/click": backend.click(int(b["wid"]), float(b["fx"]), float(b["fy"])); return self.reply(200, {"ok": True})
                if u.path == "/key": backend.key(int(b["wid"]), b.get("text"), b.get("key")); return self.reply(200, {"ok": True})
                self.reply(404, {"error": "no such thing"})
            except (LookupError, KeyError, ValueError) as e: self.reply(400, {"error": str(e)})
            except Exception as e: self.reply(500, {"error": f"{type(e).__name__}: {e}"})

    srv = ThreadingHTTPServer(("127.0.0.1", port), H)
    return srv


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("--port", type=int, default=PORT)
    ap.add_argument("--fake", action="store_true", help="a test picture instead of ACR (no Mac needed)")
    ap.add_argument("--token", help="use this token instead of a new one (kept in ~/.acr-bridge-token otherwise)")
    a = ap.parse_args()
    if a.token: token = a.token
    else:
        path = os.path.expanduser("~/.acr-bridge-token")
        try: token = open(path).read().strip()
        except OSError: token = ""
        if len(token) < 16:
            token = secrets.token_urlsafe(18)
            with open(os.open(path, os.O_WRONLY | os.O_CREAT | os.O_TRUNC, 0o600), "w") as f: f.write(token)
    if a.fake: backend = FakeBackend()
    else:
        if sys.platform != "darwin": sys.exit("The bridge runs on the Mac where ACR runs (or use --fake to test).")
        try: backend = MacBackend()
        except ImportError: sys.exit("Needs pyobjc. Once: python3 -m venv tools/acr-bridge/.venv && tools/acr-bridge/.venv/bin/pip install pyobjc-framework-Quartz pyobjc-framework-Cocoa pyobjc-framework-ApplicationServices\nThen run: tools/acr-bridge/.venv/bin/python tools/acr-bridge/bridge.py")
    srv = serve(backend, token, a.port)
    print(f"ACR bridge on http://127.0.0.1:{a.port}{'  (fake: a test picture)' if a.fake else ''}")
    print(f"Token (paste it into the site's ACR page once): {token}")
    print("Ctrl-C to stop.", flush=True)
    try: srv.serve_forever()
    except KeyboardInterrupt: pass


if __name__ == "__main__":
    main()
