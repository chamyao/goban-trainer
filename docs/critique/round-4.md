# Critique round 4: three seasons, start to Cup

Played on main at `a6bec211`. This is the last round: it checks round 3's findings and plays three full seasons,
all started at the same time:

| Run | My seat | Partner | Result |
|-----|---------|---------|--------|
| Desktop | simulated **15k** (`aiShare(15)`) | **kept Hana all season** | **Champion in 11 games** (lost to the office pair once and the club once). Hana reached bond 5 in game 11. |
| iPhone 13 | simulated 15k | switched to each new partner (Kai, then Yuna) | **Champion in 10 games** (lost to the club once). Yuna finished at bond 4. |
| Desktop | simulated **20k** | Hana, then Kai | 7 games: siblings ✓, skate crew ✗✓, Blue Hour duo ✗✓, office ✓, club ✗ (W+5.5). **No wall.** |

## Round 3, checked again

| Round-3 finding | Now |
|---|---|
| A 20k stuck at the skate crew (16k/15k) | **Fixed.** At 17k/16k, the 20k beat them on the second try, then the rival on the second try, then the office pair first time. The club (10k/9k) beat them by 5.5, a close game. |
| An extra hint after two straight losses | In the code; the 20k never lost twice running, so it didn't trigger in play. |
| Waist-up framing: scale, tags on chests, halo | **Fixed.** Names sit above heads, the kids are smaller ([park](shots/r4-04-park.webp)), and the halo is now a tight dark edge. |
| Two pairs in one scene read as a line-up | **Fixed.** The pair you're not talking to is dimmed, and the rival's tag says "optional · new!" ([skate](shots/r4-02-skate-dimmed.webp)). |
| An empty hall | **Fixed.** Your partner stands in the hall with "has something to tell you" over her head ([hall](shots/r4-03-hall-partner.webp)). |
| Emoji on the map | **Fixed, and it's the nicest screen in the game now** ([map](shots/r4-01-map-fresh.webp)): wooden signs, locked places greyed under fog with a padlock on the sign, an ink stamp card with dashed empty slots, and a bobbing "new!" tag. |
| Partner lines ignore the board | **Fixed.** Kai's "They're thin here. I'm going in." came right after his stone touched White ([bubble](shots/r4-07-partner-bubble.webp)). The line sits in a bubble with his face. |
| Phone: scene a thin strip, duplicate portraits | **Fixed.** The scene is 4:3 and the talk card has no portraits ([phone](shots/r4-06-phone-skate.webp)). |
| Rival marked optional, Next points at the stamps | **Fixed.** |

## What's still open

1. **The phone place list's thumbnails are the painted-in scenes the user rejected.** The list uses
   `THUMB = { park: "scene/park-kids", plaza: "scene/plaza-office", … }`, so on a phone the siblings and the office
   pair are seated at their tables in the thumbnails, in the near-copy style the user found uncanny
   ([phone map](shots/r4-05-phone-map-thumbs.webp)). Use the empty scene paintings, or the empty painting with the
   waist-up pair in front of it, as on the place page.
2. **The climax still lands as an ordinary win.**
   - The champion panel opens with Hana's everyday win line, "We read each other well today!", right above her
     real ending line ("I didn't freeze. Not once.") ([champion](shots/r4-09-champion-hana.webp)).
   - The final starts with Dae-ho's line in grey status text ([final](shots/r4-08-cup-final-start.webp)).
   - The Cup hall now has a crowd painted in, seen from behind, which suits it, and the ending writing is good. Two
     small things would make the moment:
     - Skip the generic win line when there's a Cup line.
     - Open the final with a talk panel (both pairs' faces, Dae-ho, then your partner).
3. **Hopeless games drag on.** One 20k loss to the rival ran **154 moves and 4½ minutes** to end W+88.5, with every
   black stone captured. Pair go at 9x9 is a 2–3 minute game; when the score network has you more than 40 behind
   with half the board settled, the partner could offer "Shall we call this one and try again?" That's a resign with
   the loss's coin and bond, since it's past 20 moves.
4. **The game panel says whose turn it is twice:** "Opponent's move." over the seat chips and "Ms. Ito's move." under
   the bubble. And the **Retry** button shows for a moment between seats as a default grey browser button
   ([bubble](shots/r4-07-partner-bubble.webp)). Show Retry only after a real error.
5. **Small writing points:**
   - The Next bar writes "at the riverside park" in lower case.
   - Hana's first bond talk ("You moved in by the bridge, right?") still forgets she came to your door in the
     opening.
   - The rival and Cup lines are still unquoted while the town pairs' lines are quoted.
6. **The map's fog is a hard-edged rectangle** around each locked place. A soft radial mask would read as weather
   rather than a box.
7. **The site's "Day 1 sign-in: +3" toast** sits over the town's top bar on a fresh visit (site-wide, left alone by
   Primary).

## How the season plays now

At 15k, keeping Hana, the season took 11 games, about 30 minutes of play. The bond talks arrived roughly one every
two games, and Hana's last talk ("this was the best season I've had at that table. Partner.") came right before the
Cup. Her ending pays off her level-3 confession ("I froze at last year's Cup"). That's the arc round 1 said was
missing, and it now holds together.

Switching to Yuna still wins, and the other ending puts Hana in the front row ("Next season it's you and me at that
table"). Both endings point to "next season", and the Next bar then offers stronger rematches and defending the Cup.
That's the right shape for a postgame, though there's nothing new in it yet.
