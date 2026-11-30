# Critique round 3: waist-up people, and a 20k's first hour

Played on main at `b77bd0e`. This round is about two questions from Primary and the user:

1. **How do the scenes look with people in them?** The user rejected the painted-in people as uncanny, so this
   round judges the waist-up figures. I took every scene with the painted versions blocked, which needs
   `serviceWorkers: 'block'` because the site's worker otherwise serves its cached copy.
2. **Is there a wall for a beginner?** Two play-throughs from a fresh save with my seat at the game's own
   `aiShare(20)`, a simulated 20k. One ran at desktop size, one as an iPhone 13. Each run gave up after three
   straight losses to the same pair.

| Run | Games | Where it stopped |
|-----|-------|------------------|
| Desktop, 20k | Lee siblings **won** B+4.5 · skate crew **lost** W+20.5, then **won** B+8.5 · Blue Hour duo **lost** W+22.5 and W+23.5 | still trying the rival |
| Phone, 20k | Lee siblings **won** B+6.5 · skate crew **lost** W+2.5, W+35.5, W+10.5 | **gave up at the skate crew** |

## Round 2, checked again

| Round-2 finding | Now |
|---|---|
| Full-body figures look like clip art (standing on the go table, wrong light) | **Replaced** by waist-up figures, tinted per scene. A big improvement; see §1. |
| Bond maxed in 2–3 games | **Fixed:** +1 a win, gifts +1/+2/+3. After 4 games the phone run's Hana is bond 2 (11k). |
| Hana dropped from the story | **Fixed in the writing:** the ending has a line for winning with Hana ("I didn't freeze. Not once.") and one for winning with someone else (Hana cheering in the front row, "Next season it's you and me at that table"). Both are good. I couldn't reach them at 20k; read in `town.js`. |
| Rival 2 easier than the seniors | **Fixed:** 9k/8k. |
| Partner chatter stuck on one line | **Fixed:** the lines rotate and stay up for 4 s. |
| No "what's next" | **Fixed, and it's the best change this round:** an orange **Next:** bar on the map and every place ("Next: Hana has something to tell you at the Society hall →"), and a Next button on the result panel ([loss panel](shots/r3-08-loss-panel.webp)). |
| Phone: result below the fold | **Fixed:** the page scrolls to the result (scrollY 542, panel at y 264 of 664) ([phone](shots/r3-09-phone-result-scrolled.webp)). |
| Unstyled buttons | **Fixed:** orange primary and outlined secondary buttons in the talk panel and the result panel. |
| A lost Cup round meant replaying from the quarter-final | **Fixed:** you retry the round you lost. |
| Emoji on the map | **Not yet:** the ink stamps and the padlock are painted (`assets/town/stamps/`), but `town.js` still draws the emoji pins ([map](shots/r3-07-map-still-emoji.webp)). |

---

## 1. The waist-up figures

**Verdict: the right call.** Each character now appears in one approved image everywhere: on the map's partner chip,
in the scene, in the talk panel, at the board. That removes the near-copy drift that made the painted-in people
feel uncanny. The per-scene tint works:
- The club's seniors pick up the lamplight ([club](shots/r3-03-vn-club.webp)).
- The skate park's four pick up the dusk ([skate](shots/r3-02-vn-skate.webp)).
- The office pair sit right in the plaza's daylight ([plaza](shots/r3-04-vn-plaza.webp)).

**What still gives them away:**

1. **The scale jumps between places.** The Lee siblings fill half the park scene, head and shoulders, bigger than the
   adults anywhere else ([park](shots/r3-01-vn-park.webp)). Children should be *smaller* in frame than the seniors,
   or framed lower. One rule for all places, such as "the crop line at the scene's bottom edge, heads at 38–45% from
   the top, children 15% lower", keeps the cast consistent from scene to scene.
2. **A pale halo around the cut-out.** Hair edges show a light fringe against darker backgrounds (most visible on the
   skate crew against the dusk). A 1–2 px inward feather on the mask, or a `drop-shadow` in the scene's own shade
   instead of a light one, hides it.
3. **The name tag sits on someone's chest.** "The Lee siblings · 19k & 18k · stamp ✓" covers Jiwoo's star T-shirt;
   on the skate park the tags cover both pairs' torsos. Move the tags to the scene's bottom edge, under the crop, or
   show the name only on hover and in the talk panel.
4. **Four faces in a row is a line-up, not a scene.** With the skate crew and the Blue Hour duo side by side, nothing
   says which two belong together or who you're talking to. Fixes:
   - Dim the pair you're not talking to (`filter: brightness(.7)`) and bring the speaker forward.
   - Or a small gap and a slight turn of each pair toward the other: the rival pair facing the crew reads as tension.
5. **The hall is empty** ([hall](shots/r3-05-vn-hall-empty.webp)). It's where the bond talks happen, so your current
   partner's waist-up figure belongs there, the same way the pairs stand in their places. Then "Talk with Hana ★"
   happens in the scene rather than in a box below it.
6. **Phone: the scene is a 135 px strip** with four heads in it, and the same portraits appear again, larger, in the
   talk card just below ([phone](shots/r3-06-phone-vn-skate.webp)). On a phone, drop the duplicate portraits from the
   talk card, or let the scene be taller (4:3) so it stays the main picture.

**The art style itself.** The user asked why AI images feel uncanny and noted these aren't cartoons. That holds for
the backgrounds more than for the people: the scenes are rendered with near-photographic light (sun glare, depth of
field, glossy floors), while the faces are simplified anime. The painted-in plaza
([for comparison](shots/r3-10-painted-plaza-for-comparison.webp)) shows the effect at its strongest: well drawn, but
every surface is equally sharp and lit. With waist-up figures in front, the gap is smaller but still there.
- **Option worth testing on one place:** repaint a background flatter, with fewer light effects, a limited palette,
  visible brushwork and softer detail behind the people. Compare it side by side with the current one.

## 2. Difficulty: the 20k wall is the skate crew

- **The jump is too big.** The Lee siblings (20k/19k) fall to a 20k with a 13k Hana. The next pair are **16k/15k: four
  ranks up** in one step. The research's pitfalls list warns about exactly this ("keep each step at 2–3 ranks").
  - Partner bond doesn't bridge it: after a win and a loss Hana is bond 1–2, so 11–12k, one or two ranks better.
  - The phone 20k lost three in a row (by 2.5, 35.5 and 10.5) and stopped. The desktop 20k lost once, then won.
  - So a 20k gets through *sometimes*, which is fine for an RPG. But three losses with nothing changing between them
    reads as a wall.
- **The rival is a second wall for a 20k.** The Blue Hour duo at 14k/13k beat the desktop 20k by 22.5 and 23.5. It's
  optional, but the Next bar and the "new!" tag point to it, so a beginner thinks it's the next thing to do.
- **The Cup (11/10, 8/7, 6/5) is out of reach for a 20k this season,** which is fine if it's framed. "Next season"
  in the ending implies a second season, so a beginner could aim at it then.

**What to change** (pick two):
- **(small) A loss streak helps.** After two straight losses to the same pair, the partner offers something: "Let's
  try a different plan. Take an extra hint this time." That's +1 hint for the next try, which the user's hint system
  already supports. It's a light form of dynamic difficulty (research pitfalls: comeback bonus).
- **(small) "Play again" says what changed.** After a loss the rematch button could read "Play them again (+1 hint)"
  or show the pair's weakness ("Dex over-extends: cut him off"). Then a retry is a plan, not a re-roll.
- **(medium) A middle pair.** Insert an 18k/17k pair between the siblings and the skate crew (a park or street
  pair), or make the skate crew 17k/16k and move the 16k/15k strength to their rematch ladder.
- **(small) The Next bar should rank by what you can do.** After the rival beat a 20k twice, the Next bar still said
  "Kai has something to tell you" (fine), and the map still flagged the rival as new. Mark the rival "optional", and
  when you've lost to them, point Next at the office plaza first.

## 3. The writing now

- **Losses have voices now** ("Dex: Drinks are on you. Come back anytime."; "Dae-ho: Come back when you've got more
  stamps."). Those two lines do more for the rivals than any win line.
- **Partner lines still ignore the board.** Kai's "Cut! Right there!" and "Don't let them breathe" come after quiet
  moves too, and in one game Hana said "That group of ours is fine. Don't worry." on three turns running (the line
  stays up while the opponents think). The rotation fixed the repeats across games, not the mismatch within one.
  - Tie fighting lines to contact moves: `aiFit` already knows when a move touches an enemy stone.
  - Clear the line when the partner's next turn comes round.
- **The partner line shares the status row with "Rio is thinking…".** They read as one sentence ("Hana: "Steady. One
  move at a time." · Rio is thinking…"). Put the partner's line next to their portrait (a small speech bubble at the
  avatar, which is already on screen at the left) and leave the status for turn info.

## 4. Smaller things

- On a fresh visit to the site, the day sign-in reward (`.ev-reward`) covered the whole viewport for several seconds
  and swallowed clicks on the town's Start button and map. It's not part of Baduk Society, but a new player's first
  tap on the town hits it.
- The map's "Day 1 sign-in: +3" toast sits over the town's top bar.

## Ranked suggestions

| # | Suggestion | Size | Why |
|---|---|---|---|
| 1 | **Ease the 20k wall:** an extra hint after two straight losses to a pair, and a middle pair (or a 17k/16k skate crew). | small–medium | §2; research pitfall "grind walls", steps of 2–3 ranks |
| 2 | **One framing rule for the waist-up figures:** the same crop line and head height in every scene, children framed lower, tags off their chests, and a feathered mask edge. | small | §1.1–1.3 |
| 3 | **Your partner in the hall**, waist-up, so the bond talks happen in the scene. | small | §1.5; research §2–3 (bond scenes in context) |
| 4 | **Wire up the painted stamps and padlock** and remove the emoji pins (the user asked). | small | Map |
| 5 | **Partner lines in a bubble at their portrait,** fighting lines only after contact moves, cleared on their next turn. | small | §3 |
| 6 | **Two pairs in one scene:** dim the one you're not talking to, and turn the rival pair toward the other. | small | §1.4 |
| 7 | **Phone scenes taller (4:3), and no duplicate portraits** in the talk card. | small | §1.6 |
| 8 | **Test a flatter background style on one place** (the park) against the current one, for the uncanny question. | medium | §1, the style note |
| 9 | **Mark the rival optional** and point Next at the main path after a loss to them. | small | §2 |
| 10 | **Keep the site's sign-in reward off the town's first screen**, or make it ignore clicks. | small | §4 |

Next round (the last): replay after these, a 15k seat through the Cup to reach both Hana endings, and the summary
of the top 10 recommendations across all rounds.
