const { chromium, devices } = require(require('child_process').execSync('npm root -g').toString().trim() + '/playwright');
(async () => { const b = await chromium.launch(); const ctx = await b.newContext({ ...devices['iPhone 13'], serviceWorkers: 'block' }); const p = await ctx.newPage();
  await p.route('**/script.google.com/**', r => r.fulfill({ status: 404, body: '' }));
  await p.goto('https://chamyao.github.io/goban-trainer/index.html#/hu'); await p.waitForFunction(() => typeof HU !== 'undefined'); await p.waitForTimeout(1500);
  await p.evaluate(() => { const m = document.getElementById('authModalBackdrop'); if (m) m.hidden = true; });
  await p.locator('.hu-opp', { hasText: 'Old Tom' }).tap(); await p.locator('.hu button.primary', { hasText: 'Start the match' }).tap();
  for (let i = 0; i < 60; i++) { const r = await p.evaluate(() => { const { S, waiting } = HU._state(); return !!(waiting && waiting.res && S && S.toAct === 0 && S.street >= 1); }); if (r) break;
    const mine = await p.evaluate(() => { const { S, waiting } = HU._state(); return !!(waiting && waiting.res && S && S.toAct === 0); });
    if (mine) await p.locator('.hu .sng-ctrl button', { hasText: /^(Call|Check)/ }).first().tap(); else { const nb = p.locator('.hu .sng-ctrl button', { hasText: /^Next hand/ }); if (await nb.count()) await nb.tap(); }
    await p.waitForTimeout(500); }
  const m = () => p.evaluate(() => { const c = document.querySelector('.hu .sng-ctrl').getBoundingClientRect(), cs = getComputedStyle(document.querySelector('.hu .sng-ctrl'));
    const r = s => { const e = document.querySelector(s); if (!e) return null; const b = e.getBoundingClientRect(); return { top: Math.round(b.top), bot: Math.round(b.bottom), covered: b.bottom > c.top && b.top < c.bottom }; };
    return { scrollY: Math.round(scrollY), H: innerHeight, docH: document.documentElement.scrollHeight, ctrl: { pos: cs.position, top: Math.round(c.top), bot: Math.round(c.bottom) }, board: r('.hu .sng-board'), pot: r('.hu .sng-pot'), me: r('.hu .sng-seat.me'), them: r('.hu .sng-seat:not(.me)') }; });
  console.log('as left:', JSON.stringify(await m()));
  await p.reload(); await p.waitForFunction(() => typeof HU !== 'undefined'); for (let i = 0; i < 40 && !(await p.evaluate(() => { const { S, waiting } = HU._state(); return !!(waiting && waiting.res && S && S.toAct === 0); })); i++) await p.waitForTimeout(250);
  await p.evaluate(() => { const m = document.getElementById('authModalBackdrop'); if (m) m.hidden = true; }); await p.waitForTimeout(800);
  console.log('after a reload mid-hand:', JSON.stringify(await m())); await p.screenshot({ path: process.argv[2].replace('.png', '-reload.png') });
  for (const y of [300, 600, 9999]) { await p.evaluate(y => scrollTo(0, y), y); await p.waitForTimeout(300); console.log(`scrolled ${y}:`, JSON.stringify(await m())); }
  await p.screenshot({ path: process.argv[2] });
  await b.close(); })();
