/* ================= the sit-and-go's core: cards, hand values, equity (sng.js plays the tournament) =================
   Cards are 0..51: rank = c >> 2 (0 = deuce .. 12 = ace), suit = c & 3. eval7 gives a number that orders hands:
   category (0 high card .. 8 straight flush) x 16^5, then the ranks that break ties. */
const SNGCore = (() => {
  const RANKS = "23456789TJQKA", SUITS = "shdc";
  const name = c => RANKS[c >> 2] + SUITS[c & 3];
  const parse = s => RANKS.indexOf(s[0]) * 4 + SUITS.indexOf(s[1]);
  // the highest straight in a 13-bit rank mask (the wheel counts), -1 if none
  function straightTop(mask) {
    for (let top = 12; top >= 4; top--) { const m = 0x1f << (top - 4); if ((mask & m) === m) return top; }
    return (mask & 0x100f) === 0x100f ? 3 : -1;   // A-2-3-4-5
  }
  const pack = (cat, ks) => { let v = cat; for (let i = 0; i < 5; i++) v = v * 16 + (ks[i] ?? 0); return v; };
  function eval7(cs) {
    const cnt = new Array(13).fill(0), suitMask = [0, 0, 0, 0], suitN = [0, 0, 0, 0];
    let mask = 0;
    for (const c of cs) { const r = c >> 2, s = c & 3; cnt[r]++; suitMask[s] |= 1 << r; suitN[s]++; mask |= 1 << r; }
    for (let s = 0; s < 4; s++) if (suitN[s] >= 5) {
      const st = straightTop(suitMask[s]);
      if (st >= 0) return pack(8, [st]);
      const ks = []; for (let r = 12; r >= 0 && ks.length < 5; r--) if (suitMask[s] & (1 << r)) ks.push(r);
      return pack(5, ks);
    }
    const quads = [], trips = [], pairs = [], singles = [];
    for (let r = 12; r >= 0; r--) { const n = cnt[r]; if (n === 4) quads.push(r); else if (n === 3) trips.push(r); else if (n === 2) pairs.push(r); else if (n === 1) singles.push(r); }
    if (quads.length) { const k = [...trips, ...pairs, ...singles].sort((a, b) => b - a)[0]; return pack(7, [quads[0], k]); }
    if (trips.length && (trips.length > 1 || pairs.length)) { const p = Math.max(trips[1] ?? -1, pairs[0] ?? -1); return pack(6, [trips[0], p]); }
    const st = straightTop(mask);
    if (st >= 0) return pack(4, [st]);
    if (trips.length) return pack(3, [trips[0], ...singles.slice(0, 2)]);
    if (pairs.length >= 2) { const k = [...pairs.slice(2), ...singles].sort((a, b) => b - a)[0]; return pack(2, [pairs[0], pairs[1], k]); }
    if (pairs.length) return pack(1, [pairs[0], ...singles.slice(0, 3)]);
    return pack(0, singles.slice(0, 5));
  }
  const CAT = ["high card", "a pair", "two pair", "three of a kind", "a straight", "a flush", "a full house", "four of a kind", "a straight flush"];
  const describe = v => CAT[Math.floor(v / 16 ** 5)];

  // the 169 starting hands: "AA", "AKs", "AKo" ...; a hand's label from two cards
  const label = (a, b) => { let r1 = a >> 2, r2 = b >> 2; if (r1 < r2) [r1, r2] = [r2, r1]; return RANKS[r1] + RANKS[r2] + (r1 === r2 ? "" : (a & 3) === (b & 3) ? "s" : "o"); };
  // the 169, strongest first (all-in equity against one random hand, 40,000 deals each; tools: SNGCore.rankHands)
  const ORDER = "AA KK QQ JJ TT 99 88 AKs 77 AQs AJs AKo ATs AQo KQs AJo 66 A9s KJs ATo A8s KTs KQo A7s A9o KJo K9s 55 A8o A6s QJs KTo A5s QTs A4s QJo A7o A3s K9o A6o A5o K8s K7s A2s Q9s JTs QTo K6s A4o 44 Q8s A3o K8o K5s J9s K7o Q9o A2o JTo Q7s K4s K6o K3s Q8o 33 T9s J8s K5o Q6s J9o Q5s K2s J7s T8s K4o J8o Q7o T9o K3o Q6o Q3s Q4s 98s J6s T7s 22 Q5o K2o Q2s T8o J5s J7o T6s Q4o 97s J4s J3s Q3o T7o 98o J6o J2s 87s 96s J5o T5s Q2o T6o T4s 97o J4o 86s T3s 95s 76s J3o T2s 87o 96o J2o 85s T5o 94s T4o 75s 65s 93s 86o 92s 84s T3o 95o 76o 74s 85o T2o 54s 94o 64s 83s 75o 93o 65o 73s 63s 82s 53s 84o 92o 43s 52s 54o 64o 72s 74o 83o 62s 42s 82o 63o 73o 53o 32s 43o 72o 52o 62o 42o 32o".split(" ");
  const RANK_OF = Object.fromEntries(ORDER.map((l, i) => [l, i]));
  const COMBOS = l => l.length === 2 ? 6 : l[2] === "s" ? 4 : 12;
  // a hand's place in the 169 as a share of all 1,326 combos (0 the best, 1 the worst): "top 15%" means < 0.15
  const PCT = (() => { const out = {}; let acc = 0; for (const l of ORDER) { out[l] = acc / 1326; acc += COMBOS(l); } return out; })();
  const pct = (a, b) => PCT[label(a, b)];

  function shuffle(deck, rnd = Math.random) { for (let i = deck.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [deck[i], deck[j]] = [deck[j], deck[i]]; } return deck; }
  // a random hand from the top share of hands (lo..hi of the combos), avoiding dead cards
  function sampleHand(dead, lo, hi, rnd = Math.random) {
    for (let t = 0; t < 400; t++) {
      const a = Math.floor(rnd() * 52), b = Math.floor(rnd() * 52);
      if (a === b || dead.has(a) || dead.has(b)) continue;
      const p = pct(a, b); if (p >= lo && p <= hi) return [a, b];
    }
    for (;;) { const a = Math.floor(rnd() * 52), b = Math.floor(rnd() * 52); if (a !== b && !dead.has(a) && !dead.has(b)) return [a, b]; }
  }
  // the share of the pot a hand wins against opponents holding hands from their ranges ([lo, hi] each), the board so far
  function equity(hole, board, ranges, iters = 600, rnd = Math.random) {
    let won = 0;
    for (let it = 0; it < iters; it++) {
      const dead = new Set([...hole, ...board]), opp = [];
      for (const [lo, hi] of ranges) { const hnd = sampleHand(dead, lo, hi, rnd); opp.push(hnd); dead.add(hnd[0]); dead.add(hnd[1]); }
      const b = board.slice();
      while (b.length < 5) { const c = Math.floor(rnd() * 52); if (!dead.has(c)) { dead.add(c); b.push(c); } }
      const me = eval7([...hole, ...b]); let best = me, ties = 1, lost = false;
      for (const o of opp) { const v = eval7([...o, ...b]); if (v > best) { lost = true; break; } if (v === best) ties++; }
      if (!lost) won += 1 / ties;
    }
    return won / iters;
  }
  // (the ordering above was made with this: each of the 169 against one random hand)
  function rankHands(iters = 40000) {
    const out = [];
    for (let r1 = 12; r1 >= 0; r1--) for (let r2 = r1; r2 >= 0; r2--) for (const s of r1 === r2 ? [""] : ["s", "o"]) {
      const a = r1 * 4, b = r2 * 4 + (s === "s" ? 0 : 1);
      out.push([label(a, b), equity([a, b], [], [[0, 1]], iters)]);
    }
    return out.sort((x, y) => y[1] - x[1]);
  }
  return { RANKS, SUITS, name, parse, eval7, describe, label, ORDER, RANK_OF, pct, shuffle, sampleHand, equity, rankHands };
})();
if (typeof module !== "undefined") module.exports = SNGCore;
