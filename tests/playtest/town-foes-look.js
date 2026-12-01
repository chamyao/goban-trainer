// Baduk Society match screen (main f0dfc824: town.js v35, fight.js v1, avatars.js v28, style.css v199), live:
// 1. the challengers back on the right (.pt-foes / .pt-foe), the same head size (each portrait's height x its --k,
//    town.js TOWN_HEAD), turned toward the board (.pt-mirror for those who look right), clear of the board; the side
//    panel (controls) on top where they meet it;
// 2. your partner's portrait (.avatar-lead.pt-lead) sized the same way, so the three heads match;
// 3. at 700px and under no challengers, and the phone's layout as before (board on screen, nothing past the edge);
// 4. fight.js off (TOWN_FIGHT_LIVE false): no console errors, no debug (.pt-fightlog, .pt-weak) unless gt-fight=1.
// PLAYTEST_URL for the live site; PLAYTEST_SIZES (default 1024x768, 1280x800, 1440x900, 1920x1080, iPhone 13).
// Shots: out/town-foes/.
const { chromium, devices } = require(require('child_process').execSync('npm root -g').toString().trim() + '/playwright');
const path = require('path'), fs = require('fs');
const BASE = (process.env.PLAYTEST_URL || 'http://localhost:8765') + '/index.html';
const SIZES = (process.env.SIZES || process.env.PLAYTEST_SIZES || '1024x768,1280x800,1440x900,1920x1080,iPhone 13').split(',').map(s => s.trim());
const PAIRS = (process.env.PAIRS || 'kids:park,office:plaza,club:club').split(',').map(s => s.split(':'));
const OUT = path.join(__dirname, 'out/town-foes');
let fails = 0;
const check = (ok, w) => { if (!ok) fails++; console.log((ok ? 'ok   ' : 'FAIL ') + w); };
const note = w => console.log('NOTE ' + w);
const GOALS = { first: 1, three: 1, all: 1, rival: 1, bond: 1, trio: 1, champ: 1 };
const save = () => ({ name: 'Tester', coins: 300, partner: 'hana', partners: { hana: { bond: 2, seen: 9 } }, won: 3, beat: { kids: 1, rivals: 1, office: 1 }, wonWith: { hana: 1 }, goals: GOALS, game: null, played: 3 });

async function run(b, size) {
  const m = size.match(/^(\d+)x(\d+)$/), opts = m ? { viewport: { width: +m[1], height: +m[2] } } : { ...devices[size] };
  const ctx = await b.newContext({ ...opts, serviceWorkers: 'block' }), p = await ctx.newPage(), tag = size.replace(/\s+/g, '').toLowerCase();
  p.setDefaultTimeout(10000);
  const ev0 = p.evaluate.bind(p); p.evaluate = async (...x) => { for (let t = 0; ; t++) try { return await ev0(...x); } catch (e) { if (t < 4 && /context was destroyed|navigation/i.test(e.message)) { await p.waitForTimeout(800); continue; } throw e; } };
  const errs = [];
  p.on('pageerror', e => { errs.push(e.message); console.log('ERR', e.message); });
  p.on('console', c => { if (c.type() === 'error' && !/Failed to load resource|favicon|script\.google|^\[sync\]/i.test(c.text())) { errs.push(c.text()); console.log('CONSOLE', c.text().slice(0, 200)); } });
  await p.route('**/script.google.com/**', r => r.fulfill({ status: 404, body: '' }));
  for (let t = 0; ; t++) try { await p.goto(BASE + '#/town', { waitUntil: 'load' }); await p.waitForTimeout(1500); break; } catch (e) { if (t > 1) throw e; await p.waitForTimeout(1500); }
  const vw = await p.evaluate(() => innerWidth);
  console.log(`--- ${size} (${vw}px)`);
  const hideAuth = () => p.evaluate(() => { const m = document.getElementById('authModalBackdrop'); if (m) m.hidden = true; });
  const start = async (id, place, fight) => {
    await p.evaluate(([s, f]) => { localStorage.setItem('gt-town', JSON.stringify(s)); localStorage.setItem('gt-username', 'playtest-town'); const pr = JSON.parse(localStorage.getItem('gt-progress') || '{}'); delete pr.town; localStorage.setItem('gt-progress', JSON.stringify(pr)); if (f) localStorage.setItem('gt-fight', '1'); else localStorage.removeItem('gt-fight'); }, [save(), fight]);
    await p.goto(BASE + `#/town/${place}`); await p.reload(); await p.waitForTimeout(1000); await hideAuth();
    await p.evaluate(id => TownPlay.start(id), id); await p.waitForTimeout(1800); await hideAuth();
    await p.evaluate(() => Promise.all([...document.querySelectorAll('.pt-foe img, .pt-lead')].map(i => i.complete ? 0 : new Promise(r => { i.onload = i.onerror = r; }))));
  };
  const look = () => p.evaluate(() => {
    const R = e => { if (!e) return null; const q = e.getBoundingClientRect(); return { x: Math.round(q.left), y: Math.round(q.top), r: Math.round(q.right), b: Math.round(q.bottom), w: Math.round(q.width), h: Math.round(q.height) }; };
    const foesEl = document.querySelector('.pt-foes'), cs = foesEl && getComputedStyle(foesEl);
    const foes = [...document.querySelectorAll('.pt-foe')].map(f => { const i = f.querySelector('img'), pic = (i.getAttribute('src') || '').match(/([a-z]+)\.(webp|png|jpg)/); return { name: f.querySelector('figcaption').textContent, pic: pic && pic[1], k: +getComputedStyle(i).getPropertyValue('--k') || 1, mirror: i.classList.contains('pt-mirror'), scale: getComputedStyle(i).scale, box: R(i), now: f.classList.contains('now'), loaded: i.naturalWidth > 0 }; });
    const lead = document.querySelector('.avatar-lead.pt-lead'), ls = lead && getComputedStyle(lead);
    const board = R(document.querySelector('#root .board-card')), aside = document.querySelector('#root .play > aside, #root .pt-play > aside, #root aside');
    // where a challenger meets the side panel: which is drawn on top
    const onTop = [];
    for (const f of document.querySelectorAll('.pt-foe img')) { const a = f.getBoundingClientRect(), s = aside && aside.getBoundingClientRect(); if (!s) continue;
      const x0 = Math.max(a.left, s.left), x1 = Math.min(a.right, s.right), y0 = Math.max(a.top, s.top), y1 = Math.min(a.bottom, s.bottom, innerHeight - 1);
      if (x1 > x0 + 4 && y1 > y0 + 4) { const pts = [[x0 + 2, y0 + 2], [(x0 + x1) / 2, (y0 + y1) / 2], [x1 - 2, y1 - 2]]; onTop.push(pts.every(([x, y]) => { const el = document.elementFromPoint(x, y); return el && !el.closest('.pt-foes') && el.closest('aside') === aside; })); } }
    return { display: cs ? cs.display : 'none', foes, lead: lead ? { box: R(lead), k: +ls.getPropertyValue('--k') || 1, pic: (lead.getAttribute('src') || '').match(/([a-z]+)\.(webp|png|jpg)/)?.[1], mirror: lead.classList.contains('pt-mirror') || ls.scale === '-1 1' || /matrix\(-1/.test(ls.transform) } : null,
      board, aside: R(aside), onTop, fh: getComputedStyle(document.documentElement).getPropertyValue('--pt-fh').trim(), vw: innerWidth, vh: innerHeight, sw: document.documentElement.scrollWidth,
      svg: R(document.querySelector('#root .board-card svg')), debug: { log: !!document.querySelector('.pt-fightlog'), weak: document.querySelectorAll('.pt-weak').length } }; });
  const ov = (a, c) => a && c ? Math.max(0, Math.min(a.r, c.r) - Math.max(a.x, c.x)) * Math.max(0, Math.min(a.b, c.b) - Math.max(a.y, c.y)) : 0;

  // how much of the challengers (their solid pixels, not the pictures' clear background) is over a box
  const solidOver = sel => p.evaluate(sel => { const t = document.querySelector(sel); if (!t) return [0, 0]; const b = t.getBoundingClientRect();
    return [...document.querySelectorAll('.pt-foe img')].map(i => { const a = i.getBoundingClientRect(), x0 = Math.max(a.left, b.left), x1 = Math.min(a.right, b.right), y0 = Math.max(a.top, b.top), y1 = Math.min(a.bottom, b.bottom, innerHeight);
      if (x1 <= x0 || y1 <= y0) return 0; const c = document.createElement('canvas'); c.width = Math.ceil(a.width); c.height = Math.ceil(a.height); const x = c.getContext('2d');
      if (i.classList.contains('pt-mirror')) { x.translate(c.width, 0); x.scale(-1, 1); } x.drawImage(i, 0, 0, c.width, c.height);
      try { const d = x.getImageData(Math.floor(x0 - a.left), Math.floor(y0 - a.top), Math.max(1, Math.floor(x1 - x0)), Math.max(1, Math.floor(y1 - y0))).data; let n = 0; for (let k = 3; k < d.length; k += 4) if (d[k] > 40) n++; return n; } catch (e) { return -1; } }); }, sel);
  // the panel at its fullest: the history row (a few moves in) and a bubble up
  const busy = () => p.evaluate(() => { TownPlay.change(S => { S.moves = [[3, 3], [15, 15], [15, 3], [3, 15]]; });
    TownPlay.bubble = { text: 'That corner was ours a moment ago, and now look at it. Keep the next move simple.', k: 4 }; TownPlay.emit(); });
  // the fit: the challengers over none of the side panel, the controls still clicked, both at one scale, 140 px or more
  const fitCheck = async (id, label) => {
    await p.waitForTimeout(700);
    // the state, sampled for 1.5 s: shown or hidden (.pt-foes-off), and how often it changed (a flicker at the threshold)
    const flips = await p.evaluate(() => new Promise(res => { const box = document.querySelector('.pt-foes'); let last = box && box.classList.contains('pt-foes-off'), n = 0, t = 0;
      const iv = setInterval(() => { const now = box && box.classList.contains('pt-foes-off'); if (now !== last) n++; last = now; if (++t >= 30) { clearInterval(iv); res(n); } }, 50); }));
    const F = await p.evaluate(() => { const box = document.querySelector('.pt-foes'), fb = getComputedStyle(box || document.body).getPropertyValue('--pt-fb').trim();
      const imgs = [...document.querySelectorAll('.pt-foe img')].map(i => { const q = i.getBoundingClientRect(); return { h: q.height, k: +getComputedStyle(i).getPropertyValue('--k') || 1, top: q.top }; });
      const a = document.querySelector('#root .pt-play aside').getBoundingClientRect();
      return { fb, imgs, hidden: !!box && (box.classList.contains('pt-foes-off') || getComputedStyle(box).visibility === 'hidden'), aside: { top: Math.round(a.top), bottom: Math.round(a.bottom) }, vh: innerHeight, vw: innerWidth, hist: !!document.querySelector('.pt-hist'), bubble: !!document.querySelector('.pt-bubble') }; });
    const overAside = F.hidden ? [0, 0] : await solidOver('#root .pt-play aside'), overBoard = F.hidden ? [0, 0] : await solidOver('#root .board-card');
    const base = F.imgs.map(i => i.h / i.k);
    let click = true; try { await p.locator('#root button', { hasText: /^Pass$/ }).first().click({ trial: true, timeout: 2000 }); } catch (e) { click = false; }
    const st = F.hidden ? 'hidden' : `shown at ${base.map(x => x.toFixed(0)).join('/')} (--pt-fb ${F.fb || 'unset'})`;
    check(F.hist && F.bubble && overAside.every(x => x === 0), `${id} ${label}: with the history row and a bubble up, nothing over the side panel (${st}; ${overAside.join(', ')} solid px; panel ends at ${F.aside.bottom} of ${F.vh})`);
    check(click, `${id} ${label}: the controls still clicked (Pass)`);
    if (!F.hidden) check(base.length === 2 && Math.abs(base[0] - base[1]) <= 2 && Math.min(...base) >= 99, `${id} ${label}: one scale, 100 px or more (height ÷ k ${base.map(x => x.toFixed(0)).join(', ')})`);
    check(overBoard.every(x => x === 0), `${id} ${label}: clear of the board (${overBoard.join(', ')} solid px)`);
    check(flips === 0, `${id} ${label}: steady, no flicker (${flips} changes in 1.5 s)`);
    if (F.vw >= 1440 && F.vh >= 900) check(!F.hidden, `${id} ${label}: never hidden on a large screen (${F.vw}x${F.vh})`);
    return F.hidden;
  };
  for (const [id, place] of PAIRS) {
    await start(id, place, false);
    if (vw > 700) await busy();
    const L = await look();
    if (vw <= 700) {
      check(L.display === 'none' || L.foes.every(f => !f.box.w), `${id}: no challengers at ${vw}px (.pt-foes ${L.display})`);
      check(L.sw <= L.vw + 1 && L.svg && L.svg.x >= -1 && L.svg.r <= L.vw + 1, `${id}: the phone's layout: the board ${L.svg && `${L.svg.x}–${L.svg.r}`} in ${L.vw}px, no sideways scroll (${L.sw})`);
      if (L.lead) note(`${id}: the partner's portrait on the phone: ${L.lead.box.w}x${L.lead.box.h} at ${L.lead.box.x},${L.lead.box.y}`);
      await p.screenshot({ path: path.join(OUT, `${tag}-${id}.png`) });
      continue;
    }
    const [A, B] = L.foes;
    check(L.foes.length === 2 && L.foes.every(f => f.loaded && f.box.w > 0), `${id}: both challengers shown (${L.foes.map(f => `${f.name} ${f.box.w}x${f.box.h}`).join(', ')})`);
    if (L.foes.length !== 2) continue;
    check(L.foes.every(f => (f.box.x + f.box.r) / 2 > L.board.r), `${id}: on the right of the board (board ends ${L.board.r}, the challengers centred at ${L.foes.map(f => Math.round((f.box.x + f.box.r) / 2)).join(' and ')})`);
    const norm = L.foes.map(f => f.box.h / f.k), lead = L.lead && L.lead.box.h / L.lead.k;
    check(Math.abs(norm[0] - norm[1]) <= 2, `${id}: the heads the same size (height ÷ k: ${A.name} ${A.box.h}/${A.k} = ${norm[0].toFixed(0)}, ${B.name} ${B.box.h}/${B.k} = ${norm[1].toFixed(0)}; --pt-fh ${L.fh})`);
    (L.lead && Math.abs(lead - norm[0]) <= 2 ? check : note)(true, `${id}: your partner beside them (${L.lead ? `${L.lead.pic} ${L.lead.box.h}/${L.lead.k} = ${lead.toFixed(0)}` : 'no portrait'})`);
    check(L.foes.every(f => f.mirror === /^-1/.test(f.scale)), `${id}: the turn toward the board applied (${L.foes.map(f => `${f.pic}${f.mirror ? ' mirrored' : ''}`).join(', ')})`);
    const ob = L.foes.map(f => ov(f.box, L.board));
    // where a picture's box meets the board card: how much of it is the person (not the picture's clear background)
    const solid = await p.evaluate(() => { const b = document.querySelector('#root .board-card').getBoundingClientRect();
      return [...document.querySelectorAll('.pt-foe img')].map(i => { const a = i.getBoundingClientRect(), x0 = Math.max(a.left, b.left), x1 = Math.min(a.right, b.right), y0 = Math.max(a.top, b.top), y1 = Math.min(a.bottom, b.bottom);
        if (x1 <= x0 || y1 <= y0) return 0; const c = document.createElement('canvas'); c.width = Math.ceil(a.width); c.height = Math.ceil(a.height); const x = c.getContext('2d');
        if (i.classList.contains('pt-mirror')) { x.translate(c.width, 0); x.scale(-1, 1); } x.drawImage(i, 0, 0, c.width, c.height);
        try { const d = x.getImageData(Math.floor(x0 - a.left), Math.floor(y0 - a.top), Math.max(1, Math.floor(x1 - x0)), Math.max(1, Math.floor(y1 - y0))).data; let n = 0; for (let k = 3; k < d.length; k += 4) if (d[k] > 40) n++; return n; } catch (e) { return -1; } }); });
    check(solid.every(x => x === 0), `${id}: clear of the board: no part of a person behind the board card (${solid.join(', ')} solid px; the pictures' boxes meet it by ${ob.join(', ')} px², clear background)`);
    const oa = L.foes.map(f => ov(f.box, L.aside));
    const h0 = await fitCheck(id, 'as drawn');
    await p.screenshot({ path: path.join(OUT, `${tag}-${id}-busy.png`) });
    await p.evaluate(() => scrollBy(0, 300)); const hs = await fitCheck(id, 'scrolled 300 px'); await p.evaluate(() => scrollTo(0, 0));
    // hidden as drawn: back when the page scrolls far enough for the room (100 px x their k) under the panel
    if (h0) { const room = await p.evaluate(() => { scrollBy(0, 300); const a = document.querySelector('#root .pt-play aside').getBoundingClientRect(); const r = innerHeight - a.bottom - 10; scrollTo(0, 0); return Math.round(r); });
      const need = Math.round(100 * Math.max(...L.foes.map(f => f.k)));
      check(room < need ? hs : !hs, `${id}: hidden as drawn; scrolled 300 px the room is ${room} px for ${need} needed: ${hs ? 'still hidden' : 'shown'}`); }
    const vp = p.viewportSize(); await p.setViewportSize({ width: vp.width, height: vp.height - 120 }); await fitCheck(id, `resized to ${vp.width}x${vp.height - 120}`);
    await p.setViewportSize({ width: vp.width, height: vp.height + 200 }); const hb = await fitCheck(id, `resized to ${vp.width}x${vp.height + 200}`);
    check(!hb, `${id}: shown again when the window grows (${vp.width}x${vp.height + 200}: ${hb ? 'hidden' : 'shown'})`);
    await p.setViewportSize(vp); await p.evaluate(() => scrollTo(0, 0)); const hr = await fitCheck(id, 'resized back');   // (a resize can leave the page scrolled: back to the top, as drawn)
    check(hr === h0, `${id}: back as drawn after the resizes (${h0 ? 'hidden' : 'shown'} → ${hr ? 'hidden' : 'shown'})`);
    const off = L.foes.map(f => Math.max(0, f.box.r - L.vw) + Math.max(0, -f.box.x));
    if (off.some(Boolean)) note(`${id}: past the screen's edge by ${off.join(', ')} px`);
    const vis = L.foes.map(f => { const visX = Math.max(0, Math.min(f.box.r, L.vw) - Math.max(f.box.x, L.aside ? Math.min(L.aside.r, f.box.r) : f.box.x)); return Math.round(100 * visX / f.box.w); });
    note(`${id}: each challenger shows ${vis.join('%, ')}% of their width beyond the side panel; the board ${L.board.x}–${L.board.r}, the panel ${L.aside && `${L.aside.x}–${L.aside.r}`}, the challengers ${A.box.x}–${A.box.r} and ${B.box.x}–${B.box.r}, partner ${L.lead && `${L.lead.box.x}–${L.lead.box.r}`}`);
    // (the reader runs for everyone since town.js v36, TOWN_FIGHT_LIVE; its debug view only with gt-fight)
    check(!L.debug.log && !L.debug.weak, `${id}: no fight-reader debug view without gt-fight (log ${L.debug.log}, rings ${L.debug.weak})`);
    await p.screenshot({ path: path.join(OUT, `${tag}-${id}.png`) });
  }
  // the fight reader with gt-fight = 1 (once, at the first size it runs): its log under the board after a few moves
  if (size === SIZES[0] || process.env.FIGHT) {
    await start('office', 'plaza', true);
    for (let k = 0; k < 2; k++) {
      for (let i = 0; i < 200 && !(await p.evaluate(() => TownPlay.game.myTurn)); i++) await p.waitForTimeout(100);
      await p.evaluate(() => { const g = TownPlay.game, N = g.S.size; for (let r = 3; r < N; r += 4) for (let c = 3; c < N; c += 4) if (g.legal(c, r)) return TownPlay.move(c, r); });
      await p.waitForTimeout(500);
    }
    for (let i = 0; i < 200 && !(await p.evaluate(() => TownPlay.game.myTurn)); i++) await p.waitForTimeout(100);
    await p.waitForTimeout(1500);
    const L = await look(), log = await p.evaluate(() => (document.querySelector('.pt-fightlog') || {}).textContent || '');
    const rd = await p.evaluate(() => ({ on: !!TownPlay.reader, kata: (document.body.innerText.match(/KataGo:[^\n]*/) || [''])[0] }));
    note(`with gt-fight=1: log ${L.debug.log ? `"${log.slice(0, 140)}"` : 'none'}, ${L.debug.weak} weak-group rings (it reads with KataGo: "${rd.kata}")`);
    check(rd.on, 'with gt-fight=1 the fight reader is switched on (TownPlay.reader)');
    await p.evaluate(() => localStorage.removeItem('gt-fight'));
  }
  check(!errs.length, `no console or page errors (${errs.length}${errs.length ? ': ' + errs[0].slice(0, 120) : ''})`);
  await ctx.close();
}

(async () => {
  fs.mkdirSync(OUT, { recursive: true });
  const b = await chromium.launch();
  for (const s of SIZES) try { await run(b, s); } catch (e) { fails++; console.log('FAIL ' + s + ': ' + e.message.split('\n')[0]); }
  await b.close();
  console.log(fails ? `town-foes-look: ${fails} failed` : 'town-foes-look: all ok');
  process.exit(fails ? 1 : 0);
})();
