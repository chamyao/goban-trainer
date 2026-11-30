// Baduk Society's story as a player meets it (main d05c1ddd; docs/baduk-society-plan.md, "Story and progression"), at
// 1280 and on a phone, from a fresh save: the arrival (Hana's line about the bowls and the Cup) and the four empty
// stamps; the park's pair lost early (no pay), lost played out (+2, bond +1, "Play them again"), then won (the stamp,
// bond tier 1 "Teammate" and its bar, the first goal, the skate park opening); the rematch ladder (a rank stronger, 5
// coins more); the bond talk at the hall; the skate crew, then the rival pair (the Blue Hour duo) appearing there; the
// office and the club (Yuna, the fourth stamp, the Cup open, the rivals again); the Society Cup at the hall: a loss ends
// the run, then the quarter-final, semi-final and final won to champion. The ends of the games are set by hand (as
// tests/playtest/town.js does); a played-out loss gets twenty quiet stones first. Every result panel, talk box and the
// hall: inside the screen, nothing cut off, no sideways scroll, nothing overlapping its text. Then a real game for the
// partner's lines (after their 2nd move) and the "Ask" hint in their style (Hana's and Kai's on the same position).
// PLAYTEST_URL for the live site; PLAYTEST_SIZES (default 1280x800, iPhone 13). Screenshots: out/town-story/.
const { chromium, devices } = require(require('child_process').execSync('npm root -g').toString().trim() + '/playwright');
const path = require('path'), fs = require('fs');
const BASE = (process.env.PLAYTEST_URL || 'http://localhost:8765') + '/index.html';
const SIZES = (process.env.PLAYTEST_SIZES || '1280x800,iPhone 13').split(',').map(s => s.trim());
const OUT = path.join(__dirname, 'out/town-story');
let fails = 0;
const check = (ok, w) => { if (!ok) fails++; console.log((ok ? 'ok   ' : 'FAIL ') + w); };
const note = w => console.log('NOTE ' + w);
// twenty quiet moves (no captures), Black and White in turn: a loss "played out"
const QUIET = (() => { const B = [[0,0],[2,0],[4,0],[6,0],[8,0],[1,2],[3,2],[5,2],[7,2],[0,4]], W = [[0,8],[2,8],[4,8],[6,8],[8,8],[1,6],[3,6],[5,6],[7,6],[8,4]]; const m = []; for (let i = 0; i < 10; i++) m.push(B[i], W[i]); return m; })();
// on 19x19 (the main game since 6533505f) a game counts as played from 60 moves: sixty quiet stones, Black and White in turn
const QUIET19 = (() => { const m = []; for (let k = 0; k < 30; k++) { const c = (k % 10) * 2; m.push([c, [1, 5, 9][Math.floor(k / 10)]], [c, [11, 15, 18][Math.floor(k / 10)]]); } return m; })();

async function run(b, size) {
  const m = size.match(/^(\d+)x(\d+)$/), opts = m ? { viewport: { width: +m[1], height: +m[2] } } : { ...devices[size] }, touch = !!opts.hasTouch;
  const ctx = await b.newContext({ ...opts, serviceWorkers: 'block' }), p = await ctx.newPage(), tag = size.replace(/\s+/g, '').toLowerCase();
  p.setDefaultTimeout(8000);
  const errs = [];
  p.on('pageerror', e => { errs.push(e.message); console.log('ERR', e.message); });
  await p.route('**/script.google.com/**', r => r.fulfill({ status: 404, body: '' }));
  await p.route('**/api.github.com/**', r => r.fulfill({ status: 404, body: '' }));
  // the people in a place: painted into its scene (.pt-hot, a hotspot over them: town.js v19) or the stand-ins (.pt-pair)
  const PEOPLE = '.pt-scene .pt-hot, .pt-scene .pt-pair';
  const painted = async () => { for (let i = 0; i < 20 && !(await p.evaluate(() => { const s = document.querySelector('.pt-scene'); return !s || s.classList.contains('pt-painted-people'); })); i++) await p.waitForTimeout(150); };
  const tap = async loc => { if (touch) await loc.tap(); else await loc.click(); };
  const shot = n => p.screenshot({ path: path.join(OUT, `${tag}-${n}.png`), fullPage: true });
  const dismiss = async () => { for (let i = 0; i < 4; i++) { const c = p.locator('button', { hasText: /^Cancel$/ }).filter({ visible: true }); if (!(await c.count())) break; await c.first().click({ timeout: 1500 }).catch(() => {}); await p.waitForTimeout(250); } };
  const st = () => p.evaluate(() => JSON.parse(localStorage.getItem('gt-town')));
  // a box laid out right: inside the screen, its texts not cut off, no sideways scroll, nothing over its text
  const laid = async (sel, what) => {
    const r = await p.evaluate(s => { const e = document.querySelector(s); if (!e) return null;
      const R = e.getBoundingClientRect(), W = innerWidth, cut = [], over = [];
      for (const t of e.querySelectorAll('*')) { if (!t.childNodes.length || ![...t.childNodes].some(n => n.nodeType === 3 && n.textContent.trim())) continue;
        const B = t.getBoundingClientRect(); if (!B.width) continue;
        if (t.scrollWidth > t.clientWidth + 1 && getComputedStyle(t).overflow !== 'visible') cut.push(t.textContent.trim().slice(0, 30));
        if (B.right > W + 1 || B.left < -1) cut.push(`off screen: ${t.textContent.trim().slice(0, 30)}`);
        t.scrollIntoView({ block: 'center' });   // (not under the site's sticky header)
        const B2 = t.getBoundingClientRect(), x = B2.left + Math.min(B2.width / 2, 10), y = B2.top + B2.height / 2, top = document.elementFromPoint(x, y);
        if (top && !(top === t || t.contains(top) || top.contains(t) || e.contains(top))) over.push(`${t.textContent.trim().slice(0, 24)} under ${top.tagName.toLowerCase()}.${String(top.className).slice(0, 24)}`); }
      return { w: Math.round(R.width), x: Math.round(R.left), r: Math.round(R.right), W, sx: document.documentElement.scrollWidth > W + 1, cut, over, text: e.innerText }; }, sel);
    if (!r) { check(false, `${what}: ${sel} shown`); return null; }
    check(r.x >= -1 && r.r <= r.W + 1 && !r.sx && !r.cut.length && !r.over.length, `${what}: laid out (${r.x}–${r.r} of ${r.W}px${r.sx ? ', sideways scroll' : ''}${r.cut.length ? '; cut: ' + r.cut.join(' | ') : ''}${r.over.length ? '; covered: ' + [...new Set(r.over)].slice(0, 3).join(' | ') : ''})`);
    return r;
  };
  // a game's end, set by hand: won, a played-out loss (twenty quiet stones first) or an early resign
  const end = async how => { await p.evaluate(([how, Q]) => TownPlay.change(S => {
    if (how === 'played') S.moves = (S.size === 19 ? Q[1] : Q[0]).map(x => x.slice());
    S.phase = 'finished'; S.result = how === 'won' ? { winner: 1, how: 'score', text: 'B+5.5' } : how === 'played' ? { winner: 2, how: 'score', text: 'W+10.5' } : { winner: 2, how: 'resignation' }; }), [how, [QUIET, QUIET19]]);
    await p.waitForTimeout(700); };
  const result = () => p.evaluate(() => { const e = document.querySelector('.pt-result'); return e ? { head: (e.querySelector('.pt-res-head') || {}).textContent || '', text: e.innerText, again: !!([...e.querySelectorAll('button')].find(b => /Play them again/.test(b.textContent))) } : null; });
  let bond0 = 0;
  const bondChecks = async what => {
    const v = await p.evaluate(() => { const s = JSON.parse(localStorage.getItem('gt-town')), pts = s.partners[s.partner].bond || 0, b = Town.bondView(pts), e = document.querySelector('.pt-result .pt-bond');
      return { pts, l: b.l, name: b.name, next: b.next, frac: b.frac, t: e ? e.textContent : '', w: e ? (e.querySelector('.pt-bond-bar i') || {}).style.width : '', up: !!([...document.querySelectorAll('.pt-result .pt-res-up')].find(x => /bond level/.test(x.textContent))), upText: ([...document.querySelectorAll('.pt-result .pt-res-up')].find(x => /bond level/.test(x.textContent)) || {}).textContent || '' }; });
    const l0 = await p.evaluate(x => Town.level(x), bond0), want = `Bond ${v.l} · ${v.name}${v.next == null ? 'max' : `${v.pts}/${v.next}`}`;
    check(v.t === want && v.w === `${Math.round(v.frac * 100)}%`, `${what}: the bond bar reads "${v.t}", filled ${v.w} (the save: ${v.pts} points, "${want}")`);
    check(v.up === (v.l > l0), `${what}: ${v.l > l0 ? `a new tier, "${v.upText}"` : `no new tier (level ${v.l}), no tier line`}`);
    bond0 = v.pts; };
  const fresh = async what => { await p.waitForTimeout(600); const d = await p.evaluate(() => ({ result: !!document.querySelector('.pt-result'), head: (document.querySelector('.pt-result .pt-res-head') || {}).textContent || '', moves: TownPlay.game.S.moves.length, phase: TownPlay.game.phase, vs: (document.querySelector('.pt-play') || {}).innerText?.match(/PAIR GO · [^\n]*/)?.[0] || '' }));
    if (d.result) await shot(`stale-${what.replace(/[^a-z]+/gi, '-').toLowerCase()}`);
    check(!d.result && d.phase === 'play' && d.moves === 0, `${what}: the screen shows the new game (${d.result ? `still the last game's result, "${d.head}"` : 'no result panel'}; ${d.vs}; the game: ${d.phase}, ${d.moves} moves)`); };
  const goPlace = async name => { await p.goto(BASE + '#/town'); await p.waitForTimeout(900); const row = p.locator('.pt-place-row', { hasText: name }).filter({ visible: true });
    await tap((await row.count()) ? row.first() : p.locator('.pt-pin', { hasText: name })); await p.waitForTimeout(1000); await painted(); };
  const playPair = async (name) => { const pr = p.locator(PEOPLE, { hasText: name }); await tap(pr.first()); await p.waitForTimeout(400); await tap(p.locator('.pt-talk button.primary')); await p.waitForTimeout(1200); };
  const backToTown = async () => { await tap(p.locator('button', { hasText: 'Back to town' })); await p.waitForTimeout(1000); await painted(); };

  // 1. the arrival
  for (let t = 0; ; t++) try { await p.goto(BASE + '#/town', { waitUntil: 'load' }); await p.waitForTimeout(1200);
    await p.evaluate(() => { for (const k of Object.keys(localStorage)) if (/^gt-town/.test(k)) localStorage.removeItem(k); });
    await p.goto(BASE + '#/town', { waitUntil: 'load' }); await p.waitForTimeout(1500); break; } catch (e) { if (t > 1) throw e; await p.waitForTimeout(1500); }
  await dismiss();
  const W = await p.evaluate(() => innerWidth);
  console.log(`--- ${size} (${W}px)`);
  const intro = await laid('.pt-intro', 'the arrival');
  check(intro && /bowls/.test(intro.text) && /Cup/.test(intro.text) && /stamp/i.test(intro.text), `the arrival: Hana sees the bowls, the Cup, the stamps ("${intro && intro.text.replace(/\s+/g, ' ').slice(0, 140)}…")`);
  await shot('1-arrival');
  await p.locator('.pt-intro input').fill('Tester'); await tap(p.locator('.pt-intro button.primary')); await p.waitForTimeout(900);
  const top0 = await p.evaluate(() => ({ stamps: [...document.querySelectorAll('.pt-top .pt-stamps i')].map(i => i.className), bond: (document.querySelector('.pt-top .pt-bond') || {}).textContent || '', text: (document.querySelector('.pt-top') || {}).innerText || '' }));
  check(top0.stamps.length === 4 && !top0.stamps.some(c => /on|got|done|have/.test(c)), `the top bar: four empty stamps (${top0.stamps.join(', ')})`);
  check(/Bond 0 · Acquaintance/.test(top0.bond) && /0\/2/.test(top0.bond), `the top bar: the bond, "${top0.bond.trim()}"`);
  await laid('.pt-top', 'the top bar');
  // 2. the park: an early resign, a played-out loss, then a win
  await goPlace('Riverside park'); await playPair('Lee siblings');
  await end('early'); let R = await result();
  check(R && /Resigned/.test(R.head) && /No coins or bond/.test(R.text), `an early resign: "${R && R.head}", no pay ("${R && R.text.replace(/\s+/g, ' ').slice(0, 90)}")`);
  let s = await st(); check(s.coins === 0 && (s.partners.hana.bond || 0) === 0, `an early resign pays nothing (coins ${s.coins}, bond ${s.partners.hana.bond || 0})`);
  if (R && R.again) { await tap(p.locator('.pt-result button', { hasText: 'Play them again' })); await fresh('"Play them again" (after an early resign)'); }
  else { note('no "Play them again" after an early resign'); await backToTown(); await playPair('Lee siblings'); }
  check(await p.evaluate(() => location.hash === '#/town/play' && TownPlay.game.S.moves.length === 0 && TownPlay.game.phase === 'play'), '"Play them again": a new game with them');
  await end('played'); R = await result();
  check(R && /You lost · W\+10\.5/.test(R.head) && /🪙 \+2/.test(R.text) && R.again, `a played-out loss: "${R && R.head}", +2 coins, "Play them again" (${R && R.again})`);
  const their = await p.evaluate(() => !!document.querySelector('.pt-result .pt-res-their'));
  check(R && /Hana: "/.test(R.text), `the partner's line ("${R && (R.text.match(/Hana: "[^"]*"/) || [''])[0]}")`);
  const theirT = await p.evaluate(() => (document.querySelector('.pt-result .pt-res-their') || {}).textContent || '');
  check(their && theirT.length > 4, `a loss to a town pair: the opponents' line ("${theirT}")`);
  await laid('.pt-result', 'the loss panel'); await shot('2-loss');
  s = await st(); check(s.coins === 2 && (s.partners.hana.bond || 0) === 0, `a played-out loss pays 2 coins, no bond (round 2) (coins ${s.coins}, bond ${s.partners.hana.bond || 0})`);
  await tap(p.locator('.pt-result button', { hasText: 'Play them again' })); await fresh('"Play them again" (after a loss)');
  await end('won'); R = await result();
  check(R && /You won · B\+5\.5/.test(R.head) && /🪙 \+10/.test(R.text), `a win: "${R && R.head}", +10 coins`);
  check(R && /Stamp collected! \(1\/4\)/.test(R.text) && /Win your first pair game/.test(R.text) && /Skate park is open/.test(R.text),
    `the win's panel: the stamp, the goal, the next place ("${R && R.text.replace(/\s+/g, ' ').slice(0, 260)}")`);
  await bondChecks('the first win');
  await laid('.pt-result', 'the win panel'); await shot('3-win');
  await backToTown();
  check(await p.evaluate(() => location.hash) === '#/town/park', '"Back to town": the park');
  // 3. the rematch ladder: a rank stronger, more coins
  const lad = await p.evaluate(P => ({ tag: ([...document.querySelectorAll(P)].map(e => e.querySelector('.pt-tag, .pt-hot-tag')).find(Boolean) || {}).textContent || '', talk: (document.querySelector('.pt-talk') || {}).innerText || '' }), PEOPLE);
  check(/19k & 18k · stamp ✓/.test(lad.tag) && /1 rank stronger/.test(lad.talk) && /15 coins/.test(lad.talk), `the rematch ladder: "${lad.tag}"; "${(lad.talk.match(/They've been[^.]*\.[^.]*\./) || [lad.talk.slice(0, 120)])[0]}"`);
  await laid('.pt-talk', 'the rematch talk box');
  // the "Next" path on the town's pages
  const nxt = await p.evaluate(() => { const a = document.querySelector('.pt-next'); return a ? { t: a.textContent, href: a.getAttribute('href') } : null; });
  check(nxt && /^Next: .+ →$/.test(nxt.t) && /^#\/town\/\w+$/.test(nxt.href), `the town's "Next" path: "${nxt && nxt.t}" → ${nxt && nxt.href}`);
  // a gift at the shop (one a game played): bond to the next tier
  await goPlace('Corner shop');
  const gifts = await p.evaluate(() => [...document.querySelectorAll('.pt-gift')].map(b => ({ t: b.textContent, off: b.disabled })));
  check(gifts.length === 3 && gifts.some(g => !g.off), `the shop's gifts (${gifts.map(g => g.t + (g.off ? ' (no)' : '')).join(', ')})`);
  const gi = gifts.findIndex(g => !g.off && /\+1 bond/.test(g.t));
  if (gi >= 0) { await tap(p.locator('.pt-gift').nth(gi)); await p.waitForTimeout(700); }
  const after1 = await p.evaluate(() => ({ s: JSON.parse(localStorage.getItem('gt-town')), gifts: [...document.querySelectorAll('.pt-gift')].map(b => b.disabled), msg: (document.querySelector('.pt-panel .meta-sub:last-child') || {}).textContent || '' }));
  check(after1.s.partners.hana.bond === bond0 + 1 && after1.gifts.every(Boolean) && /has had a gift/.test(after1.msg), `a gift: bond ${bond0} → ${after1.s.partners.hana.bond}; then the shelf waits for a game ("${after1.msg}")`);
  bond0 = after1.s.partners.hana.bond;
  await laid('.pt-talk', 'the shop');
  // 4. the bond talk at the hall
  await goPlace('Society hall');
  const tb = p.locator('button', { hasText: 'Talk with Hana ★' });
  check(await tb.count() === 1, 'the hall offers "Talk with Hana ★"');
  if (await tb.count()) { await tap(tb); await p.waitForTimeout(700);
    const sc = await p.evaluate(() => (document.querySelector('.pt-talkbox') || {}).innerText || '');
    check(/Hana · Teammate/.test(sc) && sc.replace(/Hana · Teammate|Back/g, '').trim().length > 20, `the bond scene: "${sc.replace(/\s+/g, ' ').slice(0, 120)}"`);
    await laid('.pt-talkbox', 'the bond scene'); await shot('4-bond-scene');
    await tap(p.locator('.pt-talkbox button', { hasText: 'Back' })); await p.waitForTimeout(700);
    check(!(await p.locator('button', { hasText: 'Talk with Hana ★' }).count()), 'told once: no star after');
    const hb = await p.evaluate(() => [...document.querySelectorAll('.pt-partner')].map(e => (e.querySelector('b') || {}).textContent + ': ' + ((e.querySelector('.pt-bond') || {}).textContent || '—')));
    check(hb.some(x => new RegExp(`^Hana: Bond 1 · Teammate${bond0}/5`).test(x)), `the partners' bond bars (${hb.join('; ')})`); }
  await laid('.pt-cup', 'the Cup panel (locked)');
  const cup0 = await p.evaluate(() => (document.querySelector('.pt-cup') || {}).innerText || '');
  check(/Collect the four stamps to enter: 1\/4/.test(cup0), `the Cup, locked: "${cup0.replace(/\s+/g, ' ').trim()}"`);
  // 5. the skate park: the crew (Kai, stamp 2), then the rival pair appears
  await goPlace('Skate park'); await playPair('skate crew'); await end('won'); R = await result();
  await bondChecks('the skate crew');
  check(R && /Stamp collected! \(2\/4\)/.test(R.text) && /Kai wants to team up/.test(R.text), `the skate crew beaten: stamp 2, Kai ("${R && R.text.replace(/\s+/g, ' ').slice(0, 200)}")`);
  await backToTown();
  const riv = await p.evaluate(P => ({ pairs: [...document.querySelectorAll(P)].map(e => e.getAttribute('aria-label') + (e.classList.contains('rival') || e.classList.contains('new') ? ' (rival)' : '') + ': ' + ((e.querySelector('.pt-tag small, .pt-hot-tag small') || {}).textContent || '')), talk: (document.querySelector('.pt-talk') || {}).innerText || '' }), PEOPLE);
  const R1 = await p.evaluate(() => { const r = Town.pair('rival1'); return `${AIRank.text(r.a.kyu)} & ${AIRank.text(r.b.kyu)}`; });
  check(riv.pairs.some(x => x.startsWith(`The Blue Hour duo (rival): ${R1} · optional · new!`)) && /Dae-ho: So you're the new pair/.test(riv.talk), `the rival pair at the skate park, speaking first (${riv.pairs.join('; ')}; "${riv.talk.slice(0, 80)}")`);
  // the two pairs side by side in the scene: their figures and tags clear of each other
  // what shows of them: the people (their pictures' painted pixels are what the eye sees; their boxes) and the name tags
  const two = await p.evaluate(P => { const pairs = [...document.querySelectorAll(P)].filter(e => e.querySelector('small')), sc = document.querySelector('.pt-scene').getBoundingClientRect();
    const ov = (a, b) => Math.max(0, Math.min(a.right, b.right) - Math.max(a.left, b.left)) * Math.max(0, Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top));
    const imgs = pairs.map(e => [...e.querySelectorAll('img')].filter(i => i.style.display !== 'none').map(i => i.getBoundingClientRect())), tags = pairs.map(e => (e.querySelector('.pt-tag, .pt-hot-tag') || e).getBoundingClientRect());
    let people = 0; if (pairs.length === 2) for (const a of imgs[0]) for (const b of imgs[1]) people += ov(a, b);
    return { n: pairs.length, tags: pairs.length === 2 ? Math.round(ov(tags[0], tags[1])) : 0, people: Math.round(people), tagOut: tags.filter(r => r.left < sc.left - 1 || r.right > sc.right + 1).map(r => `${Math.round(r.left)}–${Math.round(r.right)} of ${Math.round(sc.left)}–${Math.round(sc.right)}`) }; }, PEOPLE);
  check(two.n === 2 && !two.tags && !two.tagOut.length, `two pairs in the skate park's scene: their name tags clear of each other and inside it (tags ${two.tags} px²${two.tagOut.length ? '; outside: ' + two.tagOut.join(', ') : ''})`);
  if (two.people) note(`two pairs in the skate park's scene: their pictures' boxes overlap ${two.people} px² (see the screenshot: transparent edges, or one person in front of another)`);
  await laid('.pt-talk', 'the rival talk box'); await shot('5-rival');
  await tap(p.locator('.pt-talk button.primary')); await p.waitForTimeout(1200);
  await end('won'); R = await result();
  check(R && /Mina: \.\.\.Dae-ho, they read each other/.test(R.text) && /🪙 \+25/.test(R.text) && !/Stamp collected/.test(R.text), `the rival pair beaten: their line, +25, no stamp ("${R && R.text.replace(/\s+/g, ' ').slice(0, 160)}")`);
  await laid('.pt-result', 'the rival win panel');
  await backToTown();
  // 6. the office and the club: the fourth stamp opens the Cup; Yuna; the rivals again at the club
  await goPlace('Office plaza'); await playPair('office'); await end('won'); R = await result();
  check(R && /Stamp collected! \(3\/4\)/.test(R.text), 'the office pair beaten: stamp 3');
  await backToTown(); await goPlace('Go club'); await playPair('seniors'); await end('won'); R = await result();
  check(R && /Stamp collected! \(4\/4\)/.test(R.text) && /Yuna wants to team up/.test(R.text) && /The Society Cup is open at the hall/.test(R.text), `the seniors beaten: stamp 4, Yuna, the Cup open ("${R && R.text.replace(/\s+/g, ' ').slice(0, 260)}")`);
  await laid('.pt-result', 'the fourth stamp panel'); await shot('6-cup-open');
  await backToTown();
  const riv2 = await p.evaluate(P => [...document.querySelectorAll(P)].map(e => e.getAttribute('aria-label') + ': ' + ((e.querySelector('.pt-tag small, .pt-hot-tag small') || {}).textContent || '')), PEOPLE);
  const R2 = await p.evaluate(() => { const r = Town.pair('rival2'); return `${AIRank.text(r.a.kyu)} & ${AIRank.text(r.b.kyu)}`; });
  check(riv2.some(x => x.startsWith(`The Blue Hour duo, again: ${R2} · optional · new!`)), `the rivals again at the go club (${riv2.join('; ')})`);
  const top4 = await p.evaluate(() => [...document.querySelectorAll('.pt-top .pt-stamps i')].map(i => i.className).join(','));
  note(`the stamps in the top bar: ${top4}`);
  // 7. the Society Cup: a loss ends the run, then three wins to champion
  await goPlace('Society hall');
  let cup = await p.evaluate(() => (document.querySelector('.pt-cup') || {}).innerText || '');
  const C1 = await p.evaluate(() => { const r = Town.pair('cup1'); return `${r.a.name} & ${r.b.name} (${AIRank.text(r.a.kyu)} & ${AIRank.text(r.b.kyu)})`; });
  check(cup.includes(`Next: the quarter-final, ${C1}`), `the Cup open: "${cup.replace(/\s+/g, ' ').trim().slice(0, 140)}"`);
  await laid('.pt-cup', 'the Cup panel'); await shot('7-cup');
  await tap(p.locator('.pt-cup button.primary')); await p.waitForTimeout(1200);
  await end('played'); R = await result();
  const tryAgain = await p.locator('.pt-result button', { hasText: 'Try this round again' }).count();
  check(R && /Not this time\. The quarter-final waits for you at the hall/.test(R.text) && tryAgain === 1 && /Dex: Next season/.test(R.text), `a Cup loss: the round waits, "Try this round again" (${tryAgain}) ("${R && R.text.replace(/\s+/g, ' ').slice(0, 220)}")`);
  await laid('.pt-result', 'the Cup loss panel');
  if (tryAgain) { await tap(p.locator('.pt-result button', { hasText: 'Try this round again' })); await fresh('"Try this round again"');
    check(await p.evaluate(() => TownPlay.game.S.pair.id === 'cup1'), 'the same round again (the quarter-final)');
    await goPlace('Society hall'); }   // (left mid-game: the hall's Cup panel starts the round afresh)
  else await backToTown();
  check(await p.evaluate(() => location.hash) === '#/town/hall', 'after a Cup game: the hall');
  cup = await p.evaluate(() => (document.querySelector('.pt-cup') || {}).innerText || '');
  check(cup.includes(`Next: the quarter-final, ${C1}`), 'after the loss, the quarter-final waits at the hall');
  for (const [round, next] of [['quarter-final', 'On to the semi-final!'], ['semi-final', 'On to the final!'], ['final', 'Society Cup champions']]) {
    const btn = round === 'quarter-final' ? p.locator('.pt-cup button.primary') : p.locator('.pt-result button', { hasText: `Play the ${round} now` });
    check(await btn.count() === 1, `the Cup: "${(await btn.count()) ? await btn.first().textContent() : `no "Play the ${round}" button`}"`);
    await tap(btn.first()); if (round !== 'quarter-final') await fresh(`"Play the ${round} now"`); else await p.waitForTimeout(1200); await end('won'); R = await result();
    check(R && R.text.includes(next), `the ${round} won: "${next}" ("${R && R.text.replace(/\s+/g, ' ').slice(0, round === 'final' ? 400 : 120)}")`);
    if (round === 'final') {
      check(/🏆 Society Cup champions!/.test(R.head) && /🪙 \+100/.test(R.text) && /Win the Society Cup · \+100 coins/.test(R.text) && /The whole hall stands/.test(R.text) && /I didn't freeze/.test(R.text), 'the final: champions, 100 coins, the goal, the ending line (Hana\'s)');
      await laid('.pt-result', 'the champions panel'); await shot('8-champions'); await backToTown(); }
  }
  const champ = await p.evaluate(() => ({ top: (document.querySelector('.pt-top') || {}).innerText || '', cup: (document.querySelector('.pt-cup') || {}).innerText || '' }));
  check(/🏆 Champion/.test(champ.top) && /Champions! You can defend the Cup any time/.test(champ.cup) && /Next: the quarter-final/.test(champ.cup), `after the Cup: champion in the top bar, the Cup to defend ("${champ.cup.replace(/\s+/g, ' ').trim().slice(0, 140)}")`);
  await laid('.pt-top', 'the top bar, champion'); await shot('9-champion');
  s = await st(); note(`the save at the end: ${s.coins} coins, beat ${JSON.stringify(s.beat)}, cup ${JSON.stringify(s.cup)}, partners ${Object.entries(s.partners).map(([k, v]) => k + ' ' + v.bond).join(', ')}`);
  check(!errs.length, `no page errors (${errs.length})`);
  await ctx.close();
}

// a real game: the partner's line after their 2nd move, and "Ask" in the partner's style (Hana and Kai on one position)
async function live(b) {
  const ctx = await b.newContext({ viewport: { width: 1280, height: 800 }, serviceWorkers: 'block' }), p = await ctx.newPage();
  p.setDefaultTimeout(8000);
  await p.route('**/script.google.com/**', r => r.fulfill({ status: 404, body: '' }));
  console.log('--- a real game (1280)');
  for (let t = 0; ; t++) try { await p.goto(BASE + '#/town', { waitUntil: 'load' }); await p.waitForTimeout(1200);
    await p.evaluate(() => localStorage.setItem('gt-town', JSON.stringify({ name: 'Tester', coins: 0, partner: 'hana', partners: { hana: { bond: 9 }, kai: { bond: 9 } }, won: 0, beat: {}, wonWith: {}, goals: {}, game: null, played: 0 })));
    await p.goto(BASE + '#/town/park', { waitUntil: 'load' }); await p.waitForTimeout(1500); break; } catch (e) { if (t > 1) throw e; await p.waitForTimeout(1500); }
  await p.evaluate(() => TownPlay.start('kids')); await p.waitForTimeout(1500);
  const seen = [], statuses = new Set();
  for (let i = 0; i < 400; i++) {
    const q = await p.evaluate(() => { const g = TownPlay.game; return { n: g.S.moves.length, my: g.myTurn, phase: g.phase, status: ((document.querySelector('.pt-bubble') || {}).textContent || '') + ((document.querySelector('.pt-status') || {}).textContent || '') }; });   // (her line is in its own bubble since Primary's round-3 work)
    statuses.add(`${q.n}: ${q.status}`);
    if (/Hana: /.test(q.status) && !seen.some(x => x.status === q.status && x.n === q.n)) seen.push(q);
    if (q.phase !== 'play' || q.n >= 10) break;
    if (q.my) await p.evaluate(() => { const g = TownPlay.game; for (const [x, y] of [[4, 4], [2, 6], [6, 2], [2, 2], [6, 6], [4, 2], [2, 4], [6, 4], [4, 6]]) if (g.legal(x, y)) return TownPlay.move(x, y); });
    await p.waitForTimeout(150);
  }
  check(seen.length >= 1, `Hana speaks after her 2nd move (${seen.map(x => `at move ${x.n}: ${x.status}`).join('; ') || 'nothing; statuses seen: ' + [...statuses].join(' | ')})`);
  // which line on which of her moves: her 2nd, 5th, 9th and 13th (the code's [1, 4, 8, 12]), index floor(k/4) % lines
  const order = await p.evaluate(() => { const L = TOWN.says.hana.calm; return [0, 1, 2, 3].map(at => L[(at + (TownPlay.game.S.created || 0)) % L.length]); });   // (calm lines after quiet moves; fighting ones after contact)
  check(new Set(order).size === order.length, `her four lines in a game are four different lines (her 2nd, 5th, 9th, 13th moves: ${order.map(x => `"${x}"`).join(', ')})`);
  // "Ask": on the same position, Hana's hint and Kai's; both among the network's best few
  const hints = {};
  for (const who of ['hana', 'kai']) {
    await p.evaluate(w => { const s = JSON.parse(localStorage.getItem('gt-town')); s.partner = w; localStorage.setItem('gt-town', JSON.stringify(s)); }, who);
    const res = [];
    for (const pos of [[[4, 4], [4, 2], [2, 6], [6, 6]], [[2, 2], [6, 2], [6, 6], [2, 6]], [[4, 4], [5, 3], [3, 5], [6, 5]]]) {
      await p.evaluate(([pos]) => { TownPlay.start('kids'); TownPlay.change(S => { S.moves = pos.map(x => x.slice()); S.hints = 3; S.hintsUsed = 0; }); }, [pos]);
      await p.waitForTimeout(400);
      for (let tries = 0; tries < 2 && !(await p.evaluate(() => !!TownPlay.game.S.hint)); tries++) {
        await p.waitForTimeout(500); await p.evaluate(() => TownPlay.askHint());
        for (let i = 0; i < 100 && !(await p.evaluate(() => !!TownPlay.game.S.hint && !TownPlay.thinking)); i++) await p.waitForTimeout(200); }
      res.push(await p.evaluate(async () => { const g = TownPlay.game, h = g.S.hint; if (!h) return null; const { pol, sz } = await townPolicy(g); let top = 0; for (let i = 0; i < sz * sz; i++) if (pol[i] > top && g.legal(i % sz, Math.floor(i / sz))) top = pol[i];
        const few = []; for (let i = 0; i < sz * sz; i++) if (pol[i] >= top * 0.5 && g.legal(i % sz, Math.floor(i / sz))) few.push(i); few.sort((a, b2) => pol[b2] - pol[a]);
        return { idx: h.idx, inFew: few.slice(0, 3).includes(h.idx), best: few[0], status: (document.querySelector('.pt-status') || {}).textContent || '' }; }));
    }
    hints[who] = res;
  }
  const all = [...hints.hana, ...hints.kai];
  check(all.every(x => x && x.inFew), `"Ask" hints are among the network's best three (${['hana', 'kai'].map(w => w + ': ' + hints[w].map(x => x ? `${x.idx}${x.idx === x.best ? '=best' : ''}` : 'none').join(',')).join('; ')})`);
  const differ = hints.hana.some((x, i) => x && hints.kai[i] && x.idx !== hints.kai[i].idx);
  (differ ? check : note)(differ, `Hana and Kai lean differently on at least one of three positions (${hints.hana.map((x, i) => `${x && x.idx}/${hints.kai[i] && hints.kai[i].idx}`).join(', ')})`);
  await ctx.close();
}
(async () => {
  fs.mkdirSync(OUT, { recursive: true });
  const b = await chromium.launch();
  for (const s of SIZES) { try { await run(b, s); } catch (e) { fails++; console.log(`FAIL ${s}: ${e.message.split('\n')[0]}`); } }
  if (!process.env.NOLIVE) { try { await live(b); } catch (e) { fails++; console.log(`FAIL a real game: ${e.message.split('\n')[0]}`); } }
  await b.close();
  console.log(fails ? `town-story-look: ${fails} failed` : 'town-story-look: all ok');
})();
