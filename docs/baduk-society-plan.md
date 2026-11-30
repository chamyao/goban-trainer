# Baduk Society: plan

(Named "Baduk Society" by the user; the code keeps the route `#/town`, the file `town.js` and the `pt-` classes.)

The user liked the town and RPG side of the Wii Bakugan game: your own character, a park full of people to challenge,
earning, a shop, a notice board and collecting a team. They asked for **a new town** where **the battle is a game of
go**, played as **pair go**, in a **modern** setting, with **painted scenes** ("yeah lets try 2"). It's original: no
names, characters or art from any other game.

## The game

- **Pair go:** you and a partner (Black) against two challengers (White). The order is you, their first, your partner,
  their second, then round again. Partners don't talk, so you read each other's moves. Two passes in a row end it. The
  score network marks the dead stones; you accept, then it's area scoring (komi 7.5).
- **The other three seats:** the score network (ScoreEngine, kata1-b15c192, a full KataGo network trained on every
  board size), one look per move. A seat's strength is a share of the legal points drawn at random, and it plays the
  network's favourite of those (aiShare, calibrated on 19x19, still to tune for 9x9). Its style leans among the best
  few (aiFit: fighter, territorial, influence and so on). The pro-style networks can't be used on 9x9: they're 19x19
  only, with the policy layer wired to the 361 points, and the first version read a scrambled board through them (the
  user: "for 9x9 the ai play was insanely bad"). Lionffen also gives 9x9 corners a tenth of its policy.
- **Board:** 9x9 to start; 13x13 and 19x19 later, as the town opens up.

## The loop

- **Your character:** a name for now. Looks (hair, outfit) come with the art.
- **The town:** painted places you tap between. Version 1 has the park. Later: the corner shop, the go club, a street,
  the school roof, the tournament hall.
- **Challenger pairs:** people standing in the scene. Tap one to talk, then play. Pairs can be replayed. Each has two
  people with their own strength and style; some pairs fit well together and some clash.
- **Partners are the collection:** Hana to start; Kai (beat the skate crew), Yuna (beat the go club seniors), more
  later. Each has a strength, a style and a **bond** (2 per win together, 1 per loss, more from gifts). Bond levels will
  unlock lines and an outfit. Each bond level makes the partner **one rank stronger** with you (the user: "1 rank
  per bond"). **Hints** (the user: "for each bond level, you can give or recieve an additional hint per
  game"): each bond level gives one hint a game. You can **ask** your partner on your move (their network at full
  strength, shown as a green mark), or **guide** them: on their next turn the game waits and they play where you tap.
- **Coins:** a win pays the pair's coins and a loss pays 2. They're spent at the corner shop on gifts (bond); outfits
  and cosmetics come later.
- **Notice board:** goals that pay coins (first win, three pairs beaten, every pair, bond 3, three partners). Later
  goals open new places and tougher pairs.

## Version 1 (in now)

- `town.js`: `#/town` (the park, partners, notice board, shop) and `#/town/play` (the pair game on the site's board).
  There's a Baduk Society card on the Library's Events shelf.
- Four pairs: the Lee siblings (20k/19k), the skate crew (16k/15k), two from the office (13k/12k) and the go club
  seniors (10k/9k). Three partners: Hana 13k, Kai 11k and Yuna 9k.
- Kept in this browser (`gt-town`). Syncing with the progress row comes later.
- CSS classes are `pt-*`, because the Three Kingdoms world already uses `town-*`.
- Test: `tests/playtest/town.js`.

## Art (Graphics)

The painted style is the avatar portraits' style, in a modern everyday setting.

1. **The park:** `assets/town/park.webp`, 16:9 (about 1920×1080), a city park in late afternoon: a go table under a
   tree, benches, a fountain, a vending machine, the corner shop's front at one side, and open space in the
   middle-left and middle-right where people will stand. No people painted in.
2. **Portraits** (waist-up, cut out on transparency): the partners Hana, Kai and Yuna, and the eight challengers.
3. **Standing figures** of the challengers, small and full-body, to place in the scene.
4. Later: your character's looks, the other places, partner outfits.

## Next

- The art in place: the park painting, figures in the scene, portraits in the talk box and next to the board.
- More places and pairs, bond rewards, outfits in the shop, 13x13.
- Syncing (`progress.town`) once the shape settles.

## Story and progression (after the Critic's round 1; the user: "just go for an entertaining game")

- **The arrival:** you've just moved in by the river bridge. Hana sees your go bowls in a moving box: the Society
  holds its Cup at the end of the season, and she needs a partner. Win a stamp from the pair at each place to enter.
- **Stamps:** beating a place's pair the first time gives its stamp, shown in the top bar. All four open the
  **Society Cup** at the hall: three games in a row (the skate crew at their Cup strength, then the go club seniors,
  then the rival pair). A loss ends the run, and you can enter again any time. Winning the final makes you champion:
  an ending line, 100 coins and a goal. You can defend the Cup again.
- **The rival pair, the Blue Hour duo** (Dae-ho, cocky; Mina, cool): met at the skate park after the skate crew, at
  the go club after the seniors, and in the Cup final (14k/13k, then 11k/10k, then 8k/7k).
- **Rematch ladder:** each win over a town pair brings them back a rank stronger (up to 5), for 5 more coins each.
- **Bond tiers:** Acquaintance, Teammate, Friend, Trusted, Close, Kindred, with a bar toward the next level. Each new
  level has a short scene with that partner, told at the hall ("Talk with Hana ★").
- **Partners in play:** a line now and then after their own move. "Ask" hints lean toward the partner's style.
- **The result panel:** the score, the partner's line, the opponents' line, coins, the bond bar, stamps, goals paid,
  places opened, recruits and Cup progress. After a normal loss there's "Play them again".
- **Economy:** an early resign or a loss under 20 moves pays nothing; gifts are +1/+3/+8 bond for 5/12/30 coins, one
  per partner per game played.
- Tests: `tests/playtest/town-story.js` (the story and the Cup), `tests/playtest/town.js` (the real games).

## After the Critic's round 2 (the user's focuses: navigation, the plot, the figures)

- **People in scenes** stand waist-up at the foot of the painting, visual-novel style, tinted to each place's light
  (sunset at the skate park, lamps at the club). Full bodies on one fixed spot stood the rivals on a go table and "look
  like clip art". The full figures stay in assets/town/figures for later use.
- **What's next:** a "Next:" bar on the map and every place, and a "Next: … →" button in the result panel (in order: a
  bond talk waiting, a rival waiting, the next stamp, the Cup). A won Cup round has "Play the semi-final now".
- **Balance:** a win is +1 bond (a played loss pays coins only), gifts +1/+2/+3, so the 15 talks spread across the
  season. The Cup is stronger (11k/10k, 8k/7k, final 6k/5k) and the second rival meeting is 9k/8k, above the seniors.
  A lost Cup round can be retried (no restart from the quarter-final).
- **Hana's arc** pays off in the ending whoever your partner is: with her, "I didn't freeze. Not once."; without her,
  she's cheering in the front row and promises next season.
- Fixed: the partner chatter repeated line 0. Buttons in town have their own style.

## 19x19, the main game (the user: "we should progress up to 19x19 as the main game anyway, 9x9 should just be an intro")

- The park's siblings are a quick 9x9 to start; every other pair, the rivals and the Cup play 19x19.
- On 19x19 the seats play with the character's own pro-style network (aiplay.js OwnPlay: the 7k version for 8k and
  stronger, else the 10k), weakened by a share of the legal points as the avatars' versions are, so each character's
  style is the network's own. The partner's hints use their network too. 9x9 keeps the score network with the lean.
- A 19x19 game counts as played after 60 moves; the seats think a little quicker there.
- No 13x13, and no 9x9 network training (the user: "13x13 would need further training", "its not worth").
