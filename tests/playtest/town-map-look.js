// Baduk Society's town map as a player sees it, on a wide screen and phones: #/town is a map of six places, the skate
// park, office plaza and go club locked ("Beat …") on a fresh save; the pins don't overlap and their tags stay readable
// (on screen, inside the map, not cut off, 10 px or more; at 700 px and under the map shows icons only and a list of the
// places under it, each saying what it holds or what opens it, the open ones links); Riverside park is one scene with only the Lee siblings, big,
// the talk box below it, "Play them with Hana" starting a match; a win's "Back to town" returns to the park, and the
// skate park is open on the map; the Corner shop sells gifts; the Society hall has the notice board and the partners.
// Whether the map, the shop and the hall are painted (Graphics' art) or drawn is logged.
// PLAYTEST_URL for the live site; PLAYTEST_SIZES (default 1280x800, iPhone 13, Galaxy S8). Screenshots:
// out/town-map-<size>-<where>.png.
const { chromium, devices } = require(require('child_process').execSync('npm root -g').toString().trim() + '/playwright');
const path = require('path'), fs = require('fs');
const BASE = (process.env.PLAYTEST_URL || 'http://localhost:8765') + '/index.html';
const SIZES = (process.env.PLAYTEST_SIZES || '1280x800,iPhone 13,Galaxy S8').split(',').map(s => s.trim());
let fails = 0;
const check = (ok, w) => { if (!ok) fails++; console.log((ok ? 'ok   ' : 'FAIL ') + w); };
const note = w => console.log('NOTE ' + w);

async function run(b, size) {
  const m = size.match(/^(\d+)x(\d+)$/), opts = m ? { viewport: { width: +m[1], height: +m[2] } } : { ...devices[size] }, touch = !!opts.hasTouch;
  const ctx = await b.newContext(opts), p = await ctx.newPage(), tag = size.replace(/\s+/g, '').toLowerCase();
  const errs = [];
  p.on('pageerror', e => { errs.push(e.message); console.log('ERR', e.message); });
  await p.route('**/script.google.com/**', r => r.fulfill({ status: 404, body: '' }));   // no progress sync with a real account
  await p.route('**/api.github.com/**', r => r.fulfill({ status: 404, body: '' }));
  const painted = async () => { for (let i = 0; i < 20 && !(await p.evaluate(() => { const s = document.querySelector('.pt-scene'); return !s || s.classList.contains('pt-painted-people'); })); i++) await p.waitForTimeout(150); };   // (a place's painted people: town.js v19)
  const tap = async loc => { if (touch) await loc.tap(); else await loc.click(); };
  // a fresh save (once more if the page reloads itself on a cold load)
  for (let t = 0; ; t++) try { await p.goto(BASE + '#/town', { waitUntil: 'load' }); await p.waitForTimeout(1500);
    await p.evaluate(() => { for (const k of Object.keys(localStorage)) if (/^gt-town/.test(k)) localStorage.removeItem(k); });
    await p.goto(BASE + '#/town', { waitUntil: 'load' }); await p.waitForTimeout(1500); break; } catch (e) { if (t > 1) throw e; await p.waitForTimeout(1500); }
  await p.evaluate(() => { const m = document.getElementById('authModalBackdrop'); if (m) m.hidden = true; });
  await p.locator('.pt-intro input').fill('Tester'); await p.locator('.pt-intro input').press('Enter').catch(() => {});
  if (await p.locator('.pt-intro').count()) await p.locator('.pt-intro button.primary').click({ force: true });   // (the name screen's Start; see the report on narrow phones)
  await p.waitForTimeout(800);
  const W = await p.evaluate(() => innerWidth), H = await p.evaluate(() => innerHeight);
  console.log(`--- ${size} (${W}x${H})`);
  // 1. the map: six pins, three locked; what shows of them (tags wide; icons only at 700 px and under, the places listed
  // under the map) clear of each other, inside the map, readable
  const map = () => p.evaluate(() => {
    const r = e => { const R = e.getBoundingClientRect(); return { x: R.left, y: R.top + scrollY, r: R.right, b: R.bottom + scrollY, w: R.width, h: R.height }; };
    const shown = e => !!e && getComputedStyle(e).display !== 'none' && e.getBoundingClientRect().height > 0;
    const clip = x => !!x && (x.scrollWidth > x.clientWidth + 1 || x.scrollHeight > x.clientHeight + 1);
    const M = document.querySelector('.pt-map'), Lst = document.querySelector('.pt-place-list');
    return { painted: !!M && M.classList.contains('painted'), bg: M ? getComputedStyle(M).backgroundImage.slice(0, 60) : '', map: M && r(M),
      pins: [...document.querySelectorAll('.pt-pin')].map(e => { const t = e.querySelector('.pt-pin-tag'), bb = t.querySelector('b'), sm = t.querySelector('small'), ic = e.querySelector('.pt-pin-icon') || e;   // (no emoji icon since 816c1113: the sign itself, a padlock image when locked)
        const ts = t.getBoundingClientRect(), mid = shown(t) && document.elementFromPoint(ts.left + ts.width / 2, ts.top + ts.height / 2);
        return { name: bb.textContent, sub: sm ? sm.textContent : '', locked: e.classList.contains('locked'), beat: e.classList.contains('beat'), icon: e.querySelector('.pt-pin-icon') ? ic.textContent : (e.querySelector('.pt-lock, .pt-lock-txt') ? '🔒' : ''), href: e.getAttribute('href') || '',
          tagShown: shown(t), subShown: shown(sm), tag: r(t), icon_: r(ic), fb: parseFloat(getComputedStyle(bb).fontSize), fs: sm ? parseFloat(getComputedStyle(sm).fontSize) : 0,
          clip: shown(t) && (clip(t) || clip(bb) || clip(sm)), ontop: !shown(t) || (!!mid && (t === mid || t.contains(mid) || e.contains(mid))) }; }),
      list: shown(Lst) ? [...Lst.querySelectorAll('.pt-place-row')].map(e => { const bb = e.querySelector('b'), sm = e.querySelector('small'), R = r(e);
        return { name: bb.textContent, sub: sm.textContent, icon: (e.querySelector('.pt-place-ic') || {}).textContent || (e.querySelector('.pt-lock, .pt-lock-txt') ? '🔒' : ''), link: e.tagName === 'A', href: e.getAttribute('href') || '', locked: e.classList.contains('locked'),
          fb: parseFloat(getComputedStyle(bb).fontSize), fs: parseFloat(getComputedStyle(sm).fontSize), clip: clip(e) || clip(bb) || clip(sm), in: R.x >= 0 && R.r <= innerWidth + 1, box: R }; }) : null }; });
  let M = await map();
  const narrow = !!M.list;   // (phones: the place list under the map; the signs there show their names only)
  check(M.pins.length === 6, `the map: six places (${M.pins.map(x => x.name).join(', ')})`);
  const locked = M.pins.filter(x => x.locked);
  check(locked.map(x => x.name).join(',') === 'Skate park,Office plaza,Go club' && locked.every(x => x.icon === '🔒'), `a fresh save: three places locked (${locked.map(x => `${x.name} ${x.icon}`).join(', ')})`);
  note(`the map is ${M.painted ? 'painted (' + M.bg + ')' : 'drawn (the SVG; no map.webp yet)'}; ${narrow ? 'icons only on the map, the places listed under it' : 'tags on the map'}`);
  // what opens a locked place, on screen: its tag's second line (wide) or its row in the list (narrow)
  if (!narrow) {
    check(locked.every(x => x.subShown && /^Beat /.test(x.sub)), `on screen, a locked place says what opens it (${locked.map(x => `"${x.sub}"${x.subShown ? '' : ' hidden'}`).join(', ')})`);
    check(!M.list, 'wide: no place list under the map');
  } else {
    check(!!M.list && M.list.length === 6 && M.list.map(x => x.name).join(',') === M.pins.map(x => x.name).join(','), `narrow: the places listed under the map (${M.list ? M.list.map(x => x.name).join(', ') : 'no list'})`);
    const lk = (M.list || []).filter(x => x.locked);
    check(lk.length === 3 && lk.every(x => !x.link && x.icon === '🔒' && /^Beat .+ to open$/.test(x.sub)), `narrow: each locked place says what opens it (${lk.map(x => `${x.name}: "${x.sub}"`).join('; ')})`);
    const op = (M.list || []).filter(x => !x.locked);
    check(op.every(x => x.link && /^#\/town\/\w+$/.test(x.href)) && op.map(x => x.sub).join('|') === 'The Lee siblings|Gifts|Notice board · partners · the Cup', `narrow: open places are links, with what they hold (${op.map(x => `${x.name} → ${x.href}: "${x.sub}"`).join('; ')})`);
    const bad = (M.list || []).filter(x => x.fb < 12 || x.fs < 11 || x.clip || !x.in);
    check(M.list && !bad.length, `narrow: the list reads (names ${M.list ? Math.min(...M.list.map(x => x.fb)) : '?'} px, lines ${M.list ? Math.min(...M.list.map(x => x.fs)) : '?'} px, nothing cut off or off screen${bad.length ? '; not: ' + bad.map(x => x.name).join(', ') : ''})`);
  }
  // the map's own marks: what shows of each pin (tag and icon wide, the icon alone narrow) clear of the others, inside the map
  const over = (a, c) => Math.max(0, Math.min(a.r, c.r) - Math.max(a.x, c.x)) * Math.max(0, Math.min(a.b, c.b) - Math.max(a.y, c.y));
  const parts = M.pins.map(x => x.tagShown ? [x.tag, x.icon_] : [x.icon_]);
  const clash = [];
  for (let i = 0; i < M.pins.length; i++) for (let j = i + 1; j < M.pins.length; j++) {
    const a = parts[i].reduce((s, A) => s + parts[j].reduce((t, B) => t + over(A, B), 0), 0);
    if (a > 0) clash.push(`${M.pins[i].name} / ${M.pins[j].name} ${Math.round(a)} px²`); }
  check(!clash.length, `the pins don't overlap (${narrow ? 'icons; ' : ''}${clash.length ? clash.join('; ') : 'all clear'})`);
  const inMap = q => q.x >= M.map.x - 1 && q.r <= M.map.r + 1 && q.y >= M.map.y - 1 && q.b <= M.map.b + 1 && q.x >= 0 && q.r <= W + 1;
  const out = M.pins.filter((x, i) => !parts[i].every(inMap));
  check(!out.length, `every pin inside the map and the screen (${out.length ? out.map(x => `${x.name} at ${Math.round((x.tagShown ? x.tag : x.icon_).x)}–${Math.round((x.tagShown ? x.tag : x.icon_).r)}, map ${Math.round(M.map.x)}–${Math.round(M.map.r)}`).join('; ') : 'all in'})`);
  if (!narrow) {
    const small = M.pins.filter(x => x.fb < 10 || (x.subShown && x.fs < 9.5));
    check(!small.length, `tags readable: names ${Math.min(...M.pins.map(x => x.fb))}–${Math.max(...M.pins.map(x => x.fb))} px, lines under ${Math.min(...M.pins.map(x => x.fs))} px${small.length ? ' (too small: ' + small.map(x => x.name).join(', ') + ')' : ''}`);
    const cut = M.pins.filter(x => x.clip);
    check(!cut.length, `no tag cut off (${cut.length ? cut.map(x => `${x.name} "${x.sub}"`).join(', ') : 'none'})`);
    const hidden = M.pins.filter(x => !x.ontop);
    check(!hidden.length, `nothing over a tag (${hidden.length ? hidden.map(x => x.name).join(', ') : 'all on top'})`);
  }
  await p.screenshot({ path: path.join(__dirname, `out/town-map-${tag}-map.png`), fullPage: true });
  // 2. Riverside park: one scene, only the Lee siblings, big; the talk box below; "Play them with Hana" (narrow: by its
  // row in the list, a link)
  await tap(narrow ? p.locator('.pt-place-row', { hasText: 'Riverside park' }) : p.locator('.pt-pin', { hasText: 'Riverside park' })); await p.waitForTimeout(1200); await painted();
  const park = await p.evaluate(() => {
    const r = e => { if (!e) return null; const R = e.getBoundingClientRect(); return { x: R.left, y: R.top + scrollY, r: R.right, b: R.bottom + scrollY, w: R.width, h: R.height }; };
    // the people: painted into the scene (a hotspot over them, .pt-hot: town.js v19) or the stand-in pictures (.pt-pair)
    const sc = document.querySelector('.pt-scene'), pairs = [...document.querySelectorAll('.pt-scene .pt-hot, .pt-scene .pt-pair')], figs = pairs[0] ? (pairs[0].classList.contains('pt-hot') ? [Object.assign(pairs[0], { alt: pairs[0].getAttribute('aria-label'), complete: true, naturalWidth: 1 })] : [...pairs[0].querySelectorAll('.pt-figs img')]) : [];
    const tb = document.querySelector('.pt-talk .pt-talkbox'), btn = tb && tb.querySelector('button.primary');
    return { hash: location.hash, scenes: document.querySelectorAll('.pt-scene').length, pairs: pairs.map(e => e.getAttribute('aria-label')), figs: figs.map(i => ({ alt: i.alt, ok: i.complete && i.naturalWidth > 0, ...r(i) })),
      scene: r(sc), painted: !!sc && sc.classList.contains('painted'), bg: sc ? getComputedStyle(sc).backgroundImage.slice(0, 70) : '', talk: r(tb), btn: btn ? btn.textContent : '' }; });
  check(park.hash === '#/town/park' && park.scenes === 1 && park.pairs.length === 1 && park.pairs[0] === 'The Lee siblings', `Riverside park: one scene, only the Lee siblings (${park.hash}; ${park.pairs.join(', ')})`);
  const fh = park.figs.length ? Math.max(...park.figs.map(f => f.h)) : 0;
  check(park.figs.length >= 1 && park.figs.every(f => f.ok) && park.scene && fh >= 0.45 * park.scene.h, `the two stand big in it (${park.figs.map(f => f.alt + ' ' + Math.round(f.w) + 'x' + Math.round(f.h)).join(', ')} in a ${park.scene ? Math.round(park.scene.w) + 'x' + Math.round(park.scene.h) : '?'} scene: ${park.scene ? Math.round(fh / park.scene.h * 100) : 0}% of its height)`);
  const inScene = park.figs.every(f => f.y >= park.scene.y - 1 && f.b <= park.scene.b + 1 && f.x >= park.scene.x - 1 && f.r <= park.scene.r + 1);
  check(inScene, 'the figures stay inside the scene');
  check(park.talk && park.talk.y >= park.scene.b - 1, `the talk box is below the scene (scene ends ${park.scene ? Math.round(park.scene.b) : '?'}, box starts ${park.talk ? Math.round(park.talk.y) : 'none'})`);
  check(park.btn === 'Play them with Hana', `its button: "${park.btn}"`);
  note(`the park scene is ${park.painted ? 'painted (' + park.bg + ')' : 'drawn'}`);
  await p.screenshot({ path: path.join(__dirname, `out/town-map-${tag}-park.png`), fullPage: true });
  // 3. the match; a win (its end set by hand, as tests/playtest/town.js does); "Back to town" returns to the park
  await tap(p.locator('.pt-talk button.primary')); await p.waitForTimeout(1500);
  check(/#\/town\/play/.test(p.url()), 'the button starts the match (#/town/play)');
  await p.evaluate(() => TownPlay.change(S => { S.phase = 'finished'; S.result = { winner: 1, how: 'score', text: 'B+5.5' }; })); await p.waitForTimeout(500);
  const back = p.locator('button', { hasText: 'Back to town' });
  check(await back.count() === 1, '"Back to town" after the win');
  await tap(back); await p.waitForTimeout(1200);
  await painted();
  const after = await p.evaluate(() => { const tag = (document.querySelector('.pt-scene .pt-hot-tag, .pt-scene .pt-tag') || {}).textContent || ''; return { hash: location.hash, beat: !!document.querySelector('.pt-scene .pt-pair.beat') || /stamp ✓|beaten/.test(tag), tag }; });
  check(after.hash === '#/town/park' && after.beat, `"Back to town" returns to Riverside park, the pair beaten (${after.hash}; "${after.tag}")`);
  await tap(p.locator('.pt-back')); await p.waitForTimeout(1000);
  M = await map();
  const sk = M.pins.find(x => x.name === 'Skate park'), pk = M.pins.find(x => x.name === 'Riverside park');
  check(sk && !sk.locked && sk.href === '#/town/skate' && /skate crew/i.test(sk.sub), `the skate park is open on the map (${sk && sk.icon} "${sk && sk.sub}")`);
  check(pk && pk.beat && /stamp ✓/.test(pk.sub), `the park's pin shows its stamp ("${pk && pk.sub}")`);
  check(M.pins.filter(x => x.locked).length === 2, `two places still locked (${M.pins.filter(x => x.locked).map(x => x.name).join(', ')})`);
  if (M.list) { const sr = M.list.find(x => x.name === 'Skate park'), pr = M.list.find(x => x.name === 'Riverside park');
    check(sr && sr.link && sr.href === '#/town/skate' && sr.sub === 'The skate crew' && pr && pr.sub === 'The Lee siblings · stamp ✓', `narrow: the list follows (Skate park → ${sr && sr.href}: "${sr && sr.sub}"; Riverside park: "${pr && pr.sub}")`);
    await tap(p.locator('.pt-place-row', { hasText: 'Skate park' })); await p.waitForTimeout(1000);
    check(await p.evaluate(() => location.hash === '#/town/skate' && /skate crew/i.test((document.querySelector('.pt-scene .pt-hot, .pt-scene .pt-pair') || {}).getAttribute?.('aria-label') || '')), 'narrow: the Skate park row opens the skate park, the skate crew there');
    await tap(p.locator('.pt-back')); await p.waitForTimeout(1000); }
  // 4. the Corner shop: gifts, one bought
  await tap(M.list ? p.locator('.pt-place-row', { hasText: 'Corner shop' }) : p.locator('.pt-pin', { hasText: 'Corner shop' })); await p.waitForTimeout(1200);
  const shop = await p.evaluate(() => { const sc = document.querySelector('.pt-scene'); return { hash: location.hash, gifts: [...document.querySelectorAll('.pt-gift')].map(b => ({ t: b.textContent, off: b.disabled })), coins: JSON.parse(localStorage.getItem('gt-town')).coins, bond: JSON.parse(localStorage.getItem('gt-town')).partners.hana.bond, painted: !!sc && sc.classList.contains('painted'), bg: sc ? getComputedStyle(sc).backgroundImage.slice(0, 70) : '' }; });
  check(shop.hash === '#/town/shop' && shop.gifts.length > 0, `the Corner shop sells gifts (${shop.gifts.map(g => g.t + (g.off ? ' (too dear)' : '')).join(', ')})`);
  note(`the shop scene is ${shop.painted ? 'painted (' + shop.bg + ')' : 'drawn'}`);
  await p.screenshot({ path: path.join(__dirname, `out/town-map-${tag}-shop.png`), fullPage: true });
  await p.evaluate(() => { window.__goals0 = { ...JSON.parse(localStorage.getItem('gt-town')).goals }; });
  const can = shop.gifts.findIndex(g => !g.off);
  if (can >= 0) { await tap(p.locator('.pt-gift').nth(can)); await p.waitForTimeout(800);
    const s2 = await p.evaluate(g0 => { const s = JSON.parse(localStorage.getItem('gt-town')), gf = TOWN.gifts[g0];
      const paid = TOWN.goals.filter(g => s.goals[g.id] && !(window.__goals0 || {})[g.id]).map(g => [g.text, g.coins]);
      return { coins: s.coins, bond: s.partners.hana.bond, level: Town.level(s.partners.hana.bond), cost: gf.coins, paid }; }, can);
    const want = shop.coins - s2.cost + s2.paid.reduce((t, g) => t + g[1], 0);
    check(s2.coins === want && s2.bond > shop.bond, `a gift bought: coins ${shop.coins} − ${s2.cost}${s2.paid.map(g => ` + ${g[1]} ("${g[0]}")`).join('')} = ${s2.coins}; bond points ${shop.bond} → ${s2.bond} (level ${s2.level})`);
    const bg = s2.paid.find(g => /bond 3/.test(g[0]));
    if (!bg && s2.level < 3) check(true, `the bond goal doesn't pay at bond level ${s2.level} (${s2.bond} bond points)`);
    if (bg) check(s2.level >= 3, `the goal "${bg[0]}" pays at bond level 3, as the game counts bond everywhere else (it paid at ${s2.bond} bond points: bond level ${s2.level})`); }
  else check(false, `a gift can be bought with ${shop.coins} coins`);
  // 5. the Society hall: the notice board and the partners
  await tap(p.locator('.pt-back')); await p.waitForTimeout(1000);
  await tap(M.list ? p.locator('.pt-place-row', { hasText: 'Society hall' }) : p.locator('.pt-pin', { hasText: 'Society hall' })); await p.waitForTimeout(1200);
  const hall = await p.evaluate(() => { const sc = document.querySelector('.pt-scene'), panels = [...document.querySelectorAll('.pt-panel .cat-title')].map(e => e.textContent);
    return { hash: location.hash, panels, goals: [...document.querySelectorAll('.pt-goal')].map(e => e.textContent), partners: [...document.querySelectorAll('.pt-partner')].map(e => (e.querySelector('b') || {}).textContent + (e.classList.contains('on') ? ' (yours)' : '') + (e.querySelector('button') ? ' [Team up]' : '')),
      hana: (([...document.querySelectorAll('.pt-partner')].find(e => /Hana/.test(e.textContent)) || {}).querySelector || (() => null)).call([...document.querySelectorAll('.pt-partner')].find(e => /Hana/.test(e.textContent)), 'small')?.textContent || '',
      painted: !!sc && sc.classList.contains('painted'), bg: sc ? getComputedStyle(sc).backgroundImage.slice(0, 70) : '' }; });
  check(hall.hash === '#/town/hall' && hall.panels.includes('Notice board') && hall.panels.includes('Partners') && hall.goals.length && hall.partners.length,
    `the Society hall: the notice board (${hall.goals.length} goals, ${hall.goals.filter(g => g.startsWith('✓')).length} done) and the partners (${hall.partners.join(', ')})`);
  const bgoal = hall.goals.find(g => /bond 3/.test(g)) || '';
  if (/^✓/.test(bgoal)) note(`the hall: "${bgoal}" ticked while Hana's line reads "${hall.hana.trim()}"`);
  note(`the hall scene is ${hall.painted ? 'painted (' + hall.bg + ')' : 'drawn'}`);
  await p.screenshot({ path: path.join(__dirname, `out/town-map-${tag}-hall.png`), fullPage: true });
  check(!errs.length, `no page errors (${errs.length})`);
  await ctx.close();
}
(async () => {
  fs.mkdirSync(path.join(__dirname, 'out'), { recursive: true });
  const b = await chromium.launch();
  for (const s of SIZES) await run(b, s);
  await b.close();
  console.log(fails ? `town-map-look: ${fails} failed` : 'town-map-look: all ok');
})();
