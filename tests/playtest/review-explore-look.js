// "Explore a board" and the town's history keys (main 04740c57, app.js v202), live, at 1280 and on a phone:
// 1. the Review page's "Explore a board": a blank 19x19 Review board; stones placed by tapping the board; a variation
//    (back a move, another point: a branch, ↑/↓ between them); Home the start, End the end of the line on screen (no
//    main line here); kept across a reload; no errors on the empty SGF;
// 2. #/town/play: ← → Home End step through the game's history (TownPlay.view) as the buttons do; not while typing in
//    an input; while browsing the board is read-only;
// 3. a normal SGF loaded in Review: End to the main line's end, Home, ←/→; a variation off it, End there; the review
//    entry points (Load SGF, a recent game) still open.
// PLAYTEST_URL for the live site; PLAYTEST_SIZES (default 1280x800, iPhone 13). Shots: out/review-explore/.
const { chromium, devices } = require(require('child_process').execSync('npm root -g').toString().trim() + '/playwright');
const path = require('path'), fs = require('fs');
const BASE = (process.env.PLAYTEST_URL || 'http://localhost:8765') + '/index.html';
const SIZES = (process.env.SIZES || process.env.PLAYTEST_SIZES || '1280x800,iPhone 13').split(',').map(s => s.trim());
const OUT = path.join(__dirname, 'out/review-explore');
let fails = 0;
const check = (ok, w) => { if (!ok) fails++; console.log((ok ? 'ok   ' : 'FAIL ') + w); };
const note = w => console.log('NOTE ' + w);
const SGF = '(;GM[1]FF[4]SZ[19]KM[6.5];B[pd];W[dp];B[pp];W[dd];B[fq];W[cn];B[jp];W[cf])';

async function run(b, size) {
  const m = size.match(/^(\d+)x(\d+)$/), opts = m ? { viewport: { width: +m[1], height: +m[2] } } : { ...devices[size] }, touch = !!opts.hasTouch;
  const ctx = await b.newContext({ ...opts, serviceWorkers: 'block' }), p = await ctx.newPage(), tag = size.replace(/\s+/g, '').toLowerCase();
  p.setDefaultTimeout(15000);
  const ev0 = p.evaluate.bind(p); p.evaluate = async (...x) => { for (let t = 0; ; t++) try { return await ev0(...x); } catch (e) { if (t < 4 && /context was destroyed|navigation/i.test(e.message)) { await p.waitForTimeout(800); continue; } throw e; } };
  const errs = [];
  p.on('pageerror', e => { errs.push(e.message); console.log('ERR', e.message); });
  await p.route('**/script.google.com/**', r => r.fulfill({ status: 404, body: '' }));
  const ready = async () => { for (let t = 0; t < 20; t++) { try { await p.waitForFunction(() => typeof Review !== 'undefined' && document.readyState === 'complete', null, { timeout: 5000 }); await p.waitForTimeout(500); return; } catch (e) { await p.waitForTimeout(500); } } };
  for (let t = 0; ; t++) try { await p.goto(BASE + '#/review', { waitUntil: 'load' }); await ready(); break; } catch (e) { if (t > 1) throw e; await p.waitForTimeout(1500); }
  await p.evaluate(() => { localStorage.setItem('gt-username', 'playtest-review'); const m = document.getElementById('authModalBackdrop'); if (m) m.hidden = true; });
  console.log(`--- ${size} (${await p.evaluate(() => innerWidth)}px)`);
  const hide = () => p.evaluate(() => { const m = document.getElementById('authModalBackdrop'); if (m) m.hidden = true; });
  const R = () => p.evaluate(() => { if (!Review.game) return null; const path = []; let n = Review.node; while (n && n.parent) { path.unshift(n.move); n = n.parent; }
    return { n: Review.game.n, depth: path.length, path: path.map(m => m && !m.pass ? m.c + ',' + m.r : '-').join(' '), main: Review.node.main, kids: Review.node.children.length, sibs: Review.node.parent ? Review.node.parent.children.length : 0, hash: location.hash,
      stones: document.querySelectorAll('#root svg circle[fill^="url(#"]').length }; });
  // a point of the board on screen (from the board's own lines)
  const tapPoint = async (c, r) => { const pt = await p.evaluate(([c, r]) => { const svg = [...document.querySelectorAll('#root svg')].sort((a, b) => b.querySelectorAll('line').length - a.querySelectorAll('line').length)[0]; svg.scrollIntoView({ block: 'center' }); const ls = [...svg.querySelectorAll('line')];
      const xs = [...new Set(ls.filter(l => l.getAttribute('x1') === l.getAttribute('x2')).map(l => +l.getAttribute('x1')))].sort((a, b) => a - b), ys = [...new Set(ls.filter(l => l.getAttribute('y1') === l.getAttribute('y2')).map(l => +l.getAttribute('y1')))].sort((a, b) => a - b);
      const N = xs.length, M = svg.getScreenCTM(), q = svg.createSVGPoint(); q.x = xs[0] + (xs[N - 1] - xs[0]) * c / (N - 1); q.y = ys[0] + (ys[N - 1] - ys[0]) * r / (N - 1); const s = q.matrixTransform(M); return [s.x, s.y]; }, [c, r]);
    if (touch) { await p.touchscreen.tap(pt[0], pt[1]); await p.waitForTimeout(250); const d = await R(); await p.touchscreen.tap(pt[0], pt[1]); } else await p.mouse.click(pt[0], pt[1]);
    await p.waitForTimeout(350); };
  const key = async k => { await p.keyboard.press(k); await p.waitForTimeout(250); };

  // ---- 1. Explore a board
  await p.goto(BASE + '#/review'); await p.waitForTimeout(800); await hide();
  const btn = p.locator('.sgf-loader button', { hasText: 'Explore a board' });
  check(await btn.count() === 1, 'the Review page has "Explore a board"');
  await btn.click(); await p.waitForTimeout(1200); await hide();
  let s = await R();
  check(s && s.n === 0 && s.depth === 0 && /^#\/review/.test(s.hash) && await p.evaluate(() => Review.game.size || 19) === 19, `a blank Review board (moves ${s && s.n}, at ${s && s.hash})`);
  for (const [c, r] of [[3, 3], [15, 15], [15, 3]]) await tapPoint(c, r);
  s = await R();
  check(s.depth === 3 && s.path === '3,3 15,15 15,3' && s.stones >= 3, `three stones placed by tapping: the line ${s.path} (${s.stones} stones drawn)`);
  await key('ArrowLeft'); await tapPoint(3, 15);
  s = await R();
  check(s.depth === 3 && s.sibs === 2 && s.path === '3,3 15,15 3,15', `back a move and another point: a variation (${s.path}; ${s.sibs} branches here)`);
  await key('ArrowUp'); s = await R(); const up = s.path; await key('ArrowDown'); s = await R();
  check(up !== s.path && [up, s.path].sort().join('|') === ['3,3 15,15 15,3', '3,3 15,15 3,15'].sort().join('|'), `↑/↓ between the branches (${up} ↔ ${s.path})`);
  await key('Home'); s = await R();
  check(s.depth === 0, `Home: the empty board (depth ${s.depth})`);
  await key('End'); s = await R();
  check(s.depth === 3 && s.path === '3,3 15,15 15,3', `End with no main line: the end of the line on screen, the first branch from the start (${s.path})`);
  // End from inside the second branch: its own end (the second branch chosen, a stone added, back to its start)
  await p.evaluate(() => { let n = Review.node; while (n.parent) n = n.parent; let k = n; for (let i = 0; i < 2; i++) k = k.children[0]; Review.setNode(k.children[1]); });
  await tapPoint(9, 9); await key('ArrowLeft');
  const fromB = await R(); await key('End'); s = await R();
  check(fromB.path === '3,3 15,15 3,15' && s.path === '3,3 15,15 3,15 9,9', `End inside the variation: the end of that line (${fromB.path} → ${s.path})`);
  await p.screenshot({ path: path.join(OUT, `${tag}-explore.png`) });
  const exploredId = await p.evaluate(() => Review.currentId);
  await p.reload(); await ready(); await hide(); await p.waitForTimeout(800);
  s = await R();
  // (a reload goes back to the Review page's list, as for any game: the board is reopened from "Recent games")
  const listed = await p.evaluate(() => [...document.querySelectorAll('.history-item .hi-open .t')].map(e => e.textContent));
  // (the explored board's entry: found by its id in the kept list)
  const at = await p.evaluate(id => { const h = JSON.parse(localStorage.getItem('gt-review-history') || '[]'), g = h.find(x => x.id === id); return g ? (g.name || g.title) : null; }, exploredId);
  check(/^Explored board · 3 moves$/.test(at || ''), `the explored board listed as "Explored board · N moves", N the first line's length (3): "${at}"`);
  // reopened as a player would: its entry in the list, by its title
  if (!(await p.evaluate(() => !!Review.game)) && at) { await p.locator('.history-item .hi-open', { hasText: at }).first().click(); await p.waitForTimeout(1200); await hide(); }
  else if (!at) note('the explored board is not in the review history');
  const savedTree = await p.evaluate(id => { const g = JSON.parse(localStorage.getItem('gt-review-history') || '[]').find(x => x.id === id); if (!g || !g.tree) return null; let k = 0; const walk = n => { k++; (n.children || []).forEach(walk); }; walk(g.tree); return { moves: k - 1, sgf: g.sgf }; }, exploredId);
  note(`the explored board as kept: ${savedTree ? `${savedTree.moves} moves in its saved tree, its SGF "${savedTree.sgf}"` : 'no tree'}`);
  note(`after the reload: the Review page's list (${listed.length} games); the explored board's entry: "${at}"`);
  s = await R();
  const kept = await p.evaluate(() => { if (!Review.game) return null; let n = Review.node; while (n.parent) n = n.parent; let k = 0; const walk = x => { k++; x.children.forEach(walk); }; walk(n); return { nodes: k - 1, hash: location.hash, id: Review.currentId }; });
  const branches = await p.evaluate(() => { if (!Review.game) return null; let n = Review.node; while (n.parent) n = n.parent; const a = n.children[0], b2 = a && a.children[0]; return b2 ? b2.children.map(c => c.move.c + ',' + c.move.r).join(' ') : null; });
  check(branches === '15,3 3,15', `reopened, the variation there too (after 3,3 15,15: ${branches})`);
  check(kept && kept.nodes >= 5, `the explored board kept across a reload, under "Recent games" (${kept ? `${kept.nodes} moves in its tree, at ${(s && s.path) || 'the start'}, ${kept.hash}` : 'no board'})`);

  // ---- 2. the town game's history keys
  await p.evaluate(() => { localStorage.setItem('gt-town', JSON.stringify({ name: 'Tester', coins: 100, partner: 'hana', partners: { hana: { bond: 2 } }, won: 2, beat: { kids: 1, rivals: 1 }, wonWith: {}, goals: { first: 1, three: 1, all: 1, rival: 1, bond: 1, trio: 1, champ: 1 }, game: null, played: 3 })); });
  await p.goto(BASE + '#/town/park'); await p.waitForTimeout(1200); await hide();
  await p.evaluate(() => TownPlay.start('kids')); await p.waitForTimeout(800); await hide();
  for (let k = 0; k < 2; k++) { for (let i = 0; i < 100 && !(await p.evaluate(() => TownPlay.game.myTurn && !TownPlay.thinking)); i++) await p.waitForTimeout(150);
    await p.evaluate(() => { const g = TownPlay.game; for (let r = 2; r < 9; r += 2) for (let c = 2; c < 9; c += 2) if (g.legal(c, r)) return TownPlay.move(c, r); }); }
  for (let i = 0; i < 100 && !(await p.evaluate(() => TownPlay.game.myTurn && !TownPlay.thinking)); i++) await p.waitForTimeout(150);
  const n = await p.evaluate(() => TownPlay.game.S.moves.length);
  const V = () => p.evaluate(() => TownPlay.view);
  await p.evaluate(() => document.activeElement && document.activeElement.blur());
  await key('ArrowLeft'); const v1 = await V(); await key('ArrowLeft'); const v2 = await V(); await key('ArrowRight'); const v3 = await V();
  check(v1 === n - 1 && v2 === n - 2 && v3 === n - 1, `← ← →: moves ${v1}, ${v2}, ${v3} of ${n} (as "Back a move" / "Forward a move")`);
  await key('Home'); const vh = await V(); await key('End'); const ve = await V();
  check(vh === 0 && ve == null, `Home: move ${vh}; End: back to live (${ve == null ? 'live' : ve})`);
  // read-only while browsing by keys
  await key('ArrowLeft'); await key('ArrowLeft');
  const pt = await p.evaluate(() => { const g = TownPlay.game; for (let r = 1; r < 9; r += 2) for (let c = 1; c < 9; c += 2) if (g.legal(c, r)) return [c, r]; });
  await tapPoint(pt[0], pt[1]);
  check((await p.evaluate(() => TownPlay.game.S.moves.length)) === n && (await V()) === n - 2, `browsing by keys, a tap on the board plays nothing (moves ${await p.evaluate(() => TownPlay.game.S.moves.length)}, still ${n})`);
  await key('End');
  // not while typing in an input
  await p.evaluate(() => { const i = document.createElement('input'); i.id = '__typing'; i.style.cssText = 'position:fixed;top:0;left:0;z-index:99'; document.body.append(i); i.focus(); });
  await p.keyboard.press('ArrowLeft'); await p.keyboard.press('Home'); await p.waitForTimeout(250);
  const vt = await V(); await p.evaluate(() => document.getElementById('__typing').remove());
  check(vt == null, `typing in an input, ← and Home don't browse (${vt == null ? 'still live' : `moved to ${vt}`})`);
  const sel = await p.evaluate(() => !!document.querySelector('#root select'));
  if (sel) note('the town page has a <select>: arrow keys there would browse the game (the guard covers INPUT and TEXTAREA only)');

  // ---- 3. a normal SGF in Review: End to the main line's end; a variation; the entry points
  // (the explored board is still open in Review: a reload goes back to the loader and the list)
  await p.goto(BASE + '#/review'); await p.reload(); await ready(); await p.waitForTimeout(800); await hide();
  await p.locator('.sgf-loader textarea').fill(SGF); await p.locator('.sgf-loader button.primary', { hasText: 'Load SGF' }).click(); await p.waitForTimeout(1500); await hide();
  s = await R();
  check(s && s.n === 8, `Load SGF: a game of ${s && s.n} moves`);
  await key('Home'); s = await R(); const h0 = s.depth; await key('End'); s = await R();
  check(h0 === 0 && s.depth === 8 && s.main === 8, `End: the main line's end (move ${s.main}, depth ${s.depth})`);
  await key('ArrowLeft'); await key('ArrowLeft'); await key('ArrowRight'); s = await R();
  check(s.depth === 7 && s.main === 7, `← ← →: move ${s.main}`);
  await key('ArrowLeft'); await tapPoint(10, 10); await tapPoint(10, 12);
  s = await R();
  check(s.main === undefined && s.depth === 8, `a variation off the game (${s.path.split(' ').slice(-2).join(' ')}, off the main line)`);
  await key('ArrowLeft'); await key('End'); s = await R();   // (one back: still in the variation, off the main line)
  check(s.depth === 8 && s.main === undefined, `End inside a variation: the variation's end (depth ${s.depth}, ${s.main === undefined ? 'off the main line' : 'move ' + s.main})`);
  await key('Home'); await key('End'); s = await R();
  check(s.main === 8, `End from the start: the main line's end again (move ${s.main})`);
  await p.reload(); await ready(); await hide(); await p.waitForTimeout(800);   // (the Review page's list: after a reload, as a game loaded shows its board)
  // the other way in: a game from "Recent games" (the SGF loaded above)
  const items = await p.evaluate(() => [...document.querySelectorAll('.history-item .hi-open .t')].map(e => e.textContent));
  const idx = await p.evaluate(() => [...document.querySelectorAll('.history-item .hi-open')].findIndex(e => /8 moves/.test(e.textContent)));   // (the SGF loaded above)
  if (items.length) { await p.locator('.history-item .hi-open').nth(Math.max(0, idx)).click(); await p.waitForTimeout(1500); await hide(); s = await R();
    check(s && s.n > 0, `a game from "Recent games" opens in Review ("${items[Math.max(0, idx)]}": ${s && s.n} moves); the list: ${items.slice(0, 4).join(' | ')}`); }
  else check(false, 'the Review page lists recent games');
  check(!errs.length, `no page errors (${errs.length}${errs.length ? ': ' + errs[0].slice(0, 160) : ''})`);
  await ctx.close();
}

(async () => {
  fs.mkdirSync(OUT, { recursive: true });
  const b = await chromium.launch();
  for (const s of SIZES) try { await run(b, s); } catch (e) { fails++; console.log('FAIL ' + s + ': ' + e.message.split('\n')[0]); }
  await b.close();
  console.log(fails ? `review-explore-look: ${fails} failed` : 'review-explore-look: all ok');
  process.exit(fails ? 1 : 0);
})();
