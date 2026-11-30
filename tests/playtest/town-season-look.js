// Baduk Society under the seasonal theme, on phones (and a desktop for contrast): the Wukong mascot stays off the
// society's pages (#/town, a place, #/town/play) and is still about on the site's other pages; the seasonal wall
// (body's background, scrolled with the page on phones) reaches the bottom of the town's place list, not ending in plain
// dark partway down (checked by the body's height and background-attachment; the full-page screenshot shows it). The
// theme is set to Seasonal (whatever the season is, as the site picks it).
// PLAYTEST_URL for the live site; PLAYTEST_SIZES (default iPhone 13, Galaxy S8, 1280x800). Screenshots:
// out/town-season-<size>-<where>.png.
const { chromium, devices } = require(require('child_process').execSync('npm root -g').toString().trim() + '/playwright');
const path = require('path'), fs = require('fs');
const BASE = (process.env.PLAYTEST_URL || 'http://localhost:8765') + '/index.html';
const SIZES = (process.env.PLAYTEST_SIZES || 'iPhone 13,Galaxy S8,1280x800').split(',').map(s => s.trim());
let fails = 0;
const check = (ok, w) => { if (!ok) fails++; console.log((ok ? 'ok   ' : 'FAIL ') + w); };
const note = w => console.log('NOTE ' + w);

async function run(b, size) {
  const m = size.match(/^(\d+)x(\d+)$/), opts = m ? { viewport: { width: +m[1], height: +m[2] } } : { ...devices[size] };
  const ctx = await b.newContext(opts), p = await ctx.newPage(), tag = size.replace(/\s+/g, '').toLowerCase();
  const errs = [];
  p.on('pageerror', e => { errs.push(e.message); console.log('ERR', e.message); });
  await p.route('**/script.google.com/**', r => r.fulfill({ status: 404, body: '' }));
  await p.route('**/api.github.com/**', r => r.fulfill({ status: 404, body: '' }));
  for (let t = 0; ; t++) try { await p.goto(BASE + '#/town', { waitUntil: 'load' }); await p.waitForTimeout(1500);
    await p.evaluate(() => { for (const k of Object.keys(localStorage)) if (/^gt-town/.test(k)) localStorage.removeItem(k);
      localStorage.setItem('gt-town', JSON.stringify({ name: 'Tester', coins: 0, partner: 'hana', partners: { hana: { bond: 0 } }, won: 0, beat: {}, wonWith: {}, goals: {}, game: null })); });
    await p.goto(BASE + '#/town', { waitUntil: 'load' }); await p.waitForTimeout(2000); break; } catch (e) { if (t > 1) throw e; await p.waitForTimeout(1500); }
  await p.evaluate(() => { const m = document.getElementById('authModalBackdrop'); if (m) m.hidden = true; });
  // the theme picker set to Seasonal, as a player picks it
  const sel = p.locator('select').filter({ has: p.locator('option', { hasText: 'Seasonal' }) }).first();
  if (await sel.count()) { await sel.selectOption({ label: 'Seasonal' }).catch(() => {}); await p.waitForTimeout(800); }
  const W = await p.evaluate(() => innerWidth);
  const season = await p.evaluate(() => [...document.body.classList].filter(c => /^season-/.test(c)).join(' '));
  console.log(`--- ${size} (${W}px; body ${season || 'no season class'})`);
  const look = () => p.evaluate(() => {
    const wk = document.getElementById('wukong'), cs = wk && getComputedStyle(wk), R = wk && wk.getBoundingClientRect();
    const bs = getComputedStyle(document.body);
    return { hash: location.hash, wukong: !!wk, wkShown: !!wk && cs.visibility !== 'hidden' && cs.display !== 'none' && +cs.opacity > 0 && R.width > 0 && R.height > 0,
      attach: bs.backgroundAttachment, img: bs.backgroundImage, bodyH: Math.round(document.body.getBoundingClientRect().height), docH: document.documentElement.scrollHeight };
  });
  // 1. the town map, a place, a match: no mascot
  for (const [where, go] of [['map', null], ['park', '#/town/park'], ['play', 'play']]) {
    if (go === 'play') { await p.locator('.pt-talk button.primary').click(); await p.waitForTimeout(1500); }
    else if (go) { await p.goto(BASE + go); await p.waitForTimeout(1500); }
    const L = await look();
    check(!L.wkShown, `${L.hash}: no mascot (${L.wukong ? (L.wkShown ? 'shown' : 'hidden') : 'not on the page'})`);
    await p.screenshot({ path: path.join(__dirname, `out/town-season-${tag}-${where}.png`), fullPage: true });
  }
  // 2. the place list: the seasonal wall behind it to the bottom (body's background scrolls with the page on phones, and
  // the body is as tall as the page), compared with the bottom of the list on the screenshot
  await p.goto(BASE + '#/town'); await p.waitForTimeout(2000);
  const L = await look(), narrow = W <= 700;
  if (!/url\(/.test(L.img)) note(`no seasonal picture on the body (${L.img.slice(0, 60)}): the site's season is off`);
  else if (narrow) {
    const list = await p.evaluate(() => { const e = document.querySelector('.pt-place-list'); if (!e) return null; const R = e.getBoundingClientRect(); return { top: Math.round(R.top + scrollY), bottom: Math.round(R.bottom + scrollY) }; });
    check(L.attach.split(',').every(a => a.trim() === 'scroll'), `phone: the seasonal background scrolls with the page (background-attachment: ${L.attach})`);
    check(list && L.bodyH >= list.bottom - 1, `phone: the page's background reaches past the bottom of the place list (body ${L.bodyH}px tall, the list ends at ${list && list.bottom}px, page ${L.docH}px)`);
    await p.screenshot({ path: path.join(__dirname, `out/town-season-${tag}-list.png`), fullPage: true });   // (the wall behind the list, by eye)
  } else check(true, `wide: background-attachment ${L.attach} (unchanged)`);
  // 3. elsewhere on the site the mascot is still about
  for (const where of ['#/stream', '#/']) {
    await p.goto(BASE + where); await p.waitForTimeout(2500);
    const O = await look();
    check(O.wkShown, `${where}: the mascot is still about (${O.wukong ? (O.wkShown ? 'shown' : 'hidden') : 'not on the page'})`);
  }
  check(!errs.length, `no page errors (${errs.length})`);
  await ctx.close();
}
(async () => {
  fs.mkdirSync(path.join(__dirname, 'out'), { recursive: true });
  const b = await chromium.launch();
  for (const s of SIZES) await run(b, s);
  await b.close();
  console.log(fails ? `town-season-look: ${fails} failed` : 'town-season-look: all ok');
})();
