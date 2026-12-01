// Baduk Society's season across two browsers, one username (main dc4d1ebc: town.js v51, app.js v200; the player: their
// progress reset after beating the Blue Hour duo). Live pages, the sync server played by the test: an in-memory row per
// username and kind behind script.google.com (GET reads, POST writes), shared by two browser contexts, A and B.
// 1. A plays a season on (pairs beaten, coins, bond, stamps, the Cup open) with a game under way, and syncs it up;
// 2. B, a fresh browser offline (the server down for it), starts a new season and plays a move, then comes online;
// 3. B syncs (B → server: A's season wins), A syncs (server → A): A's season in both, stamps, bond, coins and Cup as
//    they were; B's own copy kept aside in gt-town-prev; A's game still resumes;
// 4. two seasons as far along as each other: the newer save wins in both;
// 5. a player who starts over on purpose (the season cleared, a new one begun): what comes back after a sync.
// PLAYTEST_URL for the live site. Shots: out/town-sync/.
const { chromium } = require(require('child_process').execSync('npm root -g').toString().trim() + '/playwright');
const path = require('path'), fs = require('fs');
const BASE = (process.env.PLAYTEST_URL || 'http://localhost:8765') + '/index.html';
const OUT = path.join(__dirname, 'out/town-sync');
let fails = 0;
const check = (ok, w) => { if (!ok) fails++; console.log((ok ? 'ok   ' : 'FAIL ') + w); };
const note = w => console.log('NOTE ' + w);
const USER = 'playtest-sync-' + Date.now().toString(36);

// ---- the server: one row per username and kind
const rows = {}, down = new Set();   // (a context in `down` gets a 503: offline as far as the sync goes)
const server = ctxName => async route => {
  const req = route.request(), hdr = { 'access-control-allow-origin': '*', 'content-type': 'application/json' };
  if (down.has(ctxName)) return route.fulfill({ status: 503, headers: hdr, body: '{}' });
  if (req.method() === 'POST') { try { const b = JSON.parse(req.postData() || '{}'); rows[`${b.username}|${b.kind}`] = b.data; } catch (e) {} return route.fulfill({ status: 200, headers: hdr, body: '{"ok":true}' }); }
  const u = new URL(req.url()); return route.fulfill({ status: 200, headers: hdr, body: JSON.stringify({ data: rows[`${u.searchParams.get('username')}|${u.searchParams.get('kind')}`] || null }) });
};

async function page(b, name) {
  const ctx = await b.newContext({ viewport: { width: 1280, height: 800 }, serviceWorkers: 'block' });
  await ctx.route('**/script.google.com/**', server(name));
  await ctx.addInitScript(u => { try { if (!localStorage.getItem('gt-username')) localStorage.setItem('gt-username', u); } catch (e) {} }, USER);
  const p = await ctx.newPage(); p.setDefaultTimeout(15000);
  const ev0 = p.evaluate.bind(p); p.evaluate = async (...x) => { for (let t = 0; ; t++) try { return await ev0(...x); } catch (e) { if (t < 4 && /context was destroyed|navigation|is not defined/i.test(e.message)) { await p.waitForTimeout(800); continue; } throw e; } };
  p.errs = []; p.on('pageerror', e => { p.errs.push(e.message); console.log(`ERR ${name}`, e.message); });
  for (let t = 0; ; t++) try { await p.goto(BASE + '#/town', { waitUntil: 'load' }); break; } catch (e) { if (t > 1) throw e; await p.waitForTimeout(1500); }
  await p.waitForFunction(() => typeof Town !== 'undefined' && typeof Sync !== 'undefined', null, { timeout: 20000 }); await p.waitForTimeout(1500);
  await p.evaluate(() => { const m = document.getElementById('authModalBackdrop'); if (m) m.hidden = true; });
  return p;
}
const season = p => p.evaluate(() => { const s = Town.load(); if (!s) return null; return { name: s.name, coins: s.coins, played: s.played || 0, won: s.won || 0, beat: Object.keys(s.beat || {}).sort().join(','), bond: (s.partners.hana || {}).bond, stamps: Town.stamps(s), cup: JSON.stringify(s.cup || null), game: s.game ? { created: s.game.created, moves: s.game.moves.length, pair: s.game.pair && s.game.pair.id } : null, score: Town.progress({ s }) }; });
const sync = async p => { await p.evaluate(async () => { await Sync.saveProgress(); }); await p.waitForTimeout(300); };
const pull = async p => { await p.evaluate(async () => { await Sync.pullAndMerge(); }); await p.waitForTimeout(300); };
const fmt = s => s ? `${s.name}: score ${s.score}, coins ${s.coins}, beat ${s.beat || '-'}, bond ${s.bond}, stamps ${s.stamps}, cup ${s.cup}${s.game ? `, a game vs ${s.game.pair} at move ${s.game.moves}` : ''}` : 'none';

(async () => {
  fs.mkdirSync(OUT, { recursive: true });
  const b = await chromium.launch();
  // ---- 1. A: a season played on, a game under way, synced up
  const A = await page(b, 'A');
  await A.evaluate(() => { const s = Town.fresh('Ayla'); Object.assign(s, { coins: 245, played: 9, won: 5, beat: { kids: 1, rivals: 1, office: 1, club: 1, rival1: 1 }, wonWith: { hana: 1 }, partners: { hana: { bond: 6, seen: 9 } }, cup: { round: 1 } }); Town.save(s); });
  await A.goto(BASE + '#/town/club'); await A.waitForTimeout(800);
  await A.evaluate(() => { TownPlay.start('club'); }); await A.waitForTimeout(800);
  for (let i = 0; i < 60 && !(await A.evaluate(() => TownPlay.game.myTurn)); i++) await A.waitForTimeout(200);
  await A.evaluate(() => { const g = TownPlay.game; for (let r = 3; r < 19; r += 6) for (let c = 3; c < 19; c += 6) if (g.legal(c, r)) return TownPlay.move(c, r); });
  for (let i = 0; i < 60 && !(await A.evaluate(() => TownPlay.game.myTurn)); i++) await A.waitForTimeout(200);
  await sync(A);
  const a0 = await season(A);
  note(`A's season: ${fmt(a0)}`);
  check(!!rows[`${USER}|progress`], 'A synced up: the server holds a progress row');

  // ---- 2. B: fresh, offline, a new season started and a move played
  down.add('B');
  const B = await page(b, 'B');
  const intro = await B.evaluate(() => !!document.querySelector('.pt-intro'));
  check(intro, 'B, a fresh browser offline: the intro, a new season to start');
  await B.locator('.pt-intro input').fill('Bo'); await B.locator('.pt-intro button.primary').click(); await B.waitForTimeout(800);
  await B.goto(BASE + '#/town/park'); await B.waitForTimeout(800);
  await B.evaluate(() => { TownPlay.start('kids'); }); await B.waitForTimeout(800);
  for (let i = 0; i < 60 && !(await B.evaluate(() => TownPlay.game.myTurn)); i++) await B.waitForTimeout(200);
  await B.evaluate(() => { const g = TownPlay.game; for (let r = 2; r < 9; r += 2) for (let c = 2; c < 9; c += 2) if (g.legal(c, r)) return TownPlay.move(c, r); });
  await B.waitForTimeout(500);
  const b0 = await season(B);
  note(`B's new season (newer, offline): ${fmt(b0)}`);

  // ---- 3. B online: B → server, then server → A
  down.delete('B');
  await sync(B);
  const b1 = await season(B), prev = await B.evaluate(() => JSON.parse(localStorage.getItem('gt-town-prev') || '[]').map(x => ({ name: x.s && x.s.name, game: !!(x.s && x.s.game), at: x.at })));
  check(b1 && b1.name === 'Ayla' && b1.beat === a0.beat && b1.coins === a0.coins && b1.bond === a0.bond && b1.stamps === a0.stamps && b1.cup === a0.cup, `B after its sync: A's season (${fmt(b1)})`);
  check(prev.length >= 1 && prev[0].name === 'Bo', `B's own new season kept aside in gt-town-prev (${prev.map(x => `${x.name}${x.game ? ' with a game' : ''}`).join(', ') || 'empty'})`);
  await pull(A); await sync(A);
  const a1 = await season(A);
  check(a1 && a1.name === 'Ayla' && a1.beat === a0.beat && a1.coins === a0.coins && a1.bond === a0.bond && a1.stamps === a0.stamps && a1.cup === a0.cup, `A after syncing: its season intact (${fmt(a1)})`);
  await A.goto(BASE + '#/play'); await A.waitForTimeout(300); await A.goto(BASE + '#/town/play'); await A.waitForTimeout(1500);
  const ag = await A.evaluate(() => TownPlay.game && { created: TownPlay.game.S.created, moves: TownPlay.game.S.moves.length, pair: TownPlay.game.S.pair.id, hash: location.hash });
  check(ag && a0.game && ag.created === a0.game.created && ag.moves >= a0.game.moves && ag.pair === 'club' && ag.hash === '#/town/play', `A's game under way still resumes after the sync (${ag ? `vs ${ag.pair}, move ${ag.moves}, ${ag.hash}` : 'none'})`);
  await A.screenshot({ path: path.join(OUT, 'A-resumed.png') });
  // B reloaded: the season it now holds, on the page
  await B.reload(); await B.waitForTimeout(2000); await B.goto(BASE + '#/town'); await B.waitForTimeout(1200);
  const bPage = await B.evaluate(() => ({ intro: !!document.querySelector('.pt-intro'), s: Town.load() && Town.load().name }));
  check(!bPage.intro && bPage.s === 'Ayla', `B reloaded: the map with A's season, no intro (${JSON.stringify(bPage)})`);
  await B.screenshot({ path: path.join(OUT, 'B-after.png') });

  // ---- 4. two seasons as far along: the newer save wins
  const tieUser = USER + '-tie';
  // (a fresh username for each case: off the game page first, and any save already scheduled dropped, so nothing of the
  // last case is written into the new row)
  const switchUser = async (p, u) => { await p.goto(BASE + '#/town'); await p.waitForTimeout(500); await p.evaluate(u => { clearTimeout(Sync.saveTimer); Sync.saveTimer = null; localStorage.setItem('gt-username', u); Sync.username = u; }, u); await p.waitForTimeout(300); };
  for (const p of [A, B]) await switchUser(p, tieUser);
  await A.evaluate(() => { const s = Town.fresh('Older'); Object.assign(s, { played: 2, won: 1, beat: { kids: 1 } }); Town.save(s); });
  if (process.env.DEBUG_TIE) note(`tie: A saved Older: ${fmt(await season(A))}; progress.town ${await A.evaluate(() => { const p = JSON.parse(localStorage.getItem('gt-progress')); return p.town ? p.town.s.name + ' @' + p.town.at : 'none'; })}`);
  await sync(A);
  if (process.env.DEBUG_TIE) note(`tie: A after its sync: ${fmt(await season(A))}; server ${(() => { const r = rows[`${tieUser}|progress`]; return r ? 'row' : 'none'; })()}`);
  await A.waitForTimeout(50);
  await B.evaluate(() => { const s = Town.fresh('Newer'); Object.assign(s, { played: 2, won: 1, beat: { rivals: 1 } }); Town.save(s); });
  if (process.env.DEBUG_TIE) note(`tie: B saved Newer: ${fmt(await season(B))}`);
  await sync(B);
  if (process.env.DEBUG_TIE) note(`tie: B after its sync: ${fmt(await season(B))}`);
  await pull(A);
  const ta = await season(A), tb = await season(B);
  check(ta.name === 'Newer' && tb.name === 'Newer' && ta.score === tb.score, `equal progress (score ${ta.score}): the newer save in both (A ${ta.name}, B ${tb.name})`);

  // ---- 5. starting over on purpose: the season cleared, a new one begun, then a sync
  const reUser = USER + '-restart';
  await switchUser(A, reUser);
  await A.evaluate(() => { const s = Town.fresh('Veteran'); Object.assign(s, { played: 12, won: 8, beat: { kids: 1, rivals: 1, office: 1 }, coins: 300 }); Town.save(s); });
  await sync(A);
  // (there is no "start over" in the town; a player who wants one clears the site's data for it: gt-town and the synced copy)
  await A.evaluate(() => { localStorage.removeItem('gt-town'); const p = JSON.parse(localStorage.getItem('gt-progress') || '{}'); delete p.town; localStorage.setItem('gt-progress', JSON.stringify(p)); });
  await A.goto(BASE + '#/play'); await A.waitForTimeout(200); await A.goto(BASE + '#/town'); await A.reload(); await A.waitForTimeout(2500);
  const afterClear = await A.evaluate(() => ({ intro: !!document.querySelector('.pt-intro'), s: Town.load() && Town.load().name }));
  note(`starting over: the season cleared and the page reloaded (the sync pulls on load): ${afterClear.intro ? 'the intro shown' : `no intro, the season "${afterClear.s}" back`}`);
  if (afterClear.intro) {
    await A.locator('.pt-intro input').fill('Fresh'); await A.locator('.pt-intro button.primary').click(); await A.waitForTimeout(800);
    await sync(A);
  }
  const re = await season(A);
  note(`after the new start and a sync: "${re && re.name}" (${fmt(re)}); the old season ${re && re.name === 'Veteran' ? 'CAME BACK: a player can\'t start over while the old one is on the server' : 'stayed gone'}`);
  check(![...A.errs, ...B.errs].length, `no page errors (${[...A.errs, ...B.errs].length})`);
  await b.close();
  console.log(fails ? `town-sync-look: ${fails} failed` : 'town-sync-look: all ok');
  process.exit(fails ? 1 : 0);
})().catch(e => { console.log('FAIL ' + e.message.split('\n')[0]); process.exit(1); });
