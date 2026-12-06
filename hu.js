/* ================= Heads-up: a long-form match against one opponent, every hand kept =================
   The user: "can you add a heads up poker play to the site? with player history? meant to be a long form match".

   A match is cash-game style, as heads-up challenges are played: blinds 50/100, both players start every hand at the
   match's depth (100 big blinds unless chosen otherwise), and the score is the running net in big blinds (and bb/100).
   It has no end of its own: it's saved after every action, so you leave and come back to it, over as many sittings as
   you like, until you close it.

   The opponents (named, their styles not labelled: you find them out by playing them; the user, of the Sit & Go) play
   preflop from heads-up charts over the 169 hands (sng-core.js), postflop by equity against your range: what your
   preflop action leaves, then thinned on each street you bet by how often your bets so far have turned out to be
   made hands. Over a long match they read you: your opening, defending and 3-betting frequencies set the ranges they
   put you on, and how often you fold to their bets sets how often they bluff.

   Player history: every hand of every match (localStorage gt-hu), each opponent's record against you, and the stats a
   tracker gives (VPIP, PFR, 3-bet, fold to 3-bet, c-bet, fold to c-bet, went to showdown, won at showdown,
   aggression), yours and theirs, with the match's graph (net, and all-in adjusted). */
const HU = (() => {
  const C = SNGCore, KEY = "gt-hu", SB = 50, BB = 100;
  const DEPTHS = [50, 100, 200];
  // the opponents: tag is for the code only, never shown
  const OPPS = [
    { id: "mika", name: "Mika", open: 0.82, def: 0.62, tb: 0.14, fb: 0.5, aggr: 1, bluff: 0.24, margin: 0.02, adapt: 1 },
    { id: "vex", name: "Vex", open: 0.95, def: 0.72, tb: 0.26, fb: 0.35, aggr: 1.7, bluff: 0.45, margin: 0, adapt: 0.5 },
    { id: "tom", name: "Old Tom", open: 0.5, def: 0.42, tb: 0.07, fb: 0.7, aggr: 0.75, bluff: 0.07, margin: 0.06, adapt: 0.3 },
    { id: "sunny", name: "Sunny", open: 0.9, def: 0.85, tb: 0.05, fb: 0.2, aggr: 0.45, bluff: 0.05, margin: -0.08, adapt: 0, limp: true },
    { id: "dara", name: "Dara", open: 0.78, def: 0.6, tb: 0.12, fb: 0.5, aggr: 1.15, bluff: 0.3, margin: 0.01, adapt: 1.4 },
  ];
  const oppOf = id => OPPS.find(o => o.id === id) || OPPS[0];

  // ---------------------------------------------------------------- storage
  // { cur: match id or null, matches: [{ id, opp, depth, started, last, closed, hands: [hand], mid: { deck, log } | null }] }
  // a hand, kept small (a long match runs to thousands): no (number), b (the button's seat), d (the deal: your two
  // cards, theirs, the five board cards, as 0..51), a (actions: [street, seat, act, to]), net (yours, chips), sd
  // (shown down), ev (yours, all-in adjusted, when the money went in before the river)
  const load = () => { try { const v = JSON.parse(localStorage.getItem(KEY)); if (v && Array.isArray(v.matches)) return v; } catch {} return { cur: null, matches: [] }; };
  let saveErr = "";
  const save = st => { try { localStorage.setItem(KEY, JSON.stringify(st)); saveErr = ""; } catch (e) { saveErr = "This browser's storage is full: the newest hands aren't being kept. Download the hands and delete an old match."; console.error("[hu] save", e); } };
  const curMatch = st => st.matches.find(m => m.id === st.cur && !m.closed && !m.friend) || null;
  const oppName = m => m.friend ? (m.friend.name || "Your friend") : oppOf(m.opp).name;
  const oppKey = m => m.friend ? "p:" + (m.friend.name || "Your friend").toLowerCase() : m.opp;

  // ---------------------------------------------------------------- the engine: a hand from its deck and its decisions
  // (pure: the same deck and choices always give the same hand, so a hand broken off by a reload is replayed exactly)
  function deal(deck, btn, depth) {
    const S = { btn, depth, deck, hole: [[deck[0], deck[2]], [deck[1], deck[3]]], boardAll: deck.slice(4, 9), board: [], street: 0,
      stack: [depth * BB, depth * BB], bet: [0, 0], contrib: [0, 0], acted: [false, false], capped: [false, false],
      lastRaise: BB, raises: 0, folded: -1, actions: [], toAct: btn, done: false, aggressor: -1, allinAt: -1 };
    put(S, btn, SB); put(S, 1 - btn, BB);
    S.actions.push([0, btn, "sb", SB], [0, 1 - btn, "bb", BB]);
    return S;
  }
  function put(S, s, amt) { const a = Math.min(amt, S.stack[s]); S.stack[s] -= a; S.bet[s] += a; S.contrib[s] += a; return a; }
  const pot = S => S.contrib[0] + S.contrib[1];
  const toCall = (S, s) => Math.max(0, S.bet[1 - s] - S.bet[s]);
  // what the player to act may do: call amount, raise range (to, street total), or none
  function legal(S) {
    const s = S.toAct, tc = Math.min(toCall(S, s), S.stack[s]), maxTo = S.bet[s] + S.stack[s];
    const minTo = Math.min(maxTo, Math.max(S.bet[1 - s] + S.lastRaise, BB));
    const canRaise = !S.capped[s] && S.stack[1 - s] > 0 && maxTo > S.bet[1 - s];
    return { s, toCall: tc, minTo, maxTo, canRaise, pot: pot(S) };
  }
  const STREETS = ["pre", "flop", "turn", "river"];
  function act(S, ch) {
    const s = S.toAct, o = 1 - s, tc = toCall(S, s), st = S.street;
    if (ch.a === "f" && tc > 0) { S.folded = s; S.actions.push([st, s, "f", 0]); return finish(S); }
    if (ch.a === "f" || ch.a === "x" || (ch.a === "c" && tc === 0)) S.actions.push([st, s, "x", S.bet[s]]);
    else if (ch.a === "c") { put(S, s, tc); S.actions.push([st, s, "c", S.bet[s]]); }
    else {
      const L = legal(S);
      if (!L.canRaise) return act(S, { a: tc ? "c" : "x" });
      const to = Math.max(L.minTo, Math.min(L.maxTo, Math.round(ch.to || 0)));
      const size = to - S.bet[o];
      put(S, s, to - S.bet[s]);
      S.actions.push([st, s, S.bet[o] === 0 && st > 0 ? "b" : "r", S.bet[s]]);
      if (size >= S.lastRaise) { S.lastRaise = size; S.capped[o] = false; } else if (S.acted[o]) S.capped[o] = true;   // (a short all-in doesn't reopen the raising)
      S.acted[o] = false; S.aggressor = s; if (st === 0) S.raises++;
    }
    S.acted[s] = true;
    // the round is over when both have acted and the bets match (or someone can't put in more)
    const even = S.bet[0] === S.bet[1] || S.stack[0] === 0 && S.bet[0] < S.bet[1] || S.stack[1] === 0 && S.bet[1] < S.bet[0];
    if (S.acted[o] && even) return nextStreet(S);
    S.toAct = o;
  }
  // an uncalled part of a bet goes back
  function refund(S) { const hi = S.bet[0] > S.bet[1] ? 0 : 1, over = S.bet[hi] - S.bet[1 - hi]; if (over > 0) { S.bet[hi] -= over; S.contrib[hi] -= over; S.stack[hi] += over; } }
  function nextStreet(S) {
    refund(S);
    if ((S.stack[0] === 0 || S.stack[1] === 0) && S.allinAt < 0) S.allinAt = S.street;
    if (S.street === 3 || S.allinAt >= 0) return finish(S);
    S.street++; S.board = S.boardAll.slice(0, S.street + 2);
    S.bet = [0, 0]; S.acted = [false, false]; S.capped = [false, false]; S.lastRaise = BB;
    S.toAct = 1 - S.btn;   // the big blind acts first after the flop
  }
  function finish(S) {
    S.done = true; S.toAct = -1;
    if (S.folded >= 0) refund(S);
    const P = pot(S);
    if (S.folded >= 0) { S.win = [S.folded === 0 ? 0 : P, S.folded === 1 ? 0 : P]; S.sd = false; }
    else {
      S.board = S.boardAll.slice(); S.sd = true;
      const v0 = C.eval7([...S.hole[0], ...S.board]), v1 = C.eval7([...S.hole[1], ...S.board]);
      S.vals = [v0, v1];
      S.win = v0 > v1 ? [P, 0] : v1 > v0 ? [0, P] : [Math.ceil(P / 2), Math.floor(P / 2)];
    }
    for (const s of [0, 1]) S.stack[s] += S.win[s];
    S.net = S.stack[0] - S.depth * BB;
  }
  // your all-in adjusted result: the pot times your equity at the moment the money went in (exact over the cards to come)
  function allinEv(S) {
    if (!S.sd || S.allinAt < 0 || S.allinAt === 3) return null;
    const known = S.boardAll.slice(0, S.allinAt === 0 ? 0 : S.allinAt + 2), dead = new Set([...S.hole[0], ...S.hole[1], ...known]);
    const rest = [...Array(52).keys()].filter(c => !dead.has(c)), need = 5 - known.length;
    let won = 0, n = 0;
    const score = b => { const a = C.eval7([...S.hole[0], ...b]), c = C.eval7([...S.hole[1], ...b]); won += a > c ? 1 : a === c ? 0.5 : 0; n++; };
    if (need <= 2) { if (need === 1) for (const x of rest) score([...known, x]); else for (let i = 0; i < rest.length; i++) for (let j = i + 1; j < rest.length; j++) score([...known, rest[i], rest[j]]); }
    else for (let it = 0; it < 3000; it++) { const r = C.shuffle(rest.slice()); score([...known, ...r.slice(0, need)]); }
    return Math.round(pot(S) * won / n - S.contrib[0]);
  }
  function replay(deck, btn, depth, log) { const S = deal(deck, btn, depth); for (const ch of log) { if (S.done) break; act(S, ch); } return S; }

  // ---------------------------------------------------------------- what they read of you
  // your tendencies over the match, each with a prior so the first hands don't swing them (counts, as tracker stats)
  function tendencies(m, last = 400) {
    const hs = m.hands.slice(-last), t = { open: [0, 0], def: [0, 0], tb: [0, 0], foldBet: [0, 0], betMade: [0, 0] };
    for (const hd of hs) {
      const A = hd.a, youBtn = hd.b === 0, pre = A.filter(x => x[0] === 0 && x[2] !== "sb" && x[2] !== "bb");
      if (youBtn && pre[0]) { t.open[1]++; if (pre[0][2] === "r") t.open[0]++; }
      if (!youBtn && pre[0] && pre[0][2] === "r" && pre[1]) { t.def[1]++; if (pre[1][2] !== "f") t.def[0]++; t.tb[1]++; if (pre[1][2] === "r") t.tb[0]++; }
      // you facing their bets after the flop
      for (let i = 0; i < A.length; i++) if (A[i][0] > 0 && A[i][1] === 1 && (A[i][2] === "b" || A[i][2] === "r") && A[i + 1] && A[i + 1][1] === 0) { t.foldBet[1]++; if (A[i + 1][2] === "f") t.foldBet[0]++; }
      // your bets after the flop that were shown down: a made hand (a pair or better using a card of yours) or not
      if (hd.sd) for (const x of A) if (x[0] > 0 && x[1] === 0 && (x[2] === "b" || x[2] === "r")) { t.betMade[1]++; if (madeOn([hd.d[0], hd.d[1]], hd.d.slice(4, 4 + x[0] + 2))) t.betMade[0]++; }
    }
    const rate = ([k, n], prior, w = 12) => (k + prior * w) / (n + w);
    return { open: rate(t.open, 0.8), def: rate(t.def, 0.6), tb: rate(t.tb, 0.12), foldBet: rate(t.foldBet, 0.45, 15), bluffy: 1 - rate(t.betMade, 0.6, 10) };
  }
  // a pair or better that uses a hole card, or a flush or open-ended straight draw
  function madeOn(hole, board) {
    if (!board.length) return true;
    const v = C.eval7([...hole, ...board]), cat = Math.floor(v / 16 ** 5), vb = board.length >= 5 ? C.eval7(board) : -1;
    if (cat >= 1 && v !== vb) {
      if (cat >= 2) return true;
      const pr = Math.floor(v / 16 ** 4) % 16; return hole.some(c => (c >> 2) === pr);   // (the pair is one of yours, not the board's)
    }
    if (board.length < 5) {
      const cs = [...hole, ...board];
      for (let su = 0; su < 4; su++) if (cs.filter(c => (c & 3) === su).length >= 4 && hole.some(c => (c & 3) === su)) return true;
      let mask = 0; for (const c of cs) mask |= 1 << (c >> 2);
      for (let lo = 0; lo <= 8; lo++) if (((mask >> lo) & 15) === 15) return true;
    }
    return false;
  }

  // ---------------------------------------------------------------- the opponent
  // your range as they put you on it: a window of the 169 by strength [lo, hi], and on later streets thinned by your bets
  function equityVs(hole, board, range, keep, iters) {
    let won = 0, n = 0;
    for (let it = 0; it < iters * 3 && n < iters; it++) {
      const dead = new Set([...hole, ...board]);
      const opp = C.sampleHand(dead, range[0], range[1]);
      if (keep && Math.random() > keep(opp)) continue;
      dead.add(opp[0]); dead.add(opp[1]);
      const b = board.slice(); while (b.length < 5) { const c = Math.floor(Math.random() * 52); if (!dead.has(c)) { dead.add(c); b.push(c); } }
      const me = C.eval7([...hole, ...b]), them = C.eval7([...opp, ...b]);
      won += me > them ? 1 : me === them ? 0.5 : 0; n++;
    }
    return n ? won / n : 0.5;
  }
  function botAct(M, S, R) {
    const st = oppOf(M.opp), s = 1, L = legal(S), hole = S.hole[s], rnd = Math.random();
    const T = R.tend, eff = Math.min(S.stack[0] + S.bet[0], S.stack[1] + S.bet[1]) / BB;
    const ad = st.adapt;
    const raiseTo = to => ({ a: "r", to: Math.round(to / 10) * 10 || to });
    const jam = { a: "r", to: L.maxTo };
    if (S.street === 0) {
      const pc = C.pct(...hole), btn = S.btn === s;
      if (S.raises === 0) {
        if (btn) {   // first in, on the button
          if (pc <= st.open) { R.range = [0, 1]; return raiseTo(eff <= 25 ? 2 * BB : 2.5 * BB); }
          if (st.limp && pc <= 0.97) return { a: "c" };
          return { a: "f" };
        }
        // the big blind, limped to
        if (pc <= 0.16 * (st.tb / 0.12)) return raiseTo(4 * BB);
        return { a: "x" };
      }
      // facing your raise: what they put you on, from how often you've done it
      const youOpen = btn ? null : Math.min(1, 0.25 + 0.75 * (ad ? T.open : 0.8));
      const youTb = Math.min(0.5, ad ? T.tb : 0.12);
      const price = L.toCall / (L.pot + L.toCall);
      if (S.raises === 1 && !btn) {   // their big blind against your open
        const w = youOpen;
        const tbW = Math.min(0.35, st.tb * (0.6 + 0.4 * w / 0.8));
        if (eff <= 20 && pc <= tbW * 1.3) return jam;
        if (pc <= tbW) return raiseTo(S.bet[0] * (eff > 150 ? 4 : 3.5));
        if (pc <= Math.min(0.95, st.def * (w / 0.8) ** 0.5 * (price < 0.3 ? 1.15 : price > 0.4 ? 0.75 : 1))) return { a: "c" };
        return { a: "f" };
      }
      if (S.raises === 1 && btn) {   // their limp, raised by you
        if (pc <= 0.03) return jam;
        if (pc <= Math.min(0.7, st.def * 0.7)) return { a: "c" };
        return { a: "f" };
      }
      if (S.raises === 2) {   // their open, 3-bet by you
        const w = youTb, fourW = Math.min(0.12, 0.25 * w * (st.tb / 0.12) ** 0.5);
        if (pc <= fourW) return eff <= 60 ? jam : raiseTo(S.bet[0] * 2.3);
        if (pc <= Math.min(0.6, 0.2 + w * 1.5) * (1 - st.fb * 0.4)) return { a: "c" };
        return { a: "f" };
      }
      // a 4-bet or more: shove the top, call by equity with the money mostly in
      const eq = equityVs(hole, [], [0, Math.max(0.03, youTb / 3)], null, 500);
      if (pc <= 0.025 || eq > 0.5) return S.stack[s] > L.toCall ? jam : { a: "c" };
      if (eq >= price) return { a: "c" };
      return { a: "f" };
    }
    // after the flop: equity against your range, thinned on each street you bet by how often your bets are made hands
    const yourBets = S.actions.filter(x => x[0] > 0 && x[1] === 0 && (x[2] === "b" || x[2] === "r")).length;
    const bluffy = Math.max(0.12, Math.min(0.7, ad ? T.bluffy : 0.4));
    const keep = yourBets ? h2 => madeOn(h2, S.board) ? 1 : bluffy ** yourBets : null;
    const eq = equityVs(hole, S.board, R.youRange, keep, 320);
    const potNow = L.pot, spr = S.stack[s] / Math.max(1, potNow);
    const sized = f => { const to = S.bet[s] + Math.max(BB, Math.round(potNow * f / 10) * 10); return to >= L.maxTo * 0.7 ? jam : raiseTo(to); };
    const foldBet = ad ? T.foldBet : 0.45, bluffMul = Math.max(0.4, Math.min(2.2, 1 + (foldBet - 0.45) * 3 * ad));
    if (L.toCall === 0) {
      if (eq >= 0.64 && rnd < Math.min(0.95, 0.65 * st.aggr + 0.2)) return sized(eq > 0.82 ? 0.75 : 0.55);
      if (S.aggressor === s && S.street === 1 && rnd < 0.6 * st.aggr) return sized(0.33);
      if (eq < 0.4 && rnd < st.bluff * bluffMul * (S.street === 3 ? 0.7 : 1)) return sized(spr < 1.5 ? 1 : 0.66);
      return { a: "x" };
    }
    const odds = L.toCall / (potNow + L.toCall), need = odds + st.margin;
    if (L.canRaise && eq >= 0.8 && rnd < 0.5 * st.aggr) return sized(1);
    if (eq >= need) return { a: "c" };
    if (L.canRaise && S.street < 3 && rnd < st.bluff * 0.25 * bluffMul) return sized(1);
    return { a: "f" };
  }
  // your preflop action, as they read it
  function yourRange(R, S, ch, T) {
    if (S.street !== 0 || ch.a === "f") return;
    const btn = S.btn === 0;
    if (S.raises === 0 && btn) R.youRange = ch.a === "r" ? [0, Math.min(1, T.open + 0.05)] : [0.2, 1];
    else if (S.raises === 0) R.youRange = ch.a === "r" ? [0, 0.2] : [0.1, 1];
    else if (S.raises === 1) R.youRange = ch.a === "r" ? [0, Math.min(0.4, T.tb + 0.02)] : [Math.min(0.15, T.tb * 0.6), Math.min(1, T.def + 0.05)];
    else if (S.raises === 2) R.youRange = ch.a === "r" ? [0, 0.05] : [0.03, 0.3];
    else R.youRange = [0, 0.04];
  }

  // ---------------------------------------------------------------- the match
  let M = null, S = null, R = null, waiting = null, gen = 0, speed = "normal", listeners = new Set(), seen = 0;
  // against a person (the user: "heads up vs human"): MODE "host" deals here (the only copy of the deck), "guest" shows
  // the host's table as sent, your own cards only; remote, the host waiting on the guest's decision
  let MODE = "bot", remote = null;
  // one loop at a time: a new one (the page drawn again) retires the last, which stops at its next step
  function stopLoop() { gen++; const w = waiting; waiting = null; if (w) { if (w.res) w.res({ stop: true }); else if (w.next) w.next(); } const r = remote; remote = null; if (r) r.res({ stop: true }); }
  const emit = () => { for (const f of listeners) f(); if (MODE === "host") Net.send(); };
  const sleep = ms => new Promise(r => setTimeout(r, ms));
  function persist(fn) { const st = load(); const i = st.matches.findIndex(x => x.id === M.id); if (fn) fn(); if (i >= 0) st.matches[i] = M; else st.matches.unshift(M); if (!M.friend) st.cur = M.closed ? null : M.id; save(st); }
  function newMatch(opp, depth) {
    M = { id: Date.now(), opp, depth, started: new Date().toISOString(), last: new Date().toISOString(), btn0: Math.random() < 0.5 ? 0 : 1, hands: [], mid: null, closed: false, sittings: 1 };
    S = null; persist(); return M;
  }
  function startHand() {
    const no = M.hands.length, btn = (M.btn0 + no) % 2;
    let deck, log = [];
    if (M.mid && M.mid.no === no) { deck = M.mid.deck; log = M.mid.log.slice(); }
    else { deck = C.shuffle([...Array(52).keys()]); M.mid = { no, deck, log: [] }; persist(); }
    S = replay(deck, btn, M.depth, log); S.no = no + 1;
    R = { tend: tendencies(M), youRange: [0, 1] };
    // (the reads replayed too: your range from the actions so far)
    const S2 = deal(deck, btn, M.depth); for (const ch of log) { if (S2.toAct === 0) yourRange(R, S2, ch, R.tend); act(S2, ch); }
  }
  async function loop() {
    const g = ++gen;
    {
      while (g === gen && M && !M.closed && (!M.friend || M.friend.gid)) {
        if (!S || S.done) startHand();
        emit();
        while (!S.done) {
          let ch;
          if (S.toAct === 0) {
            ch = await new Promise(res => { waiting = { res }; emit(); });
            if (g !== gen || !ch || ch.stop || !M) return;
            waiting = null;
            yourRange(R, S, ch, R.tend);
          } else if (M.friend) {
            ch = await new Promise(res => { remote = { res, no: S.no }; emit(); });
            if (g !== gen || !ch || ch.stop || !M) return;
            remote = null;
          } else {
            await sleep(speed === "fast" ? 80 : 450 + Math.random() * 650);
            if (g !== gen || !M || M.closed) return;
            ch = botAct(M, S, R);
          }
          act(S, ch); M.mid.log.push(ch.a === "r" ? { a: "r", to: ch.to } : { a: ch.a });
          if (!S.done) { M.last = new Date().toISOString(); persist(); }
          emit();
          if (!S.done && S.actions[S.actions.length - 1][0] !== S.street) { await sleep(speed === "fast" ? 60 : 350); if (g !== gen) return; }
        }
        // kept
        const ev = allinEv(S);
        const hd = { no: S.no, b: S.btn, d: [...S.hole[0], ...S.hole[1], ...S.boardAll], a: S.actions, net: S.net, sd: S.sd, bs: S.board.length };
        if (ev != null) hd.ev = ev;
        M.hands.push(hd); M.mid = null; M.last = new Date().toISOString(); persist();
        emit();
        await new Promise(res => { const t = setTimeout(res, M.friend ? 3500 : speed === "fast" ? 700 : 2200); waiting = { next: () => { clearTimeout(t); res(); } }; emit(); });
        if (g !== gen) return;
        waiting = null;
      }
    }
  }


  // ---------------------------------------------------------------- against a person
  // The host's page deals and runs the hand; the friend's page joins by a link (#/hu/join/<code>), or from Open games on
  // the Play tab, linked as friend games are (app.js Wire, PeerJS). After every action the host sends the friend the
  // table from their side (their own cards; the host's only at a showdown) and asks for their decisions. A long match:
  // either can leave and come back by the same link; the hand waits for them. Each side keeps its own history.
  const code6 = () => Array.from(crypto.getRandomValues(new Uint8Array(6)), b => "abcdefghjkmnpqrstuvwxyz23456789"[b % 31]).join("");
  const myName = () => { try { return (typeof friendName === "function" && friendName()) || "Guest"; } catch { return "Guest"; } };
  const myId = () => { try { let v = localStorage.getItem("gt-hu-id"); if (!v) localStorage.setItem("gt-hu-id", v = Math.random().toString(36).slice(2, 10)); return v; } catch { return "anon"; } };
  function hostFriend({ name, listed = true, depth = 100 } = {}) {
    stopLoop();
    M = { id: Date.now(), opp: "friend", friend: { code: code6(), role: "host", me: name || myName(), name: "", gid: null, listed }, depth, started: new Date().toISOString(),
      last: new Date().toISOString(), btn0: Math.random() < 0.5 ? 0 : 1, hands: [], mid: null, closed: false, sittings: 1 };
    S = null; persist();
    location.hash = `#/hu/f/${M.friend.code}`;
  }
  function hostWaiting() {
    const url = Net.url(M.friend.code, "join"), box = h("input", { class: "sng-link", readonly: "", value: url });
    return h("div", { class: "sng-lobby" }, [h("h2", {}, "Heads-up match against a person"),
      h("p", { class: "meta-sub" }, `${M.depth} big blinds deep, blinds ${SB}/${BB}, a long match: you can both leave and come back to it by the same link. ${M.friend.listed ? "It's in Open games on the Play tab, or send" : "Send"} this link, and keep this page open while you play.`),
      h("div", { class: "row" }, [box, h("button", { onclick: () => { box.select(); try { navigator.clipboard.writeText(url); } catch {} } }, "Copy")]),
      h("p", {}, Net.status || "Waiting for someone to join…"),
      h("div", { class: "row" }, [h("button", { onclick: () => { const m = M; persist(() => { m.closed = true; }); Net.close(); stopLoop(); M = null; const s2 = load(); s2.matches = s2.matches.filter(x => x.id !== m.id); save(s2); location.hash = "#/play"; } }, "Cancel")])]);
  }
  // the table from the friend's side: seats swapped, the host's cards hidden until a showdown
  function flip(S0) {
    const f = a => a && [a[1], a[0]];
    return { no: S0.no, btn: 1 - S0.btn, depth: S0.depth, hole: [S0.hole[1], S0.done && S0.sd ? S0.hole[0] : null], board: S0.board, street: S0.street,
      stack: f(S0.stack), bet: f(S0.bet), contrib: f(S0.contrib), acted: f(S0.acted), capped: f(S0.capped), lastRaise: S0.lastRaise, raises: S0.raises,
      folded: S0.folded < 0 ? -1 : 1 - S0.folded, actions: S0.actions.map(x => [x[0], 1 - x[1], x[2], x[3]]), toAct: S0.toAct < 0 ? -1 : 1 - S0.toAct,
      done: S0.done, sd: S0.sd, win: f(S0.win), vals: f(S0.vals), net: S0.done ? -S0.net : 0 };
  }
  function viewForGuest() {
    const last = M.hands[M.hands.length - 1];
    const hand = last && { no: last.no, b: 1 - last.b, d: [last.d[2], last.d[3], ...(last.sd ? [last.d[0], last.d[1]] : [-1, -1]), ...last.d.slice(4).map((c, i) => i < (last.bs != null ? last.bs : 5) ? c : -1)],
      a: last.a.map(x => [x[0], 1 - x[1], x[2], x[3]]), net: -last.net, sd: last.sd, ...(last.ev != null ? { ev: -last.ev } : {}) };
    return { t: "view", id: M.id, code: M.friend.code, depth: M.depth, host: M.friend.me || "Host", S: S ? flip(S) : null, hand, closed: M.closed };
  }
  const Net = {
    PREFIX: "tczw-hu-", role: null, code: null, peer: null, link: null, status: "", seen: 0,
    url(code, kind) { return `${location.origin}${location.pathname}#/hu/${kind}/${code}`; },
    async open(code) {
      if (this.role === "host" && this.code === code && this.peer && !this.peer.destroyed) return;
      this.close(); this.role = "host"; this.code = code; this.status = "Opening the table…";
      try {
        await FriendPlay.lib();
        const peer = this.peer = new window.Peer(this.PREFIX + code, FriendPlay.opts());
        peer.on("open", () => { this.status = ""; this.advertise(); emit(); });
        peer.on("error", e => { if (this.peer !== peer) return; this.status = e.type === "unavailable-id" ? "Reopening the table…" : `Connection trouble (${e.type || e.message}); retrying…`; emit();
          setTimeout(() => { if (this.peer === peer && this.code === code) { try { peer.destroy(); } catch {} this.peer = null; this.code = null; this.open(code); } }, 3000); });
        peer.on("disconnected", () => { if (!peer.destroyed) try { peer.reconnect(); } catch {} });
        Wire.listen(peer, link => {
          link.on("data", d => {
            if (!d || typeof d !== "object" || !M || !M.friend || M.friend.code !== code) return;
            if (d.t === "join") {
              const id = String(d.id || "").slice(0, 20);
              if (M.friend.gid && M.friend.gid !== id) { link.send({ t: "full" }); return; }
              if (this.link && this.link !== link) try { this.link.close(); } catch {}
              this.link = link;
              const fresh = !M.friend.gid;
              M.friend.gid = id; M.friend.name = String(d.name || "Guest").slice(0, 24); persist();
              this.advertise(); emit();
              if (fresh) loop();
            } else if (d.t === "act" && this.link === link && remote && S && S.toAct === 1 && d.no === S.no && d.ch && ["f", "x", "c", "r"].includes(d.ch.a)) {
              const r = remote; remote = null; r.res(d.ch.a === "r" ? { a: "r", to: Math.max(0, Math.floor(+d.ch.to || 0)) } : { a: d.ch.a });
            }
          });
          link.on("close", () => { if (this.link === link) { this.link = null; emit(); } });
        });
      } catch (e) { this.status = e.message || String(e); emit(); }
    },
    advertise() {
      if (typeof FriendLobby === "undefined" || !M || !M.friend) return;
      if (!M.friend.gid && M.friend.listed !== false && !M.closed) FriendLobby.offer({ code: M.friend.code, kind: "hu", size: 0, time: `${M.depth} bb deep`, name: M.friend.me || "", hostColor: 0, at: M.id });
      else FriendLobby.withdraw(M.friend.code);
    },
    send() { if (this.role === "host" && this.link && this.link.open && M && M.friend) try { this.link.send(viewForGuest()); } catch {} },
    end() { if (this.role === "host" && this.link && this.link.open) try { this.link.send({ t: "end" }); } catch {} if (typeof FriendLobby !== "undefined" && this.code) FriendLobby.withdraw(this.code); this.close(); },
    // the friend's side
    async join(code) {
      if (this.role === "guest" && this.code === code && this.peer && !this.peer.destroyed) return;
      this.close(); this.role = "guest"; this.code = code; this.status = "Connecting to the table…"; emit();
      try {
        await FriendPlay.lib();
        const peer = this.peer = new window.Peer(undefined, FriendPlay.opts());
        const dial = () => {
          if (this.peer !== peer || peer.destroyed) return;
          const link = Wire.dial(peer, this.PREFIX + code);
          link.on("open", () => { this.link = link; this.status = ""; link.send({ t: "join", id: myId(), name: myName() }); emit(); });
          link.on("data", d => guestData(code, d));
          link.on("close", () => { if (this.link === link) this.link = null; if (this.peer === peer && this.code === code && !this.over) { this.status = "Lost the host: reconnecting…"; emit(); setTimeout(dial, 4000); } });
        };
        peer.on("open", dial);
        peer.on("error", e => { if (this.peer !== peer) return; if (e.type === "peer-unavailable") { this.status = "The host's page isn't open. Retrying… (the match waits: come back any time)"; emit(); setTimeout(dial, 5000); } });
        peer.on("disconnected", () => { if (!peer.destroyed) try { peer.reconnect(); } catch {} });
      } catch (e) { this.status = e.message || String(e); emit(); }
    },
    act(ch) { if (this.link && this.link.open && S) this.link.send({ t: "act", no: S.no, ch }); },
    leave() { this.close(); },
    close() { if (this.link) try { this.link.close(); } catch {} if (this.peer) try { this.peer.destroy(); } catch {} this.link = this.peer = null; this.code = null; this.role = null; this.over = false; },
  };
  addEventListener("pagehide", () => { if (Net.link && Net.link.open) try { Net.link.close(); } catch {} });
  // the friend's page: its own record of the match (keyed by the code), the table as the host sends it
  function guestData(code, d) {
    if (!d || typeof d !== "object") return;
    if (d.t === "full") { Net.status = "Someone else is already playing this match."; Net.over = true; return emit(); }
    if (d.t === "end") { Net.status = "The host ended the match."; Net.over = true; if (M) persist(() => { M.closed = true; }); S = null; waiting = null; return emit(); }
    if (d.t !== "view" || Net.code !== code) return;
    const st = load();
    let m = st.matches.find(x => x.friend && x.friend.role === "guest" && x.friend.code === code);
    if (!m) { m = { id: d.id, opp: "friend", friend: { code, role: "guest", name: d.host }, depth: d.depth, started: new Date().toISOString(), last: new Date().toISOString(), hands: [], closed: false, sittings: 1 }; st.matches.unshift(m); save(st); }
    M = m; M.friend.name = d.host;
    if (d.hand && !M.hands.some(x => x.no === d.hand.no)) { M.hands.push(d.hand); M.hands.sort((a, b) => a.no - b.no); M.last = new Date().toISOString(); persist(); }
    S = d.S;
    waiting = S && !S.done && S.toAct === 0 ? { res: ch => { waiting = null; Net.act(ch); emit(); } } : null;
    emit();
  }
  function guestView(wrap, code) {
    stopLoop(); if (Net.role === "host") Net.close();
    if (MODE !== "guest" || Net.code !== code) { MODE = "guest"; S = null; waiting = null;
      M = load().matches.find(x => x.friend && x.friend.role === "guest" && x.friend.code === code) || { id: 0, opp: "friend", friend: { code, role: "guest", name: "" }, depth: 100, hands: [], closed: false };
      Net.join(code); }
    let turnSeen = null;
    const draw = () => { if (!wrap.isConnected) { listeners.delete(draw); return; } wrap.textContent = ""; wrap.append(table()); turnSeen = bringUp(wrap, turnSeen); };
    listeners.add(draw); draw();
  }
  // phones: on your turn, bring the table up under the top of the screen so the controls bar doesn't cover it
  // (once a decision; returns the decision now seen)
  function bringUp(wrap, seen) {
    if (!waiting || !waiting.res || waiting === seen || !matchMedia("(max-width: 700px)").matches) return seen;
    const tb = wrap.querySelector(".sng-table");
    if (tb && (t => t > 8 || t < 0)(tb.getBoundingClientRect().top)) tb.scrollIntoView({ block: "start" });
    return waiting;
  }
  // in-play matches against people, for the Play tab
  const friendMatches = () => load().matches.filter(m => m.friend && !m.closed);

  // ---------------------------------------------------------------- stats
  function stats(hands) {
    const z = () => ({ hands: 0, vpip: 0, pfr: 0, tbOpp: 0, tb: 0, f3Opp: 0, f3: 0, cbOpp: 0, cb: 0, fcbOpp: 0, fcb: 0, saw: 0, wtsd: 0, wsd: 0, agg: 0, pas: 0 });
    const P = [z(), z()];
    for (const hd of hands) {
      const A = hd.a, pre = A.filter(x => x[0] === 0 && x[2] !== "sb" && x[2] !== "bb");
      const flopSeen = A.some(x => x[0] > 0) || (hd.sd && A.every(x => x[2] !== "f"));
      const pfr = pre.filter(x => x[2] === "r").map(x => x[1]);
      const lastPfr = pfr.length ? pfr[pfr.length - 1] : -1;
      for (const s of [0, 1]) {
        const p = P[s], mine = pre.filter(x => x[1] === s);
        p.hands++;
        if (mine.some(x => x[2] === "c" || x[2] === "r")) p.vpip++;
        if (mine.some(x => x[2] === "r")) p.pfr++;
        // 3-bet: the big blind facing an open
        if (pre[0] && pre[0][2] === "r" && pre[0][1] !== s && pre[1] && pre[1][1] === s) { p.tbOpp++; if (pre[1][2] === "r") p.tb++; }
        // fold to 3-bet: you opened, were 3-bet
        const i3 = pre.findIndex((x, i) => i === 1 && x[2] === "r" && pre[0][2] === "r" && pre[0][1] === s);
        if (i3 === 1 && pre[2] && pre[2][1] === s) { p.f3Opp++; if (pre[2][2] === "f") p.f3++; }
        const flop = A.filter(x => x[0] === 1);
        // c-bet: the last preflop raiser, first chance to bet the flop
        if (lastPfr === s && flop.length) {
          const first = flop.find(x => x[1] === s);
          const before = flop.slice(0, flop.indexOf(first));
          if (first && !before.some(x => x[2] === "b")) { p.cbOpp++; if (first[2] === "b") p.cb++; }
        }
        // fold to c-bet
        if (lastPfr === 1 - s && flop.length) {
          const bi = flop.findIndex(x => x[2] === "b" && x[1] === 1 - s && !flop.slice(0, flop.indexOf(x)).some(y => y[2] === "b"));
          if (bi >= 0 && flop[bi + 1] && flop[bi + 1][1] === s) { p.fcbOpp++; if (flop[bi + 1][2] === "f") p.fcb++; }
        }
        if (flopSeen && !(pre.some(x => x[2] === "f"))) { p.saw++; if (hd.sd) { p.wtsd++; if ((s === 0 ? hd.net : -hd.net) >= 0) p.wsd++; } }
        for (const x of A) if (x[0] > 0 && x[1] === s) { if (x[2] === "b" || x[2] === "r") p.agg++; else if (x[2] === "c") p.pas++; }
      }
    }
    return P;
  }
  const pctOf = (k, n) => n ? `${Math.round(100 * k / n)}%` : "–";
  const bbs = chips => (chips / BB).toFixed(1).replace(/\.0$/, "");
  const sign = v => (v > 0 ? "+" : v < 0 ? "−" : "") + Math.abs(v).toFixed(1).replace(/\.0$/, "");
  const net = hs => hs.reduce((a, h2) => a + h2.net, 0);
  const evNet = hs => hs.reduce((a, h2) => a + (h2.ev != null ? h2.ev : h2.net), 0);
  const per100 = hs => hs.length ? 100 * net(hs) / BB / hs.length : 0;

  // ---------------------------------------------------------------- the page
  const SUIT = { s: "♠", h: "♥", d: "♦", c: "♣" };
  const cardEl = c => { const n = C.name(c); return h("span", { class: `pk-card pk-${n[1]}` }, [h("b", {}, n[0] === "T" ? "10" : n[0]), h("i", {}, SUIT[n[1]])]); };
  const backEl = () => h("span", { class: "pk-card pk-back" });
  const words = x => ({ sb: "post the small blind", bb: "post the big blind", f: "fold", x: "check", c: "call", b: "bet", r: "raise to" })[x[2]] + (["f", "x"].includes(x[2]) ? "" : ` ${x[3]}`);
  const theirs = w => w.replace(/^(post|fold|check|call|bet|raise)/, v => v + "s").replace(/^raises to/, "raises to");

  function view(sub, arg) {
    crumbs.textContent = "";
    crumbs.append(h("a", { href: "#/" }, "Library"), " / ", h("a", { href: "#/poker" }, "Poker"), " / ", sub ? h("a", { href: "#/hu" }, "Heads-up") : "Heads-up");
    if (sub) crumbs.append(" / ", sub === "m" ? "Match" : "Players");
    root.textContent = "";
    listeners.clear();
    stopLoop();   // (a decision you left is kept: the hand goes on from where it was)
    const wrap = h("div", { class: "sng hu" }); root.append(wrap);
    if (sub === "m") return matchPage(wrap, +arg);
    if (sub === "players") return playersPage(wrap);
    const st = load();
    if (sub === "join" && arg) return guestView(wrap, arg);
    if (MODE === "guest") { Net.leave(); MODE = "bot"; M = null; S = null; }
    const m2 = sub === "f" ? st.matches.find(m => m.friend && m.friend.role === "host" && m.friend.code === arg && !m.closed) || null : curMatch(st);
    if (sub === "f" && !m2) { wrap.append(h("p", {}, "That match is over or isn't on this browser."), h("a", { href: "#/play" }, "← Play")); return; }
    MODE = m2 && m2.friend ? "host" : "bot";
    if (MODE === "host") Net.open(m2.friend.code); else if (Net.code && Net.role === "host") Net.close();
    if (!m2 || !M || m2.id !== M.id) S = null;
    M = m2;
    if (M && S && (S.done || S.no !== M.hands.length + 1)) S = null;
    let turnSeen = null;
    const draw = () => {
      if (!wrap.isConnected) { listeners.delete(draw); return; }
      wrap.textContent = "";
      wrap.append(M ? table() : lobby());
      turnSeen = bringUp(wrap, turnSeen);
    };
    listeners.add(draw); draw();
    if (M) { if (seen !== M.id) { seen = M.id; persist(() => { M.sittings = (M.sittings || 0) + (M.hands.length ? 1 : 0); }); } loop(); }
  }

  function lobby() {
    const st = load(), past = st.matches;
    let pick = OPPS[0].id, depth = 100;
    const rec = id => { const hs = past.filter(m => m.opp === id).flatMap(m => m.hands); return hs.length ? `${hs.length} hands · ${sign(net(hs) / BB)} bb` : "not played yet"; };
    const opps = h("div", { class: "hu-opps" }, OPPS.map(o => {
      const b = h("button", { class: "hu-opp" + (o.id === pick ? " on" : ""), onclick: () => { pick = o.id; for (const x of opps.children) x.classList.toggle("on", x === b); } }, [h("b", {}, o.name), h("small", {}, rec(o.id))]);
      return b;
    }));
    const dsel = h("select", { onchange: e => { depth = +e.target.value; } }, DEPTHS.map(d => h("option", { value: d, ...(d === 100 ? { selected: "" } : {}) }, `${d} big blinds`)));
    return h("div", { class: "sng-lobby" }, [
      h("h2", {}, "Heads-up match"),
      h("p", { class: "meta-sub" }, `One opponent, as long as you like. Blinds ${SB}/${BB}; both players start every hand with the same stack, and the score is your running net in big blinds. The match is saved after every action, so you can leave and come back to it. Over a long match your opponent learns your tendencies, and you can learn theirs.`),
      h("div", { class: "meta-sub" }, "Opponent"), opps,
      h("label", { class: "row" }, ["Stacks ", dsel]),
      h("div", { class: "row" }, [h("button", { class: "primary", onclick: () => { newMatch(pick, depth); view(); } }, "Start the match"),
        h("a", { href: "#/play" }, "Play a person (Play tab) →"),
        past.length ? h("a", { href: "#/hu/players" }, "Player history →") : ""]),
      past.length ? h("h3", {}, "Matches") : "",
      ...past.slice(0, 12).map(matchRow),
      saveErr ? h("p", { class: "hu-warn" }, saveErr) : "",
    ]);
  }
  function matchRow(m) {
    const hs = m.hands;
    const href = m.friend && !m.closed ? (m.friend.role === "host" ? `#/hu/f/${m.friend.code}` : `#/hu/join/${m.friend.code}`) : `#/hu/m/${m.id}`;
    return h("a", { class: "hu-row", href }, [h("b", {}, oppName(m)), m.friend ? " (person)" : "", ` · ${m.depth} bb · ${new Date(m.started).toLocaleDateString()} · ${hs.length} hands · `,
      h("span", { class: net(hs) >= 0 ? "hu-up" : "hu-down" }, `${sign(net(hs) / BB)} bb`), hs.length >= 50 ? ` (${sign(per100(hs))} bb/100)` : "", m.closed ? " · closed" : " · in play"]);
  }

  const SEATS = [[50, 84], [50, 13]];
  function table() {
    const opp = { name: oppName(M) }, hs = M.hands, N = net(hs) / BB;
    if (M.friend && MODE !== "guest" && !M.friend.gid) return hostWaiting();
    if (MODE === "guest" && !S) return h("div", { class: "sng-lobby" }, [h("h2", {}, "Heads-up match"), h("p", {}, Net.status || "Connecting…"), h("a", { href: "#/play" }, "← Play")]);
    const head = h("div", { class: "sng-head" }, [
      h("b", {}, `vs ${opp.name}`), ` · hand ${S ? S.no : hs.length + 1} · `,
      h("span", { class: N >= 0 ? "hu-up" : "hu-down" }, `${sign(N)} bb`), hs.length >= 20 ? ` · ${sign(per100(hs))} bb/100` : "",
      M.friend ? h("span", { class: "sng-fast meta-sub" }, Net.status || (MODE === "host" ? (Net.link && Net.link.open ? "connected" : `${opp.name} is away: the match waits for them`) : "connected")) :
      h("label", { class: "sng-fast" }, [h("input", { type: "checkbox", ...(speed === "fast" ? { checked: "" } : {}), onchange: e => { speed = e.target.checked ? "fast" : "normal"; } }), " Fast"]),
      M.friend && MODE === "host" ? h("button", { class: "sng-size", onclick: () => { try { navigator.clipboard.writeText(Net.url(M.friend.code, "join")); } catch {} } }, "Copy link") : "",
      h("a", { href: `#/hu/m/${M.id}` }, "Stats & hands"),
      h("button", { class: "sng-size", onclick: () => { if (!confirm(`Close this match against ${opp.name} after ${hs.length} hands? It stays in your history; a closed match can't be played on.`)) return; const m = M; persist(() => { m.closed = true; m.mid = null; }); if (m.friend) Net.end(); stopLoop(); M = null; S = null; location.hash = `#/hu/m/${m.id}`; } }, "End match"),
    ]);
    const felt = h("div", { class: "sng-table hu-table" });
    if (S) for (const s of [0, 1]) {
      const [x, y] = SEATS[s], known = s === 0 || (S.done && S.sd);
      const cards = S.folded === s ? [] : known ? S.hole[s].map(cardEl) : [backEl(), backEl()];
      felt.append(h("div", { class: "sng-seat" + (s === 0 ? " me" : "") + (S.folded === s ? " folded" : "") + (S.toAct === s ? " acting" : ""), style: `left:${x}%;top:${y}%` }, [
        h("div", { class: "sng-cards" }, cards),
        h("div", { class: "sng-name" }, [s === 0 ? "You" : opp.name, S.btn === s ? h("span", { class: "sng-btn" }, "D") : "", h("small", {}, S.btn === s ? " BTN/SB" : " BB")]),
        h("div", { class: "sng-stack" }, String(S.stack[s])),
      ]));
      if (S.bet[s] && !S.done) felt.append(h("div", { class: "sng-bet", style: `left:50%;top:${s === 0 ? 64 : 33}%` }, String(S.bet[s])));
    }
    const res = S && S.done ? (() => {
      const w = S.win[0] > S.win[1] ? 0 : S.win[1] > S.win[0] ? 1 : -1;
      const how = S.sd ? ` with ${C.describe(S.vals[w < 0 ? 0 : w])}` : "";
      return w < 0 ? `Split pot${how}` : `${w === 0 ? "You win" : `${opp.name} wins`} ${S.win[w]}${how} · ${sign(S.net / BB)} bb`;
    })() : "";
    felt.append(h("div", { class: "sng-mid" }, [
      h("div", { class: "sng-board" }, S ? S.board.map(cardEl) : []),
      h("div", { class: "sng-pot" }, S ? `Pot ${pot(S)}` : ""),
      res ? h("div", { class: "sng-result" }, res) : "",
    ]));
    const turnNote = M.friend && S && !S.done && S.toAct === 1 ? h("div", { class: "meta-sub" }, `${opp.name} to act…`) : "";
    const log = S ? S.actions.filter(x => x[2] !== "sb" && x[2] !== "bb").slice(-6).map(x => h("div", {}, x[1] === 0 ? `You ${words(x)}` : `${opp.name} ${theirs(words(x))}`)) : [];
    return h("div", {}, [head, felt, controls(), turnNote, h("div", { class: "sng-log meta-sub" }, log), saveErr ? h("p", { class: "hu-warn" }, saveErr) : ""]);
  }
  function controls() {
    if (waiting && waiting.next) return h("div", { class: "sng-ctrl" }, [h("button", { class: "primary", onclick: () => waiting && waiting.next && waiting.next() }, "Next hand"), h("small", { class: "sng-hint" }, "Space")]);
    if (MODE === "guest" && S && S.done) return h("div", { class: "sng-ctrl" }, [h("small", { class: "sng-hint" }, "Next hand in a moment…")]);
    if (!waiting || !waiting.res || !S || S.toAct !== 0) return h("div", { class: "sng-ctrl" });
    const L = legal(S), go = ch => { const w = waiting; if (w && w.res) w.res(ch); };
    const hint = h("small", { class: "sng-hint" }, `${L.minTo}–${L.maxTo}`);
    const amount = h("input", { type: "number", class: "sng-amt", min: L.minTo, max: L.maxTo, step: 10, value: L.minTo, "aria-label": `Raise to, ${L.minTo} to ${L.maxTo}`,
      oninput: () => { const v = +amount.value, bad = !(v >= L.minTo && v <= L.maxTo); amount.classList.toggle("bad", bad); hint.textContent = bad ? (v < L.minTo ? `at least ${L.minTo}` : `at most ${L.maxTo} (all-in)`) : `${L.minTo}–${L.maxTo}`; } });
    const cur = S.bet[1], tc = L.toCall, P = L.pot;
    const sizes = S.street === 0 ? (S.raises === 0 ? [["2bb", 2 * BB], ["2.5bb", 2.5 * BB], ["3bb", 3 * BB]] : [["3x", cur * 3], ["4x", cur * 4]])
      : [["⅓", 1 / 3], ["½", 0.5], ["¾", 0.75], ["pot", 1]].map(([l, f]) => [l, Math.round((S.bet[0] + tc + (P + tc) * f) / 10) * 10]);
    const raise = () => go({ a: "r", to: Math.max(L.minTo, Math.min(L.maxTo, Math.round(+amount.value || L.minTo))) });
    const box = h("div", { class: "sng-ctrl" }, [
      h("span", { class: "sng-mine" }, [...S.hole[0].map(cardEl), h("small", {}, tc ? `to call ${tc} · pot ${P}` : `pot ${P}`)]),
      tc ? h("button", { onclick: () => go({ a: "f" }) }, ["Fold ", h("kbd", {}, "F")]) : "",
      h("button", { onclick: () => go({ a: tc ? "c" : "x" }) }, [tc ? `Call ${tc}` : "Check", " ", h("kbd", {}, "C")]),
      L.canRaise ? h("span", { class: "sng-raise" }, [
        ...sizes.filter(([, v]) => v >= L.minTo && v < L.maxTo).map(([l, v]) => h("button", { class: "sng-size", onclick: () => { amount.value = v; amount.dispatchEvent(new Event("input")); } }, l)),
        amount, hint,
        h("button", { class: "primary", onclick: raise }, [cur ? "Raise to" : "Bet", " ", h("kbd", {}, "R")]),
        h("button", { onclick: () => go({ a: "r", to: L.maxTo }) }, `All-in ${L.maxTo}`),
      ]) : "",
    ]);
    box._raise = raise; box._amount = amount;
    return box;
  }
  // keys, for a long session: F fold, C check or call, R bet or raise the amount in the box, Space the next hand
  document.addEventListener("keydown", e => {
    if (!/^#\/hu(\/f\/|\/join\/|$)/.test(location.hash) || !M || e.metaKey || e.ctrlKey || e.altKey) return;
    if (e.target && /TEXTAREA|SELECT/.test(e.target.tagName)) return;
    const inBox = e.target && e.target.tagName === "INPUT" && e.target.type === "number";
    if (waiting && waiting.next && (e.key === " " || e.key === "Enter")) { e.preventDefault(); waiting.next(); return; }
    if (!waiting || !waiting.res || !S || S.toAct !== 0) return;
    const L = legal(S), ctrl = document.querySelector(".hu .sng-ctrl");
    if (inBox) { if (e.key === "Enter" && ctrl && ctrl._raise) { e.preventDefault(); ctrl._raise(); } return; }
    const k = e.key.toLowerCase();
    if (k === "f" && L.toCall) waiting.res({ a: "f" });
    else if (k === "c" || k === "x") waiting.res({ a: L.toCall ? "c" : "x" });
    else if (k === "r" || k === "b") { if (L.canRaise && ctrl && ctrl._raise) ctrl._raise(); }
  });

  // ---------------------------------------------------------------- a match: graph, stats, hands
  function graph(hs) {
    const W = 640, Hh = 180, pad = 6;
    if (hs.length < 2) return h("p", { class: "meta-sub" }, "The graph starts after a few hands.");
    let a = 0, b = 0; const pts = [[0, 0, 0]];
    for (const [i, hd] of hs.entries()) { a += hd.net / BB; b += (hd.ev != null ? hd.ev : hd.net) / BB; pts.push([i + 1, a, b]); }
    const lo = Math.min(0, ...pts.map(p => Math.min(p[1], p[2]))), hi = Math.max(0, ...pts.map(p => Math.max(p[1], p[2])));
    const X = i => pad + (W - 2 * pad) * i / hs.length, Y = v => pad + (Hh - 2 * pad) * (hi - v) / ((hi - lo) || 1);
    const line = k => pts.map((p, i) => `${i ? "L" : "M"}${X(p[0]).toFixed(1)},${Y(p[k]).toFixed(1)}`).join("");
    const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
    svg.setAttribute("viewBox", `0 0 ${W} ${Hh}`); svg.setAttribute("class", "hu-graph"); svg.setAttribute("role", "img");
    svg.setAttribute("aria-label", `Net over ${hs.length} hands: ${sign(a)} bb; all-in adjusted ${sign(b)} bb`);
    svg.innerHTML = `<line x1="0" x2="${W}" y1="${Y(0)}" y2="${Y(0)}" class="hu-zero"/><path d="${line(2)}" class="hu-ev"/><path d="${line(1)}" class="hu-net"/>`;
    return h("div", {}, [svg, h("div", { class: "hu-legend meta-sub" }, [h("span", { class: "hu-k-net" }, `Net ${sign(a)} bb`), h("span", { class: "hu-k-ev" }, `All-in adjusted ${sign(b)} bb`)])]);
  }
  function statsTable(hs, them) {
    const [y, t] = stats(hs);
    const rows = [["Hands", p => String(p.hands)], ["VPIP", p => pctOf(p.vpip, p.hands)], ["PFR", p => pctOf(p.pfr, p.hands)], ["3-bet", p => pctOf(p.tb, p.tbOpp)],
      ["Fold to 3-bet", p => pctOf(p.f3, p.f3Opp)], ["C-bet (flop)", p => pctOf(p.cb, p.cbOpp)], ["Fold to c-bet", p => pctOf(p.fcb, p.fcbOpp)],
      ["Went to showdown", p => pctOf(p.wtsd, p.saw)], ["Won at showdown", p => pctOf(p.wsd, p.wtsd)], ["Aggression (bets+raises : calls)", p => p.pas ? (p.agg / p.pas).toFixed(1) : p.agg ? "∞" : "–"]];
    return h("table", { class: "hu-stats" }, [h("tr", {}, [h("th", {}, ""), h("th", {}, "You"), h("th", {}, them)]),
      ...rows.map(([l, f]) => h("tr", {}, [h("td", {}, l), h("td", {}, f(y)), h("td", {}, f(t))]))]);
  }
  function handText(m, hd) {
    const opp = oppName(m), who = s => s === 0 ? "You" : opp, out = [];
    out.push(`Hand ${hd.no} · blinds ${SB}/${BB} · ${m.depth * BB} each · button: ${who(hd.b)}`);
    out.push(`You: ${C.name(hd.d[0])} ${C.name(hd.d[1])}`);
    let st = 0;
    for (const x of hd.a) {
      if (x[0] !== st) { st = x[0]; out.push(`*** ${STREETS[st].toUpperCase()} *** ${hd.d.slice(4, 4 + st + 2).map(C.name).join(" ")}`); }
      out.push(`${who(x[1])}: ${x[1] === 0 ? words(x) : theirs(words(x))}`);
    }
    if (hd.sd && hd.d[2] >= 0) { out.push(`${opp} shows ${C.name(hd.d[2])} ${C.name(hd.d[3])}`); out.push(`Board: ${hd.d.slice(4, 9).map(C.name).join(" ")}`); }
    out.push(`Result: ${sign(hd.net / BB)} bb` + (hd.ev != null ? ` (all-in adjusted ${sign(hd.ev / BB)} bb)` : ""));
    return out.join("\n");
  }
  function matchPage(wrap, id) {
    const st = load(), m = st.matches.find(x => x.id === id);
    if (!m) { wrap.append(h("p", {}, "No such match."), h("a", { href: "#/hu" }, "← Heads-up")); return; }
    const opp = oppName(m), hs = m.hands;
    let filter = "all", shown = 50;
    const list = h("div", { class: "hu-hands" });
    const pick = () => hs.filter(hd => filter === "all" || (filter === "sd" ? hd.sd : filter === "big" ? Math.abs(hd.net) >= 20 * BB : filter === "allin" ? hd.ev != null : filter === "lost" ? hd.net < 0 : true)).slice().reverse();
    const fill = () => {
      list.textContent = ""; const sel = pick();
      for (const hd of sel.slice(0, shown)) {
        const d = h("details", { class: "sng-t" }, [h("summary", {}, [`#${hd.no} · `, ...hd.d.slice(0, 2).map(cardEl), hd.sd && hd.d[2] >= 0 ? h("span", { class: "hu-vs" }, [" vs ", ...hd.d.slice(2, 4).map(cardEl)]) : "", " ", h("span", { class: hd.net >= 0 ? "hu-up" : "hu-down" }, `${sign(hd.net / BB)} bb`)])]);
        d.addEventListener("toggle", () => { if (d.open && d.childElementCount === 1) d.append(h("pre", {}, handText(m, hd))); });
        list.append(d);
      }
      if (sel.length > shown) list.append(h("button", { onclick: () => { shown += 100; fill(); } }, `Show more (${sel.length - shown} left)`));
      if (!sel.length) list.append(h("p", { class: "meta-sub" }, "No hands here yet."));
    };
    const fsel = h("select", { onchange: e => { filter = e.target.value; shown = 50; fill(); } }, [["all", "All hands"], ["sd", "Showdowns"], ["big", "Big pots (20 bb+)"], ["allin", "All-ins"], ["lost", "Hands you lost"]].map(([v, l]) => h("option", { value: v }, l)));
    const N = net(hs) / BB;
    wrap.append(h("div", { class: "sng-hist hu-match" }, [
      h("h2", {}, `You vs ${opp}`),
      h("p", { class: "meta-sub" }, `${m.depth} big blinds deep · started ${new Date(m.started).toLocaleString()} · ${hs.length} hands${m.sittings > 1 ? ` over ${m.sittings} sittings` : ""} · ${m.closed ? "closed" : "in play"}`),
      h("p", { class: "hu-score" }, [h("span", { class: N >= 0 ? "hu-up" : "hu-down" }, `${sign(N)} bb`), hs.length ? ` · ${sign(per100(hs))} bb/100` : "", hs.some(x => x.ev != null) ? ` · all-in adjusted ${sign(evNet(hs) / BB)} bb` : ""]),
      h("div", { class: "row" }, [m.closed ? h("a", { href: "#/hu" }, "← Heads-up") : h("a", { class: "primary", href: "#/hu" }, "← Back to the table"),
        hs.length ? h("button", { onclick: () => download(m) }, "Download the hands") : "",
        m.closed ? h("button", { onclick: () => { if (!confirm(`Delete this match (${hs.length} hands)? This can't be undone.`)) return; const s2 = load(); s2.matches = s2.matches.filter(x => x.id !== m.id); save(s2); location.hash = "#/hu"; } }, "Delete") : ""]),
      graph(hs),
      h("h3", {}, "Stats"), statsTable(hs, opp),
      hs.length >= 200 ? h("p", { class: "meta-sub" }, `Last 200 hands: ${sign(per100(hs.slice(-200)))} bb/100.`) : "",
      h("h3", {}, "Hands"), h("div", { class: "row" }, [fsel]), list,
    ]));
    fill();
  }
  function download(m) {
    const txt = m.hands.map(hd => handText(m, hd)).join("\n\n");
    const a = h("a", { href: URL.createObjectURL(new Blob([txt], { type: "text/plain" })), download: `headsup-vs-${m.opp}-${m.id}.txt` }); document.body.append(a); a.click(); a.remove();
  }
  // every opponent: your record against them over every match, and their tendencies as you've seen them
  function playersPage(wrap) {
    const st = load();
    wrap.append(h("div", { class: "sng-hist" }, [h("h2", {}, "Player history"), h("p", { class: "meta-sub" }, "Your record against each opponent across all your matches, and how each of you has played."), h("a", { href: "#/hu" }, "← Heads-up")]));
    const keys = [...new Set(st.matches.map(oppKey))];
    for (const k of keys) {
      const ms = st.matches.filter(m => oppKey(m) === k), hs = ms.flatMap(m => m.hands), o = { name: oppName(ms[0]) + (ms[0].friend ? " (person)" : "") };
      if (!hs.length) continue;
      const N = net(hs) / BB;
      wrap.append(h("section", { class: "hu-player" }, [
        h("h3", {}, o.name),
        h("p", {}, [`${ms.length} match${ms.length > 1 ? "es" : ""} · ${hs.length} hands · `, h("span", { class: N >= 0 ? "hu-up" : "hu-down" }, `${sign(N)} bb`), ` · ${sign(per100(hs))} bb/100`]),
        statsTable(hs, o.name),
        h("div", {}, ms.map(matchRow)),
      ]));
    }
    if (!st.matches.some(m => m.hands.length)) wrap.append(h("p", {}, "No hands played yet."));
  }

  return { view, hostFriend, friendMatches, oppName, _state: () => ({ M, S, R, waiting }), _speed: v => { speed = v; }, _engine: { deal, act, legal, replay, allinEv, stats, tendencies, madeOn, botAct, yourRange, OPPS } };
})();
if (typeof module !== "undefined") module.exports = HU;
