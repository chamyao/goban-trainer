// Heads-up against a person (main 00cdcd48: hu.js v3, app.js v205, style.css v216), live pages, a local PeerJS server
// (npm i -g peer): the host at 1280 (Play tab → "Heads-up poker" → Host a game), the guest on an iPhone 13 joining from
// Open games; hands played by tapping on both sides through a fold, showdowns and an all-in; the chips counted on both
// sides after every hand (the guest's table the host's, mirrored); every message the guest's page gets, kept for the leak
// check (the host's cards only at a showdown, no board card before it's dealt); the guest's page on its turn (the table
// above the controls); a guest reload mid-hand; the host's reload mid-hand; the guest closing the page and coming back
// from the Play tab's resume list; the host's resume row; the history pages on both sides, mirrored.
// PLAYTEST_URL for the live site; HANDS (default 9). Shots: reports/hu-net/.
const root = require('child_process').execSync('npm root -g').toString().trim();
const { chromium, devices } = require(root + '/playwright');
const { ExpressPeerServer } = require(root + '/peer');
const express = require(root + '/peer/node_modules/express');
const path = require('path'), fs = require('fs');
const BASE = (process.env.PLAYTEST_URL || 'http://localhost:8765') + '/index.html';
const OUT = path.join(__dirname, '../../reports/hu-net'); fs.mkdirSync(OUT, { recursive: true });
const HANDS = +(process.env.HANDS || 9);
let fails = 0;
const check = (ok, w) => { if (!ok) fails++; console.log((ok ? 'ok   ' : 'FAIL ') + w); };
const note = w => console.log('NOTE ' + w);

(async () => {
  const app = express(), srv = app.listen(9124, '127.0.0.1'); app.use('/p', ExpressPeerServer(srv, { path: '/' }));
  const b = await chromium.launch({ args: ['--disable-features=WebRtcHideLocalIpsWithMdns'] });
  const errs = [];
  const dev = async (name, opts) => {
    const ctx = await b.newContext({ ...opts, serviceWorkers: 'block' });
    await ctx.route('**/script.google.com/**', r => r.fulfill({ status: 404, body: '' }));
    await ctx.addInitScript(n => { window.FRIEND_PEER_OPTS = { host: '127.0.0.1', port: 9124, path: '/p', secure: false, config: { iceServers: [] } };
      try { localStorage.setItem('gt-username', 'playtest-' + n); localStorage.setItem('gt-friend-name', n); } catch (e) {}
      // every message this page is sent, kept for the leak check
      window.__msgs = []; const hook = () => { try { if (window.__hooked || typeof WireLink === 'undefined') return; const o = WireLink.prototype.fire; WireLink.prototype.fire = function (ev, d) { if (ev === 'data') try { window.__msgs.push(JSON.parse(JSON.stringify(d))); } catch (e) {} return o.apply(this, arguments); }; window.__hooked = 1; } catch (e) {} };
      document.addEventListener('DOMContentLoaded', () => { hook(); setTimeout(hook, 300); setTimeout(hook, 1500); }); }, name);
    const mk = async () => { const p = await ctx.newPage(); p.setDefaultTimeout(20000); p.on('pageerror', e => { errs.push(`${name}: ${e.message}`); console.log('ERR', name, e.message); }); p.on('dialog', d => d.accept());
      p.on('console', c => { if (c.type() === 'error' && !/Failed to load resource|favicon|script\.google|^\[sync\]|peer|WebRTC|ICE/i.test(c.text())) { errs.push(`${name}: ${c.text()}`); console.log('CONSOLE', name, c.text().slice(0, 200)); } });
      const ev0 = p.evaluate.bind(p); p.evaluate = async (...x) => { for (let t = 0; ; t++) try { return await ev0(...x); } catch (e) { if (t < 8 && /context was destroyed|navigation|HU is not defined/i.test(e.message)) { await p.waitForTimeout(700); continue; } throw e; } };
      return p; };
    const p = await mk(); p.ctx = ctx; p.mk = mk; p.who = name; p.touch = !!opts.hasTouch; return p;
  };
  const hide = p => p.evaluate(() => { const m = document.getElementById('authModalBackdrop'); if (m) m.hidden = true; }).catch(() => {});
  const ready = async p => { for (let t = 0; t < 20; t++) { try { await p.waitForFunction(() => typeof HU !== 'undefined' && document.readyState === 'complete', null, { timeout: 5000 }); await p.waitForTimeout(400); return; } catch (e) { await p.waitForTimeout(500); } } };
  const tap = async (p, loc) => { if (p.touch) await loc.tap(); else await loc.click(); };
  const st = p => p.evaluate(() => { if (typeof HU === 'undefined') return null; const { M, S, waiting } = HU._state(); if (!M) return { noMatch: true };
    return { id: M.id, kept: M.hands.length, last: M.hands[M.hands.length - 1] || null, mine: !!(waiting && waiting.res && S && S.toAct === 0 && !S.done), friend: M.friend && { role: M.friend.role, name: M.friend.name, gid: M.friend.gid, code: M.friend.code },
      S: S && { no: S.no, done: S.done, street: S.street, stack: S.stack.slice(), contrib: S.contrib.slice(), bet: S.bet.slice(), win: S.win, net: S.net, sd: S.sd, folded: S.folded, board: S.board.slice(), hole0: S.hole[0] && S.hole[0].slice(), hole1: S.hole[1] && S.hole[1].slice(), acts: S.actions.length, btn: S.btn, toAct: S.toAct } }; }).catch(() => null);

  // ---- the host: the Play tab, Heads-up poker, Host a game
  const SWAP = !!process.env.HOST_PHONE, PHONE = { ...devices['iPhone 13'] }, DESK = { viewport: { width: 1280, height: 800 } };   // HOST_PHONE=1: the host on the phone, the guest at 1280
  const H = await dev('Hostie', SWAP ? PHONE : DESK), G = await dev('Gemma', SWAP ? DESK : PHONE);
  for (let t = 0; ; t++) try { await H.goto(BASE + '#/play', { waitUntil: 'load' }); break; } catch (e) { if (t > 1) throw e; await H.waitForTimeout(1500); }
  await ready(H); await hide(H);
  await H.evaluate(() => localStorage.removeItem('gt-hu')); await H.reload(); await ready(H); await hide(H);
  await H.selectOption('.friend-lobby select[name=kind]', 'hu');
  const shown = await H.evaluate(() => ['size', 'time', 'color'].map(n => { const e = document.querySelector(`.friend-lobby select[name=${n}]`); return `${n} ${e && getComputedStyle(e).display !== 'none' ? 'shown' : 'hidden'}`; }).join(', '));
  check(/size hidden, time hidden, color hidden/.test(shown), `the Play tab with "Heads-up poker": ${shown}`);
  await H.locator('.friend-lobby input.rec-field').fill('Hostie');
  await H.locator('.friend-lobby button.host-friend').click();
  await H.waitForFunction(() => /#\/hu\/join\/[a-z0-9]{6}$/.test((document.querySelector('.sng-link') || {}).value || ''), null, { timeout: 20000 }).catch(() => {});
  const link = await H.inputValue('.sng-link').catch(() => '');
  check(/#\/hu\/join\/[a-z0-9]{6}$/.test(link) && /#\/hu\/f\/[a-z0-9]{6}$/.test(H.url()), `hosting: the page ${H.url().replace(/^.*#/, '#')}, the link ${link.replace(/^.*#/, '#')}`);
  const code = link.slice(-6);
  await H.screenshot({ path: `${OUT}/host-waiting.png` });

  // ---- the guest: the Play tab's Open games
  await G.goto(BASE + '#/play'); await ready(G); await hide(G);
  await G.evaluate(() => localStorage.removeItem('gt-hu'));
  const row = G.locator('.friend-open .friend-game', { hasText: 'Heads-up poker' });
  for (let i = 0; i < 40 && !(await row.count()); i++) await G.waitForTimeout(500);
  const rowText = await row.count() ? (await row.first().innerText()).replace(/\s+/g, ' ') : '';
  check(/Hostie · Heads-up poker/.test(rowText), `the guest's Open games: "${rowText}"`);
  if (await row.count()) await tap(G, row.first()); else await G.goto(BASE + '#/hu/join/' + code);
  await G.waitForTimeout(500);
  check(G.url().endsWith('#/hu/join/' + code), `the row opens ${G.url().replace(/^.*#/, '#')}`);
  let hq = null, gq = null;
  for (let i = 0; i < 60; i++) { hq = await st(H); gq = await st(G); if (hq && hq.friend && hq.friend.gid && gq && gq.S) break; await H.waitForTimeout(500); }
  check(hq.friend.gid && hq.friend.name === 'Gemma' && gq.friend && gq.friend.name === 'Hostie' && gq.S, `joined: the host plays "${hq.friend.name}", the guest plays "${gq.friend && gq.friend.name}"; hand ${gq.S && gq.S.no} on the guest's page`);
  const hostRowGone = await H.evaluate(() => typeof FriendLobby === 'undefined' ? null : FriendLobby.games.some(g => g.kind === 'hu')).catch(() => null);
  await G.waitForTimeout(1500);
  const gOpen = await G.evaluate(c => FriendLobby.games.filter(g => g.code === c).length, code).catch(() => -1);
  check(gOpen === 0, `once joined, the match leaves Open games (${gOpen} listed)`);

  // ---- hands: who does what, by hand
  // h: the host, g: the guest; call (check/call), fold (fold when there's a bet, else check), allin, raise (a size, then the raise), callAll (call anything)
  const PLAN = [['call', 'call'], ['fold', 'fold'], ['allin', 'call'], ['call', 'raise'], ['fold', 'allin'], ['call', 'call'], ['raise', 'call'], ['call', 'fold'], ['allin', 'call'], ['call', 'call'], ['mix', 'mix']];
  const tally = { sd: 0, fold: 0, allinSd: 0, gCover: [], gTurns: 0, leaks: [] };
  const btn = (p, re) => p.locator('.hu .sng-ctrl button', { hasText: re }).first();
  const decide = async (p, mode, q) => {
    const has = async re => (await btn(p, re).count()) > 0;
    if (mode === 'mix') mode = ['call', 'raise', 'fold', 'call'][Math.floor(Math.random() * 4)];
    if (mode === 'fold' && await has(/^Fold/)) return tap(p, btn(p, /^Fold/));
    if (mode === 'allin' && await has(/^All-in/)) return tap(p, btn(p, /^All-in/));
    if (mode === 'raise' && await has(/^(Raise to|Bet)/) && !q.raised) { q.raised = true; const sz = p.locator('.hu .sng-raise .sng-size'); if (await sz.count()) await tap(p, sz.first()); return tap(p, btn(p, /^(Raise to|Bet)/)); }
    return tap(p, btn(p, /^(Call|Check)/));
  };
  const cover = p => p.evaluate(() => { const ctrl = document.querySelector('.hu .sng-ctrl'); if (!ctrl) return null; const cb = ctrl.getBoundingClientRect(), out = [];
    for (const [n, sel] of [['board', '.hu .sng-board'], ['pot', '.hu .sng-pot'], ['your seat', '.hu .sng-seat.me'], ['their seat', '.hu .sng-seat:not(.me)']]) { const e = document.querySelector(sel); if (!e) continue; const r = e.getBoundingClientRect(); if (r.top < -1 || r.bottom > cb.top + 1) out.push(`${n} ${Math.round(r.top)}–${Math.round(r.bottom)}`); }
    return { out, y: Math.round(scrollY), bar: Math.round(cb.top) }; });
  // the host's cards on the guest's screen, outside a showdown
  const gSees = () => G.evaluate(() => { const { S } = HU._state(); return { faces: [...document.querySelectorAll('.hu .sng-seat:not(.me) .pk-card')].filter(e => !e.classList.contains('pk-back')).length, sd: !!(S && S.done && S.sd) }; }).catch(() => null);
  let mids = { guest: false, host: false, away: false };

  for (let k = 0; k < HANDS; k++) {
    const [hm, gm] = PLAN[Math.min(k, PLAN.length - 1)];
    hq = null;
    for (let i = 0; i < 80; i++) { hq = await st(H); if (hq && hq.S && !hq.S.done && hq.S.no === hq.kept + 1) break; await H.waitForTimeout(250); }
    if (!hq || !hq.S || hq.S.done) { check(false, `hand ${k + 1} dealt on the host (${JSON.stringify(hq).slice(0, 200)})`); break; }
    const no = hq.S.no, ctl = { raised: false }, gctl = { raised: false };
    let gActs = 0, stall = 0;
    while (stall < 160) {
      hq = await st(H); gq = await st(G);
      if (hq && hq.kept >= no) break;
      const v = await gSees(); if (v && v.faces && !v.sd) tally.leaks.push(`hand ${no}: ${v.faces} of the host's cards face up on the guest's screen`);
      if (hq && hq.mine) { stall = 0;
        // the host's reload mid-hand (hand 6, the host's turn)
        if (k === 5 && !mids.host) { mids.host = true; const before = hq.S; await H.reload(); await ready(H); await hide(H);
          let r = null; for (let i = 0; i < 40; i++) { r = await st(H); if (r && r.mine) break; await H.waitForTimeout(250); }
          check(r && r.S && r.S.no === no && r.S.acts === before.acts && r.S.board.join() === before.board.join() && r.S.stack.join() === before.stack.join(), `the host's reload mid-hand (hand ${no}, street ${before.street}): the same hand back (${r && r.S ? `${r.S.acts} actions, stacks ${r.S.stack}` : 'none'}), the host's turn again`);
          let g2 = null; for (let i = 0; i < 60; i++) { g2 = await st(G); if (g2 && g2.S && g2.S.acts === before.acts && g2.S.no === no) break; await G.waitForTimeout(250); }
          const gStat = await G.evaluate(() => (document.querySelector('.hu .sng-head .sng-fast') || {}).textContent).catch(() => '');
          check(g2 && g2.S && g2.S.no === no, `  and the guest's page back on the same hand (${g2 && g2.S ? `hand ${g2.S.no}, ${g2.S.acts} actions` : 'none'}; "${gStat}")`);
          continue; }
        if (SWAP) { const c = await cover(H); tally.hTurns = (tally.hTurns || 0) + 1; if (c && c.out.length) (tally.hCover = tally.hCover || []).push(`hand ${no} street ${hq.S.street} (scroll ${c.y}, bar at ${c.bar}): ${c.out.join(', ')}`); }
        await decide(H, hm, ctl); await H.waitForTimeout(250); continue; }
      if (gq && gq.mine) { stall = 0; gActs++;
        if (!SWAP) { const c = await cover(G); tally.gTurns++; if (c && c.out.length) tally.gCover.push(`hand ${no} street ${gq.S.street} (scroll ${c.y}, bar at ${c.bar}): ${c.out.join(', ')}`); }
        if (tally.gTurns === 2 && !SWAP) await G.screenshot({ path: `${OUT}/guest-turn.png` });
        // the guest's reload mid-hand (hand 4, its second turn)
        if (k === 3 && gActs >= 2 && !mids.guest) { mids.guest = true; const before = gq.S; await G.reload(); await ready(G); await hide(G);
          let r = null; for (let i = 0; i < 60; i++) { r = await st(G); if (r && r.mine) break; await G.waitForTimeout(250); }
          check(r && r.S && r.S.no === no && r.S.acts === before.acts && r.S.hole0.join() === before.hole0.join() && r.S.board.join() === before.board.join() && r.S.stack.join() === before.stack.join(), `the guest's reload mid-hand (hand ${no}, street ${before.street}): the same hand, cards, board, stacks, its turn again (${r && r.S ? `${r.S.acts} actions, stacks ${r.S.stack}` : 'none'})`);
          const c = await cover(G); if (c && c.out.length) tally.gCover.push(`after the reload, hand ${no}: ${c.out.join(', ')} (scroll ${c.y}, bar at ${c.bar})`);
          continue; }
        // the guest closes the page (hand 7, its first turn) and comes back from the Play tab
        if (k === 6 && !mids.away) { mids.away = true; const before = gq.S; await G.close(); await H.waitForTimeout(3000);
          const hs = await H.evaluate(() => (document.querySelector('.hu .sng-head .sng-fast') || {}).textContent);
          check(/away|waits/i.test(hs), `the guest closes the page on its turn: the host's page says "${hs}"`);
          const G2 = await G.mk(); G2.ctx = G.ctx; G2.mk = G.mk; G2.who = G.who; G2.touch = G.touch; await G2.goto(BASE + '#/play'); await ready(G2); await hide(G2);
          const res = G2.locator('.friend-lobby .history-item', { hasText: 'Heads-up poker' }).filter({ hasText: 'Resume' });
          const rt = await res.count() ? (await res.first().innerText()).replace(/\s+/g, ' ') : '';
          check(/Resume vs Hostie · Heads-up poker/.test(rt) && /you joined/.test(rt), `the guest's Play tab: "${rt}"`);
          if (await res.count()) await tap(G2, res.first()); else await G2.goto(BASE + '#/hu/join/' + code);
          Object.assign(G, { _p: G2 }); for (const kk of ['evaluate', 'locator', 'screenshot', 'reload', 'url', 'waitForTimeout', 'goto', 'close', 'inputValue']) G[kk] = G2[kk].bind(G2);
          let r = null; for (let i = 0; i < 80; i++) { r = await st(G); if (r && r.mine) break; await G.waitForTimeout(250); }
          check(r && r.S && r.S.no === no && r.S.acts === before.acts && r.S.hole0.join() === before.hole0.join(), `  back from the resume row: hand ${r && r.S && r.S.no}, ${r && r.S && r.S.acts} actions, the same cards, its turn (${G.url().replace(/^.*#/, '#')})`);
          continue; }
        await decide(G, gm, gctl); await G.waitForTimeout(250); continue; }
      stall++; await H.waitForTimeout(150);
    }
    for (let i = 0; i < 40; i++) { hq = await st(H); gq = await st(G); if (hq && hq.kept >= no && gq && gq.kept >= no) break; await H.waitForTimeout(250); }
    const s = hq.S, gs = gq && gq.S, total = s.stack[0] + s.stack[1];
    const how = s.folded === 0 ? 'the host folds' : s.folded === 1 ? 'the guest folds' : s.stack[0] === 0 || s.stack[1] === 0 || s.contrib[0] === 10000 ? 'all-in, showdown' : 'showdown';
    if (s.folded >= 0) tally.fold++; if (s.sd) tally.sd++; if (s.sd && (s.contrib[0] === 10000 || s.contrib[1] === 10000)) tally.allinSd++;
    const gl = gq && gq.last;
    const ok = total === 20000 && hq.last.net === s.net && s.net === s.stack[0] - 10000 && gs && gs.done && gs.stack.join() === [s.stack[1], s.stack[0]].join() && gl && gl.no === no && gl.net === -s.net && gq.kept === hq.kept;
    const ui = await G.evaluate(() => ({ res: (document.querySelector('.hu .sng-result') || {}).textContent || '', head: (document.querySelector('.hu .sng-head') || {}).textContent || '' })).catch(() => ({}));
    console.log(`${ok ? 'ok  ' : 'FAIL'} hand ${no} (host ${hm}, guest ${gm}): ${how}; pot ${s.contrib[0] + s.contrib[1]}; host ${s.net >= 0 ? '+' : ''}${s.net}, stacks ${s.stack} (sum ${total}); the guest's page: stacks ${gs && gs.stack}, kept net ${gl && gl.net} (${gq && gq.kept} hands), "${ui.res}"`);
    if (!ok) fails++;
    if (gl && !gl.sd && (gl.d[2] !== -1 || gl.d[3] !== -1)) tally.leaks.push(`hand ${no}: the guest's record has the host's cards without a showdown`);
    // on to the next hand: the guest's Next hand, if it has one, else the host's
    const nb = btn(H, /^Next hand/); if (await nb.count()) await tap(H, nb).catch(() => {});
  }
  check(tally.sd > 0 && tally.fold > 0 && tally.allinSd > 0, `played: ${tally.sd} showdowns (${tally.allinSd} all-in), ${tally.fold} folds`);

  // ---- the leak check: every message the guest's page got
  const msgs = await G.evaluate(() => window.__msgs || []);
  let views = 0;
  for (const d of msgs) { if (!d || d.t !== 'view') continue; views++;
    const S = d.S;
    if (S && !(S.done && S.sd) && S.hole && S.hole[1]) tally.leaks.push(`view hand ${S.no} street ${S.street}: the host's cards ${S.hole[1]}`);
    if (S && (S.deck || S.boardAll)) tally.leaks.push(`view hand ${S.no}: the deck in the view`);
    if (S && !S.done && S.board.length !== (S.street ? S.street + 2 : 0)) tally.leaks.push(`view hand ${S.no} street ${S.street}: ${S.board.length} board cards`);
    if (d.hand && !d.hand.sd && (d.hand.d[2] !== -1 || d.hand.d[3] !== -1)) tally.leaks.push(`hand ${d.hand.no} record: the host's cards without a showdown`);
    if (d.hand && d.hand.d.slice(4).filter(c => c >= 0).length > 5) tally.leaks.push(`hand ${d.hand.no} record: too many board cards`); }
  check(views > 20 && !tally.leaks.length, `the guest's page: ${msgs.length} messages since its last load (${views} views), the host's cards only at a showdown, no board card early${tally.leaks.length ? ': ' + [...new Set(tally.leaks)].slice(0, 5).join(' | ') : ''}`);
  if (SWAP) check(!(tally.hCover || []).length, `the host's phone on its turn (${tally.hTurns} turns): board, pot and both seats above the controls${(tally.hCover || []).length ? ': ' + tally.hCover.slice(0, 4).join(' | ') : ''}`);
  else   check(!tally.gCover.length, `the guest's phone on its turn (${tally.gTurns} turns): board, pot and both seats above the controls${tally.gCover.length ? ': ' + tally.gCover.slice(0, 4).join(' | ') : ''}`);

  // ---- the host's resume row (its page left for the Play tab)
  await H.goto(BASE + '#/play'); await H.waitForTimeout(1500); await hide(H);
  const hr = H.locator('.friend-lobby .history-item', { hasText: 'Heads-up poker' }).filter({ hasText: 'Resume' });
  const hrt = await hr.count() ? (await hr.first().innerText()).replace(/\s+/g, ' ') : '';
  check(/Resume vs Gemma · Heads-up poker/.test(hrt) && /you host/.test(hrt), `the host's Play tab: "${hrt}"`);
  if (await hr.count()) { await hr.first().click(); await H.waitForTimeout(1500); }
  const back = await st(H);
  check(H.url().endsWith('#/hu/f/' + code) && back && back.S, `  its row opens ${H.url().replace(/^.*#/, '#')}: hand ${back && back.S && back.S.no}`);

  // ---- the history pages, mirrored
  const page = async p => { await p.goto(BASE + `#/hu/m/${(await st(p)).id}`); await p.waitForTimeout(1200); await hide(p);
    return p.evaluate(() => ({ h2: (document.querySelector('.hu h2') || {}).textContent, score: (document.querySelector('.hu-score') || {}).textContent, n: document.querySelectorAll('.hu-hands details').length,
      first: (() => { const d = document.querySelector('.hu-hands details:last-of-type'); if (!d) return ''; d.open = true; return d.innerText.replace(/\s+/g, ' ').slice(0, 260); })(),
      foldShown: [...document.querySelectorAll('.hu-hands details')].filter(d => !/vs/.test(d.querySelector('summary').textContent)).length })); };
  const hp = await page(H), gp = await page(G);
  const sc = t => { const m = (t || '').match(/^([+−]?\d+(?:\.\d+)?) bb/); return m ? +m[1].replace('−', '-') : NaN; };
  check(hp.n === gp.n && hp.n >= HANDS && Math.abs(sc(hp.score) + sc(gp.score)) < 0.051, `the history pages: the host's "${hp.h2}" ${hp.score} (${hp.n} hands), the guest's "${gp.h2}" ${gp.score} (${gp.n} hands)`);
  note(`the guest's first hand: ${gp.first}`);
  note(`the host's first hand: ${hp.first}`);
  await G.screenshot({ path: `${OUT}/guest-history.png`, fullPage: true }); await H.screenshot({ path: `${OUT}/host-history.png`, fullPage: true });
  for (const p of [H, G]) { await p.goto(BASE + '#/hu/players'); await p.waitForTimeout(1000); }
  const pl = async p => p.evaluate(() => [...document.querySelectorAll('.hu-player')].map(e => e.innerText.replace(/\s+/g, ' ').slice(0, 90)).join(' | '));
  const hpl = await pl(H), gpl = await pl(G);
  check(/Gemma/.test(hpl) && /Hostie/.test(gpl), `#/hu/players: the host's "${hpl}"; the guest's "${gpl}"`);
  const wide = await G.evaluate(() => document.documentElement.scrollWidth - innerWidth);
  if (!SWAP) check(wide <= 1, `the guest's pages fit the phone (${wide}px over)`);
  check(errs.length === 0, `no page errors (${errs.slice(0, 4).join(' | ')})`);
  await b.close(); srv.close();
  console.log(`hu-net-look: ${fails ? fails + ' failed' : 'all ok'}`);
  process.exit(fails ? 1 : 0);
})().catch(e => { console.log('FAIL', e.stack.split('\n').slice(0, 3).join(' ')); process.exit(1); });
