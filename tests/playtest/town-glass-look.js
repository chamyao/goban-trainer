// Baduk Society match: the Pass / Resign card see-through (main 191ddfb2, style.css v200: aside > .panel:has(> .rv-actions)
// transparent on body.pt-match, the buttons frosted, rgba(255,253,247,.55 since v201) + blur(2px)), live, at each width:
// - each button's text against what's behind it (a clip shot with the text made invisible): WCAG contrast per pixel,
//   median and 10th percentile, by tests/playtest/glass-contrast.py; the challengers moved behind the card first where
//   they're beside it, so the darkest case is measured;
// - the buttons still a fingertip's size, with a visible edge;
// - not a town match (an AI game, the trainer's review): the card as before, opaque;
// - a browser without :has(): the rule dropped whole, the card as before (the rule's selector checked, and the card
//   with the rule removed).
// PLAYTEST_URL for the live site; PLAYTEST_SIZES (default 1024x768, 1280x800, 1440x900, 1920x1080, iPhone 13).
// Shots and measures: out/town-glass/.
const { chromium, devices } = require(require('child_process').execSync('npm root -g').toString().trim() + '/playwright');
const path = require('path'), fs = require('fs'), { execFileSync } = require('child_process');
const BASE = (process.env.PLAYTEST_URL || 'http://localhost:8765') + '/index.html';
const SIZES = (process.env.SIZES || process.env.PLAYTEST_SIZES || '1024x768,1280x800,1440x900,1920x1080,iPhone 13').split(',').map(s => s.trim());
const PAIRS = (process.env.PAIRS || 'kids:park,office:plaza,club:club').split(',').map(s => s.split(':'));
const OUT = path.join(__dirname, 'out/town-glass');
let fails = 0;
const check = (ok, w) => { if (!ok) fails++; console.log((ok ? 'ok   ' : 'FAIL ') + w); };
const note = w => console.log('NOTE ' + w);
const GOALS = { first: 1, three: 1, all: 1, rival: 1, bond: 1, trio: 1, champ: 1 };
const save = () => ({ name: 'Tester', coins: 300, partner: 'hana', partners: { hana: { bond: 2, seen: 9 } }, won: 3, beat: { kids: 1, rivals: 1, office: 1 }, wonWith: { hana: 1 }, goals: GOALS, game: null, played: 3 });
const measures = [];

async function run(b, size) {
  const m = size.match(/^(\d+)x(\d+)$/), opts = m ? { viewport: { width: +m[1], height: +m[2] } } : { ...devices[size] };
  const ctx = await b.newContext({ ...opts, serviceWorkers: 'block' }), p = await ctx.newPage(), tag = size.replace(/\s+/g, '').toLowerCase();
  p.setDefaultTimeout(10000);
  const ev0 = p.evaluate.bind(p); p.evaluate = async (...x) => { for (let t = 0; ; t++) try { return await ev0(...x); } catch (e) { if (t < 4 && /context was destroyed|navigation/i.test(e.message)) { await p.waitForTimeout(800); continue; } throw e; } };
  const errs = [];
  p.on('pageerror', e => { errs.push(e.message); console.log('ERR', e.message); });
  await p.route('**/script.google.com/**', r => r.fulfill({ status: 404, body: '' }));
  for (let t = 0; ; t++) try { await p.goto(BASE + '#/town', { waitUntil: 'load' }); await p.waitForTimeout(1500); break; } catch (e) { if (t > 1) throw e; await p.waitForTimeout(1500); }
  const vw = await p.evaluate(() => innerWidth);
  console.log(`--- ${size} (${vw}px)`);
  const hideAuth = () => p.evaluate(() => { const m = document.getElementById('authModalBackdrop'); if (m) m.hidden = true; });
  const card = () => p.evaluate(() => {
    const bs = [...document.querySelectorAll('#root .rv-actions button')].filter(x => /^(Pass|Resign)$/.test(x.textContent.trim()));
    const panel = bs[0] && bs[0].closest('.panel'), pc = panel && getComputedStyle(panel);
    return { n: bs.length, match: document.body.classList.contains('pt-match'), panelBg: pc && pc.backgroundColor, panelBorder: pc && pc.borderTopColor, panelShadow: pc && pc.boxShadow,
      buttons: bs.map(x => { const c = getComputedStyle(x), q = x.getBoundingClientRect(); return { t: x.textContent.trim(), bg: c.backgroundColor, border: c.borderTopColor + ' ' + c.borderTopWidth, color: c.color, font: c.fontSize + ' ' + c.fontWeight, blur: c.backdropFilter || c.webkitBackdropFilter, w: Math.round(q.width), h: Math.round(q.height), x: q.left, y: q.top }; }) }; });

  for (const [id, place] of PAIRS) {
    await p.evaluate(s => { localStorage.setItem('gt-town', JSON.stringify(s)); localStorage.setItem('gt-username', 'playtest-town'); }, save());
    await p.goto(BASE + `#/town/${place}`); await p.reload(); await p.waitForTimeout(1000); await hideAuth();
    await p.evaluate(id => TownPlay.start(id), id); await p.waitForTimeout(1800); await hideAuth();
    await p.evaluate(() => Promise.all([...document.querySelectorAll('.pt-foe img')].map(i => i.complete ? 0 : new Promise(r => { i.onload = i.onerror = r; }))));
    const C = await card();
    check(C.match && C.n === 2 && /rgba\(0, 0, 0, 0\)|transparent/.test(C.panelBg) && C.panelShadow === 'none', `${id}: the card see-through on a match (panel ${C.panelBg}, shadow ${C.panelShadow})`);
    check(C.buttons.every(x => { const a = /rgba\(255, 253, 247, (0\.\d+)\)/.exec(x.bg); return a && +a[1] >= 0.4 && +a[1] < 0.9 && /blur/.test(x.blur || ''); }), `${id}: the buttons frosted (${C.buttons.map(x => `${x.t}: ${x.bg}, ${x.blur}`).join('; ')})`);
    check(C.buttons.every(x => x.h >= 40 && x.w >= 88), `${id}: a fingertip's size (${C.buttons.map(x => `${x.t} ${x.w}x${x.h}`).join(', ')})`);
    // the buttons in view, then the text made invisible: what's behind it, shot
    await p.locator('#root .rv-actions').scrollIntoViewIfNeeded(); await p.waitForTimeout(300);
    const where = await p.evaluate(() => { const R = e => { const q = e.getBoundingClientRect(); return { x: q.left, y: q.top, r: q.right, b: q.bottom }; };
      const bs = [...document.querySelectorAll('#root .rv-actions button')].filter(x => /^(Pass|Resign)$/.test(x.textContent.trim()));
      const f = [...document.querySelectorAll('.pt-foe img')].map(R);
      return bs.map(x => { const q = R(x); const behind = f.some(a => a.x < q.r && a.r > q.x && a.y < q.b && a.b > q.y); return { t: x.textContent.trim(), behind }; }); });
    await p.screenshot({ path: path.join(OUT, `${tag}-${id}.png`) });
    for (const [k, bt] of C.buttons.entries()) {
      const box = await p.locator('#root .rv-actions button', { hasText: new RegExp(`^${bt.t}$`) }).first().boundingBox();
      // the text's own box (a span around it): its pixels only
      const tb = await p.evaluate(t => { const x = [...document.querySelectorAll('#root .rv-actions button')].find(e => e.textContent.trim() === t); const r = document.createRange(); r.selectNodeContents(x); const q = r.getBoundingClientRect(); return { x: q.left, y: q.top, width: q.width, height: q.height }; }, bt.t);
      await p.addStyleTag({ content: '#root .rv-actions button { color: transparent !important; text-shadow: none !important; }' }).then(h => h.evaluate(e => e.id = 'glass-hide'));
      const clip = { x: Math.max(0, tb.x - 2), y: Math.max(0, tb.y), width: tb.width + 4, height: tb.height };
      const file = `${tag}-${id}-${bt.t.toLowerCase()}.png`;
      await p.screenshot({ path: path.join(OUT, file), clip });
      await p.evaluate(() => document.getElementById('glass-hide').remove());
      measures.push({ size, id, text: bt.t, color: bt.color, font: bt.font, file, behindFoe: where[k] && where[k].behind, box: { w: Math.round(box.width), h: Math.round(box.height) } });
    }
    note(`${id}: a challenger behind ${where.filter(w => w.behind).map(w => w.t).join(' and ') || 'neither button'}`);
  }
  // not a town match: an AI game and the trainer, their card as before
  await p.evaluate(() => { const pr = JSON.parse(localStorage.getItem('gt-progress') || '{}'); pr.av = { ...(pr.av || {}), own: { ...((pr.av || {}).own || {}), lisu: 1 }, pick: '' }; localStorage.setItem('gt-progress', JSON.stringify(pr)); });
  await p.goto(BASE + '#/play'); await p.waitForTimeout(1500); await hideAuth();
  await p.locator('.ai-foe', { hasText: 'Li Su' }).click({ force: true }); await p.locator('.ai-lobby button.primary').click({ force: true }); await p.waitForTimeout(1500); await hideAuth();
  let C = await card();
  check(!C.match && C.n === 2 && C.buttons.every(x => !/rgba\(255, 253, 247, 0\.\d+\)/.test(x.bg) && !/blur/.test(x.blur || '')), `an AI game: not a match, the frosted rule not applied (its card as the theme draws it: panel ${C.panelBg}; ${C.buttons.map(x => `${x.t} ${x.bg}, ${x.blur}`).join(', ')})`);
  await p.screenshot({ path: path.join(OUT, `${tag}-ai.png`) });
  // a browser without :has(): the rule's selector, and the card with the rule gone
  const sel = await p.evaluate(() => { const out = []; for (const s of document.styleSheets) { let rs; try { rs = s.cssRules; } catch { continue; } for (const r of rs) if (r.selectorText && /pt-match aside > \.panel:has/.test(r.selectorText)) out.push(r.selectorText); } return out; });
  check(sel.length && sel.every(s => /^body\.pt-match aside > \.panel:has\(> \.rv-actions\)/.test(s) && !/,/.test(s)), `the see-through rules: every one starts with the :has() selector and none is in a list with others, so a browser without :has() drops them whole and keeps the card (${sel.length} rules)`);
  if (vw > 700) {
    // the match card with those rules removed: as an AI game's (what a browser without :has() shows)
    await p.evaluate(s => localStorage.setItem('gt-town', JSON.stringify(s)), save());
    await p.goto(BASE + '#/town/plaza'); await p.reload(); await p.waitForTimeout(1000); await hideAuth();
    await p.evaluate(() => TownPlay.start('office')); await p.waitForTimeout(1500); await hideAuth();
    await p.evaluate(() => { for (const s of document.styleSheets) { let rs; try { rs = s.cssRules; } catch { continue; } for (let i = rs.length - 1; i >= 0; i--) if (rs[i].selectorText && /:has\(> \.rv-actions\)/.test(rs[i].selectorText)) s.deleteRule(i); } });
    const D = await card();
    check(!/rgba\(0, 0, 0, 0\)|transparent/.test(D.panelBg) && D.buttons.every(x => !/rgba\(255, 253, 247, 0\.\d+\)/.test(x.bg)), `without :has(): the match card opaque, the buttons as the site's (panel ${D.panelBg}; ${D.buttons.map(x => x.bg).join(', ')})`);
  }
  check(!errs.length, `no page errors (${errs.length})`);
  await ctx.close();
}

(async () => {
  fs.mkdirSync(OUT, { recursive: true });
  const b = await chromium.launch();
  for (const s of SIZES) try { await run(b, s); } catch (e) { fails++; console.log('FAIL ' + s + ': ' + e.message.split('\n')[0]); }
  await b.close();
  fs.writeFileSync(path.join(OUT, 'measures.json'), JSON.stringify(measures, null, 1));
  try { const out = execFileSync('python3', [path.join(__dirname, 'glass-contrast.py'), OUT]).toString(); process.stdout.write(out); if (/^FAIL/m.test(out)) fails += (out.match(/^FAIL/mg) || []).length; } catch (e) { fails++; console.log('FAIL contrast: ' + (e.stdout || e.message)); }
  console.log(fails ? `town-glass-look: ${fails} failed` : 'town-glass-look: all ok');
  process.exit(fails ? 1 : 0);
})();
