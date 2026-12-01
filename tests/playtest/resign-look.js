// The bots resign a lost game (main be3b2ddd: aiplay.js v42, town.js v38): their own network under -0.9 four of their
// turns running, from move 100 on 19x19 (40 on a smaller board in the Play tab); Baduk Society's challengers on 19x19
// only. Live, the positions made really lost or won, not the network's value faked: the history set to one side's
// stones on good points while the other side passed, then the game played on (your moves: the first legal point of a
// spread pattern; the others as they play).
// - town 19x19, lost for them from move 100: they resign within a few turns, "Mr. Park and Ms. Ito resign.", B+R, the
//   result panel a win, coins, bond +1, the stamp;
// - town 19x19, lost for them from move 60: not before move 100;
// - town 19x19, won for them: no resignation over 24 moves past 100;
// - town 9x9, lost for them: no resignation (19x19 only);
// - Play tab, Li Su on 9x9, lost for Li Su: resigns at 40 or after, "Li Su resigns.", the rank series a W, candies;
//   from move 20: not before 40; won for Li Su: no resignation.
// PLAYTEST_URL for the live site; PLAYTEST_SIZES (default 1280x800, iPhone 13). Shots: out/resign/.
const { chromium, devices } = require(require('child_process').execSync('npm root -g').toString().trim() + '/playwright');
const path = require('path'), fs = require('fs');
const BASE = (process.env.PLAYTEST_URL || 'http://localhost:8765') + '/index.html';
const SIZES = (process.env.SIZES || process.env.PLAYTEST_SIZES || '1280x800,iPhone 13').split(',').map(s => s.trim());
const ONLY = process.env.ONLY ? process.env.ONLY.split(',') : null;
const OUT = path.join(__dirname, 'out/resign');
let fails = 0;
const check = (ok, w) => { if (!ok) fails++; console.log((ok ? 'ok   ' : 'FAIL ') + w); };
const note = w => console.log('NOTE ' + w);
const GOALS = { first: 1, three: 1, all: 1, rival: 1, bond: 1, trio: 1, champ: 1 };
const save = () => ({ name: 'Tester', coins: 100, partner: 'hana', partners: { hana: { bond: 2, seen: 9 } }, won: 2, beat: { kids: 1, rivals: 1 }, wonWith: { hana: 1 }, goals: GOALS, game: null, played: 3 });
const want = k => !ONLY || ONLY.includes(k);

async function run(b, size) {
  const m = size.match(/^(\d+)x(\d+)$/), opts = m ? { viewport: { width: +m[1], height: +m[2] } } : { ...devices[size] };
  const ctx = await b.newContext({ ...opts, serviceWorkers: 'block' }), p = await ctx.newPage(), tag = size.replace(/\s+/g, '').toLowerCase();
  p.setDefaultTimeout(15000);
  const ev0 = p.evaluate.bind(p); p.evaluate = async (...x) => { for (let t = 0; ; t++) try { return await ev0(...x); } catch (e) { if (t < 4 && /context was destroyed|navigation/i.test(e.message)) { await p.waitForTimeout(800); continue; } throw e; } };
  const errs = [];
  p.on('pageerror', e => { errs.push(e.message); console.log('ERR', e.message); });
  p.on('console', c => { if (c.type() === 'error' && !/Failed to load resource|favicon|script\.google|^\[sync\]/i.test(c.text())) { errs.push(c.text()); console.log('CONSOLE', c.text().slice(0, 200)); } });
  await p.route('**/script.google.com/**', r => r.fulfill({ status: 404, body: '' }));
  const ready = async () => { for (let t = 0; t < 20; t++) { try { await p.waitForFunction(() => typeof TownPlay !== 'undefined' && typeof AIPlay !== 'undefined' && document.readyState === 'complete', null, { timeout: 5000 }); await p.waitForTimeout(600); if (await ev0(() => typeof TownPlay !== 'undefined')) return; } catch (e) { await p.waitForTimeout(500); } } };
  for (let t = 0; ; t++) try { await p.goto(BASE + '#/town', { waitUntil: 'load' }); await ready(); break; } catch (e) { if (t > 1) throw e; await p.waitForTimeout(1500); }
  console.log(`--- ${size} (${await p.evaluate(() => innerWidth)}px)`);
  const hideAuth = () => p.evaluate(() => { const m = document.getElementById('authModalBackdrop'); if (m) m.hidden = true; });
  // a history: `mine` (a function of the move's colour) puts a stone on the next good point, the other side passes
  const SETUP = `(g, N, isStone) => { const sz = g.S.size, pts = []; const step = sz === 19 ? 3 : 2;
      for (let r = 1; r < sz; r += step) for (let c = 1; c < sz; c += step) pts.push([c, r]);
      for (let r = 2; r < sz; r += step * 2) for (let c = 2; c < sz; c += step * 2) pts.push([c, r]);
      const mv = []; let k = 0; for (let i = 0; i < N; i++) mv.push(isStone(i) && k < pts.length ? pts[k++] : [-1, -1]); return mv; }`;

  // ---- Baduk Society
  const town = async (pairId, place, N, lostForThem, extra, sv = save()) => {
    await p.evaluate(s => { localStorage.setItem('gt-town', JSON.stringify(s)); localStorage.setItem('gt-username', 'playtest-town'); }, sv);
    await p.goto(BASE + `#/town/${place}`); await p.reload(); await ready(); await hideAuth();
    await p.evaluate(([id, N, lost, SETUP]) => { TownPlay.start(id); const g = TownPlay.game, setup = eval(SETUP);
      // seats: 0 you (Black), 1 them, 2 your partner (Black), 3 them; their seats pass (lost for them) or yours do
      const mv = setup(g, N, i => lost ? g.colorOf(i) === BLACK : g.colorOf(i) !== BLACK);
      TownPlay.change(S => { S.moves = mv; S.down = 0; }); TownPlay.maybeAI && TownPlay.maybeAI(); }, [pairId, N, lostForThem, SETUP]);
    await p.waitForTimeout(500); await hideAuth();
    const log = []; let res = null;
    const t0 = Date.now(), cap = N + extra;
    while (Date.now() - t0 < 8 * 60000) {
      const s = await p.evaluate(() => { const g = TownPlay.game; return { n: g.S.moves.length, my: g.myTurn && !TownPlay.thinking, phase: g.phase, down: g.S.down || 0, vals: JSON.stringify(g.S.vals || null), result: g.S.result, status: TownPlay.status }; });
      if (log.length === 0 || log[log.length - 1].n !== s.n) log.push({ n: s.n, down: s.down, vals: s.vals });
      if (s.phase !== 'play') { res = s; break; }
      if (s.n >= cap) { res = s; break; }
      if (await p.locator('.pt-say.pt-offer').count()) await p.locator('.pt-say.pt-offer button', { hasText: 'Keep playing' }).click({ force: true }).catch(() => {});
      if (s.my) await p.evaluate(() => { const g = TownPlay.game, sz = g.S.size; for (let r = 0; r < sz; r++) for (let c = 0; c < sz; c++) if ((c + r) % 2 === 0 && g.legal(c, r)) return TownPlay.move(c, r); for (let r = 0; r < sz; r++) for (let c = 0; c < sz; c++) if (g.legal(c, r)) return TownPlay.move(c, r); });
      await p.waitForTimeout(200);
    }
    return { res, log };
  };
  if (want('town')) {
    // lost for them from move 100, each 19x19 pair: they resign, a win paid
    const PAIRS19 = [['office', 'plaza', 'Mr. Park and Ms. Ito', { kids: 1, rivals: 1 }], ['rivals', 'skate', 'Dex and Rio', { kids: 1 }], ['club', 'club', 'Mr. Oh and Mrs. Han', { kids: 1, rivals: 1, office: 1 }]];
    for (const [id, place, who, beat] of PAIRS19) {
      const st0 = { ...save(), beat: { ...beat }, won: Object.keys(beat).length };
      const coins = await p.evaluate(id => (Town.pair(id) || {}).coins, id).catch(() => null);
      let { res, log } = await town(id, place, 100, true, 40, st0);
      await p.waitForTimeout(1500);
      const panel = await p.evaluate(() => { const e = document.querySelector('.pt-result'); return e ? e.innerText.replace(/\s+/g, ' ').slice(0, 260) : ''; });
      const head = await p.evaluate(() => { const e = document.querySelector('.pt-res-head, .pt-result h3, .pt-result b'); return e ? e.textContent.replace(/\s+/g, ' ').trim() : ''; });
      const st = await p.evaluate(() => JSON.parse(localStorage.getItem('gt-town')));
      const stamps = await p.evaluate(s => Town.stamps(s), st), stamps0 = await p.evaluate(s => Town.stamps(s), st0);
      const stTxt = await p.evaluate(() => (document.querySelector('.pt-play') || document.body).innerText);
      const last = log[log.length - 1] || {};
      check(res && res.phase === 'finished' && res.result && res.result.how === 'resignation' && res.result.text === 'B+R', `${id}, lost for them: they resign (${res ? `${res.phase}, ${JSON.stringify(res.result)} at move ${res.n}` : 'no end'}; streak ${log.map(l => l.down).join(',')}; last values ${last.vals})`);
      check(res && res.n >= 100 && res.n <= 120, `${id}: from move 100, within a few of their turns (at move ${res && res.n})`);
      check(new RegExp(who.replace(/\./g, '\\.') + ' resign\\.').test(stTxt + ' ' + (res && res.status || '')), `${id}: "${who} resign." (status: "${res && res.status}")`);
      check(/You won · B\+R/.test(panel) || /You won · B\+R/.test(head), `${id}: the result panel "You won · B+R" ("${head || panel}")`);
      check(coins && st.coins === st0.coins + coins && st.partners.hana.bond === 3 && st.beat[id] === (beat[id] || 0) + 1, `${id}: paid as a win: coins ${st0.coins} → ${st.coins} (+${coins}), bond 2 → ${st.partners.hana.bond}, ${id} beaten ${beat[id] || 0} → ${st.beat[id]}`);
      check(stamps === stamps0 + (beat[id] ? 0 : 1), `${id}: the stamps ${stamps0} → ${stamps}${stamps >= 4 && stamps0 < 4 ? ' (the Cup open)' : ''}`);
      if (stamps >= 4 && stamps0 < 4) note(`${id}: the panel says: "${panel}"`);
      await p.screenshot({ path: path.join(OUT, `${tag}-${id}-resigned.png`) });
    }
    let res, log;
    // lost for them from move 60: not before move 100
    ({ res, log } = await town('office', 'plaza', 60, true, 64));
    const early = log.filter(l => l.n < 100 && l.down >= 4);
    check(res && (res.phase !== 'finished' || res.n >= 100), `town, lost for them from move 60: no resignation before move 100 (${res ? `${res.phase} at move ${res.n}` : '–'}; "down" reached ${Math.max(...log.map(l => l.down))} by move ${(early[0] || {}).n || '–'})`);
    note(`town from 60: ${res && res.phase === 'finished' ? `resigned at move ${res.n}` : `still playing at move ${res && res.n}`}`);
    // won for them: no resignation
    ({ res, log } = await town('office', 'plaza', 104, false, 24));
    check(res && res.phase === 'play', `town 19x19, won for them: no resignation over moves 104–${res && res.n} ("down" ${Math.max(...log.map(l => l.down))})`);
    // 9x9: never
    ({ res, log } = await town('kids', 'park', 40, true, 24));
    check(res && !(res.result && res.result.how === 'resignation'), `town 9x9, lost for them: no resignation (${res ? `${res.phase} at move ${res.n}${res.result ? ', ' + JSON.stringify(res.result) : ''}` : '–'})`);
  }

  // ---- the Play tab: Li Su on 9x9
  const ai = async (N, lostForHer, extra) => {
    await p.evaluate(() => { const pr = JSON.parse(localStorage.getItem('gt-progress') || '{}'); pr.av = { ...(pr.av || {}), own: { ...((pr.av || {}).own || {}), lisu: 1 }, pick: '' }; localStorage.setItem('gt-progress', JSON.stringify(pr)); localStorage.setItem('gt-username', 'playtest-town'); });
    await p.goto(BASE + '#/play'); await p.reload(); await ready(); await hideAuth();
    await p.evaluate(([N, lost, SETUP]) => { AIPlay.start({ size: 9, foe: { who: 'lisu', name: 'Li Su' } }); const g = AIPlay.game, setup = eval(SETUP);
      const mv = setup(g, N, i => lost ? g.colorOf(i) === g.myColor : g.colorOf(i) !== g.myColor);
      AIPlay.change(S => { S.moves = mv; S.down = 0; }); AIPlay.maybeAI(); }, [N, lostForHer, SETUP]);
    await p.waitForTimeout(500); await hideAuth();
    const log = []; let res = null; const t0 = Date.now();
    while (Date.now() - t0 < 5 * 60000) {
      const s = await p.evaluate(() => { const g = AIPlay.game; return { n: g.S.moves.length, my: g.myTurn && !AIPlay.thinking, phase: g.phase, down: g.S.down || 0, result: g.S.result, status: AIPlay.status, me: g.myColor }; });
      if (!log.length || log[log.length - 1].n !== s.n) log.push({ n: s.n, down: s.down });
      if (s.phase !== 'play' || s.n >= N + extra) { res = s; break; }
      if (s.my) await p.evaluate(() => { const g = AIPlay.game, sz = g.S.size; for (let r = 0; r < sz; r++) for (let c = 0; c < sz; c++) if ((c + r) % 2 === 0 && g.legal(c, r)) return AIPlay.move(c, r); for (let r = 0; r < sz; r++) for (let c = 0; c < sz; c++) if (g.legal(c, r)) return AIPlay.move(c, r); AIPlay.move(-1, -1); });
      await p.waitForTimeout(200);
    }
    return { res, log };
  };
  if (want('ai')) {
    const before = await p.evaluate(() => { const pr = JSON.parse(localStorage.getItem('gt-progress') || '{}'); return { rank: JSON.stringify(pr.aiRank || null), ev: JSON.stringify(pr.ev || null) }; });
    let { res, log } = await ai(40, true, 30);
    await p.waitForTimeout(1200);
    const after = await p.evaluate(() => { const pr = JSON.parse(localStorage.getItem('gt-progress') || '{}'); return { rank: pr.aiRank || null, ev: JSON.stringify(pr.ev || null) }; });
    const txt = await p.evaluate(() => document.querySelector('#root').innerText.replace(/\s+/g, ' '));
    const wantTxt = res && (res.me === 1 ? 'B+R' : 'W+R');
    check(res && res.phase === 'finished' && res.result && res.result.how === 'resignation' && res.result.text === wantTxt && res.result.winner === res.me, `Li Su 9x9, lost for her: she resigns (${res ? `${res.phase}, ${JSON.stringify(res.result)} at move ${res.n}, you ${res.me === 1 ? 'Black' : 'White'}` : '–'}; "down" ${log.map(l => l.down).join(',')})`);
    check(res && res.n >= 40 && res.n <= 56, `Li Su: at move 40 or after, within a few of her turns (move ${res && res.n})`);
    check(/Li Su resigns\./.test(res && res.status || '') || /Li Su resigns\./.test(txt), `Li Su: "Li Su resigns." (status "${res && res.status}")`);
    check(/A win toward|Promoted/.test(res && res.status || txt), `Li Su: the rank series counts a win (${(res && res.status || '').slice(0, 120)}; series ${JSON.stringify(after.rank && after.rank.series)})`);
    check(after.ev !== before.ev && /ai:lisu/.test(after.ev), `Li Su: candies paid (the event ledger has an ai:lisu entry)`);
    await p.screenshot({ path: path.join(OUT, `${tag}-ai-resigned.png`) });
    ({ res, log } = await ai(20, true, 26));
    const firstDown4 = log.find(l => l.down >= 4);
    check(res && (res.phase !== 'finished' || res.n >= 40), `Li Su, lost for her from move 20: not before move 40 (${res ? `${res.phase} at move ${res.n}` : '–'}; "down" 4 first at move ${firstDown4 ? firstDown4.n : '–'})`);
    ({ res, log } = await ai(44, false, 16));
    check(res && !(res.result && res.result.how === 'resignation'), `Li Su, won for her: no resignation (${res ? `${res.phase} at move ${res.n}` : '–'}; "down" ${Math.max(0, ...log.map(l => l.down))})`);
  }
  check(!errs.length, `no console or page errors (${errs.length}${errs.length ? ': ' + errs[0].slice(0, 160) : ''})`);
  await ctx.close();
}

(async () => {
  fs.mkdirSync(OUT, { recursive: true });
  const b = await chromium.launch();
  for (const s of SIZES) try { await run(b, s); } catch (e) { fails++; console.log('FAIL ' + s + ': ' + e.message.split('\n')[0]); }
  await b.close();
  console.log(fails ? `resign-look: ${fails} failed` : 'resign-look: all ok');
  process.exit(fails ? 1 : 0);
})();
