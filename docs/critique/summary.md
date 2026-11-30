# Baduk Society critique: summary

Four rounds over about three and a half hours (round 1 at `2938a3d`, round 4 at `a6bec211`). In all, 60 or so full
pair-go games were played in the browser with the real score network. My seat played at several strengths: strong
(the network's top move), and simulated 12k, 15k and 20k via the game's own `aiShare`. Runs were at 1280x800 and as
an iPhone 13. Research: [rpg-research.md](rpg-research.md). Rounds: [1](round-1.md) · [2](round-2.md) ·
[3](round-3.md) · [4](round-4.md).

## Where it started and where it is

**Round 1** found:
- A painted map and four pairs, with no reason to be in town, no goal, no rival and no ending.
- Bond as a bare number, and a gift economy that paid least for the dearest gift.
- An instant resign that paid bond and coins.
- On phones, a board that opened off-screen with the partner's portrait over it.

**Round 4** played:
- A season with an arrival scene, a stamp card, an optional rival pair met twice, and a three-round Cup.
- Fifteen bond talks paced across the season, and two endings that pay off Hana's arc.
- A map with signs and fog instead of emoji, and waist-up figures tinted to each scene.
- A Next bar that always says what to do, and a difficulty curve a 20k can climb.
- Two 15k runs won the Cup in 10–11 games each. A 20k reached the go club in 7 games with no wall.

## Top 10 recommendations across all rounds

| # | Recommendation | Round | Status |
|---|---|---|---|
| 1 | **A visible goal and an arc:** the stamps, the Society Cup, an arrival scene, and an ending (research §1: badges and a league) | 1 | ✅ Done: the opening, the stamp card, the Cup, two endings |
| 2 | **A recurring rival pair** met on the way and waiting in the final (research §1 and §6) | 1–2 | ✅ Done: the Blue Hour duo, optional, with good loss lines. Still open: a pre-final talk panel to stage the climax. |
| 3 | **Bond as a relationship:** named tiers, a bar, a talk per level, paced across the season (research §2–3, §5) | 1–2 | ✅ Done: 15 talks, +1 a win, gifts +1/+2/+3, a talk unlocks at the hall |
| 4 | **Keep Hana in the story** whatever the partner choice, and resolve her Cup arc | 2 | ✅ Done: both endings. Open: drop her generic win line above the ending line. |
| 5 | **The people in the scenes:** not full-body clip art. The painted-in people were tried and rejected as uncanny, then waist-up figures with one image per character, per-scene tint, consistent scale and dimming | 2–3 | ✅ Done. Open: the phone list's thumbnails still use the rejected painted-in scenes. |
| 6 | **Game navigation:** a Next bar, next-step buttons on the result, the result in view on phones, the map's signs and fog, no emoji | 2–3 | ✅ Done. Open: the map's fog is a hard rectangle; the turn is announced twice; Retry flashes between seats. |
| 7 | **A difficulty curve a beginner can climb:** steps of 2–3 ranks, a hint after two straight losses, the rival marked optional | 3 | ✅ Done: a 20k now gets through. Open: let the partner offer to end a hopeless game (one ran 154 moves to W+88.5). |
| 8 | **An economy with choices:** gifts that scale, one per game, no reward for an instant resign | 1–2 | ✅ Partly. Coins still pile up (280–350 at the end of a season) with nothing but gifts to buy: add stone sets, board skins, partner outfits and a stamp-card frame (research pitfall "coin sinks"). |
| 9 | **Partners who feel present in play:** lines that follow the board, in a bubble with their face, and hints in the partner's style | 1–3 | ✅ Done: contact-aware lines, style-leaning hints. Next step: one Cup-final line per partner. |
| 10 | **The art direction question:** why AI images feel uncanny. Keep one approved image per character, simplify backgrounds behind people, and test a flatter background style on one place against the current near-photographic one | 3 | ⏳ Open: a style experiment, not a bug. |

## The open list, in priority order

1. Phone place-list thumbnails: swap the painted-in scenes for the empty scenes (small).
2. The champion panel: drop the generic win line, and open the final with a talk panel (small).
3. The partner offers to end a hopeless game (small).
4. Things to buy with coins: stone sets, board skins, outfits, a stamp-card frame (medium).
5. A postgame with something new: "next season" ladders, new pairs or 13x13, since both endings promise it (large).
6. A test of a flatter background style on one place (medium).
7. Polish: soft fog on the map, one turn line, no default Retry button, capitalised place names in the Next bar,
   Hana's first talk, consistent quotes (small).

## What worked in this process

- **Simulated seats at fixed strengths** (`aiShare(12/15/20)`) gave repeatable difficulty data. They found the
  skate-crew wall that a strong seat never sees.
- **Reading the code next to the screen** caught bugs a playthrough would only hint at: the chatter index that
  always picked line 0, and the gift values that paid least for the dearest gift.
- **The user's direct calls redirected the art twice** (full-body figures were clip art; painted-in people were
  uncanny). The fastest loop was to put a crop next to a sentence on what was wrong.
