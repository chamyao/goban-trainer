# The fight reader (fight.js)

What the user asked for: "an attack happens when a group doesnt have clarified eyes and we threaten to surround it",
and "something like this running in the background for the purpose of guiding the character dialogue".

## The Go it follows

- **Weak and safe groups.** A group is safe when it has two of three things: eyes (or real eye space), a base (room
  to make eyes where it stands), and a way out to open space or to a strong friend. With fewer than two it is weak
  (Go Magic, "How to think during the middle game"). Resigning in Sente puts it this way: an unsettled group needs "a
  way to make eyespace or a way to escape to the center".
- **Attack.** You threaten to enclose a weak group: take its base or eye space, close its way out, or cut it off from
  its friends. The aim is usually profit while it runs, not the kill: "the exploitation of an opponent's weak groups
  to derive benefits". It is best done from a distance and toward your own strength. A contact play tends to make
  the defender stronger.
- **Defence.**
  - Run: jump out toward open space or a friend.
  - Settle: make a base or eyes where the group stands.
  - Sabaki: light play, with sacrifices.
  - Counterattack.
- **A fight for life.** The group has no way out and not two eyes, so it has to live where it stands. When two such
  groups touch, it is a capturing race.
- **GNU Go** models the same ideas:
  - "dragons": strings that can't be separated;
  - eye space, counted by who moves first;
  - an escape route ("potential to escape towards safety, in case it cannot make two eyes locally");
  - a surrounded status;
  - a weakness score from 0 to 1.

## How fight.js reads it

1. **Ownership.** After each move, KataGo's score network (ScoreEngine) reads ownership in the background, twice
   (once with each side to move). Only the latest position is read; positions in between are skipped.
2. **Groups.** Strings are joined into groups through empty points the network gives to that colour.
3. **Each group's numbers.**
   - Safety: the average ownership of its stones (s).
   - Eye space: the points it owns, reached from its liberties.
   - Way out: the open points (owned by no one yet) within five steps, travelling only through points the other
     side doesn't own.
   - Whether it reaches a strong friend.
4. **Status.** Each position is read twice, once with each side to move, because the network leans toward the side to
   move. Each group gets both of GNU Go's questions:
   - sAtk: its safety with its opponent to move ("in trouble if attacked?").
   - sDef: its safety with itself to move ("can it be saved?").

   The ground around it (eye space, the way out) is read with the group to move, so "shut in" means shut in even then.
   - Dead: sDef < -0.45 (lost even moving first).
   - Weak: sAtk < 0.55, or shut in (no friend, fewer than 3 open points and fewer than 5 eye points) with sAtk < 0.8.
   - Safe: sAtk > 0.85, or a strong friend reached, or eye space of 5 or more together with a way out of 12 or more.
   - Unsure: anything in between. An unsure group keeps the status it had on the last reading (`carry()`), so a group
     sitting on a line doesn't flip with every exchange.
   - Enclosed: weak and shut in.
5. **Events**, from comparing the reading with the previous one, for weak groups within 3 points of the move:

   | Event | What happened |
   | --- | --- |
   | attack / threat | The other side's move shrank the group's way out, its eye space or its safety ("threat" when the group is ours). |
   | run | The owner's move widened its way out. |
   | settle | The owner's move grew its eye space. |
   | safe / escaped | A group that was weak has stayed safe for two readings running ("escaped" when it's theirs). A running group looks safe for a move each time it answers an attack; that is running, not escaping. |
   | lost / kill | A group became dead (sDef < -0.55) ("kill" when it's theirs). |
   | enclosed / trapped | A weak group was newly shut in ("trapped" when it's theirs). |
   | race | Enclosed weak groups of both colours share a liberty. |
   | invade / invaded | A new weak group appeared on ground the other side owned ("invaded" when it's theirs, in our area). |

   Lone stones, which aren't groups yet, and the first moves of a game are left out. Lives and deaths have to cross
   a margin, so a group sitting on a threshold doesn't flicker between states.

## The dialogue

- town.js `TOWN.fight` holds each partner's lines for each event. `_me` lines are for your partner's own move, `_you`
  for yours and `_them` for the challengers'. `{where}` becomes "the right side", "the top-left corner" and so on.
- Your partner says at most one line a round. A group living, dying or being shut in is said at once.
- The same group and event is not repeated within 16 moves.
- Small talk only fills the gaps when the fight has been quiet.

## How it was checked

It was run over moves 60–140 of a pro game: Lee Sedol (Black) against Yu Ch'ang-hyeok, 2003. Problems found and fixed:
- The side-to-move lean made groups flip between weak and safe on alternate moves, producing an "attack" then an
  "escaped" a move later. Fixed by reading twice, with each side to move.
- Groups on the line flickered between states. Fixed by the unsure band.
- Running fights read as "escaped". Fixed by requiring two safe readings running.
- "Lost" and "trapped" were judged too harshly. Fixed by asking sDef for death.

After the fixes it reads the fights the way a commentator would:
- moves 65–75: the attack on White's centre group;
- moves 90–102: the running fight at the bottom;
- move 114: the invasion at the top right;
- moves 119–131: the chase there, with White shut in, then pushing out;
- moves 135–139: the attack on the top-right group;
- moves 103–118: quiet, with nothing reported.

## Checking it

Set `localStorage.setItem("gt-fight", "1")` and play a Baduk Society game. Weak groups are ringed (yellow, or red when
shut in), dead groups are crossed, and the panel shows what the reader saw on its last reading.

## Limits

- **Ladders and cutting points.** Whether stones form one group, and whether a group can get out, can depend on
  reading ahead. Ownership from a single position only approximates that.
- **Hard cases.** Light sabaki shapes, and moves that attack one group while defending another, are hard to read.
- **Speed.** One reading takes well under 2 s on a laptop, but about 7 s on a slow machine. On a slow machine
  readings fall behind, and lines about moves more than 4 moves old are dropped.
