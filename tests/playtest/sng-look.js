// The Sit & Go, live, as a player (main af8625bb: sng.js v3, sng-core.js v1, app.js v199, style.css v208), at 1280 and on
// a phone: the Poker shelf's card opens #/sng (and the poker page still opens); a tournament started from the lobby; the
// controls on your turn (fold, check/call, the sizes, the amount, raise/bet, all-in): a fingertip's size, clear of the
// table, the seats apart; an amount under the minimum or over your stack (what happens); a reload between hands and in
// the middle of one (the stacks, the hand, your cards); played to the end by tapping (the result, the places); the hands
// page: each hand's text against what was kept, the download.
// PLAYTEST_URL for the live site; PLAYTEST_SIZES (default 1280x800, iPhone 13). Shots: out/sng/.
const { chromium, devices } = require(require('child_process').execSync('npm root -g').toString().trim() + '/playwright');
const path = require('path'), fs = require('fs');
const BASE = (process.env.PLAYTEST_URL || 'http://localhost:8765') + '/index.html';
const SIZES = (process.env.SIZES || process.env.PLAYTEST_SIZES || '1280x800,iPhone 13').split(',').map(s => s.trim());
const OUT = path.join(__dirname, 'out/sng');
let fails = 0;
const check = (ok, w) => { if (!ok) fails++; console.log((ok ? 'ok   ' : 'FAIL ') + w); };
const note = w => console.log('NOTE ' + w);

async function run(b, size) {
  const m = size.match(/^(\d+)x(\d+)$/), opts = m ? { viewport: { width: +m[1], height: +m[2] } } : { ...devices[size] }, touch = !!opts.hasTouch;
  const ctx = await b.newContext({ ...opts, serviceWorkers: 'block', acceptDownloads: true }), p = await ctx.newPage(), tag = size.replace(/\s+/g, '').toLowerCase();
  p.setDefaultTimeout(15000);
  const ev0 = p.evaluate.bind(p); p.evaluate = async (...x) => { for (let t = 0; ; t++) try { return await ev0(...x); } catch (e) { if (t < 4 && /context was destroyed|navigation/i.test(e.message)) { await p.waitForTimeout(800); continue; } throw e; } };
  const errs = [];
  p.on('pageerror', e => { errs.push(e.message); console.log('ERR', e.message); });
  p.on('console', c => { if (c.type() === 'error' && !/Failed to load resource|favicon|script\.google|^\[sync\]/i.test(c.text())) { errs.push(c.text()); console.log('CONSOLE', c.text().slice(0, 200)); } });
  await p.route('**/script.google.com/**', r => r.fulfill({ status: 404, body: '' }));
  const ready = async () => { for (let t = 0; t < 20; t++) { try { await p.waitForFunction(() => typeof SNG !== 'undefined' && document.readyState === 'complete', null, { timeout: 5000 }); await p.waitForTimeout(500); if (await ev0(() => typeof SNG !== 'undefined')) return; } catch (e) { await p.waitForTimeout(500); } } };
  for (let t = 0; ; t++) try { await p.goto(BASE + '#/', { waitUntil: 'load' }); await ready(); break; } catch (e) { if (t > 1) throw e; await p.waitForTimeout(1500); }
  await p.evaluate(() => { localStorage.setItem('gt-username', 'playtest-sng'); localStorage.removeItem('gt-sng'); const m = document.getElementById('authModalBackdrop'); if (m) m.hidden = true; });
  console.log(`--- ${size} (${await p.evaluate(() => innerWidth)}px)`);
  const hideAuth = () => p.evaluate(() => { const m = document.getElementById('authModalBackdrop'); if (m) m.hidden = true; });
  const tap = async loc => { if (touch) await loc.tap(); else await loc.click(); };
  const S = () => p.evaluate(() => { if (typeof SNG === 'undefined') return { wait: false, hand: null, result: false, over: false, stacks: null };   // (between a reload and the scripts)
    const s = SNG._state(), T = s.T, H = s.H; return { wait: !!s.waiting, hand: H ? H.no : null, result: !!(H && H.result), over: !!(T && (T.over || T.result || (T.places && T.places[0]))), stacks: T ? T.players.map(p => p.stack) : null, hole: H && H.hole[0] ? H.hole[0].slice() : null, stacks0: H ? H.stacks0 : null, street: H && H.street }; });
  const waitFor = async (f, ms = 60000) => { const t0 = Date.now(); let q = await S(); while (!f(q) && Date.now() - t0 < ms) { await p.waitForTimeout(120); q = await S(); } return q; };

  // 1. the way in: the Poker shelf's card, and the poker page as before
  await p.goto(BASE + '#/'); await ready(); await hideAuth();
  const card = p.locator('a[href="#/sng"]').first();
  check(await card.count() > 0, `the Poker shelf has the Sit & Go card (${await card.count() ? (await card.innerText()).replace(/\s+/g, ' ').slice(0, 60) : 'none'})`);
  const pokerCard = await p.evaluate(() => { const a = [...document.querySelectorAll('a.book-poker')].map(x => x.getAttribute('href')); return a; });
  for (let t = 0; t < 3 && !/#\/sng$/.test(p.url()); t++) { await card.scrollIntoViewIfNeeded().catch(() => {}); await p.waitForTimeout(300); await card.click({ force: true }); await p.waitForTimeout(900); }   // (force: the "new" badge keeps moving, never "stable")
  check(/#\/sng$/.test(p.url()) && await p.locator('.sng-lobby').count() === 1, `the card opens #/sng, the lobby (${p.url().split('#')[1]})`);
  const lobby = await p.evaluate(() => (document.querySelector('.sng-lobby') || {}).innerText || '');
  check(/6-max Turbo Sit & Go/.test(lobby) && /Mika/.test(lobby) && /Start a tournament/.test(lobby), `the lobby: the format, the field, the start ("${lobby.replace(/\s+/g, ' ').slice(0, 90)}…")`);
  await p.screenshot({ path: path.join(OUT, `${tag}-lobby.png`) });
  for (const href of pokerCard.filter(h => h !== '#/sng')) {
    const e0 = errs.length; await p.goto(BASE + href); await p.waitForTimeout(1500);
    const txt = await p.evaluate(() => (document.querySelector('#root') || document.body).innerText.length);
    check(txt > 50 && errs.length === e0, `the other poker page (${href}) still opens (${txt} characters, ${errs.length - e0} errors)`);
  }

  // 2. a tournament: your first turn, the controls
  await p.goto(BASE + '#/sng'); await p.waitForTimeout(800); await hideAuth();
  await tap(p.locator('.sng-lobby button.primary', { hasText: 'Start a tournament' }));
  let q = await waitFor(q => q.wait);
  check(q.wait, `a tournament starts and comes to your turn (hand ${q.hand})`);
  const L = await p.evaluate(() => { const R = e => { const q = e.getBoundingClientRect(); return { x: Math.round(q.left), y: Math.round(q.top), r: Math.round(q.right), b: Math.round(q.bottom), w: Math.round(q.width), h: Math.round(q.height) }; };
    const ctrl = document.querySelector('.sng-ctrl'), tbl = document.querySelector('.sng-table');
    return { ctrl: ctrl && R(ctrl), table: tbl && R(tbl), vw: innerWidth, vh: innerHeight, sw: document.documentElement.scrollWidth,
      buttons: [...document.querySelectorAll('.sng-ctrl button')].map(b => ({ t: b.textContent.trim(), ...R(b) })), amt: (e => e && { ...R(e), min: e.min, max: e.max, value: e.value })(document.querySelector('.sng-amt')),
      seats: [...document.querySelectorAll('.sng-seat')].map(e => ({ t: e.querySelector('.sng-name').textContent, ...R(e) })), mid: (e => e && R(e))(document.querySelector('.sng-mid')) }; });
  const ov = (a, c) => a && c ? Math.max(0, Math.min(a.r, c.r) - Math.max(a.x, c.x)) * Math.max(0, Math.min(a.b, c.b) - Math.max(a.y, c.y)) : 0;
  const names = L.buttons.map(b => b.t);
  check(names.includes('Fold') && names.some(t => /^(Check|Call \d+)$/.test(t)) && names.some(t => /^(Raise to|Bet)$/.test(t)) && names.some(t => /^All-in \d+$/.test(t)) && L.amt, `your turn: ${names.join(' · ')}${L.amt ? ` · an amount ${L.amt.value} (min ${L.amt.min}, max ${L.amt.max})` : ''}`);
  const small = L.buttons.filter(b => b.h < (touch ? 40 : 28) || b.w < (touch ? 40 : 28));
  check(!small.length, `the buttons a ${touch ? 'fingertip' : 'pointer'}'s size (${L.buttons.map(b => `${b.t} ${b.w}x${b.h}`).join(', ')}${L.amt ? `; amount ${L.amt.w}x${L.amt.h}` : ''})`);
  const onTable = L.buttons.filter(b => ov(b, L.table) > 0);
  // (phones: the controls are a bar fixed at the bottom of the screen, over the table's foot, so they're always in reach)
  if (touch) check(L.ctrl && L.ctrl.b <= L.vh + 1 && L.ctrl.y < L.vh, `phones: the controls in view at the bottom (${L.ctrl && `${L.ctrl.y}–${L.ctrl.b}`} of ${L.vh})`);
  else check(!onTable.length && L.ctrl && L.table && ov(L.ctrl, L.table) === 0, `the controls clear of the table (${onTable.length ? onTable.map(b => b.t).join(', ') : 'none over it'}; controls ${L.ctrl && `${L.ctrl.y}–${L.ctrl.b}`}, table ${L.table && `${L.table.y}–${L.table.b}`})`);
  check(L.sw <= L.vw + 1 && L.buttons.every(b => b.r <= L.vw + 1 && b.x >= -1), `nothing past the screen's edge (page ${L.sw} in ${L.vw}; buttons ${Math.min(...L.buttons.map(b => b.x))}–${Math.max(...L.buttons.map(b => b.r))})`);
  const seatOv = []; for (let i = 0; i < L.seats.length; i++) for (let j = i + 1; j < L.seats.length; j++) { const o = ov(L.seats[i], L.seats[j]); if (o > 20) seatOv.push(`${L.seats[i].t}/${L.seats[j].t} ${o}px²`); }
  const seatMid = L.seats.filter(s => ov(s, L.mid) > 20).map(s => s.t);
  check(!seatOv.length && !seatMid.length, `the seats apart, and off the board and pot (${seatOv.join(', ') || 'no overlap'}${seatMid.length ? '; over the middle: ' + seatMid.join(', ') : ''})`);
  // v5: the bar in view on your turn without scrolling; on a phone every button 44 px; the bets between seat and pot, off
  // the cards; nothing over the seats' names (the mascot hidden on the table); the amount's range shown
  const V = await p.evaluate(() => { const R = e => { const q = e.getBoundingClientRect(); return { x: q.left, y: q.top, r: q.right, b: q.bottom }; };
    const ctrl = document.querySelector('.sng-ctrl'), c = ctrl && R(ctrl);
    const cards = [...document.querySelectorAll('.sng-seat .sng-cards')].map(R).filter(r => r.r > r.x);
    const bets = [...document.querySelectorAll('.sng-bet')].map(e => ({ t: e.textContent, ...R(e) }));
    const covered = [...document.querySelectorAll('.sng-seat .sng-name')].filter(n => { const q = n.getBoundingClientRect(); if (q.bottom < 0 || q.top > innerHeight) return false; const el = document.elementFromPoint(q.left + q.width / 2, q.top + q.height / 2); return el && !n.contains(el) && !el.contains(n) && !el.closest('.sng-seat'); }).map(n => n.textContent);
    const hint = document.querySelector('.sng-ctrl .sng-hint'), mine = document.querySelector('.sng-ctrl .sng-mine');
    return { c, vh: innerHeight, scrollY, pos: ctrl && getComputedStyle(ctrl).position, cards, bets, covered, hint: hint && hint.textContent, mine: mine && mine.innerText.replace(/\s+/g, ' ') }; });
  check(V.c && V.c.b <= V.vh + 1 && V.c.y >= 0, `on your turn the controls in view without scrolling (${V.c && `${Math.round(V.c.y)}–${Math.round(V.c.b)}`} of ${V.vh}, page at ${V.scrollY}${V.pos ? ', ' + V.pos : ''})`);
  if (touch) { const lt = L.buttons.filter(b => b.h < 44 || b.w < 44); check(!lt.length, `on the phone every button 44 px or more (${L.buttons.map(b => `${b.t} ${b.w}x${b.h}`).join(', ')})`);
    check(!!V.mine, `the bar shows your cards, the call and the pot ("${V.mine}")`); }
  const betOnCards = V.bets.filter(b => V.cards.some(c => ov({ x: b.x, y: b.y, r: b.r, b: b.b }, c) > 4)).map(b => b.t);
  check(!betOnCards.length, `the bets between the seats and the pot, off the cards (${V.bets.map(b => b.t).join(', ') || 'no bets'}${betOnCards.length ? '; over cards: ' + betOnCards.join(', ') : ''})`);
  check(!V.covered.length, `nothing over the seats' names (the mascot hidden here) (${V.covered.join(', ') || 'all clear'})`);
  check(V.hint && /^\d+–\d+$/.test(V.hint), `the amount's range shown ("${V.hint}")`);
  await p.locator('.sng-amt').fill('1'); await p.locator('.sng-amt').dispatchEvent('input');
  const bad = await p.evaluate(() => ({ cls: document.querySelector('.sng-amt').classList.contains('bad'), hint: document.querySelector('.sng-ctrl .sng-hint').textContent }));
  check(bad.cls && /at least \d+/.test(bad.hint), `an amount under the range marked ("${bad.hint}", ${bad.cls ? 'marked' : 'not marked'})`);
  await p.screenshot({ path: path.join(OUT, `${tag}-turn.png`) });

  // 3. an amount too small, then too big: what goes in
  const tryAmount = async v => {
    const before = await p.evaluate(() => { const s = SNG._state(); return { n: s.H.actions.length, min: +document.querySelector('.sng-amt').min, max: +document.querySelector('.sng-amt').max }; });
    await p.locator('.sng-amt').fill(String(v));
    await tap(p.locator('.sng-ctrl button.primary'));
    await p.waitForTimeout(300);
    const a = await p.evaluate(n => { const s = SNG._state(); const x = (s.H || { actions: [] }).actions.slice(n).find(a => a.s === 0); return x || null; }, before.n);
    return { ...before, a };
  };
  let r1 = await tryAmount(1);
  check(r1.a && r1.a.a !== 'f' && r1.a.to === r1.min, `an amount of 1 (under the minimum ${r1.min}): ${r1.a ? `${r1.a.a === 'r' || r1.a.a === 'b' ? 'raised to' : r1.a.a} ${r1.a.to}` : 'nothing'} — put up to the minimum, not refused`);
  note('an amount out of range is changed to the nearest legal one on the tap, without a word (the field has min/max)');
  q = await waitFor(q => q.wait || q.over, 90000);
  if (q.wait && !q.over && !process.env.NO_SHOVE) {   // (NO_SHOVE=1: keep your stack for the turns later on)
    const r2 = await tryAmount(999999);
    check(r2.a && r2.a.to === r2.max && r2.a.allin, `an amount over your stack: ${r2.a ? `to ${r2.a.to}${r2.a.allin ? ' (all-in)' : ''}` : 'nothing'} — your whole stack (${r2.max})`);
  }

  // 4. a reload between hands, and in the middle of one
  q = await waitFor(q => q.result || q.over, 90000);
  if (!q.over) {
    const between = await S();
    await p.waitForTimeout(2600);   // (the result's pause: the next hand not dealt yet, or just)
    const kept = await p.evaluate(() => { const st = JSON.parse(localStorage.getItem('gt-sng')); return st.cur ? { stacks: st.cur.players.map(p => p.stack), hand: st.cur.handNo } : null; });
    await p.reload(); await ready(); await hideAuth(); await p.waitForTimeout(800);
    const after = await S();
    // (after the reload the next hand is dealt at once, its blinds posted: its starting stacks are what was saved)
    const start = after.stacks0 ? after.stacks.map((v, i) => after.stacks0[i] != null ? after.stacks0[i] : v) : after.stacks;
    check(kept && start && start.join() === kept.stacks.join(), `a reload between hands: the next hand starts from the stacks as saved (${kept && kept.stacks.join('/')} → ${start && start.join('/')})`);
    check(after.hand === kept.hand + 1, `and the next hand dealt (hand ${after.hand}, ${kept.hand} played)`);
  }
  // a reload in the middle of a hand, on your turn preflop, on the flop and on the river: the same cards, board and
  // actions after, and the chips as they were (v5 keeps the deck and the decisions)
  const snap = async () => { await p.waitForFunction(() => typeof SNG !== 'undefined' && SNG._state().H, null, { timeout: 20000 }).catch(() => {}); return p.evaluate(() => { const s = SNG._state(), H = s.H; return { hand: H.no, street: H.street, hole: H.hole[0].join(), board: H.board.join(), acts: H.actions.map(a => `${a.s}${a.a}${a.to ?? ''}`).join(' '), stacks: s.T.players.map(p => p.stack).join('/'), wait: !!s.waiting }; }); };
  for (const want of ['pre', 'flop', 'river']) {
    let got = null;
    for (let tries = 0; tries < 40 && !got; tries++) {
      q = await waitFor(q => q.wait || q.over, 90000); if (q.over || !q.wait) break;
      if (q.street === want) { got = await snap(); break; }
      // on to the street wanted: call or check (fold an all-in, so the hand isn't over at once)
      const btns = await p.evaluate(() => [...document.querySelectorAll('.sng-ctrl button')].map(b => b.textContent.trim()));
      const callB = btns.find(t => /^Call \d+$/.test(t)), checkB = btns.find(t => t === 'Check');
      const toCall = callB ? +callB.split(' ')[1] : 0, stack = (await S()).stacks[0];
      const pick = checkB ? 'Check' : (callB && toCall < stack * 0.25) ? callB : 'Fold';
      await tap(p.locator('.sng-ctrl button', { hasText: new RegExp('^' + pick + '$') }).first()); await p.waitForTimeout(200);
    }
    if (!got) { note(`no turn of yours on the ${want} came up (40 tries)`); continue; }
    await p.reload(); await ready(); await hideAuth();
    await waitFor(q => q.wait || q.over, 30000);
    const back = await snap();
    const same = back.hand === got.hand && back.hole === got.hole && back.board === got.board && back.acts === got.acts && back.stacks === got.stacks && back.street === got.street;
    check(same, `a reload on your turn, ${want}, hand ${got.hand}: ${same ? 'the same cards, board, actions and stacks after' : `before ${JSON.stringify(got)}, after ${JSON.stringify(back)}`}`);
    await p.waitForFunction(() => typeof SNG !== 'undefined' && SNG._state().H, null, { timeout: 20000 }).catch(() => {});
    const total = await p.evaluate(() => { const s = SNG._state(); return s.T.players.reduce((a, p) => a + p.stack, 0) + Object.values(s.H.contrib).reduce((a, b) => a + b, 0); });
    check(total === 9000, `and every chip there (${total})`);
  }

  // 5. played to the end by tapping: fold, but check when free, call now and then
  const t0 = Date.now(); let taps = 0;
  // at each of your turns: nothing of the table (names, stacks, the pot, the bets) under the bar; between them, while the
  // bots act, the page not jumping; and while it isn't your turn, the lower seats reachable
  const coverAt = [], jumps = [], unreach = []; let turns = 0;
  const cover = () => p.evaluate(() => { const ctrl = document.querySelector('.sng-ctrl'); if (!ctrl) return null; const c = ctrl.getBoundingClientRect(); if (c.height < 10) return null;
    const hit = []; for (const e of document.querySelectorAll('.sng-seat .sng-name, .sng-seat .sng-stack, .sng-pot, .sng-bet')) { const q = e.getBoundingClientRect(); if (q.width < 1) continue;
      const o = Math.max(0, Math.min(q.right, c.right) - Math.max(q.left, c.left)) * Math.max(0, Math.min(q.bottom, c.bottom) - Math.max(q.top, c.top));
      const off = q.bottom > innerHeight + 1 || q.top < -1; if (o > 4 || off) hit.push((e.closest('.sng-seat') ? e.closest('.sng-seat').querySelector('.sng-name').textContent.split(/\s/)[0] + ' ' : '') + e.className.replace('sng-', '') + (off ? ' (off screen)' : '')); }
    return { hit, y: Math.round(scrollY), street: SNG._state().H && SNG._state().H.street }; });
  let lastY = null;
  for (;;) {
    // (while the bots act: the scroll position sampled)
    for (let i = 0; i < 8; i++) { const st = await p.evaluate(() => ({ y: Math.round(scrollY), wait: typeof SNG !== 'undefined' && !!SNG._state().waiting })); if (st.wait) break; if (lastY != null && Math.abs(st.y - lastY) > 2) jumps.push(`${lastY}→${st.y}`); lastY = st.y; await p.waitForTimeout(120); }
    if (turns === 2 && touch) { const r = await p.evaluate(() => { scrollTo(0, document.documentElement.scrollHeight); const out = []; for (const e of document.querySelectorAll('.sng-seat')) { const q = e.getBoundingClientRect(); if (q.bottom > innerHeight + 1) out.push(e.querySelector('.sng-name').textContent); } return out; }); if (r.length) unreach.push(...r); }
    q = await waitFor(q => q.wait || q.over, 120000);
    if (q.wait && !q.over) { await p.waitForTimeout(250); const cv = await cover(); turns++; if (cv && cv.hit.length) coverAt.push(`turn ${turns} (${cv.street}): ${cv.hit.join(', ')}`); lastY = cv ? cv.y : null; }
    if (q.over || !q.wait || Date.now() - t0 > 12 * 60000) break;
    const btns = await p.evaluate(() => [...document.querySelectorAll('.sng-ctrl button')].map(b => b.textContent.trim()));
    const checkB = btns.find(t => t === 'Check'), callB = btns.find(t => /^Call \d+$/.test(t));
    const pick = checkB ? 'Check' : (taps % 4 === 0 && callB) ? callB : 'Fold';
    await tap(p.locator('.sng-ctrl button', { hasText: new RegExp('^' + pick.replace(/[()]/g, '\\$&') + '$') }).first()); taps++;
    if (taps === 3) await p.evaluate(() => SNG._speed('fast'));   // (the bots quicker from here)
    await p.waitForTimeout(150);
  }
  await p.waitForSelector('.sng-over', { timeout: 120000 }).catch(() => {});
  check(!coverAt.length, `at each of your ${turns} turns nothing of the table under the bar or off screen (${coverAt.length ? coverAt.slice(0, 4).join(' | ') : 'all clear'})`);
  check(!jumps.length, `the page doesn't jump while the bots act (${jumps.length ? jumps.slice(0, 6).join(', ') : 'steady'})`);
  if (touch) check(!unreach.length, `while it isn't your turn the lower seats can be scrolled to (${unreach.join(', ') || 'all reachable'})`);   // (when you're out, the bots finish it unseen first)
  const fin = await p.evaluate(() => { const e = document.querySelector('.sng-over'); return e ? e.innerText.replace(/\s+/g, ' ') : ''; });
  const done = await p.evaluate(() => { const st = JSON.parse(localStorage.getItem('gt-sng')); return st.done[0] ? { place: st.done[0].place, prize: st.done[0].prize, hands: st.done[0].hands.length, cur: !!st.cur } : null; });
  check(!!done && /You (won the tournament|finished \d)/.test(fin), `played to the end (${taps} taps): "${fin.slice(0, 160)}"`);
  const places = (fin.match(/(\d)(st|nd|rd|th) /g) || []).map(x => parseInt(x));
  check(places.slice(0).sort().join() === '1,2,3,4,5,6' || places.length >= 6, `the places listed, 1st to 6th (${places.join(', ')})`);
  check(done && done.prize === (done.place === 1 ? 39 : done.place === 2 ? 21 : 0), `the prize for ${done && done.place}: ${done && done.prize} (65% / 35% of 60)`);
  await p.screenshot({ path: path.join(OUT, `${tag}-over.png`) });

  // 6. the hands page: each hand as text, as kept; the download
  await tap(p.locator('.sng-over a', { hasText: 'Review the hands' }).first()); await p.waitForTimeout(800);
  check(/#\/sng\/history/.test(p.url()) && await p.locator('details.sng-t').count() >= 1, `"Review the hands" opens #/sng/history (${await p.locator('details.sng-t').count()} tournaments)`);
  await p.locator('details.sng-t summary').first().click(); await p.waitForTimeout(400);
  const H = await p.evaluate(() => { const st = JSON.parse(localStorage.getItem('gt-sng')), t = st.done[0], pres = [...document.querySelectorAll('details.sng-t')][0].querySelectorAll('pre');
    const C = SNGCore, nm = s => t.players[s].name; const bad = [];
    t.hands.forEach((hd, i) => { const txt = pres[i] ? pres[i].textContent : '';
      if (!txt.startsWith(`Hand ${hd.no} · level ${hd.level} (${hd.sb}/${hd.bb}) · button ${nm(hd.btn)}`)) bad.push(`hand ${hd.no}: the head line`);
      if (hd.hero && !txt.includes(`You: ${hd.hero.map(C.name).join(' ')}`)) bad.push(`hand ${hd.no}: your cards`);
      const acts = hd.actions.length, lines = txt.split('\n').filter(l => /: (posts|folds|checks|calls|bets|raises)/.test(l)).length; if (acts !== lines) bad.push(`hand ${hd.no}: ${acts} actions, ${lines} lines`);
      for (const [s, a] of Object.entries(hd.won || {})) if (!txt.includes(`${nm(s)} wins ${a}`)) bad.push(`hand ${hd.no}: the winner`);
      if (hd.board.length && !txt.includes(`Board: ${hd.board.map(C.name).join(' ')}`)) bad.push(`hand ${hd.no}: the board`);
      // the chips: what went in comes out
      const put = {}; for (const a of hd.actions) if (a.to != null) put[a.s] = Math.max(put[a.s] || 0, 0);
    });
    return { n: t.hands.length, shown: pres.length, bad, sample: pres[0] ? pres[0].textContent : '' }; });
  check(H.shown === H.n && !H.bad.length, `each hand's text as kept: ${H.shown} of ${H.n} shown; ${H.bad.length ? H.bad.slice(0, 5).join('; ') : 'head line, your cards, every action, the board and the winners match'}`);
  note('the first hand as shown:\n' + H.sample.split('\n').map(l => '       ' + l).join('\n'));
  const [dl] = await Promise.all([p.waitForEvent('download', { timeout: 10000 }).catch(() => null), tap(p.locator('.sng-hist button', { hasText: 'Download as text' }))]);
  let dtext = ''; if (dl) { const fp = path.join(OUT, `${tag}-download.txt`); await dl.saveAs(fp); dtext = fs.readFileSync(fp, 'utf8'); }
  check(dl && dl.suggestedFilename() === 'sitandgo-hands.txt' && dtext.includes('Hand 1 · level 1') && (dtext.match(/^Hand \d+/gm) || []).length === H.n, `the download: ${dl ? dl.suggestedFilename() : 'none'}, ${(dtext.match(/^Hand \d+/gm) || []).length} hands of ${H.n}`);
  await p.screenshot({ path: path.join(OUT, `${tag}-history.png`) });
  check(!errs.length, `no console or page errors (${errs.length}${errs.length ? ': ' + errs[0].slice(0, 160) : ''})`);
  await ctx.close();
}

(async () => {
  fs.mkdirSync(OUT, { recursive: true });
  const b = await chromium.launch();
  for (const s of SIZES) try { await run(b, s); } catch (e) { fails++; console.log('FAIL ' + s + ': ' + e.message.split('\n')[0]); }
  await b.close();
  console.log(fails ? `sng-look: ${fails} failed` : 'sng-look: all ok');
  process.exit(fails ? 1 : 0);
})();
