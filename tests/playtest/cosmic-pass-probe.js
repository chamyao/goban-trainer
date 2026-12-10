const { chromium } = require(require('child_process').execSync('npm root -g').toString().trim() + '/playwright');
const fs = require('fs');
(async () => { const s = fs.readFileSync(process.argv[2], 'utf8'); const mv = [...s.matchAll(/;([BW])\[([a-s]{2})?\]/g)].map(m => m[2] ? [m[2].charCodeAt(0) - 97, m[2].charCodeAt(1) - 97] : [-1, -1]);
  const b = await chromium.launch(), p = await (await b.newContext({ serviceWorkers: 'block' })).newPage();
  await p.route('**/script.google.com/**', r => r.fulfill({ status: 404, body: '' }));
  await p.goto('https://chamyao.github.io/goban-trainer/index.html#/play'); await p.waitForFunction(() => typeof AIPlay !== 'undefined' && typeof Engine !== 'undefined'); await p.waitForTimeout(1500);
  for (const N of [+process.argv[3], +process.argv[4]]) {
  const r = await p.evaluate(async ([mv, N, stones]) => { AIPlay.startLevel({ level: 'cosmic', stones }); const g = AIPlay.game; AIPlay.thinking = true;   // (no reply of its own)
    g.S.moves = mv.slice(0, N); g.S.cosmicLoss = 0; const sz = 19, grid = g.replay().grid, me = g.toMove();
    const board = gridToBoardState(grid).slice(0, sz).map(row => row.slice(0, sz));
    const hist = g.S.moves.slice(-6).map(([c, r], i, arr) => ({ x: c >= 0 ? c : -1, y: c >= 0 ? r : -1, player: g.colorOf(g.S.moves.length - arr.length + i) === WHITE ? 'white' : 'black' }));
    const a = await Engine.analyze({ board, currentPlayer: me === BLACK ? 'black' : 'white', moveHistory: hist, komi: g.S.komi, rules: 'chinese', visits: 200, maxTimeMs: 60000, ownershipMode: 'none', topK: 16, analysisPvLen: 1, reuseTree: false });
    const top = (a.moves || []).slice(0, 6).map(m => `${m.x},${m.y} v${m.visits} wr${(m.winRate * 100).toFixed(1)}${m.isPass ? ' isPass' : ''}${Object.keys(m).join('/').includes('pass') ? ' [keys ' + Object.keys(m).join('/') + ']' : ''}`);
    const keys = a.moves && a.moves[0] ? Object.keys(a.moves[0]).join(',') : '';
    const pick = await cosmicMove(g, grid, me, sz, hist);
    return { me: me === BLACK ? 'B' : 'W', top, keys, root: a.rootWinRate, lead: a.rootScoreLead, pol: a.policy ? a.policy[sz * sz] : null, pick, loss: g.S.cosmicLoss }; }, [mv, N, process.argv[5] ? +process.argv[5] : 0]);
  console.log(`after ${N} moves:`, JSON.stringify(r)); }
  await b.close(); })();
