/* ================= the fight reader: which groups are weak, and what each move did to them =================
   The user: "an attack happens when a group doesnt have clarified eyes and we threaten to surround it"; "something
   like this running in the background for the purpose of guiding the character dialogue".

   The model (docs/fight-reader.md): a group is safe with two of three: eyes, a base (room to make them where it
   stands), a way out (to open space, or to a strong friend). A group without that is weak, and the fight is about
   it: the other side attacks it by taking its eye space or closing its way out (threatening to enclose it, usually to
   profit while it runs); its owner runs (out toward open space or friends) or settles (makes eyes where it is). A
   weak group with no way out has to live where it stands: a fight for life; two of them side by side, a capturing
   race.

   How it's read, after each move, in the background (KataGo's score network, ScoreEngine: who owns each point, +1
   Black, -1 White):
   - groups ("dragons", as GNU Go calls them): strings of one colour, joined where they share an empty point the
     network gives to that colour (a one-point jump or a diagonal it can't be cut through)
   - each group's safety: its stones' ownership for its colour, averaged (s); eye space: the points around it that it
     owns (empty, or the other side's dead stones), reached from its liberties; its way out: from its liberties, through
     points the other side doesn't own, the open points (no one's yet) within five steps, and whether it reaches a
     strong friend
   - status: dead (s < -0.45); safe: s > 0.8, or a strong friend reached, or eye space (5+) and a way out (12+ open
     points); weak otherwise; enclosed: weak, hardly a way out, no friend near
   - a move's meaning: compared with the reading before it, what happened to the weak groups near it (within 3
     points): an opponent's move that shrank a weak group's way out or eye space, or its safety, attacks it; its
     owner's move that widened its way out runs, one that grew its eye space settles; a weak group that dies or
     becomes safe, a newly enclosed one, two enclosed groups touching (a race), a new weak group (an invasion)
*/
const FightRead = (() => {
  const OWN_CUT = 0.5, OPEN = 0.35, DEPTH = 5;
  const nb = (i, sz) => { const c = i % sz, r = (i - c) / sz, o = []; if (c > 0) o.push(i - 1); if (c < sz - 1) o.push(i + 1); if (r > 0) o.push(i - sz); if (r < sz - 1) o.push(i + sz); return o; };

  // the groups of a position: grid[r][c] (BLACK/WHITE/EMPTY); ownB, ownW: ownership (+1 Black) with Black, and with
  // White, to move. The network leans toward the side to move, so each group is judged with its opponent to move
  // (the attacker first, as GNU Go's eye values ask): what happens if the other side gets to play here
  function read(grid, sz, ownB, ownW) {
    ownW = ownW || ownB;
    const own = ownB.map((v, i) => (v + ownW[i]) / 2);
    const col = new Array(sz * sz);
    for (let r = 0; r < sz; r++) for (let c = 0; c < sz; c++) col[r * sz + c] = grid[r][c] === BLACK ? 1 : grid[r][c] === WHITE ? 2 : 0;
    const sign = v => v === 1 ? 1 : -1;
    // strings
    const str = new Array(sz * sz).fill(-1), strings = [];
    for (let i = 0; i < sz * sz; i++) {
      if (!col[i] || str[i] >= 0) continue;
      const id = strings.length, st = [i]; str[i] = id;
      for (let k = 0; k < st.length; k++) for (const j of nb(st[k], sz)) if (col[j] === col[i] && str[j] < 0) { str[j] = id; st.push(j); }
      strings.push({ color: col[i], stones: st });
    }
    // dragons: strings joined through an empty point their colour owns
    const parent = strings.map((_, i) => i), find = x => parent[x] === x ? x : (parent[x] = find(parent[x]));
    for (let i = 0; i < sz * sz; i++) {
      if (col[i]) continue;
      for (const v of [1, 2]) {
        if (own[i] * sign(v) < OWN_CUT) continue;
        const ids = [...new Set(nb(i, sz).filter(j => col[j] === v).map(j => str[j]))];
        for (let k = 1; k < ids.length; k++) parent[find(ids[k])] = find(ids[0]);
      }
    }
    const byRoot = new Map();
    strings.forEach((s, i) => { const r = find(i); if (!byRoot.has(r)) byRoot.set(r, { color: s.color, stones: [] }); byRoot.get(r).stones.push(...s.stones); });
    const dragons = [...byRoot.values()], dragonOf = new Array(sz * sz).fill(-1);
    dragons.forEach((d, k) => d.stones.forEach(i => { dragonOf[i] = k; }));
    for (const d of dragons) {
      // both questions, as GNU Go asks them: with its opponent to move (sAtk: in trouble if attacked?) and with it to
      // move (sDef: can it be saved?). Weak: in trouble if attacked; dead: lost even moving first. The ground around it
      // (eye space, the way out) is read with it to move, so "shut in" means shut in even then
      const sg = sign(d.color), mine = new Set(d.stones), atk = d.color === 1 ? ownW : ownB, own = d.color === 1 ? ownB : ownW;
      const avg = o => d.stones.reduce((a, i) => a + o[i] * sg, 0) / d.stones.length;
      d.s = avg(atk); d.sDef = avg(own);
      const libs = new Set(); for (const i of d.stones) for (const j of nb(i, sz)) if (!col[j]) libs.add(j);
      d.libs = libs.size;
      // eye space: owned points (empty, or the other side's stones it has killed), flooded from its liberties
      const seen = new Set(), q = [...libs].filter(j => own[j] * sg > 0.6);
      q.forEach(j => seen.add(j));
      for (let k = 0; k < q.length; k++) for (const j of nb(q[k], sz)) if (!seen.has(j) && !mine.has(j) && col[j] !== d.color && own[j] * sg > 0.6) { seen.add(j); q.push(j); }
      d.eye = Math.min(seen.size, 40);
      // the way out: through points the other side doesn't own, the open ones within DEPTH steps; a strong friend reached
      const dist = new Map(), w = [...libs].filter(j => own[j] * sg > -OPEN);
      w.forEach(j => dist.set(j, 1));
      let open = 0, friend = false;
      for (let k = 0; k < w.length; k++) {
        const p = w[k], dp = dist.get(p);
        if (Math.abs(own[p]) < OPEN) open++;
        for (const j of nb(p, sz)) {
          if (col[j] === d.color && !mine.has(j)) { const f = dragons[dragonOf[j]]; if (f && f !== d && f.stones.reduce((a, i) => a + own[i] * sg, 0) / f.stones.length > 0.75) friend = true; continue; }
          if (col[j] || dist.has(j) || dp >= DEPTH || own[j] * sg <= -OPEN) continue;
          dist.set(j, dp + 1); w.push(j);
        }
      }
      d.out = open; d.friend = friend;
      // safe with two of three (eyes, a base, a way out): eye space and an open way out, or a strong friend to lean on.
      // Clearly weak, clearly safe, or unsure (between: the group keeps what it was, carry(), so a group on the line
      // doesn't flip with every exchange)
      const shut = d.out < 3 && !friend && d.eye < 5;
      d.status = d.sDef < -0.45 ? "dead" : d.s < 0.55 || (shut && d.s < 0.8) ? "weak" : d.s > 0.85 || friend || (d.eye >= 5 && open >= 12 && d.s > 0.6) ? "safe" : "unsure";
      d.shut = shut;
      d.libSet = libs;
      let cx = 0, cy = 0; for (const i of d.stones) { cx += i % sz; cy += Math.floor(i / sz); }
      d.at = [cx / d.stones.length, cy / d.stones.length];
    }
    return { sz, dragons, dragonOf, own };   // (own: the two readings averaged)
  }
  // the reading before, for each group: what it was (an unsure group stays as it was; a new one, safe), and shut in
  const match = (a0, d1) => { let best = null, n = 0; for (const d0 of a0.dragons) { if (d0.color !== d1.color) continue; const set = new Set(d0.stones), k = d1.stones.filter(i => set.has(i)).length; if (k > n) { n = k; best = d0; } } return best; };
  function carry(a0, a1) {
    for (const d of a1.dragons) {
      const d0 = a0 && match(a0, d);
      d.prev = d0;
      if (d.status === "unsure") d.status = d0 && d0.status === "weak" ? "weak" : "safe";
      d.enclosed = d.status === "weak" && d.shut;
      d.since = d.status === "weak" ? 0 : d0 ? (d0.since ?? 99) + 1 : 99;   // (readings since it was last weak)
    }
    return a1;
  }

  // where a group is, in words: "the top-left corner", "the right side", "the centre"
  function where(d, sz) {
    const t = sz / 3, [x, y] = d.at, h = x < t ? "left" : x > sz - 1 - t ? "right" : "", v = y < t ? "top" : y > sz - 1 - t ? "bottom" : "";
    return h && v ? `the ${v}-${h} corner` : h || v ? `the ${h || v} side` : "the centre";
  }

  // what the moves between two readings did; moves: [{c, r, color, seat}], the last move last
  const RANK = { lost: 9, kill: 9, race: 8, enclosed: 7, trapped: 7, threat: 6, attack: 6, invaded: 5, invade: 5, safe: 4, escaped: 4, run: 3, settle: 3 };
  function events(a0, a1, moves) {
    const sz = a1.sz, out = [];
    const near = (d, m) => d.stones.some(i => Math.max(Math.abs(i % sz - m.c), Math.abs(Math.floor(i / sz) - m.r)) <= 3);
    for (const d of a1.dragons) {
      const d0 = d.prev !== undefined ? d.prev : match(a0, d), us = d.color === BLACK, mover = moves.filter(m => m.c >= 0 && near(d, m)).pop();
      if (!mover) continue;
      const theirs = mover.color !== d.color, place = where(d, sz), big = d.stones.length >= 2;
      const ev = (type, extra) => out.push({ type, us, by: mover.seat, place, size: d.stones.length, key: `${type}:${d.stones[0]}`, stones: d.stones, ...extra });
      // a new weak group where the other side owned the ground: an invasion (theirs into ours: "invaded")
      if (!d0) { if (d.status === "weak" && !theirs && d.stones.every(i => a0.own[i] * (us ? 1 : -1) < -0.3)) ev(us ? "invade" : "invaded"); continue; }
      // (lives and deaths past a margin, so a group on the line doesn't flicker)
      if (d0.status !== "dead" && d.status === "dead" && d.sDef < -0.55 && big) { ev(us ? "lost" : "kill"); continue; }
      // out of trouble: said once it has stayed safe two readings running (a running group answers each attack and
      // looks safe for a move: that's running, not escaping)
      if (d.status === "safe" && d.since === 2 && big) { ev(us ? "safe" : "escaped"); continue; }
      if (d.status !== "weak") continue;
      if (d.enclosed && !d0.enclosed && big) { ev(us ? "enclosed" : "trapped"); continue; }
      const dOut = d.out - d0.out, dEye = d.eye - d0.eye, dS = d.s - d0.s;
      if (!big) continue;   // (a lone stone approached in the opening isn't a group under attack)
      const step = Math.max(3, 0.25 * d0.out);   // (the way out, a change of a quarter or more)
      if (theirs && (dOut <= -step || dEye <= -2 || dS <= -0.12)) { ev(us ? "threat" : "attack"); continue; }
      if (!theirs && (dOut >= step || dEye >= 2 || dS >= 0.1)) { ev(dOut / step >= dEye / 2 ? "run" : "settle"); continue; }
    }
    // a race: an enclosed weak group of each colour, sharing a liberty
    const enc = a1.dragons.filter(d => d.enclosed && d.stones.length >= 2);
    for (const b of enc.filter(d => d.color === BLACK)) for (const w of enc.filter(d => d.color === WHITE))
      if ([...b.libSet].some(i => w.libSet.has(i))) out.push({ type: "race", us: true, by: -1, place: where(b, sz), size: b.stones.length + w.stones.length, key: `race:${b.stones[0]}:${w.stones[0]}` });
    // their group doing well beside a weak group of ours isn't news to cheer: it's pressure on ours (the user: "The
    // bottom-right corner is safe for them now. Turn to the big points" — while they were attacking us). Their escapes,
    // runs and settling are left out with a weak group of ours within 4 points
    const ourWeak = a1.dragons.filter(d => d.color === BLACK && d.status === "weak" && d.stones.length >= 2);
    const close = (st, d) => st.some(i => d.stones.some(j => Math.max(Math.abs(i % sz - j % sz), Math.abs(Math.floor(i / sz) - Math.floor(j / sz))) <= 4));
    const kept = out.filter(e => !(!e.us && (e.type === "escaped" || e.type === "run" || e.type === "settle") && e.stones && ourWeak.some(d => close(e.stones, d))));
    return kept.sort((p, q) => RANK[q.type] - RANK[p.type] || q.size - p.size);
  }

  // the background reading of a game: one position at a time, always the latest (a move made while one is read waits;
  // the ones in between are skipped), each new reading compared with the last
  // (Testing, round 7: without WebGPU a reading takes 10 s or more, and dropping a half-done reading whenever a newer
  // position waited meant a whole game read nothing. A reading started is finished; the next one takes the latest
  // position. canRun(): whether to start one now (on 9x9 the opponents' moves come from the same engine: not while
  // one of them is about to move)
  function tracker(onEvents, opts = {}) {
    let last = null, busy = false, want = null, wait = null;
    async function pump() {
      if (busy || !want) return;
      if (opts.canRun && !opts.canRun()) { clearTimeout(wait); wait = setTimeout(pump, 400); return; }
      const job = want; want = null; busy = true;
      try {
        const { grid, sz, komi, n } = job;
        const board = gridToBoardState(grid).slice(0, sz).map(row => row.slice(0, sz));
        const ask = p => ScoreEngine.analyze({ board, currentPlayer: p, moveHistory: [], komi, rules: "chinese",
          visits: 1, ownershipMode: "root", topK: 1, analysisPvLen: 1, reuseTree: false }, { background: true });
        const b = await ask("black");
        // (on 9x9 the challengers need the engine now: the second half waits, the reading starts over on your turn;
        // Testing, round 8: a reading begun on your turn held their moves up)
        if (opts.canRun && !opts.canRun()) { if (!want) want = job; busy = false; return pump(); }
        const w = await ask("white");
        if (b && w && b.ownership && w.ownership && b.ownership.length >= sz * sz) {
          const now = carry(last, { ...read(grid, sz, b.ownership, w.ownership), n, moves: job.moves });
          if (last && last.n < n) { const ev = events(last, now, job.moves.slice(last.n)); now.events = ev; onEvents(ev, now); }
          last = now; T.last = now;
        }
      } catch (e) { console.error("[fight]", e); }
      busy = false; pump();
    }
    const T = {
      // a position to read: grid, sz, toMove, komi, n (moves so far), moves (all of them: {c, r, color, seat})
      see(job) { want = job; pump(); },
      reset() { last = null; want = null; T.last = null; clearTimeout(wait); },
      last: null,
    };
    return T;
  }

  return { read, carry, events, where, tracker };
})();
