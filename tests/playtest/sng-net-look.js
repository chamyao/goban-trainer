// Sit & Go with friends (main ec670e55: sng-net.js v1, sng.js v15, app.js v201, style.css v213), live pages, against a
// local PeerJS server (npm i -g peer), the host and up to three friends in their own browsers:
// (d) two friends seated before the start, a third (f, a phone; g, by the relay) joining mid-hand: seated from the next
//     hand, never shown the bot's cards; (a) the chips counted all the while; (b) a friend closing the page on their
//     turn: the bot takes over at once, the hand goes on, the friend back in the same seat; (c) the 45 s: a check when
//     free, else a fold, and whether a clock shows; (e) the host busted while friends play on; leaks: every view a
//     friend gets, nobody else's cards before a showdown; bad input: an act out of turn, an impossible size, junk;
//     the hands kept, the host's and a friend's.
// PLAYTEST_URL for the live site. Shots: out/sng-net/. SKIP_TIMEOUT=1 skips the 45 s wait.
const root = require('child_process').execSync('npm root -g').toString().trim();
const { chromium, devices } = require(root + '/playwright');
const { ExpressPeerServer } = require(root + '/peer');
const express = require(root + '/peer/node_modules/express');
const path = require('path'), fs = require('fs');
const BASE = (process.env.PLAYTEST_URL || 'http://localhost:8765') + '/index.html';
const OUT = path.join(__dirname, 'out/sng-net');
let fails = 0;
const check = (ok, w) => { if (!ok) fails++; console.log((ok ? 'ok   ' : 'FAIL ') + w); };
const note = w => console.log('NOTE ' + w);

(async () => {
  fs.mkdirSync(OUT, { recursive: true });
  const app = express(), srv = app.listen(9124, '127.0.0.1'); app.use('/p', ExpressPeerServer(srv, { path: '/' }));
  const b = await chromium.launch({ args: ['--disable-features=WebRtcHideLocalIpsWithMdns'] });
  const errs = [];
  const dev = async (name, opts = {}, relay = false) => {
    const ctx = await b.newContext({ viewport: { width: 1280, height: 800 }, ...opts, serviceWorkers: 'block' });
    await ctx.route('**/script.google.com/**', r => r.fulfill({ status: 404, body: '' }));
    await ctx.addInitScript(([n, relay]) => { window.FRIEND_PEER_OPTS = { host: '127.0.0.1', port: 9124, path: '/p', secure: false, config: { iceServers: [] } }; if (relay) window.FRIEND_FORCE_RELAY = true;
      try { if (!localStorage.getItem('gt-username')) localStorage.setItem('gt-username', n); } catch (e) {}
      // every view this page is sent, kept for the leak check
      window.__views = []; const hook = () => { if (typeof SNG === 'undefined' || SNG.__hooked) return; const o = SNG.netView; SNG.netView = v => { try { window.__views.push(JSON.parse(JSON.stringify(v))); } catch (e) {} return o(v); }; SNG.__hooked = 1; };
      document.addEventListener('DOMContentLoaded', () => { hook(); setTimeout(hook, 500); setTimeout(hook, 2000); }); }, [name, relay]);
    const mk = async () => { const p = await ctx.newPage(); p.setDefaultTimeout(20000); p.on('pageerror', e => { errs.push(`${name}: ${e.message}`); console.log('ERR', name, e.message); }); p.on('dialog', d => d.accept()); return p; };
    const p = await mk(); p.ctx = ctx; p.mk = mk; p.who = name; return p;
  };
  const hide = p => p.evaluate(() => { const m = document.getElementById('authModalBackdrop'); if (m) m.hidden = true; }).catch(() => {});
  const ready = async p => { for (let t = 0; t < 20; t++) { try { await p.waitForFunction(() => typeof SNG !== 'undefined' && typeof SNGNet !== 'undefined', null, { timeout: 5000 }); await p.waitForTimeout(400); return; } catch (e) { await p.waitForTimeout(500); } } };
  const st = p => p.evaluate(() => { if (typeof SNG === 'undefined') return null; const s = SNG._state(), T = s.T, H = s.H; return T && { mode: s.MODE, me: s.ME, wait: !!s.waiting, hand: H ? H.no : null, result: !!(H && H.result), lobby: !!T.lobby, over: !!T.over, places: T.places, players: T.players.map(p => ({ name: p.name, stack: p.stack, who: p.who, gid: p.gid, pending: !!p.pending })), chips: T.players.reduce((a, p) => a + p.stack, 0) + (H && !H.result ? Object.values(H.contrib).reduce((a, x) => a + x, 0) : 0), street: H && H.street }; }).catch(() => null);
  // a person's simple play, on their own page: check if free, call if cheap, else fold
  const actIf = p => p.evaluate(() => { const s = SNG._state(); if (!s.waiting || !s.H) return false; const H = s.H, me = s.waiting.s; const cur = Math.max(...H.live.map(x => H.bet[x] || 0)), toCall = cur - (H.bet[me] || 0), stack = s.T.players[me].stack;
    s.waiting.res(toCall === 0 ? { a: 'x' } : toCall <= stack * 0.2 ? { a: 'c' } : { a: 'f' }); return true; }).catch(() => false);

  // ---- the host opens a table
  const H = await dev('Hostie');
  for (let t = 0; ; t++) try { await H.goto(BASE + '#/sng', { waitUntil: 'load' }); break; } catch (e) { if (t > 1) throw e; await H.waitForTimeout(1500); }
  await ready(H); await hide(H);
  await H.evaluate(() => localStorage.removeItem('gt-sng'));
  await H.locator('.sng-lobby button', { hasText: 'Play with friends' }).click();
  await H.waitForFunction(() => /#\/sng\/join\/[a-z0-9]{6}$/.test((document.querySelector('.sng-link') || {}).value || ''), null, { timeout: 20000 });
  const link = await H.inputValue('.sng-link');
  check(/#\/sng\/join\/[a-z0-9]{6}$/.test(link) && !/test=/.test(link), `hosting gives a link (${link.replace(/^.*#/, '#')}) and a Copy button (${await H.locator('.sng-lobby button', { hasText: 'Copy' }).count()})`);
  const joinUrl = BASE + '#' + link.split('#')[1];

  // ---- (d) two friends before the start
  const G1 = await dev('Gina'), G2 = await dev('Gus');
  for (const g of [G1, G2]) { await g.goto(joinUrl); await ready(g); await hide(g); }
  await H.waitForFunction(() => SNG._state().T.players.filter(p => p.who === 'remote').length === 2, null, { timeout: 20000 }).catch(() => {});
  let hs = await st(H);
  check(hs.players.filter(p => p.who === 'remote').map(p => p.name).sort().join() === 'Gina,Gus', `two friends seated before the start (${hs.players.map(p => `${p.name}${p.who === 'remote' ? '*' : ''}`).join(', ')})`);
  const g1s = await st(G1), g2s = await st(G2);
  check(g1s && g1s.mode === 'guest' && g1s.lobby && g2s && g2s.lobby, `the friends' pages: the lobby, "seated, waiting for the host" (${await G1.evaluate(() => (document.querySelector('.sng-lobby') || {}).innerText.replace(/\s+/g, ' ').slice(0, 80))})`);
  await H.screenshot({ path: path.join(OUT, 'host-lobby.png') });
  const seatOf = async g => (await st(g)).me;
  await H.locator('.sng-lobby button.primary', { hasText: 'Start the tournament' }).click();
  await H.evaluate(() => SNG._speed('fast'));

  // ---- play: a driver for every person; the chips sampled on the host; every friend view kept
  const people = [H, G1, G2];
  const chipBad = [];
  const drive = async (ms, stopWhen) => { const t0 = Date.now(); while (Date.now() - t0 < ms) { for (const p of people) if (!p.__paused && !p.isClosed()) await actIf(p); const s = await st(H); if (s && s.chips !== 9000 && !s.result) chipBad.push(`hand ${s.hand} ${s.street}: ${s.chips}`); if (stopWhen && await stopWhen(s)) return s; await H.waitForTimeout(150); } return st(H); };
  await drive(20000, s => s && s.hand >= 3);
  hs = await st(H);
  check(hs.hand >= 2, `the tournament under way with two friends (hand ${hs.hand})`);

  // ---- (a)+(f)+(g) a third friend, on a phone and by the relay, joins in the middle of a hand
  await drive(15000, s => s && s.hand && !s.result && s.street === 'flop');
  const before = await st(H);
  const G3 = await dev('Gemma', { ...devices['iPhone 13'] }, true); people.push(G3);
  await G3.goto(joinUrl); await ready(G3); await hide(G3);
  await H.waitForFunction(() => SNG._state().T.players.some(p => p.pending || (p.who === 'remote' && p.name === 'Gemma')), null, { timeout: 25000 }).catch(() => {});
  const mid = await st(H);
  const g3seat = mid.players.findIndex(p => p.name === 'Gemma' || p.pending);
  check(mid.hand === before.hand && mid.players[g3seat] && (mid.players[g3seat].pending || mid.result), `a third friend (a phone, by the relay) joins during hand ${before.hand}: ${mid.players[g3seat] && mid.players[g3seat].pending ? 'waiting for the next hand' : 'seated (the hand had ended)'} in seat ${g3seat}`);
  await drive(30000, s => s && s.hand > before.hand && s.players[g3seat] && s.players[g3seat].who === 'remote');
  const seated = await st(H);
  check(seated.players[g3seat].who === 'remote' && seated.players[g3seat].name === 'Gemma', `seated from the next hand (hand ${seated.hand}, seat ${g3seat}, that seat's ${seated.players[g3seat].stack} chips)`);
  // the phone guest: their seat at the bottom, the bar on their turn, nothing under it
  await drive(40000, async () => (await st(G3) || {}).wait);
  const ph = await G3.evaluate(() => { const me = document.querySelector('.sng-seat.me'), ctrl = document.querySelector('.sng-ctrl'), r = e => e && e.getBoundingClientRect(); const m = r(me), c = r(ctrl);
    const hidden = [...document.querySelectorAll('.sng-seat .sng-name, .sng-seat .sng-stack, .sng-pot')].filter(e => { const q = e.getBoundingClientRect(); return c && q.bottom > c.top + 2 && q.top < c.bottom - 2 && q.right > c.left && q.left < c.right; }).length;
    return { meTop: me && me.style.top, ctrl: c && { top: Math.round(c.top), bottom: Math.round(c.bottom) }, vh: innerHeight, btns: [...document.querySelectorAll('.sng-ctrl button')].map(b => Math.round(b.getBoundingClientRect().height)), hidden, wait: !!SNG._state().waiting }; });
  if (ph.wait) { const pc = await G3.evaluate(() => [...document.querySelectorAll('.sng-clock')].map(e => { const q = e.getBoundingClientRect(); return { t: e.textContent.trim(), vis: q.width > 0 && q.bottom > 0 && q.top < innerHeight }; }));
    check(pc.some(c => c.vis && /\d/.test(c.t)), `the phone friend sees the clock on their turn (${pc.map(c => `${c.t}${c.vis ? '' : ' (hidden)'}`).join(', ') || 'none'})`); }
  if (ph.wait) check(ph.meTop === '92%' && ph.ctrl && ph.ctrl.bottom <= ph.vh + 1 && ph.btns.every(h => h >= 44) && !ph.hidden, `the phone friend: their seat at the bottom (${ph.meTop}), the bar in view (${ph.ctrl && `${ph.ctrl.top}–${ph.ctrl.bottom}`} of ${ph.vh}), buttons ${ph.btns.join('/')} px, ${ph.hidden} things under it`);
  else note('the phone friend had no turn in 40 s');
  await G3.screenshot({ path: path.join(OUT, 'guest-phone.png') });

  // ---- bad input from a friend: out of turn, an impossible size, junk; the host carries on
  const badBefore = await st(H);
  await G1.evaluate(() => { const L = SNGNet.guest.link; L.send({ t: 'act', no: 1, ch: { a: 'r', to: 1e12 } }); L.send({ t: 'act', ch: { a: 'zz' } }); L.send({ t: 'act', ch: null }); L.send('junk'); L.send({ t: 'view', v: {} }); });
  await H.waitForTimeout(800);
  const badAfter = await drive(8000);
  check(badAfter && badAfter.chips === 9000 && badAfter.hand > badBefore.hand && !errs.some(e => e.startsWith('Hostie')), `junk and out-of-turn acts from a friend: the host carries on (hand ${badBefore.hand} → ${badAfter.hand}, chips ${badAfter.chips}, no errors)`);
  // an impossible size on their own turn: clamped (all-in at most)
  await drive(40000, async () => (await st(G2) || {}).wait);
  if ((await st(G2) || {}).wait) {
    const g2seat = await seatOf(G2);
    const n0 = await H.evaluate(() => SNG._state().H.actions.length);
    await G2.evaluate(() => SNGNet.guest.act(SNG._state().H.no, { a: 'r', to: 1e12 }));
    await H.waitForTimeout(1200);
    const a = await H.evaluate(([n0, s]) => SNG._state().H && SNG._state().H.actions.slice(n0).find(x => x.s === s), [n0, g2seat]);
    check(a && (a.allin || a.a === 'c'), `a raise "to 10¹²" on a friend's turn: ${a ? `${a.a} to ${a.to}${a.allin ? ' (all-in)' : ''}` : 'nothing'} — clamped to the stack`);
  }

  const spoofCheck = async () => {
  // a second "join" over a friend's link, with another id (one browser asking for a second seat)
  const Gs = people.find(p => p !== H && !p.isClosed() && p.who === 'Gus');
  const hNow = await st(H);
  if (Gs && hNow && !hNow.over && !hNow.places[0]) {
    const sOrig = await seatOf(Gs);
    await Gs.evaluate(() => SNGNet.guest.link.send({ t: 'join', id: 'spoofspoofspoof', name: 'Spoof' }));
    await H.waitForTimeout(1500);
    const sp = await H.evaluate(() => SNG._state().T.players.map((p, i) => ({ i, name: p.name, who: p.who, gid: p.gid, pending: p.pending && p.pending.name })));
    const spoofSeat = sp.find(p => p.gid === 'spoofspoofspoof' || p.pending === 'Spoof');
    note(`a second join over Gus's link (id "spoofspoofspoof"): ${spoofSeat ? `took seat ${spoofSeat.i} (${spoofSeat.who === 'remote' ? 'seated' : 'from the next hand'})` : 'refused'}; Gus's own seat ${sOrig}: ${sp[sOrig].who}, gid ${sp[sOrig].gid}`);
    check(!spoofSeat, `one link, one seat: a second "join" with another id over the same link doesn't take another seat (${spoofSeat ? `it took seat ${spoofSeat.i}` : 'refused'})`);
    if (!spoofSeat) {   // and Gus's own seat still answers him: his next decision, made at once
      await drive(60000, async () => (await st(Gs) || {}).wait);
      if ((await st(Gs) || {}).wait) { const n0 = await H.evaluate(() => SNG._state().H.actions.length), t0 = Date.now(); await actIf(Gs);
        let ms = null; for (let i = 0; i < 40; i++) { const a = await H.evaluate(([n0, s]) => SNG._state().H && SNG._state().H.actions.slice(n0).find(x => x.s === s), [n0, sOrig]); if (a) { ms = Date.now() - t0; break; } await H.waitForTimeout(250); }
        check(ms != null && ms < 5000, `after the refused join, Gus's own seat still answers his page (his decision in ${ms != null ? (ms / 1000).toFixed(1) + ' s' : '—'})`); }
    }
    // and Gus's own seat, its link now filed under the new id: does it still answer? time his next decision
    if (spoofSeat) {
      await drive(30000, s => s && s.players[spoofSeat.i] && s.players[spoofSeat.i].who === 'remote');
      const t0 = Date.now(); let waited = null;
      while (Date.now() - t0 < 70000) { for (const p of people) if (!p.isClosed() && p !== Gs) await actIf(p); await actIf(Gs);
        const w = await H.evaluate(s => { const x = SNG._state(); return x.H && x.H.actions.length; }, sOrig); const rw = await H.evaluate(s => { try { return document.querySelector('.sng-seat.acting .sng-name').textContent; } catch (e) { return ''; } });
        if (rw && rw.startsWith('Gus')) { const t1 = Date.now(); while (Date.now() - t1 < 50000) { const still = await H.evaluate(() => { try { return document.querySelector('.sng-seat.acting .sng-name').textContent; } catch (e) { return ''; } }); if (!still.startsWith('Gus')) break; await actIf(Gs); await H.waitForTimeout(300); } waited = Date.now() - t1; break; }
        await H.waitForTimeout(300); }
      note(`then Gus's own seat, acting while his page answers: it took ${waited != null ? (waited / 1000).toFixed(1) + ' s' : '—'} (45 s means his link no longer answers for it: an orphaned seat that times out every turn)`);
      await Gs.close();
      await H.waitForTimeout(2000);
      const after = await H.evaluate(s => { const p = SNG._state().T.players[s]; return { who: p.who, gid: p.gid, name: p.name }; }, sOrig);
      check(after.who === 'bot', `Gus closes his page: his seat back to its bot (${after.who}${after.gid ? ', still filed under ' + after.gid : ''})`);
    }
  }

  };
  if (process.env.SPOOF_EARLY) { await spoofCheck(); console.log(fails ? `sng-net-look: ${fails} failed` : 'sng-net-look: all ok'); await b.close(); srv.close(); process.exit(fails ? 1 : 0); }

  // ---- (b) a friend closing the page on their turn: the bot at once; back in the same seat
  await drive(60000, async () => (await st(G1) || {}).wait);
  if ((await st(G1) || {}).wait) {
    const s1 = await seatOf(G1), hand = (await st(H)).hand, n0 = await H.evaluate(() => SNG._state().H.actions.length), t0 = Date.now();
    G1.__paused = true; await G1.close();
    // (up to 60 s: how long the host takes to notice)
    let took = null; for (let i = 0; i < 240; i++) { const a = await H.evaluate(([n0, s]) => SNG._state().H && SNG._state().H.actions.slice(n0).find(x => x.s === s), [n0, s1]); if (a) { took = { a, ms: Date.now() - t0 }; break; } await H.waitForTimeout(250); }
    const after = await st(H);
    check(took && took.ms < 16000 && after.players[s1].who === 'bot', `a friend closes the page on their turn (hand ${hand}): the bot plays it in ${took ? (took.ms / 1000).toFixed(1) + ' s' : '—'} (${took ? took.a.a : '—'}), the seat a bot's meanwhile (${after.players[s1].who}, "${after.players[s1].name}")`);
    await drive(10000);
    // her hands, kept on her browser though she left mid-tournament (a page of the same browser, not at the table)
    const peek = await G1.mk(); await peek.goto(BASE + '#/'); await peek.waitForTimeout(1500);
    const kept = await peek.evaluate(() => { const s = JSON.parse(localStorage.getItem('gt-sng') || '{"done":[]}'); const t = s.done[0]; return t ? { hands: t.hands.length, place: t.place, friends: !!t.friends } : null; });
    await peek.close();
    check(kept && kept.hands > 0, `she left mid-tournament: her hands kept on her browser (${kept ? `${kept.hands} hands, place ${kept.place === null ? 'null ("left before the end")' : kept.place}` : 'nothing'})`);
    const G1b = await G1.mk(); G1b.who = 'Gina'; people[people.indexOf(G1)] = G1b;
    await G1b.goto(joinUrl); await ready(G1b); await hide(G1b);
    await H.waitForFunction(s => SNG._state().T.players[s].name === 'Gina' && (SNG._state().T.players[s].who === 'remote' || SNG._state().T.players[s].pending), s1, { timeout: 25000 }).catch(() => {});
    const back = await st(H);
    check(back.players[s1].name === 'Gina', `she reopens the link: the same seat (${s1}: ${back.players[s1].name}, ${back.players[s1].who === 'remote' ? 'seated' : back.players[s1].pending ? 'from the next hand' : back.players[s1].who})`);
  } else note('Gina had no turn in 60 s');

  // ---- (c) the 45 s: a friend who doesn't answer
  if (!process.env.SKIP_TIMEOUT) {
    const Gx = people.find(p => p.who === 'Gus');
    await drive(60000, async () => (await st(Gx) || {}).wait);
    if ((await st(Gx) || {}).wait) {
      Gx.__paused = true;
      const sx = await seatOf(Gx), n0 = await H.evaluate(() => SNG._state().H.actions.length), t0 = Date.now();
      const toCall = await H.evaluate(s => { const H = SNG._state().H; return Math.max(...H.live.map(x => H.bet[x] || 0)) - (H.bet[s] || 0); }, sx);
      const clk = p => p.evaluate(() => [...document.querySelectorAll('.sng-clock')].map(e => e.textContent.trim()));
      const ch0 = await clk(H), cg0 = await clk(Gx); await H.waitForTimeout(3000); const ch1 = await clk(H), cg1 = await clk(Gx);
      const num = a => a.map(t => parseInt(t)).filter(n => !isNaN(n));
      const clockHost = num(ch0).length && num(ch1).length && Math.min(...num(ch1)) < Math.min(...num(ch0)), clockGuest = num(cg0).length && num(cg1).length && Math.min(...num(cg1)) < Math.min(...num(cg0));
      let got = null; while (Date.now() - t0 < 60000) { for (const p of people) if (p !== Gx && !p.isClosed()) await actIf(p); const a = await H.evaluate(([n0, s]) => SNG._state().H && SNG._state().H.actions.slice(n0).find(x => x.s === s), [n0, sx]); if (a) { got = { a, ms: Date.now() - t0 }; break; } await H.waitForTimeout(400); }
      check(got && got.ms >= 43000 && got.ms <= 50000 && got.a.a === (toCall ? 'f' : 'x'), `a friend who doesn't answer: after ${got ? (got.ms / 1000).toFixed(1) : '—'} s, ${got ? got.a.a : '—'} (${toCall ? `${toCall} to call: a fold` : 'free: a check'})`);
      check(clockHost && clockGuest, `the 45 s clock shown and counting, on the host (${ch0.join('/')} → ${ch1.join('/')}) and the friend (${cg0.join('/')} → ${cg1.join('/')})`);
      Gx.__paused = false;
    }
  }

  // ---- leaks: every view each friend got
  const leaks = [];
  for (const g of people.filter(p => p !== H && !p.isClosed())) {
    const views = await g.evaluate(() => window.__views || []);
    for (const v of views) { if (!v.H) continue; const keys = Object.keys(v.H.hole || {}).map(Number); if (keys.some(k => k !== v.me)) leaks.push(`${g.who}: hand ${v.H.no} holds ${keys.join(',')}'s cards`);
      if (!v.H.result && Object.keys(v.H.shown || {}).length) leaks.push(`${g.who}: hand ${v.H.no} shown before the end`);
      if (JSON.stringify(v).includes('"deck"')) leaks.push(`${g.who}: the deck sent`); }
    note(`${g.who}: ${views.length} views received`);
  }
  check(!leaks.length, `no friend was sent anyone else's cards before a showdown, nor the deck (${leaks.length ? leaks.slice(0, 4).join('; ') : 'clean'})`);
  check(!chipBad.length, `the chips 9000 at every sample on the host (${chipBad.length ? chipBad.slice(0, 3).join('; ') : 'all'})`);

  // ---- (e) the host busted while friends play on: the host's chips to a bot between hands (kept at 9000), then folds
  await drive(30000, s => s && s.result);
  const alive = await H.evaluate(() => SNG._state().T.players.filter(p => p.who === 'remote' && p.stack > 0).map(p => p.name));
  check(alive.length > 0, `before the host's bust a friend still has chips (${alive.join(', ') || 'none'})`);
  await H.evaluate(() => { const T = SNG._state().T, me = T.players[0], b = T.players.findIndex((p, i) => i && p.who === 'remote' && p.stack > 0); if (b > 0 && me.stack > 30) { T.players[b].stack += me.stack - 30; me.stack = 30; } });   // (to a friend: they're the ones who play on)
  const hostFold = p => p.evaluate(() => { const s = SNG._state(); if (s.waiting && s.MODE === 'host') s.waiting.res({ a: 'f' }); }).catch(() => {});
  let bust = null; const t1 = Date.now();
  while (Date.now() - t1 < 90000) { await hostFold(H); for (const p of people) if (p !== H && !p.isClosed() && !p.__paused) await actIf(p); const s = await st(H); if (s && s.places && s.places[0]) { bust = s; break; } await H.waitForTimeout(200); }
  check(!!bust, `the host busts (${bust ? `place ${bust.places[0]}` : 'not in 90 s'})`);
  if (bust) {
    // (a friend who still has chips: one who's out sees no new hands)
    const holders = await H.evaluate(() => SNG._state().T.players.map(p => p.who === 'remote' && p.stack > 0 ? p.name : null).filter(Boolean));
    const g = people.find(p => p !== H && !p.isClosed() && holders.includes(p.who)) || people.find(p => p !== H && !p.isClosed());
    const h0 = (await st(g)).hand; await drive(20000); const h1 = (await st(g)).hand;
    const hostView = await H.evaluate(() => ({ over: !!document.querySelector('.sng-over'), table: !!document.querySelector('.sng-table'), txt: (document.querySelector('.sng-over') || {}).innerText || '', cur: !!JSON.parse(localStorage.getItem('gt-sng')).cur }));
    check(h1 > h0, `after the host's bust the friends play on (${g.who}: hand ${h0} → ${h1})`);
    const firsts = (hostView.txt.match(/1st /g) || []).length;
    check(firsts <= 1 && (/still playing/i.test(hostView.txt) || !hostView.over), `the host's list after the bust: only the placed, then who's still playing ("${hostView.txt.replace(/\s+/g, ' ').slice(0, 120)}")`);
    check(hostView.cur, `a tournament to resume kept while friends play on (st.cur: ${hostView.cur ? 'yes' : 'no'})`);
    await H.screenshot({ path: path.join(OUT, 'host-busted.png') });
    // and if the host reloads now?
    await H.reload(); await ready(H); await hide(H); await H.waitForTimeout(3000);
    const g2 = (await st(g)).hand; let g3 = g2; const tr = Date.now();
    while (Date.now() - tr < 45000) { for (const p of people) if (!p.isClosed() && !p.__paused) await actIf(p); g3 = (await st(g) || {}).hand || g3; if (g3 > g2) break; await H.waitForTimeout(500); }
    for (let i = 0; i < 12; i++) { for (const p of people) if (!p.isClosed() && !p.__paused) await actIf(p); note('host after reload: ' + await H.evaluate(() => { const s = SNG._state(), T = s.T, Hh = s.H; return JSON.stringify({ handNo: T && T.handNo, H: Hh && { no: Hh.no, street: Hh.street, acts: Hh.actions.length, result: !!Hh.result, last: Hh.actions.slice(-2) }, waiting: !!s.waiting, players: T && T.players.map(p => `${p.name}:${p.who}${p.gid ? '+' : ''}${p.pending ? 'P' : ''}:${p.stack}`), acting: (document.querySelector('.sng-seat.acting .sng-name') || {}).textContent, clock: (document.querySelector('.sng-clock') || {}).textContent, places: T && T.places }); }).catch(e => e.message)); await H.waitForTimeout(5000); }
    note(`the friends' table back ${g3 > g2 ? `after ${((Date.now() - tr) / 1000).toFixed(1)} s` : 'not within 45 s'}; the host's page: ${await H.evaluate(() => { const s = SNG._state(); return `${s.MODE}, ${s.T ? (s.T.players.filter(p => p.who === 'remote').length + ' friends seated') : 'no table'}`; })}`);
    const code2 = await H.evaluate(() => SNGNet.host.code).catch(() => null);
    check(g3 > g2, `the busted host reloads: the friends play on (${g.who}: hand ${g2} → ${g3}; the code ${code2 && joinUrl.endsWith(code2) ? 'the same' : `now ${code2}`})`);
  }

  if (!process.env.SPOOF_EARLY) await spoofCheck();

  // ---- the hands kept: the host's, and a friend's
  const hostDone = await H.evaluate(() => { const s = JSON.parse(localStorage.getItem('gt-sng')); return { done: s.done.length, hands: s.done[0] ? s.done[0].hands.length : 0, friends: s.done[0] ? s.done[0].players.map(p => p.name) : [] }; });
  check(hostDone.done >= 1 && hostDone.hands > 0, `the host's history: the tournament kept with ${hostDone.hands} hands (players ${hostDone.friends.join(', ')})`);
  for (const g of people.filter(p => p !== H && !p.isClosed())) {
    const gd = await g.evaluate(() => { const s = JSON.parse(localStorage.getItem('gt-sng') || '{"done":[]}'); return { done: s.done.length, hands: s.done[0] ? s.done[0].hands.length : 0, place: s.done[0] && s.done[0].place }; });
    note(`${g.who}'s own history: ${gd.done ? `a tournament, place ${gd.place}, ${gd.hands} of their hands` : 'nothing yet (kept when their place is known)'}`);
  }
  check(!errs.length, `no page errors (${errs.length}${errs.length ? ': ' + errs[0].slice(0, 160) : ''})`);
  await b.close(); srv.close();
  console.log(fails ? `sng-net-look: ${fails} failed` : 'sng-net-look: all ok');
  process.exit(fails ? 1 : 0);
})().catch(e => { console.log('FAIL ' + (e.stack || e.message).split('\n').slice(0, 3).join(' | ')); process.exit(1); });
