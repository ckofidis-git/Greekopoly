# Catchphrase v2 — design

Date: 2026-12-28 · Builds on `2026-12-27-catchphrase-design.md` (live at greekopoly.onrender.com/catchphrase/)

## Intent
The user played the game and liked it. These changes stop guessing-by-luck or by elimination from paying off, make
the adult game harder while kids keep it easy, and add a big finish modelled on the show's Super Catchphrase
pyramid, reworked so every player takes part.

## Decided by the user
1. **Main round unchanged in feel:** answers appear after a while; a wrong guess locks you out of that puzzle; no points deducted.
2. **No buzzer on the bonus (no stealing at all).** Only the main-round winner can ever guess the bonus. If they miss,
   the bonus carries over (squares stay removed) as today. The "steal round" idea was dropped.
3. **Bonus wrong answers change between attempts.** Each bonus picture has a larger pool of wrong answers; every
   attempt shows the right answer plus a fresh random 5 from that pool, reshuffled, so trial and error across
   carry-overs doesn't work.
4. **Adults are harder; kids unchanged.** For the Adults level only:
   - **6 answers instead of 4** in the main round;
   - **answers appear after 6 s instead of 3 s**;
   - **more convincing wrong answers**: the adult puzzle set is rewritten so wrong answers are much closer to the right phrase.
   Kids keep 4 answers after 3 s and their current puzzles.
5. **Final round: the Pyramid Race** (after the last main round):
   - One pyramid of 15 hexagons on the big screen (5 rows: 5-4-3-2-1); every player's avatar starts below the bottom row.
   - **One puzzle at a time on the TV for everyone** (so the room can banter), built up like the main round.
   - A right answer climbs that player one row and scores speed points (100–200, quicker = more) **added to the game total**,
     so a strong final can overtake the leader.
   - A wrong answer locks that player out of that puzzle; they stay on their row; no points lost.

## Proposals accepted ("All sounds good")
- **First right answer on each pyramid puzzle: ⭐ +50**, and the hexagon they climb onto lights up in their colour with a star.
- **Summit:** the race ends when someone reaches the top (and the game ends) (5 right answers): **+500**, or **+250 each** if several reach it on the same puzzle.
- ~~At most 10 pyramid puzzles~~ — **changed by the user: the round keeps going until someone reaches the top.**
  (The host's End / Skip still work; if the puzzle pool runs out, puzzles may repeat.)
- **Slightly quicker pictures** in the final.

## Decided after review
- **Adult wrong answers are real phrases** that fit most of the picture but not all of it (e.g. for 🔵🌙1️⃣ "Once in a blue
  moon": "Over the moon", "Out of the blue", "Many moons ago"); no made-up near-misses. Each puzzle is still checked so the
  whole picture points to one answer only.
- **Pyramid climbs are revealed when the puzzle ends, not live.** During a puzzle the TV shows only how many have answered
  (not who is right), so shouting the answer doesn't help.
- **The ⭐ "who got there first" reveal is a moment of its own** (user: "creates excitement"). When the puzzle ends,
  every right player climbs one row, **one after another in random order** (no hint of who was fastest). **Then** comes the
  star: a short drum-roll, a star burst on the fastest player's hexagon, fanfare and a banner like "⚡ FIRST! 🦄 Mia — 2.4 s"
  (user's correction: climbs first in no particular order, star awarded after).
- **Builder's call:** kids' bonus pictures also get the bigger pool of changing wrong answers (still 6 shown), so kids are
  no worse off but can't win by elimination. Adult bonus wrong answers follow the same "real, close phrases" rule; 6 shown.

## Non-goals
- No negative points anywhere. No change to the kids' main puzzles or kids' timings (kids' bonus pictures only gain extra wrong answers). No per-phone private puzzles.

## Approaches considered
- **Extend the existing engine and screens (chosen):** new phases for the final, level-dependent settings for answer count
  and timing, a bigger wrong-answer pool in the bonus data. Everything shares scores, players, timers and host tools.
- A separate "final round" game — rejected: it would need its own lobby and lose the running scores.
- Pyramid with puzzles on each phone at their own pace (option A) — rejected by the user: players couldn't banter about the same picture.

## Constraints
- Same stack, files and conventions as v1 (`games/catchphrase/…`, tests in `test/catchphrase.js`, EN/EL interface text,
  puzzles always English, deploy via the `upload-to-github/` mirror).
- The final keeps working with 1–12 players, late joiners (start on the bottom row), disconnects and pause/skip.

## Left to the builder
- Exact final timings (picture step, answer delay, time per pyramid puzzle), and the ⭐/summit tie details beyond the above.
- Where final puzzles come from (e.g. main-round puzzles of the same level not used in this game).
- Bonus data format for the bigger wrong-answer pool (e.g. `a: [correct, ...10–12 wrong]`); size of the pool.
- Adult data format for 6 answers (`a: [correct, 5 wrong]`) and the rewrite of the adult set.
- How the pyramid, climbing avatars and the summit look; tie-breaks for several reaching the top on one puzzle beyond the +250 rule.
- Host tools during the final (pause, skip puzzle, end).
