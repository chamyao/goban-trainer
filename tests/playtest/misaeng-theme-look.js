// Misaeng (Books 1 and 2: worlds 21, 22) in the site's themes, now that the stories wear them (app.js Theme.apply: the user,
// "make the tk misaeng etc have the site theme carry over"): Classic (the baseline), Seasonal (the season's wall: winter
// now) and Tavern, at 1280 and on a phone. For each: the map with its HUD (goal box, strip, Menu), a line of dialogue with
// its portrait, the opening scroll (a cutscene's card), a duel (a decision board), a record board's A-D choices and the
// level page. Every text that matters is measured against what is actually behind it: the element is shot with its text
// made invisible, and tests/playtest/contrast.py reads the pixels (WCAG contrast of the text colour against them).
// Also: the mascot (#wukong) over a dialogue box, a scroll, the duel's talk box or the goal box.
// Out: out/misaeng-theme/<dev>-<theme>-<book>-<where>.png, the clips under out/misaeng-theme/clips/, and
// out/misaeng-theme/measures.json for contrast.py.
// PLAYTEST_URL for the live site; PLAYTEST_DEVICES (default desktop, iPhone 13); THEMES (default classic,seasonal,tavern);
// BOOKS (default 21,22).
const { chromium, devices } = require(require('child_process').execSync('npm root -g').toString().trim() + '/playwright');
const path = require('path'), fs = require('fs');
const BASE = (process.env.PLAYTEST_URL || 'http://localhost:8765') + '/index.html';
const DEVS = (process.env.PLAYTEST_DEVICES || 'desktop,iPhone 13').split(',').map(s => s.trim());
const THEMES = (process.env.THEMES || 'classic,seasonal,tavern').split(',').map(s => s.trim());
const BOOKS = (process.env.BOOKS || '21,22').split(',').map(Number);
const OUT = path.join(__dirname, 'out/misaeng-theme'), CLIPS = path.join(OUT, 'clips');
let fails = 0;
const check = (ok, w) => { if (!ok) fails++; console.log((ok ? 'ok   ' : 'FAIL ') + w); };
const note = w => console.log('NOTE ' + w);
const measures = [];
// what is read at each stop (the first visible match of each)
const TEXTS = {
  map: ['.tk-head h2 .zh', '.tk-head h2', '.tk-head .sub', '.town-goal', '.tk-strip', '.tk-menu-btn', 'a.tk-world.on', 'a.tk-world:not(.on)', '.tk-chron-btn'],
  talk: ['.town-dlg .town-who', '.town-dlg .town-en'],
  scroll: ['.tk-scroll-wrap h3', '.tk-scroll-wrap p.en'],
  duel: ['.tk-duel-dlg .town-who', '.tk-duel-dlg .town-en', '.tk-duel-dilemma span', '.tk-duel-src', '.tk-duel-key'],
  choices: ['.tk-duel-src', '.tk-duel-dlg .town-en'],
  level: ['aside .panel h2', 'aside .panel .meta-sub', 'aside .tk-dilemma, aside .panel p', '.crumbs, #crumbs'],
};

async function run(b, dev, theme, book) {
  const opts = dev === 'desktop' ? { viewport: { width: 1280, height: 800 } } : { ...devices[dev] };
  const ctx = await b.newContext({ ...opts, serviceWorkers: 'block' }), p = await ctx.newPage();
  const tag = `${dev.replace(/\s+/g, '').toLowerCase()}-${theme}-${book}`;
  p.setDefaultTimeout(5000);   // (a covered button fails fast, not after 30 s a try)
  const errs = [];
  p.on('pageerror', e => { errs.push(e.message); console.log('ERR', e.message); });
  await p.route('**/phaser.min.js', r => r.fulfill({ path: path.join(__dirname, 'vendor/phaser.min.js'), contentType: 'application/javascript' }));
  await p.route('**/*.mp3', r => r.fulfill({ status: 404, body: '' }));
  await p.route('**/script.google.com/**', r => r.fulfill({ status: 404, body: '' }));
  await p.route('**/api.github.com/**', r => r.fulfill({ status: 404, body: '' }));
  // a save: the theme, the book's beats all open (the boards are opened directly), the opening not yet seen (its scroll)
  for (let t = 0; ; t++) try { await p.goto(BASE + '#/play', { waitUntil: 'load' }); await p.waitForTimeout(1200);
    await p.evaluate(async ([n, th]) => { await TK.load(); const w = TK.world(n);
      for (const k of Object.keys(localStorage)) if (/^tk-|^gt-/.test(k) && k !== 'tk-test' && k !== 'tk-harness') localStorage.removeItem(k);
      if (th !== 'seasonal') localStorage.setItem('gt-theme', th);
      if (n === 21) TK.migrate21();
      localStorage.setItem('tk-guide', 'off'); TKEnglish.set(true);
      for (const nd of w.nodes) TK.markCleared(nd.key);
      localStorage.setItem(`tk-world-${n}`, JSON.stringify(n === 21 ? { place: 'one-international', party: ['ms_jang'], pos: { place: 'one-international', x: 296, y: 200, f: 'down' } } : { place: 'jongno', party: ['ms_jang'] }));
    }, [book, theme]); break; } catch (e) { if (t > 1) throw e; await p.waitForTimeout(1500); }
  await p.goto(BASE + `#/tk/${book}`); await p.waitForTimeout(2500);
  // the site's username prompt (no username on this save): Cancel, as a player would
  const dismiss = async () => { for (let i = 0; i < 6; i++) { const c = p.locator('button', { hasText: /^Cancel$/ }).filter({ visible: true }); if (!(await c.count())) break; await c.first().click({ timeout: 1500 }).catch(() => {}); await p.waitForTimeout(300); } };
  await dismiss();
  const W = await p.evaluate(() => innerWidth), H = await p.evaluate(() => innerHeight);
  const body = await p.evaluate(() => document.body.className);
  console.log(`--- ${dev} ${theme} Book ${book === 21 ? 1 : 2} (${W}x${H}; body "${body}")`);
  check(theme === 'classic' ? !/season-|theme-tavern/.test(body) : theme === 'tavern' ? /theme-tavern/.test(body) : /season-/.test(body), `the story wears the ${theme} theme (body "${body}")`);
  // measure: each text's colour, and a clip of what's behind it with the text made invisible
  const measure = async where => {
    for (const sel of TEXTS[where]) {
      const loc = p.locator(sel).filter({ visible: true }).first();
      if (!(await loc.count())) continue;
      await loc.evaluate(e => e.scrollIntoView({ block: 'nearest' })).catch(() => {});   // (the story's talk box can sit below the window's edge at 1280x800)
      const info = await loc.evaluate(e => { const cs = getComputedStyle(e), R = e.getBoundingClientRect(); return { color: cs.color, size: parseFloat(cs.fontSize), bold: +cs.fontWeight >= 700, text: e.innerText.trim().slice(0, 50), r: [R.left, R.top, R.width, R.height].map(Math.round) }; });
      if (!info.text || info.r[2] < 4 || info.r[3] < 4) continue;
      // covered (the phone's full-window game over the book tabs): nothing to read there
      const top = await loc.evaluate(e => { const R = e.getBoundingClientRect(), x = R.left + Math.min(R.width / 2, 12), y = R.top + R.height / 2, t = document.elementFromPoint(x, y); return !!t && (t === e || e.contains(t) || t.contains(e) || (t.tagName === 'CANVAS' && !!t.closest('.tk-map') && !!e.closest('.tk-map'))); });   // (the game's canvas sits over its own talk box, which shows through)
      if (!top) continue;
      await loc.evaluate(e => { e.dataset.ink = '1'; const st = document.createElement('style'); st.id = 'ink-off'; st.textContent = '[data-ink="1"], [data-ink="1"] * { color: transparent !important; text-shadow: none !important; -webkit-text-stroke: 0 !important; caret-color: transparent !important; } [data-ink="1"] svg, [data-ink="1"] img, [data-ink="1"] canvas { visibility: hidden !important; }'; document.head.append(st); });
      const file = path.join(CLIPS, `${tag}-${where}-${measures.length}.png`);
      await p.waitForTimeout(60);
      const clip = { x: Math.max(0, info.r[0]), y: Math.max(0, info.r[1]), width: Math.min(info.r[2], W - Math.max(0, info.r[0])), height: Math.min(info.r[3], H - Math.max(0, info.r[1])) };
      if (clip.width > 2 && clip.height > 2) await p.screenshot({ path: file, clip }).catch(() => {});
      await loc.evaluate(e => { delete e.dataset.ink; document.getElementById('ink-off')?.remove(); });
      if (fs.existsSync(file)) measures.push({ dev, theme, book, where, sel, ...info, file: path.relative(OUT, file) });
    }
    // the mascot over something that's read
    const wk = await p.evaluate(() => { const w = document.getElementById('wukong'); if (!w) return null; const cs = getComputedStyle(w); if (cs.visibility === 'hidden' || cs.display === 'none') return null;
      // the sprite itself: the box round the canvas's painted pixels (the canvas spans the window)
      const C = w.getBoundingClientRect(), g = w.getContext && w.getContext('2d'); if (!g || !w.width) return null;
      const d = g.getImageData(0, 0, w.width, w.height).data, sx = C.width / w.width, sy = C.height / w.height;
      let x0 = 1e9, y0 = 1e9, x1 = -1, y1 = -1;
      for (let y = 0; y < w.height; y += 2) for (let x = 0; x < w.width; x += 2) if (d[(y * w.width + x) * 4 + 3] > 20) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
      if (x1 < 0) return null;
      const R = { left: C.left + x0 * sx, top: C.top + y0 * sy, right: C.left + (x1 + 2) * sx, bottom: C.top + (y1 + 2) * sy }; const hits = [];
      for (const s of ['.town-dlg', '.tk-scroll-wrap', '.tk-duel-dlg', '.town-goal', '.tk-duel-dilemma', 'aside .panel']) for (const e of document.querySelectorAll(s)) { const B = e.getBoundingClientRect(); if (!B.width) continue;
        const a = Math.max(0, Math.min(R.right, B.right) - Math.max(R.left, B.left)) * Math.max(0, Math.min(R.bottom, B.bottom) - Math.max(R.top, B.top)); if (a > 0) hits.push(`${s} ${Math.round(a)} px²`); }
      return hits; });
    if (wk && wk.length) note(`${where}: the mascot over ${wk.join(', ')}`);
    await p.screenshot({ path: path.join(OUT, `${tag}-${where}.png`) });
  };
  // the opening scroll (the book's first card), then the map
  for (let i = 0; i < 20 && !(await p.locator('.tk-scroll-wrap').count()); i++) await p.waitForTimeout(250);
  if (await p.locator('.tk-scroll-wrap').count()) { await measure('scroll'); for (let i = 0; i < 12 && await p.locator('.tk-scroll-go').count(); i++) { await p.locator('.tk-scroll-go').first().click({ timeout: 1500 }).catch(() => {}); await p.waitForTimeout(400); } }
  else note('no opening scroll shown');
  for (let i = 0; i < 60 && !(await p.evaluate(() => !!(window.__w && window.__w.player))); i++) { const g = p.locator('.tk-scroll-go'); if (await g.count()) await g.first().click({ timeout: 1500 }).catch(() => {}); await p.waitForTimeout(250); }
  for (let i = 0; i < 30 && await p.evaluate(() => window.__w && window.__w.ui.busy()); i++) { await p.evaluate(() => window.__w.ui.advance()); await p.waitForTimeout(200); }
  await p.waitForTimeout(2500);
  await measure('map');
  // a line of dialogue with the lead's portrait
  await p.evaluate(() => window.__w.talk([['say', 'ms_jang', 'I play go. I keep the record of every game in my head.', '']]));
  for (let i = 0; i < 40 && !(await p.evaluate(() => /every game in my head/.test((document.querySelector('.town-dlg') || {}).textContent || ''))); i++) await p.waitForTimeout(150);   // (the line typed out)
  await measure('talk');
  for (let i = 0; i < 12 && await p.evaluate(() => window.__w.ui.busy()); i++) { await p.evaluate(() => window.__w.ui.advance()); await p.waitForTimeout(200); }
  // a decision board (the book's first beat with a dilemma and no record), then a record board with A-D
  const keys = await p.evaluate(n => { const w = TK.world(n); const dec = w.nodes.find(nd => nd.dilemma && nd.record == null), rec = w.nodes.find(nd => Number.isInteger([].concat(nd.record == null ? [] : nd.record)[0]) && nd.choices); return { dec: dec && dec.key, rec: rec && rec.key }; }, book);
  for (const [where, key] of [['duel', keys.dec], ['choices', keys.rec]]) {
    if (!key) { note(`${where}: no such board in the book`); continue; }
    await p.evaluate(([n, k]) => { const pr = loadProgress(); TK.undoCleared(pr, k); TK.saveProg(pr); localStorage.removeItem('tk-rest'); TKOverlay.open(n, k, { host: document.querySelector('.tk-map') }); }, [book, key]);
    for (let i = 0; i < 40 && !(await p.evaluate(() => !!(window.__trainer && window.__trainer.alive && document.querySelector('.tk-duel')))); i++) await p.waitForTimeout(150);
    await p.waitForTimeout(700);
    await measure(where);
    await p.keyboard.press('Escape'); await p.waitForTimeout(700);
    for (let i = 0; i < 12 && await p.evaluate(() => window.__w && window.__w.ui.busy()); i++) { await p.evaluate(() => window.__w.ui.advance()); await p.waitForTimeout(200); }
  }
  // the level page (#/tk/<book>/<key>)
  if (keys.dec) { await p.goto(BASE + `#/tk/${book}/${keys.dec}`); await p.waitForTimeout(2500); await dismiss(); await measure('level'); }
  check(!errs.length, `no page errors (${errs.length})`);
  await ctx.close();
}
(async () => {
  fs.mkdirSync(CLIPS, { recursive: true });
  const b = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-webgl'] });
  for (const d of DEVS) for (const t of THEMES) for (const bk of BOOKS) { try { await run(b, d, t, bk); } catch (e) { fails++; console.log(`FAIL ${d} ${t} ${bk}: ${e.message.split('\n')[0]}`); } }
  await b.close();
  const prev = fs.existsSync(path.join(OUT, 'measures.json')) && process.env.APPEND ? JSON.parse(fs.readFileSync(path.join(OUT, 'measures.json'))) : [];
  fs.writeFileSync(path.join(OUT, 'measures.json'), JSON.stringify(prev.concat(measures), null, 1));
  console.log(`${measures.length} texts measured: python3 tests/playtest/contrast.py`);
  console.log(fails ? `misaeng-theme-look: ${fails} failed` : 'misaeng-theme-look: all ok');
})();
