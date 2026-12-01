# Sit & Go against bots (sng.js, sng-core.js)

The user: "simulate a tourney vs bots", "importantly I would like the site to save my actions and put it through an
actual solver".

## Phase 1: built
- **Format:** a 6-max turbo Sit & Go. You play five bots: two regs, a nit, a calling station and a maniac. Each player
  starts with 1500 chips, blinds go up every 8 hands, and the top two are paid 65% / 35%. When you bust, the
  remaining bots play the tournament out unseen.
- **Bots, preflop:** position charts over the 169 starting hands, ranked by all-in equity against a random hand
  (`SNGCore.rankHands`, 40,000 deals each). From 13 big blinds down they play push/fold, using approximate Nash shares.
- **Bots, postflop:** a Monte Carlo equity estimate (350 deals) against each opponent's range, read from their
  preflop action. Bet sizes, bluffs and calling margins follow each bot's temperament. This is not a solver.
- **Saving:** every hand is kept (localStorage `gt-sng`, last 20 tournaments) with the blinds, starting stacks and
  positions, your cards, the cards shown down, the board, and every action in order. The hands page shows each one
  as text and can download them all.

## Phase 2: next
- **Your postflop decisions in heads-up pots:** run through
  [postflop-solver](https://github.com/b-inary/postflop-solver) (already wrapped in `tools/poker`). The ranges come
  from the preflop line, and you see the solver's frequencies for your hand and the EV cost of your action.
  - Where it runs: a server, or your own computer, using a script that reads the saved hands. Its AGPL license is
    simplest kept off the site. Turn and river spots could also run in the browser as WASM.
  - Speed: a flop on a 4-core machine takes minutes and 3–4 GB, so this is an after-session check, not a live one.
- **Short-stack preflop:** checked against a push/fold Nash solve with ICM for the actual stacks and payouts.
- **Deeper preflop:** compared with the charts (there is no open-source full preflop solver).

## Phase 3: solver bots
- A precomputed flop library, one solve per standard preflop line, flop and stack depth, mapped to the nearest flop.
  The turn and river are solved live.
- Multiway pots and unusual lines stay with the rules-based play.
