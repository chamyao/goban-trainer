// Baduk Society's painted map without emoji (main 816c1113): a wooden sign for each place (.pt-sign.pt-pin, its
// .pt-pin-tag inside) at the foot of its building, the building itself to tap (.pt-mhot, its region from
// hotspots.json "map"), locked places under fog (.pt-fog) with a padlock on their sign saying what opens them, the phone's
// place list (.pt-place-row, a picture of each place), and the stamp card in the top bar (i.on with its ink stamp,
// i.pt-stamp-empty for the rest). On a fresh save, then after the park's pair is beaten: the signs readable (on screen,
// inside the map, 10 px or more, not cut off, nothing over them) and clear of each other; every open building opens its
// place; a fogged building and a locked sign go nowhere; the phone list's rows open their places; the stamp card fills.
// PLAYTEST_URL for the live site; PLAYTEST_SIZES (default 1280x800, iPhone 13, Galaxy S8). Shots: out/town-signs/.
const { chromium, devices } = require(require('child_process').execSync('npm root -g').toString().trim() + '/playwright');
const path = require('path'), fs = require('fs');
const BASE = (process.env.PLAYTEST_URL || 'http://localhost:8765') + '/index.html';
const SIZES = (process.env.PLAYTEST_SIZES || '1280x800,iPhone 13,Galaxy S8').split(',').map(s => s.trim());
const OUT = path.join(__dirname, 'out/town-signs');
let fails = 0;
const check = (ok, w) => { if (!ok) fails++; console.log((ok ? 'ok   ' : 'FAIL ') + w); };
const note = w => console.log('NOTE ' + w);
const save = beat => ({ name: 'Tester', coins: 20, partner: 'hana', partners: { hana: { bond: 1 } }, won: Object.keys(beat).length, beat, wonWith: {}, goals: {}, game: null, played: 1 });

async function run(b, size) {
  const m = size.match(/^(\d+)x(\d+)$/), opts = m ? { viewport: { width: +m[1], height: +m[2] } } : { ...devices[size] }, touch = !!opts.hasTouch;
  const ctx = await b.newContext({ ...opts, serviceWorkers: 'block' }), p = await ctx.newPage(), tag = size.replace(/\s+/g, '').toLowerCase();
  p.setDefaultTimeout(8000);
  const errs = [];
  p.on('pageerror', e => { errs.push(e.message); console.log('ERR', e.message); });
  await p.route('**/script.google.com/**', r => r.fulfill({ status: 404, body: '' }));
  const tapAt = async (x, y) => { if (touch) await p.touchscreen.tap(x, y); else await p.mouse.click(x, y); };
  for (let t = 0; ; t++) try { await p.goto(BASE + '#/town', { waitUntil: 'load' }); await p.waitForTimeout(1500); break; } catch (e) { if (t > 1) throw e; await p.waitForTimeout(1500); }
  const W = await p.evaluate(() => innerWidth);
  console.log(`--- ${size} (${W}px)`);
  const toMap = async st => { if (st) await p.evaluate(s => localStorage.setItem('gt-town', JSON.stringify(s)), st);
    await p.goto(BASE + '#/play'); await p.waitForTimeout(200); await p.goto(BASE + '#/town'); await p.waitForTimeout(900);
    await p.evaluate(() => { const m = document.getElementById('authModalBackdrop'); if (m) m.hidden = true; });
    for (let i = 0; i < 30 && !(await p.evaluate(() => document.querySelectorAll('.pt-map .pt-mhot, .pt-map .pt-fog').length >= 6)); i++) await p.waitForTimeout(150);   // (the regions come with hotspots.json)
    await p.evaluate(() => document.querySelector('.pt-map').scrollIntoView({ block: 'center' })); await p.waitForTimeout(200); };
  const look = () => p.evaluate(() => {
    const r = e => { const R = e.getBoundingClientRect(); return { x: R.left, y: R.top, r: R.right, b: R.bottom, w: R.width, h: R.height }; };
    const shown = e => !!e && getComputedStyle(e).display !== 'none' && getComputedStyle(e).visibility !== 'hidden' && e.getBoundingClientRect().height > 0;
    const M = document.querySelector('.pt-map');
    return { map: r(M), painted: M.classList.contains('painted'),
      signs: [...M.querySelectorAll('.pt-sign')].map(e => { const t = e.querySelector('.pt-pin-tag'), bb = t.querySelector('b'), sm = t.querySelector('small');
        const R = e.getBoundingClientRect(), mid = shown(e) ? document.elementFromPoint(R.left + R.width / 2, R.top + R.height / 2) : null;
        return { name: bb.textContent, sub: sm ? sm.textContent : '', shown: shown(e), subShown: shown(sm), locked: e.classList.contains('locked'), lock: !!e.querySelector('.pt-lock, .pt-lock-txt'), href: e.getAttribute('href') || '', box: r(e),
          fb: parseFloat(getComputedStyle(bb).fontSize), fs: sm ? parseFloat(getComputedStyle(sm).fontSize) : 0, clip: [t, bb, sm].some(x => x && x.scrollWidth > x.clientWidth + 1),
          top: !mid || mid === e || e.contains(mid) }; }),
      hots: [...M.querySelectorAll('.pt-mhot')].map(e => ({ name: e.getAttribute('aria-label'), href: e.getAttribute('href'), box: r(e) })),
      fogs: [...M.querySelectorAll('.pt-fog')].map(e => ({ name: e.getAttribute('aria-label'), box: r(e) })),
      list: shown(document.querySelector('.pt-place-list')) ? [...document.querySelectorAll('.pt-place-row')].map(e => ({ name: (e.querySelector('b') || {}).textContent, sub: (e.querySelector('small') || {}).textContent, link: e.tagName === 'A', thumb: !!(e.querySelector('img.pt-thumb') || {}).naturalWidth, lock: !!e.querySelector('.pt-lock, .pt-lock-txt') })) : null,
      stamps: [...document.querySelectorAll('.pt-top .pt-stamps i')].map(i => i.classList.contains('on') ? `on:${(i.querySelector('img') || {}).naturalWidth ? 'ink' : (i.querySelector('.pt-stamp-ink') ? 'letter' : 'none')}` : i.classList.contains('pt-stamp-empty') ? 'empty' : i.className),
      emoji: /[\u{1F300}-\u{1FAFF}\u{2600}-\u{26FF}\u{2700}-\u{2712}\u{2715}-\u{27BF}]/u.test(M.innerText)   /* (not ✓, the stamp mark) */ };
  });
  const over = (a, c) => Math.max(0, Math.min(a.r, c.r) - Math.max(a.x, c.x)) * Math.max(0, Math.min(a.b, c.b) - Math.max(a.y, c.y));
  for (const [stage, st] of [['fresh', save({})], ['the park beaten', save({ kids: 1 })]]) {
    await toMap(st); const L = await look();
    console.log(`  · ${stage}`);
    check(L.signs.length === 6 && !L.emoji, `${stage}: six signs, no emoji on the map (${L.signs.map(s => s.name).join(', ')})`);
    const vis = L.signs.filter(s => s.shown);
    if (vis.length) {
      const clash = []; for (let i = 0; i < vis.length; i++) for (let j = i + 1; j < vis.length; j++) { const a = over(vis[i].box, vis[j].box); if (a > 0) clash.push(`${vis[i].name} / ${vis[j].name} ${Math.round(a)} px²`); }
      check(!clash.length, `${stage}: the signs clear of each other (${clash.join('; ') || 'all clear'})`);
      const out = vis.filter(s => s.box.x < L.map.x - 1 || s.box.r > L.map.r + 1 || s.box.y < L.map.y - 1 || s.box.b > L.map.b + 1);
      check(!out.length, `${stage}: every sign inside the map (${out.map(s => `${s.name} ${Math.round(s.box.x)}–${Math.round(s.box.r)} of ${Math.round(L.map.x)}–${Math.round(L.map.r)}`).join('; ') || 'all in'})`);
      const small = vis.filter(s => s.fb < 10 || (s.subShown && s.fs < 9.5)), cut = vis.filter(s => s.clip), hid = vis.filter(s => !s.top);
      check(!small.length && !cut.length && !hid.length, `${stage}: signs readable (names ${Math.min(...vis.map(s => s.fb))} px, lines ${vis.some(s => s.subShown) ? Math.min(...vis.filter(s => s.subShown).map(s => s.fs)) + ' px' : 'hidden'}${small.length ? '; small: ' + small.map(s => s.name) : ''}${cut.length ? '; cut: ' + cut.map(s => s.name) : ''}${hid.length ? '; covered: ' + hid.map(s => s.name) : ''})`);
    } else note(`${stage}: no signs shown at this width (the place list stands in)`);
    // what opens a locked place, on screen: on its sign (shown with its line) or its row in the list
    const lockedSigns = L.signs.filter(s => s.locked);
    const says = lockedSigns.map(s => { const row = L.list && L.list.find(r => r.name === s.name); return { name: s.name, onSign: s.shown && s.subShown && /^Beat .+ to open$|^Beat /.test(s.sub) ? s.sub : '', inList: row && /^Beat .+ to open$/.test(row.sub) ? row.sub : '', lock: s.lock || (row && row.lock) }; });
    check(says.length === (stage === 'fresh' ? 3 : 2) && says.every(x => (x.onSign || x.inList) && x.lock), `${stage}: each locked place says what opens it, with its padlock (${says.map(x => `${x.name}: "${x.onSign || x.inList || 'nothing on screen'}"${x.lock ? '' : ' (no padlock)'}`).join('; ')})`);
    check(L.fogs.length === lockedSigns.length && L.hots.length === 6 - lockedSigns.length, `${stage}: ${L.hots.length} buildings to tap, ${L.fogs.length} under fog (${L.fogs.map(f => f.name).join(', ')})`);
    check(L.stamps.length === 4 && L.stamps.filter(x => x.startsWith('on')).length === Object.keys(st.beat).length && L.stamps.every(x => x === 'empty' || x === 'on:ink'), `${stage}: the stamp card (${L.stamps.join(', ')})`);
    await p.screenshot({ path: path.join(OUT, `${tag}-${stage.replace(/\s+/g, '-')}.png`) });
    // the buildings: a tap on each open one opens its place; a tap on the fog goes nowhere
    for (const hsp of L.hots) {
      await toMap();
      const pt = await p.evaluate(n => { const e = [...document.querySelectorAll('.pt-map .pt-mhot')].find(x => x.getAttribute('aria-label') === n), R = e.getBoundingClientRect(), sg = [...document.querySelectorAll('.pt-sign')].find(s => (s.querySelector('b') || {}).textContent === n);
        for (const [fx, fy] of [[0.5, 0.35], [0.3, 0.3], [0.7, 0.3], [0.5, 0.55], [0.25, 0.6], [0.75, 0.6]]) { const x = R.left + R.width * fx, y = R.top + R.height * fy, t = document.elementFromPoint(x, y); if (t === e) return { x, y, via: 'building' }; }
        return null; }, hsp.name);
      if (!pt) { check(false, `${stage}: ${hsp.name}: its building takes a tap somewhere (covered all over)`); continue; }
      await tapAt(pt.x, pt.y); await p.waitForTimeout(900);
      const h = await p.evaluate(() => location.hash);
      check(h === hsp.href, `${stage}: a tap on the ${hsp.name} building opens it (${h})`);
    }
    for (const f of L.fogs) {
      await toMap();
      const pt = await p.evaluate(n => { const e = [...document.querySelectorAll('.pt-map .pt-fog')].find(x => x.getAttribute('aria-label') === n), R = e.getBoundingClientRect(); return { x: R.left + R.width / 2, y: R.top + R.height * 0.35, top: (document.elementFromPoint(R.left + R.width / 2, R.top + R.height * 0.35) || {}).className }; }, f.name);
      await tapAt(pt.x, pt.y); await p.waitForTimeout(700);
      const h = await p.evaluate(() => location.hash);
      check(h === '#/town', `${stage}: a tap on the fogged ${f.name} goes nowhere (${h}; under the finger: ${String(pt.top).slice(0, 30)})`);
    }
    // the phone list: its rows open their places, locked rows don't
    if (L.list) {
      check(L.list.length === 6 && L.list.every(r => r.thumb || !r.link) && L.list.filter(r => !r.link).every(r => r.lock), `${stage}: the place list (${L.list.map(r => `${r.name}${r.link ? '' : ' 🔒'}${r.thumb ? '' : ' (no picture)'}`).join(', ')})`);
      for (const r of L.list.filter(x => x.link).slice(0, 2)) { await toMap(); const row = p.locator('.pt-place-row', { hasText: r.name }); await row.scrollIntoViewIfNeeded(); if (touch) await row.tap(); else await row.click(); await p.waitForTimeout(900);
        check(/^#\/town\/\w+$/.test(await p.evaluate(() => location.hash)), `${stage}: the ${r.name} row opens it (${await p.evaluate(() => location.hash)})`); }
      const lk = L.list.find(x => !x.link);
      if (lk) { await toMap(); const row = p.locator('.pt-place-row', { hasText: lk.name }); await row.scrollIntoViewIfNeeded(); if (touch) await row.tap(); else await row.click(); await p.waitForTimeout(600);
        check(await p.evaluate(() => location.hash) === '#/town', `${stage}: the locked ${lk.name} row goes nowhere`); }
    }
  }
  // the stamp card after a real win's panel: beat the park's pair, back on the map
  await toMap(save({}));
  await p.evaluate(() => TownPlay.start('kids')); await p.waitForTimeout(1200);
  await p.evaluate(() => TownPlay.change(S => { S.phase = 'finished'; S.result = { winner: 1, how: 'score', text: 'B+5.5' }; })); await p.waitForTimeout(600);
  await p.goto(BASE + '#/town'); await p.waitForTimeout(1200);
  const S2 = await look();
  check(S2.stamps[0] === 'on:ink' && S2.stamps.slice(1).every(x => x === 'empty'), `after a win over the Lee siblings, the stamp card: ${S2.stamps.join(', ')}`);
  await p.evaluate(() => document.querySelector('.pt-top').scrollIntoView({ block: 'center' }));
  const sb = await p.evaluate(() => { const R = document.querySelector('.pt-top').getBoundingClientRect(); return { x: Math.max(0, R.left), y: Math.max(0, R.top), width: Math.min(R.width, innerWidth), height: R.height }; });
  await p.screenshot({ path: path.join(OUT, `${tag}-stamp-card.png`), clip: sb });
  check(!errs.length, `no page errors (${errs.length})`);
  await ctx.close();
}
(async () => {
  fs.mkdirSync(OUT, { recursive: true });
  const b = await chromium.launch();
  for (const s of SIZES) { try { await run(b, s); } catch (e) { fails++; console.log(`FAIL ${s}: ${e.message.split('\n')[0]}`); } }
  await b.close();
  console.log(fails ? `town-signs-look: ${fails} failed` : 'town-signs-look: all ok');
})();
