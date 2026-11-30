// Baduk Society on 19x19 (main 6533505f: 19x19 everywhere but the park's 9x9 intro, each character on their own
// pro-style network, aiplay.js OwnPlay), live, at 1280 and on phones:
// 1. layout: the 19x19 board fits the screen (no sideways scroll), its points far enough apart to tap and its stones
//    and last-move mark big enough to read; the partner's bubble and the partner's corner (avatars.js) clear of it.
// 2. pacing: how long each seat takes per move (from its turn to its stone), any "Retry" or stall, and what that makes
//    a whole game (moves seen x the share of seats that are AI, over a usual 19x19 game's length).
// 3. correctness: the park 9x9, the skate park, plaza, club and the Cup 19x19; your moves and the hint marks by tapping
//    the board; "Ask" (a green mark on the 19x19 board) and "Guide" (your partner plays where you tap); two passes, the
//    dead stones marked, the score accepted and the result panel on 19x19.
// PLAYTEST_URL for the live site; PLAYTEST_SIZES (default 1280x800, iPhone 13, Galaxy S8); ROUNDS (default 4 at 1280,
// 2 on phones). Shots: out/town-19/.
const { chromium, devices } = require(require('child_process').execSync('npm root -g').toString().trim() + '/playwright');
const path = require('path'), fs = require('fs');
const BASE = (process.env.PLAYTEST_URL || 'http://localhost:8765') + '/index.html';
const SIZES = (process.env.PLAYTEST_SIZES || '1280x800,iPhone 13,Galaxy S8').split(',').map(s => s.trim());
const OUT = path.join(__dirname, 'out/town-19');
let fails = 0;
const check = (ok, w) => { if (!ok) fails++; console.log((ok ? 'ok   ' : 'FAIL ') + w); };
const note = w => console.log('NOTE ' + w);
const save = (beat, bond = 5) => ({ name: 'Tester', coins: 50, partner: 'hana', partners: { hana: { bond, seen: 9 } }, won: Object.keys(beat).length, beat, wonWith: { hana: 1 }, goals: {}, game: null, played: 3 });
const ALL = { kids: 1, rivals: 1, office: 1, club: 1 };

async function run(b, size) {
  const m = size.match(/^(\d+)x(\d+)$/), opts = m ? { viewport: { width: +m[1], height: +m[2] } } : { ...devices[size] }, touch = !!opts.hasTouch;
  const ctx = await b.newContext({ ...opts, serviceWorkers: 'block' }), p = await ctx.newPage(), tag = size.replace(/\s+/g, '').toLowerCase();
  p.setDefaultTimeout(10000);
  const errs = [];
  p.on('pageerror', e => { errs.push(e.message); console.log('ERR', e.message); });
  p.on('console', msg => { if (msg.type() === 'error' && /town|OwnPlay|onnx|network/i.test(msg.text())) console.log('CONSOLE', msg.text().slice(0, 160)); });
  await p.route('**/script.google.com/**', r => r.fulfill({ status: 404, body: '' }));
  for (let t = 0; ; t++) try { await p.goto(BASE + '#/town', { waitUntil: 'load' }); await p.waitForTimeout(1500); break; } catch (e) { if (t > 1) throw e; await p.waitForTimeout(1500); }
  const W = await p.evaluate(() => innerWidth), H = await p.evaluate(() => innerHeight);
  console.log(`--- ${size} (${W}x${H})`);
  const start = async (st, pair) => { await p.evaluate(s => localStorage.setItem('gt-town', JSON.stringify(s)), st); await p.goto(BASE + '#/town'); await p.waitForTimeout(800);
    await p.evaluate(() => { const m = document.getElementById('authModalBackdrop'); if (m) m.hidden = true; });
    await p.evaluate(id => TownPlay.start(id), pair); await p.waitForTimeout(1500); };
  // the board's geometry: its 19 (or 9) lines each way, from the svg's own lines, in screen pixels
  const geo = () => p.evaluate(() => {
    const svg = document.querySelector('#root .board-card svg'); if (!svg) return null;
    svg.scrollIntoView({ block: 'center' });
    const M = svg.getScreenCTM(), pt = (x, y) => { const q = svg.createSVGPoint(); q.x = x; q.y = y; const s = q.matrixTransform(M); return [s.x, s.y]; };
    const ls = [...svg.querySelectorAll('line')].map(l => [+l.getAttribute('x1'), +l.getAttribute('y1'), +l.getAttribute('x2'), +l.getAttribute('y2')]);
    const xs = [...new Set(ls.filter(l => l[0] === l[2]).map(l => l[0]))].sort((a, b) => a - b), ys = [...new Set(ls.filter(l => l[1] === l[3]).map(l => l[1]))].sort((a, b) => a - b);
    const R = svg.getBoundingClientRect(), a = pt(xs[0], ys[0]), z = pt(xs[xs.length - 1], ys[ys.length - 1]);
    return { n: xs.length, nx: xs.length, ny: ys.length, x0: a[0], y0: a[1], step: (z[0] - a[0]) / (xs.length - 1), box: { x: R.left, y: R.top, r: R.right, b: R.bottom, w: R.width, h: R.height }, sx: document.documentElement.scrollWidth > innerWidth + 1, vw: innerWidth, vh: innerHeight }; });
  // the board settled before a tap: the partner's column (.avatar-stage) in (it comes after the first paint and moves the
  // board: the 13-for-16 miss at 1280), and the board's place the same three frames running
  const settled = async () => { await p.waitForFunction(() => typeof TownPlay !== 'undefined' && (innerWidth <= 700 || document.querySelector('.avatar-stage')), null, { timeout: 8000 }).catch(() => {});
    await p.evaluate(() => new Promise(res => { const svg = () => { const e = document.querySelector('#root .board-card svg'); if (!e) return ''; const q = e.getBoundingClientRect(); return [q.left, q.top, q.width].map(Math.round).join(); };
      let last = svg(), same = 0, n = 0; const f = () => { const now = svg(); same = now === last && now ? same + 1 : 0; last = now; if (same >= 3 || ++n > 120) res(); else requestAnimationFrame(f); }; requestAnimationFrame(f); })); };
  const tapPoint = async (c, r) => { await settled(); const G = await geo(); const x = G.x0 + c * G.step, y = G.y0 + r * G.step; if (touch) await p.touchscreen.tap(x, y); else await p.mouse.click(x, y); await p.waitForTimeout(250);
    if (await p.evaluate(() => !!document.querySelector('#root .board-card svg [class*=ghost], #root .board-card svg .ghost'))) { if (touch) await p.touchscreen.tap(x, y); else await p.mouse.click(x, y); } };
  const myFree = () => p.evaluate(() => { const g = TownPlay.game; for (const [c, r] of [[3, 3], [15, 15], [15, 3], [3, 15], [9, 9], [9, 3], [3, 9], [15, 9], [9, 15], [5, 5], [13, 13], [13, 5], [5, 13], [2, 2], [16, 16], [16, 2], [2, 16]]) if (c < g.S.size && r < g.S.size && g.legal(c, r)) return [c, r]; return null; });
  const st0 = () => p.evaluate(() => { const g = TownPlay.game; return { n: g.S.moves.length, seat: g.seat(g.S.moves.length), my: g.myTurn, phase: g.phase, retry: !![...document.querySelectorAll('#root button')].find(b => /^Retry$/.test(b.textContent.trim())), status: (document.querySelector('.pt-status') || {}).textContent || '' }; });

  // 3a. the sizes
  const sizes = {};
  for (const [id, st] of [['kids', save({})], ['rivals', save({ kids: 1 })], ['office', save({ kids: 1, rivals: 1 })], ['club', save({ kids: 1, rivals: 1, office: 1 })], ['cup1', save(ALL)], ['rival1', save({ kids: 1, rivals: 1 })]]) {
    await start(st, id); const G = await geo(); sizes[id] = [await p.evaluate(() => TownPlay.game.S.size), G && G.n];
  }
  check(sizes.kids[0] === 9 && sizes.kids[1] === 9 && ['rivals', 'office', 'club', 'cup1', 'rival1'].every(k => sizes[k][0] === 19 && sizes[k][1] === 19), `the park 9x9, the rest 19x19 (${Object.entries(sizes).map(([k, v]) => `${k} ${v[0]} (${v[1]} lines)`).join(', ')})`);

  // 1. layout, on the office pair's 19x19 board, after a few moves
  await start(save({ kids: 1, rivals: 1 }), 'office');
  let G = await geo();
  check(G && !G.sx && G.box.x >= -1 && G.box.r <= W + 1 && G.box.h <= H, `the 19x19 board fits the screen (${G && Math.round(G.box.w)}x${G && Math.round(G.box.h)} on ${W}x${H}${G && G.sx ? ', sideways scroll' : ''})`);
  const step = G.step;
  (step >= 14 ? check : note)(step >= 14, `points ${step.toFixed(1)} px apart${step < 14 ? ' (under 14 px: a fingertip covers neighbours; the board\'s tap preview has to carry it)' : ''}`);
  // pacing: your move by tapping the board, then each seat's time to its stone
  const ROUNDS = +(process.env.ROUNDS || (touch ? 2 : 4));
  const times = { 1: [], 2: [], 3: [] }; let stalls = 0, retries = 0, flashes = 0, tapped = 0, retrySince = 0;
  for (let round = 0; round < ROUNDS; round++) {
    let q = await st0();
    for (let i = 0; i < 100 && !q.my && q.phase === 'play'; i++) { await p.waitForTimeout(200); q = await st0(); }
    if (!q.my) { stalls++; break; }
    const spot = await myFree(), n0 = q.n;
    await tapPoint(spot[0], spot[1]);
    for (let i = 0; i < 10 && (await st0()).n === n0; i++) await p.waitForTimeout(150);
    if ((await st0()).n > n0) tapped++;
    else { await p.evaluate(s => TownPlay.move(s[0], s[1]), spot); note(`round ${round + 1}: a tap at ${spot} didn't play; played by code`); }
    // the three others, timed
    let t = Date.now(), seen = (await st0()).n;
    for (let i = 0; i < 600; i++) {
      await p.waitForTimeout(100); q = await st0();
      if (q.retry) { if (!retrySince) { retrySince = Date.now(); flashes++; } else if (Date.now() - retrySince > 2000) { retries++; retrySince = Date.now() + 1e9; } } else retrySince = 0;   // (a Retry that stays up 2 s: a stall; shorter, a flash between seats)
      if (q.n > seen) { const seat = (seen) % 4; if (seat) times[seat].push(Date.now() - t); t = Date.now(); seen = q.n; }
      if (q.my || q.phase !== 'play') break;
      if (Date.now() - t > 30000) { stalls++; note(`a stall: seat ${q.seat} for 30 s ("${q.status}")`); break; }
    }
  }
  const avg = a => a.length ? a.reduce((s, x) => s + x, 0) / a.length / 1000 : NaN, mx = a => a.length ? Math.max(...a) / 1000 : NaN;
  const names = await p.evaluate(() => { const P = TownPlay.game.S.pair; return [null, P.a.name, P.partner.name, P.b.name]; });
  console.log(`  pacing (${ROUNDS} rounds): ${[1, 2, 3].map(s => `${names[s]} ${avg(times[s]).toFixed(1)} s avg, ${mx(times[s]).toFixed(1)} s max (${times[s].length})`).join('; ')}`);
  const per = avg([...times[1], ...times[2], ...times[3]]);
  check(!stalls && !retries && per < 6, `the AI seats move without stalls or a lasting "Retry" (${per.toFixed(1)} s a move on average; stalls ${stalls}, Retry up over 2 s ${retries} times)`);
  check(!flashes, `no "Retry" flashing up between seats (${flashes} in ${ROUNDS} rounds)`);
  if (flashes) note(`"Retry" flashed up ${flashes} times between seats in ${ROUNDS} rounds (shown while no seat is thinking: town.js retry = !P.thinking && !myTurn, between one seat's finally and the next seat's start)`);
  check(tapped === ROUNDS, `your moves by tapping the 19x19 board (${tapped} of ${ROUNDS})`);
  note(`a 19x19 game of about 240 moves has about 180 AI moves: about ${Math.round(per * 180 / 60)} min of AI time, plus your 60 moves`);
  G = await geo();
  const look = await p.evaluate(() => { const svg = document.querySelector('#root .board-card svg'), r = e => { const R = e.getBoundingClientRect(); return { x: R.left, y: R.top, r: R.right, b: R.bottom, w: R.width, h: R.height }; };
    const stones = [...svg.querySelectorAll('circle')].filter(c => /url\(|#000|#fff|black|white|rgb\(0, 0, 0\)|rgb\(255, 255, 255\)/i.test(c.getAttribute('fill') || getComputedStyle(c).fill) && +c.getAttribute('r') > 0).map(c => r(c).w);
    const mark = [...svg.querySelectorAll('circle, rect, path, polygon')].filter(e => /last|mark/i.test(e.getAttribute('class') || '') || (e.tagName === 'circle' && (e.getAttribute('fill') === 'none' || e.getAttribute('fill') === 'transparent') && e.getAttribute('stroke'))).map(e => ({ w: r(e).w, cls: e.getAttribute('class') || e.tagName }));
    const bub = document.querySelector('.pt-bubble'), lead = document.querySelector('.avatar-fixed:not([hidden]) .avatar-lead');
    return { stone: stones.length ? Math.max(...stones) : 0, nStones: stones.length, mark: mark.length ? Math.max(...mark.map(x => x.w)) : 0, markWhat: mark.map(x => x.cls).slice(0, 2), bub: bub ? r(bub) : null, lead: lead ? r(lead) : null }; });
  check(look.stone >= 10, `stones readable: ${look.stone.toFixed(1)} px across (${look.nStones} on the board)`);
  (look.mark >= 5 ? check : note)(look.mark >= 5, `the last-move mark: ${look.mark.toFixed(1)} px (${look.markWhat.join(', ') || 'not found'})`);
  const ov = (a, c) => a && c ? Math.max(0, Math.min(a.r, c.r) - Math.max(a.x, c.x)) * Math.max(0, Math.min(a.b, c.b) - Math.max(a.y, c.y)) : 0;
  const bOv = ov(look.bub, G.box), lOv = ov(look.lead, G.box);
  check(!bOv, `the partner's bubble clear of the board (${look.bub ? Math.round(bOv) + ' px²' : 'no bubble at this moment'})`);
  (lOv ? note : check)(!lOv, `the partner's corner (avatar) over the board: ${Math.round(lOv)} px² (${look.lead ? Math.round(look.lead.w) + 'x' + Math.round(look.lead.h) : 'not shown'}, board in the middle of the screen)`);
  await p.screenshot({ path: path.join(OUT, `${tag}-19-board.png`) });

  // 3b. Ask and Guide on 19x19, by tapping
  await start(save({ kids: 1, rivals: 1 }, 5), 'office');
  const askBtn = p.locator('.pt-hints button', { hasText: 'Ask Hana' });
  if (touch) await askBtn.tap(); else await askBtn.click();
  for (let i = 0; i < 60 && !(await p.locator('circle.pt-hint').count()); i++) await p.waitForTimeout(250);
  const hint = await p.evaluate(() => { const h0 = TownPlay.game.S.hint, c = document.querySelector('circle.pt-hint'); return h0 && c ? { idx: h0.idx, w: c.getBoundingClientRect().width } : null; });
  check(!!hint, `"Ask Hana" on 19x19: a green mark (${hint ? `at ${hint.idx % 19},${Math.floor(hint.idx / 19)}, ${hint.w.toFixed(1)} px` : 'none'})`);
  if (hint) { const n0 = (await st0()).n; await tapPoint(hint.idx % 19, Math.floor(hint.idx / 19)); for (let i = 0; i < 10 && (await st0()).n === n0; i++) await p.waitForTimeout(150);
    const mv = await p.evaluate(() => TownPlay.game.S.moves[0]); check(mv && mv[0] === hint.idx % 19 && mv[1] === Math.floor(hint.idx / 19), `a tap on the mark plays it (${JSON.stringify(mv)})`); }
  const gBtn = p.locator('.pt-hints button', { hasText: 'Guide Hana' });
  if (touch) await gBtn.tap(); else await gBtn.click();
  let q = await st0();
  for (let i = 0; i < 150 && !(q.my && q.seat === 2); i++) { await p.waitForTimeout(200); q = await st0(); }
  check(q.seat === 2 && /Tap where Hana should play/.test(q.status), `"Guide": on Hana's turn the game waits for your tap ("${q.status}")`);
  const gs = await myFree(), n1 = q.n; await tapPoint(gs[0], gs[1]); for (let i = 0; i < 10 && (await st0()).n === n1; i++) await p.waitForTimeout(150);
  const mv2 = await p.evaluate(k => TownPlay.game.S.moves[k], n1);
  check(mv2 && mv2[0] === gs[0] && mv2[1] === gs[1], `Hana plays where you tapped on the 19x19 board (${JSON.stringify(mv2)})`);

  // 3c. two passes, the dead stones, the score accepted, the result panel on 19x19
  await start(save({ kids: 1, rivals: 1 }), 'office');
  for (let k = 0; k < 2; k++) { let s = await st0(); for (let i = 0; i < 150 && !s.my; i++) { await p.waitForTimeout(200); s = await st0(); } await p.evaluate(s2 => TownPlay.move(s2[0], s2[1]), await myFree()); }
  await p.evaluate(() => { TownPlay.play(-1, -1); TownPlay.play(-1, -1); });   // (two passes in a row: theirs and yours, as the seats would)
  for (let i = 0; i < 60 && !(await p.evaluate(() => /Dead stones marked|No dead stones|Mark the dead/.test((document.querySelector('.pt-status') || {}).textContent || ''))); i++) await p.waitForTimeout(250);
  const sr = await p.evaluate(() => ({ phase: TownPlay.game.phase, status: (document.querySelector('.pt-status') || {}).textContent || '', btns: [...document.querySelectorAll('#root button')].map(b => b.textContent.trim()).filter(t => /accept|resume|continue/i.test(t)) }));
  check(sr.phase === 'stone removal' && /dead stones|accept/i.test(sr.status), `two passes: the dead stones marked ("${sr.status}"; ${sr.btns.join(', ')})`);
  const acc = p.locator('#root button', { hasText: /Accept/i }).first();
  if (await acc.count()) { if (touch) await acc.tap(); else await acc.click(); } else await p.evaluate(() => TownPlay.acceptScore());
  await p.waitForTimeout(1200);
  const res = await p.evaluate(() => { const e = document.querySelector('.pt-result'); return { phase: TownPlay.game.phase, result: TownPlay.game.S.result, head: e ? (e.querySelector('.pt-res-head') || {}).textContent : '', text: e ? e.innerText.replace(/\s+/g, ' ').slice(0, 200) : '' }; });
  const short = (res.result || {}).winner === 2 && (await p.evaluate(() => TownPlay.game.S.moves.length)) < 60;
  check(res.phase === 'finished' && /^[BW]\+\d/.test((res.result || {}).text || '') && /You (won|lost) · [BW]\+/.test(res.head) && (!short || (/Too short to count/.test(res.text) && !/Resigned|resign/.test(res.text))),
    `the score accepted: the result panel on 19x19 reads the score${short ? ', and "Too short to count" for a game under 60 moves' : ''} ("${res.head}"; ${res.text.slice(0, 140)})`);
  await p.screenshot({ path: path.join(OUT, `${tag}-19-result.png`) });
  // a real early resign (the Resign button, at move 0): still "Resigned"
  await start(save({ kids: 1, rivals: 1 }), 'office');
  await p.evaluate(() => { const m = document.getElementById('authModalBackdrop'); if (m) m.hidden = true; });   // (the site's username prompt, on a save with no username)
  let dialog = '';
  p.once('dialog', d => { dialog = `${d.type()}: ${d.message()}`; d.accept(); });   // (Resign asks first; a player says yes)
  const rb = p.locator('#root button', { hasText: /^Resign$/ }).first();
  if (touch) await rb.tap(); else await rb.click(); await p.waitForTimeout(500);
  const conf = p.locator('button', { hasText: /^(Resign|Yes|OK|Confirm)/ }).filter({ visible: true });
  if (await p.evaluate(() => TownPlay.game.phase) !== 'finished' && await conf.count()) { await conf.last().click().catch(() => {}); await p.waitForTimeout(600); }
  const rr = await p.evaluate(() => { const e = document.querySelector('.pt-result'); return { how: (TownPlay.game.S.result || {}).how, head: e ? (e.querySelector('.pt-res-head') || {}).textContent : '', text: e ? e.innerText.replace(/\s+/g, ' ').slice(0, 160) : '' }; });
  if (dialog) note(`Resign asked first: "${dialog}"`);
  check(rr.how === 'resignation' && rr.head === 'Resigned' && /No coins or bond for an early resign/.test(rr.text), `a real early resign still reads "Resigned" ("${rr.head}"; ${rr.text.slice(0, 120)})`);
  await p.screenshot({ path: path.join(OUT, `${tag}-19-resign.png`) });
  check(!errs.length, `no page errors (${errs.length})`);
  await ctx.close();
}
(async () => {
  fs.mkdirSync(OUT, { recursive: true });
  const b = await chromium.launch();
  for (const s of SIZES) { try { await run(b, s); } catch (e) { fails++; console.log(`FAIL ${s}: ${e.message.split('\n')[0]}`); } }
  await b.close();
  console.log(fails ? `town-19-look: ${fails} failed` : 'town-19-look: all ok');
})();
