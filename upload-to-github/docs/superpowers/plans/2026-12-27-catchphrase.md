# Catchphrase Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Add a Catchphrase-style game to the Game Hub: emoji picture puzzles build up on the big screen, players pick one of four English phrases on their phones, the round winner plays a 9-square Bonus Catchphrase.

**Architecture:** Same shape as `games/trivia`: a pure engine class with an injectable clock (`catchphrase.js`), a Socket.IO mount (`server.js`, namespace `/catchphrase`), static big-screen and phone pages, JSON puzzle files. Bots + fake clock test in `test/catchphrase.js`.

**Tech Stack:** Node, Express, Socket.IO, plain browser JS/CSS (no build step).

**Spec:** `docs/superpowers/specs/2026-12-27-catchphrase-design.md`

## Global Constraints
- Phrases and answers are always English; menus/buttons switch EN/EL via `i18n.js` (Greek wording gender-neutral).
- Main round: 4 choices, hidden until ~3 s after the puzzle starts; one guess per player per puzzle; wrong = locked out; no negative points.
- Bonus: 6 choices; round winner guesses first (cannot skip, timed); if wrong, the others get one shared buzzer try (first tap only, right or wrong); then carry over.
- Kids / Adults level and number of rounds chosen in the lobby; most points after the last round wins.
- Big screen remembers shown puzzles in `localStorage` and sends them at start (as Trivia Pie does).
- Join by QR (`/qr.svg`), host tools, results screen, "back to lobby" like the other games; card in the hub picker.

## Review Focus
1. Round winner disconnects during the bonus → their guess timer runs out and play moves on to the buzzer (test in Task 1).
2. Only one player in the game → no buzzer phase; the bonus carries over straight away (test in Task 1).
3. Every player locked out before the picture finishes → round ends at once with no winner (test in Task 1).
4. A player joins mid-game → can play from the current puzzle, starts on 0 points (test in Task 1).
5. Host switches language mid-game → pages re-render; puzzles stay English (checked in Task 5 browser run).

---

### Task 1: Engine

**Files:**
- Create: `games/catchphrase/catchphrase.js`
- Test: `test/catchphrase.js`
- Modify: `package.json` (append `&& node test/catchphrase.js` to `test`)

**Interfaces:**
- Produces: `module.exports = { Catchphrase, loadPuzzles, PTS, MS }`
- `new Catchphrase(code, onChange, { rng, now, schedule, cancel, puzzles })` — `puzzles = { 'main-kids': [...], 'main-adults': [...], 'bonus-kids': [...], 'bonus-adults': [...] }`; defaults to `loadPuzzles()`.
- Main puzzle: `{ steps: [{ e: '🐝', anim?: 'pop'|'slide'|'grow'|'shake', big?: true }], a: [correct, wrong, wrong, wrong] }`. Bonus puzzle: `{ pic: [step...], a: [correct, +5 wrong] }`. Ids `${file}#${index}`.
- Settings `{ level: 'kids'|'adults', rounds: 5|10|15, lang: 'en'|'el' }`, default `{ level: 'kids', rounds: 10 }`.
- Phases: `lobby | puzzle | result | stop | bonus | buzz | bonusResult | final`.
- Methods (return an error key string or `null`): `join(pid, name, avatar)`, `removePlayer(pid)`, `setSettings(s)`, `setSeen(list)`, `start()`, `guess(pid, idx)` (main and buzz), `stop(pid)` (winner removes a square), `bonusGuess(pid, idx)`, `admin(type, extra)` with `skip | pause | points {playerId, delta} | end`, `backToLobby()`, `view(pid|null)`, `dispose()`.
- `MS = { step: 1600, choicesAt: 3000, afterLast: 10000, result: 6000, stop: 12000, bonus: 15000, buzz: 10000, bonusResult: 7000 }`.
- `PTS`: main right = `100 + 100 × (time left ÷ puzzle time)`, rounded to 10; bonus value = `max(100, 500 − 50 × squares removed)`; winner gets the full bonus value, a buzzer winner half.
- `view()` never includes the right answer before `result`/`bonusResult`; phones get `me: { locked, myGuess, points }`; `choices` is `null` until `choicesAt`.

- [ ] **Step 1: Write the failing tests** — fake clock and made-up puzzles like `test/trivia.js`. Assertions:
  - `guess` before `choicesAt` → `'err.notYet'`; first right guess ends the round, winner gets 100–200 points; second guess by a locked player → `'err.locked'`.
  - all players wrong → phase `result` at once with `winner: null`, then the next puzzle (no bonus).
  - winner `stop` removes exactly one new square (from 9); non-winner `stop` → `'err.notYou'`; stop timer expiry removes one automatically.
  - bonus: winner right → +full value; winner wrong → `buzz` where only non-winners may guess and only the first tap counts; nobody right → squares stay removed for the next bonus; after 9 removed and unsolved → new bonus puzzle with 9 squares.
  - Review Focus 1–4 above.
  - 200 random bot games (1–8 players, both levels, 5/10/15 rounds) end in `final` with exactly `rounds` main puzzles played and no puzzle repeated within a game; `setSeen` makes a fresh game avoid seen ids.
- [ ] **Step 2: Run `node test/catchphrase.js`** — expected: fails (module missing).
- [ ] **Step 3: Implement the engine** in `games/catchphrase/catchphrase.js`, modelled on `games/trivia/trivia.js` (timers, pause, `setSeen`, server-wide `RECENT` memory, `loadPuzzles(dir)` reading `puzzles/{main|bonus}-{kids|adults}.json`).
- [ ] **Step 4: Run `node test/catchphrase.js`** — expected: `OK — 200 catchphrase games …`.
- [ ] **Step 5: Commit** `Catchphrase engine`.

### Task 2: Puzzles

**Files:**
- Create: `games/catchphrase/puzzles/main-kids.json` (150), `main-adults.json` (150), `bonus-kids.json` (40), `bonus-adults.json` (40)
- Modify: `test/catchphrase.js` (check the real files)

**Interfaces:** formats from Task 1.

- [ ] **Step 1: Add the real-file test**: every main puzzle has 2–7 steps and 4 distinct answers; every bonus puzzle 6 distinct answers and 1–6 picture pieces; no answer phrase repeats within a level; kids answers contain no word from a short blocklist.
- [ ] **Step 2: Write the puzzles** (parallel writers, one file each). Each puzzle must point to one answer only; wrong answers believable but clearly wrong; adult set family-friendly.
- [ ] **Step 3: Run `npm test`** — expected: all OK.
- [ ] **Step 4: Commit** `Catchphrase puzzles`.

### Task 3: Server and hub card

**Files:**
- Create: `games/catchphrase/server.js`
- Modify: `server.js` (mount), `public/index.html` (card EN/EL)

**Interfaces:**
- Consumes: Task 1 engine.
- Socket events as Trivia Pie: `host:create {lang}`, `host:resume {code, hostKey}`, `host:do {type, settings, playerId, extra, seen}` (`settings | start | lobby | kick | admin types`), `player:join {code, playerId, name, avatar}`, `act {type: 'guess'|'stop'|'bonus', idx}`; personalised `state` broadcast.

- [ ] **Step 1:** Copy the shape of `games/trivia/server.js`; route `act` to `guess/stop/bonusGuess`.
- [ ] **Step 2:** Mount in `server.js`; add the hub card "🎬 Catchphrase" / "🎬 Catchphrase (Βρες τη φράση)".
- [ ] **Step 3: Verify:** `node -e "require('./games/catchphrase/server')"` and `curl localhost:PORT/catchphrase/` → 200.
- [ ] **Step 4: Commit** `Catchphrase server and hub card`.

### Task 4: Big screen and phones

**Files:**
- Create: `games/catchphrase/public/{index.html, host.js, play.html, play.js, common.js, i18n.js, style.css}`

**Interfaces:** Consumes Task 3 events and Task 1 `view()`.

- [ ] **Step 1: Big screen:** lobby (QR, level, rounds, players), puzzle stage (steps appear one by one with their `anim`, timer bar), result (answer + winner), bonus board (3×3 covers over the bonus picture, a light hopping between remaining squares until the stop, bonus value shown), scores strip, host tools (skip, pause, ±points, kick, end), final podium, remember shown puzzle ids.
- [ ] **Step 2: Phone:** join, waiting, "get ready" until choices show, 4 big answer buttons, locked-out state, big STOP button for the winner, 6-answer bonus for the winner, buzzer for the others, results.
- [ ] **Step 3: Commit** `Catchphrase screens`.

### Task 5: Play-through and deploy

- [ ] **Step 1:** Run locally; play a full game in the browser with the big screen plus 3 phones (iframes): early tap blocked, lockout, bonus stop, winner wrong → buzz, carry-over, language switch, finish → lobby.
- [ ] **Step 2:** `npm test` all OK.
- [ ] **Step 3:** Commit, mirror into `upload-to-github/` via the gh-repo flow, push, verify every file against raw.githubusercontent, wait for greekopoly.onrender.com/catchphrase/.
