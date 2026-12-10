// Cosmic's answer (cosmicMove, live) on positions from earlier games: "N" the first N moves, "N+p" with your pass added.
// node cosmic-pass-v44-probe.js <sgf> <stones> N|N+p ...
const { chromium } = require(require('child_process').execSync('npm root -g').toString().trim() + '/playwright');
const fs = require('fs');
(async () => { const [f, st, ...pts] = process.argv.slice(2); const s = fs.readFileSync(f, 'utf8');
  const mv = [...s.matchAll(/;([BW])\[([a-s]{2})?\]/g)].map(m => m[2] ? [m[2].charCodeAt(0) - 97, m[2].charCodeAt(1) - 97] : [-1, -1]);
  const b = await chromium.launch(), p = await (await b.newContext({ serviceWorkers: 'block' })).newPage();
  await p.route('**/script.google.com/**', r => r.fulfill({ status: 404, body: '' }));
  await p.goto('https://chamyao.github.io/goban-trainer/index.html#/play'); await p.waitForFunction(() => typeof AIPlay !== 'undefined' && typeof cosmicMove !== 'undefined'); await p.waitForTimeout(1500);
  console.log('aiplay', await p.evaluate(() => [...document.scripts].map(s => s.src).find(x => /aiplay/.test(x)).replace(/^.*\//, '')));
  for (const pt of pts) { const N = parseInt(pt), addPass = /\+p$/.test(pt);
    const r = await p.evaluate(async ([mv, N, st, addPass]) => { AIPlay.startLevel({ level: 'cosmic', stones: st }); AIPlay.thinking = true; const g = AIPlay.game;
      g.S.moves = mv.slice(0, N); if (addPass) g.S.moves.push([-1, -1]); g.S.cosmicLoss = 0;
      const sz = 19, grid = g.replay().grid, me = g.toMove();
      const hist = g.S.moves.slice(-6).map(([c, r], i, arr) => ({ x: c >= 0 ? c : -1, y: c >= 0 ? r : -1, player: g.colorOf(g.S.moves.length - arr.length + i) === WHITE ? 'white' : 'black' }));
      const last = g.S.moves[g.S.moves.length - 1];
      const out = []; for (let k = 0; k < 3; k++) { g.S.down = 0; g.S.cosmicLoss = 0; const t0 = performance.now(); const pick = await cosmicMove(g, grid, me, sz, hist); out.push((pick ? 'ABCDEFGHJKLMNOPQRST'[pick.x] + (19 - pick.y) : 'pass') + ` (${((performance.now() - t0) / 1000).toFixed(1)} s)`); }
      return { toMove: me === BLACK ? 'B' : 'W', last: last ? (last[0] < 0 ? 'pass' : last.join(',')) : '-', picks: out.join(' ') }; }, [mv, N, +st, addPass]);
    console.log(`${f.split('/').pop()} ${pt}: Cosmic (${r.toMove}) after ${r.last}: ${r.picks}`); }
  await b.close(); })();
