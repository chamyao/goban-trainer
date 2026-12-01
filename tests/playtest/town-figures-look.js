// Baduk Society back to waist-up figures (main db552091; the user: "scrap the paint ins it looks uncanny go back to the
// waist up"), as a player meets them at 1280 and on a phone: in each place its people stand at the scene's foot (pictures
// loaded, inside the scene, the name above their heads, two pairs clear of each other); with two pairs, the one you're
// not talking to dimmed (.pt-vn.dim) and a tap swaps them; the rival pair's tag "· optional · new!"; the skate crew at
// 17k & 16k; "Next" naming the stamps before the rivals; your partner in the hall (.pt-hall-partner: their tier, or "has
// something to tell you" and the bond talk on a tap). In a real game: the partner's line in a bubble (.pt-bubble, their
// face and name) clear of the board and the controls, gone on their next turn. Two played-out losses to a pair: the next
// game with them has one hint more ("+1 after two tough losses").
// PLAYTEST_URL for the live site; PLAYTEST_SIZES (default 1280x800, iPhone 13). Shots: out/town-figures/.
const { chromium, devices } = require(require('child_process').execSync('npm root -g').toString().trim() + '/playwright');
const path = require('path'), fs = require('fs');
const BASE = (process.env.PLAYTEST_URL || 'http://localhost:8765') + '/index.html';
const SIZES = (process.env.PLAYTEST_SIZES || '1280x800,iPhone 13').split(',').map(s => s.trim());
const OUT = path.join(__dirname, 'out/town-figures');
let fails = 0;
const check = (ok, w) => { if (!ok) fails++; console.log((ok ? 'ok   ' : 'FAIL ') + w); };
const note = w => console.log('NOTE ' + w);
const save = (beat, extra = {}) => ({ name: 'Tester', coins: 50, partner: 'hana', partners: { hana: { bond: 2, seen: 1 } }, won: Object.keys(beat).length, beat, wonWith: { hana: 1 }, goals: {}, game: null, played: 3, ...extra });
const QUIET = (() => { const B = [[0,0],[2,0],[4,0],[6,0],[8,0],[1,2],[3,2],[5,2],[7,2],[0,4]], W = [[0,8],[2,8],[4,8],[6,8],[8,8],[1,6],[3,6],[5,6],[7,6],[8,4]]; const m = []; for (let i = 0; i < 10; i++) m.push(B[i], W[i]); return m; })();
// [what, save, place, the pairs expected (by id), who speaks first]
const PLACES = [
  ['the park', save({}), 'park', ['kids'], 'kids'],
  ['the skate park, the crew', save({ kids: 1 }), 'skate', ['rivals'], 'rivals'],
  ['the skate park, the crew and the rival pair', save({ kids: 1, rivals: 1 }), 'skate', ['rivals', 'rival1'], 'rival1'],
  ['the office plaza', save({ kids: 1, rivals: 1 }), 'plaza', ['office'], 'office'],
  ['the go club, the seniors', save({ kids: 1, rivals: 1, office: 1 }), 'club', ['club'], 'club'],
  ['the go club, the seniors and the rivals again', save({ kids: 1, rivals: 1, office: 1, club: 1, rival1: 1 }), 'club', ['club', 'rival2'], 'rival2'],
];

async function run(b, size) {
  const m = size.match(/^(\d+)x(\d+)$/), opts = m ? { viewport: { width: +m[1], height: +m[2] } } : { ...devices[size] }, touch = !!opts.hasTouch;
  const ctx = await b.newContext({ ...opts, serviceWorkers: 'block' }), p = await ctx.newPage(), tag = size.replace(/\s+/g, '').toLowerCase();
  p.setDefaultTimeout(8000);
  const errs = [];
  p.on('pageerror', e => { errs.push(e.message); console.log('ERR', e.message); });
  await p.route('**/script.google.com/**', r => r.fulfill({ status: 404, body: '' }));
  const tap = async loc => { if (touch) await loc.tap(); else await loc.click(); };
  for (let t = 0; ; t++) try { await p.goto(BASE + '#/town', { waitUntil: 'load' }); await p.waitForTimeout(1500); break; } catch (e) { if (t > 1) throw e; await p.waitForTimeout(1500); }
  console.log(`--- ${size} (${await p.evaluate(() => innerWidth)}px)`);
  const go = async (st, hash) => { await p.evaluate(s => localStorage.setItem('gt-town', JSON.stringify(s)), st); await p.goto(BASE + '#/play'); await p.waitForTimeout(150); await p.goto(BASE + hash); await p.waitForTimeout(1300);
    await p.evaluate(() => { const m = document.getElementById('authModalBackdrop'); if (m) m.hidden = true; }); };
  const scene = () => p.evaluate(() => {
    const sc = document.querySelector('.pt-scene'); if (!sc) return null; sc.scrollIntoView({ block: 'center' });
    const r = e => { const q = e.getBoundingClientRect(); return { x: q.left, y: q.top, r: q.right, b: q.bottom, w: q.width, h: q.height }; };
    return { sc: r(sc), painted: sc.classList.contains('pt-painted-people'), hot: sc.querySelectorAll('.pt-hot').length, talk: ((document.querySelector('.pt-talk .pt-talkbox b') || {}).textContent || ''),
      people: [...sc.querySelectorAll('.pt-vn')].map(e => { const imgs = [...e.querySelectorAll('.pt-figs img')], t = e.querySelector('.pt-tag'), figs = e.querySelector('.pt-figs');
        return { name: e.getAttribute('aria-label'), dim: e.classList.contains('dim'), hall: e.classList.contains('pt-hall-partner'), op: getComputedStyle(e).opacity, filter: getComputedStyle(e).filter,
          imgs: imgs.map(i => i.complete && i.naturalWidth > 0), figs: figs ? r(figs) : null, tag: t ? r(t) : null, tagText: t ? t.innerText.replace(/\s+/g, ' ') : '', box: r(e) }; }) }; });
  const ov = (a, c) => a && c ? Math.max(0, Math.min(a.r, c.r) - Math.max(a.x, c.x)) * Math.max(0, Math.min(a.b, c.b) - Math.max(a.y, c.y)) : 0;
  const inS = (q, S) => q && q.x >= S.x - 1 && q.r <= S.r + 1 && q.y >= S.y - 1 && q.b <= S.b + 1;
  // 1. the places
  for (const [what, st, place, ids, first] of PLACES) {
    await go(st, `#/town/${place}`);
    const names = await p.evaluate(ids => ids.map(id => Town.pair(id).name), ids), firstName = await p.evaluate(id => Town.pair(id).name, first);
    const S = await scene();
    check(S && !S.painted && !S.hot && S.people.length === ids.length && names.every(n => S.people.some(x => x.name === n)), `${what}: waist-up figures, no painted-in people (${S && S.people.map(x => x.name).join(', ')})`);
    for (const x of S.people) {
      check(x.imgs.length === 2 && x.imgs.every(Boolean) && inS(x.figs, S.sc), `${what}: ${x.name}: two pictures, loaded, inside the scene`);
      check(inS(x.tag, S.sc) && x.tag.b <= x.figs.y + x.figs.h * 0.25, `${what}: ${x.name}: the name above their heads, inside the scene ("${x.tagText}"; tag ${Math.round(x.tag.y)}–${Math.round(x.tag.b)}, pictures from ${Math.round(x.figs.y)})`);
    }
    if (S.people.length === 2) {
      const [a, c] = S.people;
      check(!ov(a.tag, c.tag) && ov(a.figs, c.figs) / Math.min(a.figs.w * a.figs.h, c.figs.w * c.figs.h) < 0.05, `${what}: the two pairs clear of each other (tags ${Math.round(ov(a.tag, c.tag))} px², pictures ${Math.round(ov(a.figs, c.figs))} px²)`);
      const lit = S.people.filter(x => !x.dim).map(x => x.name);
      check(lit.length === 1 && lit[0] === firstName && S.talk === firstName, `${what}: ${firstName} speak first, the other pair dimmed (lit: ${lit.join(', ')}; dimmed shows as opacity ${S.people.find(x => x.dim)?.op}, ${S.people.find(x => x.dim)?.filter}; talking: ${S.talk})`);
      const other = S.people.find(x => x.dim);
      await tap(p.locator(`.pt-scene .pt-vn[aria-label="${other.name}"]`)); await p.waitForTimeout(500);
      const S2 = await scene(), lit2 = S2.people.filter(x => !x.dim).map(x => x.name);
      check(lit2.length === 1 && lit2[0] === other.name && S2.talk === other.name, `${what}: a tap on ${other.name} lights them and dims the other (lit: ${lit2.join(', ')}; talking: ${S2.talk})`);
    }
    for (const x of S.people) { const id = ids[names.indexOf(x.name)], pr = await p.evaluate(id => { const q = Town.now(Town.pair(id), JSON.parse(localStorage.getItem('gt-town'))); return { kyu: [q.a.kyu, q.b.kyu], rival: !!q.rival, main: !!q.main }; }, id), beat = (st.beat || {})[id];
      const word = beat ? (pr.main ? ' · stamp ✓' : ' · beaten') : pr.rival ? ' · optional · new!' : '';
      check(x.tagText.endsWith(`${pr.kyu[0]}k & ${pr.kyu[1]}k${word}`), `${what}: ${x.name}'s tag "${x.tagText}" (expected "…${pr.kyu[0]}k & ${pr.kyu[1]}k${word}")`); }
    if (place === 'skate' && ids.length === 1) check(S.people[0].tagText.includes('17k & 16k'), `the skate crew at 17k & 16k ("${S.people[0].tagText}")`);
    await p.screenshot({ path: path.join(OUT, `${tag}-${what.replace(/[^a-z]+/gi, '-').toLowerCase()}.png`) });
  }
  // "Next": the stamps before the rivals
  await go(save({ kids: 1, rivals: 1 }), '#/town');
  const nx = await p.evaluate(() => (document.querySelector('.pt-next') || {}).textContent || '');
  check(/stamp from two from the office/i.test(nx) && !/Blue Hour/.test(nx), `"Next" after the skate crew: the next stamp, not the rivals ("${nx}")`);
  await go(save({ kids: 1, rivals: 1, office: 1, club: 1 }, { cup: { round: 0 } }), '#/town');
  const nx2 = await p.evaluate(() => (document.querySelector('.pt-next') || {}).textContent || '');
  note(`"Next" with all four stamps and the rivals unbeaten: "${nx2}"`);
  // 2. the hall: your partner, their tier; with a bond talk waiting, "has something to tell you" and the talk on a tap
  for (const [what, st] of [['the hall', save({ kids: 1 })], ['the hall, a bond talk waiting', save({ kids: 1 }, { partners: { hana: { bond: 2, seen: 0 } } })]]) {
    await go(st, '#/town/hall');
    const S = await scene(), hp = S && S.people.find(x => x.hall);
    const waiting = /waiting/.test(what);
    check(hp && hp.name === 'Hana' && hp.imgs.length === 1 && hp.imgs[0] && inS(hp.figs, S.sc) && inS(hp.tag, S.sc), `${what}: Hana stands there (${hp ? `"${hp.tagText}"` : 'no partner figure'})`);
    check(hp && (waiting ? /has something to tell you/.test(hp.tagText) : /Teammate/.test(hp.tagText)), `${what}: her tag says ${waiting ? '"has something to tell you"' : 'her tier, Teammate'} ("${hp && hp.tagText}")`);
    if (hp) { await tap(p.locator('.pt-scene .pt-hall-partner')); await p.waitForTimeout(700);
      const t = await p.evaluate(() => (document.querySelector('.pt-talkbox') || {}).innerText || '');
      check(waiting ? /Hana · Teammate/.test(t) : /^Hana\s*\n?\s*"/.test(t.trim()), `${what}: a tap on Hana: ${waiting ? 'her bond talk' : 'her greeting'} ("${t.replace(/\s+/g, ' ').slice(0, 90)}")`); }
    await p.screenshot({ path: path.join(OUT, `${tag}-${what.replace(/[^a-z]+/gi, '-').toLowerCase()}.png`) });
  }
  // 3. two played-out losses to the park's pair: the next game, one hint more
  await go(save({}, { partners: { hana: { bond: 2, seen: 1 } } }), '#/town/park');
  const lv = await p.evaluate(() => Town.level(2));
  for (let i = 0; i < 2; i++) { await p.evaluate(() => TownPlay.start('kids')); await p.waitForTimeout(900);
    await p.evaluate(Q => TownPlay.change(S => { S.moves = Q.map(x => x.slice()); S.phase = 'finished'; S.result = { winner: 2, how: 'score', text: 'W+10.5' }; }), QUIET); await p.waitForTimeout(500); }
  await tap(p.locator('.pt-result button', { hasText: 'Play them again' })); await p.waitForTimeout(1000);
  const th = await p.evaluate(() => ({ hints: TownPlay.game.S.hints, tough: TownPlay.game.S.toughHint, row: (document.querySelector('.pt-hints') || {}).textContent || '', streak: JSON.parse(localStorage.getItem('gt-town')).streak }));
  check(th.tough && th.hints === lv + 1 && /\+1 after two tough losses/.test(th.row), `two losses in a row to the Lee siblings: one hint more (${th.hints} = bond ${lv} + 1; "${th.row}"; streak ${JSON.stringify(th.streak)})`);
  await p.screenshot({ path: path.join(OUT, `${tag}-tough-hint.png`) });
  // a win resets it
  await p.evaluate(() => TownPlay.change(S => { S.phase = 'finished'; S.result = { winner: 1, how: 'score', text: 'B+5.5' }; })); await p.waitForTimeout(500);
  await p.evaluate(() => TownPlay.start('kids')); await p.waitForTimeout(900);
  const th2 = await p.evaluate(() => ({ hints: TownPlay.game.S.hints, tough: !!TownPlay.game.S.toughHint }));
  check(!th2.tough && th2.hints === lv, `after a win, the next game with them is back to ${lv} hints (${th2.hints})`);
  // 4. the partner's bubble in a real game
  await go(save({}), '#/town/park');
  await p.evaluate(() => TownPlay.start('kids')); await p.waitForTimeout(1500);
  let bub = null, gone = null;
  for (let i = 0; i < 400; i++) {
    const q = await p.evaluate(() => { const g = TownPlay.game, b2 = document.querySelector('.pt-bubble'), r = e => { const R = e.getBoundingClientRect(); return { x: R.left, y: R.top, r: R.right, b: R.bottom }; };
      return { n: g.S.moves.length, seat: g.seat(g.S.moves.length), my: g.myTurn, phase: g.phase, bub: b2 ? { text: b2.innerText.replace(/\s+/g, ' '), face: !!(b2.querySelector('img') || {}).naturalWidth, box: r(b2), board: r(document.querySelector('#root .board-card svg') || document.body),
        ctrls: [...document.querySelectorAll('#root button')].filter(x => x.getBoundingClientRect().height && !b2.contains(x)).map(x => ({ t: x.textContent.trim().slice(0, 20), ...r(x) })) } : null }; });
    if (q.bub && !bub) { bub = { ...q.bub, n: q.n }; await p.screenshot({ path: path.join(OUT, `${tag}-bubble.png`) }); }
    if (bub && !q.bub && gone == null) gone = q.n;
    if (q.phase !== 'play' || q.n >= 20 || (bub && gone != null)) break;   // (a line stays a round since town.js v40: up to 4 moves)
    if (q.my) await p.evaluate(() => { const g = TownPlay.game; for (const [x, y] of [[4, 4], [2, 6], [6, 2], [2, 2], [6, 6], [4, 2], [2, 4], [6, 4], [4, 6]]) if (g.legal(x, y)) return TownPlay.move(x, y); });
    await p.waitForTimeout(150);
  }
  check(!!bub && /^Hana: \S/.test(bub.text) && bub.face, `the partner's line in a bubble, with her face (${bub ? `at move ${bub.n}: "${bub.text}"` : 'no bubble'})`);
  if (bub) {
    const onBoard = ov(bub.box, bub.board), onCtrl = bub.ctrls.filter(c => ov(bub.box, c) > 0).map(c => c.t);
    check(!onBoard && !onCtrl.length, `the bubble clear of the board and the controls (board ${Math.round(onBoard)} px²${onCtrl.length ? '; over ' + onCtrl.join(', ') : ''})`);
    check(gone != null && gone >= bub.n + 3 && gone <= bub.n + 6, `the bubble stays a round, then goes (shown at move ${bub.n}, gone at move ${gone})`);
  }
  check(!errs.length, `no page errors (${errs.length})`);
  await ctx.close();
}
(async () => {
  fs.mkdirSync(OUT, { recursive: true });
  const b = await chromium.launch();
  for (const s of SIZES) { try { await run(b, s); } catch (e) { fails++; console.log(`FAIL ${s}: ${e.message.split('\n')[0]}`); } }
  await b.close();
  console.log(fails ? `town-figures-look: ${fails} failed` : 'town-figures-look: all ok');
})();
