// Catchphrase: an emoji picture builds up on the big screen; the first player to pick the right phrase wins the round,
// then plays the Bonus Catchphrase (a hidden picture behind 9 squares) — only the round winner may guess it.
// After the last round comes the Pyramid Race: one puzzle at a time for everyone, a right answer climbs one row.
// Most points after the chosen number of rounds wins.
const fs = require('fs');
const path = require('path');

const MAX_PLAYERS = 12;
// how many answers each level sees, and how long the picture builds before they appear
const LEVEL = { kids: { choices: 4, choicesAt: 3000 }, adults: { choices: 6, choicesAt: 6000 } };
const MS = {
  step: 1600, afterLast: 10000, result: 6000, stop: 12000, bonus: 15000, bonusResult: 7000,
  // Pyramid Race: quicker pictures; the reveal waits for every climber in turn, then the star
  finalIntro: 6000, climbStep: 1200, climbResult: (climbers) => 2500 + 900 * climbers + 3500,
};
const ROWS = 5; // the pyramid has 5 rows: reaching row 5 is the top
const PTS = {
  // a right answer: 100 plus up to 100 more for speed, in tens
  main: (left, total) => 100 + Math.round((100 * Math.max(0, left)) / total / 10) * 10,
  // the bonus is worth less with each square removed
  bonus: (removed) => Math.max(100, 500 - 50 * removed),
  star: 50, summit: 500,
};
const LEVELS = ['kids', 'adults'];

// ---------- puzzles ----------
let PUZZLES = null;
function loadPuzzles(dir = path.join(__dirname, 'puzzles')) {
  const out = {};
  for (const kind of ['main', 'bonus']) for (const lvl of LEVELS) {
    const f = path.join(dir, `${kind}-${lvl}.json`);
    out[`${kind}-${lvl}`] = fs.existsSync(f) ? JSON.parse(fs.readFileSync(f, 'utf8')) : [];
  }
  return out;
}
function withIds(puzzles) {
  const out = {};
  for (const [key, list] of Object.entries(puzzles)) out[key] = (list || []).map((p, i) => ({ ...p, id: `${key}#${i}` }));
  return out;
}
// puzzles shown recently on this server (id -> time), so new games avoid them
const RECENT = new Map();

class Catchphrase {
  constructor(code, onChange = () => {}, { rng = Math.random, now = () => Date.now(), schedule = setTimeout, cancel = clearTimeout, puzzles = null, memory = RECENT } = {}) {
    Object.assign(this, { code, onChange, rng, now, schedule, cancel, memory });
    this.puzzles = withIds(puzzles || (PUZZLES = PUZZLES || loadPuzzles()));
    this.phase = 'lobby'; // lobby | puzzle | result | stop | bonus | bonusResult | finalIntro | climb | climbResult | final
    this.players = [];
    this.settings = { level: 'kids', rounds: 10, lang: 'en' };
    this.seen = new Map();
    this.used = new Set();
    this.timer = null; this.subTimer = null; this.phaseEnds = 0; this.paused = null; this.phaseNext = null;
    this.round = 0; this.puzzle = null; this.result = null; this.bonus = null; this.bonusResult = null;
  }

  P(id) { return this.players.find((p) => p.id === id); }
  shuffle(a) { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(this.rng() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; }

  // ---------- players ----------
  join(id, name, avatar) {
    if (this.players.length >= MAX_PLAYERS) return 'err.full';
    name = String(name || '').trim().slice(0, 14);
    if (!name) return 'err.name';
    if (this.players.some((p) => p.name.toLowerCase() === name.toLowerCase())) return 'err.nameTaken';
    this.players.push({ id, name, avatar: String(avatar || '⭐').slice(0, 8), connected: true, points: 0, row: 0 });
    return null;
  }

  removePlayer(id) {
    this.players = this.players.filter((p) => p.id !== id);
    this.playerLeft(id);
  }

  // A player disconnected or was removed: don't keep anyone waiting for them.
  playerLeft(id) {
    if (this.phase === 'puzzle' || this.phase === 'climb') this.checkAllLocked();
    else if ((this.phase === 'stop' || this.phase === 'bonus') && this.result && this.result.winner === id) this.winnerGone();
  }
  winnerHere() { const w = this.result && this.P(this.result.winner); return !!w && w.connected; }
  // the round winner can't play their bonus: a square still comes off and the bonus carries over
  winnerGone() {
    if (this.phase === 'stop') this.removeSquare();
    this.endBonus(false);
  }

  setSettings(s = {}) {
    const st = this.settings;
    if (s.lang === 'el' || s.lang === 'en') st.lang = s.lang; // language can change any time
    if (this.phase !== 'lobby' && this.phase !== 'final') return null;
    if (LEVELS.includes(s.level)) st.level = s.level;
    if ([5, 10, 15].includes(Number(s.rounds))) st.rounds = Number(s.rounds);
    return null;
  }

  // puzzles the big screen showed in earlier games: [[id, time], ...]
  setSeen(list) {
    this.seen = new Map();
    if (Array.isArray(list)) list.slice(-5000).forEach((x, i) => { if (Array.isArray(x) && typeof x[0] === 'string') this.seen.set(x[0], Number(x[1]) || i); });
  }

  // ---------- timers ----------
  setPhase(phase, ms, next) {
    this.cancel(this.timer); this.cancel(this.subTimer); this.subTimer = null;
    this.phase = phase;
    this.paused = null;
    this.phaseMs = ms || 0;
    this.phaseEnds = ms ? this.now() + ms : 0;
    this.phaseNext = next || null;
    this.timer = ms ? this.schedule(() => { this.timer = null; next(); this.onChange(); }, ms) : null;
  }
  lv() { return LEVEL[this.settings.level] || LEVEL.kids; }
  remaining() { return this.paused || (this.phaseEnds ? Math.max(0, this.phaseEnds - this.now()) : 0); }
  // the four answers appear a little after the puzzle starts; tell the screens when
  scheduleChoices() {
    this.cancel(this.subTimer); this.subTimer = null;
    const wait = this.lv().choicesAt - (this.puzzleMs - this.remaining());
    if (wait > 0) this.subTimer = this.schedule(() => { this.subTimer = null; this.onChange(); }, wait);
  }
  choicesOpen() { return (this.phase === 'puzzle' || this.phase === 'climb') && this.puzzleMs - this.remaining() >= this.lv().choicesAt; }

  // ---------- flow ----------
  start() {
    if (this.phase !== 'lobby' && this.phase !== 'final') return 'err.running';
    if (!this.players.length) return 'err.noPlayers';
    for (const p of this.players) { p.points = 0; p.row = 0; }
    this.used = new Set(); this.round = 0; this.bonus = null; this.history = [];
    this.nextPuzzle();
    return null;
  }

  pick(kind) {
    const list = this.puzzles[`${kind}-${this.settings.level}`] || [];
    if (!list.length) return null;
    let fresh = list.filter((p) => !this.used.has(p.id));
    if (!fresh.length) { for (const p of list) this.used.delete(p.id); fresh = list; }
    const never = fresh.filter((p) => !this.seen.has(p.id) && !this.memory.has(p.id));
    if (never.length) return never[Math.floor(this.rng() * never.length)];
    const last = (p) => Math.max(this.seen.has(p.id) ? this.seen.get(p.id) : -1, this.memory.has(p.id) ? this.memory.get(p.id) : -1);
    const oldest = [...fresh].sort((x, y) => last(x) - last(y)).slice(0, Math.max(1, Math.ceil(fresh.length / 4)));
    return oldest[Math.floor(this.rng() * oldest.length)];
  }
  remember(p) {
    this.used.add(p.id);
    this.memory.delete(p.id); this.memory.set(p.id, Date.now());
    if (this.memory.size > 5000) this.memory.delete(this.memory.keys().next().value);
  }

  nextPuzzle() {
    if (this.round >= this.settings.rounds) return this.startFinal();
    const p = this.pick('main');
    if (!p) return this.finish();
    this.remember(p);
    this.round++;
    const answers = p.a.slice(0, this.lv().choices);
    const order = this.shuffle(answers.map((_, i) => i));
    this.puzzle = { id: p.id, steps: p.steps, a: order.map((i) => answers[i]), correct: order.indexOf(0) };
    this.guesses = {}; this.result = null; this.bonusResult = null;
    this.puzzleMs = p.steps.length * MS.step + MS.afterLast;
    this.setPhase('puzzle', this.puzzleMs, () => this.endPuzzle(null));
    this.scheduleChoices();
  }

  // Main round: one guess each.
  guess(pid, idx) {
    const p = this.P(pid);
    idx = Number(idx);
    if (!p) return 'err.notNow';
    if (this.paused) return 'err.paused';
    if (this.phase === 'climb') return this.climbGuess(pid, idx);
    if (this.phase !== 'puzzle') return 'err.notNow';
    if (!this.choicesOpen()) return 'err.notYet';
    if (pid in this.guesses) return 'err.locked';
    if (!(idx >= 0 && idx < this.puzzle.a.length)) return 'err.notNow';
    this.guesses[pid] = idx;
    if (idx === this.puzzle.correct) this.endPuzzle(pid);
    else this.checkAllLocked();
    return null;
  }
  // only players who are still here count (a sleeping phone shouldn't hold the round open)
  checkAllLocked() {
    const here = this.players.filter((p) => p.connected);
    if (!here.length || !here.every((p) => p.id in this.guesses)) return;
    if (this.phase === 'puzzle') this.endPuzzle(null);
    else if (this.phase === 'climb') this.endClimb();
  }

  endPuzzle(winner) {
    let points = 0;
    if (winner) { points = PTS.main(this.remaining(), this.puzzleMs); this.P(winner).points += points; }
    this.result = { winner, points, correct: this.puzzle.correct };
    this.history.push({ id: this.puzzle.id, answer: this.puzzle.a[this.puzzle.correct], winner });
    this.setPhase('result', MS.result, () => (winner && this.P(winner) ? this.startBonus() : this.nextPuzzle()));
  }

  // ---------- bonus ----------
  startBonus() {
    if (!this.bonus) {
      const b = this.pick('bonus');
      if (!b) return this.nextPuzzle();
      this.remember(b);
      this.bonus = { id: b.id, pic: b.pic, answer: b.a[0], wrong: b.a.slice(1), a: [], correct: -1, removed: [] };
    }
    this.bonusResult = null;
    this.setPhase('stop', MS.stop, () => this.removeSquare());
    if (!this.winnerHere()) this.winnerGone();
  }

  stop(pid) {
    if (this.phase !== 'stop') return 'err.notNow';
    if (this.paused) return 'err.paused';
    if (!this.result || pid !== this.result.winner) return 'err.notYou';
    this.removeSquare();
    return null;
  }
  removeSquare() {
    const left = [0, 1, 2, 3, 4, 5, 6, 7, 8].filter((i) => !this.bonus.removed.includes(i));
    this.bonus.removed.push(left[Math.floor(this.rng() * left.length)]);
    this.drawBonusChoices();
    this.setPhase('bonus', MS.bonus, () => this.endBonus(false));
  }

  // every attempt: the right answer plus a fresh random 5 wrong ones, so elimination across carry-overs doesn't work
  drawBonusChoices() {
    const b = this.bonus;
    const picks = [b.answer, ...this.shuffle(b.wrong.slice()).slice(0, 5)];
    b.a = this.shuffle(picks);
    b.correct = b.a.indexOf(b.answer);
  }

  bonusGuess(pid, idx) {
    if (this.phase !== 'bonus') return 'err.notNow';
    if (this.paused) return 'err.paused';
    if (pid !== this.result.winner) return 'err.notYou';
    idx = Number(idx);
    if (!(idx >= 0 && idx < 6)) return 'err.notNow';
    if (idx === this.bonus.correct) this.endBonus(true, pid, PTS.bonus(this.bonus.removed.length));
    else this.endBonus(false, pid);
    return null;
  }

  endBonus(solved, by = null, points = 0) {
    if (solved && this.P(by)) this.P(by).points += points;
    const over = solved || this.bonus.removed.length >= 9;
    this.bonusResult = { solved, by, points, over, correct: over ? this.bonus.correct : undefined, value: PTS.bonus(this.bonus.removed.length) };
    this.setPhase('bonusResult', MS.bonusResult, () => { if (over) this.bonus = null; this.nextPuzzle(); });
  }

  // ---------- Pyramid Race ----------
  startFinal() {
    if (!this.players.length) return this.finish();
    for (const p of this.players) p.row = 0;
    this.climbN = 0; this.climbResult = null; this.puzzle = null; this.result = null;
    this.setPhase('finalIntro', MS.finalIntro, () => this.nextClimb());
  }

  nextClimb() {
    // everyone has gone: stop the race rather than cycle puzzles forever
    if (!this.players.some((pl) => pl.connected)) return this.finish();
    const p = this.pick('main');
    if (!p) return this.finish();
    this.remember(p);
    this.climbN++;
    const answers = p.a.slice(0, this.lv().choices);
    const order = this.shuffle(answers.map((_, i) => i));
    this.puzzle = { id: p.id, steps: p.steps, a: order.map((i) => answers[i]), correct: order.indexOf(0) };
    this.guesses = {}; this.climbResult = null;
    this.puzzleMs = p.steps.length * MS.climbStep + MS.afterLast;
    this.setPhase('climb', this.puzzleMs, () => this.endClimb());
    this.scheduleChoices();
  }

  // everyone gets one guess; nothing is revealed until the puzzle ends
  climbGuess(pid, idx) {
    if (!this.choicesOpen()) return 'err.notYet';
    if (pid in this.guesses) return 'err.locked';
    if (!(idx >= 0 && idx < this.puzzle.a.length)) return 'err.notNow';
    const left = this.remaining();
    this.guesses[pid] = { idx, left, ms: this.puzzleMs - left - this.lv().choicesAt };
    this.checkAllLocked();
    return null;
  }

  endClimb() {
    const right = Object.entries(this.guesses).filter(([pid, g]) => g.idx === this.puzzle.correct && this.P(pid));
    const gained = {}, speed = {};
    for (const [pid, g] of right) { gained[pid] = speed[pid] = PTS.main(g.left, this.puzzleMs); this.P(pid).row = Math.min(ROWS, this.P(pid).row + 1); }
    const fastest = right.slice().sort((a, b) => a[1].ms - b[1].ms)[0];
    if (fastest) gained[fastest[0]] += PTS.star;
    const summit = right.map(([pid]) => pid).filter((pid) => this.P(pid).row >= ROWS);
    for (const pid of summit) gained[pid] += summit.length > 1 ? PTS.summit / 2 : PTS.summit;
    for (const [pid, pts] of Object.entries(gained)) this.P(pid).points += pts;
    this.climbResult = {
      order: this.shuffle(right.map(([pid]) => pid)), // revealed one by one in no particular order
      first: fastest ? fastest[0] : null, firstMs: fastest ? Math.max(0, fastest[1].ms) : null,
      gained, speed, summit, correct: this.puzzle.correct,
    };
    this.setPhase('climbResult', MS.climbResult(right.length), () => (summit.length ? this.finish() : this.nextClimb()));
  }

  finish() {
    this.setPhase('final', 0);
    return null;
  }

  backToLobby() {
    this.setPhase('lobby', 0);
    this.puzzle = null; this.result = null; this.bonus = null; this.bonusResult = null; this.round = 0;
  }

  dispose() { this.cancel(this.timer); this.cancel(this.subTimer); }

  ranking() { return this.players.slice().sort((a, b) => b.points - a.points); }

  // ---------- host tools ----------
  admin(type, a = {}) {
    switch (type) {
      case 'points': {
        const p = this.P(a.playerId), d = Number(a.delta);
        if (!p || !Number.isFinite(d)) return 'err.notNow';
        p.points = Math.max(0, p.points + d);
        return null;
      }
      case 'skip':
        if (this.phase === 'puzzle') { this.endPuzzle(null); return null; }
        if (this.phase === 'climb') { this.endClimb(); return null; }
        if (this.phaseNext && this.phase !== 'lobby' && this.phase !== 'final') { const n = this.phaseNext; n(); return null; }
        return 'err.notNow';
      case 'pause':
        if (this.paused) { // resume
          const left = this.paused;
          this.paused = null;
          this.phaseEnds = this.now() + left;
          this.timer = this.schedule(() => { this.timer = null; this.phaseNext(); this.onChange(); }, left);
          if (this.phase === 'puzzle' || this.phase === 'climb') this.scheduleChoices();
          return null;
        }
        if (!this.phaseEnds) return 'err.notNow';
        this.paused = Math.max(1000, this.phaseEnds - this.now());
        this.cancel(this.timer); this.timer = null;
        this.cancel(this.subTimer); this.subTimer = null;
        return null;
      case 'end': return this.finish();
      default: return 'err.notNow';
    }
  }

  // ---------- views ----------
  view(forPlayerId = null) {
    const pz = this.puzzle, b = this.bonus;
    const showMain = ['result', 'stop', 'bonus', 'bonusResult', 'climbResult', 'final'].includes(this.phase);
    const inFinal = ['finalIntro', 'climb', 'climbResult', 'final'].includes(this.phase);
    const inBonus = ['stop', 'bonus', 'bonusResult'].includes(this.phase);
    const v = {
      code: this.code, phase: this.phase, settings: this.settings, round: this.round,
      remainingMs: this.remaining(), paused: !!this.paused, phaseMs: this.phaseMs || 0,
      players: this.players.map((p) => ({ id: p.id, name: p.name, avatar: p.avatar, connected: p.connected, points: p.points, locked: (this.phase === 'puzzle' || this.phase === 'climb') && p.id in (this.guesses || {}) })),
      puzzle: pz && this.phase !== 'lobby' && this.phase !== 'finalIntro' ? {
        id: pz.id, steps: pz.steps, puzzleMs: this.puzzleMs, stepMs: inFinal ? MS.climbStep : MS.step,
        elapsedMs: this.phase === 'puzzle' || this.phase === 'climb' ? this.puzzleMs - this.remaining() : this.puzzleMs,
        choices: this.choicesOpen() || showMain ? pz.a : null, correct: showMain ? pz.correct : undefined,
      } : null,
      result: showMain ? this.result : null,
      bonus: b && inBonus ? {
        id: b.id, pic: b.pic, removed: b.removed, value: PTS.bonus(b.removed.length),
        choices: this.phase === 'stop' ? null : b.a,
        correct: this.phase === 'bonusResult' && this.bonusResult.over ? b.correct : undefined,
      } : null,
      bonusResult: this.phase === 'bonusResult' ? this.bonusResult : null,
      pyramid: inFinal ? { rows: Object.fromEntries(this.players.map((p) => [p.id, p.row])), n: this.climbN || 0, answered: Object.keys(this.guesses || {}).length } : null,
      climbResult: this.phase === 'climbResult' ? this.climbResult : null,
      ranking: this.phase === 'final' ? this.ranking().map((p) => p.id) : null,
      history: this.phase === 'final' ? this.history : null,
    };
    const me = forPlayerId && this.P(forPlayerId);
    if (me) {
      const g = this.guesses || {};
      v.me = {
        id: me.id, points: me.points, row: me.row,
        locked: (this.phase === 'puzzle' || this.phase === 'climb') && me.id in g,
        myGuess: me.id in g ? (typeof g[me.id] === 'object' ? g[me.id].idx : g[me.id]) : null,
        isWinner: !!this.result && this.result.winner === me.id && inBonus,
      };
    }
    return v;
  }
}

module.exports = { Catchphrase, loadPuzzles, PTS, MS, LEVEL };
