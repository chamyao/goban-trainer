const { chromium } = require(require('child_process').execSync('npm root -g').toString().trim() + '/playwright');
const fs = require('fs');
(async () => { const b = await chromium.launch(), p = await (await b.newContext({ serviceWorkers: 'block' })).newPage();
  await p.route('**/script.google.com/**', r => r.fulfill({ status: 404, body: '' }));
  await p.goto('https://chamyao.github.io/goban-trainer/index.html#/play'); await p.waitForFunction(() => typeof AIPlay !== 'undefined' && typeof Engine !== 'undefined'); await p.waitForTimeout(1500);
  for (const [f, st] of [[process.argv[2], 0], [process.argv[3], 4]]) {
    const s = fs.readFileSync(f, 'utf8'); const mv = [...s.matchAll(/;([BW])\[([a-s]{2})?\]/g)].map(m => m[2] ? [m[2].charCodeAt(0) - 97, m[2].charCodeAt(1) - 97] : [-1, -1]);
    const out = [];
    for (const N of [0, 10, 20, 30, 40, 60, 80, 100, 130, 160, 200, 250]) {
      const r = await p.evaluate(async ([mv, N, st]) => { AIPlay.startLevel({ level: 'cosmic', stones: st }); AIPlay.thinking = true; const g = AIPlay.game; g.S.moves = mv.slice(0, N);
        const sz = 19, grid = g.replay().grid, me = g.toMove(), board = gridToBoardState(grid).slice(0, sz).map(row => row.slice(0, sz));
        const hist = g.S.moves.slice(-6).map(([c, r], i, arr) => ({ x: c >= 0 ? c : -1, y: c >= 0 ? r : -1, player: g.colorOf(g.S.moves.length - arr.length + i) === WHITE ? 'white' : 'black' }));
        const a = await Engine.analyze({ board, currentPlayer: me === BLACK ? 'black' : 'white', moveHistory: hist, komi: g.S.komi, rules: 'chinese', visits: 400, maxTimeMs: 60000, ownershipMode: 'none', topK: 1, analysisPvLen: 1, reuseTree: false });
        return `${N}:${(100 * a.rootWinRate).toFixed(0)}%`; }, [mv, N, st]);
      out.push(r); }
    console.log(`${f.split('/').pop()} (Black's win rate, 400 visits): ${out.join(' ')}`); }
  await b.close(); })();
