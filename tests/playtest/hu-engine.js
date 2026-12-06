// Heads-up engine (hu.js): random play over many hands; chips kept, every hand ends, the betting rules hold
global.SNGCore = require('../../sng-core.js'); global.document = { addEventListener() {} };
const HU = require('../../hu.js'), E = HU._engine, C = SNGCore;
let bad = 0; const check = (ok, msg) => { if (!ok) { bad++; if (bad < 20) console.log('FAIL', msg); } };
const rnd = () => Math.random();
let sd = 0, folds = 0, allins = 0;
for (let n = 0; n < 20000; n++) {
  const depth = [50, 100, 200][n % 3], deck = C.shuffle([...Array(52).keys()]);
  const S = E.deal(deck, n % 2, depth); let steps = 0;
  while (!S.done && steps++ < 200) {
    const L = E.legal(S); check(L.s === S.toAct && (L.s === 0 || L.s === 1), 'toAct');
    const r = rnd(); let ch;
    if (r < 0.15) ch = { a: 'f' }; else if (r < 0.55) ch = { a: 'c' }; else if (r < 0.62) ch = { a: 'r', to: L.maxTo };
    else ch = { a: 'r', to: L.minTo + Math.floor(rnd() * (L.maxTo - L.minTo + 1)) };
    const before = S.bet[S.toAct];
    E.act(S, ch);
    check(S.stack[0] >= 0 && S.stack[1] >= 0, 'negative stack');
  }
  check(S.done, 'hand never ended');
  const total = S.stack[0] + S.stack[1];
  check(total === 2 * depth * 100, `chips ${total} != ${2 * depth * 100}`);
  check(S.net === S.stack[0] - depth * 100, 'net');
  if (S.sd) { sd++; check(S.board.length === 5, 'showdown without five cards'); } else { folds++; check(S.folded >= 0, 'no fold, no showdown'); }
  if (S.allinAt >= 0) { allins++; const ev = E.allinEv(S); if (S.allinAt < 3) check(ev != null && Math.abs(ev) <= depth * 100, 'ev'); }
  // replay gives the same hand
}
// a fixed line: button opens 250, BB 3-bets 900, button calls; flop BB bets, button raises all-in, BB calls
{
  const deck = [...Array(52).keys()]; const S = E.deal(deck, 0, 100);
  check(S.toAct === 0 && S.bet[0] === 50 && S.bet[1] === 100, 'blinds and button first');
  E.act(S, { a: 'r', to: 250 }); E.act(S, { a: 'r', to: 900 }); E.act(S, { a: 'c' });
  check(S.street === 1 && S.toAct === 1 && S.board.length === 3, 'flop, big blind first');
  E.act(S, { a: 'r', to: 1000 }); check(S.actions.at(-1)[2] === 'b', 'a bet, not a raise');
  E.act(S, { a: 'r', to: 99999 }); E.act(S, { a: 'c' });
  check(S.done && S.sd && S.contrib[0] === 10000 && S.contrib[1] === 10000, 'all-in, called');
  // limp, check: flop
  const T = E.deal(deck, 1, 100); E.act(T, { a: 'c' }); check(T.toAct === 0 && T.street === 0, 'BB option after a limp'); E.act(T, { a: 'x' }); check(T.street === 1 && T.toAct === 0, 'flop after limp-check, BB first');
  // a fold returns the uncalled bet
  const U = E.deal(deck, 0, 100); E.act(U, { a: 'r', to: 300 }); E.act(U, { a: 'f' }); check(U.net === 100, `button wins the big blind: ${U.net}`);
  // BB folding with nothing to call is a check
  const V = E.deal(deck, 0, 100); E.act(V, { a: 'c' }); E.act(V, { a: 'f' }); check(!V.done && V.street === 1, 'fold with nothing to call = check');
}
console.log(`20000 random hands: ${sd} showdowns, ${folds} folds, ${allins} all-ins`);
console.log(bad ? `${bad} FAILED` : 'all checks passed'); process.exit(bad ? 1 : 0);
