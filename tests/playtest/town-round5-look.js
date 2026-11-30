// Baduk Society, round 5 (main e3ffd28b: app.js v198, style.css v196, town.js v31), live, at 1280 and on a phone:
// 1. pacing: the others' pauses between moves (19x19 1.0–1.8 s, 9x9 1.2–2.4 s, the seat after your partner a second
//    more), measured from the move before to the stone landing; your own stone shows at once on a tap;
// 2. the move history (.pt-hist: "First move", "Back a move", "Forward a move", "Live", and "Back to live" while
//    browsing): the board shows that position, read-only (a tap plays nothing), the last four stones numbered
//    (.pt-num), the others play on underneath while you browse, "Live" returns to the game as it now stands; tap sizes;
// 3. sync: the season saved with the progress (progress.town, stamped), kept across a reload; Sync.mergeInto keeps the
//    newer copy (an older or missing remote never clobbers it, a newer one is adopted); an old save is seeded once;
// 4. replacing a game: "Play them with …" asks first while a game is under way; Cancel goes back to it unchanged, OK
//    starts the new one.
// PLAYTEST_URL for the live site; PLAYTEST_SIZES (default 1280x800, iPhone 13). Shots: out/town-round5/.
const { chromium, devices } = require(require('child_process').execSync('npm root -g').toString().trim() + '/playwright');
const path = require('path'), fs = require('fs');
const BASE = (process.env.PLAYTEST_URL || 'http://localhost:8765') + '/index.html';
const SIZES = (process.env.SIZES || process.env.PLAYTEST_SIZES || '1280x800,iPhone 13').split(',').map(s => s.trim());
const OUT = path.join(__dirname, 'out/town-round5');
let fails = 0;
const check = (ok, w) => { if (!ok) fails++; console.log((ok ? 'ok   ' : 'FAIL ') + w); };
const note = w => console.log('NOTE ' + w);
const GOALS = { first: 1, three: 1, all: 1, rival: 1, bond: 1, trio: 1, champ: 1 };
const save = (beat, extra = {}) => ({ name: 'Tester', coins: 300, partner: 'hana', partners: { hana: { bond: 2, seen: 9 } }, won: Object.keys(beat).length, beat, wonWith: { hana: 1 }, goals: GOALS, game: null, played: 3, ...extra });
const stat = a => a.length ? `${(Math.min(...a) / 1000).toFixed(2)}–${(Math.max(...a) / 1000).toFixed(2)} s, mean ${(a.reduce((x, y) => x + y, 0) / a.length / 1000).toFixed(2)} s (${a.length})` : 'none';

async function run(b, size) {
  const m = size.match(/^(\d+)x(\d+)$/), opts = m ? { viewport: { width: +m[1], height: +m[2] } } : { ...devices[size] }, touch = !!opts.hasTouch;
  const ctx = await b.newContext({ ...opts, serviceWorkers: 'block' }), p = await ctx.newPage(), tag = size.replace(/\s+/g, '').toLowerCase();
  p.setDefaultTimeout(10000);
  // (the site navigates itself once on a cold load: an evaluate caught in it is tried again)
  const ev0 = p.evaluate.bind(p); p.evaluate = async (...x) => { for (let t = 0; ; t++) try { return await ev0(...x); } catch (e) { if (t < 4 && /context was destroyed|navigation/i.test(e.message)) { await p.waitForTimeout(800); continue; } throw e; } };
  const errs = [];
  p.on('pageerror', e => { errs.push(e.message); console.log('ERR', e.message); });
  await p.route('**/script.google.com/**', r => r.fulfill({ status: 404, body: '' }));
  const tap = async (loc, o = {}) => { if (touch) await loc.tap(o); else await loc.click(o); };
  for (let t = 0; ; t++) try { await p.goto(BASE + '#/town', { waitUntil: 'load' }); await p.waitForTimeout(1500); break; } catch (e) { if (t > 1) throw e; await p.waitForTimeout(1500); }
  console.log(`--- ${size} (${await p.evaluate(() => innerWidth)}px)`);
  // (ready: the game's code in, and a cold load's own reload over)
  const ready = async () => { for (let t = 0; t < 20; t++) { try { await p.waitForFunction(() => typeof TownPlay !== 'undefined' && document.readyState === 'complete', null, { timeout: 5000 }); await p.waitForTimeout(600); if (await ev0(() => typeof TownPlay !== 'undefined')) return; } catch (e) { await p.waitForTimeout(500); } } };
  const hideAuth = () => p.evaluate(() => { const m = document.getElementById('authModalBackdrop'); if (m) m.hidden = true; });
  const go = async (st, hash) => { await p.evaluate(s => { localStorage.setItem('gt-town', JSON.stringify(s)); localStorage.setItem('gt-username', 'playtest-town'); const pr = JSON.parse(localStorage.getItem('gt-progress') || '{}'); delete pr.town; localStorage.setItem('gt-progress', JSON.stringify(pr)); }, st);
    await p.goto(BASE + '#/play'); await p.waitForTimeout(150); await p.goto(BASE + hash); await p.reload(); await ready(); await p.waitForTimeout(600); await hideAuth(); };
  const st0 = () => p.evaluate(() => { const g = TownPlay.game; return { n: g.S.moves.length, my: g.myTurn, phase: g.phase }; });
  const waitMine = async (ms = 30000) => { const t = Date.now(); let q = await st0(); while (!q.my && q.phase === 'play' && Date.now() - t < ms) { await p.waitForTimeout(100); q = await st0(); } return q; };
  const pick = () => p.evaluate(() => { const g = TownPlay.game, N = g.S.size; for (let r = 1; r < N; r += 2) for (let c = 1; c < N; c += 2) if (g.legal(c, r)) return [c, r]; });
  // the board as drawn: stones (the gradient-filled circles), numbers, and an empty point's screen spot
  const drawn = () => p.evaluate(() => { const svg = document.querySelector('#root .board-card svg'); if (!svg) return null;
    const st = [...svg.querySelectorAll('circle')].filter(c => /url\(#(bs|ws)\)/.test(c.getAttribute('fill') || '') && !c.getAttribute('opacity'));
    return { stones: st.length, nums: [...svg.querySelectorAll('text.pt-num')].map(t => +t.textContent).sort((a, b) => a - b) }; });
  const stonesAt = k => p.evaluate(k => { const g = TownPlay.game; let grid = g.blank(); for (let i = 0; i < k; i++) { const [c, r] = g.S.moves[i]; if (c < 0) continue; grid = applyMove(grid, c, r, g.colorOf(i)) || grid; } let n = 0; for (const row of grid) for (const v of row) if (v === BLACK || v === WHITE) n++; return n; }, k);
  const hist = () => p.evaluate(() => { const e = document.querySelector('.pt-hist'); if (!e) return null; const bt = l => { const x = e.querySelector(`button[aria-label="${l}"]`); if (!x) return null; const q = x.getBoundingClientRect(); return { dis: x.disabled, w: Math.round(q.width), h: Math.round(q.height) }; };
    const live = e.querySelector('.pt-live'), q = live && live.getBoundingClientRect();
    return { text: e.innerText.replace(/\s+/g, ' ').trim(), first: bt('First move'), back: bt('Back a move'), fwd: bt('Forward a move'), live: bt('Live'), backToLive: live ? { w: Math.round(q.width), h: Math.round(q.height) } : null }; });
  const turnLine = () => p.evaluate(() => [...document.querySelectorAll('#root .meta-sub')].filter(e => !e.closest('.pt-hist') && !e.classList.contains('pt-status')).map(e => e.textContent.trim()).filter(t => /^(Your move\.|Opponent's move\.|Watching\.|Tap the stone again)/.test(t)));
  const hb = label => p.locator(`.pt-hist button[aria-label="${label}"]`);
  const tapPoint = async (c, r) => { const pt = await p.evaluate(([c, r]) => { const svg = document.querySelector('#root .board-card svg'); svg.scrollIntoView({ block: 'center' }); const ls = [...svg.querySelectorAll('line')];
      const xs = [...new Set(ls.filter(l => l.getAttribute('x1') === l.getAttribute('x2')).map(l => +l.getAttribute('x1')))].sort((a, b) => a - b), ys = [...new Set(ls.filter(l => l.getAttribute('y1') === l.getAttribute('y2')).map(l => +l.getAttribute('y1')))].sort((a, b) => a - b);
      const N = TownPlay.game.S.size, x0 = xs[0], x1 = xs[xs.length - 1], y0 = ys[0], y1 = ys[ys.length - 1], m = svg.getScreenCTM();
      const pt = svg.createSVGPoint(); pt.x = x0 + (x1 - x0) * c / (N - 1); pt.y = y0 + (y1 - y0) * r / (N - 1); const s = pt.matrixTransform(m); return [s.x, s.y]; }, [c, r]);
    if (touch) { await p.touchscreen.tap(pt[0], pt[1]); await p.waitForTimeout(200); await p.touchscreen.tap(pt[0], pt[1]); } else await p.mouse.click(pt[0], pt[1]); };

  // 1. pacing: the others' pauses, on 19x19 (Office Plaza) and 9x9 (Riverside Park)
  const pace = async (pairId, place, rounds) => {
    await go(save({ kids: 1, rivals: 1 }), `#/town/${place}`);
    await p.evaluate(id => TownPlay.start(id), pairId); await p.waitForTimeout(800); await hideAuth();
    // (each move's landing timed in the page, every 10 ms: a poll from here lags on a phone)
    await p.evaluate(() => { window.__mt = []; let n = -1; clearInterval(window.__mtI); window.__mtI = setInterval(() => { const g = TownPlay.game; if (!g) return; const k = g.S.moves.length; if (k !== n) { window.__mt.push([k, performance.now(), k ? g.seat(k - 1) % 4 : -1]); n = k; } }, 10); });
    const gaps = { 1: [], 2: [], 3: [] }; let tapToStone = [], thinkingShown = 0, polls = 0;
    for (let k = 0; k < rounds; k++) {
      const q = await waitMine(); if (q.phase !== 'play') break;
      const pt = await pick(), n0 = q.n;
      await tapPoint(pt[0], pt[1]); const t0 = Date.now();
      // your stone: on the board at once
      for (let i = 0; i < 60; i++) { const d = await p.evaluate(() => TownPlay.game.S.moves.length); if (d > n0) { tapToStone.push(Date.now() - t0); break; } await p.waitForTimeout(15); }
      let last = Date.now(), seen = n0 + 1;
      while (Date.now() - last < 20000) {
        await p.waitForTimeout(25);
        const s = await p.evaluate(() => ({ n: TownPlay.game.S.moves.length, my: TownPlay.game.myTurn, ph: TownPlay.game.phase, think: /is thinking/.test((document.querySelector('.pt-status') || {}).textContent || '') }));
        polls++; if (s.think) thinkingShown++;
        if (s.n > seen) { last = Date.now(); seen = s.n; }
        if (s.my || s.ph !== 'play') break;
      }
    }
    const mt = await p.evaluate(() => { clearInterval(window.__mtI); return window.__mt; });
    for (let i = 1; i < mt.length; i++) if (mt[i][0] === mt[i - 1][0] + 1 && gaps[mt[i][2]]) gaps[mt[i][2]].push(Math.round(mt[i][1] - mt[i - 1][1]));
    return { gaps, tapToStone, thinkingShown: thinkingShown / Math.max(1, polls) };
  };
  for (const [id, place, label, rounds, lo] of [['office', 'plaza', '19×19', 4, 1000], ['kids', 'park', '9×9', 3, 1200]]) {
    const r = await pace(id, place, rounds);
    console.log(`     ${label}: after you ${stat(r.gaps[1])}; your partner ${stat(r.gaps[2])}; after your partner ${stat(r.gaps[3])}; your own stone ${r.tapToStone.join('/')} ms after the tap`);
    const all = [...r.gaps[1], ...r.gaps[2], ...r.gaps[3]];
    check(all.length >= 6 && Math.min(...all) >= lo - 80, `${label}: the others pause at least ${lo / 1000} s before a move (shortest ${(Math.min(...all) / 1000).toFixed(2)} s)`);
    const m3 = r.gaps[3].reduce((a, b) => a + b, 0) / Math.max(1, r.gaps[3].length), m1 = r.gaps[1].reduce((a, b) => a + b, 0) / Math.max(1, r.gaps[1].length);
    check(r.gaps[3].length && Math.min(...r.gaps[3]) >= lo + 1000 - 80, `${label}: the seat after your partner takes a second more: at least ${(lo + 1000) / 1000} s (${stat(r.gaps[3])}; after you, mean ${(m1 / 1000).toFixed(2)} s)`);
    check(Math.max(...all) <= (label === '19×19' ? 3500 : 4500), `${label}: no pause drags (longest ${(Math.max(...all) / 1000).toFixed(2)} s)`);
    check(r.tapToStone.length && Math.max(...r.tapToStone) < 400, `${label}: your own stone lands at once (${r.tapToStone.join(', ')} ms)`);
    check(r.thinkingShown > 0.5, `${label}: "… is thinking…" shown through the pauses (${Math.round(r.thinkingShown * 100)}% of the time)`);
    // what a whole round of four takes
    const round = (r.gaps[1].reduce((a, b) => a + b, 0) / Math.max(1, r.gaps[1].length)) + (r.gaps[2].reduce((a, b) => a + b, 0) / Math.max(1, r.gaps[2].length)) + m3;
    note(`${label}: a round of the three others takes about ${(round / 1000).toFixed(1)} s before it's your move again`);
  }

  // 2. the move history (on the 9x9 game just played: a few rounds in)
  let q = await waitMine();
  let h = await hist(), d = await drawn(), n = q.n;
  check(h && /^Move \d+ · /.test(h.text.replace(/^[⏮◀▶⏭ ]+/, '')) && h.back && !h.back.dis && h.fwd && h.fwd.dis && h.live && h.live.dis && !h.backToLive, `the history bar, live: "${h && h.text}" (Back on; Forward and Live off; no "Back to live")`);
  check(d && d.nums.join() === [n - 3, n - 2, n - 1, n].filter(x => x > 0).join(), `live: the last four stones numbered (${d && d.nums.join(', ')} at move ${n})`);
  await p.locator('.pt-hist').scrollIntoViewIfNeeded();
  await p.screenshot({ path: path.join(OUT, `${tag}-hist-live.png`) });
  if (touch) {
    const sizes = ['first', 'back', 'fwd', 'live'].map(k => h[k]);
    check(sizes.every(s => s && s.h >= 40 && s.w >= 40), `the history buttons' tap size on the phone (${sizes.map(s => s && `${s.w}x${s.h}`).join(', ')}; Pass/Resign are 41 tall)`);
  } else note(`history buttons at 1280: ${['first', 'back', 'fwd', 'live'].map(k => h[k] && `${h[k].w}x${h[k].h}`).join(', ')}`);
  await tap(hb('Back a move')); await p.waitForTimeout(300);
  h = await hist(); d = await drawn();
  check(h && new RegExp(`Viewing move ${n - 1} of ${n}`).test(h.text) && h.backToLive && !h.live.dis && !h.fwd.dis, `Back a move: "${h && h.text}"${h && h.backToLive ? `, "Back to live" ${h.backToLive.w}x${h.backToLive.h}` : ''}`);
  const stl = await p.evaluate(() => ((document.querySelector('.pt-status') || {}).textContent || '').trim());
  check(!/Your move/.test(stl) && /Back to live/.test(stl), `browsing, the status line says so: "${stl}"`);
  const tl0 = await turnLine();
  check(!tl0.length, `browsing, the grey turn line under the scoreboard is blank (${tl0.length ? `"${tl0.join('", "')}"` : 'no "Your move."'})`);
  // the bar's rows: the four arrows on one row, nothing past the card's edge
  const rows = await p.evaluate(() => { const e = document.querySelector('.pt-hist'), card = e.closest('.sgf-loader, .card, .controls, div[class]') , E = e.getBoundingClientRect(); const items = [...e.children].map(x => { const q = x.getBoundingClientRect(); return { t: (x.getAttribute('aria-label') || x.textContent).trim(), y: Math.round(q.top), b: Math.round(q.bottom), x: Math.round(q.left), r: Math.round(q.right) }; });
    return { items, w: Math.round(E.width), r: Math.round(E.right), vw: innerWidth, rows: [...new Set(items.map(i => i.y))].length }; });
  const arrows = rows.items.slice(0, 4), overlapping = rows.items.some((a, i) => rows.items.some((c, j) => j > i && a.r > c.x + 1 && c.r > a.x + 1 && a.b > c.y + 1 && c.b > a.y + 1));
  check(new Set(arrows.map(a => a.y)).size === 1 && !overlapping && rows.items.every(i => i.r <= rows.vw - 8), `the bar wraps cleanly: ${rows.rows} row(s), the four arrows on one, nothing overlapping or past the edge (${rows.items.map(i => `${i.t} ${i.x}–${i.r}@${i.y}`).join('; ')})`);
  check(d.stones === await stonesAt(n - 1) && d.nums.join() === [n - 4, n - 3, n - 2, n - 1].filter(x => x > 0).join(), `the board at move ${n - 1}: ${d.stones} stones, numbered ${d.nums.join(', ')}`);
  // read-only: a tap on an empty point plays nothing
  const empty = await pick(); await tapPoint(empty[0], empty[1]); await p.waitForTimeout(500);
  q = await st0();
  check(q.n === n && (await drawn()).stones === await stonesAt(n - 1), `browsing, the board is read-only: a tap played nothing (moves ${q.n}, still ${n})`);
  await tap(hb('First move')); await p.waitForTimeout(300); h = await hist(); d = await drawn();
  check(/Viewing move 0 of/.test(h.text) && d.stones === 0 && !d.nums.length && h.first.dis && h.back.dis, `First move: "${h.text}", an empty board, First and Back off`);
  await tap(hb('Forward a move')); await p.waitForTimeout(300); h = await hist(); d = await drawn();
  check(/Viewing move 1 of/.test(h.text) && d.stones === 1 && d.nums.join() === '1', `Forward a move: "${h.text}", one stone numbered 1`);
  await p.screenshot({ path: path.join(OUT, `${tag}-hist-browse.png`) });
  await tap(hb('Live')); await p.waitForTimeout(300); h = await hist(); d = await drawn();
  check(/^Move \d+/.test(h.text.replace(/^[⏮◀▶⏭ ]+/, '')) && d.stones === await stonesAt(n), `Live: back to the game ("${h.text}", ${d.stones} stones)`);
  // browsing while the others play: they play on; the board stays on the move shown; "Back to live" catches up
  const pt = await pick(); await tapPoint(pt[0], pt[1]); await p.waitForTimeout(150);
  const n1 = (await st0()).n;
  await tap(hb('Back a move')); await p.waitForTimeout(200);
  const v0 = +((await hist()).text.match(/Viewing move (\d+)/) || [])[1];
  q = await waitMine();
  h = await hist(); d = await drawn();
  check(q.n >= n1 + 3 && new RegExp(`Viewing move ${v0} of ${q.n}`).test(h.text) && d.stones === await stonesAt(v0), `the others play on while you browse (${n1} → ${q.n} moves), the board stays at move ${v0} ("${h.text}")`);
  const legal = await p.evaluate(() => { const g = TownPlay.game; let grid = g.blank(); for (let i = 0; i < g.S.moves.length; i++) { const [c, r] = g.S.moves[i]; if (c < 0) continue; const nx = applyMove(grid, c, r, g.colorOf(i)); if (!nx) return i + 1; grid = nx; } return 0; });
  check(!legal, `every move played while browsing is legal (${legal ? `move ${legal} isn't` : 'replayed clean'})`);
  await tap(p.locator('.pt-hist .pt-live')); await p.waitForTimeout(300); h = await hist(); d = await drawn();
  check(!/Viewing/.test(h.text) && d.stones === await stonesAt(q.n) && (await p.evaluate(() => TownPlay.view)) == null, `"Back to live": the game as it now stands (${d.stones} stones at move ${q.n})`);
  const tl1 = await turnLine();
  check(tl1.includes('Your move.'), `after "Back to live", the turn line is back ("${tl1.join('", "')}")`);
  // and you can play again
  const n2 = (await st0()).n, pt2 = await pick(); await tapPoint(pt2[0], pt2[1]); await p.waitForTimeout(300);
  check((await st0()).n > n2, 'live again, a tap plays your move');
  const hbox = await p.evaluate(() => { const r = e => { const q = e.getBoundingClientRect(); return { x: q.left, y: q.top, r: q.right, b: q.bottom }; }; const a = document.querySelector('.pt-hist'), s = document.querySelector('#root .board-card svg'); return a && s ? [r(a), r(s), innerWidth] : null; });
  const ovl = hbox ? Math.max(0, Math.min(hbox[0].r, hbox[1].r) - Math.max(hbox[0].x, hbox[1].x)) * Math.max(0, Math.min(hbox[0].b, hbox[1].b) - Math.max(hbox[0].y, hbox[1].y)) : -1;
  const span = await p.evaluate(() => { const a = document.querySelector('.pt-hist').getBoundingClientRect(), s = document.querySelector('#root .board-card svg').getBoundingClientRect(), hd = document.querySelector('header, .topbar, nav'); return { span: Math.round(Math.max(a.bottom, s.bottom) - Math.min(a.top, s.top)), vh: innerHeight }; });
  note(`the board and the history bar together span ${span.span} px of a ${span.vh} px screen${span.span > span.vh ? ': not both in view at once' : ''}`);
  check(hbox && !ovl && hbox[0].r <= hbox[2] + 1, `the history bar clear of the board and on screen (${ovl} px²)`);

  // 3. sync: saved with the progress, across a reload; the merge
  await waitMine();
  const sv = await p.evaluate(() => { const pr = JSON.parse(localStorage.getItem('gt-progress') || '{}'), t = JSON.parse(localStorage.getItem('gt-town')); return { has: !!pr.town, at: pr.town && pr.town.at, n: pr.town && pr.town.s.game && pr.town.s.game.moves.length, local: t.game && t.game.moves.length, live: TownPlay.game.S.moves.length, created: TownPlay.game.S.created }; });
  check(sv.has && sv.at > Date.now() - 600000 && sv.n === sv.live && sv.local === sv.live, `the season in the synced progress: progress.town stamped ${sv.at ? new Date(sv.at).toISOString().slice(11, 19) : '–'}, its game at move ${sv.n} (live ${sv.live}, this browser ${sv.local})`);
  await p.reload(); await ready(); await p.waitForTimeout(500); await hideAuth();
  if (!/town\/play/.test(p.url())) { await p.goto(BASE + '#/town/play'); await p.waitForTimeout(1200); }
  const back = await p.evaluate(() => TownPlay.game && { n: TownPlay.game.S.moves.length, created: TownPlay.game.S.created });
  check(back && back.n === sv.live && back.created === sv.created && (await drawn()).stones === await stonesAt(sv.live), `a reload: the same game back at move ${back && back.n}`);
  const mg = await p.evaluate(() => {
    const cur = JSON.parse(localStorage.getItem('gt-progress')), T = cur.town, other = JSON.parse(JSON.stringify(T.s)); other.coins = 7; other.game = null;
    const town = () => JSON.parse(localStorage.getItem('gt-town'));
    const out = {};
    let L = JSON.parse(JSON.stringify(cur)); Sync.mergeInto(L, { someBook: { x: 1 } }); out.missing = L.town.at === T.at && town().coins === T.s.coins;
    L = JSON.parse(JSON.stringify(cur)); Sync.mergeInto(L, { town: { s: other, at: T.at - 60000 } }); out.older = L.town.at === T.at && L.town.s.coins === T.s.coins && town().coins === T.s.coins && !!town().game;
    L = JSON.parse(JSON.stringify(cur)); Sync.mergeInto(L, { town: { s: other, at: 1 } }); out.seeded = L.town.at === T.at && town().coins === T.s.coins;
    const before = localStorage.getItem('gt-town');
    L = JSON.parse(JSON.stringify(cur)); Sync.mergeInto(L, { town: { s: other, at: T.at + 60000 } }); out.newer = L.town.at === T.at + 60000 && town().coins === 7 && !town().game;
    localStorage.setItem('gt-town', before);   // (put back)
    return out; });
  check(mg.missing, 'Sync.mergeInto: a remote with no town keeps this browser\'s season');
  check(mg.older, 'Sync.mergeInto: an older remote copy doesn\'t clobber the newer local one (coins and game kept)');
  check(mg.seeded, 'Sync.mergeInto: a remote copy seeded from an old save (at 1) never wins');
  check(mg.newer, 'Sync.mergeInto: a newer remote copy is adopted into this browser (gt-town)');
  // an old save (gt-town only): seeded into progress.town once, stamped 1
  const seed = await p.evaluate(() => { const pr = JSON.parse(localStorage.getItem('gt-progress')); delete pr.town; localStorage.setItem('gt-progress', JSON.stringify(pr)); return true; });
  await p.reload(); await ready(); await p.waitForTimeout(500);
  const sd = await p.evaluate(() => { Town.load(); const pr = JSON.parse(localStorage.getItem('gt-progress')); return pr.town ? { at: pr.town.at, coins: pr.town.s.coins } : null; });
  check(seed && sd && sd.at <= Date.now(), `an old save: seeded into progress.town (at ${sd && sd.at}${sd && sd.at === 1 ? ', stamped old' : ', stamped by a save since'})`);

  // 4. replacing a game: asked first
  await go(save({ kids: 1, rivals: 1 }), '#/town/plaza');
  await p.evaluate(() => TownPlay.start('office')); await p.waitForTimeout(800); await hideAuth();
  await waitMine(); const pa = await pick(); await tapPoint(pa[0], pa[1]); await waitMine();
  const g0 = await p.evaluate(() => ({ created: TownPlay.game.S.created, n: TownPlay.game.S.moves.length, pair: TownPlay.game.S.pair.id }));
  const offer = async answer => {
    await p.goto(BASE + '#/town/skate'); await p.waitForTimeout(1500); await hideAuth();
    const person = p.locator('.pt-scene .pt-pair, .pt-scene .pt-hot').first();
    await person.click({ force: true, timeout: 5000 }); await p.waitForTimeout(400);
    let msg = null; p.once('dialog', dl => { msg = dl.message(); answer ? dl.accept() : dl.dismiss(); });
    await tap(p.locator('button', { hasText: /^Play them with/ }).first(), { timeout: 5000 }); await p.waitForTimeout(1500);
    return msg;
  };
  let msg = await offer(false), g1 = await p.evaluate(() => ({ created: TownPlay.game.S.created, n: TownPlay.game.S.moves.length, pair: TownPlay.game.S.pair.id, hash: location.hash }));
  check(msg && /still going/.test(msg) && /Start a new one/.test(msg), `a game under way: asked first ("${msg}")`);
  check(g1.hash === '#/town/play' && g1.created === g0.created && g1.n >= g0.n && g1.pair === g0.pair, `Cancel: back to that game, unchanged (${g1.pair}, move ${g1.n}, ${g1.hash})`);
  await p.waitForTimeout(500); await p.screenshot({ path: path.join(OUT, `${tag}-cancel.png`) });
  msg = await offer(true); g1 = await p.evaluate(() => ({ created: TownPlay.game.S.created, n: TownPlay.game.S.moves.length, pair: TownPlay.game.S.pair.id, hash: location.hash }));
  check(msg && g1.hash === '#/town/play' && g1.created !== g0.created && g1.pair === 'rivals', `OK: the new game against the skate crew (${g1.pair}, move ${g1.n})`);
  // no game under way: no question
  await p.evaluate(() => { TownPlay.change(S => { S.phase = 'finished'; }); });
  await p.waitForTimeout(300);
  msg = await offer(true);
  check(!msg && (await p.evaluate(() => location.hash)) === '#/town/play', `a finished game: no question (${msg ? `asked "${msg}"` : 'none'})`);
  // playGame is shared: an AI game's turn line still there
  await p.evaluate(() => { const pr = JSON.parse(localStorage.getItem('gt-progress') || '{}'); pr.av = { ...(pr.av || {}), own: { ...((pr.av || {}).own || {}), lisu: 1 }, pick: '' }; localStorage.setItem('gt-progress', JSON.stringify(pr)); });
  await p.goto(BASE + '#/play'); await p.waitForTimeout(1500); await hideAuth();
  await p.locator('.ai-foe', { hasText: 'Li Su' }).click({ force: true }); await p.locator('.ai-lobby button.primary').click({ force: true }); await p.waitForTimeout(1500); await hideAuth();
  let tl = await turnLine();
  for (let i = 0; i < 40 && !tl.length; i++) { await p.waitForTimeout(250); tl = await turnLine(); }
  check(tl.length && !(await p.locator('.pt-hist').count()), `an AI game (#/ai/lisu): its turn line shows ("${tl.join('", "')}"), no history bar`);
  check(!errs.length, `no page errors (${errs.length})`);
  await ctx.close();
}

(async () => {
  fs.mkdirSync(OUT, { recursive: true });
  const b = await chromium.launch();
  for (const s of SIZES) try { await run(b, s); } catch (e) { fails++; console.log('FAIL ' + s + ': ' + e.message.split('\n')[0]); }
  await b.close();
  console.log(fails ? `town-round5-look: ${fails} failed` : 'town-round5-look: all ok');
  process.exit(fails ? 1 : 0);
})();
