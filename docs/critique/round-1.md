# Critique round 1: first play-through

Played on main at `2938a3d`, served locally and driven with Playwright at 1280x800 and as an iPhone 13. As a new
player I started fresh, walked every open place, read every line, and played four real pair games with the score
network (one win, three losses, one of them an instant resign). I used a hint, and tried a gift's price against its
value. Research: [rpg-research.md](rpg-research.md).

Games played:

| # | Size | Opponents | How I played | Result | Length |
|---|------|-----------|--------------|--------|--------|
| 1 | desktop | Lee siblings (20k/19k) | network's top move each turn | **won B+18.5** | about 2 min |
| 2 | desktop | skate crew (16k/15k) | a random pick from the top 8 | lost W+24.5 | 73 moves, 134 s |
| 3 | phone | Lee siblings | a random pick from the top 8 | lost **W+88.5** (Black 0) | 153 moves, 257 s |
| 4 | phone | Lee siblings | resigned before any move | lost; **+1 bond, +2 coins, "Bond level 1!"** | 3 s |
| 5 | desktop | Lee siblings | one asked hint, then resigned | — | — |

The three AI seats take about 5.2 s in all between your moves, which is fine.

---

## Bugs that hurt play (fix first)

1. **Phone: a game opens scrolled past the board.** You tap "Play them with Hana" at the bottom of the scene, the hash
   changes, and the scroll position stays put. The board's top is at −97 px, so you see "Your move." and no board.
   ![phone start](shots/r1-11-phone-start-scrolled.webp)
2. **Phone: Hana's portrait covers the board and the buttons.** The fixed portrait (about 110x200 px, bottom left)
   sits over the board's lower-left corner (roughly A1 to C4), and later over the status line and the "Back to town"
   button. There is a tuck button (▼), but it also sits on the board, and nothing tells a new player what it does.
   ![portrait over board](shots/r1-12-phone-portrait-over-board.webp) ![result covered](shots/r1-13-phone-result-covered.webp)
3. **Resigning pays.** An instant resign still gives +2 coins and +1 bond (game 4 above even showed "Bond with Hana:
   level 1!"). Twenty resigns in about a minute take any partner to bond 5: +5 ranks and 5 hints. That empties both the
   bond system and the hint system of meaning.
4. **The first visit opens two dialogs at once.** The site's "Username" modal pops up over the Baduk Society intro,
   which has its own "Your name" field. A new player sees two name boxes and doesn't know which one counts.
   ![two name boxes](shots/r1-01-intro-modal.webp)

## Visual

**What works.** The painted map is the best thing on screen: readable pins, a clear river and roads, and locked places
greyed out with a padlock ([map](shots/r1-02-map.webp)). The scene paintings (park, shop, hall) share one soft anime
style, and the siblings' figures sit in the park convincingly. On the match screen the place's painting goes behind
the board, the partner stands at the side, and the four seat chips with tiny faces make the turn order easy to follow
([match](shots/r1-06-match.webp)).

**What looks off:**

- **The site's seasonal theme bleeds into the town.** Holly-and-ribbon banners ("NOTICE BOARD", "CORNER SHOP",
  "PARTNERS"), metallic Christmas buttons ("PLAY THEM WITH HANA" in small caps on red, "NOT NOW" on silver) and falling
  snowflakes all sit over a sunny summer park. Then the match screen switches to the plain light theme. That gives
  three visual languages in one minute. Baduk Society should have its own frame, as the match screen already
  half-does ([park](shots/r1-03-park.webp), [shop](shots/r1-05-shop.webp)).
- **The talk box isn't a box.** The siblings' portraits, name, line and buttons float on the bare navy page under the
  scene, with big gaps between them. A speech panel over the bottom of the painting (portrait, name plate, line, two
  buttons) would read as an RPG conversation at once.
- **The shop's gift buttons are flat dark bars**, full width, with no picture, no bond value and no "can't afford"
  state you can tell apart. Next to the lovely shop painting they look like a debug list. No shopkeeper either.
- **The hall is empty.** "Where partners meet", yet no partner stands in the painting. Partners appear only as a list
  below, and the not-met ones show "???" next to their real name in the hint ("Win, and Kai wants to team up with
  you"), which gives the secret away and doesn't say which pair to beat ([hall](shots/r1-04-hall.webp)).
- **The result is one run-on grey sentence:** "You won! +10 coins. Hana: "We read each other well today!" Bond with
  Hana: level 1! Notice board: … done, +10 coins." Winning your first game deserves a panel: the score, coins counting
  up, Hana's line beside her portrait, the bond bar filling, and the goal ticked ([result](shots/r1-07-result.webp)).
- **Dead stones at the end** lose their colour (translucent with a red X), so in a crowded end position you can't
  tell which side's stones were taken.
- **Off-theme leftovers on the match screen:** the "초읽기 Korean byoyomi voice" checkbox (there's no clock), the
  "Back to lobby" button (it goes to the friend-game lobby, not the town), and "Opponent's move." shown above "Minho
  is thinking…", which says the same thing twice.
- **Phone:** the site header takes 220 of the 664 px before the town starts. The map with the list under it works
  well ([phone map](shots/r1-10-phone-map.webp)). The scene painting shrinks to a strip with the figures about 60 px
  tall.

## Gameplay

- **Pacing of unlocks.** One win opens the next place, so the whole town is four wins. A strong player sees
  everything in 15 minutes; a 20k never gets past the park (game 3: a pair of 20k/19k kids beat a random-top-8 player
  with a 13k partner by 88 points). There's nothing in between: no rematch ladder, no second pair per place, no side
  goals at a place (research §8, "tiny midgame").
- **Difficulty.** Partners are strong compared with the first pairs (Hana 13k next to 20k/19k kids), so the first win
  is easy for anyone who can play. The opposite slope matters more: losses don't teach anything. There's no review
  prompt, no "Hana noticed…" line, and the score just says W+88.5. With 9x9 games of 2–4 minutes, a "try again with a
  hint" offer after a loss would keep a beginner going.
- **The reward economy is upside down:**
  - Gifts: juice 5 coins for 1 bond, snack 12 for 2, book 30 for 4. **The dearer the gift, the worse the value**
    (5, 6, then 7.5 coins per bond point).
  - Coins have no other use, so after the shop they pile up.
  - A loss pays 2 coins and 1 bond with no floor (bug 3).
  - The goals pay 120 coins in all, which is 24 juices = 24 bond = more than bond 5 for one partner.
- **Bond is a number, not a relationship.** Level 1 = "+1 rank and 1 hint", shown as "(bond 1)" in the top bar. You
  can't see the points to the next level, nothing is said at a level-up beyond one sentence, and every partner works
  the same way. By bond 5 Hana is 8k, stronger than Yuna's 9k, so the partner you collect last is the weakest pick
  (research §3: Persona's ranks and Fire Emblem's supports put a named reward and a scene on each tier).
- **Hints work, and they're the best idea here.** "Ask Hana" put a green mark in 1.8 s ([hint](shots/r1-09-hint.webp)).
  "Guide Hana's next move" is a lovely pair-go idea: you're telling your silent partner where to play. Two problems:
  - Both draw on the same 1-per-level pool, so at bond 1 you get one hint a game, and it's gone at move 2.
  - The hint is the full-strength network, not "Hana": a 13k partner who suggests pro moves breaks the fiction.
    Let her hint reflect her style instead (territory-leaning for Hana, a cut for Kai).
- **Partners don't act like partners.** Hana's move is a silent stone. Pair go's fun is reading your partner, but the
  game never helps you read her: no "Hana: I'll take the corner" after a big move, no reaction when you ignore her
  plan.
- **Friction.** "Back to town" returns to the place, not the map, and doesn't say the skate park just opened. Typing
  a locked place's URL silently shows the map. The siblings say "We've been practising!" again after you've beaten
  them.

## Story and writing

- **Voices are short and pleasant.** Kai ("If they come at us, we cut."), Yuna ("Give me the centre and I'll make it
  bloom.") and the seniors ("Young people! Show us what you've learned.") are distinct in one line each. Hana is the
  blandest ("I'll keep things steady"), and she's the one you spend the most time with.
- **Why am I here?** The intro says "a neighbourhood where everyone plays pair go." That's the setting, not a reason.
  Your character has no arrival, no goal and no stake. Hana "will be your first partner" without meeting you.
- **No arc and no ending.** After the go club there's nothing. "Beat every pair in town · 40 coins" is the finale.
  There's no rival, no tournament, and no reason the Society exists. The hall is called "Society hall" but no society
  meets there.
- **Each pair is two lines and done.** One greeting and one note. No post-win line, no rematch line, no hint of what
  they're like as players before you sit down (the note says "Just learned"; the rank says 20k).
- **What's missing, in order:** (1) a goal you can see from the first screen, (2) a rival who keeps turning up,
  (3) partner scenes that pay off the bond, (4) one or two lines from each pair after you beat them.

## Ranked suggestions

| # | Suggestion | Size | Why (research) |
|---|------------|------|----------------|
| 1 | **Fix the phone match screen:** scroll to the board when a game opens; move the partner portrait so it never covers the board (above the board, or tucked by default under 500 px wide). | small | Bugs 1–2: the game can't be played well on a phone. |
| 2 | **No rewards for an early resign.** No bond for a loss under, say, 20 moves; coins only for a game played out. | small | Bug 3; research pitfalls: "coin sinks without choice" and opaque bonds. |
| 3 | **A town goal from minute one: the Society Cup.** The intro says the Society holds a pair-go cup at the hall at the end of the season; each place's pair gives a stamp when beaten; all four stamps open the Cup (2–3 games in a row). Show the stamp card in the top bar. | medium | §1 badges and a league, §7 club masters, Mario Golf's clubs, Bakugan's tournament: the single biggest gap. |
| 4 | **An original rival pair** at about your rank, met at the skate park, again at the go club, and in the Cup final. Three games and a dozen lines. | medium | §1 rival beats, §6 tournament rival. |
| 5 | **Bond tiers with names, a bar and a scene.** Show "Hana · Bond 2 (5/9) · next: her opening book", and give each level a 3–5 line scene in the hall. Give each partner one distinct perk instead of the same +rank (Hana: one free undo a game; Kai: a fighting hint that points at a cut; Yuna: a centre hint), so later partners aren't strictly weaker. | medium | §2 Persona ranks, §3 Fire Emblem supports, §5 Stardew heart events; pitfall "uneven value". |
| 6 | **Fix the gift economy.** Make the dearer gifts better value (5→1, 12→3, 30→8), give each partner one favourite (×2) that you discover, cap it at one gift per partner per game played, and add a non-gift purchase (a stone set, a board skin, a map decoration). | small | §5 Stardew's tastes and weekly cap, Three Houses gifts. |
| 7 | **A real result panel**, with the score, coins counting up, the partner's line by her portrait, the bond bar filling, a goal ticked, and "The skate park is open →". After a loss, offer "Play again with a hint" and "Review". | medium | Research pitfalls: show progress; Bakugan's thin feedback. |
| 8 | **A Baduk Society frame that ignores the site's seasonal theme**: its own panel style for talk, shop and hall, no snow over summer paintings, and the same look on the match screen. | medium | Visual consistency. |
| 9 | **A speech-panel talk box** over the bottom of the scene, with the pair's portraits and a name plate; post-win and rematch lines for each pair. | small | Standard RPG conversation framing. |
| 10 | **Partner lines during play**: one short line when Hana makes a big move or when you ignore her plan (at most every 10 moves); make "Ask Hana" lean to her style rather than the full network. | medium | §3 Fire Emblem pair-up, §7 Tag Force partner affinity: the partner should feel present. |
| 11 | **Two pairs per place, or a rematch ladder** (beaten pairs come back a rank stronger for more coins), so the 20k and the 10k both have a middle game. | medium | §8 opt-in rematches; pitfall "tiny midgame". |
| 12 | **Clean up the match screen in town mode:** hide the byoyomi checkbox, rename "Back to lobby" to "Town map", drop the doubled "Opponent's move." line, and use distinct colours for dead stones. | small | Polish. |

Next round: deeper into the economy (bond curve with real wins), Kai and Yuna recruitment, guide mode, the office
and club pairs, and the phone layout again once main moves.
