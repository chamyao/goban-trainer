// Baduk Society's match screen as a player sees it (the town map: Riverside Park, the Lee siblings), on wide screens and a phone: in a match (#/town/play) your partner
// (Hana at first) stands in the avatar's corner, bottom left, with their name, not your picked site avatar, and says
// nothing all game; the two opponents stand bottom right (full figures with name tags at 1280 and wider, small round
// faces below), the one to move lifted and lit orange; neither covers the board or the side panel's controls (FOES=1;
// taken out at the user's word, so by default: no figures there). Off the
// match (another board page) your avatar is back. The Partners list (the hall) gives a partner's rank with the bond:
// "10k (13k + bond)" once the bond is up, the plain rank before.
// PLAYTEST_URL for the live site; PLAYTEST_SIZES (default 1280x800,1440x900,1920x1080,iPhone 13). Screenshots:
// out/town-match-<size>.png.
const { chromium, devices } = require(require('child_process').execSync('npm root -g').toString().trim() + '/playwright');
const path = require('path'), fs = require('fs');
const BASE = (process.env.PLAYTEST_URL || 'http://localhost:8765') + '/index.html';
const SIZES = (process.env.PLAYTEST_SIZES || '1280x800,1440x900,1920x1080,iPhone 13').split(',').map(s => s.trim());
let fails = 0;
const check = (ok, w) => { if (!ok) fails++; console.log((ok ? 'ok   ' : 'FAIL ') + w); };
const note = w => console.log('NOTE ' + w);
// the opponents on the right (eec0ffc, taken out at cae7741f, "it looks wack"; back as waist-up portraits the partner's
// size, turned toward the board, heads one size: the user, "lets have the opponents show up on the right of the board
// with similar size", "the sizes vary too much")
const fcheck = check, FOES = true;
const AV = 'ms_jang';   // the site avatar picked for these checks (Misaeng's lead: owned once a Misaeng board is cleared)

async function run(b, size) {
  const m = size.match(/^(\d+)x(\d+)$/), opts = m ? { viewport: { width: +m[1], height: +m[2] } } : { ...devices[size] };
  const ctx = await b.newContext(opts), p = await ctx.newPage(), tag = size.replace(/\s+/g, '').toLowerCase();
  const errs = [];
  p.on('pageerror', e => { errs.push(e.message); console.log('ERR', e.message); });
  await p.route('**/script.google.com/**', r => r.fulfill({ status: 404, body: '' }));   // no progress sync with a real account
  await p.route('**/api.github.com/**', r => r.fulfill({ status: 404, body: '' }));
  // a fresh save: a picked site avatar (owned), and the society's name screen done as a player does it (once more if the
  // page navigates under the first try: a service worker or the site's own redirect on a cold load)
  for (let t = 0; ; t++) try { await p.goto(BASE + '#/town', { waitUntil: 'load' }); await p.waitForTimeout(1500);
  await p.evaluate(av => { for (const k of Object.keys(localStorage)) if (/^gt-|^tk-/.test(k)) localStorage.removeItem(k);
    const pr = loadProgress(); pr.av = { own: { [av]: 1 }, pick: av }; TK.saveProg(pr); }, AV);
    await p.goto(BASE + '#/town', { waitUntil: 'load' }); await p.waitForTimeout(1500); break; } catch (e) { if (t > 1) throw e; await p.waitForTimeout(1500); }
  await p.evaluate(() => { const m = document.getElementById('authModalBackdrop'); if (m) m.hidden = true; });
  if (await p.locator('.pt-intro input').count()) { await p.locator('.pt-intro input').fill('Tester'); await p.locator('.pt-intro button.primary').click(); await p.waitForTimeout(600); }
  const W = await p.evaluate(() => innerWidth), H = await p.evaluate(() => innerHeight);
  console.log(`--- ${size} (${W}x${H})`);
  // 1. the Partners list and the top line: the plain rank at bond 0, the rank with the bond once it's up
  const partner = () => p.evaluate(() => ({ list: ([...document.querySelectorAll('.pt-partner')].find(e => /Hana/.test(e.textContent)) || {}).textContent || '', top: (document.querySelector('.pt-top') || {}).textContent || '' }));
  for (let i = 0; i < 20 && !(await p.locator('.pt-pin').count()); i++) await p.waitForTimeout(250);   // the town map
  await p.locator('.pt-pin', { hasText: 'Society Hall' }).click(); await p.waitForTimeout(1000);   // the hall: the Partners list
  const b0 = await partner();
  check(/Hana\s*13k · /.test(b0.list) && !/\+ bond/.test(b0.list), `bond 0: the Partners list gives Hana's own rank ("${b0.list.replace(/\s+/g, ' ').slice(0, 60)}")`);
  await p.evaluate(() => { const s = JSON.parse(localStorage.getItem('gt-town')); s.partners.hana.bond = 9; localStorage.setItem('gt-town', JSON.stringify(s)); });   // 9 points: bond level 3
  await p.reload(); await p.waitForTimeout(1200);
  await p.evaluate(() => { const m = document.getElementById('authModalBackdrop'); if (m) m.hidden = true; });
  const b3 = await partner();
  check(/Hana\s*10k \(13k \+ bond\) · .*Bond 3 · Trusted/.test(b3.list), `bond 3: the Partners list reads "10k (13k + bond)" ("${b3.list.replace(/\s+/g, ' ').slice(0, 70)}")`);
  check(/Partner: Hana, 10k\s*Bond 3 · Trusted/.test(b3.top), `bond 3: the top line gives the rank with the bond ("${b3.top.replace(/\s+/g, ' ').trim()}")`);
  // 2. a match, started as a player starts one: the first pair in the park, then their greeting's button
  await p.goto(BASE + '#/town'); await p.waitForTimeout(1000);
  await p.locator('.pt-pin', { hasText: 'Riverside Park' }).click({ force: true }); await p.waitForTimeout(600);   // the town map: the park (force: a "new" sign keeps bobbing, never "stable" to Playwright)
  for (let i = 0; i < 20 && !(await p.evaluate(() => { const s = document.querySelector('.pt-scene'); return !s || s.classList.contains('pt-painted-people'); })); i++) await p.waitForTimeout(150);   // (painted people: town.js v19)
  // (the pair tapped until their greeting is up: a tap while the scene still paints can miss; 1280 timed out once in
  // rounds 8 and 14 waiting for it)
  for (let t = 0; t < 4 && !(await p.locator('.pt-talk button.primary').count()); t++) {
    await p.locator('.pt-scene .pt-hot, .pt-scene .pt-pair').first().click({ force: true, timeout: 5000 }).catch(() => {}); await p.waitForTimeout(600); }
  await p.locator('.pt-talk button.primary').click(); await p.waitForTimeout(1500);
  check(/#\/town\/play/.test(p.url()), 'a match opens (#/town/play)');
  const lines = new Set();
  const look = () => p.evaluate(() => {
    const r = e => { if (!e) return null; const R = e.getBoundingClientRect(); return R.width && R.height ? { x: R.left, y: R.top, w: R.width, h: R.height, r: R.right, b: R.bottom } : null; };
    const vis = e => { if (!e || e.hidden) return false; const R = e.getBoundingClientRect(), cs = getComputedStyle(e); return R.width > 0 && R.height > 0 && cs.visibility !== 'hidden' && cs.display !== 'none' && +cs.opacity > 0; };
    const fx = document.querySelector('.avatar-fixed'), lead = fx && fx.querySelector('.avatar-lead'), dlg = fx && fx.querySelector('.avatar-dlg');
    const nameEl = fx && fx.querySelector('.avatar-tag');   // (the partner's name under the portrait, bdb6f1a2: the speech box stays shut)
    const foes = [...document.querySelectorAll('.pt-foes .pt-foe')].map(f => { const im = f.querySelector('img'), cap = f.querySelector('figcaption'), cs = getComputedStyle(f), ci = getComputedStyle(im), cc = cap && getComputedStyle(cap);
      const k = +(im.style.getPropertyValue('--k') || 1); return { name: cap ? cap.textContent : '', k, vis: vis(f), now: f.classList.contains('now'), lift: cs.transform, filt: cs.filter, capBg: cc && cc.backgroundColor, img: r(im), cap: r(cap), round: ci.borderRadius, src: im.getAttribute('src'), loaded: im.complete && im.naturalWidth > 0 }; });
    const g = typeof TownPlay !== 'undefined' && TownPlay.game, k = g ? g.S.moves.length : -1;   // (TownPlay is a top-level const: not on window)
    // what must stay clear: the board, and the side panel's controls (buttons, links, inputs) on screen
    const svg = document.querySelector('#root .board-card svg') || document.querySelector('#root svg');
    const ctrls = [...document.querySelectorAll('#root aside button, #root aside a, #root aside input, #root aside select, #root .pt-hints button, #root button')].filter(vis).map(e => ({ t: (e.textContent || e.value || e.getAttribute('aria-label') || e.tagName).trim().slice(0, 30), ...r(e) }));
    const blocked = ctrls.filter(c => { const e = document.elementFromPoint(c.x + c.w / 2, c.y + c.h / 2); return e && e.closest('.pt-foes'); }).map(c => c.t);
    return { blocked, hash: location.hash, fx: !!fx && vis(fx), src: lead ? lead.getAttribute('src') || '' : '', leadR: r(lead), leadOk: !!lead && lead.complete && lead.naturalWidth > 0,
      name: nameEl ? nameEl.textContent : '', nameVis: vis(nameEl), tagR: r(nameEl), tucked: !!fx && fx.classList.contains('tucked'), dlgVis: vis(dlg), said: dlg ? (dlg.querySelector('.avatar-say') || {}).textContent || '' : '',
      foes, board: r(svg), ctrls, moves: k, seat: g ? g.seat(k) : -1, phase: g ? g.phase : '', sx: document.documentElement.scrollWidth > innerWidth + 1 };
  });
  let L = await look();
  // phones (≤700 px): the fixed portrait stays out of a match (Primary, after the Critic's round 1: it sat over the board; the seat chips carry her face)
  if (W <= 700) check(!L.shown || !L.fx || !L.nameVis, 'phone: no fixed partner portrait over the board (her face is in the seat chips)');
  else {
  check(L.fx && /assets\/town\/people\/hana\.webp/.test(L.src) && L.leadOk, `the corner holds Hana's portrait, not the picked avatar (src "${L.src}")`);
  check(!/portraits/.test(L.src), 'the picked site avatar is not shown in the match');
  const tagIn = L.tagR && L.tagR.x >= 0 && L.tagR.r <= W + 1 && L.tagR.y >= 0 && L.tagR.b <= H + 1;
    check(L.nameVis && L.name === 'Hana' && tagIn, `the corner names her: "${L.name}" ${L.nameVis ? 'on screen' : 'not shown'}${L.tagR ? ` at ${Math.round(L.tagR.x)},${Math.round(L.tagR.y)} ${Math.round(L.tagR.w)}x${Math.round(L.tagR.h)}` : ''}`);
  }
  // the tag covers no more of the board than the portrait does: any part of it over the board lies on the portrait
  const ov = (a, c) => a && c ? { x: Math.max(a.x, c.x), y: Math.max(a.y, c.y), r: Math.min(a.r, c.r), b: Math.min(a.b, c.b) } : null, ar = q => q ? Math.max(0, q.r - q.x) * Math.max(0, q.b - q.y) : 0;
  const tb = ov(L.tagR, L.board), extra = ar(tb) - ar(ov(tb, L.leadR));
  check(!extra, `the name tag covers no more of the board than the portrait (tag over the board ${Math.round(ar(tb))} px², ${Math.round(extra)} px² of it off the portrait)`);
  const wide = W >= 1280;
  // 3. the opponents: two, named for the pair, on the right; heads one size (height / --k the same); phones: none
  const shown = L.foes.filter(f => f.vis && f.img);
  if (W <= 700) check(!shown.length, `phones: no opponents' portraits (the board needs the width)`);
  else {
    check(shown.length === 2 && shown[0].name === 'Minho' && shown[1].name === 'Jiwoo' && shown.every(f => f.loaded), `the two opponents stand on the right, named (${L.foes.map(f => f.name + (f.loaded ? '' : ' (no picture)')).join(', ')})`);
    const base = shown.map(f => f.img.h / f.k);
    check(base.length === 2 && Math.abs(base[0] - base[1]) <= 2, `their heads come out one size (height / scale ${base.map(Math.round).join(', ')} px)`);
    check(shown.every(f => f.img.x + f.img.w / 2 >= W / 2), 'they stand on the right half');
    const over = (a, c) => a && c ? Math.max(0, Math.min(a.r, c.r) - Math.max(a.x, c.x)) * Math.max(0, Math.min(a.b, c.b) - Math.max(a.y, c.y)) : 0;
    const onBoard = shown.reduce((t, f) => t + over(f.img, L.board), 0);
    check(L.board && onBoard < 0.02 * L.board.w * L.board.h, `they keep off the board (${Math.round(onBoard)} px² over it)`);
    check(!L.blocked.length, `no control sits under them (${L.blocked.length ? L.blocked.join(', ') : L.ctrls.length + ' controls on top'})`);
  }
  const partnerOnBoard = ((a, c) => a && c ? Math.max(0, Math.min(a.r, c.r) - Math.max(a.x, c.x)) * Math.max(0, Math.min(a.b, c.b) - Math.max(a.y, c.y)) : 0)(L.leadR, L.board);
  if (partnerOnBoard) note(`the partner's portrait overlaps the board by ${Math.round(partnerOnBoard)} px²`);
  check(!L.sx, 'no sideways scroll');
  if (await p.locator('.avatar-fixed .avatar-tuck').isVisible().catch(() => false)) {
    await p.locator('.avatar-fixed .avatar-tuck').click(); await p.waitForTimeout(400);
    const T = await look();
    check(T.tucked && !T.nameVis, `tucked away, the name tag goes with the portrait (tucked ${T.tucked}, tag ${T.nameVis ? 'shown' : 'hidden'})`);
    await p.locator('.avatar-fixed .avatar-lead').click(); await p.waitForTimeout(400);   // (tucked, a tap on the small portrait brings it back)
    const U = await look();
    check(!U.tucked && U.nameVis, `brought back, so is the name (tag ${U.nameVis ? 'shown' : 'hidden'})`);
  }
  await p.screenshot({ path: path.join(__dirname, `out/town-match-${tag}.png`) });
  // narrow: the page scrolls under the fixed figures; what they (and the partner's corner) cover from top to bottom, and
  // whether a tap there still reaches the control underneath (the figures let taps through)
  if (!wide) {
    const sweep = await p.evaluate(async () => {
      const r = e => { const R = e.getBoundingClientRect(); return { x: R.left, y: R.top, r: R.right, b: R.bottom }; };
      const over = (a, c) => Math.max(0, Math.min(a.r, c.r) - Math.max(a.x, c.x)) * Math.max(0, Math.min(a.b, c.b) - Math.max(a.y, c.y));
      const max = document.documentElement.scrollHeight - innerHeight, out = [];
      for (let y = 0; y <= max + 1; y += Math.max(40, max / 12)) {
        scrollTo(0, Math.min(y, max)); await new Promise(f => requestAnimationFrame(() => requestAnimationFrame(f)));
        const foes = [...document.querySelectorAll('.pt-foes .pt-foe img, .pt-foes .pt-foe figcaption')].map(r), lead = document.querySelector('.avatar-fixed:not([hidden]) .avatar-lead'), L = lead ? r(lead) : null;
        const tuck = document.querySelector('.avatar-fixed:not([hidden]) .avatar-tuck'), T = tuck ? r(tuck) : null;
        const svg = document.querySelector('#root .board-card svg'), B = svg ? r(svg) : null;
        const ctrls = [...document.querySelectorAll('#root button, #root a, #root input, #root select')].filter(e => e.getBoundingClientRect().height > 0);
        const hit = [];
        for (const c of ctrls) { const C = r(c), a = foes.reduce((s, f) => s + over(f, C), 0); if (!a) continue;
          const cx = (Math.max(C.x, 0) + Math.min(C.r, innerWidth)) / 2, cy = (Math.max(C.y, 0) + Math.min(C.b, innerHeight)) / 2, top = document.elementFromPoint(cx, cy);
          hit.push({ t: (c.textContent || c.value || c.tagName).trim().slice(0, 20), reach: !!top && (top === c || c.contains(top)) }); }
        out.push({ y: Math.round(scrollY), foesOnBoard: B ? Math.round(foes.reduce((s, f) => s + over(f, B), 0)) : 0, leadOnBoard: B && L ? Math.round(over(L, B)) : 0, tuckOnBoard: B && T ? Math.round(over(T, B)) : 0, hit });
      }
      scrollTo(0, 0); return out; });
    await p.evaluate(() => scrollTo(0, document.documentElement.scrollHeight)); await p.waitForTimeout(300);
    await p.screenshot({ path: path.join(__dirname, `out/town-match-${tag}-bottom.png`) });
    await p.evaluate(() => scrollTo(0, 0)); await p.waitForTimeout(200);
    const worst = k => sweep.reduce((m, s) => s[k] > m[k] ? s : m, sweep[0]);
    const fb = worst('foesOnBoard'), lb = worst('leadOnBoard'), tb = worst('tuckOnBoard');
    fcheck(!fb.foesOnBoard, `narrow, scrolled through: the opponents' faces stay off the board (worst ${fb.foesOnBoard} px² at scroll ${fb.y})`);
    const hits = [...new Map(sweep.flatMap(s => s.hit.map(h => [h.t, h]))).values()];
    if (FOES && hits.length) note(`narrow, scrolled through: the faces pass over ${hits.map(h => `"${h.t}"${h.reach ? ' (a tap still reaches it)' : ' (a tap does NOT reach it)'}`).join(', ')}`);
    fcheck(hits.every(h => h.reach), 'narrow: any control under the faces still takes a tap');
    if (lb.leadOnBoard) note(`narrow: the partner's portrait covers the board by up to ${lb.leadOnBoard} px² (scroll ${lb.y}); its tuck button by ${tb.tuckOnBoard} px²`);
  }
  // 5. a few rounds: whoever is to move is lit; the partner stays quiet all along
  let lit = { 1: 0, 3: 0 }, wrong = [], samples = 0;
  if (L.said) lines.add(L.said);
  for (let round = 0; round < 3; round++) {
    // your move: the first legal point in the middle (a player's tap)
    await p.evaluate(() => { const g = TownPlay.game; for (const [x, y] of [[4, 4], [2, 2], [6, 6], [2, 6], [6, 2], [4, 2], [2, 4], [6, 4], [4, 6], [3, 3], [5, 5], [3, 5], [5, 3]]) if (g.legal(x, y)) return TownPlay.move(x, y); });
    for (let i = 0; i < 120; i++) {
      await p.waitForTimeout(100); L = await look(); samples++;
      if (L.said) lines.add(L.said);
      if (L.phase === 'play') { const now = L.foes.map((f, j) => f.now ? [1, 3][j] : 0).filter(Boolean);
        if (L.seat === 1 || L.seat === 3) { if (now.length === 1 && now[0] === L.seat) { lit[L.seat]++;
            const f = L.foes[L.seat === 1 ? 0 : 1], o = L.foes[L.seat === 1 ? 1 : 0];
            if (lit[L.seat] === 1) await p.screenshot({ path: path.join(__dirname, `out/town-match-${tag}-lit${L.seat}.png`) });
            if (!/matrix\(1, 0, 0, 1, 0, -\d/.test(f.lift) || !/rgb\(232, 89, 12\)/.test(f.capBg) || o.lift !== 'none') wrong.push(`move ${L.moves}: lift ${f.lift}, tag ${f.capBg}; the other ${o.lift}, ${o.filt}`); }
          else wrong.push(`move ${L.moves} (seat ${L.seat}): lit ${now.join(',') || 'none'}`); }
        else if (now.length) wrong.push(`move ${L.moves} (seat ${L.seat}, not theirs): lit ${now.join(',')}`); }
      if (L.phase !== 'play' || (L.seat === 0 && L.moves > round * 4)) break;
    }
  }
  if (FOES && (!lit[1] || !lit[3])) note(`the opponents' turns are quick: caught lit ${lit[1]} and ${lit[3]} times in ${samples} looks`);
  if (W > 700) fcheck((lit[1] || lit[3]) && !wrong.length, `the one to move is lifted and lit orange, only then (${lit[1]}+${lit[3]} looks on their turn${wrong.length ? '; ' + wrong.slice(0, 3).join(' | ') : ''})`);
  check(!lines.size, `the partner says nothing during the game (${lines.size ? [...lines].map(s => `"${s.slice(0, 50)}"`).join(', ') : 'no lines'})`);
  await p.screenshot({ path: path.join(__dirname, `out/town-match-${tag}-play.png`) });
  // 6. off the match: another board page, and the picked avatar is back
  await p.goto(BASE + '#/stream'); await p.waitForTimeout(2500);
  const S = await p.evaluate(() => { const fx = document.querySelector('.avatar-fixed'), lead = fx && fx.querySelector('.avatar-lead');
    return { shown: !!fx && !fx.hidden && fx.getBoundingClientRect().height > 0, src: lead ? lead.getAttribute('src') || '' : '', name: fx ? (fx.querySelector('.avatar-name') || {}).textContent || '' : '', tag: !!(fx && fx.querySelector('.avatar-tag')), foes: document.querySelectorAll('.pt-foes').length,
      over: (() => { const s = document.querySelector('#root .board-card svg'); if (!lead || !s) return null; const a = lead.getBoundingClientRect(), c = s.getBoundingClientRect();
        return Math.round(Math.max(0, Math.min(a.right, c.right) - Math.max(a.left, c.left)) * Math.max(0, Math.min(a.bottom, c.bottom) - Math.max(a.top, c.top))); })() }; });
  if (S.over != null) note(`for comparison, on Stream the picked avatar covers the board by ${S.over} px²`);
  check(S.shown && /assets\/tk\/portraits\//.test(S.src) && !/town\/people/.test(S.src) && S.foes === 0 && !S.tag, `another board page (Stream): the picked avatar is back (src "${S.src}", "${S.name}"), no partner's tag, no opponents`);
  await p.screenshot({ path: path.join(__dirname, `out/town-match-${tag}-stream.png`) });
  check(!errs.length, `no page errors (${errs.length})`);
  await ctx.close();
}
(async () => {
  fs.mkdirSync(path.join(__dirname, 'out'), { recursive: true });
  const b = await chromium.launch();
  for (const s of SIZES) await run(b, s);
  await b.close();
  console.log(fails ? `town-match-look: ${fails} failed` : 'town-match-look: all ok');
})();
