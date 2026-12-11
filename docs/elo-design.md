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
- Each difficulty's rating was found from ~4,100 AI-vs-AI 1v1 games (5x5 and 8x8), Human
  anchored at 1200: Dumbass 460, Subhuman 500, Random 620, Novice 890, Casual 1090, Human 1200,
  Smart 1250, Clever 1380, Expert 1520, Master 1700, Smartass 1890. Novice/Casual are Human with a
  50%/25% chance of a random move; Clever/Expert/Master are Smartass with 30%/20%/8%.
- In-between strengths (e.g. "1300 AI") by blending, e.g. Smartass with a chance of a random move,
  calibrated the same way. Lets the game offer "play an AI near my rating".

## Smaller points
- Provisional period: bigger K for a player's first ~10 rated games.
- Ratings belong to the username / device id, so changing username keeps the rating.
- A public ratings leaderboard (1v1 and multiplayer tabs).
