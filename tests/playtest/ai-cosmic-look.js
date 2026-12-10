// Cosmic, the influence AI (main 065927a5: aiplay.js v43), live, as a player, at 1280 and on a phone: the lobby's
// .ai-cosmic section; the handicap stones for 2-9 (where, who moves first, the komi); a full game per size started from
// the section (even at 1280, 4 stones on the phone; STONES overrides), your moves tapped on the board, chosen by
// KataGo's own network (one look, no search: a steady amateur dan); Cosmic's time per move; a reload mid-game; passes,
// the dead stones marked, the score accepted; how its stones sit (the line of each, its opening against yours); nothing
// wider than the phone; no page errors; as before, an avatar game and the Play tab.
// PLAYTEST_URL for the live site; PLAYTEST_SIZES (default 1280x800, iPhone 13); MAXMOVES (default 330). Shots: reports/cosmic/.
const { chromium, devices } = require(require('child_process').execSync('npm root -g').toString().trim() + '/playwright');
const path = require('path'), fs = require('fs');
const BASE = (process.env.PLAYTEST_URL || 'http://localhost:8765') + '/index.html';
const SIZES = (process.env.PLAYTEST_SIZES || '1280x800,iPhone 13').split(',').map(s => s.trim());
const MAXMOVES = +(process.env.MAXMOVES || 330);
const OUT = path.join(__dirname, '../../reports/cosmic'); fs.mkdirSync(OUT, { recursive: true });
let fails = 0;
const check = (ok, w) => { if (!ok) fails++; console.log((ok ? 'ok   ' : 'FAIL ') + w); };
const note = w => console.log('NOTE ' + w);
const COL = 'ABCDEFGHJKLMNOPQRST';
const name = ([c, r]) => c < 0 ? 'pass' : COL[c] + (19 - r);

async function run(b, size, stones) {
  const m = size.match(/^(\d+)x(\d+)$/), opts = m ? { viewport: { width: +m[1], height: +m[2] } } : { ...devices[size] }, touch = !!opts.hasTouch;
  const ctx = await b.newContext({ ...opts, serviceWorkers: 'block' }), p = await ctx.newPage(), tag = size.replace(/\s+/g, '').toLowerCase();
  p.setDefaultTimeout(20000);
  const ev0 = p.evaluate.bind(p); p.evaluate = async (...x) => { for (let t = 0; ; t++) try { return await ev0(...x); } catch (e) { if (t < 8 && /context was destroyed|navigation|is not defined/i.test(e.message)) { await p.waitForTimeout(800); continue; } throw e; } };
  const errs = [];
  p.on('pageerror', e => { errs.push(e.message); console.log('ERR', e.message); });
  p.on('console', c => { if (c.type() === 'error' && !/Failed to load resource|favicon|script\.google|^\[sync\]/i.test(c.text())) { errs.push(c.text()); console.log('CONSOLE', c.text().slice(0, 200)); } });
  p.on('dialog', d => d.accept());
  await p.route('**/script.google.com/**', r => r.fulfill({ status: 404, body: '' }));
  const ready = async () => { for (let t = 0; t < 30; t++) { try { await p.waitForFunction(() => typeof AIPlay !== 'undefined' && typeof Engine !== 'undefined' && document.readyState === 'complete', null, { timeout: 5000 }); await p.waitForTimeout(400); return; } catch (e) { await p.waitForTimeout(500); } } };
  const hide = () => p.evaluate(() => { const m = document.getElementById('authModalBackdrop'); if (m) m.hidden = true; });
  const tap = async loc => { if (touch) await loc.tap(); else await loc.click(); };
  for (let t = 0; ; t++) try { await p.goto(BASE + '#/play', { waitUntil: 'load' }); await ready(); break; } catch (e) { if (t > 1) throw e; await p.waitForTimeout(1500); }
  await p.evaluate(() => { localStorage.setItem('gt-username', 'playtest-cosmic'); });
  console.log(`--- ${size} (${await p.evaluate(() => innerWidth)}px), ${stones ? stones + ' stones' : 'even'}`);
  const wide = async where => { const r = await p.evaluate(() => { const W = innerWidth, out = []; for (const e of document.querySelectorAll('#root *')) { const b = e.getBoundingClientRect(); if (b.width && b.right > W + 1 && getComputedStyle(e).visibility !== 'hidden') out.push(`${e.tagName.toLowerCase()}.${[...e.classList].join('.')} ${Math.round(b.right)}`); } return { sw: document.documentElement.scrollWidth, W, out: out.slice(0, 4) }; });
    check(r.sw <= r.W + 1 && !r.out.length, `${where}: nothing wider than the screen (page ${r.sw}/${r.W}px${r.out.length ? '; ' + r.out.join(', ') : ''})`); };

  // 1. the lobby's section
  await hide();
  const sec = await p.evaluate(() => { const s = document.querySelector('.ai-cosmic'); return s && { text: s.innerText.replace(/\s+/g, ' ').slice(0, 220), opts: [...s.querySelectorAll('select option')].map(o => o.textContent), btn: [...s.querySelectorAll('button')].map(b => b.textContent) }; });
  check(sec && sec.btn.some(t => /Play Cosmic|Resume vs Cosmic/.test(t)), `the AI lobby's Cosmic section: "${sec && sec.text}"; ${sec && sec.opts.join(' / ')}; buttons ${sec && sec.btn.join(', ')}`);
  await wide('the Play tab');

  // 2. the handicap stones (each from the section's own call), before the game proper
  const STD = { 2: 'D4 Q16', 3: 'D4 Q16 Q4', 4: 'D16 D4 Q16 Q4', 5: 'D16 D4 K10 Q16 Q4', 6: 'D10 D16 D4 Q10 Q16 Q4', 9: 'D10 D16 D4 K10 K16 K4 Q10 Q16 Q4' };
  if (!stones || process.env.ALLSETUPS) for (const n of [2, 3, 4, 5, 6, 9]) {
    const s = await p.evaluate(n => { AIPlay.startLevel({ level: 'cosmic', stones: n }); const g = AIPlay.game, gr = g.replay().grid; const bl = [];
      for (let r = 0; r < 19; r++) for (let c = 0; c < 19; c++) if (gr[r][c] === BLACK) bl.push([c, r]);
      return { bl, me: g.myColor === BLACK ? 'B' : 'W', first: g.colorOf(0) === WHITE ? 'W' : 'B', komi: g.S.komi, hash: location.hash }; }, n);
    const got = s.bl.map(name).sort().join(' ');
    check(got === STD[n] && s.me === 'B' && s.first === 'W' && s.komi === 0.5, `${n} stones: ${got} (you ${s.me}, ${s.first} moves first, komi ${s.komi}, ${s.hash})`);
  }
  // even: colours by lot over a few starts
  if (!stones) { const cols = []; for (let i = 0; i < 8; i++) cols.push(await p.evaluate(() => { AIPlay.startLevel({ level: 'cosmic', stones: 0 }); return (AIPlay.game.myColor === BLACK ? 'B' : 'W') + AIPlay.game.S.komi; }));
    check(cols.some(c => c[0] === 'B') && cols.some(c => c[0] === 'W') && cols.every(c => c.slice(1) === '7.5' || c.slice(1) === '6.5'), `an even game: your colour by lot (${cols.join(' ')}), komi ${cols[0].slice(1)}`); }

  // 3. the game proper, from the section: the stones chosen, Play Cosmic (or New game instead)
  await p.evaluate(() => { try { const k = Object.keys(localStorage).filter(k => /ai/.test(k)); return k; } catch (e) { return []; } });
  await p.goto(BASE + '#/play'); await p.waitForTimeout(1200); await hide();
  await p.locator('.ai-cosmic select').selectOption(String(stones));
  const pb = p.locator('.ai-cosmic button', { hasText: /Play Cosmic|New game instead/ }).first();
  await tap(pb); await p.waitForTimeout(1500);
  const g0 = await p.evaluate(() => ({ hash: location.hash, me: AIPlay.game.myColor, setup: (AIPlay.game.S.setup || []).length, komi: AIPlay.game.S.komi, title: AIPlay.game.title }));
  check(g0.hash === '#/ai/cosmic' && g0.setup === (stones >= 2 ? stones : 0), `the section starts the game: ${g0.hash}, "${g0.title}", you ${g0.me === 1 ? 'Black' : 'White'}, ${g0.setup} stones, komi ${g0.komi}`);
  const me = g0.me;

  const tapPoint = async (c, r) => { const pt = await p.evaluate(([c, r]) => { const svg = [...document.querySelectorAll('#root svg')].sort((a, b) => b.querySelectorAll('line').length - a.querySelectorAll('line').length)[0]; svg.scrollIntoView({ block: 'center' }); const ls = [...svg.querySelectorAll('line')];
      const xs = [...new Set(ls.filter(l => l.getAttribute('x1') === l.getAttribute('x2')).map(l => +l.getAttribute('x1')))].sort((a, b) => a - b), ys = [...new Set(ls.filter(l => l.getAttribute('y1') === l.getAttribute('y2')).map(l => +l.getAttribute('y1')))].sort((a, b) => a - b);
      const N = xs.length, M = svg.getScreenCTM(), q = svg.createSVGPoint(); q.x = xs[0] + (xs[N - 1] - xs[0]) * c / (N - 1); q.y = ys[0] + (ys[N - 1] - ys[0]) * r / (N - 1); const s = q.matrixTransform(M); return [s.x, s.y]; }, [c, r]);
    if (touch) { await p.touchscreen.tap(pt[0], pt[1]); await p.waitForTimeout(250); if (await p.evaluate(() => !!AIPlay.game.pending)) await p.touchscreen.tap(pt[0], pt[1]); } else await p.mouse.click(pt[0], pt[1]);
    await p.waitForTimeout(200); };
  const G = () => p.evaluate(() => { const g = AIPlay.game; return { n: g.S.moves.length, phase: g.S.phase, my: g.myTurn && !AIPlay.thinking, thinking: !!AIPlay.thinking, last: g.S.moves[g.S.moves.length - 1] || null, status: AIPlay.status, loss: g.S.cosmicLoss || 0, result: g.S.result || null }; });
  // your move: KataGo's network, one look
  const choose = () => p.evaluate(async () => { const g = AIPlay.game, sz = g.S.size, grid = g.replay().grid, me = g.myColor;
    const board = gridToBoardState(grid).slice(0, sz).map(row => row.slice(0, sz));
    const hist = g.S.moves.slice(-6).map(([c, r], i, arr) => ({ x: c >= 0 ? c : -1, y: c >= 0 ? r : -1, player: g.colorOf(g.S.moves.length - arr.length + i) === WHITE ? 'white' : 'black' }));
    const a = await Engine.analyze({ board, currentPlayer: me === BLACK ? 'black' : 'white', moveHistory: hist, komi: g.S.komi, rules: 'chinese', visits: 1, topK: 1, ownershipMode: 'none', analysisPvLen: 1, reuseTree: false });
    const pol = a.policy || [], passP = pol[sz * sz] || 0; let best = -1, bp = -1;
    for (let i = 0; i < sz * sz; i++) if (pol[i] > bp && g.legal(i % sz, Math.floor(i / sz))) { bp = pol[i]; best = i; }
    const lastPass = g.S.moves.length && g.S.moves[g.S.moves.length - 1][0] < 0;
    if (best < 0 || passP >= bp || (lastPass && bp < 0.05 && passP > 0.02)) return { pass: true, bp, passP };
    return { c: best % sz, r: Math.floor(best / sz), bp, passP }; });

  const times = [], cos = [], mine = []; const afterPass = [], ownPass = []; let reloaded = false, midPass = false, shot = false, t0 = Date.now(), n0 = (await G()).n, slow = [];
  let q = await G(), stuck = 0;
  while (q.phase === 'play' && q.n < MAXMOVES) {
    // Cosmic's turn: time it
    if (!q.my) {
      const tA = Date.now(), nA = q.n;
      let said = '';
      for (let i = 0; i < 1200; i++) { q = await G(); if (/counting/i.test(q.status) && !said) said = q.status; const shown = await p.evaluate(() => /Cosmic is counting/i.test(document.querySelector('#root').innerText)); if (shown && !said.includes('(on the page)')) said += ' (on the page)'; if (q.n > nA || q.phase !== 'play' || q.my) break; await p.waitForTimeout(100); }
      if (q.n > nA) { const dt = (Date.now() - tA) / 1000; times.push(dt); const prevPass = await p.evaluate(n => { const m = AIPlay.game.S.moves; return !!(m[n - 1] && m[n - 1][0] < 0); }, nA); if (prevPass) afterPass.push(`${nA + 1}: ${q.last && q.last[0] < 0 ? 'pass' : name(q.last)} ${dt.toFixed(1)} s${said ? `, "${said}"` : ', no counting status'}`); else if (q.last && q.last[0] < 0) ownPass.push(nA + 1); if (dt > 20) slow.push(`move ${q.n}: ${dt.toFixed(1)} s`); cos.push({ k: q.n, mv: q.last }); }
      else if (q.phase === 'play' && !q.my) { check(false, `Cosmic answers within 120 s (move ${q.n + 1}: "${q.status}")`); break; }
      continue;
    }
    // a reload mid-game (move 60 or so, your turn)
    if (!reloaded && q.n >= 60) { reloaded = true; const before = await p.evaluate(() => JSON.stringify(AIPlay.game.S.moves));
      await p.reload(); await ready(); await hide(); await p.waitForTimeout(1000);
      for (let i = 0; i < 40 && !(await p.evaluate(() => !!(AIPlay.game && AIPlay.game.myTurn))); i++) await p.waitForTimeout(250);
      const after = await p.evaluate(() => ({ mv: JSON.stringify(AIPlay.game.S.moves), hash: location.hash, my: AIPlay.game.myTurn, cur: AIPlay.cur }));
      check(after.mv === before && after.my && after.hash === '#/ai/cosmic', `a reload at move ${q.n}: the same ${JSON.parse(before).length} moves, your turn, ${after.hash}`);
      // and from the lobby: Resume vs Cosmic
      await p.goto(BASE + '#/play'); await p.waitForTimeout(1200); await hide();
      const rb = p.locator('.ai-cosmic button', { hasText: 'Resume vs Cosmic' });
      const rt = await rb.count() ? await rb.innerText() : '';
      check(new RegExp(`move ${q.n + 1}`).test(rt), `  the lobby offers "${rt}"`);
      if (await rb.count()) await tap(rb); else await p.goto(BASE + '#/ai/cosmic');
      await p.waitForTimeout(1200); q = await G(); continue; }
    if (!shot && q.n >= 40) { shot = true; await p.screenshot({ path: `${OUT}/${tag}-game.png` }); await wide('the game'); }
    // a pass in the middle game (move 100 or so, play still on the board): Cosmic should play on
    if (!midPass && q.n >= 100) { midPass = true; const nP = q.n; await tap(p.locator('button', { hasText: /^Pass$/ }).first());
      const tP = Date.now(); let midSaid = '';
      for (let i = 0; i < 600; i++) { q = await G(); if (/counting/i.test(q.status)) midSaid = q.status; if (q.n >= nP + 2 || q.phase !== 'play') break; await p.waitForTimeout(100); }
      note(`your mid-game pass: Cosmic replied in ${((Date.now() - tP) / 1000).toFixed(1)} s${midSaid ? ` ("${midSaid}" shown)` : ', no counting status'}`);
      const rep = await p.evaluate(n => AIPlay.game.S.moves[n + 1] || null, nP);
      check(q.phase === 'play' && rep && rep[0] >= 0, `your pass at move ${nP + 1}, play still on: Cosmic plays on (${rep ? name(rep) : 'nothing'}; phase ${q.phase})`);
      mine.push({ k: nP + 1, mv: [-1, -1] }); continue; }
    const ch = await choose();
    const nB = q.n;
    if (ch.pass) { await tap(p.locator('.rv-actions button, button', { hasText: /^Pass$/ }).first()); mine.push({ k: nB + 1, mv: [-1, -1] }); }
    else { await tapPoint(ch.c, ch.r); mine.push({ k: nB + 1, mv: [ch.c, ch.r] }); }
    for (let i = 0; i < 20; i++) { q = await G(); if (q.n > nB || q.phase !== 'play') break; await p.waitForTimeout(150); }
    if (q.n === nB && q.phase === 'play') { if (++stuck > 3) { check(false, `your tap at ${ch.pass ? 'pass' : name([ch.c, ch.r])} played (move ${nB + 1})`); break; } } else stuck = 0;
  }
  const mins = ((Date.now() - t0) / 60000).toFixed(1);
  const srt = times.slice().sort((a, b) => a - b), med = srt[Math.floor(srt.length / 2)] || 0, max = srt[srt.length - 1] || 0, avg = times.reduce((a, x) => a + x, 0) / (times.length || 1);
  note(`Cosmic's time per move (${times.length} moves, the pause of 1-2.5 s included): median ${med.toFixed(1)} s, mean ${avg.toFixed(1)} s, max ${max.toFixed(1)} s; the game ${mins} min${slow.length ? '; over 20 s: ' + slow.slice(0, 5).join(', ') : ''}`);
  note(`Cosmic's answers to your passes (move: reply, time): ${afterPass.join(' | ') || 'none'}`);
  check(!ownPass.length, `Cosmic never passes unless you just passed${ownPass.length ? ` (it did at ${ownPass.join(', ')})` : ''}`);
  check(max < 30, `Cosmic's slowest move under 30 s (${max.toFixed(1)} s)`);

  // 4. the end: passes, the dead stones, the score
  q = await G();
  check(q.phase === 'stone removal' || q.phase === 'finished', `the game ends (${q.result ? q.result.how : 'by passes'})  at move ${q.n} (phase ${q.phase}; the last moves ${(await p.evaluate(() => AIPlay.game.S.moves.slice(-4).map(m => m[0] < 0 ? 'pass' : m.join(',')).join(' ')))})`);
  if (q.phase === 'stone removal') {
    for (let i = 0; i < 60 && !/marked|No dead|Mark the dead/.test((await G()).status); i++) await p.waitForTimeout(500);
    const sr = await p.evaluate(() => ({ status: AIPlay.status, removed: AIPlay.game.S.removed.length, msg: (document.querySelector('#root .status, #root .meta-sub') || {}).textContent, score: AIPlay.game.score ? AIPlay.game.score().text : '' }));
    note(`the stones marked: "${sr.status}" (${sr.removed} marked dead); the score as it stands: ${sr.score}`);
    await p.screenshot({ path: `${OUT}/${tag}-scoring.png` });
    await wide('the scoring');
    await tap(p.locator('button', { hasText: 'Accept score' }).first()); await p.waitForTimeout(1000);
  }
  const fin = await p.evaluate(() => ({ phase: AIPlay.game.S.phase, result: AIPlay.game.S.result, me: AIPlay.game.myColor, text: (document.querySelector('#root') || {}).innerText.match(/You (won|lost)[^\n]*/) }));
  check(fin.phase === 'finished' && fin.result && fin.result.text, `accepted: ${fin.result && fin.result.text} (${fin.result && fin.result.winner === fin.me ? 'you win' : 'Cosmic wins'}); on the page: "${fin.text && fin.text[0]}"`);
  await p.screenshot({ path: `${OUT}/${tag}-end.png` });

  // 5. how its stones sit: the line of each (1 the edge, 10 tengen), Cosmic's against yours (KataGo's own network)
  const line = ([c, r]) => Math.min(c, r, 18 - c, 18 - r) + 1;
  const stat = (arr, a, b) => { const xs = arr.filter(x => x.k > a && x.k <= b && x.mv[0] >= 0).map(x => line(x.mv)); if (!xs.length) return '–';
    return `${xs.length} moves, mean line ${(xs.reduce((s, x) => s + x, 0) / xs.length).toFixed(2)}, on the 4th line or higher ${Math.round(100 * xs.filter(x => x >= 4).length / xs.length)}%, 5th+ ${Math.round(100 * xs.filter(x => x >= 5).length / xs.length)}%`; };
  note(`moves 1-30: Cosmic ${stat(cos, 0, 30)}; you (KataGo's network) ${stat(mine, 0, 30)}`);
  note(`moves 31-80: Cosmic ${stat(cos, 30, 80)}; you ${stat(mine, 30, 80)}`);
  note(`Cosmic's opening: ${cos.filter(x => x.k <= 24).map(x => name(x.mv)).join(' ')}`);
  note(`your opening: ${mine.filter(x => x.k <= 24).map(x => name(x.mv)).join(' ')}`);
  note(`Cosmic's win rate given up for influence (S.cosmicLoss): ${(q.loss * 100).toFixed(1)}%`);
  const sgf = await p.evaluate(() => { const g = AIPlay.game; return g.S.moves.map(([c, r], i) => `;${g.colorOf(i) === BLACK ? 'B' : 'W'}[${c < 0 ? '' : 'abcdefghijklmnopqrs'[c] + 'abcdefghijklmnopqrs'[r]}]`).join(''); });
  fs.writeFileSync(`${OUT}/${tag}-game.sgf`, `(;GM[1]FF[4]SZ[19]KM[${g0.komi}]PB[${me === 1 ? 'You (KataGo network)' : 'Cosmic'}]PW[${me === 1 ? 'Cosmic' : 'You (KataGo network)'}]RE[${fin.result && fin.result.text}]${stones >= 2 ? 'HA[' + stones + ']' : ''}${sgf})`);

  // 6. as before: an avatar's game, the other way in
  await p.goto(BASE + '#/play'); await p.waitForTimeout(1500); await hide();
  const av = await p.evaluate(() => ({ cast: document.querySelectorAll('.ai-lobby .ai-cast button, .ai-lobby button.ai-pick, .ai-lobby .ai-avatar').length, btns: [...document.querySelectorAll('.ai-lobby button')].map(b => b.textContent.trim()).filter(Boolean).slice(0, 8), friend: !!document.querySelector('.friend-lobby') }));
  note(`the Play tab: the friend lobby ${av.friend ? 'there' : 'missing'}; the AI lobby's buttons: ${av.btns.join(' | ')}`);
  const a1 = await p.evaluate(async () => { AIPlay.start({ size: 9, foe: { who: 'lisu', name: 'Li Su' } }); const g = AIPlay.game; if (g.myTurn) { for (let r = 0; r < 9; r++) for (let c = 0; c < 9; c++) if (g.legal(c, r) && c === 4 && r === 4) AIPlay.move(c, r); }
    for (let i = 0; i < 60 && !(AIPlay.game.myTurn && !AIPlay.thinking); i++) await new Promise(r => setTimeout(r, 250)); return { n: AIPlay.game.S.moves.length, hash: location.hash, my: AIPlay.game.myTurn, title: AIPlay.game.title }; });
  check(a1.n >= 1 && a1.my, `an avatar game still plays: ${a1.title}, ${a1.n} moves, your turn (${a1.hash})`);
  check(av.friend, `the Play tab's friend lobby is there`);
  check(errs.length === 0, `no page errors (${errs.slice(0, 3).join(' | ')})`);
  await ctx.close();
  return { size, stones, med, max, avg, result: fin.result && fin.result.text, winner: fin.result && fin.result.winner === me ? 'you' : 'Cosmic' };
}

(async () => {
  const b = await chromium.launch();
  const st = (process.env.STONES || '0,4').split(',').map(Number);
  for (const [i, s] of SIZES.entries()) { try { await run(b, s, st[i % st.length]); } catch (e) { fails++; console.log(`FAIL ${s}: ${e.message.split('\n')[0]}`); } }
  await b.close();
  console.log(`ai-cosmic-look: ${fails ? fails + ' failed' : 'all ok'}`);
  process.exit(fails ? 1 : 0);
})();
