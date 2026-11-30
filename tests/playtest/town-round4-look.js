// Baduk Society, the Critic's round 4 (main fa1bd2e5, town.js v28), live, at 1280 and on a phone:
// - the opener: the challengers' first line as a talk card (.pt-say.pt-opener, a face and a name) for the first moves,
//   clear of the board, gone once the game is under way; the partner's bubble (.pt-bubble) still only theirs;
// - "Opponent's move." no longer said in a town game (P.quietTurn);
// - a hopeless game: late (90 moves or more) and once the opponents' own reading is sure for four of their turns, your
//   partner offers to call it (.pt-say.pt-offer, "Call it" / "Keep playing"), once a game. The opponents' sureness is
//   made so here: townPolicy's value set to 0.95 (the game's own trigger, timing and card are what's tested) on a
//   19x19 board with 92 quiet stones. "Call it": a resignation after 90 moves, a played-out loss (+2 coins, no bond,
//   the losing streak counted, a gift allowed again); "Keep playing": the card goes and doesn't come back;
// - the new gifts: "Tickets to a pro title match" +4 bond for 60 coins, "A kaya board" +6 bond for 120, one gift a
//   game played;
// - the places' names capitalised (Riverside Park, Skate Park, Office Plaza, Go Club, Corner Shop, Society Hall).
// PLAYTEST_URL for the live site; PLAYTEST_SIZES (default 1280x800, iPhone 13). Shots: out/town-round4/.
const { chromium, devices } = require(require('child_process').execSync('npm root -g').toString().trim() + '/playwright');
const path = require('path'), fs = require('fs');
const BASE = (process.env.PLAYTEST_URL || 'http://localhost:8765') + '/index.html';
const SIZES = (process.env.SIZES || process.env.PLAYTEST_SIZES || '1280x800,iPhone 13').split(',').map(s => s.trim());
const OUT = path.join(__dirname, 'out/town-round4');
let fails = 0;
const check = (ok, w) => { if (!ok) fails++; console.log((ok ? 'ok   ' : 'FAIL ') + w); };
const note = w => console.log('NOTE ' + w);
const save = (beat, extra = {}) => ({ name: 'Tester', coins: 300, partner: 'hana', partners: { hana: { bond: 2, seen: 9 } }, won: Object.keys(beat).length, beat, wonWith: { hana: 1 }, goals: GOALS, game: null, played: 3, ...extra });   // (the board's goals already claimed: their pay would blur the coins measured here)
const GOALS = { first: 1, three: 1, all: 1, rival: 1, bond: 1, trio: 1, champ: 1 };
// 92 quiet stones on 19x19, Black and White in turn: points on even rows and columns never touch
const QUIET92 = (() => { const pts = []; for (let r = 0; r < 19; r += 2) for (let c = 0; c < 19; c += 2) pts.push([c, r]); return pts.slice(0, 92); })();

async function run(b, size) {
  const m = size.match(/^(\d+)x(\d+)$/), opts = m ? { viewport: { width: +m[1], height: +m[2] } } : { ...devices[size] }, touch = !!opts.hasTouch;
  const ctx = await b.newContext({ ...opts, serviceWorkers: 'block' }), p = await ctx.newPage(), tag = size.replace(/\s+/g, '').toLowerCase();
  p.setDefaultTimeout(10000);
  const errs = [];
  p.on('pageerror', e => { errs.push(e.message); console.log('ERR', e.message); });
  await p.route('**/script.google.com/**', r => r.fulfill({ status: 404, body: '' }));
  const tap = async loc => { if (touch) await loc.tap(); else await loc.click(); };
  for (let t = 0; ; t++) try { await p.goto(BASE + '#/town', { waitUntil: 'load' }); await p.waitForTimeout(1500); break; } catch (e) { if (t > 1) throw e; await p.waitForTimeout(1500); }
  console.log(`--- ${size} (${await p.evaluate(() => innerWidth)}px)`);
  const go = async (st, hash) => { await p.evaluate(s => { localStorage.setItem('gt-town', JSON.stringify(s)); localStorage.setItem('gt-username', 'playtest-town'); }, st); await p.goto(BASE + '#/play'); await p.waitForTimeout(150); await p.goto(BASE + hash); await p.waitForTimeout(1200);
    await p.evaluate(() => { const m = document.getElementById('authModalBackdrop'); if (m) m.hidden = true; }); };
  const r = 'const r = e => { if (!e) return null; const q = e.getBoundingClientRect(); return { x: q.left, y: q.top, r: q.right, b: q.bottom, w: q.width, h: q.height }; };';
  const ov = (a, c) => a && c ? Math.max(0, Math.min(a.r, c.r) - Math.max(a.x, c.x)) * Math.max(0, Math.min(a.b, c.b) - Math.max(a.y, c.y)) : 0;
  const st0 = () => p.evaluate(() => { const g = TownPlay.game; return { n: g.S.moves.length, my: g.myTurn, phase: g.phase }; });
  const myMove = () => p.evaluate(() => { const g = TownPlay.game; for (let r2 = 1; r2 < 19; r2 += 2) for (let c = 1; c < 19; c += 2) if (g.legal(c, r2)) return TownPlay.move(c, r2); });

  // 1. the places' names
  await go(save({ kids: 1, rivals: 1, office: 1, club: 1 }), '#/town');
  const names = await p.evaluate(() => [...document.querySelectorAll('.pt-sign .pt-pin-tag b, .pt-pin .pt-pin-tag b')].map(e => e.textContent));
  const want = ['Riverside Park', 'Skate Park', 'Office Plaza', 'Go Club', 'Corner Shop', 'Society Hall'];
  check(want.every(n => names.includes(n)), `the places' names capitalised (${names.join(', ')})`);
  await go(save({ kids: 1 }), '#/town/skate');
  const crumbs = await p.evaluate(() => (document.querySelector('#crumbs, .crumbs') || {}).textContent || '');
  check(/Skate Park/.test(crumbs), `the crumbs: "${crumbs}"`);

  // 2. the opener card, the partner's bubble, no "Opponent's move."
  await go(save({ kids: 1, rivals: 1 }), '#/town/plaza');
  await p.evaluate(() => TownPlay.start('office')); await p.waitForTimeout(1500);
  await p.evaluate(() => { const m = document.getElementById('authModalBackdrop'); if (m) m.hidden = true; });
  const op = await p.evaluate(new Function(`${r} const e = document.querySelector('.pt-say.pt-opener'), svg = document.querySelector('#root .board-card svg'); if (e) e.scrollIntoView({ block: 'center' });
    return { shown: !!e && e.getBoundingClientRect().height > 0, text: e ? e.innerText.replace(/\\s+/g, ' ') : '', face: !!(e && (e.querySelector('img') || {}).naturalWidth), box: r(e), board: r(svg), bubble: !!document.querySelector('.pt-bubble') };`));
  check(op.shown && /^(Mr\. Park|Ms\. Ito): "/.test(op.text) && op.face, `the opener as a talk card: "${op.text}"${op.face ? ', with a face' : ', no face'}`);
  check(!ov(op.box, op.board), `the opener card clear of the board (${Math.round(ov(op.box, op.board))} px²)`);
  check(!op.bubble, 'no partner bubble at the start (the bubble is only the partner\'s line)');
  await p.screenshot({ path: path.join(OUT, `${tag}-opener.png`) });
  let opponentsMove = false, openerGone = null;
  for (let round = 0; round < 2; round++) {
    let q = await st0(); for (let i = 0; i < 100 && !q.my; i++) { await p.waitForTimeout(150); q = await st0(); }
    await myMove();
    for (let i = 0; i < 150; i++) { await p.waitForTimeout(120); const s = await p.evaluate(() => ({ my: TownPlay.game.myTurn, n: TownPlay.game.S.moves.length, txt: (document.querySelector('.pt-play') || document.body).innerText, op: !!document.querySelector('.pt-say.pt-opener') }));
      if (/Opponent's move\./.test(s.txt)) opponentsMove = true; if (!s.op && openerGone == null) openerGone = s.n; if (s.my) break; }
  }
  check(!opponentsMove, 'no "Opponent\'s move." during the others\' turns');
  check(openerGone != null && openerGone >= 4, `the opener card goes once the game is under way (gone at move ${openerGone})`);

  // 3. a hopeless game: the offer, late and once the opponents are sure
  const offerGame = async () => {
    await go(save({ kids: 1, rivals: 1 }), '#/town/plaza');
    await p.evaluate(Q => { TownPlay.start('office'); TownPlay.change(S => { S.moves = Q.map(x => x.slice()); });
      if (!window.__realPolicy) { window.__realPolicy = townPolicy; townPolicy = async (...a) => { const res = await window.__realPolicy(...a); return { ...res, value: 0.95 }; }; } }, QUIET92);   // (the opponents' reading made sure)
    await p.waitForTimeout(800);
    await p.evaluate(() => { const m = document.getElementById('authModalBackdrop'); if (m) m.hidden = true; });
    let offered = null;
    for (let round = 0; round < 4 && offered == null; round++) {
      let q = await st0(); for (let i = 0; i < 120 && !q.my && q.phase === 'play'; i++) { await p.waitForTimeout(150); if (await p.locator('.pt-say.pt-offer').count()) break; q = await st0(); }
      if (await p.locator('.pt-say.pt-offer').count()) { offered = (await st0()).n; break; }
      await myMove();
      for (let i = 0; i < 150; i++) { await p.waitForTimeout(120); if (await p.locator('.pt-say.pt-offer').count()) { offered = (await st0()).n; break; } if ((await st0()).my) break; }
    }
    return offered;
  };
  const before = await p.evaluate(() => JSON.parse(localStorage.getItem('gt-town')));
  let at = await offerGame();
  const card = await p.evaluate(new Function(`${r} const e = document.querySelector('.pt-say.pt-offer'), svg = document.querySelector('#root .board-card svg'); if (e) e.scrollIntoView({ block: 'center' });
    return e ? { text: e.innerText.replace(/\\s+/g, ' '), btns: [...e.querySelectorAll('button')].map(b => b.textContent.trim()), face: !!(e.querySelector('img') || {}).naturalWidth, box: r(e), board: r(svg), vw: innerWidth } : null;`));
  check(at != null && at >= 90 && card && /^Hana: "They've got this one\. Call it/.test(card.text) && card.btns.join('|') === 'Call it|Keep playing', `late in a hopeless game (move ${at}), Hana offers to call it: "${card && card.text.slice(0, 110)}" [${card && card.btns.join(' / ')}]`);
  // its buttons in the site's style (as Pass / Resign: the .controls buttons), a fingertip's size, clear of the board
  const btn = await p.evaluate(() => { const cs = e => { const c = getComputedStyle(e), R = e.getBoundingClientRect(); return { bg: c.backgroundColor, color: c.color, radius: c.borderRadius, border: c.borderTopWidth + ' ' + c.borderTopStyle, font: c.fontSize + ' ' + c.fontWeight, w: Math.round(R.width), h: Math.round(R.height), x: R.left, y: R.top, r: R.right, b: R.bottom }; };
    const card = document.querySelector('.pt-say.pt-offer'), call = card && [...card.querySelectorAll('button')].find(b => /Call it/.test(b.textContent)), keep = card && [...card.querySelectorAll('button')].find(b => /Keep playing/.test(b.textContent));
    const pass = [...document.querySelectorAll('#root button')].find(b => b.textContent.trim() === 'Pass'), resign = [...document.querySelectorAll('#root button')].find(b => b.textContent.trim() === 'Resign');
    return call && keep ? { call: cs(call), keep: cs(keep), pass: pass && cs(pass), resign: resign && cs(resign), callPrimary: call.classList.contains('primary') || !!call.closest('.controls'), inControls: !!call.closest('.controls') } : null; });
  if (btn) {
    const same = (a, c) => a && c && a.radius === c.radius && a.border === c.border && a.font === c.font;
    check(same(btn.keep, btn.pass) || same(btn.keep, btn.resign), `"Keep playing" looks like the site's Pass/Resign (keep: ${btn.keep.bg}, radius ${btn.keep.radius}, ${btn.keep.font}; pass: ${btn.pass && `${btn.pass.bg}, radius ${btn.pass.radius}, ${btn.pass.font}`})`);
    check(btn.call.bg !== btn.keep.bg && btn.call.radius === btn.keep.radius && btn.call.font.split(' ')[0] === btn.keep.font.split(' ')[0], `"Call it" is the primary of the two (call: ${btn.call.bg} on ${btn.call.color}; keep: ${btn.keep.bg})`);
    check(btn.call.h >= 40 && btn.keep.h >= 40 && btn.call.w >= 88 && btn.keep.w >= 88, `a fingertip's size (Call it ${btn.call.w}x${btn.call.h}, Keep playing ${btn.keep.w}x${btn.keep.h})`);
    check(Math.abs(btn.call.y - btn.keep.y) < 2 && Math.abs(btn.call.w - btn.keep.w) < 4, `side by side, two equal columns (${Math.round(btn.call.x)}–${Math.round(btn.call.r)} and ${Math.round(btn.keep.x)}–${Math.round(btn.keep.r)})`);
  } else check(false, 'the offer card has its two buttons');
  if (card) { check(!ov(card.box, card.board) && card.box.r <= card.vw + 1 && card.box.x >= -1, `the offer card clear of the board, on screen (${Math.round(ov(card.box, card.board))} px²)`); await p.screenshot({ path: path.join(OUT, `${tag}-offer.png`) }); }
  if (card) {
    await tap(p.locator('.pt-say.pt-offer button', { hasText: 'Call it' })); await p.waitForTimeout(1000);
    const res = await p.evaluate(() => { const e = document.querySelector('.pt-result'), s = JSON.parse(localStorage.getItem('gt-town')); return { how: (TownPlay.game.S.result || {}).how, head: e ? (e.querySelector('.pt-res-head') || {}).textContent : '', text: e ? e.innerText.replace(/\s+/g, ' ').slice(0, 200) : '', coins: s.coins, bond: s.partners.hana.bond, streak: (s.streak || {}).office, played: s.played }; });
    check(res.how === 'resignation' && /^You lost/.test(res.head) && !/Resigned/.test(res.head) && /🪙 \+2/.test(res.text), `"Call it": a resignation, counted as a game lost ("${res.head}"; "${res.text.slice(0, 110)}")`);
    check(res.coins === before.coins + 2 && res.bond === before.partners.hana.bond && res.streak === 1 && res.played === before.played + 1, `"Call it" pays as a loss played out: +2 coins (${before.coins} → ${res.coins}), bond unchanged (${res.bond}), the losing streak 1, games played ${before.played} → ${res.played}`);
    await p.screenshot({ path: path.join(OUT, `${tag}-called.png`) });
  }
  // "Keep playing": the card goes, and isn't offered again this game
  at = await offerGame();
  if (await p.locator('.pt-say.pt-offer').count()) {
    await tap(p.locator('.pt-say.pt-offer button', { hasText: 'Keep playing' })); await p.waitForTimeout(500);
    let again = false;
    for (let round = 0; round < 2; round++) { let q = await st0(); for (let i = 0; i < 120 && !q.my && q.phase === 'play'; i++) { await p.waitForTimeout(150); if (await p.locator('.pt-say.pt-offer').count()) again = true; q = await st0(); } if (q.phase !== 'play') break; await myMove(); for (let i = 0; i < 150; i++) { await p.waitForTimeout(120); if (await p.locator('.pt-say.pt-offer').count()) again = true; if ((await st0()).my) break; } }
    check(!again && await p.evaluate(() => TownPlay.game.phase) === 'play', `"Keep playing": the card goes, the game goes on, no second offer (${again ? 'offered again' : 'not again'})`);
  } else check(false, '"Keep playing": no offer came the second time');

  // 4. the new gifts
  await go(save({ kids: 1 }, { coins: 300, played: 3, partners: { hana: { bond: 2, seen: 9 } } }), '#/town/shop');
  const gifts = await p.evaluate(() => [...document.querySelectorAll('.pt-gift')].map(b => ({ t: b.textContent, off: b.disabled })));
  check(gifts.length === 5 && gifts.some(g => /Tickets to a pro title match · \+4 bond · 60/.test(g.t)) && gifts.some(g => /A kaya board.* · \+6 bond · 120/.test(g.t)), `five gifts, the new two at +4 for 60 and +6 for 120 (${gifts.map(g => g.t).join(' | ')})`);
  for (const [name, bond, cost] of [['Tickets', 4, 60], ['kaya board', 6, 120]]) {
    const s1 = await p.evaluate(() => JSON.parse(localStorage.getItem('gt-town')));
    await tap(p.locator('.pt-gift', { hasText: name })); await p.waitForTimeout(700);
    const s2 = await p.evaluate(() => ({ s: JSON.parse(localStorage.getItem('gt-town')), off: [...document.querySelectorAll('.pt-gift')].every(b => b.disabled) }));
    check(s2.s.coins === s1.coins - cost && s2.s.partners.hana.bond === s1.partners.hana.bond + bond && s2.off, `${name}: −${cost} coins (${s1.coins} → ${s2.s.coins}), +${bond} bond (${s1.partners.hana.bond} → ${s2.s.partners.hana.bond}); then the shelf waits for a game`);
    await p.evaluate(() => { const s = JSON.parse(localStorage.getItem('gt-town')); s.played = (s.played || 0) + 1; localStorage.setItem('gt-town', JSON.stringify(s)); });   // (a game played between)
    await p.goto(BASE + '#/town'); await p.waitForTimeout(300); await p.goto(BASE + '#/town/shop'); await p.waitForTimeout(800);
  }
  check(!errs.length, `no page errors (${errs.length})`);
  await ctx.close();
}
(async () => {
  fs.mkdirSync(OUT, { recursive: true });
  const b = await chromium.launch();
  for (const s of SIZES) { try { await run(b, s); } catch (e) { fails++; console.log(`FAIL ${s}: ${e.message.split('\n')[0]}`); } }
  await b.close();
  console.log(fails ? `town-round4-look: ${fails} failed` : 'town-round4-look: all ok');
})();
