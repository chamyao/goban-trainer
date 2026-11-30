/* Your poker table: your own view of your ACR or Ignition table, played from the site (the user: "I just want to be able to play on my
   own UI on the site"). ACR support, asked in live chat, said personal clients are allowed (bots are not) and Screen
   Shield may be disabled. So this page is a remote view of one window and nothing else: tools/acr-bridge/bridge.py,
   running on the user's Mac beside ACR, streams the table window here and does the clicks and keys made here. No
   reading of the cards, no hints, no solver, no automatic actions: every action is a click or key the user makes.
   Ignition's support said yes to the same question; on a Mac it plays in the browser, in a window of its own. Each
   room keeps its own button spots (conf.spots[room]).
   (Nothing from the coach, the score network or the poker solver is wired to this page; keep it that way.)
   The big buttons are spots on the table you point out once (Fold, Check/Call, Raise, the bet box); pressing one
   clicks that spot for you, as if you'd clicked it on the picture. */
const ACRTable = (() => {
  const KEY = "gt-acr";
  const conf = () => { try { return JSON.parse(localStorage.getItem(KEY)) || {}; } catch { return {}; } };
  const save = c => { try { localStorage.setItem(KEY, JSON.stringify(c)); } catch {} };
  const SPOTS = [["fold", "Fold", "f"], ["call", "Check / Call", "c"], ["raise", "Bet / Raise", "r"], ["box", "Bet box", "b"]];
  // a room's button spots (the first build kept one set, ACR's, at the top of conf.spots)
  const roomOf = w => (w && w.room) || "other";
  const spotsOf = (c, room) => { const s = c.spots || {}; if (Array.isArray(s.fold) || Array.isArray(s.call) || Array.isArray(s.raise) || Array.isArray(s.box)) return room === "ACR" ? s : {}; return s[room] || {}; };
  const putSpots = (c, room, v) => { let s = c.spots || {}; if (Array.isArray(s.fold) || Array.isArray(s.call) || Array.isArray(s.raise) || Array.isArray(s.box)) s = { ACR: s }; c.spots = { ...s, [room]: v }; if (!Object.keys(v).length) delete c.spots[room]; };
  let live = null;   // the running view: { seq, wid, stop }

  const base = c => `http://127.0.0.1:${c.port || 8899}`;
  async function call(path, opts = {}) {
    const c = conf();
    const r = await fetch(base(c) + path, { ...opts, headers: { "X-Token": c.token || "", ...(opts.body ? { "Content-Type": "application/json" } : {}) } });
    if (!r.ok) { let m = `${r.status}`; try { m = (await r.json()).error || m; } catch {} throw new Error(m); }
    return r;
  }
  const post = (path, body) => call(path, { method: "POST", body: JSON.stringify(body) });

  function stop() { if (live) { live.stop = true; live = null; } }

  async function view() {
    stop();
    crumbs.innerHTML = "";
    crumbs.append(h("a", { href: "#/" }, "Library"), " / ", h("a", { href: "#/poker" }, "Poker"), " / ", h("a", { href: "#/acr" }, "Your table"));
    root.innerHTML = "";
    const wrap = h("div", { class: "acr-wrap" });
    root.append(wrap);
    const c = conf();
    // is the bridge there?
    let up = false;
    try { const r = await fetch(base(c) + "/ping"); up = r.ok; } catch {}
    if (!up || !c.token) return setup(wrap, up);
    let wins;
    try { wins = await (await call("/windows")).json(); }
    catch (e) { return setup(wrap, true, String(e.message || e)); }
    return pick(wrap, wins);
  }

  function setup(wrap, up, err) {
    const c = conf();
    const port = h("input", { class: "rec-field", value: c.port || 8899, size: 6, inputmode: "numeric" });
    const tok = h("input", { class: "rec-field", value: c.token || "", placeholder: "the token the bridge printed", size: 30 });
    wrap.append(h("div", { class: "sgf-loader acr-setup" }, [
      h("div", { class: "cat-title" }, "Your ACR or Ignition table, played from here"),
      h("p", {}, "A view of your own table window, with your clicks sent back to it. It never reads your cards or helps: every action is yours."),
      h("ol", {}, [
        h("li", {}, ["On the Mac where you play, in the goban-trainer folder, once: ", h("code", {}, "python3 -m venv tools/acr-bridge/.venv && tools/acr-bridge/.venv/bin/pip install pyobjc-framework-Quartz pyobjc-framework-Cocoa pyobjc-framework-ApplicationServices"), ". Then each time: ", h("code", {}, "tools/acr-bridge/.venv/bin/python tools/acr-bridge/bridge.py"), "."]),
        h("li", {}, "Allow your terminal app Screen Recording and Accessibility when macOS asks (System Settings → Privacy & Security)."),
        h("li", {}, "In ACR, turn Screen Shield off (ACR support said you may), or the picture comes out black. Ignition plays in the browser: drag its table into a window of its own."),
        h("li", {}, "Paste the token the bridge printed below. If the browser asks to reach devices on your local network, allow it (Chrome or Firefox; Safari may refuse a local connection).")]),
      h("div", { class: "row" }, [h("span", {}, "Port "), port, h("span", {}, " Token "), tok,
        h("button", { class: "primary", onclick: () => { save({ ...conf(), port: +port.value || 8899, token: tok.value.trim() }); view(); } }, "Connect")]),
      h("div", { class: "meta-sub acr-status" }, err ? `The bridge answered: ${err}` : up ? "The bridge is running; paste its token." : "No bridge found on this computer yet.")]));
  }

  function pick(wrap, wins) {
    const c = conf();
    const list = h("div", { class: "acr-wins" }, wins.length ? wins.map(w =>
      h("button", { class: "acr-win" + (w.room || w.acr ? " acr-is" : ""), onclick: () => { save({ ...conf(), wid: w.id, title: w.title }); table(wrap, w); } },
        [w.room ? h("span", { class: "acr-room" }, w.room) : "", h("b", {}, w.title || "(untitled)"), h("small", {}, ` ${w.owner} · ${w.w}×${w.h}`)])) : [h("div", {}, "No windows found. Is your table open?")]);
    const again = wins.find(w => w.id === c.wid);
    if (again) return table(wrap, again);
    wrap.append(h("div", { class: "sgf-loader" }, [h("div", { class: "cat-title" }, "Which table?"), list,
      h("div", { class: "row" }, [h("button", { onclick: () => view() }, "Refresh"),
        h("button", { onclick: () => { save({ ...conf(), token: "" }); view(); } }, "Change token")])]));
  }

  function table(wrap, w) {
    wrap.innerHTML = "";
    const room = roomOf(w), spots = spotsOf(conf(), room);
    const img = h("img", { class: "acr-view", alt: "Your poker table", tabindex: "0", draggable: "false" });
    const status = h("div", { class: "meta-sub acr-status" }, "Connecting…"), act = h("div", { class: "meta-sub acr-act" }, "");
    let aiming = null;   // a button being pointed out on the picture
    const btns = {};
    const hint = h("div", { class: "meta-sub acr-hint" }, "");
    const frac = e => { const r = img.getBoundingClientRect(); return [(e.clientX - r.left) / r.width, (e.clientY - r.top) / r.height]; };
    const send = async (p, what) => {
      try { await p; act.textContent = what; } catch (e) { act.textContent = `Not sent: ${e.message || e}`; }
    };
    const press = id => {
      const s = spotsOf(conf(), room)[id];
      if (!s) return aim(id);
      send(post("/click", { wid: w.id, fx: s[0], fy: s[1] }), `${SPOTS.find(x => x[0] === id)[1]} clicked.`);
    };
    const aim = id => { aiming = id; hint.textContent = `Click where "${SPOTS.find(x => x[0] === id)[1]}" is on your table…`; img.classList.add("aiming"); };
    img.addEventListener("click", e => {
      const [fx, fy] = frac(e);
      if (aiming) {
        const cc = conf(); putSpots(cc, room, { ...spotsOf(cc, room), [aiming]: [fx, fy] }); save(cc);
        btns[aiming].classList.add("set"); hint.textContent = ""; aiming = null; img.classList.remove("aiming"); return;
      }
      send(post("/click", { wid: w.id, fx, fy }), "Clicked.");
      img.focus();
    });
    // keys typed on the picture go to the table (a bet amount, Enter, Backspace); f / c / r / b press the buttons
    img.addEventListener("keydown", e => {
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      if (/^[0-9.]$/.test(e.key)) { e.preventDefault(); return send(post("/key", { wid: w.id, text: e.key }), `Typed ${e.key}.`); }
      if (["Enter", "Backspace", "Delete", "Tab", "Escape", "ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown"].includes(e.key)) { e.preventDefault(); return send(post("/key", { wid: w.id, key: e.key }), `${e.key}.`); }
      const s = SPOTS.find(x => x[2] === e.key.toLowerCase()); if (s) { e.preventDefault(); press(s[0]); }
    });
    const bar = h("div", { class: "rv-actions acr-bar" }, SPOTS.map(([id, label, k]) => (btns[id] = h("button", { class: "acr-btn" + (spots[id] ? " set" : ""), title: `${label} (${k})`, onclick: () => press(id) }, label))));
    const tools = h("div", { class: "row acr-tools" }, [
      h("button", { onclick: () => { hint.textContent = "Press a button below, then click where it is on your table."; const cc = conf(); putSpots(cc, room, {}); save(cc); for (const b of Object.values(btns)) b.classList.remove("set"); } }, "Set the buttons again"),
      h("button", { onclick: () => { const cc = conf(); delete cc.wid; save(cc); view(); } }, "Another table")]);
    wrap.append(h("div", { class: "acr-head" }, [w.room ? h("span", { class: "acr-room" }, w.room) : "", h("b", {}, w.title || "Your table"), h("small", {}, " · your view; every action is yours")]),
      img, bar, hint, act, status, tools,
      h("div", { class: "meta-sub" }, "Click on the table to click there. Type a bet amount on it; Enter confirms. Keys: f fold, c check/call, r bet/raise, b the bet box."));
    if (!Object.keys(spots).length) hint.textContent = "First time: press each button below, then click where it is on your table.";
    // the stream: one frame at a time, the next asked for when the last arrives
    const me = live = { seq: routeSeq, stop: false };
    let n = 0, t0 = performance.now(), fails = 0, url = null;
    (async function loop() {
      while (!me.stop && me.seq === routeSeq && document.body.contains(img)) {
        try {
          const r = await call(`/frame?wid=${w.id}&q=0.7&n=${n}`);
          const b = await r.blob(), u = URL.createObjectURL(b);
          img.src = u; if (url) URL.revokeObjectURL(url); url = u; n++; fails = 0;
          const s = (performance.now() - t0) / 1000;
          if (s > 2 || status.textContent === "Connecting…") { status.textContent = `Live · ${(n / Math.max(s, 0.1)).toFixed(1)} frames/s`; if (s > 2) { n = 0; t0 = performance.now(); } }
        } catch (e) {
          fails++; status.textContent = `The table isn't coming through (${e.message || e}). Is the bridge running, and the table still open?`;
          await new Promise(r => setTimeout(r, Math.min(5000, 500 * fails)));
        }
        await new Promise(r => setTimeout(r, 120));
      }
      if (url) URL.revokeObjectURL(url);
    })();
    img.focus();
  }

  return { view, stop };
})();
