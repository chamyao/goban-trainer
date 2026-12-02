/* ================= Sit & Go: a 6-max turbo tournament against bots, every hand saved =================
   The user: "lets try to build this then, importantly I would like the site to save my actions and but it through an
   actual solver". Phase 1 (this): the tournament and its hand histories. Phase 2: your decisions run through a solver
   (postflop-solver for heads-up postflop spots from the flop's ranges; an ICM push/fold solve for short stacks).

   The bots (a mixed field, as online): preflop from position charts over the 169 hands ranked by all-in equity
   (sng-core.js), push/fold from 13 big blinds down; postflop by equity against each opponent's range as their
   preflop action implies, with bet sizes and bluffs by temperament (reg, nit, calling station, maniac). Not a
   solver: that's the flop library (docs/poker-bots.md).

   Saved (localStorage gt-sng): the tournament in play, between hands; the last 20 tournaments with every hand: the
   blinds, stacks, your cards (and anyone's shown down), the board, and each action in order. */
const SNG = (() => {
  const C = SNGCore, KEY = "gt-sng";
  const LEVELS = [[10, 20], [15, 30], [25, 50], [50, 100], [75, 150], [100, 200], [150, 300], [200, 400], [300, 600], [400, 800], [600, 1200], [800, 1600], [1000, 2000], [1500, 3000], [2000, 4000], [3000, 6000], [5000, 10000]];   // (the last above all the chips: a tournament always ends)
  const PER_LEVEL = 8, START = 1500, BUYIN = 10, PAY = [0.65, 0.35];
  const STYLES = {
    reg: { tag: "reg", open: 1, call: 1, tb: 1, aggr: 1, bluff: 0.22, margin: 0.02 },
    nit: { tag: "nit", open: 0.6, call: 0.6, tb: 0.55, aggr: 0.75, bluff: 0.05, margin: 0.07 },
    station: { tag: "calling station", open: 1.15, call: 2.4, tb: 0.35, aggr: 0.45, bluff: 0.04, margin: -0.1 },
    maniac: { tag: "maniac", open: 1.9, call: 1.4, tb: 2.6, aggr: 1.8, bluff: 0.5, margin: -0.02 },
  };
  const FIELD = [["Mika", "reg"], ["Dara", "reg"], ["Old Tom", "nit"], ["Sunny", "station"], ["Vex", "maniac"]];
  const OPEN = { UTG: 0.15, HJ: 0.19, CO: 0.26, BTN: 0.42, SB: 0.38 };

  // ---------------------------------------------------------------- storage
  const load = () => { try { return JSON.parse(localStorage.getItem(KEY)) || { cur: null, done: [] }; } catch { return { cur: null, done: [] }; } };
  const save = st => { try { localStorage.setItem(KEY, JSON.stringify(st)); } catch (e) { console.error("[sng] save", e); } };

  // ---------------------------------------------------------------- positions
  // the players still in, in seat order from the small blind; their position names
  function order(T) {
    const n = T.players.length, alive = i => T.players[i].stack > 0;
    const live = []; for (let k = 1; k <= n; k++) { const i = (T.btn + k) % n; if (alive(i)) live.push(i); }
    return live;   // [SB, BB, ..., BTN] (heads-up: [BB, BTN], the button posting the small blind)
  }
  function posNames(m) {
    if (m === 2) return ["BB", "BTN"];
    const back = ["BTN", "CO", "HJ", "UTG"].slice(0, m - 2).reverse();
    return ["SB", "BB", ...back];
  }

  // ---------------------------------------------------------------- the engine
  let T = null, H = null, waiting = null, speed = "normal", listeners = new Set(), running = false;
  // with friends (sng-net.js): MODE "host" runs the tournament here, "guest" only shows a host's; ME, your seat
  let MODE = "solo", ME = 0, remoteWait = null, actingSeat = null, clockTick = null, actUntil = null;
  const remoteOf = s => T && T.players[s] && T.players[s].who === "remote" ? T.players[s].gid : null;
  // a friend's seat stays theirs (p.gid) while they're away and its bot plays it, so they can come back to it
  const remoteAlive = () => !!T && T.players.some((p, i) => i > 0 && p.gid && p.stack > 0);
  const emit = () => { for (const f of listeners) f(); if (MODE === "host") broadcast(); };
  const sleep = ms => new Promise(r => setTimeout(r, ms));
  const think = () => sleep(speed === "fast" ? 60 : 550 + Math.random() * 600);

  function newTournament() {
    const players = [{ name: (typeof Sync !== "undefined" && Sync.username) || "You", style: "you", stack: START }]
      .concat(FIELD.map(([name, style]) => ({ name, style, stack: START })));
    return { id: Date.now(), started: new Date().toISOString(), players, btn: Math.floor(Math.random() * 6), handNo: 0, hands: [], places: {}, over: false };
  }
  const blinds = () => LEVELS[Math.min(LEVELS.length - 1, Math.floor(T.handNo / PER_LEVEL))];

  function startHand() {
    for (const [i, p] of T.players.entries()) if (p.pending) seat(i, p.pending.gid, p.pending.name);
    const live = order(T), [sb, bb] = blinds(), m = live.length;
    const names = posNames(m), pos = {}; live.forEach((s, i) => { pos[s] = names[i]; });
    const mid = T.mid; T.mid = null;   // (a hand under way when the page was left: its deck and decisions, replayed)
    const deck = mid ? mid.deck.slice() : C.shuffle([...Array(52).keys()]);
    H = { no: T.handNo + 1, level: Math.min(LEVELS.length, Math.floor(T.handNo / PER_LEVEL) + 1), sb, bb, btn: T.btn, live, pos, deck,
      stacks0: Object.fromEntries(live.map(s => [s, T.players[s].stack])), hole: {}, board: [], contrib: {}, bet: {}, folded: new Set(), allin: new Set(),
      actions: [], street: "pre", ranges: {}, raises: 0, aggressor: null, shown: {}, result: null,
      deck0: deck.slice(), log: mid ? mid.log.slice() : [], replay: mid ? mid.log.slice() : [] };
    for (const s of live) { H.contrib[s] = 0; H.bet[s] = 0; H.hole[s] = [deck.pop(), deck.pop()]; H.ranges[s] = [0, 1]; }
    const [sbSeat, bbSeat] = m === 2 ? [live[1], live[0]] : [live[0], live[1]];
    put(sbSeat, sb, "sb"); put(bbSeat, bb, "bb");
    H.sbSeat = sbSeat; H.bbSeat = bbSeat;
    persistMid();   // (dealt: a reload now replays these cards, it doesn't deal new ones; Testing)
  }
  // chips from a stack into the pot (all-in when it runs out)
  function put(s, amt, kind) {
    const p = T.players[s], a = Math.min(amt, p.stack);
    p.stack -= a; H.bet[s] += a; H.contrib[s] += a;
    if (p.stack === 0) H.allin.add(s);
    if (kind) H.actions.push({ st: H.street, s, a: kind, amt: a, to: H.bet[s], allin: p.stack === 0 });
    return a;
  }
  const inHand = () => H.live.filter(s => !H.folded.has(s));
  const canAct = () => inHand().filter(s => !H.allin.has(s));
  const pot = () => Object.values(H.contrib).reduce((a, b) => a + b, 0);
  const cur = () => Math.max(...H.live.map(s => H.bet[s]));

  // one betting round; returns when it's settled
  async function round() {
    const live = H.live, m = live.length;
    let first;
    if (H.street === "pre") first = m === 2 ? 1 : 2;   // after the big blind (heads-up: the button, small blind, first)
    else first = 0;                                       // the first seat after the button (heads-up: the big blind)
    let pending = new Set(canAct());
    if (H.street === "pre" && pending.size <= 1 && cur() <= H.bet[[...pending][0]]) pending.clear();
    let lastRaise = H.street === "pre" ? H.bb : 0, i = first;
    if (H.street !== "pre" && canAct().length < 2) return;
    // who has acted since the last full raise: an all-in for less than a full raise doesn't reopen the raising for them,
    // they may only call or fold (TDA; Testing: UTG 60, HJ all-in 70, and UTG could raise to 300)
    let acted = new Set(); const capped = new Set();
    while (pending.size && inHand().length > 1) {
      const s = live[i % m]; i++;
      if (!pending.has(s)) continue;
      const cap = capped.has(s), saved = H.replay && H.replay.length ? H.replay.shift() : null;
      let choice;
      if (saved) { choice = saved.ch; if (saved.range) H.ranges[s] = saved.range; }   // (a hand resumed after a reload: its actions so far, as made)
      else {
        actingSeat = s; emit();
        if (s === 0) choice = await heroAct(s, lastRaise, cap);
        else if (remoteOf(s)) choice = await remoteAct(s, lastRaise, cap);
        else { await think(); choice = botAct(s, lastRaise); }
        actingSeat = null;
      }
      if (cap && choice.a === "r") choice = { a: "c" };
      if (!saved) { H.log.push({ s, ch: choice, range: H.ranges[s] }); persistMid(); }
      pending.delete(s); capped.delete(s);
      const before = cur();
      apply(s, choice, lastRaise);
      if (choice.a !== "f") acted.add(s);
      if (cur() > before) {
        const size = cur() - before;
        if (size >= lastRaise) {   // a full bet or raise: everyone else acts again, free to raise
          lastRaise = size; acted = new Set([s]); capped.clear();
          pending = new Set(canAct().filter(x => x !== s));
        } else for (const x of canAct()) if (x !== s) { pending.add(x); if (acted.has(x)) capped.add(x); }   // (a short all-in)
      }
      emit();
    }
  }
  // a decision into chips: f fold, x check, c call, r bet/raise to (street total), all-in by amount
  function apply(s, ch, lastRaise) {
    const toCall = cur() - H.bet[s], p = T.players[s];
    if (ch.a === "f") { H.folded.add(s); H.actions.push({ st: H.street, s, a: "f" }); return; }
    if (ch.a === "x" || (ch.a === "c" && toCall === 0)) { H.actions.push({ st: H.street, s, a: "x" }); return; }
    if (ch.a === "c") { const paid = put(s, toCall, null); H.actions.push({ st: H.street, s, a: "c", amt: paid, to: H.bet[s], allin: p.stack === 0 }); return; }
    // a bet or raise to ch.to: at least the minimum (or all-in)
    const minTo = cur() === 0 ? H.bb : cur() + Math.max(lastRaise, H.bb);
    let to = Math.max(ch.to, minTo); to = Math.min(to, H.bet[s] + p.stack);
    if (to <= cur()) return apply(s, { a: "c" }, lastRaise);   // (all-in for no more than the bet: a call)
    const first = H.street !== "pre" && !H.actions.some(x => x.st === H.street && (x.a === "b" || x.a === "r"));   // (a bet, else a raise)
    put(s, to - H.bet[s], null);
    H.actions.push({ st: H.street, s, a: first ? "b" : "r", amt: to, to, allin: p.stack === 0 });
    if (H.street === "pre") H.raises++;
    H.aggressor = s;
  }

  // ---------------------------------------------------------------- the bots
  function effStack(s) {
    const mine = T.players[s].stack + H.bet[s];
    const others = inHand().filter(x => x !== s).map(x => T.players[x].stack + H.bet[x]);
    return Math.min(mine, Math.max(0, ...others));
  }
  // push/fold: roughly the Nash shares by effective stack (big blinds) and players left to act
  const pushPct = (bbs, behind) => Math.min(1, (bbs <= 3 ? 0.9 : bbs <= 5 ? 0.6 : bbs <= 8 ? 0.42 : bbs <= 10 ? 0.33 : 0.26) * (behind <= 1 ? 1.35 : behind === 2 ? 1 : 0.75));
  const callPct = bbs => bbs <= 3 ? 0.7 : bbs <= 5 ? 0.45 : bbs <= 8 ? 0.28 : bbs <= 10 ? 0.2 : 0.15;
  function setRange(s, w, lo = 0) { H.ranges[s] = [lo, Math.max(0.02, Math.min(1, w))]; }

  function botAct(s, lastRaise) {
    const st = STYLES[T.players[s].style] || STYLES.reg, p = T.players[s];
    const toCall = cur() - H.bet[s], bb = H.bb, rnd = Math.random();
    const pf = H.street === "pre", eff = effStack(s) / bb;
    // everyone else all-in (no more betting to come): a call when the price is right, by equity against their ranges
    // (Testing: heads-up, a short big blind all-in for 1903 against 1500 put in, folded by the button every time, and
    // the two stacks swapped back and forth for 400 hands)
    if (toCall > 0 && canAct().every(x => x === s)) {
      const eq = C.equity(H.hole[s], H.board, inHand().filter(x => x !== s).map(x => H.ranges[x]), 300);
      return eq >= toCall / (pot() + toCall) - 0.02 ? { a: "c" } : { a: "f" };
    }
    // a price no hand folds to: a tenth of the pot or less (Testing: an all-in for a few chips more, folded)
    if (toCall > 0 && toCall <= 0.1 * (pot() + toCall)) return { a: "c" };
    if (pf) {
      const pc = C.pct(...H.hole[s]), pos = H.pos[s];
      const behind = H.live.length - 1 - H.live.indexOf(s) + (pos === "SB" || pos === "BB" ? 0 : 2);
      if (eff <= 13) {   // push or fold
        if (H.raises === 0) {
          if (toCall === 0) return { a: "x" };
          if (pc <= pushPct(eff, behind) * st.open) { setRange(s, pushPct(eff, behind) * st.open); return { a: "r", to: p.stack + H.bet[s] }; }
          return { a: "f" };
        }
        if (pc <= callPct(eff) * st.call) { setRange(s, callPct(eff) * st.call); return { a: "r", to: p.stack + H.bet[s] }; }
        return { a: "f" };
      }
      if (H.raises === 0) {
        if (toCall === 0) {   // the big blind, limped to
          if (pc <= 0.08 * st.tb) return { a: "r", to: Math.round(3.5 * bb) };
          setRange(s, 1); return { a: "x" };
        }
        const w = (H.live.length === 2 ? 0.8 : OPEN[pos] || 0.2) * st.open;
        if (pc <= w) { setRange(s, w); return { a: "r", to: Math.round((H.live.length === 2 ? 2 : 2.2) * bb) }; }
        if (pos === "SB" && st.tag === "calling station" && pc <= 0.6) { setRange(s, 0.6); return { a: "c" }; }
        return { a: "f" };
      }
      const raiseTo = cur(), price = toCall / (pot() + toCall);
      if (H.raises === 1) {
        const tb = 0.065 * st.tb * (pos === "BB" || pos === "SB" ? 1.2 : 1);
        if (pc <= tb) { setRange(s, tb); return eff <= 30 ? { a: "r", to: p.stack + H.bet[s] } : { a: "r", to: Math.round(raiseTo * (pos === "BTN" || pos === "CO" ? 3 : 3.6)) }; }
        const cw = (pos === "BB" ? 0.42 : 0.16) * st.call * (price < 0.25 ? 1.3 : 1);
        if (pc <= cw) { setRange(s, cw, 0.02); return { a: "c" }; }
        return { a: "f" };
      }
      if (H.raises === 2) {
        if (pc <= 0.025 * st.tb) { setRange(s, 0.025 * st.tb); return { a: "r", to: eff <= 45 ? p.stack + H.bet[s] : Math.round(raiseTo * 2.3) }; }
        if (pc <= 0.06 * st.call) { setRange(s, 0.06 * st.call, 0.01); return { a: "c" }; }
        return { a: "f" };
      }
      if (pc <= 0.012 * st.tb) return { a: "r", to: p.stack + H.bet[s] };
      if (pc <= 0.02 * st.call || (toCall <= 0.15 * p.stack && pc <= 0.05)) return { a: "c" };
      return { a: "f" };
    }
    // postflop: equity against each opponent's range
    const opps = inHand().filter(x => x !== s), potNow = pot();
    const eq = C.equity(H.hole[s], H.board, opps.map(x => H.ranges[x]), 350);
    const n = opps.length, valueThr = n === 1 ? 0.62 : n === 2 ? 0.48 : 0.4;
    const sized = f => ({ a: "r", to: H.bet[s] + Math.max(bb, Math.round(potNow * f)) });
    if (toCall === 0) {
      if (eq >= valueThr && rnd < Math.min(1, 0.7 * st.aggr + 0.15)) return sized(eq > 0.8 ? 0.75 : 0.6);
      if (H.aggressor === s && H.street === "flop" && n === 1 && rnd < 0.55 * st.aggr) return sized(0.33);
      if (eq < 0.35 && rnd < st.bluff * (H.street === "river" ? 0.6 : 1) * (n === 1 ? 1 : 0.4)) return sized(0.66);
      return { a: "x" };
    }
    const odds = toCall / (potNow + toCall), need = odds + st.margin * (n === 1 ? 1 : 1.5);
    if (eq >= 0.78 && rnd < 0.45 * st.aggr) return { a: "r", to: Math.round(cur() * 2.8) };
    if (eq >= need || toCall <= bb * 0.5) return { a: "c" };
    if (H.street !== "river" && n === 1 && rnd < st.bluff * 0.2) return { a: "r", to: Math.round(cur() * 2.6) };
    return { a: "f" };
  }
  // what your action says about your range (the bots read you as a reg would)
  function heroRange(s, ch) {
    if (H.street !== "pre") return;
    const eff = effStack(s) / H.bb, pos = H.pos[s];
    if (ch.a === "f" || ch.a === "x") return;
    if (ch.a === "c") return setRange(s, H.raises ? (pos === "BB" ? 0.42 : 0.18) : 0.6, H.raises ? 0.02 : 0.05);
    if (eff <= 13) return setRange(s, H.raises ? callPct(eff) : pushPct(eff, 2));
    setRange(s, H.raises === 0 ? (OPEN[pos] || 0.4) : H.raises === 1 ? 0.07 : 0.03);
  }

  // ---------------------------------------------------------------- you
  // a friend's decision: asked of their page, 45 s to answer (then a check, or a fold), the bot's if they leave
  function remoteAct(s, lastRaise, cap) {
    return new Promise(res => {
      const done = ch => { if (!remoteWait || remoteWait.s !== s) return; clearTimeout(remoteWait.timer); remoteWait = null; res(ch); };
      remoteWait = { s, lastRaise, cap, no: H.no, done, timer: setTimeout(() => done({ a: cur() - H.bet[s] ? "f" : "x" }), 45000), until: Date.now() + 45000 };
      emit();
    });
  }
  function netAct(gid, ch) {
    if (!remoteWait || remoteOf(remoteWait.s) !== gid || !ch || !["f", "x", "c", "r"].includes(ch.a)) return;
    remoteWait.done(ch.a === "r" ? { a: "r", to: Math.max(0, Math.floor(+ch.to || 0)) } : { a: ch.a });
  }
  // a friend at the door: their old seat back, else a bot's (now, before the start or between hands; else from the next hand)
  function netJoin(gid, name) {
    if (MODE !== "host" || !T) return;
    let s = T.players.findIndex(p => p.gid === gid);
    if (s < 0) s = T.players.findIndex((p, i) => i > 0 && !p.gid && !p.pending && (T.lobby || p.stack > 0));   // (a seat kept for a friend who stepped away isn't free)
    if (s < 0) { SNGNet.host.send(gid, { t: "full" }); return; }
    const p = T.players[s];
    if (p.gid === gid && p.who === "remote") { p.name = name; emit(); return; }
    if (p.gid === gid) { if (T.lobby || !H || H.result || !H.live.includes(s)) seat(s, gid, name); else p.pending = { gid, name }; emit(); kick(); return; }   // (back to their own seat)
    if (T.lobby || !H || H.result || !H.live.includes(s)) seat(s, gid, name); else p.pending = { gid, name };
    emit(); kick();
  }
  function kick() { if (MODE === "host" && !running && T && !T.lobby && !T.over && (!T.places[0] || remoteAlive())) run(); }   // (a busted host's reload: the table waits for a friend, then carries on)
  function seat(s, gid, name) { const p = T.players[s]; p.botName = p.botName || p.name; p.who = "remote"; p.gid = gid; p.name = name; delete p.pending; }
  function netLeave(gid) {
    if (!T) return;
    const s = T.players.findIndex(p => p.gid === gid); if (s < 0) return;
    const p = T.players[s]; delete p.pending; if (p.who !== "remote") return emit();
    p.who = "bot";   // (the seat kept for them: gid stays, the bot plays it meanwhile, under their name)
    if (remoteWait && remoteWait.s === s) remoteWait.done(botAct(s, remoteWait.lastRaise));
    emit();
  }
  // what a friend may see: the table, their own cards (nobody else's until a showdown), and whether it's their turn
  function viewFor(g) {
    const mine = T.players[g].who === "remote";
    const pub = H && { no: H.no, level: H.level, sb: H.sb, bb: H.bb, btn: H.btn, live: H.live, pos: H.pos, board: H.board, bet: H.bet, contrib: H.contrib, stacks0: H.stacks0,
      folded: [...H.folded], allin: [...H.allin], actions: H.actions, street: H.street, raises: H.raises, result: H.result, shown: H.shown, hole: mine && H.hole[g] ? { [g]: H.hole[g] } : {} };
    return { me: g, seated: mine, players: T.players.map((p, i) => ({ name: p.name, stack: p.stack, friend: p.who === "remote", host: i === 0 })), btn: T.btn, handNo: T.handNo, places: T.places, over: T.over,
      lobby: !!T.lobby, H: pub, w: remoteWait && remoteWait.s === g ? { lastRaise: remoteWait.lastRaise, cap: remoteWait.cap, until: remoteWait.until } : null, acting: actingSeat, actUntil: remoteWait ? remoteWait.until : null, id: T.id, started: T.started };
  }
  function broadcast() {
    if (!T || typeof SNGNet === "undefined") return;
    T.players.forEach((p, s) => { const gid = p.gid || (p.pending && p.pending.gid); if (gid) SNGNet.host.send(gid, { t: "view", v: viewFor(s) }); });
  }
  // a friend's page: the host's table, as sent
  const guestHands = { id: null, hands: [], saved: false };
  function netView(v) {
    MODE = "guest"; ME = v.me;
    T = { players: v.players.map(p => ({ name: p.name, stack: p.stack, style: p.host ? "host" : p.friend ? "friend" : "bot" })), btn: v.btn, handNo: v.handNo, places: v.places, over: v.over, lobby: v.lobby, id: v.id, started: v.started, hands: [] };
    H = v.H ? { ...v.H, folded: new Set(v.H.folded), allin: new Set(v.H.allin) } : null;
    actingSeat = v.acting; actUntil = v.actUntil;
    waiting = v.w ? { s: ME, lastRaise: v.w.lastRaise, cap: v.w.cap, until: v.w.until, res: ch => { waiting = null; SNGNet.guest.act(H.no, ch); emit(); } } : null;
    // your hands at this table, kept as your own tournaments are
    if (guestHands.id !== v.id) { guestHands.id = v.id; guestHands.hands = []; guestHands.saved = false; }
    if (v.seated && H && H.result && H.hole[ME] && !guestHands.hands.some(x => x.no === H.no))
      guestHands.hands.push({ no: H.no, level: H.level, sb: H.sb, bb: H.bb, btn: H.btn, pos: H.pos, stacks0: H.stacks0, hero: H.hole[ME], shown: H.shown, board: H.board.slice(), actions: H.actions, won: H.result.won });
    const place = v.places[ME];
    if (place) T.result = { place, prize: place <= PAY.length ? Math.round(BUYIN * 6 * PAY[place - 1]) : 0, guest: true };
    // kept as it goes, after every hand (Testing: saved only once your place was known, so leaving early kept nothing)
    if (guestHands.hands.length && (guestHands.n !== guestHands.hands.length || (place && !guestHands.saved))) {
      guestHands.n = guestHands.hands.length; if (place) guestHands.saved = true;
      const st = load(), entry = { id: v.id, started: v.started, place: place || null, prize: place ? T.result.prize : 0, hands: guestHands.hands, me: ME, friends: true, players: T.players.map(p => ({ name: p.name })) };
      const i = st.done.findIndex(x => x.id === v.id && x.friends && x.me === ME);
      if (i >= 0) st.done[i] = entry; else st.done.unshift(entry);
      st.done = st.done.slice(0, 20); save(st);
    }
    emit();
  }
  function heroAct(s, lastRaise, cap) {
    return new Promise(res => {
      waiting = { s, lastRaise, cap, res: ch => { waiting = null; heroRange(s, ch); res(ch); } };
      emit();
    });
  }

  // ---------------------------------------------------------------- the showdown and pots
  function payout() {
    const contrib = { ...H.contrib }, live = inHand();
    const levels = [...new Set(Object.values(contrib))].filter(x => x > 0).sort((a, b) => a - b);
    let prev = 0; const pots = [];
    for (const lv of levels) {
      const amt = H.live.reduce((a, s) => a + Math.max(0, Math.min(contrib[s], lv) - prev), 0);
      const elig = live.filter(s => contrib[s] >= lv);
      if (amt > 0) { if (elig.length) pots.push({ amt, elig }); else if (pots.length) pots[pots.length - 1].amt += amt; }
      prev = lv;
    }
    const won = {};
    for (const pt of pots) {
      let best = -1, who = [];
      for (const s of pt.elig) { const v = pt.elig.length === 1 ? 0 : C.eval7([...H.hole[s], ...H.board]); if (v > best) { best = v; who = [s]; } else if (v === best) who.push(s); }
      const share = Math.floor(pt.amt / who.length); let odd = pt.amt - share * who.length;
      for (const s of who) { const a = share + (odd-- > 0 ? 1 : 0); T.players[s].stack += a; won[s] = (won[s] || 0) + a; }
    }
    return won;
  }

  async function playHand() {
    startHand(); emit();
    const deal = n => { for (let k = 0; k < n; k++) H.board.push(H.deck.pop()); };
    for (const street of ["pre", "flop", "turn", "river"]) {
      if (street !== "pre") {
        H.street = street; for (const s of H.live) H.bet[s] = 0;
        deal(street === "flop" ? 3 : 1); emit();
        if (canAct().length >= 2) await sleep(speed === "fast" ? 80 : 500);
      }
      if (inHand().length > 1 && canAct().length >= 1) await round();
      if (inHand().length <= 1) break;
    }
    const showdown = inHand().length > 1;
    if (showdown) { while (H.board.length < 5) H.board.push(H.deck.pop()); for (const s of inHand()) H.shown[s] = H.hole[s]; }
    const won = payout();
    H.result = { won, showdown, text: Object.entries(won).map(([s, a]) => `${T.players[s].name} wins ${a}` + (showdown && H.board.length === 5 ? ` with ${C.describe(C.eval7([...H.hole[s], ...H.board]))}` : "")).join(" · ") };
    record();
    emit();
    await sleep(speed === "fast" ? 500 : 2200);
    // the busted: placed by their stacks at the start of the hand (the bigger finishes higher)
    const out = H.live.filter(s => T.players[s].stack === 0).sort((a, b) => H.stacks0[b] - H.stacks0[a]);
    const left = T.players.filter(p => p.stack > 0).length;
    out.forEach((s, i) => { T.places[s] = left + 1 + i; });
    if (left === 1) { const w = T.players.findIndex(p => p.stack > 0); T.places[w] = 1; T.over = true; }
    T.handNo++;
    // the button to the next player still in
    const n = T.players.length; let b = T.btn; do { b = (b + 1) % n; } while (T.players[b].stack === 0 && !T.over);
    T.btn = b;
    if (T.places[0] && !T.over && !remoteAlive()) {   // you're out (no friends still in): the rest is decided quickly
      while (T.players.filter(p => p.stack > 0).length > 1) await simulateRest();
      H = null;   // (the table shows the final places, not the last unseen hand)
    }
    persist();
  }
  // when you're out: the remaining bots play on, unseen and fast
  async function simulateRest() {
    const save = speed; speed = "fast";
    const quiet = listeners; listeners = new Set();
    startHand();
    const deal = k => { for (let i = 0; i < k; i++) H.board.push(H.deck.pop()); };
    for (const street of ["pre", "flop", "turn", "river"]) {
      if (street !== "pre") { H.street = street; for (const s of H.live) H.bet[s] = 0; deal(street === "flop" ? 3 : 1); }
      if (inHand().length > 1 && canAct().length >= 1) await round();
      if (inHand().length <= 1) break;
    }
    if (inHand().length > 1) while (H.board.length < 5) H.board.push(H.deck.pop());
    payout(); H.result = { won: {}, text: "" };
    const out = H.live.filter(s => T.players[s].stack === 0).sort((a, b) => H.stacks0[b] - H.stacks0[a]);
    let left = T.players.filter(p => p.stack > 0).length;
    out.forEach((s, i) => { T.places[s] = left + 1 + i; });
    if (left === 1) { T.places[T.players.findIndex(p => p.stack > 0)] = 1; T.over = true; }
    T.handNo++;
    const n = T.players.length; let b = T.btn; do { b = (b + 1) % n; } while (T.players[b].stack === 0 && !T.over); T.btn = b;
    listeners = quiet; speed = save;
  }

  // the hand, as kept: everything needed to replay it and to put your decisions to a solver
  function record() {
    T.hands.push({ no: H.no, level: H.level, sb: H.sb, bb: H.bb, btn: H.btn, pos: H.pos, stacks0: H.stacks0,
      hero: H.hole[0] || null, shown: H.shown, board: H.board.slice(), actions: H.actions, won: H.result.won });
  }
  // during a hand: the tournament as it was when the hand began, with its deck and the decisions so far
  function persistMid() {
    if (!T || T.places[0]) return;   // (you're out: the rest is played unseen, nothing to resume)
    const st = load();
    st.cur = { ...T, players: T.players.map((p, i) => ({ ...p, stack: H.stacks0[i] ?? p.stack })), mid: { deck: H.deck0, log: H.log } };
    save(st);
  }
  function persist() {
    const st = load();
    if (T.over || T.places[0]) {
      const place = T.places[0] || 1, prize = place <= PAY.length ? Math.round(BUYIN * 6 * PAY[place - 1]) : 0;
      if (!T.doneSaved) {   // (once: with friends still in, the tournament plays on after you're out)
        T.doneSaved = true;
        st.done.unshift({ id: T.id, started: T.started, place, prize, hands: T.hands, friends: MODE === "host", players: T.players.map(p => ({ name: p.name, style: p.style })) });
        st.done = st.done.slice(0, 20);
      }
      st.cur = MODE === "host" && !T.over && remoteAlive() ? T : null;   // (friends still playing: the table carries on, a reload included)
      T.result = { place, prize };
    } else st.cur = T;
    save(st);
  }

  async function run() {
    if (running) return; running = true;
    try { while (T && !T.lobby && !T.over && (!T.places[0] || remoteAlive())) await playHand(); }
    finally { running = false; emit(); }
  }

  // ---------------------------------------------------------------- the page
  const SUIT = { s: "♠", h: "♥", d: "♦", c: "♣" };
  const cardEl = c => { const n = C.name(c); return h("span", { class: `pk-card pk-${n[1]}` }, [h("b", {}, n[0] === "T" ? "10" : n[0]), h("i", {}, SUIT[n[1]])]); };
  const backEl = () => h("span", { class: "pk-card pk-back" });
  const words = a => ({ sb: "posts the small blind", bb: "posts the big blind", f: "folds", x: "checks", c: "calls", b: "bets", r: "raises to" })[a.a] + (a.a === "f" || a.a === "x" ? "" : ` ${a.a === "r" || a.a === "b" ? a.to : a.amt}`) + (a.allin ? " (all-in)" : "");

  function view(sub, code) {
    crumbs.textContent = "";
    crumbs.append(h("a", { href: "#/" }, "Library"), " / ", h("a", { href: "#/poker" }, "Poker"), " / ", "Sit & Go");
    root.textContent = "";
    listeners.clear();
    if (sub === "history") return viewHistory();
    if (sub === "join" && code) { if (MODE !== "guest" || SNGNet.guest.code !== code) { MODE = "guest"; T = null; H = null; waiting = null; SNGNet.guest.join(code); } }
    else if (MODE === "guest") { SNGNet.guest.leave(); MODE = "solo"; ME = 0; T = null; H = null; waiting = null; }
    const wrap = h("div", { class: "sng" }); root.append(wrap);
    let turnSeen = null;
    const draw = () => {
      if (!wrap.isConnected) { listeners.delete(draw); return; }
      wrap.textContent = "";
      wrap.append(MODE === "guest" ? (!T || T.lobby || SNGNet.guest.status ? guestLobby() : table())
        : T && T.lobby ? hostedLobby() : T ? table() : lobby());
      // phones: on your turn, the table brought up under the top of the screen, once a decision (the controls bar at the
      // foot covered its lower half; Testing)
      if (waiting && waiting !== turnSeen && matchMedia("(max-width: 700px)").matches) {
        turnSeen = waiting; const tb = wrap.querySelector(".sng-table");
        if (tb && (t => t > 8 || t < 0)(tb.getBoundingClientRect().top)) tb.scrollIntoView({ block: "start" });
      }
    };
    listeners.add(draw);
    clearInterval(clockTick);
    clockTick = setInterval(() => { if (!wrap.isConnected) return clearInterval(clockTick); for (const el of wrap.querySelectorAll(".sng-clock")) el.textContent = `${Math.max(0, Math.ceil((+el.dataset.until - Date.now()) / 1000))} s`; }, 500);
    if (!T && MODE !== "guest") {
      const st = load();
      if (st.cur) {
        T = st.cur;
        for (const p of T.players) { if (p.who === "remote") p.who = "bot"; delete p.pending; }   // (friends come back to their seats when they reconnect)
        if (T.netCode) { MODE = "host"; const code = T.netCode; SNGNet.host.open(code).then(() => emit(), e => { SNGNet.host.status = e.message || String(e); emit(); }); }
        else T.lobby = false;
      }
    }
    draw();
    if (MODE !== "guest" && T && !T.lobby && !T.over && (!T.places[0] || remoteAlive())) run();
  }
  // a table for friends: a link to share; each friend who opens it takes a bot's seat; you start when ready
  async function hostTable() {
    MODE = "host"; ME = 0; T = newTournament(); T.lobby = true; view();
    try { T.netCode = await SNGNet.host.open(); } catch (e) { SNGNet.host.status = e.message || String(e); }
    emit();
  }
  function hostedLobby() {
    const N = SNGNet.host, link = N.code ? N.link() : "";
    const box = h("input", { class: "sng-link", readonly: "", value: link || "Opening the table…" });
    return h("div", { class: "sng-lobby" }, [
      h("h2", {}, "Sit & Go with friends"),
      h("p", { class: "meta-sub" }, "Send this link. Each friend who opens it takes a bot's seat; empty seats stay bots. Friends can also join after the start, from the next hand, with that seat's chips."),
      h("div", { class: "row" }, [box, link ? h("button", { onclick: () => { box.select(); try { navigator.clipboard.writeText(link); } catch {} } }, "Copy") : ""]),
      N.status ? h("p", { class: "meta-sub" }, N.status) : "",
      h("div", { class: "sng-field" }, T.players.map((p, i) => h("span", { class: "sng-chip" }, [h("b", {}, i === 0 ? `${p.name} (you)` : p.name), i === 0 ? "" : p.who === "remote" ? " · friend" : p.pending ? " · joining" : " · bot"]))),
      h("div", { class: "row" }, [h("button", { class: "primary", onclick: () => { T.lobby = false; persist(); emit(); run(); } }, "Start the tournament"),
        h("button", { onclick: () => { N.close(); MODE = "solo"; T = null; view(); } }, "Cancel")]),
    ]);
  }
  function guestLobby() {
    const N = SNGNet.guest;
    return h("div", { class: "sng-lobby" }, [h("h2", {}, "Sit & Go with friends"),
      h("p", {}, N.status || (T && T.lobby ? "You're seated. Waiting for the host to start…" : "Connecting…")),
      T ? h("div", { class: "sng-field" }, T.players.map((p, i) => h("span", { class: "sng-chip" }, [h("b", {}, i === ME ? `${p.name} (you)` : p.name), p.style === "host" ? " · host" : p.style === "friend" ? " · friend" : " · bot"]))) : "",
      h("div", { class: "row" }, [h("a", { href: "#/sng" }, "Leave")])]);
  }
  function lobby() {
    const st = load();
    return h("div", { class: "sng-lobby" }, [
      h("h2", {}, "6-max Turbo Sit & Go"),
      h("p", { class: "meta-sub" }, `You and five bots, ${START} chips each, blinds up every ${PER_LEVEL} hands; the top two are paid (${Math.round(PAY[0] * 100)}% / ${Math.round(PAY[1] * 100)}%). Every hand is saved, so your decisions can be checked against a solver.`),
      h("div", { class: "sng-field" }, FIELD.map(([n]) => h("span", { class: "sng-chip" }, [h("b", {}, n)]))   /* (their styles aren't labelled: you find out by playing them; the user) */),
      h("div", { class: "row" }, [h("button", { class: "primary", onclick: () => { MODE = "solo"; T = newTournament(); const s2 = load(); s2.cur = T; save(s2); view(); } }, "Start a tournament"),
        h("button", { onclick: () => hostTable() }, "Play with friends"),
        st.done.length ? h("a", { href: "#/sng/history" }, `Your tournaments and hands (${st.done.length}) →`) : ""]),
    ]);
  }
  const SEAT_AT = [[50, 92], [9, 70], [9, 26], [50, 6], [91, 26], [91, 70]];   // around the table, you at the bottom
  function table() {
    const [sb, bb] = H ? [H.sb, H.bb] : blinds(), left = T.players.filter(p => p.stack > 0).length;
    const head = h("div", { class: "sng-head" }, [
      h("b", {}, `Level ${H ? H.level : Math.min(LEVELS.length, Math.floor(T.handNo / PER_LEVEL) + 1)}: ${sb}/${bb}`), ` · hand ${H ? H.no : T.handNo + 1} · ${left} left`,
      MODE === "guest" ? h("span", { class: "sng-fast meta-sub" }, "with friends") : h("label", { class: "sng-fast" }, [h("input", { type: "checkbox", ...(speed === "fast" ? { checked: "" } : {}), onchange: e => { speed = e.target.checked ? "fast" : "normal"; } }), " Fast"]),
      MODE === "host" && SNGNet.host.code ? h("button", { class: "sng-size", onclick: () => { try { navigator.clipboard.writeText(SNGNet.host.link()); } catch {} } }, "Copy invite link") : "",
      h("a", { href: "#/sng/history" }, "Hands"),
    ]);
    const felt = h("div", { class: "sng-table" });
    T.players.forEach((p, s) => {
      const out = p.stack === 0 && !(H && H.live.includes(s) && H.contrib[s] > 0 && !H.result);
      const acting = (waiting && waiting.s === s) || actingSeat === s, folded = H && H.folded.has(s), [x, y] = SEAT_AT[(s - ME + 6) % 6];   // (your seat at the bottom)
      const known = H && H.hole[s] && (s === ME || H.shown[s]);
      const cards = !H || !H.live.includes(s) || folded ? [] : known ? H.hole[s].map(cardEl) : [backEl(), backEl()];
      felt.append(h("div", { class: "sng-seat" + (s === ME ? " me" : "") + (folded ? " folded" : "") + (out ? " out" : "") + (acting ? " acting" : ""), style: `left:${x}%;top:${y}%` }, [
        h("div", { class: "sng-cards" }, cards),
        h("div", { class: "sng-name" }, [p.name, H && H.btn === s ? h("span", { class: "sng-btn" }, "D") : "", H && H.pos[s] ? h("small", {}, ` ${H.pos[s]}`) : ""]),
        h("div", { class: "sng-stack" }, out ? (T.places[s] ? `out · ${ord(T.places[s])}` : "out") : `${p.stack}`),
        (() => { const until = MODE === "host" && remoteWait && remoteWait.s === s ? remoteWait.until : MODE === "guest" && actingSeat === s && actUntil ? actUntil : null;
          return until ? h("div", { class: "sng-clock", "data-until": until }, `${Math.max(0, Math.ceil((until - Date.now()) / 1000))} s`) : ""; })(),
      ]));
      if (H && H.bet[s] && !H.result) felt.append(h("div", { class: "sng-bet", style: `left:${x + (50 - x) * 0.42}%;top:${y + (47 - y) * (y > 80 ? 0.62 : 0.42)}%` }, String(H.bet[s])));   // (yours further in: your cards stand above your seat)   // (between the seat and the pot)
    });
    felt.append(h("div", { class: "sng-mid" }, [
      h("div", { class: "sng-board" }, H ? H.board.map(cardEl) : []),
      h("div", { class: "sng-pot" }, H ? `Pot ${pot()}` : ""),
      H && H.result ? h("div", { class: "sng-result" }, H.result.text) : "",
    ]));
    const you = t => t.replace(/^(posts|folds|checks|calls|bets|raises)/, m => m.slice(0, -1));   // ("You post", not "You posts")
    const last = H ? H.actions.slice(-6).map(a => h("div", {}, `${a.s === ME ? "You" : T.players[a.s].name} ${a.s === ME ? you(words(a)) : words(a)}`)) : [];
    return h("div", {}, [head, felt, controls(), T.result ? finished() : "", h("div", { class: "sng-log meta-sub" }, last)]);
  }
  const ord = n => n + (n === 1 ? "st" : n === 2 ? "nd" : n === 3 ? "rd" : "th");
  function finished() {
    const R = T.result;
    const places = T.players.map((p, s) => [T.places[s], p.name]).filter(x => x[0]).sort((a, b) => a[0] - b[0]);
    const playing = T.players.filter((p, s) => !T.places[s]).map(p => p.name);
    return h("div", { class: "sng-over" }, [h("b", {}, R.place === 1 ? "You won the tournament!" : `You finished ${ord(R.place)}.`), R.prize ? ` Prize ${R.prize} (buy-in ${BUYIN}).` : "",
      h("div", { class: "meta-sub" }, places.map(([pl, n]) => `${ord(pl)} ${n}`).join(" · ") + (playing.length && !T.over ? ` · still playing: ${playing.join(", ")}` : "")),
      h("div", { class: "row" }, [MODE === "guest" ? h("a", { href: "#/sng" }, "Leave the table") : h("button", { class: "primary", onclick: () => {
          const gids = MODE === "host" ? T.players.filter(p => p.who === "remote").map(p => [p.gid, p.name]) : [];
          T = newTournament(); if (MODE === "host") { T.lobby = true; for (const [g, n] of gids) netJoin(g, n); }
          const s2 = load(); s2.cur = T; save(s2); view(); } }, "Play another"),
        h("a", { href: "#/sng/history" }, "Review the hands →")])]);
  }
  function controls() {
    if (!waiting || !H) return h("div", { class: "sng-ctrl" });
    const s = waiting.s, p = T.players[s], toCall = cur() - H.bet[s], potNow = pot();
    const minTo = cur() === 0 ? H.bb : cur() + Math.max(waiting.lastRaise, H.bb), maxTo = p.stack + H.bet[s];
    const lo = Math.min(minTo, maxTo);
    const hint = h("small", { class: "sng-hint" }, `${lo}–${maxTo}`);
    const amount = h("input", { type: "number", class: "sng-amt", min: lo, max: maxTo, step: 1, value: lo, "aria-label": `Raise to, ${lo} to ${maxTo}`,
      oninput: () => { const v = +amount.value; const bad = !(v >= lo && v <= maxTo); amount.classList.toggle("bad", bad); hint.textContent = bad ? (v < lo ? `at least ${lo}` : `at most ${maxTo} (all-in)`) : `${lo}–${maxTo}`; } });
    const go = ch => waiting && waiting.res(ch);
    const pre = H.street === "pre";
    const sizes = pre ? (H.raises ? [["3x", cur() * 3], ["4x", cur() * 4]] : [["2.2bb", Math.round(H.bb * 2.2)], ["3bb", H.bb * 3]])
      : [["⅓ pot", Math.round(H.bet[s] + toCall + (potNow + toCall) / 3)], ["½", Math.round(H.bet[s] + toCall + (potNow + toCall) / 2)], ["¾", Math.round(H.bet[s] + toCall + (potNow + toCall) * 0.75)], ["pot", Math.round(H.bet[s] + toCall + potNow + toCall)]];
    return h("div", { class: "sng-ctrl" }, [
      waiting.until ? h("span", { class: "sng-clock", "data-until": waiting.until }, `${Math.max(0, Math.ceil((waiting.until - Date.now()) / 1000))} s`) : "",
      h("span", { class: "sng-mine" }, [...H.hole[s].map(cardEl), h("small", {}, toCall ? `to call ${Math.min(toCall, p.stack)} · pot ${potNow}` : `pot ${potNow}`)]),
      h("button", { onclick: () => go({ a: "f" }) }, "Fold"),
      h("button", { onclick: () => go({ a: toCall ? "c" : "x" }) }, toCall ? `Call ${Math.min(toCall, p.stack)}` : "Check"),
      waiting.cap ? h("small", { class: "sng-hint" }, "The all-in was less than a full raise: call or fold.") :
      maxTo > cur() ? h("span", { class: "sng-raise" }, [
        ...sizes.filter(([, v]) => v >= minTo && v < maxTo).map(([l, v]) => h("button", { class: "sng-size", onclick: () => { amount.value = v; } }, l)),
        amount, hint,
        h("button", { class: "primary", onclick: () => go({ a: "r", to: Math.max(minTo, Math.min(maxTo, Math.round(+amount.value || minTo))) }) }, cur() ? "Raise to" : "Bet"),
        h("button", { onclick: () => go({ a: "r", to: maxTo }) }, `All-in ${maxTo}`),
      ]) : "",
    ]);
  }

  // ---------------------------------------------------------------- the hands, kept
  function viewHistory() {
    const st = load(), wrap = h("div", { class: "sng-hist" }); root.append(wrap);
    wrap.append(h("h2", {}, "Your Sit & Go hands"), h("p", { class: "meta-sub" }, "Every hand of your last 20 tournaments, with each of your decisions. Solver checks of these decisions come next."),
      h("div", { class: "row" }, [h("a", { href: MODE === "guest" && SNGNet.guest.code ? `#/sng/join/${SNGNet.guest.code}` : "#/sng" }, "← Back to the table"), st.done.length ? h("button", { onclick: () => exportText(st) }, "Download as text") : ""]));
    if (!st.done.length) { wrap.append(h("p", {}, "No finished tournaments yet.")); return; }
    for (const t of st.done) {
      const det = h("details", { class: "sng-t" }, [h("summary", {}, `${new Date(t.started).toLocaleString()} · ${t.place ? ord(t.place) : "left before the end"}${t.friends ? " · with friends" : ""}${t.prize ? ` · +${t.prize}` : ""} · ${t.hands.length} hands`)]);
      det.addEventListener("toggle", () => { if (det.open && det.childElementCount === 1) for (const hd of t.hands) det.append(handEl(t, hd)); }, { once: false });
      wrap.append(det);
    }
  }
  function handText(t, hd) {
    const nm = s => t.players[s].name, out = [`Hand ${hd.no} · level ${hd.level} (${hd.sb}/${hd.bb}) · button ${nm(hd.btn)}`];
    out.push("Stacks: " + Object.entries(hd.stacks0).map(([s, v]) => `${nm(s)} (${hd.pos[s]}) ${v}`).join(", "));
    if (hd.hero) out.push(`You: ${hd.hero.map(C.name).join(" ")}`);
    let st = "";
    for (const a of hd.actions) {
      if (a.st !== st) { st = a.st; if (st !== "pre") out.push(`*** ${st.toUpperCase()} *** ${hd.board.slice(0, st === "flop" ? 3 : st === "turn" ? 4 : 5).map(C.name).join(" ")}`); }
      out.push(`${nm(a.s)}: ${words(a)}`);
    }
    for (const [s, cs] of Object.entries(hd.shown || {})) out.push(`${nm(s)} shows ${cs.map(C.name).join(" ")}`);
    if (hd.board.length) out.push(`Board: ${hd.board.map(C.name).join(" ")}`);
    for (const [s, a] of Object.entries(hd.won || {})) out.push(`${nm(s)} wins ${a}`);
    return out.join("\n");
  }
  function handEl(t, hd) {
    const mine = hd.actions.filter(a => a.s === (t.me || 0) && a.a !== "sb" && a.a !== "bb");
    return h("div", { class: "sng-hand" }, [h("pre", {}, handText(t, hd)), mine.length ? h("div", { class: "meta-sub" }, `Your decisions: ${mine.length} · solver check: coming next`) : ""]);
  }
  function exportText(st) {
    const txt = st.done.map(t => t.hands.map(hd => handText(t, hd)).join("\n\n")).join("\n\n\n");
    const a = h("a", { href: URL.createObjectURL(new Blob([txt], { type: "text/plain" })), download: "sitandgo-hands.txt" }); document.body.append(a); a.click(); a.remove();
  }

  return { view, load, refresh: () => emit(), netJoin, netAct, netLeave, netView, _state: () => ({ T, H, waiting, MODE, ME }), _speed: v => { speed = v; } };
})();
