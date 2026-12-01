// Sit & Go rules, in Node, on the site's own sng.js / sng-core.js (the files of the checkout, or SNG_DIR): the engine's
// betting, pots and tournament run with scripted decisions and stacked decks, so each rule is checked exactly.
// sng.js is loaded with three hooks spliced in (the page and its timers stubbed): a script can answer for a bot or for
// you (globalThis.__script / __hero), the deck can be set (SNGCore.shuffle), and the internals are reachable (_int).
// Checked: the minimum raise and re-raise; an all-in for less than a full raise (does it reopen the betting to those
// who already acted?); side pots with several all-ins, odd chips, chips kept; heads-up blinds and order; the blind
// levels; places; whole tournaments with the real bots, the chips counted after every hand.
// Run: node tests/playtest/sng-engine.js [tournaments, default 30]
const fs = require('fs'), path = require('path'), vm = require('vm');
const DIR = process.env.SNG_DIR || path.join(__dirname, '../..');
let fails = 0;
const check = (ok, w) => { if (!ok) fails++; console.log((ok ? 'ok   ' : 'FAIL ') + w); };
const note = w => console.log('NOTE ' + w);

// ---- the engine, loaded with its hooks
const store = {};
// seeded randomness (SEED, else from the clock), each tournament its own seed, printed with any failure so it can be replayed
const mulberry = a => () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
const SEED = +(process.env.SEED || (Date.now() % 1e9)), ONLY_T = process.env.ONLY_T != null ? +process.env.ONLY_T : null;
const M = Object.create(Math); M.random = Math.random;
const ctx = { console, setTimeout, clearTimeout, Promise, Math: M, JSON, Date, Object, Array, Set, Map, Number, String, Blob: function () {}, URL: { createObjectURL: () => '' },
  localStorage: { getItem: k => store[k] ?? null, setItem: (k, v) => { store[k] = String(v); }, removeItem: k => { delete store[k]; } },
  document: { body: { append() {} } }, h: () => ({ append() {}, addEventListener() {} }), root: { textContent: '', append() {} }, crumbs: { textContent: '', append() {} }, module: undefined };
ctx.globalThis = ctx;
vm.createContext(ctx);
vm.runInContext(fs.readFileSync(path.join(DIR, 'sng-core.js'), 'utf8') + '\nglobalThis.SNGCore = SNGCore;', ctx);
let src = fs.readFileSync(path.join(DIR, 'sng.js'), 'utf8');
const splice = (a, b) => { if (!src.includes(a)) { console.log('FAIL the hook point is gone: ' + a.slice(0, 60)); process.exit(1); } src = src.replace(a, b); };
splice('const sleep = ms => new Promise(r => setTimeout(r, ms));', 'const sleep = ms => Promise.resolve();');
splice('function botAct(s, lastRaise) {', 'function botAct(s, lastRaise) { if (globalThis.__script) { const x = globalThis.__script(s, lastRaise, H, T); if (x) return x; }');
splice('function heroAct(s, lastRaise, cap) {', 'function heroAct(s, lastRaise, cap) { if (globalThis.__hero) { const ch = globalThis.__hero(s, lastRaise, H, T, cap); heroRange(s, ch); return Promise.resolve(ch); }');
splice('return { view, load,', 'return { _int: { startHand, round, payout, playHand, apply, cur, pot, newTournament, get H() { return H; }, get T() { return T; }, set T(v) { T = v; }, LEVELS, PER_LEVEL, START }, view, load,');
vm.runInContext(src + '\nglobalThis.SNG = SNG;', ctx);
const C = ctx.SNGCore, E = ctx.SNG._int, name = C.name, P = C.parse;
const SHUFFLE = C.shuffle;   // (the real one: the stacked decks of 1-4 put back before the whole tournaments)

// a table: stacks by seat (0 = you), the button's seat
const table = (stacks, btn) => { const T = E.newTournament(); T.players.forEach((p, i) => { p.stack = stacks[i] ?? 0; }); T.btn = btn; T.handNo = 0; E.T = T; return T; };
// a stacked deck: the hole cards in the order they're dealt (seat by seat, from the small blind), then the board
const rig = (holes, board) => { const want = [...holes.flat(), ...board].map(P), rest = [...Array(52).keys()].filter(c => !want.includes(c)); C.shuffle = d => [...rest, ...want.slice().reverse()]; };
// scripted decisions: per seat, a list of choices (or functions), taken in turn; the order everyone was asked in
let asked = [];
const script = by => { const q = Object.fromEntries(Object.entries(by).map(([s, l]) => [s, l.slice()])); asked = [];
  const f = (s, lr, H) => { asked.push({ s, st: H.street, cur: E.cur(), lastRaise: lr }); const l = q[s]; if (!l || !l.length) return { a: 'f' }; const x = l.shift(); return typeof x === 'function' ? x(H) : x; };
  ctx.__script = f; ctx.__hero = f; };
const chips = T => T.players.reduce((a, p) => a + p.stack, 0);

(async () => {
  // ---- 1. the minimum raise, preflop and re-raises (6 at the table, 10/20; seat 0 the small blind, button 5)
  table([1500, 1500, 1500, 1500, 1500, 1500], 5);
  rig([['2c', '3d'], ['4c', '5d'], ['6c', '7d'], ['8c', '9d'], ['Tc', 'Jd'], ['Qc', 'Kd']], ['2h', '7h', '9s', 'Js', '3s']);
  script({ 2: [{ a: 'r', to: 30 }], 3: [{ a: 'r', to: 70 }], 4: [{ a: 'r', to: 80 }], 5: [{ a: 'f' }], 0: [{ a: 'f' }], 1: [{ a: 'f' }] });
  E.startHand(); await E.round();
  const rs = E.H.actions.filter(a => a.a === 'r').map(a => `${a.s}:${a.to}`);
  check(rs.join(' ') === '2:40 3:70 4:100', `the minimum raise: UTG's raise to 30 made 40 (a full big blind more); HJ's to 70 kept (+30); CO's to 80 made 100 (the last raise, +30, again) (${rs.join(' ')})`);

  // ---- 2. an all-in for less than a full raise: does it reopen the betting to those who already acted?
  // UTG (seat 2) raises to 60 (+40); HJ (seat 3, 70 chips) all-in to 70: +10, not a full raise; the rest fold; UTG to act
  table([1500, 1500, 1500, 70, 1500, 1500], 5);
  rig([['2c', '3d'], ['4c', '5d'], ['6c', '7d'], ['8c', '9d'], ['Tc', 'Jd'], ['Qc', 'Kd']], ['2h', '7h', '9s', 'Js', '3s']);
  let utgSecond = null;
  script({ 2: [{ a: 'r', to: 60 }, H => { utgSecond = { cur: E.cur() }; return { a: 'r', to: 300 }; }], 3: [{ a: 'r', to: 70 }], 4: [{ a: 'f' }], 5: [{ a: 'f' }], 0: [{ a: 'f' }], 1: [{ a: 'f' }] });
  E.startHand(); await E.round();
  const utgAgain = E.H.actions.filter(a => a.s === 2).map(a => `${a.a}${a.to ? ' ' + a.to : ''}`);
  check(!(utgAgain[1] || '').startsWith('r'), `an all-in for less than a full raise doesn't reopen the raising: UTG, who raised to 60, faced HJ's all-in to 70 (+10) and could ${utgAgain[1] && utgAgain[1].startsWith('r') ? `RAISE again (${utgAgain.join(', ')})` : `only call or fold (${utgAgain.join(', ')})`}`);
  // and a full raise does reopen it: UTG to 60, HJ (1500) to 100, UTG may re-raise
  table([1500, 1500, 1500, 1500, 1500, 1500], 5);
  rig([['2c', '3d'], ['4c', '5d'], ['6c', '7d'], ['8c', '9d'], ['Tc', 'Jd'], ['Qc', 'Kd']], ['2h', '7h', '9s', 'Js', '3s']);
  script({ 2: [{ a: 'r', to: 60 }, { a: 'r', to: 300 }], 3: [{ a: 'r', to: 100 }, { a: 'f' }], 4: [{ a: 'f' }], 5: [{ a: 'f' }], 0: [{ a: 'f' }], 1: [{ a: 'f' }] });
  E.startHand(); await E.round();
  check(E.H.actions.some(a => a.s === 2 && a.a === 'r' && a.to === 300), `a full raise reopens it: UTG re-raises to 300 after HJ's raise to 100 (${E.H.actions.filter(a => a.s === 2).map(a => a.a + (a.to ? ' ' + a.to : '')).join(', ')})`);

  // ---- 3. side pots: four all-in, stacks 100 / 300 / 600 / 1500, the shortest holding the best hand down to the longest
  // seats 0..3 in (4, 5 out), button 3: the order from the button's left: 0 SB, 1 BB, 2, 3 BTN
  let T = table([100, 300, 600, 1500, 0, 0], 3);
  rig([['Ah', 'Ad'], ['Kh', 'Kd'], ['Qh', 'Qd'], ['5h', '4d']], ['2c', '7d', '9h', 'Js', '3s']);
  const shove = s => () => ({ a: 'r', to: E.T.players[s].stack + E.H.bet[s] });
  script({ 2: [shove(2)], 3: [shove(3)], 0: [{ a: 'c' }], 1: [{ a: 'c' }] });
  const c0 = chips(T); await E.playHand(); T = E.T;
  const st = T.players.slice(0, 4).map(p => p.stack);
  check(st.join() === '400,600,600,900', `side pots: the main pot 4 x 100 to the aces (400), the first side 3 x 200 to the kings (600), the second 2 x 300 to the queens (600), the 900 nobody matched back to its owner (${st.join(', ')})`);
  check(chips(T) === c0, `side pots: every chip kept (${c0} → ${chips(T)})`);
  const hd = T.hands[T.hands.length - 1];
  // each call as kept against what it put in (its street total before and after)
  const callsK = hd.actions.map((a, i) => { if (a.a !== 'c') return null; const before = hd.actions.slice(0, i).filter(x => x.s === a.s && x.st === a.st && x.to != null).pop(); return { who: T.players[a.s].name, amt: a.amt, put: a.to - (before ? before.to : 0), allin: a.allin }; }).filter(Boolean);
  check(callsK.every(c => c.amt === c.put), `a call kept as what it put in: ${callsK.map(c => `${c.who} "calls ${c.amt}"${c.allin ? ' (all-in)' : ''}, put in ${c.put}`).join('; ')}`);
  check(T.places[0] === undefined && T.players[0].stack > 0, `nobody busted there (all four still in)`);
  // an odd chip: a pot of 3 x 21 split two ways (two equal hands), the odd one to one of them, none lost
  T = table([21, 21, 21, 0, 0, 0], 2);
  rig([['Ah', 'Kd'], ['Ac', 'Ks'], ['2d', '3h']], ['Qs', 'Jc', 'Td', '7h', '8s']);
  script({ 0: [{ a: 'c' }], 1: [{ a: 'c' }], 2: [shove(2)] });
  await E.playHand(); T = E.T;
  check(chips(T) === 63 && [T.players[0].stack, T.players[1].stack].sort().join() === '31,32' && T.players[2].stack === 0, `a split pot with an odd chip: 63 split 32/31, the third out (${T.players.slice(0, 3).map(p => p.stack).join(', ')})`);

  // ---- 4. heads-up: the button posts the small blind and acts first preflop, last after the flop
  for (const btn of [0, 3]) {
    T = table([1500, 0, 0, 1500, 0, 0], btn); T.handNo = 0;
    rig([['2c', '3d'], ['8c', '9d']], ['Kh', '7h', '9s', 'Js', '3s']);
    const other = btn === 0 ? 3 : 0;
    script({ [btn]: [{ a: 'c' }, { a: 'x' }, { a: 'x' }, { a: 'x' }], [other]: [{ a: 'x' }, { a: 'x' }, { a: 'x' }, { a: 'x' }] });
    await E.playHand(); const h2 = E.T.hands[E.T.hands.length - 1];
    const sbBy = h2.actions.find(a => a.a === 'sb').s, bbBy = h2.actions.find(a => a.a === 'bb').s;
    const firstPre = h2.actions.find(a => a.st === 'pre' && a.a !== 'sb' && a.a !== 'bb').s, firstFlop = (h2.actions.find(a => a.st === 'flop') || {}).s;
    check(sbBy === btn && bbBy === other && firstPre === btn && firstFlop === other && h2.pos[btn] === 'BTN' && h2.pos[other] === 'BB', `heads-up, button seat ${btn}: posts the small blind (${sbBy}), the other the big (${bbBy}); first preflop ${firstPre}, first on the flop ${firstFlop}; positions ${JSON.stringify(h2.pos)}`);
  }

  // ---- 4b. heads-up, you short and all-in from the big blind: the bot in the small blind, facing only a few chips more,
  // must be able to call (sng.js v6: it only knew shove or fold here, so it always folded: the stack cycle in the stress
  // logs, 1584 <-> 3084 for ever). A weak hand (7-2), a middling one and a good one, five deals each with the real bots
  for (const [botHand, label] of [[['7c', '2d'], '7-2 off'], [['9c', '8c'], '9-8 suited'], [['Ac', 'Kd'], 'A-K']]) {
    let calls = 0, folds = 0; const acts = [];
    for (let k = 0; k < 5; k++) {
      T = table([15, 0, 0, 3000, 0, 0], 3); T.handNo = 0;   // (10/20: you post 15, all-in; the bot on the button posts 10)
      rig([['5h', '4s'], botHand], ['Kh', 'Qd', 'Js', '3c', '2h']);
      ctx.__script = null; ctx.__hero = () => ({ a: 'x' });
      await E.playHand(); const h4 = E.T.hands[E.T.hands.length - 1];
      const a = h4.actions.find(x => x.s === 3 && x.a !== 'sb'); acts.push(a ? a.a : '-');
      if (a && (a.a === 'c' || a.a === 'r')) calls++; else folds++;
    }
    check(calls === 5, `heads-up, you all-in for 15 from the big blind, the bot (${label}) in the small blind, 5 more to call into 25: it calls (${acts.join(' ')})`);
  }

  // ---- 4c. a bet into a big pot (sng.js v10: a bot always calls 10% of the pot or less, on every street): a bot with
  // nothing (7-2 on A-K-9-5-3) facing your flop bet of 20, 40, a third of the pot and two-thirds, 20 deals each; the
  // preflop scripted (you raise to 200, the bot calls), the flop its own
  const airCalls = {};
  for (const [lbl, bet] of [['20 (min)', 20], ['40', 40], ['1/3 pot', 133], ['2/3 pot', 267]]) {
    let c = 0, n = 0;
    for (let k = 0; k < 20; k++) {
      T = table([3000, 0, 0, 3000, 0, 0], 0); T.handNo = 0;   // (you on the button: you act first preflop, last after)
      rig([['7c', '2d'], ['Qh', 'Jh']], ['Ah', 'Kd', '9s', '5c', '3h']);   // (the bot, seat 3, the big blind, dealt first)
      ctx.__script = (s2, lr, H) => H.street === 'pre' ? { a: 'c' } : null;
      ctx.__hero = (s2, lr, H) => H.street === 'pre' ? { a: 'r', to: 200 } : H.street === 'flop' && !H.actions.some(x => x.st === 'flop' && x.s === 0) ? { a: 'r', to: bet } : { a: E.cur() > H.bet[s2] ? 'f' : 'x' };
      await E.playHand(); const h5 = E.T.hands[E.T.hands.length - 1];
      // (only where the bot checked and your bet was that size: a bot that bet first made yours a raise)
      const hb = h5.actions.findIndex(y => y.st === 'flop' && y.s === 0 && y.a === 'b' && y.to === bet);
      const a = hb < 0 ? null : h5.actions.slice(hb + 1).find(x => x.st === 'flop' && x.s === 3);
      if (a) { n++; if (a.a === 'c' || a.a === 'r') c++; else if (process.env.DEBUG_AIR) console.log('     fold: ' + h5.actions.map(x => `${x.st} ${x.s} ${x.a}${x.to != null ? ' ' + x.to : ''}`).join(', ')); }
    }
    airCalls[lbl] = `${c}/${n}`;
  }
  note(`a bot with nothing facing your flop bet into a pot of 400 calls: ${Object.entries(airCalls).map(([k, v]) => `${k}: ${v}`).join(', ')}`);
  check(airCalls['20 (min)'].split('/')[0] === airCalls['20 (min)'].split('/')[1], `a bet of 10% of the pot or less is always called (v10) (${airCalls['20 (min)']})`);
  check(+airCalls['2/3 pot'].split('/')[0] < +airCalls['2/3 pot'].split('/')[1], `but a real bet is folded to with nothing, at least sometimes (2/3 pot: ${airCalls['2/3 pot']} called)`);

  // ---- 5. whole tournaments with the real bots: you play a simple plan; after every hand the chips, the levels;
  // at the end the places
  const N = +(process.argv[2] || 30);
  let bad = [], levels = [], hu = { hands: 0, wrong: 0 }, done = 0, minHands = 1e9, maxHands = 0, placesBad = [], prizes = {};
  if (!process.env.KEEP_RIG) C.shuffle = SHUFFLE;   // (KEEP_RIG=1: the old run, the last stacked deck dealt every hand)
  console.log(`     seed ${SEED} (SEED=${SEED} replays this run; ONLY_T=n plays only tournament n)`);
  for (let t = 0; t < N; t++) {
    if (ONLY_T != null && t !== ONLY_T) continue;
    M.random = mulberry(SEED + t * 7919);
    ctx.__script = null;
    const plan = process.env.PLAN != null ? +process.env.PLAN : t % 3;   // 0: fold all but the big blind's check; 1: call down; 2: shove the top 20%
    ctx.__hero = (s, lr, H) => { const toCall = E.cur() - H.bet[s], pc = C.pct(...H.hole[s]);
      if (plan === 0) return toCall ? { a: 'f' } : { a: 'x' };
      if (plan === 1) return { a: toCall ? 'c' : 'x' };
      return pc < 0.2 ? { a: 'r', to: E.T.players[s].stack + H.bet[s] } : toCall ? { a: 'f' } : { a: 'x' }; };
    E.T = E.newTournament();
    let guard = 0;
    while (!E.T.over && !E.T.places[0] && guard++ < 400) await E.playHand();
    T = E.T;
    for (const hd2 of T.hands) {
      const total = Object.values(hd2.stacks0).reduce((a, b) => a + b, 0);
      if (total !== 9000) bad.push(`t${t} hand ${hd2.no}: ${total}`);
      const lv = Math.floor((hd2.no - 1) / E.PER_LEVEL), want = E.LEVELS[Math.min(E.LEVELS.length - 1, lv)];
      if (hd2.sb !== want[0] || hd2.bb !== want[1] || hd2.level !== Math.min(lv + 1, E.LEVELS.length))   // (the label stops at the last level) levels.push(`t${t} hand ${hd2.no}: ${hd2.sb}/${hd2.bb} level ${hd2.level}`);
      if (Object.keys(hd2.stacks0).length === 2) { hu.hands++; const sbBy = hd2.actions.find(a => a.a === 'sb'); if (!sbBy || hd2.pos[sbBy.s] !== 'BTN') hu.wrong++; }
      const won = Object.values(hd2.won || {}).reduce((a, b) => a + b, 0), put = hd2.actions.reduce((a, x) => a, 0);
    }
    if (guard >= 400) { bad.push(`t${t} (seed ${SEED}, ONLY_T=${t}): no end in 400 hands`);
      // the stuck one: the level, the stacks and every action over its last 20 hands
      const nm = s2 => T.players[s2].name + (s2 ? '/' + T.players[s2].style : '');
      console.log(`     STUCK t${t}: plan ${plan}, ${T.hands.length} hands seen, handNo ${T.handNo}, stacks ${T.players.map(p => p.stack).join('/')}, places ${JSON.stringify(T.places)}`);
      for (const h3 of T.hands.slice(-20)) console.log(`       hand ${h3.no} L${h3.level} ${h3.sb}/${h3.bb} btn ${nm(h3.btn)} stacks ${Object.entries(h3.stacks0).map(([k, v]) => `${nm(k)} ${v}`).join(', ')} | ${h3.actions.map(a => `${nm(a.s)} ${a.a}${a.to != null ? ' ' + a.to : ''}${a.allin ? '!' : ''}`).join(', ')} | won ${JSON.stringify(h3.won)}`); }
    if (T.over || T.places[0]) done++;
    const pl = Object.values(T.places).sort((a, b) => a - b);
    if (T.over && pl.join() !== '1,2,3,4,5,6') placesBad.push(`t${t}: ${JSON.stringify(T.places)}`);
    if (T.over && chips(T) !== 9000) bad.push(`t${t} end: ${chips(T)}`);
    minHands = Math.min(minHands, T.hands.length); maxHands = Math.max(maxHands, T.hands.length);
    const r = (T.result || {}); prizes[r.place] = r.prize;
  }
  const NP = ONLY_T != null ? 1 : N;
  check(done === NP, `${NP} tournaments played to the end (yours or the whole) with the real bots (${done})`);
  check(!bad.length, `the chips: 9000 at the start of every hand you saw, and at the end (${bad.length ? bad.slice(0, 5).join('; ') : 'all'})`);
  check(!levels.length, `the blind levels: up every 8 hands, 10/20, 15/30, 25/50, … (${levels.length ? levels.slice(0, 5).join('; ') : 'all'})`);
  check(!placesBad.length, `the places: 1st to 6th, each once (${placesBad.length ? placesBad.slice(0, 3).join('; ') : 'all'})`);
  check(hu.wrong === 0, `heads-up hands with the real bots: the button posts the small blind (${hu.hands} hands, ${hu.wrong} wrong)`);
  note(`hands you saw per tournament: ${minHands}–${maxHands}; prizes by place: ${JSON.stringify(prizes)}`);
  console.log(fails ? `sng-engine: ${fails} failed` : 'sng-engine: all ok');
  process.exit(fails ? 1 : 0);
})().catch(e => { console.log('FAIL ' + (e.stack || e.message)); process.exit(1); });
