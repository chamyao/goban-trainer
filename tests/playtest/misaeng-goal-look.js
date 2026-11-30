// Misaeng's goal box (tk-town.js goal(): .town-goal-main, the counsel hint under it .town-goal-hint, its buttons) in the
// English-only book: Book 1 complete reads "This book is complete. Book 2 is open: Menu → Book 2." in the main line
// (tk-world.js passes no Chinese for an English-only book: no "2→ 2"), and the goals through Book 2 carry no leftover
// fragment: no Chinese, no line without letters ("2→ 2", "……"), no line starting with punctuation, no doubled ◆.
// Book 2's goal is read after clearing its beats one by one, from the start to the end (every Nth beat: STEP).
// PLAYTEST_URL for the live site; PLAYTEST_SIZES (default 1280x800, iPhone 13).
const { chromium, devices } = require(require('child_process').execSync('npm root -g').toString().trim() + '/playwright');
const path = require('path'), fs = require('fs');
const BASE = (process.env.PLAYTEST_URL || 'http://localhost:8765') + '/index.html';
const SIZES = (process.env.PLAYTEST_SIZES || '1280x800,iPhone 13').split(',').map(s => s.trim());
const STEP = +(process.env.STEP || 3);
let fails = 0;
const check = (ok, w) => { if (!ok) fails++; console.log((ok ? 'ok   ' : 'FAIL ') + w); };
const CJK = /[㐀-鿿가-힯]/;
// a fragment: Chinese or Korean left in, a line with no letter, one that starts with punctuation, a doubled marker
const bad = s => !s ? '' : CJK.test(s) ? 'Chinese/Korean' : !/[A-Za-z]/.test(s) ? 'no letters' : /^[\s.,;:!?…·→)】」]/.test(s) ? 'starts with punctuation' : /◆\s*◆/.test(s) ? 'doubled ◆' : '';

async function run(b, size) {
  const m = size.match(/^(\d+)x(\d+)$/), opts = m ? { viewport: { width: +m[1], height: +m[2] } } : { ...devices[size] };
  const ctx = await b.newContext({ ...opts, serviceWorkers: 'block' }), p = await ctx.newPage();
  p.setDefaultTimeout(8000);
  const errs = [];
  p.on('pageerror', e => { errs.push(e.message); console.log('ERR', e.message); });
  await p.route('**/phaser.min.js', r => r.fulfill({ path: path.join(__dirname, 'vendor/phaser.min.js'), contentType: 'application/javascript' }));
  await p.route('**/*.mp3', r => r.fulfill({ status: 404, body: '' }));
  await p.route('**/script.google.com/**', r => r.fulfill({ status: 404, body: '' }));
  console.log(`--- ${size}`);
  // a save with a book's beats cleared up to (not including) beat i; the book's map loaded, the goal box read
  const at = async (book, upto) => {
    for (let t = 0; ; t++) try { await p.goto(BASE + '#/play', { waitUntil: 'load' }); await p.waitForTimeout(800);
      await p.evaluate(async ([n, upto]) => { await TK.load();
        for (const k of Object.keys(localStorage)) if (/^tk-|^gt-/.test(k) && k !== 'tk-test' && k !== 'tk-harness') localStorage.removeItem(k);
        TK.migrate21(); localStorage.setItem('tk-guide', 'off'); TKEnglish.set(true); localStorage.setItem('gt-username', 'playtest-goal');
        for (const nn of [21, 22]) TK.markSeen(nn + ':opening');
        for (const nd of TK.world(21).nodes) TK.markCleared(nd.key);   // Book 1 done (Book 2 opens after it)
        if (n === 22) TK.world(22).nodes.slice(0, upto).forEach(nd => TK.markCleared(nd.key));
        localStorage.setItem(`tk-world-${n}`, JSON.stringify(n === 21 ? { place: 'one-international', party: ['ms_jang'], pos: { place: 'one-international', x: 296, y: 200, f: 'down' } } : { place: 'jongno', party: ['ms_jang'] }));
      }, [book, upto]); break; } catch (e) { if (t > 1) throw e; await p.waitForTimeout(1500); }
    await p.goto(BASE + `#/tk/${book}`); await p.waitForTimeout(2500);
    for (let i = 0; i < 40 && !(await p.evaluate(() => !!(window.__w && window.__w.player))); i++) { const g = p.locator('.tk-scroll-go'); if (await g.count()) await g.first().click({ timeout: 1500 }).catch(() => {}); await p.waitForTimeout(250); }
    for (let i = 0; i < 30 && await p.evaluate(() => window.__w && window.__w.ui.busy()); i++) { await p.evaluate(() => window.__w.ui.advance()); await p.waitForTimeout(200); }
    await p.waitForTimeout(1500);
    return p.evaluate(() => { const g = document.querySelector('.town-goal'); if (!g) return null; const q = s => { const e = g.querySelector(s); return e ? { text: e.textContent.trim(), shown: (e.getBoundingClientRect().height > 0 && getComputedStyle(e).display !== 'none') ? e.innerText.trim() : '', before: getComputedStyle(e, '::before').content } : null; };
      return { main: q('.town-goal-main'), en: q('.town-goal-en'), hint: q('.town-goal-hint'), btns: [...g.querySelectorAll('button')].map(b => b.innerText.trim()), all: g.innerText.replace(/\s+/g, ' ').trim() }; });
  };
  // Book 1 complete
  const G1 = await at(21, 0);
  const main1 = G1 && G1.main ? `${G1.main.before.replace(/^"|"$/g, '')}${G1.main.shown}` : '';
  check(G1 && G1.main && G1.main.shown === 'This book is complete. Book 2 is open: Menu → Book 2.' && !(G1.en && G1.en.shown), `Book 1 complete: the goal reads "${main1}"${G1 && G1.en && G1.en.shown ? `, and under it "${G1.en.shown}"` : ''}`);
  check(G1 && !/2→ 2|2 → 2/.test(G1.all), `Book 1 complete: no "2→ 2" ("${G1 && G1.all}")`);
  // Book 2, from its first beat to the end
  const n2 = await p.evaluate(() => TK.world(22).nodes.length);
  const seen = new Map();
  for (let i = 0; i <= n2; i += (i === n2 ? 1 : Math.min(STEP, n2 - i) || 1)) {
    const G = await at(22, i);
    if (!G) { check(false, `Book 2 after ${i} beats: a goal box`); continue; }
    for (const [part, x] of [['goal', G.main], ['second line', G.en], ['counsel', G.hint]]) { if (!x || !x.shown) continue;
      const why = bad(x.shown); const k = `${part}: ${x.shown}`; if (seen.has(k)) continue; seen.set(k, i);
      check(!why, `Book 2 after ${i}/${n2} beats, the ${part}: "${x.shown.slice(0, 100)}"${why ? ` (${why})` : ''}`); }
    for (const t of G.btns) { const why = /[㐀-鿿]/.test(t) ? 'Chinese' : ''; const k = `button: ${t}`; if (seen.has(k)) continue; seen.set(k, i); check(!why, `Book 2 after ${i} beats, a button: "${t}"${why ? ` (${why})` : ''}`); }
    if (i === n2) break;
  }
  check(!errs.length, `no page errors (${errs.length})`);
  await ctx.close();
}
(async () => {
  const b = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-webgl'] });
  for (const s of SIZES) { try { await run(b, s); } catch (e) { fails++; console.log(`FAIL ${s}: ${e.message.split('\n')[0]}`); } }
  await b.close();
  console.log(fails ? `misaeng-goal-look: ${fails} failed` : 'misaeng-goal-look: all ok');
})();
