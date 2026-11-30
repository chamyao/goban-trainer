// Baduk Society's places with their people painted in (town.js townScene: assets/town/scene/<key>.webp and each person's
// region, hotspots.json, as a tappable .pt-hot with its tag inside), at 1280 and on a phone, in each state a player meets
// them: the park fresh and beaten; the skate park with the crew, then the crew and the rival pair (new, then beaten);
// the plaza; the go club with the seniors, then the seniors and the rivals again; the hall with each partner. For every
// person: their region and tag inside the scene, the tag inside the region and clear of its upper part (where the faces
// are painted), two pairs' regions separable (little overlap, a tap in each opens that pair), the tag's state
// ("stamp ✓", "beaten", "new!") right for the save, and a tap opening the right talk. A locked place's address shows the
// map. The scenes are shot with the regions outlined (out/town-scenes/<size>-<key>.png) to see they sit on the people.
// PLAYTEST_URL for the live site; PLAYTEST_SIZES (default 1280x800, iPhone 13).
const { chromium, devices } = require(require('child_process').execSync('npm root -g').toString().trim() + '/playwright');
const path = require('path'), fs = require('fs');
const BASE = (process.env.PLAYTEST_URL || 'http://localhost:8765') + '/index.html';
const SIZES = (process.env.PLAYTEST_SIZES || '1280x800,iPhone 13').split(',').map(s => s.trim());
const OUT = path.join(__dirname, 'out/town-scenes');
const FACE = 0.4;   // the upper share of a region where the faces are painted
let fails = 0;
const check = (ok, w) => { if (!ok) fails++; console.log((ok ? 'ok   ' : 'FAIL ') + w); };
const note = w => console.log('NOTE ' + w);
const save = (beat, partner = 'hana', partners = { hana: { bond: 2 } }) => ({ name: 'Tester', coins: 50, partner, partners, won: Object.keys(beat).length, beat, wonWith: { hana: 1 }, goals: {}, game: null, played: 3 });
// [what, save, place, key, expected tag states by hotspot id ('' = no state word)]
const CASES = [
  ['the park, fresh', save({}), 'park', 'park-kids', { kids: '' }],
  ['the park, beaten', save({ kids: 1 }), 'park', 'park-kids', { kids: 'stamp ✓' }],
  ['the skate park, the crew', save({ kids: 1 }), 'skate', 'skate-crew', { rivals: '' }],
  ['the skate park, the crew beaten and the rival pair new', save({ kids: 1, rivals: 1 }), 'skate', 'skate-both', { rivals: 'stamp ✓', rival1: 'new!' }],
  ['the skate park, the rival pair beaten', save({ kids: 1, rivals: 1, rival1: 1 }), 'skate', 'skate-both', { rivals: 'stamp ✓', rival1: 'beaten' }],
  ['the office plaza', save({ kids: 1, rivals: 1 }), 'plaza', 'plaza-office', { office: '' }],
  ['the go club, the seniors', save({ kids: 1, rivals: 1, office: 1 }), 'club', 'club-seniors', { club: '' }],
  ['the go club, the seniors beaten and the rivals again', save({ kids: 1, rivals: 1, office: 1, club: 1 }), 'club', 'club-both', { club: 'stamp ✓', rival2: 'new!' }],
  ['the hall, with Hana', save({ kids: 1 }), 'hall', 'hall-hana', {}],
  ['the hall, with Kai', save({ kids: 1, rivals: 1 }, 'kai', { hana: { bond: 2 }, kai: { bond: 0 } }), 'hall', 'hall-kai', {}],
  ['the hall, with Yuna', save({ kids: 1, rivals: 1, office: 1, club: 1 }, 'yuna', { hana: { bond: 2 }, kai: { bond: 0 }, yuna: { bond: 0 } }), 'hall', 'hall-yuna', {}],
];

async function run(b, size) {
  const m = size.match(/^(\d+)x(\d+)$/), opts = m ? { viewport: { width: +m[1], height: +m[2] } } : { ...devices[size] }, touch = !!opts.hasTouch;
  const ctx = await b.newContext({ ...opts, serviceWorkers: 'block' }), p = await ctx.newPage(), tag = size.replace(/\s+/g, '').toLowerCase();
  p.setDefaultTimeout(8000);
  const errs = [];
  p.on('pageerror', e => { errs.push(e.message); console.log('ERR', e.message); });
  await p.route('**/script.google.com/**', r => r.fulfill({ status: 404, body: '' }));
  for (let t = 0; ; t++) try { await p.goto(BASE + '#/town', { waitUntil: 'load' }); await p.waitForTimeout(1500); break; } catch (e) { if (t > 1) throw e; await p.waitForTimeout(1500); }
  console.log(`--- ${size} (${await p.evaluate(() => innerWidth)}px)`);
  const spots = await p.evaluate(() => fetch('assets/town/scene/hotspots.json?v=1').then(r => r.json()));
  for (const [what, st, place, key, states] of CASES) {
    await p.evaluate(s => localStorage.setItem('gt-town', JSON.stringify(s)), st);
    await p.goto(BASE + '#/town'); await p.waitForTimeout(300);
    await p.goto(BASE + `#/town/${place}`); await p.waitForTimeout(800);
    await p.evaluate(() => { const m = document.getElementById('authModalBackdrop'); if (m) m.hidden = true; });
    for (let i = 0; i < 30 && !(await p.evaluate(() => { const s = document.querySelector('.pt-scene'); return !!s && s.classList.contains('pt-painted-people'); })); i++) await p.waitForTimeout(150);
    const S = await p.evaluate(F => {
      const sc = document.querySelector('.pt-scene'); if (!sc) return null;
      sc.scrollIntoView({ block: 'center' });
      const R = sc.getBoundingClientRect(), r = e => { const q = e.getBoundingClientRect(); return { x: q.left, y: q.top, r: q.right, b: q.bottom, w: q.width, h: q.height }; };
      return { painted: sc.classList.contains('pt-painted-people'), bg: getComputedStyle(sc).backgroundImage, sc: r(sc), stand: sc.querySelectorAll('.pt-vn').length,
        hots: [...sc.querySelectorAll('.pt-hot')].map(e => { const t = e.querySelector('.pt-hot-tag');
          return { label: e.getAttribute('aria-label'), box: r(e), tag: t ? r(t) : null, small: t && t.querySelector('small') ? t.querySelector('small').textContent : '', tagText: t ? t.innerText.replace(/\s+/g, ' ') : '' }; }) };
    }, FACE);
    if (!S) { check(false, `${what}: a scene`); continue; }
    check(S.painted && S.bg.includes(`scene/${key}.webp`) && !S.stand, `${what}: painted with its people (${key}.webp${S.stand ? `; ${S.stand} stand-ins left` : ''})`);
    const ids = Object.keys(spots[key] || {});
    check(S.hots.length === ids.length, `${what}: a region for each person in hotspots.json (${S.hots.map(h => h.label).join(', ')}; the file: ${ids.join(', ')})`);
    const inS = q => q && q.x >= S.sc.x - 1 && q.r <= S.sc.r + 1 && q.y >= S.sc.y - 1 && q.b <= S.sc.b + 1;
    const ov = (a, c) => Math.max(0, Math.min(a.r, c.r) - Math.max(a.x, c.x)) * Math.max(0, Math.min(a.b, c.b) - Math.max(a.y, c.y));
    for (const h of S.hots) {
      const face = { x: h.box.x, r: h.box.r, y: h.box.y, b: h.box.y + h.box.h * FACE };
      check(inS(h.box) && inS(h.tag), `${what}: ${h.label}: region and tag inside the scene (tag ${h.tag ? `${Math.round(h.tag.x)}–${Math.round(h.tag.r)} × ${Math.round(h.tag.y)}–${Math.round(h.tag.b)}` : 'none'}, scene ${Math.round(S.sc.x)}–${Math.round(S.sc.r)} × ${Math.round(S.sc.y)}–${Math.round(S.sc.b)})`);
      check(h.tag && h.tag.x >= h.box.x - 1 && h.tag.r <= h.box.r + 1 && h.tag.y >= h.box.y - 1 && h.tag.b <= h.box.b + 1, `${what}: ${h.label}: the tag inside the region`);
      check(h.tag && !ov(h.tag, face), `${what}: ${h.label}: the tag clear of the faces (the region's top ${FACE * 100}%: tag top ${h.tag ? Math.round((h.tag.y - h.box.y) / h.box.h * 100) : '?'}% down)`);
    }
    // the state words, by person
    const want = await p.evaluate(([st]) => Object.fromEntries(Object.keys(st).map(id => [id, (Town.pair(id) || {}).name])), [states]);
    for (const [id, word] of Object.entries(states)) {
      const h = S.hots.find(x => x.label === want[id]);
      const got = h ? (h.small.match(/stamp ✓|beaten|new!/) || [''])[0] : null;
      check(h && got === word, `${what}: ${want[id]} reads ${word ? `"${word}"` : 'no state'} (tag "${h ? h.tagText : 'not found'}")`);
    }
    // two pairs: separable, and a tap in each opens that pair
    if (S.hots.length === 2) { const a = ov(S.hots[0].box, S.hots[1].box), min = Math.min(S.hots[0].box.w * S.hots[0].box.h, S.hots[1].box.w * S.hots[1].box.h);
      check(a / min < 0.1, `${what}: the two regions overlap ${Math.round(a / min * 100)}% of the smaller`); }
    for (const h of S.hots) {
      // a tap on the person: the middle of their region, below the faces' band and above the tag, off the other region
      const pt = await p.evaluate(([lbl, F]) => { const e = [...document.querySelectorAll('.pt-scene .pt-hot')].find(x => x.getAttribute('aria-label') === lbl), R = e.getBoundingClientRect(), t = e.querySelector('.pt-hot-tag').getBoundingClientRect();
        for (const fx of [0.5, 0.35, 0.65, 0.2, 0.8]) for (const fy of [0.45, 0.3, 0.6]) { const x = R.left + R.width * fx, y = R.top + R.height * fy; if (y > t.top - 2 && y < t.bottom + 2 && x > t.left && x < t.right) continue; const top = document.elementFromPoint(x, y); if (top && (top === e || e.contains(top))) return { x, y }; }
        return null; }, [h.label, FACE]);
      if (!pt) { check(false, `${what}: ${h.label}: somewhere in its region takes a tap (covered all over)`); continue; }
      if (touch) await p.touchscreen.tap(pt.x, pt.y); else await p.mouse.click(pt.x, pt.y);
      await p.waitForTimeout(500);
      const talk = await p.evaluate(() => { const t = document.querySelector('.pt-talk .pt-talkbox, .pt-talkbox'); return t ? t.innerText.replace(/\s+/g, ' ') : ''; });
      check(talk.includes(h.label), `${what}: a tap on ${h.label} opens their talk ("${talk.slice(0, 90)}")`);
    }
    // the regions outlined, for the eye
    await p.evaluate(() => { const st = document.createElement('style'); st.id = 'hot-outline'; st.textContent = '.pt-scene .pt-hot { outline: 3px dashed #ff00d4 !important; } .pt-scene .pt-hot-tag { outline: 2px solid #00e1ff !important; }'; document.head.append(st); document.querySelector('.pt-scene').scrollIntoView({ block: 'center' }); });
    await p.waitForTimeout(150);
    const sb = await p.evaluate(() => { const R = document.querySelector('.pt-scene').getBoundingClientRect(); return { x: Math.max(0, R.left), y: Math.max(0, R.top), width: Math.min(R.width, innerWidth), height: Math.min(R.height, innerHeight - Math.max(0, R.top)) }; });
    await p.screenshot({ path: path.join(OUT, `${tag}-${key}-${what.replace(/[^a-z]+/gi, '-').toLowerCase()}.png`), clip: sb });
    await p.evaluate(() => document.getElementById('hot-outline')?.remove());
  }
  // a locked place's address: the map, not the place
  await p.evaluate(s => localStorage.setItem('gt-town', JSON.stringify(s)), save({}));
  await p.goto(BASE + '#/town/club'); await p.waitForTimeout(1000);
  const lk = await p.evaluate(() => ({ map: !!document.querySelector('.pt-map'), scene: !!document.querySelector('.pt-scene') }));
  check(lk.map && !lk.scene, `a locked place (#/town/club on a fresh save) shows the map, not the place (map ${lk.map}, scene ${lk.scene})`);
  check(!errs.length, `no page errors (${errs.length})`);
  await ctx.close();
}
(async () => {
  fs.mkdirSync(OUT, { recursive: true });
  const b = await chromium.launch();
  for (const s of SIZES) { try { await run(b, s); } catch (e) { fails++; console.log(`FAIL ${s}: ${e.message.split('\n')[0]}`); } }
  await b.close();
  console.log(fails ? `town-scenes-look: ${fails} failed` : 'town-scenes-look: all ok');
})();
