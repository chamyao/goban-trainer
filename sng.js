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
  const emit = () => { for (const f of listeners) f(); };
  const sleep = ms => new Promise(r => setTimeout(r, ms));
  const think = () => sleep(speed === "fast" ? 60 : 550 + Math.random() * 600);

  function newTournament() {
    const players = [{ name: (typeof Sync !== "undefined" && Sync.username) || "You", style: "you", stack: START }]
      .concat(FIELD.map(([name, style]) => ({ name, style, stack: START })));
    return { id: Date.now(), started: new Date().toISOString(), players, btn: Math.floor(Math.random() * 6), handNo: 0, hands: [], places: {}, over: false };
  }
  const blinds = () => LEVELS[Math.min(LEVELS.length - 1, Math.floor(T.handNo / PER_LEVEL))];

  function startHand() {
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
      else choice = s === 0 ? await heroAct(s, lastRaise, cap) : (await think(), botAct(s, lastRaise));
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
    if (T.places[0] && !T.over) {   // you're out: the rest is decided quickly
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
      st.done.unshift({ id: T.id, started: T.started, place, prize, hands: T.hands, players: T.players.map(p => ({ name: p.name, style: p.style })) });
      st.done = st.done.slice(0, 20); st.cur = null;
      T.result = { place, prize };
    } else st.cur = T;
    save(st);
  }

  async function run() {
    if (running) return; running = true;
    try { while (T && !T.over && !T.places[0]) await playHand(); }
    finally { running = false; emit(); }
  }

  // ---------------------------------------------------------------- the page
  const SUIT = { s: "♠", h: "♥", d: "♦", c: "♣" };
  const cardEl = c => { const n = C.name(c); return h("span", { class: `pk-card pk-${n[1]}` }, [h("b", {}, n[0] === "T" ? "10" : n[0]), h("i", {}, SUIT[n[1]])]); };
  const backEl = () => h("span", { class: "pk-card pk-back" });
  const words = a => ({ sb: "posts the small blind", bb: "posts the big blind", f: "folds", x: "checks", c: "calls", b: "bets", r: "raises to" })[a.a] + (a.a === "f" || a.a === "x" ? "" : ` ${a.a === "r" || a.a === "b" ? a.to : a.amt}`) + (a.allin ? " (all-in)" : "");

  function view(sub) {
    crumbs.textContent = "";
    crumbs.append(h("a", { href: "#/" }, "Library"), " / ", h("a", { href: "#/poker" }, "Poker"), " / ", "Sit & Go");
    root.textContent = "";
    listeners.clear();
    if (sub === "history") return viewHistory();
    const wrap = h("div", { class: "sng" }); root.append(wrap);
    let turnSeen = null;
    const draw = () => {
      if (!wrap.isConnected) { listeners.delete(draw); return; }
      wrap.textContent = ""; wrap.append(T ? table() : lobby());
      // phones: on your turn, the table brought up under the top of the screen, once a decision (the controls bar at the
      // foot covered its lower half; Testing)
      if (waiting && waiting !== turnSeen && matchMedia("(max-width: 700px)").matches) {
        turnSeen = waiting; const tb = wrap.querySelector(".sng-table");
        if (tb && (t => t > 8 || t < 0)(tb.getBoundingClientRect().top)) tb.scrollIntoView({ block: "start" });
      }
    };
    listeners.add(draw);
    if (!T) { const st = load(); if (st.cur) T = st.cur; }
    draw();
    if (T && !T.over && !T.places[0]) run();
  }
  function lobby() {
    const st = load();
    return h("div", { class: "sng-lobby" }, [
      h("h2", {}, "6-max Turbo Sit & Go"),
      h("p", { class: "meta-sub" }, `You and five bots, ${START} chips each, blinds up every ${PER_LEVEL} hands; the top two are paid (${Math.round(PAY[0] * 100)}% / ${Math.round(PAY[1] * 100)}%). Every hand is saved, so your decisions can be checked against a solver.`),
      h("div", { class: "sng-field" }, FIELD.map(([n, s]) => h("span", { class: "sng-chip" }, [h("b", {}, n), " · ", STYLES[s].tag]))),
      h("div", { class: "row" }, [h("button", { class: "primary", onclick: () => { T = newTournament(); const s2 = load(); s2.cur = T; save(s2); view(); } }, "Start a tournament"),
        st.done.length ? h("a", { href: "#/sng/history" }, `Your tournaments and hands (${st.done.length}) →`) : ""]),
    ]);
  }
  const SEAT_AT = [[50, 92], [9, 70], [9, 26], [50, 6], [91, 26], [91, 70]];   // around the table, you at the bottom
  function table() {
    const [sb, bb] = H ? [H.sb, H.bb] : blinds(), left = T.players.filter(p => p.stack > 0).length;
    const head = h("div", { class: "sng-head" }, [
      h("b", {}, `Level ${H ? H.level : Math.min(LEVELS.length, Math.floor(T.handNo / PER_LEVEL) + 1)}: ${sb}/${bb}`), ` · hand ${H ? H.no : T.handNo + 1} · ${left} left`,
      h("label", { class: "sng-fast" }, [h("input", { type: "checkbox", ...(speed === "fast" ? { checked: "" } : {}), onchange: e => { speed = e.target.checked ? "fast" : "normal"; } }), " Fast"]),
      h("a", { href: "#/sng/history" }, "Hands"),
    ]);
    const felt = h("div", { class: "sng-table" });
    T.players.forEach((p, s) => {
      const out = p.stack === 0 && !(H && H.live.includes(s) && H.contrib[s] > 0 && !H.result);
      const acting = waiting && waiting.s === s, folded = H && H.folded.has(s), [x, y] = SEAT_AT[s];
      const cards = !H || !H.live.includes(s) || folded ? [] : s === 0 || H.shown[s] ? H.hole[s].map(cardEl) : [backEl(), backEl()];
      felt.append(h("div", { class: "sng-seat" + (s === 0 ? " me" : "") + (folded ? " folded" : "") + (out ? " out" : "") + (acting ? " acting" : ""), style: `left:${x}%;top:${y}%` }, [
        h("div", { class: "sng-cards" }, cards),
        h("div", { class: "sng-name" }, [p.name, H && H.btn === s ? h("span", { class: "sng-btn" }, "D") : "", H && H.pos[s] ? h("small", {}, ` ${H.pos[s]}`) : ""]),
        h("div", { class: "sng-stack" }, out ? (T.places[s] ? `out · ${ord(T.places[s])}` : "out") : `${p.stack}`),
        s ? h("div", { class: "sng-style" }, STYLES[p.style].tag) : "",
      ]));
      if (H && H.bet[s] && !H.result) felt.append(h("div", { class: "sng-bet", style: `left:${x + (50 - x) * 0.42}%;top:${y + (47 - y) * (y > 80 ? 0.62 : 0.42)}%` }, String(H.bet[s])));   // (yours further in: your cards stand above your seat)   // (between the seat and the pot)
    });
    felt.append(h("div", { class: "sng-mid" }, [
      h("div", { class: "sng-board" }, H ? H.board.map(cardEl) : []),
      h("div", { class: "sng-pot" }, H ? `Pot ${pot()}` : ""),
      H && H.result ? h("div", { class: "sng-result" }, H.result.text) : "",
    ]));
    const you = t => t.replace(/^(posts|folds|checks|calls|bets|raises)/, m => m.slice(0, -1));   // ("You post", not "You posts")
    const last = H ? H.actions.slice(-6).map(a => h("div", {}, `${T.players[a.s].name} ${a.s === 0 ? you(words(a)) : words(a)}`)) : [];
    return h("div", {}, [head, felt, controls(), T.result ? finished() : "", h("div", { class: "sng-log meta-sub" }, last)]);
  }
  const ord = n => n + (n === 1 ? "st" : n === 2 ? "nd" : n === 3 ? "rd" : "th");
  function finished() {
    const R = T.result;
    const places = T.players.map((p, s) => [T.places[s] || 1, p.name]).sort((a, b) => a[0] - b[0]);
    return h("div", { class: "sng-over" }, [h("b", {}, R.place === 1 ? "You won the tournament!" : `You finished ${ord(R.place)}.`), R.prize ? ` Prize ${R.prize} (buy-in ${BUYIN}).` : "",
      h("div", { class: "meta-sub" }, places.map(([pl, n]) => `${ord(pl)} ${n}`).join(" · ")),
      h("div", { class: "row" }, [h("button", { class: "primary", onclick: () => { T = newTournament(); const s2 = load(); s2.cur = T; save(s2); view(); } }, "Play another"),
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
      h("div", { class: "row" }, [h("a", { href: "#/sng" }, "← Back to the table"), st.done.length ? h("button", { onclick: () => exportText(st) }, "Download as text") : ""]));
    if (!st.done.length) { wrap.append(h("p", {}, "No finished tournaments yet.")); return; }
    for (const t of st.done) {
      const det = h("details", { class: "sng-t" }, [h("summary", {}, `${new Date(t.started).toLocaleString()} · ${ord(t.place)}${t.prize ? ` · +${t.prize}` : ""} · ${t.hands.length} hands`)]);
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
    const mine = hd.actions.filter(a => a.s === 0 && a.a !== "sb" && a.a !== "bb");
    return h("div", { class: "sng-hand" }, [h("pre", {}, handText(t, hd)), mine.length ? h("div", { class: "meta-sub" }, `Your decisions: ${mine.length} · solver check: coming next`) : ""]);
  }
  function exportText(st) {
    const txt = st.done.map(t => t.hands.map(hd => handText(t, hd)).join("\n\n")).join("\n\n\n");
    const a = h("a", { href: URL.createObjectURL(new Blob([txt], { type: "text/plain" })), download: "sitandgo-hands.txt" }); document.body.append(a); a.click(); a.remove();
  }

  return { view, load, _state: () => ({ T, H, waiting }), _speed: v => { speed = v; } };
})();
