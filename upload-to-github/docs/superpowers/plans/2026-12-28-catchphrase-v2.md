# Catchphrase v2 Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Harder adult game, a bonus that only the round winner can guess with wrong answers that change every attempt, and a multiplayer Pyramid Race final.

**Architecture:** Extend `games/catchphrase/catchphrase.js` (level options, bonus changes, new final phases), then its screens; puzzle data gains bigger answer lists. Tests in `test/catchphrase.js` with the fake clock.

**Tech Stack:** Node, Express, Socket.IO, plain browser JS/CSS.

**Spec:** `docs/superpowers/specs/2026-12-28-catchphrase-v2-design.md` (on top of `2026-12-27-catchphrase-design.md`)

## Global Constraints
- Kids: 4 answers, shown after 3 s, current main puzzles unchanged. Adults: 6 answers, shown after 6 s.
- No negative points anywhere. Wrong guess = locked out of that puzzle.
- Bonus: only the round winner guesses; no buzzer; each attempt shows the right answer + a fresh random 5 wrong from a pool of ≥10, reshuffled.
- Pyramid Race after the last main round: 5 rows; one puzzle for everyone on the TV; right = +1 row and 100–200 speed points into the game total; ⭐ +50 to the fastest right player; climbs revealed when the puzzle ends, right players one after another in random order, then the star reveal; summit +500 (+250 each if several on the same puzzle); keep going until someone reaches the top; puzzles may repeat if the pool runs out.
- Puzzles always English; interface EN/EL.

## Review Focus
1. Nobody gets a pyramid puzzle right for many puzzles in a row → the race keeps going, never stalls or crashes when the pool runs out (test in Task 2).
2. A player joins during the final → starts below the bottom row and can climb (test in Task 2).
3. Everyone still connected has answered a pyramid puzzle → it ends at once; a disconnected player doesn't hold it open (test in Task 2).
4. The scoreboard and pyramid must not reveal who is right before the puzzle ends (test in Task 2: view during `climb` has no rows/points changes).
5. A carried-over bonus shows a different set of wrong answers than last time (test in Task 1).

---

### Task 1: Level options and the bonus without buzzer

**Files:** Modify `games/catchphrase/catchphrase.js`, `test/catchphrase.js`

**Interfaces:**
- Produces: `LEVEL = { kids: { choices: 4, choicesAt: 3000 }, adults: { choices: 6, choicesAt: 6000 } }` (exported); main puzzle shows `LEVEL[level].choices` answers taken from `a` (correct + the first n−1 wrong), shuffled; `choicesOpen()` uses `LEVEL[level].choicesAt`.
- Bonus: a new random draw `{ a: [6 answers], correct }` each time phase `bonus` starts (`drawBonusChoices()`); `bonusGuess` wrong or bonus timer out → `endBonus(false)`; phase `buzz`, `buzz()`, `buzzers()` and `me.canBuzz` are removed.

- [ ] **Step 1: Tests** — replace the buzzer tests. Assert: adults puzzle has 6 choices and `guess` → `'err.notYet'` at 3 000 ms but works at 6 000 ms; kids still 4 choices at 3 000 ms; winner wrong on the bonus → phase `bonusResult` (never `buzz`), `guess` by others during bonus → `'err.notNow'`; with a bonus pool of 11 wrong answers, two attempts at the same carried-over bonus show different wrong-answer sets (over 20 seeds at least 18 differ) and always include the right answer exactly once. Review Focus 5.
- [ ] **Step 2: Run `node test/catchphrase.js`** — expected: fails.
- [ ] **Step 3: Implement.** Fake data in the test: adults main `a` with 6 entries, bonus `a` with 12.
- [ ] **Step 4: Run** — expected: `OK — …`.
- [ ] **Step 5: Commit** `Catchphrase: harder adults, bonus only for the winner with fresh wrong answers`.

### Task 2: Pyramid Race

**Files:** Modify `games/catchphrase/catchphrase.js`, `test/catchphrase.js`

**Interfaces:**
- Phases added: `finalIntro` (MS.finalIntro 6000) → `climb` → `climbResult` → (`climb` | `final`). Entered after the last main round's result/bonus instead of `final`.
- `MS.climbStep = 1200`; climb puzzle time = steps × climbStep + MS.afterLast; puzzles from `pick('main')` (repeats allowed when used up).
- Player gains `row` (0–5, 0 = below the pyramid). During `climb`: `guess(pid, idx)` records `{ idx, ms }` (ms since the answers opened); the puzzle ends when every connected player has guessed, or on time out; nothing about right/wrong, rows or points changes in `view()` until `climbResult`.
- `climbResult = { order: [pid…] (right players, random order), first: pid|null, firstMs, gained: { pid: points }, summit: [pid…], correct }`; each right player +1 row and `PTS.main(left, total)`; first +50; reaching row 5 → +500, or +250 each if more than one; any summit → `final` after `MS.climbResult(n) = 2500 + 900 × order.length + 3500`.
- `view().final = { rows: { pid: row } }` in final phases; `me.row`.
- Admin `skip` in `climb` ends the puzzle now; `end` finishes.

- [ ] **Step 1: Tests:** a 2-round game reaches `finalIntro` then `climb`; two players right, one wrong → after the puzzle: both right +1 row, the faster one has +50 more, `order` holds exactly the two right players; the wrong one keeps row 0; during `climb` the view's rows and points equal those before the puzzle (Review Focus 4); five right answers → summit +500 and phase `final`; two reaching the top together get +250 each; 40 puzzles with nobody right keeps going in `climb` with a 30-puzzle pool (Review Focus 1); a late joiner in `climb` has row 0 and can climb (Review Focus 2); a disconnected player doesn't hold the puzzle open (Review Focus 3); bots: 200 random games all end in `final` with someone at row 5 or the host ending it.
- [ ] **Step 2: Run** — expected: fails.
- [ ] **Step 3: Implement.**
- [ ] **Step 4: Run** — expected: `OK — …`.
- [ ] **Step 5: Commit** `Catchphrase: Pyramid Race final`.

### Task 3: Puzzles

**Files:** Modify `games/catchphrase/puzzles/main-adults.json` (each `a`: correct + 5 wrong, real close phrases), `bonus-kids.json` and `bonus-adults.json` (each `a`: correct + 11 wrong); `test/catchphrase.js` real-file checks.

- [ ] **Step 1: Tests:** main-adults answers = 6; main-kids = 4; bonus answers ≥ 11 distinct; still no bonus correct answer equal to a main correct answer of the same level; no wrong answer equal to the puzzle's own correct answer.
- [ ] **Step 2: Run** — expected: fails on counts.
- [ ] **Step 3: Write the data** (parallel writers, one file each), keeping pictures and correct answers; adult wrong answers are real phrases that fit part of the picture but not all of it; each puzzle checked so the whole picture points to one answer.
- [ ] **Step 4: Run `npm test`** — expected: all OK.
- [ ] **Step 5: Commit** `Catchphrase puzzles: 6-answer adults, bigger bonus pools`.

### Task 4: Screens

**Files:** Modify `games/catchphrase/public/{host.js, play.js, i18n.js, index.html, style.css}`, `public/index.html` (hub card text)

- [ ] **Step 1: Big screen:** 6-answer layout for adults; bonus without buzzer; `finalIntro` title card ("🔺 The Pyramid Race!" + rules); pyramid of 15 hexagons with avatars below/at their rows, the current puzzle beside it, "answered n of m"; `climbResult` sequence: answer shown → right players climb one at a time in `order` with a pop and a note → drum-roll → star burst on `first`'s hexagon, fanfare, "⚡ FIRST! {who} — {s} s" → summit celebration when `summit` is not empty.
- [ ] **Step 2: Phone:** 6 answers for adults; no buzz screens; final: same answer screen; after each pyramid puzzle "⬆️ You climbed to row n!" / "Not this time" / "⭐ You were first!"; summit card.
- [ ] **Step 2b: Music and sound (user request):** a small Web Audio sound module in `public/sound.js` (no audio files; original tunes, not the TV theme): lobby/theme jingle at game start, soft ticking while a picture builds, "answers are open" chime, right/wrong stings, STOP light hop ticks, bonus win fanfare, tense looping music during the Pyramid Race (big screen only), drum-roll + star fanfare, summit celebration; the 🔊 button mutes everything; phones only play short taps and their own right/wrong sounds.
- [ ] **Step 3: EN/EL strings and the rules text.** Commit `Catchphrase: v2 screens`.

### Task 5: Play-through and deploy
- [ ] Browser game with the big screen + 3 phones on Adults (6 answers after 6 s), a carried-over bonus showing new wrong answers, the full Pyramid Race to the summit; `npm test`; final review; merge; publish via the gh-repo flow; check the live site.
