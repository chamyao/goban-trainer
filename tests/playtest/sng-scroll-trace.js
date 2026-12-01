// A trace (iPhone 13, live): the scroll position, the page height, your turn, .sng bottom padding and the bar height, each time one changes, over six of your turns.
const { chromium, devices } = require(require('child_process').execSync('npm root -g').toString().trim() + '/playwright');
(async () => { const b = await chromium.launch(); const ctx = await b.newContext({ ...devices['iPhone 13'], serviceWorkers: 'block' }); const p = await ctx.newPage();
  await p.route('**/script.google.com/**', r => r.fulfill({ status: 404, body: '' }));
  const URL = 'https://chamyao.github.io/goban-trainer/index.html';
  for (let t = 0; t < 3; t++) try { await p.goto(URL + '#/sng'); await p.waitForTimeout(2500); break; } catch {}
  await p.evaluate(() => { localStorage.setItem('gt-username', 'x'); localStorage.removeItem('gt-sng'); }); await p.reload(); await p.waitForTimeout(2500);
  await p.evaluate(() => { const m = document.getElementById('authModalBackdrop'); if (m) m.hidden = true; });
  await p.locator('.sng-lobby button.primary').tap();
  await p.evaluate(() => { window.__J = []; let last = null; setInterval(() => { const s = SNG._state(), y = Math.round(scrollY), hgt = document.documentElement.scrollHeight, w = !!s.waiting, pad = getComputedStyle(document.querySelector('.sng') || document.body).paddingBottom, ctrl = document.querySelector('.sng-ctrl'), ch = ctrl ? Math.round(ctrl.getBoundingClientRect().height) : 0; const k = `${y}|${hgt}|${w}|${pad}|${ch}`; if (k !== last) { window.__J.push({ t: Math.round(performance.now()), y, hgt, w, pad, ch, acts: s.H ? s.H.actions.length : 0 }); last = k; } }, 30); });
  for (let i = 0; i < 6; i++) { for (let j = 0; j < 200 && !(await p.evaluate(() => !!SNG._state().waiting)); j++) await p.waitForTimeout(100);
    const btn = await p.evaluate(() => [...document.querySelectorAll('.sng-ctrl button')].map(b => b.textContent.trim()).find(t => t === 'Check') ? 'Check' : 'Fold');
    await p.locator('.sng-ctrl button', { hasText: new RegExp('^' + btn + '$') }).first().tap(); await p.waitForTimeout(200); }
  const J = await p.evaluate(() => window.__J); for (const j of J.slice(0, 60)) console.log(JSON.stringify(j));
  await b.close(); })();
