# AI training tools

How the Godlike AI's position-judging network and the Genius/Godlike opening book were made.
Everything runs from this folder with Node (the engine is read straight out of `../../index.html`)
and Python 3 with numpy.

## Value network (Godlike, 5x5)

1. Record self-play games. Each line is one position: player to move, the winner, and one
   character per square.

   ```bash
   node gen.js 5 12000 d5_1.txt                                        # round 1: Smartass, 8% random moves
   node gen.js 5 5000 e5_1.txt '{"vnet":"v5_h32.json","rnd":0.05}'     # later rounds: the previous network
   ```

2. Train. The last file matching `FILES` is held out to check the fit. `EXTRA=1` adds the
   largest-group-of-3s inputs. The third argument is the number of hidden units, the fourth
   the number of passes over the data.

   ```bash
   EXTRA=1 FILES='[de]5_*.txt' python3 train.py 5 v5.json 32 14
   ```

3. Test it against Smartass. Every random opening is played twice, once from each seat.

   ```bash
   node arena.js '{"net":"v5.json"}' '{}' 100 5
   ```

4. Fold the normalisation into the weights (smaller, same results) and paste the output into
   `VALUE_NET_5` in `index.html`.

   ```bash
   python3 fold.py v5.json v5_fold.json
   ```

What was measured: about 36,000 round-1 games, then 20,000 games per round played by the
previous round's network. The round-2 network (32 hidden units) won 63% of games against Smartass
from random openings, and 68% with the opening book. Round 3 and a 48-unit network did no
better head-to-head.

## 8x8 (didn't work)

16,000 8x8 games (Smartass searching 3 moves deep, for speed; 1.6 million positions) were
recorded and several networks trained on them. None beat Smartass's hand-made evaluation:

- trained on game results: 43%, and 46% even with 2.5x the thinking time;
- with Smartass's 13 hand-made measures as extra inputs: 25%;
- trained on TD(lambda) targets (`td.py`: each position learns from the network's own estimate
  of the next positions, blended with the result, which suits long games): 20%;
- the 5x5 network scaled up to 8x8: 30%.

An 8x8 game lasts ~100 moves, so the final result says little about an early position, and
recording enough games from strong play is slow (about 3 games a second per core at the
quickest). What did help on 8x8 was thinking longer: Smartass at 1s per move beat Smartass at
0.4s in 56% of games, so Godlike thinks 1s per move on boards bigger than 5x5.

```bash
python3 td.py model.json 8 0.8 d8_1.txt d8_2.txt   # writes d8_1.txt.td ...; then TD=1 python3 train.py ...
```

## Opening book (5x5)

Every 2-player opening (see the Library) is played out by Smartass-level players, with a few
random moves so the games differ. Merge the parts into one `{ "a,b": win rate of the 1st
placer }` object for `OPENING_BOOK` in `index.html`.

```bash
node book.js 5 0 4 300   # part 0 of 4, 300 games per opening; run parts 1-3 alongside
```

## Engine opening book (Omniscient)

For every 2-player opening, the two opening 3s become 4s and burst (the game's rule, which the
alpha-beta engine doesn't model), and the engine judges the position after that. Merge the
parts into `ENGINE_BOOK` in `index.html` (`{ "5": { "a,b": chance of the 1st placer }, ... }`).

```bash
node engbook.js 5 0 4 4000   # size, part, parts, ms per opening; run parts 1-3 alongside
```

Used: 5x5 at 4s, 8x8 at 2s, 10x10 at 1.2s, 12x12 at 0.8s per opening (about 20 minutes on 4 cores).
