# Catchphrase game — design

Date: 2026-12-27 · Status: reviewed; open questions answered by the user

## Intent
A party game for the Game Hub (greekopoly.onrender.com) that closely resembles the UK TV show *Catchphrase*.
The admin's big screen shows an animated picture puzzle that builds up step by step; players guess the
English phrase it represents on their phones. Instead of typing, players pick from four predefined answers.
It is played by a family with children (the hub's audience is around 9-year-old girls), usually 3–4 players.

## Goals
- Feels like the real show: an animation that progresses, a race to guess, then a **Bonus Catchphrase**
  with 9 squares where the round winner stops a randomly flashing square.
- Works like the other hub games: QR join, big-screen host, phones as controllers, host tools, results screen,
  "back to lobby" finish.
- Enough puzzles that repeats are rare (the user noticed repeats in Trivia Pie).

## Non-goals
- No free-text answers.
- No Greek phrases: puzzles and answers are always English phrases (the user's decision).
- No hand-drawn cartoons or AI-generated images.

## Anti-goals (a failure even if it technically works)
- Tapping every answer wins: guessing must cost something.
- Puzzles that are unreadable from across the room, or with more than one sensible answer.
- Adult or crude phrases showing up in the kids' set.

## Decided by the user
- English phrases only; the menus/buttons still switch EN/EL like every hub game (the phrases stay English).
- Main round: the picture builds up; everyone has the same four choices on their phone; first right answer wins.
- Bonus round for the main-round winner: a hidden phrase behind 9 squares; a light jumps randomly between
  squares; the winner taps STOP to remove that square; the winner guesses first; if wrong, everyone else
  gets a try.
- Pictures: emoji puzzles that build up step by step (approach 1 below).

## Proposals accepted ("everything sounds good")
- **One guess per player per puzzle**; a wrong guess locks that player out of this puzzle.
- **Points drop the longer the picture runs** (guess early pays more).
- **Bonus**: the winner's correct guess scores more than another player's. If nobody gets it, the removed
  square stays removed, the next main round starts, and its winner removes another square. The bonus is
  worth less with each square removed.
- **Kids / Adults** choice at the start (like Trivia Pie). Kids: simple sayings, film/book titles,
  animals, foods. Adults: real idioms.
- **Ending**: a set number of main rounds chosen at the start (e.g. 10); most points wins.

## Decided after review (user: "yes go with it")
- **Bonus uses 6 choices** (main rounds use 4), so guessing across the group rarely wins it.
- **Bonus order:** the round winner guesses first (one try). If wrong, the other players get **one shared
  buzzer try**: only the first tap counts, right or wrong. If that is wrong too, the bonus carries over and the
  next main-round winner removes another square.
- **No negative points.** In the main round the four choices stay **hidden until the first couple of
  picture pieces have appeared (~3 s)**; being locked out after a wrong guess is the only penalty.

## Builder's calls (from review)
- Main round with no right answer before the picture finishes and the timer runs out: the answer is shown,
  nobody scores, no bonus that round.
- The winner cannot skip the bonus guess (they must guess once the square is removed, with a timer).
- If all 9 squares are gone and nobody got it, the bonus answer is shown and a fresh bonus puzzle starts.

## Approaches considered
1. **Emoji puzzles that build up step by step** — big emojis, arrows, `+`/`−`, simple CSS shapes, revealed
   one piece at a time. Hundreds of puzzles possible, readable from a distance. Less like the TV cartoons. **Chosen.**
2. Hand-drawn animated SVG scenes — closest to the show, but ~30–40 puzzles, so repeats come fast. Rejected.
3. AI-generated images — cost credits, unreliable at precise picture puzzles, every image needs checking. Rejected.

## Constraints
- Same stack as the hub: Node/Express + Socket.IO namespace `/catchphrase`, in-memory games, mounted from
  `server.js`, pages under `games/catchphrase/public/`, shared QR (`/qr.svg`), deploy flow via the
  `upload-to-github/` mirror to Render.
- EN/EL interface strings in an `i18n.js` like the other games; Greek wording gender-neutral.
- Bots + fake-clock engine test in `test/catchphrase.js`, added to `npm test`.
- Question memory across games like Trivia Pie (big screen remembers which puzzles it has shown).
- Add a card to the hub picker.

## Left to the builder
- Exact point values, timings, reveal step speed, number of rounds offered (e.g. 5/10/15).
- Puzzle data format (e.g. a list of "steps", each an emoji/shape/arrow with position/animation, plus the
  answer and three wrong answers that are believable but clearly wrong).
- How the bonus picture is drawn (a static emoji puzzle under a 3×3 grid of covers); bonus puzzles need five wrong answers.
- Player limit (the user said 3–4; allowing 2–8 is fine).
- Host tools (skip puzzle, pause, adjust points, kick, end game), sounds, confetti, results screen.
