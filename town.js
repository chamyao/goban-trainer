/* ================= Baduk Society: a modern town where every battle is a game of pair go =================
   The user: "I was more interested in the town/rpg aspect" (of the Wii Bakugan game: your own character, a park of
   people to challenge, earning, a shop, a notice board), "new town. the battle is a go game", "I think we can do pair
   go", "lets make it modern", painted scenes ("yeah lets try 2"). Original: no names, characters or art from any game.

   You and a partner against a pair of challengers. The order is Black 1 (you), White 1, Black 2 (your partner), White 2,
   and round again; partners don't talk, so you read each other's moves. Partners are what you collect: each has a
   strength and a style (one of the pro-style networks, aiplay.js) and a bond that grows as you win together.
   Wins pay coins; the notice board sets goals. Plan: docs/baduk-society-plan.md.

   Version 1: the park (a painted scene from Graphics when it's in, a drawn stand-in until then), three partners,
   four challenger pairs (9x9), coins, the notice board and a small gift shop. Kept in this browser (gt-town). */

const TOWN = {
  // partners: kyu (0 = 1d), the pro network whose style they play (AI_PRO's names), how they speak
  partners: {
    hana: { name: "Hana", kyu: 13, pro: "otake", style: "steady, takes territory", about: "Plays at the park every day after school. Steady; hates a ragged shape.", start: true,
            hi: "Let's play our own game. I'll keep things steady.", win: "We read each other well today!", lose: "I'll think about that game tonight." },
    kai: { name: "Kai", kyu: 11, pro: "kato", style: "fighter", about: "Skateboards to the park. Starts a fight wherever he can.", recruit: "rivals",
           hi: "Don't hold back. If they come at us, we cut.", win: "That's what I'm talking about!", lose: "Next time I'm cutting earlier." },
    yuna: { name: "Yuna", kyu: 9, pro: "takemiya", style: "plays toward the centre", about: "Sketches the players from the bench. Builds big frameworks.", recruit: "club",
            hi: "Give me the centre and I'll make it bloom.", win: "Like painting with stones.", lose: "Too wide this time. I'll narrow it." },
  },
  // challenger pairs in the park, weakest first; coins for a win (a loss pays 2)
  pairs: [
    { id: "kids", spot: [24, 6, 0.72], name: "The Lee siblings", a: { name: "Minho", pic: "minho", kyu: 20, pro: "kitani" }, b: { name: "Jiwoo", pic: "jiwoo", kyu: 19, pro: "sakata" }, coins: 10,
      hi: "Two of us, two of you! We've been practising!", note: "Brother and sister. Just learned.",
      after: "You're really good! Will you show us that move again sometime?" },
    { id: "rivals", spot: [43, 12, 0.95], name: "The skate crew", a: { name: "Dex", pic: "dex", kyu: 16, pro: "kato" }, b: { name: "Rio", pic: "rio", kyu: 15, pro: "chochikun" }, coins: 15,
      hi: "Board's free? Let's go. Loser buys drinks.", note: "Win, and one of their crowd might want to team up with you.",
      after: "Alright, alright. You two play like one person." },
    { id: "office", spot: [61, 4, 1], name: "Two from the office", a: { name: "Mr. Park", pic: "park", kyu: 13, pro: "chochikun" }, b: { name: "Ms. Ito", pic: "ito", kyu: 12, pro: "goseigen" }, coins: 20,
      hi: "Our lunch break is short. Shall we?", note: "Play every lunch hour, at the table by the fountain.",
      after: "Back to the spreadsheets. Same table tomorrow?" },
    { id: "club", spot: [80, 8, 1], name: "The go club seniors", a: { name: "Mr. Oh", pic: "oh", kyu: 10, pro: "sakata" }, b: { name: "Mrs. Han", pic: "han", kyu: 9, pro: "otake" }, coins: 30,
      hi: "Young people! Show us what you've learned.", note: "Win, and the girl who sketches them from the bench might ask to join you.",
      after: "Hmph. In my day... no. Well played. The club's door is open to you." },
  ],
  // the notice board
  goals: [
    { id: "first", text: "Win your first pair game", coins: 10, done: s => s.won >= 1 },
    { id: "three", text: "Beat three different pairs", coins: 20, done: s => Object.keys(s.beat || {}).length >= 3 },
    { id: "all", text: "Beat every pair in town", coins: 40, done: s => TOWN.pairs.every(p => (s.beat || {})[p.id]) },
    { id: "bond", text: "Reach bond 3 with a partner", coins: 20, done: s => Object.values(s.partners || {}).some(p => Town.level(p.bond || 0) >= 3) },   // (bond level, as shown: not raw points)
    { id: "trio", text: "Win with three different partners", coins: 30, done: s => Object.keys(s.wonWith || {}).length >= 3 },
  ],
  // the gift shop: a gift raises a partner's bond
  gifts: [
    { id: "juice", name: "Juice from the machine", coins: 5, bond: 1 },
    { id: "snack", name: "Convenience-store snack", coins: 12, bond: 3 },
    { id: "book", name: "A go book", coins: 30, bond: 8 },
  ],
  BOND: [0, 2, 5, 9, 14, 20],   // bond points for each level
  PLAYED: 20,   // moves for a game to count as played (a loss pays, a gift may follow)
};

const Town = {
  KEY: "gt-town",
  load() { try { return JSON.parse(localStorage.getItem(this.KEY)) || null; } catch { return null; } },
  save(s) { try { localStorage.setItem(this.KEY, JSON.stringify(s)); } catch {} },
  fresh(name) { return { name, coins: 0, partner: "hana", partners: { hana: { bond: 0 } }, won: 0, beat: {}, wonWith: {}, goals: {}, game: null }; },
  // a partner's strength with you: one rank stronger per bond level (the user: "the bond should also increase strength,
  // lets say 1 rank per bond")
  kyuWith(id, st) { return TOWN.partners[id].kyu - this.level(((st.partners || {})[id] || {}).bond || 0); },
  level(pts) { let l = 0; TOWN.BOND.forEach((n, i) => { if (pts >= n) l = i; }); return l; },
  // goals newly met pay out once
  claim(s) {
    const got = [];
    for (const g of TOWN.goals) if (!s.goals[g.id] && g.done(s)) { s.goals[g.id] = 1; s.coins += g.coins; got.push(g); }
    return got;
  },
};

// the art (Graphics, assets/town/): waist-up portraits (people/<id>), full-body figures for the scene (figures/<id>)
const townPic = id => `assets/town/people/${id}.webp?v=1`, townFig = id => `assets/town/figures/${id}.webp?v=1`;
const townFace = (id, cls = "pt-face") => id ? h("img", { class: cls, src: townPic(id), alt: "", loading: "lazy" }) : "";

// ---------------------------------------------------------------- the pair game
let PairGameClass = null;
const pairGame = (S, me) => new (PairGameClass || (PairGameClass = class extends FriendGame {
  seat(i) { return i % 4; }   // 0 you (Black), 1 their first (White), 2 your partner (Black), 3 their second (White)
  get myTurn() { const k = this.seat(this.S.moves.length); return this.phase === "play" && (k === 0 || (k === 2 && !!this.S.guiding)); }   // (guiding: you tap your partner's move)
  get title() { const P = this.S.pair; return `Pair go · ${this.S.names[BLACK]} & ${P.partner.name} vs ${P.a.name} & ${P.b.name}`; }
  player(color) { const P = this.S.pair; return { username: color === BLACK ? `${this.S.names[BLACK]} & ${P.partner.name}` : `${P.a.name} & ${P.b.name}` }; }
}))(S, me);

// the policy for the side to move, from the score network (ScoreEngine, kata1-b15c192: a full KataGo network, trained
// on every board size). The user: "for 9x9 the ai play was insanely bad": the pro-style networks (aiplay.js OwnPlay)
// are 19x19 only, their policy layer wired to the 361 points, so on 9x9 they read a scrambled board; and Lionffen
// (Engine) gives 9x9 corners a tenth of its policy. sz*sz points then pass; -1 illegal
async function townPolicy(g) {
  const grid = g.replay().grid, sz = g.S.size, me = g.toMove();
  const board = gridToBoardState(grid).slice(0, sz).map(row => row.slice(0, sz)), hist = [];
  g.S.moves.slice(-6).forEach(([c, r], i, arr) => { const k = g.S.moves.length - arr.length + i; hist.push({ x: c >= 0 ? c : -1, y: c >= 0 ? r : -1, player: g.colorOf(k) === WHITE ? "white" : "black" }); });
  const a = await ScoreEngine.analyze({ board, currentPlayer: me === BLACK ? "black" : "white", moveHistory: hist, komi: g.S.komi, rules: "chinese",
    visits: 1, topK: 1, ownershipMode: "none", analysisPvLen: 1, reuseTree: false });
  return { pol: a.policy || [], grid, sz, me };
}
// a character's style (for the lean among good moves), from the pro whose games they echo
const TOWN_STYLE = { kato: "fighter", sakata: "trickster", otake: "territory", chochikun: "territory", takemiya: "influence", goseigen: "calm", kitani: "solid" };

const TownPlay = {
  game: null, listeners: new Set(), thinking: false, status: "",
  emit() { for (const f of this.listeners) f(); },
  seatName(i) { const P = this.game.S.pair; return [this.game.S.names[BLACK], P.a.name, P.partner.name, P.b.name][i % 4]; },
  start(pairId) {
    const st = Town.load(), pair = TOWN.pairs.find(p => p.id === pairId), pid = st.partner, pt = TOWN.partners[pid];
    const S = FriendPlay.fresh({ size: 9, T: null, hostColor: BLACK, names: { [BLACK]: st.name || "You" }, listed: false });
    S.phase = "play";
    S.pair = { id: pair.id, partnerId: pid, partner: { name: pt.name, kyu: Town.kyuWith(pid, st), pro: pt.pro }, a: pair.a, b: pair.b };
    // hints (the user: "for each bond level, you can give or recieve an additional hint per game"): one per bond level,
    // either asked of your partner (where they'd play your move) or given to them (you tap their next move)
    S.hints = Town.level((st.partners[pid] || {}).bond || 0); S.hintsUsed = 0;
    st.game = S; Town.save(st);
    this.game = pairGame(S, { role: "host", color: BLACK, token: null });
    this.status = `${pair.a.name}: "${pair.hi}"`;
    location.hash = "#/town/play";
  },
  resume() { const st = Town.load(); if (!st || !st.game) return false; this.game = pairGame(st.game, { role: "host", color: BLACK, token: null }); return true; },
  persist() { const st = Town.load(); if (st) { st.game = this.game.S; Town.save(st); } },
  change(fn) {
    const S = this.game.S, was = S.phase;
    fn(S); S.seq++;
    if (was !== "finished" && S.phase === "finished") this.settle();
    this.persist(); this.emit();
  },
  play(c, r) {
    this.change(S => {
      S.moves.push([c, r]);
      const n = S.moves.length;
      if (n >= 2 && S.moves[n - 1][0] < 0 && S.moves[n - 2][0] < 0) { S.phase = "stone removal"; S.removed = []; S.accepted = {}; }
    });
    if (this.game.S.phase === "stone removal") this.markDead();
  },
  hintsLeft() { const S = this.game.S; return Math.max(0, (S.hints || 0) - (S.hintsUsed || 0)); },
  // receive: your partner's network, at its full strength, on your move; a green mark where they'd play it
  async askHint() {
    const g = this.game; if (!g.myTurn || g.S.guiding || !this.hintsLeft() || this.thinking) return;
    const P = g.S.pair, seq0 = g.S.seq;
    this.thinking = true; this.status = `${P.partner.name} is thinking about your move…`; this.emit();
    try {
      const { pol, sz } = await townPolicy(g);
      if (this.game !== g || g.S.seq !== seq0) return;
      let best = -1, top = -1;
      for (let i = 0; i < sz * sz; i++) if (pol[i] > top && g.legal(i % sz, Math.floor(i / sz))) { top = pol[i]; best = i; }
      if (best < 0) { this.status = `${P.partner.name} has no idea either.`; return; }
      this.change(S => { S.hintsUsed = (S.hintsUsed || 0) + 1; S.hint = { idx: best, at: S.moves.length }; });
      this.status = `${P.partner.name} would play at the green mark.`;
    } catch (e) { console.error("[town] hint", e); this.status = `${P.partner.name} couldn't think of one.`; }
    finally { this.thinking = false; this.emit(); }
  },
  // give: on your partner's next turn the game waits for you to tap where they play
  guide(on) {
    const g = this.game; if (g.phase !== "play") return;
    if (on && (!this.hintsLeft() || g.S.guiding)) return;
    this.change(S => { if (on) { S.guiding = 1; S.hintsUsed = (S.hintsUsed || 0) + 1; } else if (S.guiding) { S.guiding = 0; S.hintsUsed = Math.max(0, (S.hintsUsed || 0) - 1); } });
    this.status = on ? `You'll tap ${g.S.pair.partner.name}'s next move.` : "";
    this.emit(); if (!on) this.maybeAI();
  },
  overlay(goban, g) {
    const h0 = g.S.hint; if (!h0 || h0.at !== g.S.moves.length || g.phase !== "play") return;
    const sz = g.S.size, c = h0.idx % sz, r = Math.floor(h0.idx / sz);
    goban.el("circle", { cx: goban.px(c), cy: goban.py(r), r: goban.cell * 0.38, fill: "#2f9e44", "fill-opacity": 0.45, stroke: "#2f9e44", "stroke-width": 2.5, "pointer-events": "none", class: "pt-hint" });
  },
  move(c, r) {
    const g = this.game;
    if (g.phase === "play" && g.seat(g.S.moves.length) === 2 && g.S.guiding) {   // your partner's move, guided by you
      if (c >= 0 && !g.legal(c, r)) { g.error = "Not there."; return this.emit(); }
      g.error = ""; this.status = c >= 0 ? `${g.S.pair.partner.name} plays where you pointed.` : `${g.S.pair.partner.name} passes, as you said.`;
      this.change(S => { S.guiding = 0; });
      this.play(c, r); this.maybeAI(); return;
    }
    if (this.thinking || !g.myTurn || !g.legal(c, r)) { g.error = c >= 0 && g.myTurn && !this.thinking ? "Not there (a ko must wait a move)." : ""; return this.emit(); }
    g.error = ""; this.status = "";
    this.play(c, r);
    this.maybeAI();
  },
  // the other three seats: the score network (townPolicy), weakened by the seat's strength and leaning to its style
  // points drawn at random by the seat's strength (as the avatars), then the network's favourite of those
  async maybeAI() {
    const g = this.game;
    if (!g || g.phase !== "play" || g.myTurn || this.thinking) return;
    const k = g.S.moves.length, seat = g.seat(k), P = g.S.pair, who = [null, P.a, P.partner, P.b][seat];
    if (seat === 2 && g.S.guiding) { this.status = `Tap where ${P.partner.name} should play.`; this.emit(); return; }   // (guided: waits for your tap)
    this.thinking = true; this.status = `${who.name} is thinking…`; this.emit();
    const seq0 = g.S.seq, t0 = Date.now(), think = 900 + Math.random() * 1300;
    try {
      const { pol, grid, sz, me } = await townPolicy(g);
      if (this.game !== g || g.phase !== "play" || g.S.seq !== seq0) return;
      const legal = [];
      for (let i = 0; i < sz * sz; i++) if (pol[i] >= 0 && g.legal(i % sz, Math.floor(i / sz))) legal.push(i);
      const passP = pol[sz * sz] ?? 0, topP = legal.reduce((m, i) => Math.max(m, pol[i]), 0);
      let pick = null;
      if (legal.length && passP < topP) {
        // the strength: a share of the legal points drawn at random, the network's favourite of them (aiplay.js aiShare,
        // calibrated on 19x19: to tune for 9x9); then the style's lean among the best few drawn (half the best's policy
        // or more, up to 4), as the avatars played before their own networks
        const n = Math.max(1, Math.min(legal.length, Math.round(aiShare(who.kyu) * legal.length)));
        for (let i = 0; i < n; i++) { const j = i + Math.floor(Math.random() * (legal.length - i)); [legal[i], legal[j]] = [legal[j], legal[i]]; }
        const drawn = legal.slice(0, n).sort((p, q) => pol[q] - pol[p]);
        let best = drawn[0], topF = -1e9;
        const st = TOWN_STYLE[who.pro] || "calm";
        drawn.slice(0, 4).filter(i => pol[i] >= pol[drawn[0]] * 0.5).forEach((i, r) => { const f = aiFit(st, grid, me, sz, i % sz, Math.floor(i / sz), r) + Math.random() * 0.4; if (f > topF) { topF = f; best = i; } });
        pick = { x: best % sz, y: Math.floor(best / sz) };
        const lastPass = k && g.S.moves[k - 1][0] < 0;
        if (lastPass && pol[best] < 0.02 && passP > pol[best]) pick = null;
      }
      const wait = think - (Date.now() - t0); if (wait > 0) await new Promise(r => setTimeout(r, wait));
      if (this.game !== g || g.phase !== "play" || g.S.seq !== seq0) return;
      this.status = pick ? "" : `${who.name} passes.`;
      this.play(pick ? pick.x : -1, pick ? pick.y : -1);
    } catch (e) {
      console.error("[town]", e); this.status = `${who.name} couldn't move: ${e.message || e} (tap Retry)`;
    } finally {
      this.thinking = false; this.emit();
      if (this.game === g && g.phase === "play" && !g.myTurn && g.S.seq !== seq0) setTimeout(() => this.maybeAI(), 50);
    }
  },
  async markDead() {
    const g = this.game, seq = g.S.seq;
    this.status = "Marking dead stones…"; this.emit();
    try {
      const grid = g.replay().grid, sz = g.S.size;
      const board = gridToBoardState(grid).slice(0, sz).map(row => row.slice(0, sz));
      const a = await ScoreEngine.analyze({ board, currentPlayer: g.toMove() === BLACK ? "black" : "white", moveHistory: [], komi: g.S.komi,
        rules: "chinese", visits: 16, maxTimeMs: 8000, ownershipMode: "root", topK: 1, analysisPvLen: 1, reuseTree: false });
      if (this.game !== g || g.S.phase !== "stone removal" || g.S.seq !== seq) return;
      const dead = ScoreEngine.dead(grid, a.ownership || []);
      this.status = dead.length ? "Dead stones marked: tap a group to change, then accept." : "No dead stones: accept the score, or tap to mark.";
      this.change(S => { S.removed = dead; });
    } catch (e) { console.error("[town] marking", e); if (this.game === g) { this.status = "Mark the dead stones, then accept."; this.emit(); } }
  },
  setRemoved(points, removed) {
    this.change(S => { const set = new Set(S.removed); for (const [c, r] of points) removed ? set.add(r * N + c) : set.delete(r * N + c); S.removed = [...set].sort((a, b) => a - b); });
  },
  acceptScore() { const sc = this.game.score(); this.change(S => { S.phase = "finished"; S.result = { winner: sc.winner, how: "score", text: sc.text }; }); },
  resumePlay() { this.change(S => { S.phase = "play"; S.removed = []; S.accepted = {}; }); this.maybeAI(); },
  resign() { this.change(S => { S.phase = "finished"; S.result = { winner: WHITE, how: "resignation" }; }); },
  // the end: coins, bond, the pair beaten, a partner who wants to join, the board's goals
  settle() {
    const S = this.game.S, st = Town.load(); if (!st || S.settled) return;
    S.settled = 1;
    const pair = TOWN.pairs.find(p => p.id === S.pair.id), pid = S.pair.partnerId, pt = TOWN.partners[pid];
    const won = S.result && S.result.winner === BLACK, lines = [];
    st.partners[pid] = st.partners[pid] || { bond: 0 };
    const lv0 = Town.level(st.partners[pid].bond || 0);
    if (won) {
      st.coins += pair.coins; st.won = (st.won || 0) + 1; st.beat[pair.id] = (st.beat[pair.id] || 0) + 1; st.wonWith[pid] = 1;
      st.partners[pid].bond = (st.partners[pid].bond || 0) + 2;
      lines.push(`You won! +${pair.coins} coins.`, `${pt.name}: "${pt.win}"`);
      for (const [id, p] of Object.entries(TOWN.partners)) if (p.recruit === pair.id && !st.partners[id]) { st.partners[id] = { bond: 0 }; lines.push(`${p.name} wants to team up with you! (Partners)`); }
    } else if (S.moves.length >= TOWN.PLAYED) {   // a loss played out: a little, for the effort
      st.coins += 2; st.partners[pid].bond = (st.partners[pid].bond || 0) + 1;
      lines.push("You lost this one. +2 coins.", `${pt.name}: "${pt.lose}"`);
    } else {   // resigned early (the Critic, round 1: twenty instant resigns took a partner to bond 5 in a minute)
      lines.push("Resigned early: no coins or bond this time.", `${pt.name}: "${pt.lose}"`);
    }
    if (won || S.moves.length >= TOWN.PLAYED) st.played = (st.played || 0) + 1;   // (a game played: a gift may be given again)
    const lv1 = Town.level(st.partners[pid].bond);
    if (lv1 > lv0) lines.push(`Bond with ${pt.name}: level ${lv1}!`);
    for (const g of Town.claim(st)) lines.push(`Notice board: "${g.text}" done, +${g.coins} coins.`);
    st.game = S; Town.save(st);
    this.status = lines.join(" ");
  },
  noLobby: true,   // (playGame: no "Back to lobby" here, "Back to town" instead)
  review(g, err) { FriendPlay.review(g, err); },
  finishedButtons() { return [h("button", { class: "primary", onclick: () => { const st = Town.load(); const pid = st && st.game && st.game.pair && st.game.pair.id, pl = TOWN_PLACES.find(x => x.pair === pid); if (st) { st.game = null; Town.save(st); } location.hash = pl ? `#/town/${pl.id}` : "#/town"; } }, "Back to town")]; },
};

// ---------------------------------------------------------------- the pages
function viewTownPlay() {
  crumbs.textContent = ""; root.textContent = "";
  crumbs.append(h("a", { href: "#/town" }, "Baduk Society"), " / ", "Pair go");
  const P = TownPlay, wrap = h("div", { class: "play pt-play" });
  root.append(wrap);
  P.listeners.clear();
  if (!P.game && !P.resume()) { location.hash = "#/town"; return; }
  window.scrollTo(0, 0);   // (the Critic, round 1: on a phone the game opened scrolled past the board)
  // each match has its own painted place behind the board, apart from the site's theme (the user: "fresh backgrounds
  // for each of the matches separate from the site theme"): assets/town/match/<pair>.webp, the park until it's painted
  document.body.classList.add("pt-match"); document.body.classList.toggle("pt-bright", P.game.S.pair.id === "office");   // (the office plaza is bright in the middle)
  const bg = `assets/town/match/${P.game.S.pair.id}.webp?v=1`, fall = "assets/town/park.webp?v=1";
  document.body.style.setProperty("--pt-bg", `url(${fall})`);
  const im = new Image(); im.onload = () => { if (document.body.classList.contains("pt-match")) document.body.style.setProperty("--pt-bg", `url(${bg})`); }; im.src = bg;
  const rerender = () => {
    if (!wrap.isConnected) { P.listeners.delete(rerender); return; }
    const g = P.game; wrap.textContent = "";
    const k = g.S.moves.length, guided = g.phase === "play" && g.seat(k) === 2 && g.S.guiding;
    const next = guided ? `Tap where ${g.S.pair.partner.name} should play.` : g.phase === "play" && !g.myTurn ? `${P.seatName(k)}'s move.` : "";   // (yours: the board says so)
    const SP = g.S.pair, pics = [null, SP.a.pic, SP.partnerId, SP.b.pic];
    const order = h("div", { class: "pt-order" }, [0, 1, 2, 3].map(i => h("span", { class: "pt-seat" + (g.phase === "play" && g.seat(g.S.moves.length) === i ? " now" : "") + (i % 2 ? " w" : " b") }, [townFace(pics[i]), P.seatName(i)])));
    const retry = !P.thinking && g.phase === "play" && !g.myTurn ? h("button", { onclick: () => P.maybeAI() }, "Retry") : "";
    const name = g.S.pair.partner.name, left = P.hintsLeft(), live = g.phase === "play";
    const hints = live && (g.S.hints || 0) ? h("div", { class: "row pt-hints" }, [
      h("span", { class: "meta-sub" }, `Hints: ${left} of ${g.S.hints} (bond)`),
      (b => (b.disabled = !(g.myTurn && !g.S.guiding && left && !P.thinking), b))(h("button", { onclick: () => P.askHint() }, `Ask ${name}`)),
      g.S.guiding ? h("button", { onclick: () => P.guide(false) }, "Cancel guiding")
        : (b => (b.disabled = !left, b))(h("button", { onclick: () => P.guide(true) }, `Guide ${name}'s next move`))]) : "";
    g.extra = () => h("div", {}, [order, h("div", { class: "meta-sub pt-status" }, guided ? next : P.status || next), hints, retry]);
    wrap.append(...playGame(g, P));
  };
  P.listeners.add(rerender); rerender();
  P.maybeAI();
}

// the neighbourhood (the user: "look into bakugan brawlers navigation. what we have now is too congested, the full body
// showing all right there is too much. I think we need a bigger map w more scenes to distribute it a little"): a map of
// the town (#/town) and a scene for each place (#/town/<place>), one pair of challengers in each, a place opening when
// the one before it is won
const TOWN_PLACES = [
  { id: "park", name: "Riverside park", icon: "🌳", pair: "kids", at: [25, 56], art: ["match/kids"], blurb: "Benches under the trees. The Lee siblings practise here after school." },
  { id: "skate", name: "Skate park", icon: "🛹", pair: "rivals", at: [52, 24], art: ["match/rivals"], after: "kids", blurb: "Ramps, rails and a board on an upturned crate." },
  { id: "plaza", name: "Office plaza", icon: "⛲", pair: "office", at: [82, 68], art: ["match/office"], after: "rivals", blurb: "The table by the fountain, busy every lunch hour." },
  { id: "club", name: "Go club", icon: "🏮", pair: "club", at: [74, 33], art: ["match/club"], after: "office", blurb: "Up the stairs above the bakery. The seniors keep the stones polished." },
  { id: "shop", name: "Corner shop", icon: "🏪", at: [11, 18], art: ["shop"], blurb: "Juice, snacks and a shelf of go books. A gift raises your bond." },
  { id: "hall", name: "Society hall", icon: "📌", at: [46, 72], art: ["hall", "park"], blurb: "The notice board, and where partners meet." },
];
const townOpen = (pl, st) => !pl.after || !!(st.beat || {})[pl.after] || !!(st.beat || {})[pl.pair];   // (or already beaten there)

function viewTown(placeId) {
  crumbs.textContent = ""; root.textContent = "";
  crumbs.append(h("a", { href: "#/town" }, "Baduk Society"));
  const wrap = h("div", { class: "pt-town" }); root.append(wrap);
  let st = Town.load();
  if (!st) {   // your character: a name for now (looks come with the art)
    const name = h("input", { class: "rec-field", placeholder: "Your name", maxlength: 16, value: (typeof Sync !== "undefined" && Sync.username) || "" });
    wrap.append(h("div", { class: "sgf-loader pt-intro" }, [
      h("div", { class: "cat-title" }, "Baduk Society"),
      h("p", {}, "Welcome to the Baduk Society: a neighbourhood where everyone plays pair go. You and a partner take on two challengers, taking turns. Partners can't talk, so read each other's moves."),
      h("p", {}, "Hana, who plays at the park every day, will be your first partner."),
      h("div", { class: "row" }, [name, h("button", { class: "primary", onclick: () => { Town.save(Town.fresh(name.value.trim() || "You")); location.hash = "#/town"; viewTown(); } }, "Start")])]));
    return;
  }
  if (st.game && st.game.phase !== "finished") {
    wrap.append(h("div", { class: "pt-going" }, [h("span", {}, "A game is under way. "), h("a", { href: "#/town/play" }, "Back to the board →")]));
  }
  const pt = TOWN.partners[st.partner];
  wrap.append(h("div", { class: "pt-top" }, [townFace(st.partner), h("b", {}, st.name), h("span", { class: "pt-coins" }, `🪙 ${st.coins}`), h("span", {}, ` Partner: ${pt.name}, ${AIRank.text(Town.kyuWith(st.partner, st))} (bond ${Town.level((st.partners[st.partner] || {}).bond || 0)})`)]));
  const place = TOWN_PLACES.find(p => p.id === placeId);
  if (place && townOpen(place, st)) { crumbs.append(" / ", place.name); return townPlace(wrap, st, place); }
  // the map: the river, the roads, a pin for each place (locked ones say what opens them)
  const map = h("div", { class: "pt-map" });
  map.innerHTML = `<svg class="pt-map-svg" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
    <rect width="100" height="100" fill="#dfe8c8"/>
    <path d="M-5 92 C 15 86, 30 100, 50 96 S 80 88, 105 94 L105 105 L-5 105Z" fill="#9fc6dd"/>
    <path d="M-5 92 C 15 86, 30 100, 50 96 S 80 88, 105 94" fill="none" stroke="#7fb0cc" stroke-width="1"/>
    <g fill="none" stroke="#f6f1e2" stroke-width="3.2" stroke-linecap="round">
      <path d="M18 58 L24 24 L56 16 L86 34"/><path d="M18 58 L50 44 L76 62 L44 82 L18 58"/><path d="M56 16 L50 44 L86 34"/></g>
    <g fill="#c9d6ae"><rect x="8" y="8" width="14" height="12" rx="2"/><rect x="60" y="6" width="14" height="10" rx="2"/><rect x="88" y="40" width="10" height="14" rx="2"/><rect x="36" y="56" width="10" height="10" rx="2"/></g>
  </svg>`;
  TOWN_PLACES.forEach(pl => {
    const open = townOpen(pl, st), pair = pl.pair && TOWN.pairs.find(p => p.id === pl.pair), beat = pair && (st.beat || {})[pair.id];
    const need = !open && TOWN.pairs.find(p => p.id === pl.after);
    map.append(h(open ? "a" : "div", { class: "pt-pin" + (open ? "" : " locked") + (beat ? " beat" : ""), style: `left:${pl.at[0]}%;top:${pl.at[1]}%`, ...(open ? { href: `#/town/${pl.id}` } : {}) }, [
      h("span", { class: "pt-pin-icon" }, open ? pl.icon : "🔒"),
      h("span", { class: "pt-pin-tag" }, [h("b", {}, pl.name), h("small", {}, !open ? `Beat ${need ? need.name : "the last pair"}` : pair ? `${pair.name}${beat ? " · beaten" : ""}` : pl.id === "shop" ? "Gifts" : "Notice board · partners")])]));
  });
  // the painted map (Graphics: assets/town/map.webp, the places where TOWN_PLACES puts them), over the drawn one once it loads
  const mimg = new Image(); mimg.onload = () => { map.style.backgroundImage = `url(${mimg.src})`; map.classList.add("painted"); }; mimg.src = "assets/town/map.webp?v=1";
  // phones: the pins alone on the map, the places listed under it with what each holds or what opens it (Testing: on a
  // phone the tags crowded each other and the "Beat …" line was hidden)
  const list = h("div", { class: "pt-place-list" }, TOWN_PLACES.map(pl => {
    const open = townOpen(pl, st), pair = pl.pair && TOWN.pairs.find(p => p.id === pl.pair), beat = pair && (st.beat || {})[pair.id];
    const need = !open && TOWN.pairs.find(p => p.id === pl.after);
    const sub = !open ? `Beat ${need ? need.name : "the last pair"} to open` : pair ? `${pair.name}${beat ? " · beaten" : ""}` : pl.id === "shop" ? "Gifts" : "Notice board · partners";
    return h(open ? "a" : "div", { class: "pt-place-row" + (open ? "" : " locked") + (beat ? " beat" : ""), ...(open ? { href: `#/town/${pl.id}` } : {}) }, [
      h("span", { class: "pt-place-ic" }, open ? pl.icon : "🔒"), h("span", {}, [h("b", {}, pl.name), h("small", {}, sub)])]);
  }));
  wrap.append(map, h("div", { class: "meta-sub pt-map-hint" }, "Tap a place to go there."), list);
}

// a place: its painted scene, and who's there
function townPlace(wrap, st, pl) {
  const pt = TOWN.partners[st.partner];
  const scene = h("div", { class: "pt-scene pt-scene-one" }, [h("div", { class: "pt-place" }, `${pl.icon} ${pl.name}`)]);
  // the painted scene (Graphics), the first of its art that loads (the shop and the hall: theirs once painted)
  const paint = (list) => { if (!list.length) return; const img = new Image(); img.onload = () => { scene.style.backgroundImage = `url(${img.src})`; scene.classList.add("painted"); }; img.onerror = () => paint(list.slice(1)); img.src = `assets/town/${list[0]}.webp?v=1`; };
  paint(pl.art || []);
  const back = h("a", { class: "pt-back", href: "#/town" }, "← Town map");
  const box = h("div", { class: "pt-talk" });
  wrap.append(back, scene, h("div", { class: "meta-sub" }, pl.blurb), box);
  const pair = pl.pair && TOWN.pairs.find(p => p.id === pl.pair);
  if (pair) {
    const beat = (st.beat || {})[pair.id];
    const talk = () => {
      box.textContent = "";
      box.append(h("div", { class: "sgf-loader pt-talkbox" }, [h("div", { class: "pt-talkfaces" }, [townFace(pair.a.pic, "pt-portrait"), townFace(pair.b.pic, "pt-portrait")]), h("b", {}, pair.name), h("p", {}, `"${beat && pair.after ? pair.after : pair.hi}"`), h("p", { class: "meta-sub" }, `${pair.a.name} (${AIRank.text(pair.a.kyu)}) and ${pair.b.name} (${AIRank.text(pair.b.kyu)}). ${pair.note} A win pays ${pair.coins} coins.`),
        h("div", { class: "row" }, [h("button", { class: "primary", onclick: () => TownPlay.start(pair.id) }, `Play them with ${pt.name}`), h("button", { onclick: () => { box.textContent = ""; } }, "Not now")])]));
    };
    // the two of them, standing in their place: one pair a scene, room to breathe
    scene.append(h("button", { class: "pt-pair" + (beat ? " beat" : ""), style: "left:62%;bottom:4%;--k:1.25", onclick: talk, "aria-label": pair.name }, [
      h("div", { class: "pt-figs" }, [h("img", { src: townFig(pair.a.pic), alt: pair.a.name }), h("img", { src: townFig(pair.b.pic), alt: pair.b.name })]),
      h("div", { class: "pt-tag" }, [h("b", {}, pair.name), h("small", {}, `${AIRank.text(pair.a.kyu)} & ${AIRank.text(pair.b.kyu)}${beat ? " · beaten" : ""}`)])]));
    talk();
  }
  if (pl.id === "shop") {
    // one gift per partner per game played (the Critic, round 1: gifts had no cap and no choice)
    const meP = st.partners[st.partner] || {}, giftOk = meP.giftAt == null || meP.giftAt < (st.played || 0);
    box.append(h("div", { class: "pt-panel" }, [h("div", { class: "cat-title" }, "Corner shop"), h("div", { class: "meta-sub" }, `A gift for ${pt.name} raises your bond.`), ...TOWN.gifts.map(gf =>
      (b => (b.disabled = st.coins < gf.coins || !giftOk, b))(h("button", { class: "pt-gift", onclick: () => {
        const s2 = Town.load(), me = s2.partners[s2.partner]; if (s2.coins < gf.coins || (me.giftAt != null && me.giftAt >= (s2.played || 0))) return;
        s2.coins -= gf.coins; me.bond = (me.bond || 0) + gf.bond; me.giftAt = s2.played || 0; Town.claim(s2); Town.save(s2); viewTown("shop");
      } }, `${gf.name} · +${gf.bond} bond · ${gf.coins} 🪙`))),
      giftOk ? "" : h("div", { class: "meta-sub" }, `${pt.name} has had a gift. Play a game together first.`)]));
  }
  if (pl.id === "hall") {
    const partners = h("div", { class: "pt-panel" }, [h("div", { class: "cat-title" }, "Partners"), ...Object.entries(TOWN.partners).map(([id, p]) => {
      const mine = st.partners[id];
      return h("div", { class: "pt-partner" + (st.partner === id ? " on" : "") + (mine ? "" : " locked") }, [
        mine ? townFace(id, "pt-face pt-face-big") : h("span", { class: "pt-face pt-face-big pt-face-unknown" }, "?"),
        h("b", {}, mine ? p.name : "???"), h("small", {}, mine ? ` ${AIRank.text(Town.kyuWith(id, st))}${Town.level(mine.bond || 0) ? ` (${AIRank.text(p.kyu)} + bond)` : ""} · ${p.style} · bond ${Town.level(mine.bond || 0)}` : " not met yet"),
        h("div", { class: "meta-sub" }, mine ? p.about : (TOWN.pairs.find(x => x.id === p.recruit) || {}).note || ""),
        mine && st.partner !== id ? h("button", { onclick: () => { st.partner = id; Town.save(st); viewTown("hall"); } }, "Team up") : ""]);
    })]);
    const board = h("div", { class: "pt-panel" }, [h("div", { class: "cat-title" }, "Notice board"), ...TOWN.goals.map(g =>
      h("div", { class: "pt-goal" + (st.goals[g.id] ? " done" : "") }, `${st.goals[g.id] ? "✓" : "○"} ${g.text} · ${g.coins} coins`))]);
    box.append(h("div", { class: "pt-panels pt-panels-2" }, [board, partners]));
  }
}
