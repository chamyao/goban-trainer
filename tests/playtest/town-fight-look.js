// Baduk Society, the fight reader on (main 6d575d88: fight.js v2, town.js v36), live: a whole 19x19 match at Office Plaza,
// your moves the style network's best (kato's), the others as they play; with gt-fight = 1 (the rings, crosses and the
// "Read at move N" line) so what the partner says can be set against what the reader saw. Logged:
// - every line your partner says (the bubble), its fight event, the move, and the reader's weak groups at that moment
//   (colour, status, shut in or not, size, where); a shot of the first lines; repeated lines counted;
// - the pause before each of the others' moves (as round 5 measured them: 1.0–1.8 s, 2.3–2.8 s after your partner);
// - the bubble's place: clear of the board and of the Pass / Resign card;
// - console errors.
// PLAYTEST_URL for the live site; PLAYTEST_SIZES (default 1280x800, iPhone 13); MAXMOVES (default 300); THINK (ms over each
// of your moves, default 0); PAIR (default office:plaza); FIGHT=0 to run
// without the debug view. Shots and the log: out/town-fight/.
const { chromium, devices } = require(require('child_process').execSync('npm root -g').toString().trim() + '/playwright');
const path = require('path'), fs = require('fs');
const BASE = (process.env.PLAYTEST_URL || 'http://localhost:8765') + '/index.html';
const SIZES = (process.env.SIZES || process.env.PLAYTEST_SIZES || '1280x800,iPhone 13').split(',').map(s => s.trim());
const MAX = +(process.env.MAXMOVES || 300), THINK = +(process.env.THINK || 0);   // THINK: ms you take over each move
const OUT = path.join(__dirname, 'out/town-fight');
let fails = 0;
const check = (ok, w) => { if (!ok) fails++; console.log((ok ? 'ok   ' : 'FAIL ') + w); };
const note = w => console.log('NOTE ' + w);
const GOALS = { first: 1, three: 1, all: 1, rival: 1, bond: 1, trio: 1, champ: 1 };
const save = () => ({ name: 'Tester', coins: 300, partner: 'hana', partners: { hana: { bond: 2, seen: 9 } }, won: 3, beat: { kids: 1, rivals: 1 }, wonWith: { hana: 1 }, goals: GOALS, game: null, played: 3 });
const stat = a => a.length ? `${(Math.min(...a) / 1000).toFixed(2)}–${(Math.max(...a) / 1000).toFixed(2)} s, median ${(a.slice().sort((x, y) => x - y)[a.length >> 1] / 1000).toFixed(2)} s (${a.length})` : 'none';

async function run(b, size) {
  const m = size.match(/^(\d+)x(\d+)$/), opts = m ? { viewport: { width: +m[1], height: +m[2] } } : { ...devices[size] };
  const ctx = await b.newContext({ ...opts, serviceWorkers: 'block' }), p = await ctx.newPage(), tag = size.replace(/\s+/g, '').toLowerCase();
  p.setDefaultTimeout(15000);
  const ev0 = p.evaluate.bind(p); p.evaluate = async (...x) => { for (let t = 0; ; t++) try { return await ev0(...x); } catch (e) { if (t < 4 && /context was destroyed|navigation/i.test(e.message)) { await p.waitForTimeout(800); continue; } throw e; } };
  const errs = [];
  p.on('pageerror', e => { errs.push(e.message); console.log('ERR', e.message); });
  p.on('console', c => { if (c.type() === 'error' && !/Failed to load resource|favicon|script\.google|^\[sync\]/i.test(c.text())) { errs.push(c.text()); console.log('CONSOLE', c.text().slice(0, 200)); } });
  await p.route('**/script.google.com/**', r => r.fulfill({ status: 404, body: '' }));
  for (let t = 0; ; t++) try { await p.goto(BASE + '#/town', { waitUntil: 'load' }); await p.waitForTimeout(1500); break; } catch (e) { if (t > 1) throw e; await p.waitForTimeout(1500); }
  console.log(`--- ${size} (${await p.evaluate(() => innerWidth)}px)`);
  const hideAuth = () => p.evaluate(() => { const m = document.getElementById('authModalBackdrop'); if (m) m.hidden = true; });
  await p.evaluate(([s, f]) => { localStorage.setItem('gt-town', JSON.stringify(s)); localStorage.setItem('gt-username', 'playtest-town'); if (f) localStorage.setItem('gt-fight', '1'); else localStorage.removeItem('gt-fight'); }, [save(), process.env.FIGHT !== '0']);
  const [pairId, place] = (process.env.PAIR || 'office:plaza').split(':');
  await p.goto(BASE + `#/town/${place}`); await p.reload(); await p.waitForTimeout(1000); await hideAuth();
  await p.evaluate(id => TownPlay.start(id), pairId); await p.waitForTimeout(1500); await hideAuth();
  // the page's own log: each move's landing (time, seat), each new line, each new reading
  await p.evaluate(() => {
    window.__L = { moves: [], lines: [], reads: [], clears: [], evs: [] };
    // every reading the partner's lines come from: its events (with their stones) and the groups it saw
    if (!TownPlay.__wrapped) { const of = TownPlay.onFight; TownPlay.onFight = function (g, ev, now) { try { window.__L.evs.push({ n: g.S.moves.length, at: now.n, sz: g.S.size,
      ev: ev.map(e => ({ type: e.type, us: !!e.us, place: e.place, stones: e.stones || [] })), dr: (now.dragons || []).map(d => ({ c: d.color === BLACK ? 'B' : 'W', st: d.status, s: d.stones })) }); } catch (e) {} return of.apply(this, arguments); }; TownPlay.__wrapped = 1; } let n = -1, bub = null, fl = null;
    const R = e => { if (!e) return null; const q = e.getBoundingClientRect(); return { x: q.left, y: q.top, r: q.right, b: q.bottom }; };
    const weak = () => { const fr = TownPlay.reader && TownPlay.reader.last; if (!fr) return null; return { n: fr.n, groups: fr.dragons.filter(d => d.status !== 'safe').map(d => ({ color: d.color === BLACK ? 'B' : 'W', status: d.status, enclosed: !!d.enclosed, size: d.stones.length, where: FightRead.where(d, fr.sz) })) }; };
    window.__LI = setInterval(() => { const g = TownPlay.game; if (!g) return;
      const k = g.S.moves.length; if (k !== n) { window.__L.moves.push([k, performance.now(), k ? g.seat(k - 1) % 4 : -1, g.S.moves[k - 1] || null]); n = k; }
      const B = TownPlay.bubble; if (!B && bub) window.__L.clears.push({ n: k, text: bub.text }); if (B && B !== bub) { const el = document.querySelector('.pt-bubble'); window.__L.lines.push({ n: k, k: B.k, text: B.text, fight: B.fight || null, weak: weak(), box: R(el), board: R(document.querySelector('#root .board-card svg')), card: R(document.querySelector('#root .rv-actions')), vw: innerWidth }); } bub = B;
      const F = TownPlay.fightLog; if (F && F !== fl) window.__L.reads.push({ n: k, at: performance.now(), log: F }); fl = F;
    }, 40); });
  const S = () => p.evaluate(() => { const g = TownPlay.game; return { n: g.S.moves.length, my: g.myTurn && !TownPlay.thinking, phase: g.phase, offer: !!document.querySelector('.pt-say.pt-offer') }; });
  const t0 = Date.now(); let shots = 0, seenLines = 0, q = await S();
  while (q.phase === 'play' && q.n < MAX && Date.now() - t0 < 16 * 60000) {
    if (q.offer) { await p.locator('.pt-say.pt-offer button', { hasText: 'Keep playing' }).click({ force: true }).catch(() => {}); }
    if (q.my) {
      if (THINK) await p.waitForTimeout(THINK);   // (a person's think: the reader's time to catch up)
      await p.evaluate(async () => { const g = TownPlay.game; let mv = null;
        try { const { pol, sz } = await townPolicy(g, { pro: 'kato', kyu: 8 }); const idx = pol.map((v, i) => [v, i]).filter(([v, i]) => i < sz * sz && g.legal(i % sz, Math.floor(i / sz))).sort((a, b) => b[0] - a[0]); if (idx.length && idx[0][0] > 0.002) mv = [idx[0][1] % sz, Math.floor(idx[0][1] / sz)]; } catch (e) {}
        if (!mv) { for (let r = 0; r < 19 && !mv; r++) for (let c = 0; c < 19 && !mv; c++) if (g.legal(c, r)) mv = [c, r]; }
        if (mv && g.S.moves.length < (g.S.size === 9 ? 60 : 230)) TownPlay.move(mv[0], mv[1]); else TownPlay.move(-1, -1); });   // (late on: pass, so the game ends)
      await p.waitForTimeout(150);
    } else await p.waitForTimeout(250);
    const nl = await p.evaluate(() => window.__L.lines.length);
    if (nl > seenLines) { seenLines = nl; if (shots < 8) { await p.screenshot({ path: path.join(OUT, `${tag}-line${++shots}.png`) }); } }
    const q2 = await S(); if (q2.n === q.n && !q2.my && q2.phase === 'play' && Date.now() - t0 > 15 * 60000) break; q = q2;
  }
  const L = await p.evaluate(() => { clearInterval(window.__LI); return window.__L; });
  fs.writeFileSync(path.join(OUT, `${tag}-log.json`), JSON.stringify(L, null, 1));
  note(`the game: ${q.n} moves, phase ${q.phase}, ${((Date.now() - t0) / 60000).toFixed(1)} min; ${L.reads.length} readings, ${L.lines.length} lines`);
  // the pauses
  const gaps = { 1: [], 2: [], 3: [] };
  for (let i = 1; i < L.moves.length; i++) if (L.moves[i][0] === L.moves[i - 1][0] + 1 && gaps[L.moves[i][2]]) gaps[L.moves[i][2]].push(Math.round(L.moves[i][1] - L.moves[i - 1][1]));
  console.log(`     pauses: after you ${stat(gaps[1])}; your partner ${stat(gaps[2])}; after your partner ${stat(gaps[3])}`);
  const med = a => a.slice().sort((x, y) => x - y)[a.length >> 1] || 0, slow = [...gaps[1], ...gaps[2], ...gaps[3]].filter(x => x > 4000);
  check(med(gaps[1]) <= 2000 && med(gaps[2]) <= 2000 && med(gaps[3]) <= 3100, `the pauses as round 5's (medians ${[1, 2, 3].map(s => (med(gaps[s]) / 1000).toFixed(2)).join(' / ')} s against about 1.4 / 1.5 / 2.6)`);
  note(`${slow.length} pauses over 4 s${slow.length ? ` (longest ${(Math.max(...slow) / 1000).toFixed(1)} s)` : ''}`);
  // the readings keep up?
  const lag = L.reads.map(r => { const m2 = /Read at move (\d+)/.exec(r.log); return m2 ? r.n - +m2[1] : null; }).filter(x => x != null);
  if (lag.length) note(`the reader's lag behind the game: median ${med(lag)} moves, worst ${Math.max(...lag)}`);
  // the lines
  const counts = {}; for (const l of L.lines) counts[l.text] = (counts[l.text] || 0) + 1;
  const rep = Object.entries(counts).filter(([, c]) => c > 1);
  for (const l of L.lines) console.log(`     move ${l.n}${l.fight ? ` [${l.fight}]` : ' [talk]'}: "${l.text}"  ·  reader at ${l.weak ? l.weak.n : '–'}: ${l.weak ? l.weak.groups.map(g => `${g.color}${g.size} ${g.status}${g.enclosed ? ' shut-in' : ''} @${g.where}`).join('; ') || 'no weak groups' : 'no reading'}`);
  note(`${L.lines.length} lines, ${L.lines.filter(l => l.fight).length} from the fight; repeated: ${rep.length ? rep.map(([t, c]) => `"${t}" ×${c}`).join(', ') : 'none'}`);
  // how long each line stayed up (moves): until the next line or its clearing
  const shown = L.lines.map((l, i) => { const nx = L.lines[i + 1], cl = L.clears.find(c => c.n >= l.n && c.text === l.text); const end = Math.min(nx ? nx.n : Infinity, cl ? cl.n : Infinity); return { l, moves: end === Infinity ? null : end - l.n }; });
  const talkUp = shown.filter(x => !x.l.fight && x.moves != null), shortTalk = talkUp.filter(x => x.moves < 3);
  console.log(`     each line up for (moves): ${shown.map(x => `${x.l.n}${x.l.fight ? '' : 't'}:${x.moves == null ? 'end' : x.moves}`).join(' ')}`);
  check(!shortTalk.length, `small talk stays up (${talkUp.length ? talkUp.map(x => x.moves).join(', ') : 'none'} moves; under 3: ${shortTalk.length ? shortTalk.map(x => 'move ' + x.l.n).join(', ') : 'none'})`);
  const tf = L.lines.map((l, i) => i && !L.lines[i - 1].fight && l.fight && l.n - L.lines[i - 1].n < 4 ? `${L.lines[i - 1].n}→${l.n} [${l.fight}]` : null).filter(Boolean);
  check(!tf.length, `no small talk then a fight line within 4 moves (${tf.length ? tf.join(', ') : 'none'})`);
  // a death (kill / lost) said once per place every 30 moves (town.js v42)
  const placeOf = t => (/the (top-left corner|top-right corner|bottom-left corner|bottom-right corner|top side|bottom side|left side|right side|centre)/i.exec(t) || [])[1];
  const deaths = L.lines.filter(l => l.fight === 'kill' || l.fight === 'lost').map(l => ({ n: l.n, place: placeOf(l.text), type: l.fight }));
  const again = deaths.filter((d, i) => d.place && deaths.slice(0, i).some(e => e.place === d.place && d.n - e.n < 30));
  check(!again.length, `a death said once per place in 30 moves (${deaths.map(d => `${d.type}@${d.place || '?'} ${d.n}`).join(', ') || 'none'}${again.length ? '; again: ' + again.map(d => `${d.place} ${d.n}`).join(', ') : ''})`);
  // their escape / run / settle said while a weak group of ours (2+ stones) was within 4 points (fight.js v5 drops those)
  const near = (a, b, sz) => a.some(i => b.some(j => Math.max(Math.abs(i % sz - j % sz), Math.abs(Math.floor(i / sz) - Math.floor(j / sz))) <= 4));
  const theirsNear = [];
  for (const l of L.lines.filter(l => ['escaped', 'run', 'settle'].includes(l.fight))) {
    const r = L.evs.filter(e => e.n <= l.n && e.ev.some(x => x.type === l.fight)).pop(); if (!r) continue;
    for (const x of r.ev.filter(x => x.type === l.fight && !x.us)) { const ours = r.dr.filter(d => d.c === 'B' && d.st === 'weak' && d.s.length >= 2 && near(x.stones, d.s, r.sz)); if (ours.length) theirsNear.push(`move ${l.n} ${l.fight}@${x.place} (our weak B${ours[0].s.length} within 4)`); }
  }
  check(!theirsNear.length, `no escape / run / settle of theirs with a weak group of ours within 4 points (${theirsNear.join(', ') || 'none'}; ${L.lines.filter(l => ['escaped', 'run', 'settle'].includes(l.fight)).length} such lines)`);
  // advice in the lines (what to do, rather than a reaction): listed for reading
  const ADVICE = /don't touch|from a distance|don't kill|no need to rush|keep calm|play big|turn to the big points|let's give|one of us should|a quiet move there|keep the pressure|don't let it|don't add a move|let's profit|keep pushing|let's keep it open|count the eyes|find the vital|light, light|don't get heavy|give up a stone|keep it small|took plenty|got the outside|look at our wall/i;
  const adv = L.lines.filter(l => l.fight && ADVICE.test(l.text));
  note(`lines that read as advice or claim a gain: ${adv.length ? adv.map(l => `move ${l.n} "${l.text}"`).join(' | ') : 'none'}`);
  // how rare (town.js v49): a fight line at most one per 20 moves, a big one (lost, kill, race, enclosed, trapped) one per
  // 10, small talk only at the first round and after 24 quiet moves; about 6-10 lines in 200 moves
  const BIG = new Set(['lost', 'kill', 'race', 'enclosed', 'trapped']), gapsBad = [];
  L.lines.forEach((l, i) => { if (!i) return; const prev = L.lines[i - 1], gap = l.n - prev.n;
    if (l.fight && BIG.has(l.fight)) { if (gap < 10) gapsBad.push(`${l.fight} at ${l.n}, ${gap} after the last line`); }
    else if (l.fight) { const pf = L.lines.slice(0, i).filter(x => x.fight).pop(); const gf = pf ? l.n - pf.n : Infinity; if (gf < 20) gapsBad.push(`${l.fight} at ${l.n}, ${gf} after the last fight line`); }
    else if (gap < 24) gapsBad.push(`talk at ${l.n}, ${gap} after the last line`); });
  console.log(`     lines at moves: ${L.lines.map(l => `${l.n}${l.fight ? (BIG.has(l.fight) ? 'B' : 'f') : 't'}`).join(' ')}`);
  check(!gapsBad.length, `the gaps (fight 20, big 10, talk after 24 quiet moves): ${gapsBad.length ? gapsBad.join('; ') : 'all kept'}`);
  check(L.lines.length && !L.lines[0].fight && L.lines[0].n <= 12, `the first round's line (${L.lines[0] ? `move ${L.lines[0].n}: "${L.lines[0].text}"` : 'none'})`);
  if (q.n >= 180) check(L.lines.length >= 5 && L.lines.length <= 12, `about 6-10 lines in ${q.n} moves (${L.lines.length})`);
  const trappedL = L.lines.filter(l => l.fight === 'trapped' || l.fight === 'enclosed' || l.fight === 'safe');
  if (trappedL.length) note(`trapped / enclosed / safe lines: ${trappedL.map(l => `${l.fight} "${l.text}"`).join(' | ')}`);
  const bad = L.lines.filter(l => /\bTheir the\b|\b(?:at|in|from|to) the the\b/i.test(l.text));
  check(!bad.length, `the wording: no "Their the …" (${bad.length ? bad.map(l => `"${l.text}"`).join(', ') : 'none'}; "Their group at": ${L.lines.filter(l => /Their group at/.test(l.text)).length})`);
  const gapsL = L.lines.map((l, i) => i ? l.n - L.lines[i - 1].n : null).filter(x => x != null);
  check(gapsL.every(x => x >= 2), `at most a line a round (the closest two ${gapsL.length ? Math.min(...gapsL) : '–'} moves apart)`);
  const ovl = (a, c) => a && c ? Math.max(0, Math.min(a.r, c.r) - Math.max(a.x, c.x)) * Math.max(0, Math.min(a.b, c.b) - Math.max(a.y, c.y)) : 0;
  const cov = L.lines.filter(l => ovl(l.box, l.board) > 0 || ovl(l.box, l.card) > 0);
  check(!cov.length, `the bubble clear of the board and of the Pass / Resign card (${cov.length ? cov.map(l => `move ${l.n}: ${Math.round(ovl(l.box, l.board))} / ${Math.round(ovl(l.box, l.card))} px²`).join(', ') : 'every line'})`);
  check(!errs.length, `no console or page errors (${errs.length}${errs.length ? ': ' + errs[0].slice(0, 160) : ''})`);
  await p.screenshot({ path: path.join(OUT, `${tag}-end.png`) });
  await ctx.close();
}

(async () => {
  fs.mkdirSync(OUT, { recursive: true });
  const b = await chromium.launch();
  for (const s of SIZES) try { await run(b, s); } catch (e) { fails++; console.log('FAIL ' + s + ': ' + e.message.split('\n')[0]); }
  await b.close();
  console.log(fails ? `town-fight-look: ${fails} failed` : 'town-fight-look: all ok');
  process.exit(fails ? 1 : 0);
})();
