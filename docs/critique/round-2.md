# Critique round 2: the whole story, start to Cup

Played on main at `d05c1dd`, after Primary's two rounds of changes (`d71c41f` quick fixes, `706ba9c` story and ending).
The user asked this round to look hard at **game navigation** (moving around the town and in and out of games),
the **plot**, and the **full-body figures**, which "look like clip art".

**Two full play-throughs, run in parallel from a fresh save:**

| Run | My seat played | Partners | Result |
|-----|----------------|----------|--------|
| Desktop 1280x800 | the network's top move (a strong player) | Hana, then Kai, then Yuna | **Champion in 9 games, no losses**, about 25 min of play |
| iPhone 13 | the game's own `aiShare(12)`, so a simulated 12k | Hana, then Kai, then Yuna | 12 games: lost to the office pair once, the club once and the **Cup final** once; the final loss sent me back to the quarter-final |

After every game the bot did what a keen player would: it watched every new bond talk at the hall, teamed up with the
newest partner, and bought the best gift it could. A separate script tested navigation: browser Back, typed URLs,
leaving a game half-way.

## Round 1, checked again

| Round-1 finding | Now |
|---|---|
| Phone: a game opened scrolled past the board | **Fixed.** The board is at the top ([phone start](shots/r2-09-phone-result-below-fold.webp)). |
| Phone: the portrait covered the board | **Fixed.** It's hidden under 700 px, with the face kept in the seat chips. |
| Instant resign paid bond and coins | **Fixed.** A game under 20 moves pays nothing. You can still play 5 moves and resign for +2 coins and +1 bond. That's slow enough now. |
| Two name boxes on the first visit | **Mostly fixed** on the town's first screen. The site's Username modal still pops up over town scenes for a visitor who hasn't picked one (seen over the skate park and the club). |
| Seasonal holly and snow over summer paintings | **Fixed.** The town is on the plain light theme. See the new problem in Visual: unstyled buttons. |
| Talk box not a box | **Fixed.** It's a speech panel with an orange edge. |
| Result as one grey sentence | **Fixed, and well.** The panel shows the score, the partner's line, their reply, coins, the bond bar, the stamp, the place that opened and the recruit ([result](shots/r2-07-result-panel.webp)). |
| No goal, no rival, no arc | **Added:** the stamps, the Society Cup, the Blue Hour duo, 15 bond talks, and a champion ending. |
| Gift economy upside down | **Fixed:** 5→1, 12→3, 30→8, and one gift per game played. It's too generous now (see Gameplay). |
| Byoyomi checkbox, "Back to lobby" | **Fixed.** |

That's a lot fixed in one pass. What follows is what the bigger game shows.

---

## 1. The full-body figures look like clip art

The user is right, and it's not one problem but five, all visible at once:

1. **They stand in the wrong place.** In the go club the Blue Hour duo are standing *on top of a go table*: their
   shoes rest on the board's far edge ([crop](shots/r2-01-rivals-standing-on-table.webp)). The seniors' legs pass
   in front of the table behind them ([club](shots/r2-03-club-scene.webp)). The code places every pair at
   `left: 34% / 62% / 74%; bottom: 4%`, the same spot in every scene, without regard for where the floor is.
2. **Their light doesn't match the scene.** The skate park is lit purple and orange at sunset. The skate crew are lit
   flat white daylight from the front, with a white T-shirt glowing brighter than anything in the painting
   ([crop](shots/r2-02-skate-crew-daylight-in-sunset.webp)). The club is warm lamplight; the seniors and the duo are
   neutral grey.
3. **No contact with the ground.** There's a generic soft shadow around the cut-out, not a shadow cast on the floor.
   With no dark patch under the feet, they float.
4. **Two rendering styles.** The backgrounds are soft and painterly. The figures are crisp cel-shading with dark
   outlines and a faint light halo from the cut-out. The eye reads them as two layers.
5. **Sticker poses and scale.** Every pair stands side by side, facing the camera, arms down, the same size at the
   same height. In the club the seniors are taller than the window behind them. Nobody is doing anything that belongs
   to the place: playing at the table, sitting on the ledge, holding a board.

**What works better, in order of cost** (none of it needs a new kind of art pipeline):

- **(small) Put them on the floor and tint them.** Give each place its own ground line, x positions and scale (for
  example `TOWN_PLACES[].spots = [[x, groundY, scale], ...]`), and a per-scene CSS filter that pulls the figures
  toward the scene's light. That means a warm sepia and brightness tweak for the club, a purple shift and lower
  brightness for the skate park at dusk. Add a dark ellipse under the feet (`radial-gradient`, `mix-blend-mode:
  multiply`) instead of the halo shadow.
- **(small) Crop to the foreground plane, visual-novel style.** The waist-up portraits already exist for everyone.
  Put the pair waist-up at the bottom edge of the scene, as most painted 2D story games do. The feet-on-floor problem
  goes away because there are no feet. This is the cheapest way to make them look meant to be there.
- **(medium) Seated at the table.** Every place already has a go table painted in. Seated figures (from the knees up,
  behind the table's near edge) mid-game at that table make each place say "this is where these two play." The table
  hides the join.
- **(large) Paint them into the scene.** One painting per place with the pair in it, plus the empty version for after
  you've beaten them or for the rematch ladder's "they're away" state. This is what the reference game's 2D menus do
  (the people are part of the painting), and it's the only way to fully match the light.

## 2. Game navigation

**What works.** One hub map, one scene per place, and the browser Back button works: park → Back → map → Back →
wherever you came from. The breadcrumbs ("Baduk Society / Riverside park") are correct, and "← Town map" is always
there. The result panel now says "Office plaza is open on the map →". The map tags flag "someone new!" when the
rival is waiting.

**What gets in the way:**

1. **Every errand is a round trip through the map.** A game from start to finish is: map → place → play → result →
   "Back to town" (to the *place*, not the map) → "← Town map" → hall to watch the new talk → "← Town map" → shop for
   a gift → "← Town map" → the next place. That's 8–10 taps between games, and the bond talks and gifts make the trip
   necessary every time. The research's town RPGs keep you in the flow: the result panel is where the next action
   lives.
   - **Fix (small):** on the result panel, add buttons for what you'd do next: "Talk with Kai ★ (new)", "Buy Kai a
     gift", "Next: Office plaza →". Let the shop and the hall talk open as panels on the map, not as separate places
     you walk to.
2. **No way to see where you are in the story.** The top bar's four stamps are grey emoji at 14 px: 🌳🛹⛲🏮
   ([hall](shots/r2-05-hall-cup-entry.webp)). Nothing says "next: beat the office pair" or "the Cup is open". A new
   player who closes the result panel has to read every map tag to know where to go.
   - **Fix (small):** one line under the top bar: "Next: Office plaza: Two from the office (13k & 12k)", or "The
     Society Cup is open at the hall 🏆". Pulse the pin it refers to.
3. **The rival hides in an old place.** The Blue Hour duo appear at the skate park *after* you've beaten the skate
   crew, so you've already left. Only a small "· someone new!" in the map tag tells you. On the phone list it's the
   last words of a grey line. Both rival games are optional; you can skip the rival entirely and meet them for the
   first time in the Cup final.
   - **Fix (small):** after the skate-crew win, the result panel says "Someone's watching from the ramps… (Skate
     park)", and the map pin gets a "!" badge. Make the first meeting required for the office plaza to open.
4. **Leaving a game half-way.** Back from a game returns to the place with a "A game is under way. Back to the board
   →" banner (good). But the same place still offers "Play them with Hana", which silently replaces the unfinished
   game. Typing a locked place's URL (`#/town/club`) just shows the map with no message.
   - **Fix (small):** while a game is under way, the place's button says "Back to your game", and a locked place
     says "Beat Two from the office to open the go club."
5. **Phone: the result is below the fold.** When a game ends on a phone you see the final board and nothing else.
   The new result panel (the best screen in the game) is a scroll away, with no cue
   ([phone end](shots/r2-09-phone-result-below-fold.webp)).
   - **Fix (small):** scroll the result panel into view when the game ends, or put a sticky "You won · see result ↓"
     bar at the bottom.
6. **The Cup is entered from a default grey button.** "Play the quarter-final with Yuna" on the hall page is an
   unstyled browser button, the same as "Team up", "Talk with Yuna ★", "Ask Yuna" and "Guide Yuna's next move" on
   the light theme ([hall](shots/r2-05-hall-cup-entry.webp), [cup final](shots/r2-10-cup-final-start.webp)). The
   theme switch dropped the town's button styles. The climax of the game is entered through the plainest control on
   the page.

## 3. Plot

**What lands.** The new opening is good: you've just moved in, the movers are still carrying boxes, and Hana spots
the go bowls in a box. In three sentences you get a reason to be here, a partner, and a goal ("win a stamp from the
pair at each place, and they'll let us enter"). The Blue Hour duo have a shape: Dae-ho is loud ("Fine. FINE. See you
in the final. And only the final."), Mina is cool and watches ("…Dae-ho, they read each other. Don't laugh it off."),
and that difference is the best writing in the game. The bond talks have real details: Hana's grandfather's board
with the cracked corner, Kai learning from a phone app at 3 a.m., Yuna sketching hands because "faces lie".

**What breaks the plot:**

1. **The mechanics drop the main character.** The story's heart is *Hana*: she needs a partner for the Cup, and her
   level-3 talk says she froze in last year's first round. But the rules make every newer partner stronger and push
   you to switch.
   - Kai starts at 11k against Hana's 13k, and Yuna arrives late at 9k.
   - Both bots, like any player, teamed up with Kai and then Yuna as soon as they arrived. Hana finished both runs
     at bond 2, so her Cup arc never resolves.
   - The champion ending doesn't mention her. Yuna says her generic win line ("Like painting with stones.") at the
     moment of victory ([champion](shots/r2-06-champion.webp)).
   - **Fix (medium):** make the Cup a moment *for whoever you bring*, with a final-win line for each partner. Give
     Hana one more pull: her last talk asks you to take her to the Cup, and winning with her plays a short extra
     scene (she doesn't freeze this time). Or make the Cup final a three-partner rotation, one partner per Cup round.
2. **The bond arcs are read in a rush.** Kai went from bond 0 to 5 in **three games** (games 3–5); Yuna in **two**.
   The bot watched two talks back to back on most hall visits. The per-game gain is about 10 points: 2 for a win plus
   8 for the go book. Level 5 is 20 points, so a 10-scene story is over in an evening's half hour, and each talk has
   no space around it.
   - **Fix (small):** a gift gives at most +3 (books become "+3 and her favourite"). A talk unlocks only after one
     more game *with that partner* after the level-up, so you meet them between games, not in a queue.
3. **The rival never threatens you.** The Blue Hour duo are 14k/13k after the 16k/15k skate crew (fine), then
   **11k/10k right after the 10k/9k seniors**, so the second meeting is *easier* than the pair before it. They never
   beat you in the story, so Dae-ho's swagger has nothing behind it.
   - **Fix (small):** make the second meeting 9k/8k. Script the first meeting as one they're meant to win (a teaching
     loss is a classic rival beat): if you lose, Dae-ho's "Come back when you've got more stamps" sets up the whole
     arc; if you win, Mina's line plays. Both feel right.
4. **No time passes.** "The Cup's in a week" (Mina), "at the end of the season" (Hana), "Next season we'll be
   waiting" (the ending). But nothing in the game marks time, so the lines describe a calendar that isn't there.
   - **Fix (small):** a "Cup in N days" counter on the hall's notice board that ticks down one per game played, as
     cosmetic pressure only (the research warns against real deadlines).
5. **The climax is staged like any other game.** The Cup final opens on the Cup painting (bunting, rows of chairs),
   with **empty chairs** and Dae-ho's line in the grey status text ([final start](shots/r2-10-cup-final-start.webp)).
   No walk-in, no announcer, no partner pep talk.
   - **Fix (small):** a pre-final talk panel (both pairs' portraits facing, Dae-ho's and Mina's lines, then your
     partner's) before the board appears. The ending text, which is good, could name the partner and show both
     pairs' portraits.
6. **Partner lines don't follow the board.** Partner chatter is tied to move numbers, not to what happened.
   - The code says `[1, 4, 8, 12].includes(Math.floor(k / 4))`, then `L[Math.floor(k / 4) % L.length]` with 4 lines
     each. So turns 4, 8 and 12 all pick line 0, and turn 1 picks line 1.
   - That's why Kai said "Cut! Right there!" in almost every game and Hana always said "Steady. One move at a time."
     "Cut!" played after a quiet move reads as a bug.
   - **Fix (small):** pick at random, without repeats, and only say a fighting line after a contact move
     (`aiFit` already knows the style).
7. **Small writing points:**
   - Hana's first talk ("You moved in by the bridge, right?") forgets that she came to your door in the opening.
   - The rival and Cup lines are unquoted ("Dae-ho: So you're…"), while the town pairs' lines are quoted ("Minho:
     \"Two of us…\"").
   - The town pairs have no `lost` line, so after a loss the result panel gives them nothing to say. A taunt or a
     kind word there is where a lot of the personality would show.

## 4. Gameplay and economy

- **Difficulty is flattened by bond.** Bond +1 rank per level, maxed in 2–3 games, means your partner is 4–6k by
  the Cup. The finalists are 8k/7k, so **your partner outranks both finalists**. The strong run never lost; the 12k
  run reached the final in 10 games. The +rank is the user's rule, but the speed of bond makes it a difficulty dial
  that turns itself down. Slowing bond (Plot 2) fixes most of this.
- **Losing the Cup final resets to the quarter-final.** That means two more wins (about 5 minutes) before another try
  at the one game that matters. It's genre convention (a league resets), but with the final's lines repeating it
  feels like a chore.
  - **Fix (small):** once you've reached the final, you can challenge the final again directly. "The Blue Hour duo
    wait for a rematch."
- **Coins pile up.** The strong run ended with **351 coins** and nothing to buy: one gift per game, and the go book is
  30. Research §5 and the pitfalls list: add things to want, such as a stone set, a board skin, an outfit for your
  partner, a frame for the stamp card, or a map decoration for each place you've cleared.
- **The rematch ladder works** ("They've been practising since you beat them: 1 rank stronger", +5 coins). It
  quietly gives the midgame a use. It could say so on the map ("Lee siblings · rematch, 19k & 18k").
- **Hints at bond 5 = 5 a game**, more than a 9x9 game needs. Once bond is slower this matters less. Ask and Guide
  sharing one pool is fine.

## Ranked suggestions

| # | Suggestion | Size | Tied to |
|---|---|---|---|
| 1 | **Fix the figures:** a ground line, x positions and scale per place, a per-scene light tint, a floor shadow, and no figure standing on furniture. Or switch to waist-up portraits at the bottom edge (no feet, no floor problem). | small | Figures 1–5 |
| 2 | **Slow bond:** gifts capped at +3, and a talk unlocks one game *after* the level-up. Then the ranks, the hints and the 15 talks spread across the whole season. | small | Plot 2, Gameplay; research §2 Persona ranks, §5 Stardew's weekly cap |
| 3 | **Keep Hana in the story:** a Cup-final line and an ending line for each partner, and a final talk where Hana asks to be your Cup partner, with a short extra scene if you win with her. | medium | Plot 1; research §2–3 (the bond pays off at the climax) |
| 4 | **"What's next" everywhere:** a next-goal line under the top bar, next-step buttons on the result panel (talk ★, gift, next place), and the result scrolled into view on phones. | small | Navigation 1, 2, 5 |
| 5 | **Restyle the town's buttons** on the light theme (Cup entry, Team up, Talk ★, Ask, Guide), and make the Cup entry a big gold button. | small | Navigation 6 |
| 6 | **A real rival arc:** the first meeting is required for the next place and scripted as a likely loss; the second meeting is stronger than the seniors (9k/8k); the final can be retried directly. | small | Plot 3, Gameplay; research §1 rival beats |
| 7 | **Stage the Cup final:** a pre-match talk panel with both pairs, some figures in the chairs, and the ending naming your partner. | medium | Plot 5; research pitfall "hollow final reward" |
| 8 | **Partner chatter that follows the board:** random without repeats, fighting lines only after contact moves. | small | Plot 6 |
| 9 | **A coin shop beyond gifts:** a stone set, a board skin, partner outfits, a stamp-card frame. | medium | Gameplay; research pitfall "coin sinks without choice" |
| 10 | **Guard the half-finished game:** "Back to your game" instead of a new start while one is under way, and a message on a locked place's URL. | small | Navigation 4 |
| 11 | **A cosmetic Cup countdown** ("Cup in 6 games") on the notice board, so "in a week" and "this season" mean something. | small | Plot 4; research pitfall "calendar pressure" (keep it cosmetic) |
| 12 | **Writing pass:** Hana's first talk, quotes on every line, and a `lost` line for each town pair. | small | Plot 7 |

Next round: replay after these land, test the figure fix in every scene, and try the game as a real 20k (a weaker
simulated seat) to see whether the park and the skate crew are a wall.
