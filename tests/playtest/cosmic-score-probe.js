const { chromium } = require(require('child_process').execSync('npm root -g').toString().trim() + '/playwright');
const fs = require('fs');
(async () => { const b = await chromium.launch(), p = await (await b.newContext({ serviceWorkers: 'block' })).newPage();
  await p.route('**/script.google.com/**', r => r.fulfill({ status: 404, body: '' }));
  await p.goto('https://chamyao.github.io/goban-trainer/index.html#/play'); await p.waitForFunction(() => typeof AIPlay !== 'undefined' && typeof ScoreEngine !== 'undefined'); await p.waitForTimeout(1500);
  for (const [f, N, st] of [[process.argv[2], 299, 0], [process.argv[2], 330, 0], [process.argv[3], 212, 4], [process.argv[3], 330, 4]]) {
    const s = fs.readFileSync(f, 'utf8'); const mv = [...s.matchAll(/;([BW])\[([a-s]{2})?\]/g)].map(m => m[2] ? [m[2].charCodeAt(0) - 97, m[2].charCodeAt(1) - 97] : [-1, -1]);
    const r = await p.evaluate(async ([mv, N, st]) => { AIPlay.startLevel({ level: 'cosmic', stones: st }); AIPlay.thinking = true; const g = AIPlay.game;
      g.S.moves = mv.slice(0, N).concat([[-1, -1], [-1, -1]]); g.S.phase = 'stone removal'; g.S.removed = []; g.S.seq++;
      await AIPlay.markDead(); for (let i = 0; i < 40 && /Marking/.test(AIPlay.status); i++) await new Promise(r => setTimeout(r, 250));
      const sc = g.score(); return { text: sc.text, winner: sc.winner === BLACK ? 'B' : 'W', dead: g.S.removed.length, status: AIPlay.status }; }, [mv, N, st]);
    console.log(`${f.split('/').pop()} after ${N}: ${JSON.stringify(r)}`); }
  await b.close(); })();
