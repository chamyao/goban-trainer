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
    { id: "kids", main: true, size: 9, spot: [24, 6, 0.72], name: "The Lee siblings", a: { name: "Minho", pic: "minho", kyu: 20, pro: "kitani" }, b: { name: "Jiwoo", pic: "jiwoo", kyu: 19, pro: "sakata" }, coins: 10,
      hi: "Two of us, two of you! We've been practising!", note: "Brother and sister. Just learned.",
      after: "You're really good! Will you show us that move again sometime?", lost: "Jiwoo: We won! Minho, we WON!" },
    { id: "rivals", main: true, spot: [43, 12, 0.95], name: "The skate crew", a: { name: "Dex", pic: "dex", kyu: 17, pro: "kato" }, b: { name: "Rio", pic: "rio", kyu: 16, pro: "chochikun" }, coins: 15,
      hi: "Board's free? Let's go. Loser buys drinks.", note: "Win, and one of their crowd might want to team up with you.",
      after: "Alright, alright. You two play like one person.", lost: "Dex: Drinks are on you. Come back anytime." },
    { id: "office", main: true, spot: [61, 4, 1], name: "Two from the office", a: { name: "Mr. Park", pic: "park", kyu: 13, pro: "chochikun" }, b: { name: "Ms. Ito", pic: "ito", kyu: 12, pro: "goseigen" }, coins: 20,
      hi: "Our lunch break is short. Shall we?", note: "Play every lunch hour, at the table by the fountain.",
      after: "Back to the spreadsheets. Same table tomorrow?", lost: "Ms. Ito: A good lunch break. Same time tomorrow, if you like." },
    { id: "club", main: true, spot: [80, 8, 1], name: "The go club seniors", a: { name: "Mr. Oh", pic: "oh", kyu: 10, pro: "sakata" }, b: { name: "Mrs. Han", pic: "han", kyu: 9, pro: "otake" }, coins: 30,
      hi: "Young people! Show us what you've learned.", note: "Win, and the girl who sketches them from the bench might ask to join you.",
      after: "Hmph. In my day... no. Well played. The club's door is open to you.", lost: "Mr. Oh: Not bad, young ones. Come back when the stones feel lighter." },
  ],
  // the story's pairs (the Critic, round 1: "no arc and no ending"; the user: "just go for an entertaining game"):
  // the rival pair, the Blue Hour duo, met at the skate park and the go club and waiting in the Cup final, and the Cup's
  // earlier rounds (pairs from town, at their Cup strength). place: where they're met; need: what opens them
  story: [
    { id: "rival1", rival: true, place: "skate", need: "rivals", bg: "match/rivals", name: "The Blue Hour duo", coins: 25,
      a: { name: "Dae-ho", pic: "daeho", kyu: 14, pro: "kato" }, b: { name: "Mina", pic: "mina", kyu: 13, pro: "goseigen" },
      hi: "Dae-ho: So you're the new pair everyone's talking about? We're entering the Cup too. Let's see if you're worth remembering.",
      note: "Two from across the river, here for the Society Cup. They play like they've rehearsed every move.",
      after: "Mina: ...Dae-ho, they read each other. Don't laugh it off.", lost: "Dae-ho: Come back when you've got more stamps." },
    { id: "rival2", rival: true, place: "club", need: "club", bg: "match/club", name: "The Blue Hour duo, again", coins: 35,
      a: { name: "Dae-ho", pic: "daeho", kyu: 9, pro: "kato" }, b: { name: "Mina", pic: "mina", kyu: 8, pro: "goseigen" },
      hi: "Mina: We heard you beat the seniors. So did we. The Cup's in a week.",
      note: "They've been practising. You can tell from how quiet Dae-ho is.",
      after: "Dae-ho: Fine. FINE. See you in the final. And only the final.", lost: "Mina: The final will be the same. Practise." },
    { id: "cup1", cup: 1, bg: "match/cup", name: "Cup quarter-final: the skate crew", coins: 30,
      a: { name: "Dex", pic: "dex", kyu: 11, pro: "kato" }, b: { name: "Rio", pic: "rio", kyu: 10, pro: "chochikun" },
      hi: "Dex: Cup rules. No drinks bet this time. Let's go.", after: "Rio: Win the whole thing, alright? Make it worth it.", lost: "Dex: Next season, then." },
    { id: "cup2", cup: 2, bg: "match/cup", name: "Cup semi-final: the go club seniors", coins: 40,
      a: { name: "Mr. Oh", pic: "oh", kyu: 8, pro: "sakata" }, b: { name: "Mrs. Han", pic: "han", kyu: 7, pro: "otake" },
      hi: "Mrs. Han: The Cup brings out the best in old bones. Don't go easy on us.", after: "Mr. Oh: Go on, then. The final's waiting.", lost: "Mrs. Han: Not this year, young ones." },
    { id: "cup3", cup: 3, rival: true, bg: "scene/cup-final", bg2: "match/cup", name: "Cup final: the Blue Hour duo", coins: 100,
      a: { name: "Dae-ho", pic: "daeho", kyu: 6, pro: "kato" }, b: { name: "Mina", pic: "mina", kyu: 5, pro: "goseigen" },
      hi: "Dae-ho: Told you it'd be us. Mina, let's finish it.", after: "Mina: ...Well played. Next season we'll be waiting.", lost: "Dae-ho: Ha! The Cup's ours. Come back next season." },
  ],
  // bond levels by name, and a short scene for each, told at the hall (the Critic, round 1: "bond is a number, not a
  // relationship"; Persona's ranks, Fire Emblem's supports)
  TIERS: ["Acquaintance", "Teammate", "Friend", "Trusted", "Close", "Kindred"],
  scenes: {
    hana: ["", "You moved in by the bridge, right? I've lived here forever. The park table's mine after four o'clock. Well, ours now.",
      "My grandfather taught me on a board with a cracked corner. I still keep it. Steady hands, he said. Don't chase.",
      "Can I tell you something? I froze at last year's Cup, first round. I played safe until there was nothing left to be safe about.",
      "I've been watching how you play. You take risks I'd never take. ...I think I like that. Maybe I'll take one too.",
      "Whatever happens at the Cup, this was the best season I've had at that table. Partner."],
    kai: ["", "You don't flinch when they push. Respect. Most people fold the first time Dex leans on them.",
      "I learned go from a phone app at three in the morning. Nobody taught me to be patient, so I never was.",
      "Mrs. Han told me my fights are all heart, no lungs. ...Okay, she's kind of right.",
      "Today I didn't cut when I wanted to. We won anyway. Weird feeling. Good feeling.",
      "Cup final, you and me? Calm first. Then we cut their board in half."],
    yuna: ["", "I sketch the hands, mostly. Faces lie, but the way someone puts a stone down doesn't.",
      "I almost went to art school instead. I still think a board is a canvas with rules.",
      "Can I draw you? You hold the stone like it's going to bite. ...It's endearing.",
      "My frameworks used to collapse because I wanted all of it. With you I can leave a corner and not mind.",
      "I painted us at the Cup table. I left the board empty. We'll fill it in."],
  },
  // what partners say during a game, now and then after their own move (the Critic: "partners don't act like partners")
  // calm lines after a quiet move, fighting ones only after a move in contact with their stones (the Critic, round 3:
  // "Cut! Right there!" after quiet moves)
  says: {
    hana: { calm: ["Steady. One move at a time.", "I'll shore up our corner.", "That group of ours is fine. Don't worry.", "Nice. I saw what you were doing."],
            fight: ["Careful. I'll answer this one solidly.", "No overplay. Just a firm block.", "They pushed; I'll hold the line."] },
    kai: { calm: ["Patience. I'm waiting for my moment.", "Quiet move. Don't get used to it.", "Fine, I'll build. For now."],
           fight: ["Cut! Right there!", "They're thin here. I'm going in.", "Ha! Let's see them answer that.", "Don't let them breathe."] },
    yuna: { calm: ["Look how wide our centre is getting.", "Leave the corners. The middle's ours.", "That shape could become something.", "Trust the framework."],
            fight: ["If they come in, we close the door.", "Let them fight inside our picture.", "Mm. A little brushwork right here."] },
  },
  // what a partner says about the fight on the board (fight.js FightRead: the weak groups, and what each move did to
  // them; the user: "for the purpose of guiding the character dialogue"). {where}: "the right side", "the top-left corner"…
  // _me: your partner's own move; _you: yours; _them: the challengers'
  // (each line says only what the reader knows: weak, shut in, running out, settling, safe, dead, an invasion of the
  // other side's area; nothing about walls or frameworks it never measured. The user: "theres also no wall to speak of")
  fight: {
    hana: {
      attack_me: ["Their group at {where} has no eyes yet. I'm going after it.", "Their group at {where} is in trouble. My turn to push.", "Their stones at {where} look thin. Let's see how they answer.", "Pressure on {where}. They have to answer that."],
      attack_you: ["Good move. Their group at {where} is in trouble now.", "Their group at {where} has no home yet. Nice.", "That hurt them at {where}.", "Ooh, {where} is wobbling. Keep going.", "I see it. Their group at {where} is under pressure."],
      threat: ["They're after our group at {where}. It still needs eyes.", "Careful, {where} is being closed in.", "They're leaning on our group at {where}.", "Our group at {where} is getting squeezed.", "I don't like how {where} looks. It's thin."],
      run_me: ["I'm taking our group at {where} out.", "Out we go from {where}.", "{where} needs air. I'm jumping out."],
      run_you: ["Good, out of there.", "Yes, out into the open. Phew."],
      run_them: ["Their group at {where} is running.", "They're heading out from {where}.", "{where} is on the move.", "They're trying to escape at {where}."],
      settle_me: ["I'll make a home at {where}. Two eyes and we stop worrying.", "Our group at {where} needs eyes. I'm on it.", "A small base at {where}. Enough to live, I hope."],
      settle_you: ["Nice, that gives {where} room for eyes.", "Good. That group can settle now."],
      settle_them: ["They're making a home at {where}.", "They're settling at {where}."],
      safe: ["Our group at {where} is alive now. Phew.", "Our group at {where} is settled. Okay!", "Our group at {where} has its eyes. Good.", "That's our group at {where} settled. Breathe.", "Our group at {where} won't die now."],
      escaped: ["Their group at {where} got away.", "{where} is safe for them now.", "They're out at {where}. Oh well.", "{where} lived. Can't win them all.", "It got away at {where}. We'll get the next one."],
      enclosed: ["Our group at {where} can't get out. We need two eyes right here.", "No way out at {where}. Count the eyes, slowly.", "{where} is shut in. Let's find two eyes.", "We're shut in at {where}. Let's find the vital point."],
      trapped: ["Their group at {where} is shut in. It has to live in a tiny space now.", "Their group at {where} is sealed. Two eyes will be hard now.", "Their group at {where} has nowhere to go now.", "They're shut in at {where}."],
      lost: ["We lost the group at {where}. Sorry, I misread it.", "{where} is gone. Let's keep our heads up."],
      kill: ["Their group at {where} is dead!", "That's {where} captured, more or less."],
      race: ["It's a race at {where}: their group or ours. Count liberties first.", "Neither group can live at {where}. Every liberty counts now."],
      invade: ["We're inside their area at {where}. Let's see if we can live.", "An invasion at {where}. Here goes."],
      invaded: ["They jumped into our area at {where}.", "An invader at {where}. Let's not let it live comfortably."],
    },
    kai: {
      attack_me: ["Their group at {where} has no eyes. I'm hunting it.", "Run, little group, run!", "Cap! Where are you going now?", "Chasing {where}. Run faster!", "No eyes at {where}? Too bad."],
      attack_you: ["Yes! Chase it! Don't let it breathe.", "Ha, {where} is in trouble. Keep swinging.", "That's it, keep hitting {where}!", "Nice shot. {where} is wobbling.", "They're scrambling at {where}. Love it."],
      threat: ["They're coming for {where}. Let them try.", "Okay, {where} is under fire. Hang in there.", "They want {where}? Come and take it.", "{where} is getting crowded.", "Hmm, {where} is under pressure. Fine. So's their stuff."],
      run_me: ["Getting {where} out. Then it's our turn to hit.", "Jumping out. Can't catch me in the open."],
      run_you: ["Run and look for a counterpunch.", "Good, out of the box. Now we bite back."],
      run_them: ["{where} is running scared. Don't stop now!", "They're fleeing!", "{where} is running. Chase it!", "Look at {where} scramble."],
      settle_me: ["Fine, eyes at {where}. Boring but safe.", "I'll give {where} a home so I can fight elsewhere."],
      settle_you: ["Okay, {where} can live. Now let's go hunting."],
      settle_them: ["They're hiding at {where}. Cowards."],
      safe: ["{where} lives. Now I'm free to cause trouble.", "Alive. Good. Where's the next fight?", "{where} is alive. Let's go break something.", "Safe at {where}. Now we attack.", "{where} made it. Good, I was bored of defending."],
      escaped: ["Argh, {where} got away. Next time.", "They slipped out at {where}. Whatever.", "They slipped out at {where}. Next time I bite harder.", "{where} got loose. Whatever, I'll find another."],
      enclosed: ["{where} is boxed in. Make eyes or start biting.", "We're trapped at {where}. Find something to capture.", "Boxed in at {where}. Fine, we fight our way out.", "{where} is trapped. Count fast, then bite."],
      trapped: ["{where} is in the cage! Don't open the door.", "They can't get out at {where}. Squeeze it.", "Nowhere to run at {where}!", "{where} is caged. Squeeze."],
      lost: ["Ugh, {where} died. My fault. I'll get it back.", "We lost {where}. Fine. Now I'm angry."],
      kill: ["{where} is dead! Ha!", "Got it! That group at {where} is ours."],
      race: ["Race at {where}! Count fast, play faster.", "It's them or us at {where}. Take their liberties!"],
      invade: ["We're in their house at {where}. Let's wreck it.", "Invasion! Live small or take something big."],
      invaded: ["Someone's in our yard at {where}. Kick them out.", "They dared to come in at {where}. Let's teach them."],
    },
    yuna: {
      attack_me: ["Their group at {where} has no eyes. I'm closing it in.", "I'm drawing a line around {where}.", "Their group at {where} looks unfinished. Let's push it."],
      attack_you: ["Lovely, their group at {where} is in trouble.", "Nice stroke. {where} is homeless now.", "Beautiful, {where} is boxed in a little more.", "That move squeezes {where}.", "Yes, {where} is struggling."],
      threat: ["They're drawing a box around {where}. Let's not live in it.", "Our {where} group is getting surrounded. It needs air or eyes.", "The lines around {where} are closing.", "{where} is being boxed in by them.", "Hmm, {where} is getting smaller."],
      run_me: ["Bringing {where} out to the open canvas.", "A jump out. Room to breathe."],
      run_you: ["Yes, out into the open.", "Good, out into open space."],
      run_them: ["{where} is running.", "Their group at {where} is heading out.", "{where} is wandering out into the open.", "They're on the move at {where}."],
      settle_me: ["A small home at {where}. Not pretty, but alive.", "Eyes at {where}, then back to the big picture."],
      settle_you: ["That gives {where} a base. Nice."],
      settle_them: ["They're settling at {where}."],
      safe: ["Our group at {where} is safe now. Back to the big picture.", "Alive. Good, I was getting nervous.", "Our group at {where} is settled.", "Our group at {where} has a home now. Lovely.", "Good, our group at {where} lives."],
      escaped: ["{where} slipped out of the frame.", "They got out at {where}. Oh well.", "{where} drifted out of reach.", "They're free at {where}."],
      enclosed: ["{where} has no way out. Let's find two eyes in it.", "Shut in at {where}. Careful brushwork now.", "{where} has no exit. Careful brushwork for two eyes.", "We're boxed in at {where}. Let's find the shape that lives."],
      trapped: ["Their group at {where} is shut in now. Don't let it make eyes.", "The door is closed on their group at {where}.", "Their group at {where} has no exit now.", "Their group at {where} is sealed in."],
      lost: ["We lost {where}. Deep breath, next fight.", "{where} is gone. Next stroke."],
      kill: ["{where} is ours! What a shape.", "Their group at {where} won't live."],
      race: ["A race at {where}. Count liberties, both sides.", "Neither group lives at {where}. Every liberty counts."],
      invade: ["We're inside their area at {where}. Light strokes.", "An invasion at {where}. Let's see if it lives."],
      invaded: ["They came into our area at {where}.", "An invader at {where}. Let's not let it settle."],
    },
  },
  // the notice board
  goals: [
    { id: "first", text: "Win your first pair game", coins: 10, done: s => s.won >= 1 },
    { id: "three", text: "Beat three different pairs", coins: 20, done: s => Object.keys(s.beat || {}).length >= 3 },
    { id: "all", text: "Collect all four stamps (beat every pair in town)", coins: 40, done: s => TOWN.pairs.every(p => (s.beat || {})[p.id]) },
    { id: "rival", text: "Beat the Blue Hour duo", coins: 30, done: s => !!((s.beat || {}).rival1 || (s.beat || {}).rival2) },
    { id: "champ", text: "Win the Society Cup", coins: 100, done: s => !!(s.cup && s.cup.champion) },
    { id: "bond", text: "Reach bond 3 with a partner", coins: 20, done: s => Object.values(s.partners || {}).some(p => Town.level(p.bond || 0) >= 3) },   // (bond level, as shown: not raw points)
    { id: "trio", text: "Win with three different partners", coins: 30, done: s => Object.keys(s.wonWith || {}).length >= 3 },
  ],
  // the gift shop: a gift raises a partner's bond
  gifts: [
    { id: "juice", name: "Juice from the machine", coins: 5, bond: 1 },
    { id: "snack", name: "Convenience-store snack", coins: 12, bond: 2 },
    { id: "book", name: "A go book", coins: 25, bond: 3 },
    // (the Critic, round 4: 280-350 coins piled up by the end with little to buy)
    { id: "tickets", name: "Tickets to a pro title match", coins: 60, bond: 4 },
    { id: "board", name: "A kaya board, their name on the drawer", coins: 120, bond: 6 },
  ],
  BOND: [0, 2, 5, 9, 14, 20],   // bond points for each level (a win +1, a gift +1 to +3, one gift a game: the Critic, round 2)
  PLAYED: 20,   // moves for a game to count as played (a loss pays, a gift may follow)
};

const Town = {
  KEY: "gt-town",
  load() {
    let s = null; try { s = JSON.parse(localStorage.getItem(this.KEY)) || null; } catch {}
    // (a season from before the sync: into the synced progress once, stamped old, so a copy saved anywhere since wins)
    if (s && !this.seeded) { this.seeded = 1; try { const p = loadProgress(); if (!p.town) { p.town = { s, at: 1 }; localStorage.setItem(PROGRESS_KEY, JSON.stringify(p)); if (typeof Sync !== "undefined") Sync.scheduleSave(); } } catch {} }
    return s;
  },
  // kept in this browser (gt-town) and with the synced progress (progress.town, stamped: the copy saved last wins), so a
  // game and the season follow you to another device (apo110: "pair games are these saved and syncd? it looks like my
  // game got wiped")
  save(s) {
    try { localStorage.setItem(this.KEY, JSON.stringify(s)); } catch {}
    try { const p = loadProgress(); p.town = { s, at: Date.now() }; localStorage.setItem(PROGRESS_KEY, JSON.stringify(p)); if (typeof Sync !== "undefined") Sync.scheduleSave(); } catch {}
  },
  // two copies of the season (this browser's, the synced one): the one further along wins, the one saved last only on a
  // tie (apo110: "I was playing the old people after defeating the mona duo for the first time but my progress reset":
  // the copy saved last won, so a new season started on another device, or an older one saved again, wiped the real
  // one). How far: games played and won, pairs beaten, Cups won, each only ever growing
  progress(t) { const s = t && t.s; if (!s) return -1; return (s.played || 0) + 2 * (s.won || 0) + 5 * Object.keys(s.beat || {}).length + 20 * ((s.cup || {}).champion || 0); },
  merge(l, r) {
    if (!r) return l; if (!l) return r;
    const a = this.progress(l), b = this.progress(r);
    return a !== b ? (b > a ? r : l) : (r.at || 0) > (l.at || 0) ? r : l;
  },
  // after a sync: the synced copy, when it's further along, becomes this browser's (this browser's kept aside first, the
  // last three, in gt-town-prev)
  adopt(t) {
    if (!t || !t.s) return;
    try {
      const old = localStorage.getItem(this.KEY);
      if (old) { const prev = JSON.parse(localStorage.getItem(this.KEY + "-prev") || "[]"); prev.unshift({ at: Date.now(), s: JSON.parse(old) }); localStorage.setItem(this.KEY + "-prev", JSON.stringify(prev.slice(0, 3))); }
      localStorage.setItem(this.KEY, JSON.stringify(t.s));
    } catch {}
  },
  fresh(name) { return { name, coins: 0, partner: "hana", partners: { hana: { bond: 0 } }, won: 0, beat: {}, wonWith: {}, goals: {}, game: null }; },
  // a partner's strength with you: one rank stronger per bond level (the user: "the bond should also increase strength,
  // lets say 1 rank per bond")
  kyuWith(id, st) { return TOWN.partners[id].kyu - this.level(((st.partners || {})[id] || {}).bond || 0); },
  level(pts) { let l = 0; TOWN.BOND.forEach((n, i) => { if (pts >= n) l = i; }); return l; },
  // any pair by id (town pairs, rival meetings, Cup rounds)
  pair(id) { return TOWN.pairs.find(p => p.id === id) || TOWN.story.find(p => p.id === id); },
  // a town pair as it plays now: beaten pairs come back a rank stronger each time, for more coins (a rematch ladder; the
  // Critic: "two pairs per place, or a rematch ladder ... so the 20k and the 10k both have a middle game")
  now(p, st) {
    if (!p.main) return p;
    const n = Math.min(5, ((st.beat || {})[p.id] || 0));
    return n ? { ...p, a: { ...p.a, kyu: p.a.kyu - n }, b: { ...p.b, kyu: p.b.kyu - n }, coins: p.coins + 5 * n, ladder: n } : p;
  },
  stamps(st) { return TOWN.pairs.filter(p => (st.beat || {})[p.id]).length; },
  // the next thing to do, with where it is: a talk waiting, a rival waiting, the next stamp, the Cup
  next(st) {
    const B = st.beat || {}, pt = TOWN.partners[st.partner], me = (st.partners || {})[st.partner] || {};
    const at = id => TOWN_PLACES.find(pl => pl.id === id);
    if (Town.level(me.bond || 0) > (me.seen || 0)) return { text: `${pt.name} has something to tell you at the Society Hall`, place: "hall" };
    const p = TOWN.pairs.find(x => !B[x.id]);
    if (p) { const pl = TOWN_PLACES.find(x => x.pair === p.id); return { text: `Win the stamp from ${p.name.replace(/^The /, "the ")} at the ${pl.name}`, place: pl.id, pair: p.id }; }
    // the rivals: optional, after the stamps (the Critic, round 3: shown as the next step, they walled a 20k)
    for (const r of TOWN.story.filter(x => x.place && !x.cup)) if (B[r.need] && !B[r.id]) return { text: `Optional: ${r.name.replace(/, again$/, "")} are waiting at the ${at(r.place).name}`, place: r.place, pair: r.id };
    const c = st.cup || {}, R = ["", "quarter-final", "semi-final", "final"], n = (c.round || 0) + 1;
    return c.champion && !c.round ? { text: "You're the champions. Defend the Cup at the hall, or take on the stronger rematches around town", place: "hall", pair: "cup1" }
      : { text: `The Society Cup: the ${R[n]} waits at the hall`, place: "hall", pair: "cup" + n };
  },
  // the bond as shown: its level, name, and the points toward the next
  bondView(pts) { const l = this.level(pts), next = TOWN.BOND[l + 1]; return { l, name: TOWN.TIERS[l], at: pts, next, frac: next == null ? 1 : (pts - TOWN.BOND[l]) / (next - TOWN.BOND[l]) }; },
  // story pairs met at a place, once their need is beaten
  met(pl, st) { return TOWN.story.filter(p => p.place === pl.id && (st.beat || {})[p.need]); },
  // goals newly met pay out once
  claim(s) {
    const got = [];
    for (const g of TOWN.goals) if (!s.goals[g.id] && g.done(s)) { s.goals[g.id] = 1; s.coins += g.coins; got.push(g); }
    return got;
  },
};

// the art (Graphics, assets/town/): waist-up portraits (people/<id>), full-body figures for the scene (figures/<id>)
// which way each portrait looks (assets/town/people): the ones looking left and the ones looking right; the rest face
// front. A figure beside the board turns toward it (the user: "if they profile to one side that they face the
// board"): your partner on the left looks right, the opponents on the right look left; the others are mirrored
// each portrait's scale, so the heads come out one size (the user: "the sizes vary too much"): the portraits are framed
// differently (Minho's head is half his picture, Dae-ho's under a third), measured as the head's share of the
// picture's height; shown by height x this, standing on the bottom edge, so the children come out shorter
const TOWN_HEAD = { daeho: 1.23, dex: 1.03, han: 1.03, ito: 0.97, jiwoo: 0.86, mina: 1.09, minho: 0.78, oh: 1.06, park: 1.15, rio: 1.03, hana: 0.9, kai: 1.15, yuna: 0.9 };
const townHeadK = id => TOWN_HEAD[id] || 1;
const TOWN_FIGHT_LIVE = true;   // the fight reader (fight.js) behind your partner's lines (checked on a pro game: docs/fight-reader.md)
const TOWN_LOOKS = { left: new Set(["kai", "yuna", "ito", "mina", "minho"]), right: new Set(["hana", "daeho", "dex", "han", "jiwoo", "rio"]) };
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
async function townPolicy(g, who) {
  const grid = g.replay().grid, sz = g.S.size, me = g.toMove();
  // 19x19, the main game (the user: "we should progress up to 19x19 as the main game anyway, 9x9 should just be an
  // intro"): the character's own pro-style network (aiplay.js OwnPlay, the 7k or 10k version), so they play in its style
  if (sz === 19 && who && who.pro) {
    const tier = who.kyu <= 8 ? "7k" : "10k";
    const a = await OwnPlay.analyze(g, grid, me, AI_TIERS[tier].url(who.pro));
    return { pol: a.policy || [], grid, sz, me, own: tier === "7k" ? 7 : 11, value: a.value };
  }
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
  // a new match from a place, asked first when a game is under way (it would replace it: apo110, "my game got wiped")
  go(pairId) {
    const st0 = Town.load(), on = st0 && st0.game && st0.game.phase !== "finished" && st0.game.pair;
    if (on && !confirm(`Your game against ${on.a.name} & ${on.b.name} is still going (move ${st0.game.moves.length}). Start a new one instead?`)) { location.hash = "#/town/play"; return; }
    this.start(pairId);
  },
  start(pairId) {
    const st = Town.load(), pair = Town.now(Town.pair(pairId), st), pid = st.partner, pt = TOWN.partners[pid];
    const S = FriendPlay.fresh({ size: pair.size || 19, T: null, hostColor: BLACK, names: { [BLACK]: st.name || "You" }, listed: false });
    S.phase = "play";
    S.pair = { id: pair.id, partnerId: pid, partner: { name: pt.name, kyu: Town.kyuWith(pid, st), pro: pt.pro }, a: pair.a, b: pair.b,
      bg: pair.bg || `match/${pair.id}`, bg2: pair.bg2, coins: pair.coins, cup: pair.cup || 0, rival: !!pair.rival };
    // hints (the user: "for each bond level, you can give or recieve an additional hint per game"): one per bond level,
    // either asked of your partner (where they'd play your move) or given to them (you tap their next move)
    S.hints = Town.level((st.partners[pid] || {}).bond || 0); S.hintsUsed = 0;
    if (((st.streak || {})[pair.id] || 0) >= 2) { S.hints += 1; S.toughHint = 1; }   // (two losses in a row to them: one more, from your partner's sympathy)
    st.game = S; Town.save(st);
    this.game = pairGame(S, { role: "host", color: BLACK, token: null }); this.watch();
    // their opening line: a talk card with their face (the Critic, round 4: the final opened on a grey status line)
    const hi = /^([A-Z][\w. -]+): "?(.*?)"?$/.exec(pair.hi) || [];
    this.opener = { pic: hi[1] === pair.b.name ? pair.b.pic : pair.a.pic, name: hi[1] || pair.a.name, text: hi[1] ? hi[2] : pair.hi };
    this.status = ""; this.offer = false; this.view = null;
    // already on the board (a game started from the result panel): no hashchange, so draw the new game here (Testing:
    // "Play them again" ran the new game unseen behind the old result)
    if (location.hash === "#/town/play") viewTownPlay(); else location.hash = "#/town/play";
  },
  resume() { const st = Town.load(); if (!st || !st.game) return false; this.game = pairGame(st.game, { role: "host", color: BLACK, token: null }); this.watch(); return true; },
  // the fight on the board, read in the background after every move (fight.js), for your partner's lines
  watch() {
    if (!TOWN_FIGHT_LIVE && !this.fightDebug()) { this.reader = null; return; }   // (until it's checked on real games: only with gt-fight on)
    // (on 9x9 the challengers' moves come from the same engine: the reader waits for your turn; Testing, round 7)
    const g = this.game; this.reader = FightRead.tracker((ev, now) => this.onFight(g, ev, now),
      { canRun: () => this.game !== g || g.S.size === 19 || g.phase !== "play" || g.myTurn }); this.look();
  },
  look() {
    const g = this.game; if (!g || !this.reader || g.phase !== "play" || typeof FightRead === "undefined") return;
    this.reader.see({ grid: g.replay().grid, sz: g.S.size, toMove: g.toMove(), komi: g.S.komi, n: g.S.moves.length,
      moves: g.S.moves.map(([c, r], i) => ({ c, r, color: g.colorOf(i), seat: g.seat(i) })) });
  },
  // the most important thing that happened, said by your partner: not in the first moves of the game (lone stones
  // aren't groups yet), not about a reading fallen behind, not the same thing twice; a line a round at most, unless a
  // group lives, dies or is shut in
  fightDebug() { try { return localStorage.getItem("gt-fight") === "1"; } catch { return false; } },
  onFight(g, ev, now) {
    if (this.game !== g) return;
    if (this.fightDebug()) { this.fightLog = `Read at move ${now.n}: ` + (ev.map(e => `${e.type} (${e.us ? "ours" : "theirs"}, ${e.place})`).join(" · ") || "nothing new"); this.emit(); }
    if (g.phase !== "play") return;
    const S = g.S, n = S.moves.length, pid = S.pair.partnerId, L = (TOWN.fight || {})[pid];
    const talk = () => { const t = this.pendingTalk; this.pendingTalk = null; if (t && n - t.k < 8 && !(this.bubble && this.bubble.k > t.k)) { this.bubble = { text: t.text, k: n }; g.S.saidAt = n; this.emit(); } };
    if (!ev.length || !L) return talk();
    const RANK = { lost: 9, kill: 9, race: 8, enclosed: 7, trapped: 7 };
    S.said = S.said || {}; S.gone = S.gone || [];
    const gone = new Set(S.gone);
    const e = ev.find(x => {
      const big = RANK[x.type] >= 7;
      if (now.n < (S.size === 19 ? 16 : 6) && !RANK[x.type]) return false;
      if (n - now.n > (S.size === 19 ? 9 : 6) && !big) return false;   // (a reading fallen more than a round and a half behind: only the big news)
      if ((x.type === "lost" || x.type === "kill") && x.stones.some(i => gone.has(i))) return false;
      if (!big && this.bubble && n - this.bubble.k < 4) return false;   // (a line a round, small talk included; Testing, round 8)   // (a group dies once; Testing: said twice after flip-flopping)
      if (S.said[x.key] != null && n - S.said[x.key] < 16) return false;
      if (S.said[x.type + x.place] != null && n - S.said[x.type + x.place] < (x.type === "lost" || x.type === "kill" ? 30 : 10)) return false;   // (a death in one place: once in 30 moves; Testing, round 11: one corner "captured" 3x)
      // (the user: "the partner diaologue frequency is too hign", "even rarer": a line every 20 moves at most, the big
      // news every 10)
      return S.saidAt == null || n - S.saidAt >= (big ? 10 : 20);
    });
    if (!e) return talk();
    const who = e.by === 2 ? "_me" : e.by === 0 ? "_you" : "_them";
    const key = L[e.type + who] ? e.type + who : L[e.type] ? e.type : e.type + "_you", lines = L[key];
    if (!lines || !lines.length) return talk();
    // the line said least so far this game (Testing: the same few lines came back 3-5 times a game)
    S.used = S.used || {};
    const order = lines.map((_, i) => (i + n + (S.created || 0)) % lines.length), pick = order.reduce((b, i) => (S.used[key + i] || 0) < (S.used[key + b] || 0) ? i : b, order[0]);
    S.used[key + pick] = (S.used[key + pick] || 0) + 1;
    const text = lines[pick].replace(/\{where\}/g, e.place);
    S.said[e.key] = n; S.said[e.type + e.place] = n; S.saidAt = n; this.pendingTalk = null;
    if (e.type === "lost" || e.type === "kill") S.gone = [...gone, ...e.stones];
    this.bubble = { text: text.charAt(0).toUpperCase() + text.slice(1), k: n, fight: e.type }; this.emit();
  },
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
    if (this.game.S.phase === "stone removal") this.markDead(); else this.look();
  },
  hintsLeft() { const S = this.game.S; return Math.max(0, (S.hints || 0) - (S.hintsUsed || 0)); },
  // receive: your partner's network, at its full strength, on your move; a green mark where they'd play it
  async askHint() {
    const g = this.game; if (!g.myTurn || g.S.guiding || !this.hintsLeft() || this.thinking) return;
    const P = g.S.pair, seq0 = g.S.seq;
    this.thinking = true; this.status = `${P.partner.name} is thinking about your move…`; this.emit();
    try {
      const { pol, sz, own } = await townPolicy(g, P.partner);
      if (this.game !== g || g.S.seq !== seq0) return;
      let best = -1, top = -1;
      for (let i = 0; i < sz * sz; i++) if (pol[i] > top && g.legal(i % sz, Math.floor(i / sz))) { top = pol[i]; best = i; }
      // in their own style (the Critic: a 13k partner suggesting pro moves breaks the fiction): among the network's best
      // few (half the best's policy or more, up to 3), the one their style likes
      if (best >= 0 && !own) {   // (19x19: their own network's choice is already their style)
        const grid = g.replay().grid, st = TOWN_STYLE[P.partner.pro] || "calm";
        const few = []; for (let i = 0; i < sz * sz; i++) if (pol[i] >= top * 0.5 && g.legal(i % sz, Math.floor(i / sz))) few.push(i);
        few.sort((p, q) => pol[q] - pol[p]);
        let bf = -1e9; few.slice(0, 3).forEach((i, r) => { const f = aiFit(st, grid, BLACK, sz, i % sz, Math.floor(i / sz), r); if (f > bf) { bf = f; best = i; } });
      }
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
  // the game's history (apo110: "should be able to view the move history in the game"): view = moves shown, null = live
  view: null,
  viewAt(g) {
    const n = g.S.moves.length; if (this.view == null || this.view >= n) return null;
    let grid = g.blank(), last = null;
    for (let i = 0; i < this.view; i++) { const [c, r] = g.S.moves[i]; last = null; if (c < 0) continue; grid = applyMove(grid, c, r, g.colorOf(i)) || grid; last = [c, r]; }
    return { grid, last };
  },
  step(d) {
    const g = this.game, n = g.S.moves.length, v = this.view == null ? n : this.view;
    const to = d === -Infinity ? 0 : d === Infinity ? n : Math.max(0, Math.min(n, v + d));
    this.view = to >= n ? null : to; this.emit();
  },
  overlay(goban, g) {
    // the last round's stones numbered (four moves: yours, theirs, your partner's, theirs), so a move is easy to follow
    const upto = this.view == null ? g.S.moves.length : this.view, { grid } = this.viewAt(g) || g.replay();
    for (let i = Math.max(0, upto - 4); i < upto; i++) {
      const [c, r] = g.S.moves[i]; if (c < 0 || grid[r][c] === EMPTY) continue;
      goban.el("text", { x: goban.px(c), y: goban.py(r) + goban.cell * 0.15, "text-anchor": "middle", "font-size": goban.cell * (i + 1 >= 100 ? 0.36 : 0.44), "font-weight": 700,
        fill: grid[r][c] === BLACK ? "#fff" : "#111", "pointer-events": "none", class: "pt-num" }).textContent = String(i + 1);
    }
    // the fight reader's view, for checking it (localStorage gt-fight = "1"): the weak groups ringed (yellow; red when
    // shut in), the dead ones crossed, the last things it saw under the board
    const fr = this.reader && this.reader.last;
    if (fr && this.view == null && this.fightDebug())
      for (const d of fr.dragons) {
        if (d.status === "safe" || (d.stones.length < 2 && d.status !== "dead")) continue;
        for (const i of d.stones) {
          const x = goban.px(i % fr.sz), y = goban.py(Math.floor(i / fr.sz)), rr = goban.cell * 0.5;
          if (d.status === "dead") goban.el("path", { d: `M${x - rr * .5} ${y - rr * .5}L${x + rr * .5} ${y + rr * .5}M${x + rr * .5} ${y - rr * .5}L${x - rr * .5} ${y + rr * .5}`, stroke: "#868e96", "stroke-width": 3, "pointer-events": "none" });
          else goban.el("circle", { cx: x, cy: y, r: rr, fill: "none", stroke: d.enclosed ? "#e03131" : "#f59f00", "stroke-width": 3, "pointer-events": "none", class: "pt-weak" });
        }
      }
    if (this.view != null) return;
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
    if (this.bubble && k >= this.bubble.k + 4) this.bubble = null;   // (a line stays a round)
    this.thinking = true; this.status = `${who.name} is thinking…`; this.emit(); let failed = false;
    const seq0 = g.S.seq, t0 = Date.now(), think = (g.S.size === 19 ? 1000 + Math.random() * 800 : 1200 + Math.random() * 1200) + (seat === 3 ? 1000 : 0);   // (seat 3 answers your partner: a second more to take their move in; apo110, "time to take in my partners move")   // (a 19x19 game is long: quicker seats)
    try {
      const { pol, grid, sz, me, own, value } = await townPolicy(g, who);
      // a hopeless game (the Critic, round 4: a 20k loss dragged on 154 moves to W+88.5): once the opponents' own reading
      // is sure for a while, late in the game, your partner offers to call it, once a game
      if (sz === 19 && (seat === 1 || seat === 3) && typeof value === "number" && !g.S.offered) {
        g.S.sure = value > 0.8 ? (g.S.sure || 0) + 1 : 0;
        if (g.S.sure >= 4 && k >= 90) { g.S.offered = 1; this.offer = true; }
      }
      // the challengers resign a lost game (the user: "can you implement resignation by the bots"): both their networks
      // sure it's lost (their latest readings averaging under -0.8, neither above -0.7) four of their turns running,
      // from move 100. (Each net reads a lost game its own way: one of every pair never went under -0.9; Testing,
      // round 8)
      if (sz === 19 && (seat === 1 || seat === 3) && typeof value === "number") {
        g.S.vals = Object.assign({}, g.S.vals, { [seat]: value });
        const v1 = g.S.vals[1], v3 = g.S.vals[3], both = v1 != null && v3 != null;
        g.S.down = both && (v1 + v3) / 2 < -0.8 && Math.max(v1, v3) < -0.7 ? (g.S.down || 0) + 1 : 0;
        if (g.S.down >= 4 && k >= 100) {
          const wait = think - (Date.now() - t0); if (wait > 0) await new Promise(r => setTimeout(r, wait));
          if (this.game !== g || g.phase !== "play" || g.S.seq !== seq0) return;
          const P2 = g.S.pair;
          this.change(S => { S.phase = "finished"; S.result = { winner: BLACK, how: "resignation", text: "B+R" }; });
          this.status = `${P2.a.name} and ${P2.b.name} resign. ` + (this.status || "");
          return;
        }
      }
      if (this.game !== g || g.phase !== "play" || g.S.seq !== seq0) return;
      const legal = [];
      for (let i = 0; i < sz * sz; i++) if (pol[i] >= 0 && g.legal(i % sz, Math.floor(i / sz))) legal.push(i);
      const passP = pol[sz * sz] ?? 0, topP = legal.reduce((m, i) => Math.max(m, pol[i]), 0);
      let pick = null;
      if (legal.length && passP < topP) {
        // the strength: a share of the legal points drawn at random, the network's favourite of them (aiplay.js aiShare,
        // calibrated on 19x19: to tune for 9x9); then the style's lean among the best few drawn (half the best's policy
        // or more, up to 4), as the avatars played before their own networks
        // (19x19, a character's own network: its strength is its version's, about 7k or 11k; weaker characters draw a
        // smaller share, as the avatars' versions do, and the style is the network's own, no lean needed)
        const share = own ? Math.max(0.2, Math.min(1, 1 - 0.07 * (who.kyu - own))) : aiShare(who.kyu);
        const n = Math.max(1, Math.min(legal.length, Math.round(share * legal.length)));
        for (let i = 0; i < n; i++) { const j = i + Math.floor(Math.random() * (legal.length - i)); [legal[i], legal[j]] = [legal[j], legal[i]]; }
        const drawn = legal.slice(0, n).sort((p, q) => pol[q] - pol[p]);
        let best = drawn[0], topF = -1e9;
        const st = TOWN_STYLE[who.pro] || "calm";
        if (!own) drawn.slice(0, 4).filter(i => pol[i] >= pol[drawn[0]] * 0.5).forEach((i, r) => { const f = aiFit(st, grid, me, sz, i % sz, Math.floor(i / sz), r) + Math.random() * 0.4; if (f > topF) { topF = f; best = i; } });
        pick = { x: best % sz, y: Math.floor(best / sz) };
        const lastPass = k && g.S.moves[k - 1][0] < 0;
        if (lastPass && pol[best] < 0.02 && passP > pol[best]) pick = null;
      }
      const wait = think - (Date.now() - t0); if (wait > 0) await new Promise(r => setTimeout(r, wait));
      if (this.game !== g || g.phase !== "play" || g.S.seq !== seq0) return;
      this.status = pick ? "" : `${who.name} passes.`;
      // your partner says something now and then after their own move (their 2nd, 5th, 9th and 13th)
      // your partner speaks now and then after their own move, in a bubble, until their next turn: a fighting line only if
      // the move touched one of their stones
      const at = [1, 25].indexOf(Math.floor(k / 4));   // (small talk twice a game, after a quiet 24 moves)
      if (pick && seat === 2 && at >= 0 && !(g.S.saidAt != null && k - g.S.saidAt < 24)) {   // (small talk, when the fight has been quiet)
        const touch = [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([dx, dy]) => { const x = pick.x + dx, y = pick.y + dy; return x >= 0 && y >= 0 && x < sz && y < sz && grid[y][x] === WHITE; });
        const L = (TOWN.says[P.partnerId] || {})[touch ? "fight" : "calm"] || [];
        if (L.length) {
          const t = { text: L[(at + (g.S.created || 0)) % L.length], k };
          // with the reader on, small talk waits for its next reading to find nothing to say (a fight line comes first;
          // Testing: both landed on one move), or 5 s if no reading comes
          if (this.reader) { this.pendingTalk = t; setTimeout(() => { if (this.pendingTalk === t && this.game === g) { this.pendingTalk = null; if (!(this.bubble && this.bubble.k >= t.k)) { this.bubble = { text: t.text, k: g.S.moves.length }; g.S.saidAt = g.S.moves.length; this.emit(); } } }, 5000); }
          else { this.bubble = t; g.S.saidAt = k; }
        }
      }
      this.play(pick ? pick.x : -1, pick ? pick.y : -1);
    } catch (e) {
      console.error("[town]", e); this.status = `${who.name} couldn't move: ${e.message || e} (tap Retry)`; failed = true;
    } finally {
      this.thinking = false; this.idleAt = failed ? 0 : Date.now(); this.emit();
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
    const pair = Town.pair(S.pair.id), pid = S.pair.partnerId, pt = TOWN.partners[pid], coinsWin = S.pair.coins || pair.coins;
    const won = S.result && S.result.winner === BLACK, played = won || S.moves.length >= (S.size === 19 ? 60 : TOWN.PLAYED), lines = [];
    const openBefore = TOWN_PLACES.filter(pl => townOpen(pl, st)).map(pl => pl.id), cupOpenBefore = Town.stamps(st) >= 4;
    st.partners[pid] = st.partners[pid] || { bond: 0 };
    const b0 = st.partners[pid].bond || 0, O = { won, coins: 0, partner: pid, goals: [], opened: [] };
    if (won) {
      st.coins += coinsWin; O.coins = coinsWin; st.won = (st.won || 0) + 1; st.beat[pair.id] = (st.beat[pair.id] || 0) + 1; st.wonWith[pid] = 1;
      st.partners[pid].bond = b0 + 1;
      O.line = `${pt.name}: "${pt.win}"`; O.their = pair.after;
      for (const [id, p] of Object.entries(TOWN.partners)) if (p.recruit === pair.id && !st.partners[id]) { st.partners[id] = { bond: 0 }; O.recruit = id; }
    } else if (played) {   // a loss played out: a little, for the effort
      st.coins += 2; O.coins = 2; O.line = `${pt.name}: "${pt.lose}"`; O.their = pair.lost;
    } else {   // resigned early (the Critic, round 1: twenty instant resigns took a partner to bond 5 in a minute)
      O.early = true; O.resigned = !!(S.result && S.result.how === "resignation"); O.line = `${pt.name}: "${pt.lose}"`;   // (a game scored before then: lost, too short to count; Testing)
    }
    if (played) st.played = (st.played || 0) + 1;   // (a game played: a gift may be given again)
    st.streak = st.streak || {}; st.streak[pair.id] = won ? 0 : (st.streak[pair.id] || 0) + (played ? 1 : 0);   // (losses in a row to this pair)
    // the Cup: a win goes on to the next round, the final makes you champion; a loss ends this run
    if (pair.cup) {
      st.cup = st.cup || { round: 0 };
      if (won) { st.cup.round = pair.cup; if (pair.cup === 3) { st.cup.champion = (st.cup.champion || 0) + 1; st.cup.round = 0; O.champion = true; } else O.cupNext = pair.cup + 1; }
      else { st.cup.round = pair.cup - 1; O.cupOut = pair.cup; }   // (try that round again; the Critic: a lost final shouldn't mean three more games)
    }
    O.bond = { from: b0, to: st.partners[pid].bond };
    O.goals = Town.claim(st).map(g => ({ text: g.text, coins: g.coins }));
    O.opened = TOWN_PLACES.filter(pl => townOpen(pl, st) && !openBefore.includes(pl.id)).map(pl => pl.name);
    O.cupOpen = !cupOpenBefore && Town.stamps(st) >= 4;
    O.stamp = won && pair.main && st.beat[pair.id] === 1;
    S.outcome = O;
    st.game = S; Town.save(st);
    lines.push(won ? `You won! +${O.coins} coins.` : O.early ? (O.resigned ? "Resigned early: no coins or bond this time." : "You lost. Too short to count: no coins or bond this time.") : "You lost this one. +2 coins.", O.line);
    this.status = lines.join(" ");
  },
  quietTurn: true,   // (playGame: whose move it is, said once, in our panel)
  noLobby: true,   // (playGame: no "Back to lobby" here, "Back to town" instead)
  review(g, err) { FriendPlay.review(g, err); },
  finishedButtons() { return [h("button", { class: "primary", onclick: () => {   // back to where the game was played (the hall for the Cup)
    const st = Town.load(), id = st && st.game && st.game.pair && st.game.pair.id, pr = id && Town.pair(id);
    const pl = pr && (TOWN_PLACES.find(x => x.pair === id) || TOWN_PLACES.find(x => x.id === (pr.cup ? "hall" : pr.place)));
    if (st) { st.game = null; Town.save(st); } location.hash = pl ? `#/town/${pl.id}` : "#/town";
  } }, "Back to town")]; },
};

// the challengers fit under the side panel (the user: "you can resize to smaller if that was the issue"): both scaled
// down together, heads still one size, as far as the room below the panel needs, not below 140 px for the scale
const townFitFoes = (() => {
  let on = false, raf = 0;
  function fit() {
    raf = 0;
    const box = document.querySelector(".pt-foes"), aside = document.querySelector("#root .pt-play aside");
    if (!box || !aside || getComputedStyle(box).display === "none") return;
    box.style.removeProperty("--pt-fb"); box.classList.remove("pt-foes-off");
    const imgs = [...box.querySelectorAll("img")], ks = imgs.map(im => +(im.style.getPropertyValue("--k") || 1));
    const full = imgs.length ? imgs[0].getBoundingClientRect().height / ks[0] : 0; if (!full) return;
    // (only where they stand under the panel; no floor: too small to read under 100 px, they step out of sight rather
    // than cover the panel. Testing, round 13: the 140 px floor put Park over "Resign" at 1280x720)
    const A = aside.getBoundingClientRect(), B = box.getBoundingClientRect();
    if (B.left >= A.right || B.right <= A.left) return;
    const room = innerHeight - A.bottom - 10, need = Math.max(...ks), base = Math.min(full, room / need);
    if (base < 100) { box.classList.add("pt-foes-off"); return; }
    if (base < full - 1) box.style.setProperty("--pt-fb", base + "px");
  }
  const later = () => { if (!raf) raf = requestAnimationFrame(fit); };
  return { on() { later(); if (!on) { on = true; addEventListener("resize", later); addEventListener("scroll", later, { passive: true }); } }, fit: later };
})();

// ---------------------------------------------------------------- the pages
// a bond bar: level name and the points toward the next
const townBond = (pts, small) => { const v = Town.bondView(pts); return h("span", { class: "pt-bond" + (small ? " small" : "") }, [
  h("span", { class: "pt-bond-name" }, `Bond ${v.l} · ${v.name}`), h("span", { class: "pt-bond-bar" }, [h("i", { style: `width:${Math.round(v.frac * 100)}%` })]),
  h("small", {}, v.next == null ? "max" : `${v.at}/${v.next}`)]); };
// the result of a game, as a panel (the Critic, round 1: "the result is one run-on grey sentence")
function townResult(g) {
  const O = g.S.outcome, pt = TOWN.partners[O.partner], sc = g.S.result && g.S.result.text;
  const rows = [
    h("div", { class: "pt-res-head " + (O.won ? "won" : "lost") }, O.champion ? "🏆 Society Cup champions!" : O.won ? `You won${sc ? ` · ${sc}` : ""}` : O.early && O.resigned !== false ? "Resigned" : `You lost${sc ? ` · ${sc}` : ""}`),
    O.champion ? "" : h("div", { class: "pt-res-line" }, [townFace(O.partner, "pt-face pt-face-big"), h("span", {}, O.line)]),   // (the Critic, round 4: the Cup ending says it)
    O.their ? h("div", { class: "pt-res-their" }, /^[A-Z][\w. -]+: /.test(O.their) ? O.their : `"${O.their}"`) : "",
    h("div", { class: "pt-res-row" }, [h("span", {}, O.early ? (O.resigned !== false ? "No coins or bond for an early resign." : "Too short to count: no coins or bond.") : `🪙 +${O.coins}`), O.early ? "" : townBond(O.bond.to, true)]),
    Town.level(O.bond.to) > Town.level(O.bond.from) ? h("div", { class: "pt-res-up" }, `${pt.name}: bond level ${Town.level(O.bond.to)}, ${TOWN.TIERS[Town.level(O.bond.to)]}! +1 rank and +1 hint. A new talk waits at the hall.`) : "",
    O.stamp ? h("div", { class: "pt-res-up" }, `Stamp collected! (${Town.stamps(Town.load() || {})}/4)`) : "",
    ...O.goals.map(x => h("div", { class: "pt-res-goal" }, `✓ ${x.text} · +${x.coins} coins`)),
    O.recruit ? h("div", { class: "pt-res-up" }, `${TOWN.partners[O.recruit].name} wants to team up with you! Meet at the hall.`) : "",
    ...O.opened.map(n => h("div", { class: "pt-res-up" }, `${n} is open on the map →`)),
    O.cupOpen ? h("div", { class: "pt-res-up" }, "All four stamps! The Society Cup is open at the hall.") : "",
    O.cupNext ? h("div", { class: "pt-res-up" }, `On to the ${O.cupNext === 2 ? "semi-final" : "final"}!`) : "",
    O.cupOut ? h("div", { class: "pt-res-goal" }, `Not this time. The ${["", "quarter-final", "semi-final", "final"][O.cupOut]} waits for you at the hall: try it again whenever you're ready.`) : "",
    O.champion ? h("div", { class: "pt-res-champ" }, O.partner === "hana"
      ? "The whole hall stands. Hana grips the trophy with both hands and laughs. \"I didn't freeze. Not once.\" Mina nods once; Dae-ho pretends not to. The town's pairs will be back next season, stronger, and so will you."
      : `The whole hall stands. In the front row Hana is on her feet, cheering louder than anyone: "Next season it's you and me at that table. I'm not freezing again." Mina nods once; Dae-ho pretends not to. ${TOWN.partners[O.partner].name} grins at you over the trophy.`) : "",
  ];
  const clear = () => { const st = Town.load(); if (st) { st.game = null; Town.save(st); } return st; };
  const again = !O.won && g.S.pair ? h("button", { onclick: () => { clear(); TownPlay.start(g.S.pair.id); } }, g.S.pair.cup ? "Try this round again" : "Play them again") : "";
  const stNow = Town.load(), nx = stNow && Town.next(stNow);
  const cupGo = O.cupNext ? h("button", { class: "primary", onclick: () => { clear(); TownPlay.start("cup" + O.cupNext); } }, `Play the ${O.cupNext === 2 ? "semi-final" : "final"} now`) : "";
  const next = !cupGo && nx ? h("button", { class: "primary", onclick: () => { clear(); location.hash = `#/town/${nx.place}`; } }, `Next: ${nx.text} →`) : "";
  return h("div", { class: "pt-result" }, [...rows, h("div", { class: "pt-res-btns" }, [cupGo, next, again])]);
}

function viewTownPlay() {
  crumbs.textContent = ""; root.textContent = "";
  crumbs.append(h("a", { href: "#/town" }, "Baduk Society"), " / ", "Pair go");
  const P = TownPlay, wrap = h("div", { class: "play pt-play" });
  root.append(wrap);
  P.listeners.clear();
  const sg = (Town.load() || {}).game;   // (a newer copy from another device, after a sync: that one)
  if (sg && P.game && (sg.created !== P.game.S.created || (sg.seq || 0) > (P.game.S.seq || 0))) P.game = null;
  if (!P.game && !P.resume()) { location.hash = "#/town"; return; }
  window.scrollTo(0, 0);   // (the Critic, round 1: on a phone the game opened scrolled past the board)
  // each match has its own painted place behind the board, apart from the site's theme (the user: "fresh backgrounds
  // for each of the matches separate from the site theme"): assets/town/match/<pair>.webp, the park until it's painted
  document.body.classList.add("pt-match"); document.body.classList.toggle("pt-bright", P.game.S.pair.id === "office");   // (the office plaza is bright in the middle)
  const bg = `assets/town/${P.game.S.pair.bg || "match/" + P.game.S.pair.id}.webp?v=1`, fall = "assets/town/park.webp?v=1";
  document.body.style.setProperty("--pt-bg", `url(${fall})`);
  const im = new Image(); im.onload = () => { if (document.body.classList.contains("pt-match")) document.body.style.setProperty("--pt-bg", `url(${im.src})`); };
  im.onerror = () => { const b2 = P.game.S.pair.bg2; if (b2 && !im.dataset.two) { im.dataset.two = 1; im.src = `assets/town/${b2}.webp?v=1`; } }; im.src = bg;
  const rerender = () => {
    if (!wrap.isConnected) { P.listeners.delete(rerender); return; }
    const g = P.game; wrap.textContent = "";
    const k = g.S.moves.length, guided = g.phase === "play" && g.seat(k) === 2 && g.S.guiding;
    const next = guided ? `Tap where ${g.S.pair.partner.name} should play.` : g.phase === "play" && !g.myTurn ? `${P.seatName(k)}'s move.` : "";   // (yours: the board says so)
    const SP = g.S.pair, pics = [null, SP.a.pic, SP.partnerId, SP.b.pic];
    const order = h("div", { class: "pt-order" }, [0, 1, 2, 3].map(i => h("span", { class: "pt-seat" + (g.phase === "play" && g.seat(g.S.moves.length) === i ? " now" : "") + (i % 2 ? " w" : " b") }, [townFace(pics[i]), P.seatName(i)])));
    // Retry: only once no seat has thought for a few seconds, or a move failed (Testing: it flickered between seats)
    const stuck = !P.thinking && g.phase === "play" && !g.myTurn, idle = Date.now() - (P.idleAt || 0);
    clearTimeout(P.retryT); if (stuck && idle < 3000) P.retryT = setTimeout(rerender, 3050 - idle);
    const retry = stuck && idle >= 3000 ? h("button", { onclick: () => P.maybeAI() }, "Retry") : "";
    const name = g.S.pair.partner.name, left = P.hintsLeft(), live = g.phase === "play";
    const hints = live && (g.S.hints || 0) ? h("div", { class: "row pt-hints" }, [
      h("span", { class: "meta-sub" }, `Hints: ${left} of ${g.S.hints} (bond${g.S.toughHint ? ", +1 after two tough losses" : ""})`),
      (b => (b.disabled = !(g.myTurn && !g.S.guiding && left && !P.thinking), b))(h("button", { onclick: () => P.askHint() }, `Ask ${name}`)),
      g.S.guiding ? h("button", { onclick: () => P.guide(false) }, "Cancel guiding")
        : (b => (b.disabled = !left, b))(h("button", { onclick: () => P.guide(true) }, `Guide ${name}'s next move`))]) : "";
    const result = g.phase === "finished" && g.S.outcome ? townResult(g) : "";
    if (result && !P.shownResult) { P.shownResult = g.S.created; setTimeout(() => { const e = wrap.querySelector(".pt-result"); if (e && innerWidth <= 900) e.scrollIntoView({ behavior: "smooth", block: "start" }); }, 60); }
    const open = P.opener && g.phase === "play" && k < 4 ? h("div", { class: "pt-say pt-opener" }, [townFace(P.opener.pic), h("span", {}, [h("b", {}, `${P.opener.name}: `), `"${P.opener.text}"`])]) : "";
    const offer = P.offer && g.phase === "play" ? h("div", { class: "pt-say pt-offer" }, [townFace(SP.partnerId), h("span", {}, [h("b", {}, `${SP.partner.name}: `), "\"They've got this one. Call it, and we'll go again?\""]),
      h("div", { class: "controls" }, [h("button", { class: "primary", onclick: () => { P.offer = false; P.resign(); } }, "Call it"), h("button", { onclick: () => { P.offer = false; P.emit(); } }, "Keep playing")])]) : "";
    const bub = P.bubble && g.phase === "play" && g.S.moves.length < P.bubble.k + 5 ? h("div", { class: "pt-bubble" }, [townFace(SP.partnerId), h("span", {}, [h("b", {}, `${SP.partner.name}: `), P.bubble.text])]) : "";
    // the history: step through the moves while the game goes on (the board shows that position, play waits for "Live")
    const n = g.S.moves.length, v = P.view == null ? n : P.view, who = i => P.seatName(g.seat(i - 1));
    const hist = n ? h("div", { class: "pt-hist" }, [
      ...[["⏮", -Infinity, "First move"], ["◀", -1, "Back a move"], ["▶", 1, "Forward a move"], ["⏭", Infinity, "Live"]].map(([t, d, label]) =>
        (b => (b.disabled = d < 0 ? v === 0 : P.view == null, b))(h("button", { type: "button", title: label, "aria-label": label, onclick: () => P.step(d) }, t))),
      h("span", { class: "meta-sub" }, P.view == null ? `Move ${n}${n ? ` · ${who(n)}` : ""}` : `Viewing move ${v} of ${n}${v ? ` · ${who(v)}` : ""}`),
      P.view != null ? h("button", { type: "button", class: "pt-live", onclick: () => P.step(Infinity) }, "Back to live") : ""]) : "";
    const flog = P.fightLog && P.fightDebug() ? h("div", { class: "meta-sub pt-fightlog" }, P.fightLog) : "";
    // the two challengers, on the right of the board, the partner's size, turned toward the board; the one to move lit
    // (the user: "lets have the opponents show up on the right of the board with similar size")
    const now = g.phase === "play" ? g.seat(k) : -1;
    wrap.append(h("div", { class: "pt-foes", "aria-hidden": "true" }, [[1, SP.a], [3, SP.b]].map(([i, who]) =>
      h("figure", { class: "pt-foe" + (now === i ? " now" : "") }, [h("img", { src: townPic(who.pic), alt: "", class: TOWN_LOOKS.right.has(who.pic) ? "pt-mirror" : "", style: `--k:${townHeadK(who.pic)}`, onload: () => townFitFoes.fit() }), h("figcaption", {}, who.name)]))));
    g.extra = () => h("div", {}, [order, hist, open, offer, bub, flog, result || h("div", { class: "meta-sub pt-status" }, P.view != null ? "Viewing an earlier move. Tap Back to live to play." : guided ? next : P.status || next), hints, retry]);
    wrap.append(...playGame(g, P));
    townFitFoes.fit();   // (the panel's height changes with its lines)
  };
  P.listeners.add(rerender); rerender();
  townFitFoes.on();
  P.maybeAI();
}

// the neighbourhood (the user: "look into bakugan brawlers navigation. what we have now is too congested, the full body
// showing all right there is too much. I think we need a bigger map w more scenes to distribute it a little"): a map of
// the town (#/town) and a scene for each place (#/town/<place>), one pair of challengers in each, a place opening when
// the one before it is won
const TOWN_PLACES = [
  { id: "park", name: "Riverside Park", icon: "🌳", pair: "kids", at: [25, 56], art: ["match/kids"], blurb: "Benches under the trees. The Lee siblings practise here after school." },
  { id: "skate", name: "Skate Park", icon: "🛹", pair: "rivals", at: [52, 24], art: ["match/rivals"], after: "kids", blurb: "Ramps, rails and a board on an upturned crate." },
  { id: "plaza", name: "Office Plaza", icon: "⛲", pair: "office", at: [82, 68], art: ["match/office"], after: "rivals", blurb: "The table by the fountain, busy every lunch hour." },
  { id: "club", name: "Go Club", icon: "🏮", pair: "club", at: [74, 33], art: ["match/club"], after: "office", blurb: "Up the stairs above the bakery. The seniors keep the stones polished." },
  { id: "shop", name: "Corner Shop", icon: "🏪", at: [11, 18], art: ["shop"], blurb: "Juice, snacks and a shelf of go books. A gift raises your bond." },
  { id: "hall", name: "Society Hall", icon: "📌", at: [46, 72], art: ["hall", "park"], blurb: "The notice board, and where partners meet." },
];
const townOpen = (pl, st) => !pl.after || !!(st.beat || {})[pl.after] || !!(st.beat || {})[pl.pair];   // (or already beaten there)

function viewTown(placeId) {
  crumbs.textContent = ""; root.textContent = "";
  crumbs.append(h("a", { href: "#/town" }, "Baduk Society"));
  const wrap = h("div", { class: "pt-town" }); root.append(wrap);
  // the page sits on its own painting, blurred and darkened (the user: "I just dont want the white blank background";
  // the site's theme stays off here, its holly and snow over summer paintings: the Critic, round 1)
  document.body.classList.add("pt-townbg");
  const pg = TOWN_PLACES.find(p => p.id === placeId), art = pg && pg.art && pg.art[0];
  document.body.style.setProperty("--pt-bg", `url(assets/town/${art || "map"}.webp?v=1)`);
  let st = Town.load();
  if (!st) {   // your character: a name for now (looks come with the art)
    const name = h("input", { class: "rec-field", placeholder: "Your name", maxlength: 16, value: (typeof Sync !== "undefined" && Sync.username) || "" });
    wrap.append(h("div", { class: "sgf-loader pt-intro" }, [
      h("div", { class: "cat-title" }, "Baduk Society"),
      h("p", {}, "You've just moved into the flat by the river bridge. The movers are still carrying boxes when a girl with a go board under her arm stops at your door."),
      h("p", {}, [h("b", {}, "Hana: "), "\"You play? I saw the bowls in that box. Everyone here plays pair go. At the end of the season the Society holds its Cup, and I need a partner. Win a stamp from the pair at each place in town, and they'll let us enter.\""]),
      h("p", { class: "meta-sub" }, "Pair go: you and a partner against two challengers, taking turns. Partners can't talk, so read each other's moves. The park's game is a quick 9×9 to start; everywhere else plays the full 19×19 board. Collect four stamps, then win the Society Cup at the hall."),
      h("div", { class: "row" }, [name, h("button", { class: "primary", onclick: () => { Town.save(Town.fresh(name.value.trim() || "You")); location.hash = "#/town"; viewTown(); } }, "Start")])]));
    return;
  }
  if (st.game && st.game.phase !== "finished") {
    wrap.append(h("div", { class: "pt-going" }, [h("span", {}, "A game is under way. "), h("a", { href: "#/town/play" }, "Back to the board →")]));
  }
  const pt = TOWN.partners[st.partner];
  // the top bar: you, coins, the four stamps toward the Cup, your partner and your bond
  // the stamp card: a hand-pressed ink stamp for each place's pair beaten, a dashed empty slot for the rest
  const stamps = h("span", { class: "pt-stamps", title: "One stamp for each place's pair: all four open the Society Cup" }, TOWN.pairs.map(p => {
    const pl = TOWN_PLACES.find(x => x.pair === p.id) || {}, on = (st.beat || {})[p.id];
    return on ? h("i", { class: "on", title: `${pl.name}: stamp` }, (im => (im.onerror = () => { im.replaceWith(h("b", { class: "pt-stamp-ink" }, (pl.name || "?")[0])); }, im))(h("img", { class: "pt-stamp", src: `assets/town/stamps/${pl.id}.webp?v=1`, alt: `${pl.name} stamp` })))
      : h("i", { class: "pt-stamp-empty", title: `${pl.name}: no stamp yet` });
  }));
  wrap.append(h("div", { class: "pt-top" }, [townFace(st.partner), h("b", {}, st.name), h("span", { class: "pt-coins" }, `🪙 ${st.coins}`), stamps,
    st.cup && st.cup.champion ? h("span", { class: "pt-champ" }, "🏆 Champion") : "",
    h("span", {}, ` Partner: ${pt.name}, ${AIRank.text(Town.kyuWith(st.partner, st))}`), townBond((st.partners[st.partner] || {}).bond || 0)]));
  const nx = Town.next(st);
  wrap.append(h("a", { class: "pt-next", href: `#/town/${nx.place}` }, [h("b", {}, "Next: "), nx.text, " →"]));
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
  // no emoji (the user: "not a fan of the emoji icons on the map"; the Critic: they render differently on every device
  // and fight the painting): a painted sign beside each place, the building itself to tap (its region from Graphics,
  // hotspots.json "map"), locked places under a light fog with a padlock on their sign
  const subOf = (pl, open, pair, beat, need) => !open ? `Beat ${need ? need.name : "the last pair"} to open` : pair ? `${pair.name}${beat ? " · stamp ✓" : ""}${Town.met(pl, st).some(x => !(st.beat || {})[x.id]) ? " · someone new!" : ""}` : pl.id === "shop" ? "Gifts" : Town.stamps(st) >= 4 ? "The Society Cup is open!" : "Notice board · partners · the Cup";
  const lockImg = () => (im => (im.onerror = () => { im.replaceWith(h("span", { class: "pt-lock-txt" }, "locked")); }, im))(h("img", { class: "pt-lock", src: "assets/town/stamps/lock.webp?v=1", alt: "locked" }));
  TOWN_PLACES.forEach(pl => {
    const open = townOpen(pl, st), pair = pl.pair && TOWN.pairs.find(p => p.id === pl.pair), beat = pair && (st.beat || {})[pair.id];
    const need = !open && TOWN.pairs.find(p => p.id === pl.after), fresh = open && pair && Town.met(pl, st).some(x => !(st.beat || {})[x.id]);
    pl._sign = h(open ? "a" : "div", { class: "pt-sign pt-pin" + (open ? "" : " locked") + (beat ? " beat" : "") + (fresh || (open && pair && !beat) ? " new" : ""), style: `left:${pl.at[0]}%;top:${pl.at[1]}%`, ...(open ? { href: `#/town/${pl.id}` } : {}) }, [
      h("span", { class: "pt-pin-tag" }, [h("b", {}, pl.name), h("small", {}, subOf(pl, open, pair, beat, need))]), open ? "" : lockImg(), fresh ? h("i", { class: "pt-sign-new" }, "new!") : ""]);
    map.append(pl._sign);
  });
  townSpots = townSpots || fetch("assets/town/scene/hotspots.json?v=1").then(r => r.ok ? r.json() : {}).catch(() => ({}));
  townSpots.then(all => {
    const M = all.map; if (!M || !map.isConnected) return;
    for (const pl of TOWN_PLACES) {
      const r = M[pl.id]; if (!r) continue;
      const open = townOpen(pl, st);
      map.insertBefore(h(open ? "a" : "div", { class: open ? "pt-mhot" : "pt-fog", style: `left:${r[0]}%;top:${r[1]}%;width:${r[2]}%;height:${r[3]}%`, "aria-label": pl.name, ...(open ? { href: `#/town/${pl.id}` } : {}) }), map.firstChild.nextSibling);
      pl._sign.style.left = `${r[0] + r[2] / 2}%`; pl._sign.style.top = `${r[1] + r[3] * 0.82}%`;   // (the sign at the place's foot)
    }
  });
  // the painted map (Graphics: assets/town/map.webp), over the drawn one once it loads
  const mimg = new Image(); mimg.onload = () => { map.style.backgroundImage = `url(${mimg.src})`; map.classList.add("painted"); }; mimg.src = "assets/town/map.webp?v=1";
  // phones: the places listed under the map, each with a little painting of the place
  const THUMB = { park: "match/kids", skate: "match/rivals", plaza: "match/office", club: "match/club", shop: "shop", hall: "hall" };   // (the empty scenes: the user turned down the painted-in people)
  const list = h("div", { class: "pt-place-list" }, TOWN_PLACES.map(pl => {
    const open = townOpen(pl, st), pair = pl.pair && TOWN.pairs.find(p => p.id === pl.pair), beat = pair && (st.beat || {})[pair.id];
    const need = !open && TOWN.pairs.find(p => p.id === pl.after);
    const th = (im => (im.onerror = () => { im.style.visibility = "hidden"; }, im))(h("img", { class: "pt-thumb", src: `assets/town/${THUMB[pl.id]}.webp?v=1`, alt: "", loading: "lazy" }));
    return h(open ? "a" : "div", { class: "pt-place-row" + (open ? "" : " locked") + (beat ? " beat" : ""), ...(open ? { href: `#/town/${pl.id}` } : {}) }, [
      th, h("span", {}, [h("b", {}, pl.name), h("small", {}, subOf(pl, open, pair, beat, need))]), open ? "" : lockImg()]);
  }));
  wrap.append(map, h("div", { class: "meta-sub pt-map-hint" }, "Tap a place to go there."), list);
}

// the map's place regions (assets/town/scene/hotspots.json "map"), loaded once
let townSpots = null;

// a place: its painted scene, and who's there
function townPlace(wrap, st, pl) {
  const pt = TOWN.partners[st.partner];
  const scene = h("div", { class: "pt-scene pt-scene-one" }, [h("div", { class: "pt-place" }, pl.name)]);
  // the painted scene (Graphics), the first of its art that loads (the shop and the hall: theirs once painted)
  const paint = (list) => { if (!list.length) return; const img = new Image(); img.onload = () => { scene.style.backgroundImage = `url(${img.src})`; scene.classList.add("painted"); }; img.onerror = () => paint(list.slice(1)); img.src = `assets/town/${list[0]}.webp?v=1`; };
  paint(pl.art || []);
  const back = h("a", { class: "pt-back", href: "#/town" }, "← Town map");
  const box = h("div", { class: "pt-talk" });
  wrap.append(back, scene, h("div", { class: "meta-sub" }, pl.blurb), box);
  const pair = pl.pair && TOWN.pairs.find(p => p.id === pl.pair);
  // who's here: the place's pair (as strong as they've become) and anyone the story brings (the rival pair)
  const here = [pair, ...Town.met(pl, st)].filter(Boolean).map(p => Town.now(p, st));
  const say = (p, line) => /^[A-Z][\w. -]+: /.test(line) ? line : `${p.a.name}: "${line}"`;
  const talk = p => {
    const beat = (st.beat || {})[p.id];
    box.textContent = "";
    box.append(h("div", { class: "sgf-loader pt-talkbox" }, [h("div", { class: "pt-talkfaces" }, [townFace(p.a.pic, "pt-portrait"), townFace(p.b.pic, "pt-portrait")]), h("b", {}, p.name),
      h("p", {}, say(p, beat && p.after ? p.after : p.hi)),
      h("p", { class: "meta-sub" }, `${p.a.name} (${AIRank.text(p.a.kyu)}) and ${p.b.name} (${AIRank.text(p.b.kyu)}). ${p.ladder ? `They've been practising since you beat them: ${p.ladder} rank${p.ladder > 1 ? "s" : ""} stronger. ` : ""}${p.note || ""} A win pays ${p.coins} coins${p.main && !beat ? " and their stamp" : ""}. ${(p.size || 19) === 9 ? "A quick 9×9 game, to start." : "A full 19×19 game."}`),
      h("div", { class: "row" }, [h("button", { class: "primary", onclick: () => TownPlay.go(p.id) }, `Play them with ${pt.name}`), h("button", { onclick: () => { box.textContent = ""; } }, "Not now")])]));
  };
  scene.dataset.place = pl.id;   // (its light: a tint for the people in it, style.css)
  if (here.length > 1) scene.classList.add("pt-two");   // (two pairs: smaller on phones, style.css)
  // the people here, waist-up at the scene's foot (the user: "scrap the paint ins it looks uncanny go back to the wais
  // up"): kids a little smaller, the pair you're not talking to dimmed, the name above their heads (the Critic, round 3)
  const figs = {};
  const focus = id => { for (const [k, e] of Object.entries(figs)) e.classList.toggle("dim", Object.keys(figs).length > 1 && k !== id); };
  const fig = id => (im => (im.onerror = () => { im.style.display = "none"; }, im))(h("img", { src: townPic(id), alt: "" }));
  here.forEach((p, i) => {
    const beat = (st.beat || {})[p.id], x = here.length > 1 ? [27, 73][i] : 62, k = p.id === "kids" ? 0.78 : 1;
    figs[p.id] = h("button", { class: "pt-pair pt-vn" + (beat ? " beat" : "") + (p.rival ? " rival" : ""), style: `left:${x}%;--k:${k}`, onclick: () => { focus(p.id); talk(p); }, "aria-label": p.name }, [
      h("div", { class: "pt-tag" }, [h("b", {}, p.name), h("small", {}, `${AIRank.text(p.a.kyu)} & ${AIRank.text(p.b.kyu)}${beat ? (p.main ? " · stamp ✓" : " · beaten") : p.rival ? " · optional · new!" : ""}`)]),
      h("div", { class: "pt-figs" }, [fig(p.a.pic), fig(p.b.pic)])]);
    scene.append(figs[p.id]);
  });
  if (here.length) { const first = here.find(p => p.rival && !(st.beat || {})[p.id]) || here[0]; focus(first.id); talk(first); }   // (someone new speaks first)
  // the hall: your partner is there, for the bond talks
  if (pl.id === "hall") {
    const me = st.partners[st.partner] || {}, waiting = Town.level(me.bond || 0) > (me.seen || 0);
    scene.append(h("button", { class: "pt-pair pt-vn pt-hall-partner" + (waiting ? " rival" : ""), style: "left:72%;--k:1", "aria-label": pt.name, onclick: () => {
      const b2 = [...box.querySelectorAll(".pt-partner button")].find(x => x.textContent.startsWith(`Talk with ${pt.name}`));
      if (b2) return b2.click();
      box.querySelector(".pt-hall-hi")?.remove();
      const tb = h("div", { class: "sgf-loader pt-talkbox pt-hall-hi" }, [h("b", {}, pt.name), h("p", {}, `"${pt.hi}"`)]); box.prepend(tb); tb.scrollIntoView({ behavior: "smooth", block: "nearest" });
    } }, [h("div", { class: "pt-tag" }, [h("b", {}, pt.name), h("small", {}, waiting ? "has something to tell you" : TOWN.TIERS[Town.level(me.bond || 0)])]), h("div", { class: "pt-figs" }, [fig(st.partner)])]));
  }
  if (pl.id === "shop") {
    // one gift per partner per game played (the Critic, round 1: gifts had no cap and no choice)
    const meP = st.partners[st.partner] || {}, giftOk = meP.giftAt == null || meP.giftAt < (st.played || 0);
    box.append(h("div", { class: "pt-panel" }, [h("div", { class: "cat-title" }, "Corner Shop"), h("div", { class: "meta-sub" }, `A gift for ${pt.name} raises your bond.`), ...TOWN.gifts.map(gf =>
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
        h("b", {}, mine ? p.name : "???"), h("small", {}, mine ? ` ${AIRank.text(Town.kyuWith(id, st))}${Town.level(mine.bond || 0) ? ` (${AIRank.text(p.kyu)} + bond)` : ""} · ${p.style}` : " not met yet"),
        mine ? h("div", {}, townBond(mine.bond || 0, true)) : "",
        h("div", { class: "meta-sub" }, mine ? p.about : (TOWN.pairs.find(x => x.id === p.recruit) || {}).note || ""),
        mine && Town.level(mine.bond || 0) > (mine.seen || 0) ? h("button", { class: "primary", onclick: () => {   // the next bond scene, told here
          const s2 = Town.load(), m2 = s2.partners[id], lv = (m2.seen || 0) + 1; m2.seen = lv; Town.save(s2);
          scene.querySelectorAll(".pt-pair").forEach(e => e.remove());
          box.textContent = "";
          box.append(h("div", { class: "sgf-loader pt-talkbox" }, [h("div", { class: "pt-talkfaces" }, [townFace(id, "pt-portrait")]), h("b", {}, `${p.name} · ${TOWN.TIERS[lv]}`),
            h("p", {}, `"${(TOWN.scenes[id] || [])[lv] || ""}"`), h("div", { class: "row" }, [h("button", { onclick: () => viewTown("hall") }, "Back")])]));
          box.scrollIntoView({ behavior: "smooth", block: "nearest" });
        } }, `Talk with ${p.name} ★`) : "",
        mine && st.partner !== id ? h("button", { onclick: () => { st.partner = id; Town.save(st); viewTown("hall"); } }, "Team up") : ""]);
    })]);
    const board = h("div", { class: "pt-panel" }, [h("div", { class: "cat-title" }, "Notice board"), ...TOWN.goals.map(g =>
      h("div", { class: "pt-goal" + (st.goals[g.id] ? " done" : "") }, `${st.goals[g.id] ? "✓" : "○"} ${g.text} · ${g.coins} coins`))]);
    // the Society Cup: open with all four stamps; three games in a row, a loss ends the run
    const n = Town.stamps(st), cup = st.cup || { round: 0 }, nextR = (cup.round || 0) + 1, R = ["", "quarter-final", "semi-final", "final"];
    const cupP = Town.pair("cup" + nextR);
    const cupPanel = h("div", { class: "pt-panel pt-cup" }, [h("div", { class: "cat-title" }, "The Society Cup"),
      cup.champion ? h("p", { class: "pt-champ" }, `🏆 Champions${cup.champion > 1 ? ` ×${cup.champion}` : ""}! You can defend the Cup any time.`) : "",
      n < 4 ? h("p", {}, `Collect the four stamps to enter: ${n}/4.`) : h("div", {}, [
        h("p", {}, `Next: the ${R[nextR]}, ${cupP.a.name} & ${cupP.b.name} (${AIRank.text(cupP.a.kyu)} & ${AIRank.text(cupP.b.kyu)}). Three wins in a row take the Cup; a loss ends the run.`),
        h("button", { class: "primary", onclick: () => TownPlay.go(cupP.id) }, `Play the ${R[nextR]} with ${pt.name}`)])]);
    box.append(cupPanel, h("div", { class: "pt-panels pt-panels-2" }, [board, partners]));
  }
}
