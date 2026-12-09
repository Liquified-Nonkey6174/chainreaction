# Ratings (Elo) — design notes

Status: agreed, not built yet.

## Decisions
- **Online games only.** Local games and games where one person controls several players don't count.
- **Two ratings per player:** one for 1v1 games, one for multiplayer (3+ players).
- **Trust: agreement check.** Every player in a finished game reports the result; it only counts
  when all reports match. (The database is world-writable, so this stops casual cheating, not a
  determined cheater.)
- Still open: whether board size gets its own rating (suggested: no, one rating for all sizes).

## How a multiplayer game is rated (pairwise Elo)
- Use the finishing order (the same `rankedEntries()` order the leaderboard uses; Last Place Wins
  uses its own order; a forfeit or disconnect counts as last; players knocked out by the same
  explosion draw with each other).
- Treat the game as a 1v1 result against every other player: finishing above someone is a win,
  below is a loss.
- Each pair uses the normal Elo update, with K divided by (players - 1), so big games don't swing
  ratings more than small ones. Changes across the whole game add up to zero.
- Example (K = 32, 4 players): A (1500) wins ahead of B (1600), C (1400), D (1500):
  +6.8 vs B, +3.8 vs C, +5.3 vs D = about +16.

## Rated AIs
- AIs have fixed ratings that never change; they anchor the scale.
- Each difficulty's rating is found by simulating thousands of AI-vs-AI games headlessly.
- In-between strengths (e.g. "1300 AI") by blending, e.g. Smartass with a chance of a random move,
  calibrated the same way. Lets the game offer "play an AI near my rating".

## Smaller points
- Provisional period: bigger K for a player's first ~10 rated games.
- Ratings belong to the username / device id, so changing username keeps the rating.
- A public ratings leaderboard (1v1 and multiplayer tabs).
