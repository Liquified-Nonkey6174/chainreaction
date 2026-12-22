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
better head-to-head. The network didn't help on 8x8 when scaled, so it's only used on 5x5.

## Opening book (5x5)

Every 2-player opening (see the Library) is played out by Smartass-level players, with a few
random moves so the games differ. Merge the parts into one `{ "a,b": win rate of the 1st
placer }` object for `OPENING_BOOK` in `index.html`.

```bash
node book.js 5 0 4 300   # part 0 of 4, 300 games per opening; run parts 1-3 alongside
```
