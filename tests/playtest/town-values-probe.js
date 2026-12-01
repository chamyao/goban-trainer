// A probe: each challenger's own-network value in a lost 19x19 position (Black 45 stones, White passed the first 100
// moves), the pair id as the argument (office, rivals, club). Live: NODE_OPTIONS=--require testmode.js PLAYTEST_LIVE=1.
const { chromium } = require(require('child_process').execSync('npm root -g').toString().trim() + '/playwright');
(async () => { const b = await chromium.launch(); const ctx = await b.newContext({ viewport: { width: 1280, height: 800 }, serviceWorkers: 'block' }); const p = await ctx.newPage();
  await p.route('**/script.google.com/**', r => r.fulfill({ status: 404, body: '' }));
  const URL = 'https://chamyao.github.io/goban-trainer/index.html';
  for (let t = 0; t < 3; t++) try { await p.goto(URL + '#/town'); await p.waitForTimeout(2500); break; } catch {}
  await p.evaluate(() => { localStorage.setItem('gt-username', 'x'); localStorage.setItem('gt-town', JSON.stringify({ name: 'T', coins: 100, partner: 'hana', partners: { hana: { bond: 2 } }, won: 2, beat: { kids: 1, rivals: 1 }, wonWith: {}, goals: {}, game: null, played: 3 })); });
  await p.goto(URL + '#/town/plaza'); await p.reload(); await p.waitForTimeout(3000);
  await p.evaluate((process_pair) => { window.__V = []; const orig = OwnPlay.analyze.bind(OwnPlay); OwnPlay.analyze = async (g, grid, me, url) => { const a = await orig(g, grid, me, url); window.__V.push({ n: g.S.moves.length, seat: g.seat(g.S.moves.length) % 4, me, url: String(url).split('/').slice(-2).join('/'), value: a.value }); return a; };
    TownPlay.start(process_pair); const g = TownPlay.game, pts = []; for (let r = 1; r < 19; r += 3) for (let c = 1; c < 19; c += 3) pts.push([c, r]); for (let r = 2; r < 19; r += 6) for (let c = 2; c < 19; c += 6) pts.push([c, r]);
    const mv = []; let k = 0; for (let i = 0; i < 100; i++) mv.push(g.colorOf(i) === BLACK && k < pts.length ? pts[k++] : [-1, -1]);
    TownPlay.change(S => { S.moves = mv; S.down = 0; }); }, process.argv[2]);
  for (let i = 0; i < 60; i++) { await p.waitForTimeout(1500);
    const d = await p.evaluate(() => { const g = TownPlay.game; if (g.myTurn && !TownPlay.thinking) { for (let r = 0; r < 19; r++) for (let c = 0; c < 19; c++) if ((c + r) % 2 === 0 && g.legal(c, r)) return TownPlay.move(c, r), g.S.moves.length; } return g.S.moves.length; });
    if (d >= 112) break; }
  console.log(JSON.stringify(await p.evaluate(() => window.__V), null, 0).replace(/\},\{/g, '}\n{'));
  await b.close(); })();
