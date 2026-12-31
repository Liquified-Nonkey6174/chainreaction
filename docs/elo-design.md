# Ratings (Elo) — design notes

Status: built (December 2026). Code: the "RATINGS (Elo)" section of index.html.

## Decisions
- **Two ratings per player:** one for 1v1 games, one for multiplayer (3+ players).
- **Trust: agreement check.** Every player in a finished game reports the result; it only counts
  when all reports match. (The database is world-writable, so this stops casual cheating, not a
  determined cheater.)
- **One rating for all board sizes.**
- Rated: **online games**, and **local games with exactly one person against AIs** (several people on one device aren't rated). AIs count at their fixed rating. With one person there's nobody to cross-check, so those results are taken as reported.
- Your two ratings are always shown in the top bar (click for the leaderboards).
- **Last Place Wins games aren't rated.**

## How a multiplayer game is rated (pairwise Elo)
- Use the finishing order (the same `rankedEntries()` order the leaderboard uses; a forfeit or disconnect counts as last; players knocked out by the same
  explosion draw with each other).
- Treat the game as a 1v1 result against every other player: finishing above someone is a win,
  below is a loss.
- Each pair uses the normal Elo update with K shared between the opponents but scaled up by
  (1 + log2(opponents)), so a bigger game counts for more: x1 for 1 opponent, x2.6 for 3, x7.6 for 99.
- Example (K = 32, 4 players): A (1500) wins ahead of B (1600), C (1400), D (1500):
  +6.8 vs B, +3.8 vs C, +5.3 vs D = about +16.

## How it's stored (Firebase)
- `ratings/{userId}`: `{ name, r1: {rating, games, wins, best}, rm: {...}, updated }` (r1 = 1v1, rm = multiplayer). Start: 1200.
- `ratedGames/{gameId}/reports/{userId}`: each player's finishing order + who played, as one string.
- `ratedGames/{gameId}/applied`: claimed with a transaction by the first client that sees every
  expected report match; that client writes the new ratings and `applied/changes` (before/after
  per player), which every client shows on its win screen.
- The host gives each game an id (`gameId` in the start / new-game messages). Each player's
  account id travels in the room's presence data and the seat list.
- K = 48 for the first 10 rated games (provisional, shown with "?"), then 32; divided by
  (players - 1).
- **Firebase rules needed** (merge into the existing rules, next to `chat`, `rooms`, `users`...):

  ```json
  "ratings": {
    ".read": true,
    ".indexOn": ["r1/rating", "rm/rating"],
    "$uid": { ".write": true }
  },
  "ratedGames": {
    "$gameId": { ".read": true, ".write": true }
  }
  ```

  Without them the win screen says "Not rated: the database isn't allowing ratings to be saved".

## Rated AIs
- AIs have fixed ratings that never change; they anchor the scale.
- Each difficulty has two ratings, 1v1 and multiplayer, both with Human anchored at 1200:

  | Level | 1v1 | Multiplayer |
  |---|---|---|
  | Dumbass | 460 | 820 |
  | Subhuman | 500 | 890 |
  | Random | 620 | 920 |
  | Novice | 890 | 1070 |
  | Casual | 1090 | 1110 |
  | Human | 1200 | 1200 |
  | Smart | 1250 | 1200 |
  | Clever | 1380 | 1250 |
  | Expert | 1520 | 1290 |
  | Master | 1700 | 1350 |
  | Smartass | 1890 | 1390 |
  | Genius | 1940 | 1390 |
  | Godlike | 1990 | 1410 |
  | Omniscient | 2430 | 1790 |

- 1v1: ~4,100 AI-vs-AI games (5x5 and 8x8), plus ~600 Genius-vs-Smartass games and ~360
  Godlike games. 5x5 and 8x8 count equally.
- Multiplayer: ~4,200 AI-only games with 3-6 players (5x5 and 8x8). Every pair of players in a
  game counts as one result (higher finish wins, same finish is a draw), the same way multiplayer
  ratings are updated. Skill matters much less with more players, so the spread is much smaller.
- Novice/Casual are Human with a 50%/25% chance of a random move; Clever/Expert/Master are
  Smartass with 30%/20%/8%. Genius is Smartass with much better first-square choice: an
  opening book on 5x5 (every 2-player opening played out 300 times by Smartass-level players),
  and 100 simulated starts instead of 10 on other boards. Searching deeper or longer during
  the game, wider reply checks, exact forced-win checks and Monte-Carlo move choice were all
  tried and didn't beat Smartass, so they aren't used.
- Godlike is Genius plus, on 5x5, a trained neural network that judges positions in its 1v1
  search, and on bigger boards 2.5x the thinking time (1s per move once two players are left).
  It won 68% of 5x5 games and 60% of 8x8 games against Smartass, and 57.5% of 5x5 games against
  Genius. In multiplayer it only helps once two players are left. How it was trained:
  `tools/ai-training/README.md`.
- Omniscient is Genius's opening plus, with two players left, the alpha-beta engine from the
  engine-analysis page choosing the move (1s), and with more players, Smartass-level simulated
  finishes for every candidate move (1.5s, the engine judging the last two). It won 87% of 5x5
  and 11 of 11 8x8 games against Godlike in 1v1, and 44 of 46 3-player / 23 of 30 4-player 5x5
  games against Godlikes. Last Place Wins: plays as Godlike.
- Omniscient's first square (2 players, boards up to 12x12) comes from an engine opening book:
  for every 2-player opening, the position right after the opening explosion judged by the
  engine (4s per opening on 5x5, down to 0.8s on 12x12). This version beat the one using
  Genius's opening in 41 of 69 games (59%), hence 2430.
- In-between strengths (e.g. "1300 AI") by blending, e.g. Smartass with a chance of a random move,
  calibrated the same way. Lets the game offer "play an AI near my rating".

## Smaller points
- Provisional period: bigger K for a player's first ~10 rated games.
- Ratings belong to the username / device id, so changing username keeps the rating.
- A public ratings leaderboard (1v1 and multiplayer tabs).
