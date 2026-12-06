// Heads-up (hu.js v1, app.js v204, style.css v215), live, as a player, at 1280 and on a phone: the Poker shelf's "~hu" card;
// #/hu (the lobby: the opponents, the stacks, start); hands played by tapping the controls through to a showdown, to a fold
// (yours and theirs) and to an all-in; after every hand the chips add up (stacks, the kept hand's net, the header's bb);
// a reload between hands and in the middle of one (the match goes on from where it was, storage gt-hu); nothing wider
// than the screen; #/hu/m/<id> (stats, the hands) and #/hu/players; and as before, the Sit & Go and the Poker shelf.
// PLAYTEST_URL for the live site; PLAYTEST_SIZES (default 1280x800, iPhone 13); HANDS (default 16). Shots: reports/hu/.
const { chromium, devices } = require(require('child_process').execSync('npm root -g').toString().trim() + '/playwright');
const path = require('path'), fs = require('fs');
const BASE = (process.env.PLAYTEST_URL || 'http://localhost:8765') + '/index.html';
const SIZES = (process.env.PLAYTEST_SIZES || '1280x800,iPhone 13').split(',').map(s => s.trim());
const HANDS = +(process.env.HANDS || 16);
const OUT = path.join(__dirname, '../../reports/hu'); fs.mkdirSync(OUT, { recursive: true });
let fails = 0;
const check = (ok, w) => { if (!ok) fails++; console.log((ok ? 'ok   ' : 'FAIL ') + w); };
const note = w => console.log('NOTE ' + w);

async function run(b, size, oppName) {
  const m = size.match(/^(\d+)x(\d+)$/), opts = m ? { viewport: { width: +m[1], height: +m[2] } } : { ...devices[size] }, touch = !!opts.hasTouch;
  let afterFast = false;
  const ctx = await b.newContext({ ...opts, serviceWorkers: 'block' }), p = await ctx.newPage(), tag = size.replace(/\s+/g, '').toLowerCase();
  p.setDefaultTimeout(15000);
  const ev0 = p.evaluate.bind(p); p.evaluate = async (...x) => { for (let t = 0; ; t++) try { return await ev0(...x); } catch (e) { if (t < 6 && /context was destroyed|navigation|HU is not defined/i.test(e.message)) { await p.waitForTimeout(800); continue; } throw e; } };
  const errs = [];
  p.on('pageerror', e => { errs.push(e.message); console.log('ERR', e.message); });
  p.on('console', c => { if (c.type() === 'error' && !/Failed to load resource|favicon|script\.google|^\[sync\]/i.test(c.text())) { errs.push(c.text()); console.log('CONSOLE', c.text().slice(0, 200)); } });
  p.on('dialog', d => d.accept());
  await p.route('**/script.google.com/**', r => r.fulfill({ status: 404, body: '' }));
  const ready = async () => { for (let t = 0; t < 20; t++) { try { await p.waitForFunction(() => typeof HU !== 'undefined' && typeof SNG !== 'undefined' && document.readyState === 'complete', null, { timeout: 5000 }); await p.waitForTimeout(400); return; } catch (e) { await p.waitForTimeout(500); } } };
  const hide = () => p.evaluate(() => { const m = document.getElementById('authModalBackdrop'); if (m) m.hidden = true; });
  const tap = async loc => { if (touch) await loc.tap(); else await loc.click(); };
  for (let t = 0; ; t++) try { await p.goto(BASE + '#/', { waitUntil: 'load' }); await ready(); break; } catch (e) { if (t > 1) throw e; await p.waitForTimeout(1500); }
  await p.evaluate(() => { localStorage.setItem('gt-username', 'playtest-hu'); localStorage.removeItem('gt-hu'); });
  await p.reload(); await ready(); await hide();
  console.log(`--- ${size} (${await p.evaluate(() => innerWidth)}px), against ${oppName}`);
  const wide = async where => { const r = await p.evaluate(() => { const W = innerWidth, out = []; for (const e of document.querySelectorAll('#root *')) { const b = e.getBoundingClientRect(); if (b.width && b.right > W + 1 && getComputedStyle(e).visibility !== 'hidden') out.push(`${e.tagName.toLowerCase()}.${[...e.classList].join('.')} ${Math.round(b.right)}`); } return { sw: document.documentElement.scrollWidth, W, out: out.slice(0, 4) }; });
    if (r.sw > r.W + 1 || r.out.length) { check(false, `${where}: nothing wider than the screen (page ${r.sw}/${r.W}px; ${r.out.join(', ')})`); return false; } return true; };

  // 1. the way in: the Poker shelf
  const shelf = await p.evaluate(() => [...document.querySelectorAll('a.book-poker')].map(a => a.getAttribute('href') + ' ' + a.textContent.replace(/\s+/g, ' ').trim().slice(0, 50)));
  check(['#/poker', '#/sng', '#/hu'].every(hh => shelf.some(x => x.startsWith(hh + ' '))), `the Poker shelf: ${shelf.join(' | ')}`);
  await tap(p.locator('a.book-poker[href="#/hu"]').first()); await p.waitForTimeout(1000); await hide();
  check(await p.evaluate(() => location.hash) === '#/hu', `the "~hu" card opens #/hu`);
  const lob = await p.evaluate(() => ({ opps: [...document.querySelectorAll('.hu-opp b')].map(e => e.textContent), sel: [...document.querySelectorAll('.hu select option')].map(o => o.textContent), h2: (document.querySelector('.hu h2') || {}).textContent }));
  check(lob.opps.length >= 3 && lob.sel.length, `the lobby: "${lob.h2}"; opponents ${lob.opps.join(', ')}; stacks ${lob.sel.join(' / ')}`);
  await wide('the lobby');
  await p.screenshot({ path: `${OUT}/${tag}-lobby.png` });
  await tap(p.locator('.hu-opp', { hasText: oppName }).first());
  await tap(p.locator('.hu button.primary', { hasText: 'Start the match' }));
  await p.waitForTimeout(800);
  await tap(p.locator('.hu .sng-fast input')); afterFast = true;   // (the Fast box, for the bot's pace; tapping it scrolls the header into view)

  const Q = () => p.evaluate(() => { if (typeof HU === 'undefined') return null; const { M, S, waiting } = HU._state(); if (!M) return { noMatch: true };
    return { id: M.id, depth: M.depth, kept: M.hands.length, last: M.hands[M.hands.length - 1] || null, mine: !!(waiting && waiting.res && S && S.toAct === 0), next: !!(waiting && waiting.next),
      S: S && { no: S.no, done: S.done, street: S.street, stack: S.stack.slice(), contrib: S.contrib.slice(), win: S.win, net: S.net, sd: S.sd, folded: S.folded, allinAt: S.allinAt, board: S.board.slice(), hole: S.hole[0].slice(), acts: S.actions.length, btn: S.btn } }; });
  const waitQ = async (f, ms = 30000) => { const t0 = Date.now(); let q = await Q(); while (!(q && f(q)) && Date.now() - t0 < ms) { await p.waitForTimeout(100); q = await Q(); } return q; };
  const btn = re => p.locator('.hu .sng-ctrl button', { hasText: re }).first();
  const tally = { shove: 0, sd: 0, iFold: 0, theyFold: 0, allin: 0, allinSd: 0, mid: false, between: false };
  let turns = 0, coverBad = [], clipBad = [], kbdSeen = 0, kbdAll = 0, sizeTests = 0;
  let shotMine = false, shotRes = false, wideMine = true;

  for (let k = 0; k < HANDS; k++) {
    const mode = k < 4 ? ['call', 'fold', 'allin', 'raise'][k] : ['call', 'raise', 'allin', 'mix', 'fold', 'mix'][k % 6];
    let q = await waitQ(q => q.S && !q.S.done && q.S.no === q.kept + 1);
    if (!q || !q.S) { check(false, `hand ${k + 1} dealt (${JSON.stringify(q)})`); break; }
    const no = q.S.no; let guard = 0;
    while (guard++ < 40) {
      q = await waitQ(q => q.mine || (q.S && q.S.done) || q.next || q.kept >= no, 30000);
      if (!q.mine) break;
      { const c = await p.evaluate(() => { const ctrl = document.querySelector('.hu .sng-ctrl'); if (!ctrl) return null; const cb = ctrl.getBoundingClientRect(), out = [];
          for (const [n, sel] of [['board', '.hu .sng-board'], ['pot', '.hu .sng-pot'], ['your seat', '.hu .sng-seat.me'], ['their seat', '.hu .sng-seat:not(.me)']]) { const e = document.querySelector(sel); if (!e) continue; const b = e.getBoundingClientRect(); if (n === 'board' && !b.height) continue; if (b.top < -1 || b.bottom > cb.top + 1) out.push(`${n} ${Math.round(b.top)}–${Math.round(b.bottom)}`); }
          const kbd = [...ctrl.querySelectorAll('kbd')].map(k => getComputedStyle(k).display !== 'none').filter(Boolean).length, clip = [...ctrl.querySelectorAll('button')].filter(x => x.scrollWidth > x.clientWidth + 1).map(x => x.textContent);
          return { out, bar: Math.round(cb.top), y: Math.round(scrollY), kbd, kbdAll: ctrl.querySelectorAll('kbd').length, clip }; });
        if (c) { turns++; if (c.out.length && afterFast) note(`(right after tapping Fast in the header, which scrolled the page: hand ${q.S.no} street ${q.S.street}: ${c.out.join(', ')})`); else if (c.out.length) coverBad.push(`hand ${q.S.no} street ${q.S.street} (scroll ${c.y}, bar at ${c.y >= 0 ? c.bar : '?'}): ${c.out.join(', ')}`); if (c.clip.length) clipBad.push(c.clip.join('/')); afterFast = false; kbdSeen = Math.max(kbdSeen, c.kbd); kbdAll = Math.max(kbdAll, c.kbdAll); }
        const sz = p.locator('.hu .sng-raise .sng-size');
        if (sizeTests < 3 && await sz.count()) { sizeTests++; const amt = p.locator('.hu .sng-amt'); await amt.fill('1'); await p.waitForTimeout(100);
          const bad0 = await p.evaluate(() => ({ bad: document.querySelector('.hu .sng-amt').classList.contains('bad'), hint: document.querySelector('.hu .sng-hint').textContent }));
          const e0 = errs.length; await tap(sz.last()); await p.waitForTimeout(150);
          const aft = await p.evaluate(() => ({ v: document.querySelector('.hu .sng-amt').value, bad: document.querySelector('.hu .sng-amt').classList.contains('bad'), hint: document.querySelector('.hu .sng-hint').textContent }));
          check(bad0.bad && !aft.bad && errs.length === e0 && /^\d+–\d+$/.test(aft.hint), `a size button after a bad amount: "${bad0.hint}" (bad) → ${aft.v}, hint "${aft.hint}", ${aft.bad ? 'still bad' : 'no longer bad'}, ${errs.length - e0} page errors`); } }
      if (!shotMine && q.S.street >= 1) { shotMine = true; await p.screenshot({ path: `${OUT}/${tag}-turn.png` }); wideMine = await wide('your turn'); }
      // a reload in the middle of a hand (once, on the flop or later; from hand 6 preflop too)
      if (!tally.mid && (q.S.street >= 1 || k >= 6) && k >= 3) {
        tally.mid = true;
        await p.reload(); await ready(); await hide(); await p.waitForTimeout(600);
        const r = await waitQ(r => r.mine, 15000);
        check(r.S && r.S.no === no && r.S.acts === q.S.acts && r.S.board.join() === q.S.board.join() && r.S.hole.join() === q.S.hole.join() && r.S.stack.join() === q.S.stack.join(),
          `a reload in the middle of hand ${no} (street ${q.S.street}): the same hand, cards, board and stacks, your turn again (${r.S ? `hand ${r.S.no}, ${r.S.acts} actions, stacks ${r.S.stack}` : 'no hand'})`);
        const shown = await p.evaluate(() => [...document.querySelectorAll('.hu .sng-stack')].map(e => +e.textContent));
        check(shown.join() === r.S.stack.join(), `  and the stacks on screen (${shown}) are the hand's`);
        if (!(await p.evaluate(() => document.querySelector('.hu .sng-fast input').checked))) { await tap(p.locator('.hu .sng-fast input')); afterFast = true; }
        q = r;
      }
      const has = async re => (await btn(re).count()) > 0;
      let m2 = mode;
      if (m2 === 'mix') m2 = ['call', 'raise', 'fold', 'call'][Math.floor(Math.random() * 4)];
      if (m2 === 'fold' && await has(/^Fold/)) await tap(btn(/^Fold/));
      else if (m2 === 'allin' && await has(/^All-in/)) { tally.shove++; await tap(btn(/^All-in/)); }
      else if (m2 === 'raise' && await has(/^(Raise to|Bet)/) && q.S.street < 3) { const sz = p.locator('.hu .sng-raise .sng-size'); if (await sz.count()) await tap(sz.first()); await tap(btn(/^(Raise to|Bet)/)); }
      else await tap(btn(/^(Call|Check)/));
      await p.waitForTimeout(150);
    }
    q = await waitQ(q => q.kept >= no && q.S && q.S.done, 30000);
    if (!(q.kept >= no)) { check(false, `hand ${no} finished and kept (${JSON.stringify(q).slice(0, 300)})`); break; }
    const s = q.S, total = s.stack[0] + s.stack[1], depth = q.depth * 100;
    const ok = total === 2 * depth && s.net === s.stack[0] - depth && q.last.net === s.net && s.win[0] + s.win[1] === s.contrib[0] + s.contrib[1];
    const how = s.folded === 0 ? 'you fold' : s.folded === 1 ? 'they fold' : s.allinAt >= 0 ? `all-in (${['pre', 'flop', 'turn', 'river'][s.allinAt]}), showdown` : 'showdown';
    if (s.folded === 0) tally.iFold++; if (s.folded === 1) tally.theyFold++; if (s.sd) tally.sd++; if (s.allinAt >= 0 && (s.stack[0] === 0 || s.stack[1] === 0 || s.contrib[0] === depth || s.contrib[1] === depth)) { tally.allin++; if (s.sd) tally.allinSd++; }
    const ui = await p.evaluate(() => ({ res: (document.querySelector('.hu .sng-result') || {}).textContent || '', stacks: [...document.querySelectorAll('.hu .sng-stack')].map(e => +e.textContent), head: (document.querySelector('.hu .sng-head') || {}).textContent || '', opp: [...document.querySelectorAll('.hu .sng-seat:not(.me) .pk-card')].filter(e => !e.classList.contains('pk-back')).length }));
    const hm = ui.head.match(/([+−]?\d+(?:\.\d+)?) bb/), headBb = hm ? +hm[1].replace('−', '-') : NaN;
    const sumNet = await p.evaluate(() => HU._state().M.hands.reduce((a, x) => a + x.net, 0));
    console.log(`${ok ? 'ok  ' : 'FAIL'} hand ${no} (${mode}, ${s.btn === 0 ? 'you on the button' : 'you in the big blind'}): ${how}; pot ${s.contrib[0] + s.contrib[1]}, you ${s.net >= 0 ? '+' : ''}${s.net}; stacks ${s.stack} (sum ${total}); "${ui.res}"${s.sd ? `; their cards shown: ${ui.opp}` : ''}`);
    if (!ok) fails++;
    if (ui.stacks.join() !== s.stack.join() || Math.abs(headBb - sumNet / 100) > 0.051 || !ui.res || (s.sd && ui.opp !== 2)) check(false, `  on screen: stacks ${ui.stacks} (hand ${s.stack}), header ${headBb} bb (kept hands ${sumNet / 100}), result "${ui.res}"`);
    if (!shotRes && s.sd) { shotRes = true; await p.screenshot({ path: `${OUT}/${tag}-showdown.png` }); await wide('a showdown'); }
    // a reload between hands (once, after hand 3)
    if (k === 2) {
      const k0 = (await Q()).kept;   // (a hand can end without you: their fold on the button)
      await p.reload(); await ready(); await hide(); await p.waitForTimeout(600);
      const r = await waitQ(r => r.S && !r.S.done, 15000);
      tally.between = true;
      check(r.kept >= k0 && r.kept <= k0 + 1 && r.S.no === r.kept + 1, `a reload between hands: ${r.kept} hands kept (${k0} before it), hand ${r.S && r.S.no} dealt next`);
      if (!(await p.evaluate(() => document.querySelector('.hu .sng-fast input').checked))) { await tap(p.locator('.hu .sng-fast input')); afterFast = true; }
    } else {
      // the next hand: its button (or its own time)
      const nb = btn(/^Next hand/); if (await nb.count()) await tap(nb).catch(() => {});
    }
  }
  check(tally.sd > 0 && tally.iFold > 0 && tally.shove > 0, `played: ${tally.sd} showdowns, you folded ${tally.iFold}, they folded ${tally.theyFold}, you went all-in ${tally.shove} times; ${tally.allin} hands all-in and called (${tally.allinSd} to a showdown); mid-hand reload ${tally.mid ? 'done' : 'not reached'}`);
  if (!tally.theyFold) note('the opponent never folded in these hands');
  if (wideMine) check(true, 'your turn: nothing wider than the screen');
  check(!coverBad.length, `every turn (${turns}): board, pot and both seats on screen above the controls${coverBad.length ? ': ' + coverBad.slice(0, 5).join(' | ') : ''}`);
  check(!clipBad.length, `no control's text clipped${clipBad.length ? ': ' + [...new Set(clipBad)].slice(0, 4).join(' | ') : ''}`);
  check(touch ? kbdSeen === 0 : kbdSeen > 0, `the key hints: ${kbdSeen} of ${kbdAll} shown (${touch ? 'touch: hidden' : 'desktop: shown'})`);

  // 3. the match page, the players page
  const st = await Q();
  await p.goto(BASE + `#/hu/m/${st.id}`); await p.waitForTimeout(1000); await hide();
  const mp = await p.evaluate(() => ({ h2: (document.querySelector('.hu h2') || {}).textContent, score: (document.querySelector('.hu-score') || {}).textContent, stats: document.querySelectorAll('.hu-stats tr').length, hands: document.querySelectorAll('.hu-hands details').length, graph: !!document.querySelector('.hu svg path.hu-net') }));
  const kept = await p.evaluate(() => JSON.parse(localStorage.getItem('gt-hu')).matches[0].hands.length);
  check(mp.h2 && mp.stats > 3 && mp.hands === kept, `#/hu/m/<id>: "${mp.h2}", "${mp.score}", ${mp.stats - 1} stat rows, ${mp.hands} hands listed (${kept} kept), graph ${mp.graph ? 'drawn' : 'none'}`);
  const d1 = p.locator('.hu-hands details').first(); if (await d1.count()) { await tap(d1.locator('summary')); await p.waitForTimeout(300); note(`a hand opened: ${(await d1.innerText()).replace(/\s+/g, ' ').slice(0, 220)}`); }
  await wide('the match page'); await p.screenshot({ path: `${OUT}/${tag}-match.png`, fullPage: true });
  await p.goto(BASE + '#/hu/players'); await p.waitForTimeout(1000); await hide();
  const pp = await p.evaluate(() => [...document.querySelectorAll('.hu-player')].map(e => e.innerText.replace(/\s+/g, ' ').slice(0, 140)));
  check(pp.some(x => x.includes(`${kept} hands`)), `#/hu/players: ${pp.join(' | ')}`);
  await wide('the players page'); await p.screenshot({ path: `${OUT}/${tag}-players.png`, fullPage: true });
  await p.goto(BASE + '#/hu'); await p.waitForTimeout(1000); await hide();
  const back = await waitQ(q => q.S && !q.S.done && q.mine || q.next, 20000);
  check(back && back.id === st.id && back.kept >= kept && back.kept <= kept + 1, `back at #/hu: the same match goes on (${back && back.kept} hands, hand ${back && back.S && back.S.no})`);

  // 4. as before: the Sit & Go, the poker page
  await p.goto(BASE + '#/sng'); await p.waitForTimeout(1000); await hide();
  const sb = p.locator('.sng button.primary').first();
  check(await sb.count() > 0, `#/sng: the lobby (${await sb.count() ? await sb.innerText() : 'no start button'})`);
  if (await sb.count()) { await tap(sb); const t0 = Date.now(); let ok = false; while (Date.now() - t0 < 60000 && !(ok = await p.evaluate(() => { const s = SNG._state(); return !!(s.H && s.waiting); }))) await p.waitForTimeout(300);
    check(ok, `a Sit & Go starts and comes to your turn`);
    if (ok) { await p.waitForTimeout(500); const c = await p.evaluate(() => { const ctrl = document.querySelector('.sng .sng-ctrl'); if (!ctrl) return null; return { kbd: [...ctrl.querySelectorAll('kbd')].filter(k => getComputedStyle(k).display !== 'none').length, all: ctrl.querySelectorAll('kbd').length, clip: [...ctrl.querySelectorAll('button')].filter(x => x.scrollWidth > x.clientWidth + 1).map(x => x.textContent), btns: [...ctrl.querySelectorAll('button')].map(x => x.textContent.trim()).join(' | ') }; });
      check(c && (touch || !c.all ? c.kbd === 0 : c.kbd > 0) && !c.clip.length, `the Sit & Go's controls: ${c && c.btns}; key hints ${c && c.kbd}/${c && c.all} shown; clipped: ${c && c.clip.join('/') || 'none'}`);
      await wide('the Sit & Go'); await p.screenshot({ path: `${OUT}/${tag}-sng.png` }); } }
  await p.goto(BASE + '#/poker'); await p.waitForTimeout(1500); await hide();
  check((await p.evaluate(() => document.querySelector('#root').innerText.length)) > 100, `#/poker opens`);
  check(errs.length === 0, `no page errors (${errs.slice(0, 3).join(' | ')})`);
  await ctx.close();
}

(async () => {
  const b = await chromium.launch();
  const opps = (process.env.OPPS || 'Vex,Sunny').split(',');
  for (const [i, s] of SIZES.entries()) { try { await run(b, s, opps[i % opps.length]); } catch (e) { fails++; console.log(`FAIL ${s}: ${e.message.split('\n')[0]}`); } }
  await b.close();
  console.log(`hu-look: ${fails ? fails + ' failed' : 'all ok'}`);
  process.exit(fails ? 1 : 0);
})();
