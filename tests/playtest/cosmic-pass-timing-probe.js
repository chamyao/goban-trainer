// Cosmic's reply to your pass, timed in a fresh tab (empty cache: the score network downloads on first use), on the
// iPhone 13 emulation: the first reply, then two more; the score network's 4-visit read alone; the WebGL state.
// Different positions in turn (each new to the engines' caches): N+p is the first N moves and your pass.
// node cosmic-pass-timing-probe.js <sgf> <N+p,N+p,...> [chromium args...]
const { chromium, devices } = require(require('child_process').execSync('npm root -g').toString().trim() + '/playwright');
const fs = require('fs');
(async () => { const [f, N, ...args] = process.argv.slice(2); const s = fs.readFileSync(f, 'utf8');
  const mv = [...s.matchAll(/;([BW])\[([a-s]{2})?\]/g)].map(m => m[2] ? [m[2].charCodeAt(0) - 97, m[2].charCodeAt(1) - 97] : [-1, -1]);
  const b = await chromium.launch({ args }), ctx = await b.newContext({ ...devices['iPhone 13'], serviceWorkers: 'block' }), p = await ctx.newPage();
  await p.route('**/script.google.com/**', r => r.fulfill({ status: 404, body: '' }));
  let bytes = 0; p.on('response', async r => { if (/katago-score/.test(r.url())) { try { bytes += (await r.body()).length; } catch {} } });
  await p.goto('https://chamyao.github.io/goban-trainer/index.html#/play'); await p.waitForFunction(() => typeof AIPlay !== 'undefined' && typeof cosmicMove !== 'undefined'); await p.waitForTimeout(1500);
  const gl = await p.evaluate(() => { const c = document.createElement('canvas'); const g = c.getContext('webgl2') || c.getContext('webgl'); if (!g) return 'no WebGL'; const d = g.getExtension('WEBGL_debug_renderer_info'); return d ? g.getParameter(d.UNMASKED_RENDERER_WEBGL) : 'WebGL'; });
  console.log(`args [${args.join(' ')}]; ${gl}; ScoreEngine ${await p.evaluate(() => ScoreEngine.status)}`);
  for (const pt of N.split(',')) { const n = parseInt(pt);
    const t = await p.evaluate(async ([mv, n]) => { AIPlay.startLevel({ level: 'cosmic', stones: 0 }); AIPlay.thinking = true; const g = AIPlay.game;
      g.S.moves = mv.slice(0, n); g.S.moves.push([-1, -1]); g.S.down = 0; g.S.cosmicLoss = 0; const sz = 19, grid = g.replay().grid, me = g.toMove();
      const hist = g.S.moves.slice(-6).map(([c, r], i, arr) => ({ x: c >= 0 ? c : -1, y: c >= 0 ? r : -1, player: g.colorOf(g.S.moves.length - arr.length + i) === WHITE ? 'white' : 'black' }));
      const t0 = performance.now(); const pick = await cosmicMove(g, grid, me, sz, hist);
      return `${pick ? 'ABCDEFGHJKLMNOPQRST'[pick.x] + (19 - pick.y) : 'pass'} in ${((performance.now() - t0) / 1000).toFixed(1)} s (ScoreEngine ${ScoreEngine.status})`; }, [mv, n]);
    console.log(`  ${n} + your pass: ${t}`); }
  await b.close(); })();
