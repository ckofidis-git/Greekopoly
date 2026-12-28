// Bots play Catchphrase with a fake clock and made-up puzzles; checks the main round, the bonus board and the host tools.
const assert = require('assert');
const { Catchphrase, PTS, MS } = require('../games/catchphrase/catchphrase');

let seed = 7; const rng = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
let now = 0; const timers = [];
const clock = { rng, now: () => now, schedule: (fn, ms) => { const t = { at: now + ms, fn }; timers.push(t); return t; }, cancel: (t) => { const i = timers.indexOf(t); if (i >= 0) timers.splice(i, 1); } };
const tick = (ms) => { const end = now + ms; for (;;) { timers.sort((a, b) => a.at - b.at); const t = timers[0]; if (!t || t.at > end) break; timers.shift(); now = t.at; t.fn(); } now = end; };

// made-up puzzles: 30 main and 10 bonus per level
const fake = {};
for (const lvl of ['kids', 'adults']) {
  fake[`main-${lvl}`] = Array.from({ length: 30 }, (_, i) => ({ steps: [{ e: '🐝' }, { e: '➕' }, { e: '🍃' }].slice(0, 2 + (i % 2)), a: [`${lvl} right ${i}`, `w1 ${i}`, `w2 ${i}`, `w3 ${i}`] }));
  fake[`bonus-${lvl}`] = Array.from({ length: 10 }, (_, i) => ({ pic: [{ e: '🐘' }, { e: '🏠' }], a: [`${lvl} bonus ${i}`, 'b1', 'b2', 'b3', 'b4', 'b5'] }));
}
const game = (n, settings = {}, puzzles = fake) => {
  const g = new Catchphrase('G', () => {}, { ...clock, puzzles });
  for (let i = 0; i < n; i++) assert.strictEqual(g.join('p' + i, 'Kid' + i, '🦄'), null);
  g.setSettings(settings);
  assert.strictEqual(g.start(), null);
  return g;
};
const wrongIdx = (g) => [0, 1, 2, 3].find((i) => i !== g.puzzle.correct);
const P = (g, id) => g.players.find((p) => p.id === id);

// main round: choices hidden at first, first right answer wins, a wrong guess locks you out
{
  const g = game(3);
  assert.strictEqual(g.phase, 'puzzle');
  assert.strictEqual(g.view('p0').puzzle.choices, null, 'choices shown too early');
  assert.strictEqual(g.guess('p0', 0), 'err.notYet');
  tick(MS.choicesAt);
  assert.strictEqual(g.view('p0').puzzle.choices.length, 4);
  assert.strictEqual(g.view('p0').puzzle.correct, undefined, 'answer leaked');
  assert.strictEqual(g.guess('p1', wrongIdx(g)), null);
  assert.strictEqual(g.guess('p1', g.puzzle.correct), 'err.locked');
  assert(g.view('p1').me.locked);
  assert.strictEqual(g.guess('p0', g.puzzle.correct), null);
  assert.strictEqual(g.phase, 'result');
  assert.strictEqual(g.result.winner, 'p0');
  const pts = P(g, 'p0').points;
  assert(pts >= 100 && pts <= 200 && pts % 10 === 0, `main points ${pts}`);
  assert.strictEqual(P(g, 'p1').points, 0, 'wrong guess lost or won points');
}
// everybody wrong: round ends at once, nobody scores, no bonus
{
  const g = game(2);
  tick(MS.choicesAt);
  g.guess('p0', wrongIdx(g)); g.guess('p1', wrongIdx(g));
  assert.strictEqual(g.phase, 'result');
  assert.strictEqual(g.result.winner, null);
  tick(MS.result);
  assert.strictEqual(g.phase, 'puzzle', 'no-winner round should go straight to the next puzzle');
  assert.strictEqual(g.round, 2);
}
// time runs out: no winner
{
  const g = game(2);
  tick(g.puzzleMs + 10);
  assert.strictEqual(g.phase, 'result');
  assert.strictEqual(g.result.winner, null);
}
// bonus: the winner stops a square, guesses; a right guess scores the full value
{
  const g = game(3);
  tick(MS.choicesAt); g.guess('p2', g.puzzle.correct); tick(MS.result);
  assert.strictEqual(g.phase, 'stop');
  assert.strictEqual(g.stop('p0'), 'err.notYou');
  assert.strictEqual(g.stop('p2'), null);
  assert.strictEqual(g.bonus.removed.length, 1);
  assert.strictEqual(g.phase, 'bonus');
  assert.strictEqual(g.view('p2').bonus.choices.length, 6);
  assert.strictEqual(g.view('p2').bonus.correct, undefined, 'bonus answer leaked');
  assert.strictEqual(g.bonusGuess('p0', 0), 'err.notYou');
  const before = P(g, 'p2').points, value = PTS.bonus(1);
  assert.strictEqual(value, 450);
  assert.strictEqual(g.bonusGuess('p2', g.bonus.correct), null);
  assert.strictEqual(P(g, 'p2').points, before + value);
  assert.strictEqual(g.phase, 'bonusResult');
  assert(g.bonusResult.solved && g.bonusResult.by === 'p2');
  tick(MS.bonusResult);
  assert.strictEqual(g.phase, 'puzzle');
  assert.strictEqual(g.bonus, null, 'solved bonus should be replaced');
}
// bonus: winner wrong -> buzzer for the others, only the first tap counts; unsolved squares carry over
{
  const g = game(3);
  tick(MS.choicesAt); g.guess('p0', g.puzzle.correct); tick(MS.result);
  tick(MS.stop + 10); // stop timer removes a square by itself
  assert.strictEqual(g.bonus.removed.length, 1);
  const bad = [0, 1, 2, 3, 4, 5].find((i) => i !== g.bonus.correct);
  g.bonusGuess('p0', bad);
  assert.strictEqual(g.phase, 'buzz');
  assert.strictEqual(g.guess('p0', g.bonus.correct), 'err.notYou', 'the winner cannot buzz');
  assert.strictEqual(g.guess('p1', bad), null);
  assert.strictEqual(g.phase, 'bonusResult', 'first tap should end the buzz');
  assert.strictEqual(g.guess('p2', g.bonus.correct), 'err.notNow');
  assert(!g.bonusResult.solved);
  assert.strictEqual(g.view('p1').bonus.correct, undefined, 'carried-over bonus answer leaked');
  const id = g.bonus.id;
  tick(MS.bonusResult);
  tick(MS.choicesAt); g.guess('p1', g.puzzle.correct); tick(MS.result);
  assert.strictEqual(g.bonus.id, id, 'bonus did not carry over');
  g.stop('p1');
  assert.strictEqual(g.bonus.removed.length, 2);
  assert.strictEqual(new Set(g.bonus.removed).size, 2, 'same square removed twice');
  // buzzer winner gets half
  g.bonusGuess('p1', bad);
  const before = P(g, 'p2').points;
  g.guess('p2', g.bonus.correct);
  assert.strictEqual(P(g, 'p2').points, before + PTS.bonus(2) / 2);
}
// all nine squares gone and unsolved -> answer shown, a new bonus next time
{
  const g = game(2, { rounds: 15 });
  let rounds = 0;
  for (let r = 0; r < 9; r++) {
    rounds++;
    tick(MS.choicesAt); g.guess('p0', g.puzzle.correct); tick(MS.result);
    g.stop('p0');
    const bad = [0, 1, 2, 3, 4, 5].find((i) => i !== g.bonus.correct);
    g.bonusGuess('p0', bad); g.guess('p1', bad);
    if (g.bonus.removed.length === 9) { assert(g.view('p0').bonus.correct !== undefined, 'answer not shown after the last square'); }
    tick(MS.bonusResult);
  }
  assert.strictEqual(rounds, 9);
  assert.strictEqual(g.bonus, null);
}
// Review focus 1: the winner disconnects during the bonus -> their timer runs out, then the buzzer
{
  const g = game(3);
  tick(MS.choicesAt); g.guess('p0', g.puzzle.correct); tick(MS.result); g.stop('p0');
  P(g, 'p0').connected = false;
  tick(MS.bonus + 10);
  assert.strictEqual(g.phase, 'buzz');
}
// Review focus 2: one player -> no buzzer, bonus carries over straight away
{
  const g = game(1);
  tick(MS.choicesAt); g.guess('p0', g.puzzle.correct); tick(MS.result); g.stop('p0');
  g.bonusGuess('p0', [0, 1, 2, 3, 4, 5].find((i) => i !== g.bonus.correct));
  assert.strictEqual(g.phase, 'bonusResult');
}
// Review focus 3: every player locked out early -> round ends with no winner (also after someone leaves)
{
  const g = game(3);
  tick(MS.choicesAt); g.guess('p0', wrongIdx(g)); g.guess('p1', wrongIdx(g));
  g.removePlayer('p2');
  assert.strictEqual(g.phase, 'result');
  assert.strictEqual(g.result.winner, null);
}
// Review focus 4: a player joining mid-game plays the current puzzle from 0 points
{
  const g = game(2);
  assert.strictEqual(g.join('late', 'Late', '🐢'), null);
  tick(MS.choicesAt);
  assert.strictEqual(g.guess('late', g.puzzle.correct), null);
  assert.strictEqual(g.result.winner, 'late');
}
// review: a disconnected player does not keep a round open when everyone else is locked out
{
  const g = game(3);
  P(g, 'p2').connected = false;
  tick(MS.choicesAt); g.guess('p0', wrongIdx(g)); g.guess('p1', wrongIdx(g));
  assert.strictEqual(g.phase, 'result', 'round stayed open for a sleeping phone');
  const h = game(3);
  tick(MS.choicesAt); h.guess('p0', wrongIdx(h)); h.guess('p1', wrongIdx(h));
  P(h, 'p2').connected = false; h.playerLeft('p2');
  assert.strictEqual(h.phase, 'result', 'round did not end when the last guesser left');
}
// review: the bonus winner gone -> a square comes off and the buzzer opens straight away
{
  const g = game(3);
  tick(MS.choicesAt); g.guess('p0', g.puzzle.correct);
  P(g, 'p0').connected = false;
  tick(MS.result);
  assert.strictEqual(g.phase, 'buzz', 'waited for a disconnected winner');
  assert.strictEqual(g.bonus.removed.length, 1);
  const k = game(3);
  tick(MS.choicesAt); k.guess('p1', k.puzzle.correct); tick(MS.result);
  assert.strictEqual(k.phase, 'stop');
  P(k, 'p1').connected = false; k.playerLeft('p1');
  assert.strictEqual(k.phase, 'buzz', 'waited after the winner left during STOP');
  const r = game(3);
  tick(MS.choicesAt); r.guess('p2', r.puzzle.correct); tick(MS.result); r.stop('p2');
  r.removePlayer('p2');
  assert.strictEqual(r.phase, 'buzz', 'waited after the winner was removed during the bonus guess');
}
// review: nobody can play while the host has paused
{
  const g = game(2);
  tick(MS.choicesAt);
  g.admin('pause');
  assert.strictEqual(g.guess('p0', g.puzzle.correct), 'err.paused');
  g.admin('pause');
  assert.strictEqual(g.guess('p0', g.puzzle.correct), null);
  tick(MS.result); g.admin('pause');
  assert.strictEqual(g.stop('p0'), 'err.paused');
}
// pause freezes the clock; host points; end
{
  const g = game(2);
  assert.strictEqual(g.admin('pause'), null);
  tick(120000);
  assert.strictEqual(g.phase, 'puzzle', 'clock ran while paused');
  assert.strictEqual(g.admin('pause'), null);
  assert.strictEqual(g.admin('points', { playerId: 'p0', delta: 50 }), null);
  assert.strictEqual(P(g, 'p0').points, 50);
  assert.strictEqual(g.admin('points', { playerId: 'p0', delta: -500 }), null);
  assert.strictEqual(P(g, 'p0').points, 0, 'points went below zero');
  assert.strictEqual(g.admin('skip'), null);
  assert.strictEqual(g.phase, 'result');
  assert.strictEqual(g.admin('end'), null);
  assert.strictEqual(g.phase, 'final');
  g.backToLobby();
  assert.strictEqual(g.phase, 'lobby');
}
// a new game prefers puzzles the big screen has not shown before
{
  const main = fake['main-kids'].map((p, i) => ({ ...p, a: [`seen test ${i}`, 'x', 'y', 'z'] }));
  const g = new Catchphrase('S', () => {}, { ...clock, memory: new Map(), puzzles: { ...fake, 'main-kids': main.slice(0, 5) } });
  g.join('a', 'A', '🦄');
  const ids = Array.from({ length: 4 }, (_, i) => `main-kids#${i}`);
  g.setSeen(ids.map((id, i) => [id, i + 1]));
  g.start();
  assert.strictEqual(g.puzzle.id, 'main-kids#4', 'picked a puzzle shown in an earlier game');
}
// random bot games
let games = 0, bonusesWon = 0, buzzWins = 0;
for (let n = 0; n < 200; n++) {
  const players = 1 + (n % 8), rounds = [5, 10, 15][n % 3];
  const g = game(players, { level: n % 2 ? 'adults' : 'kids', rounds });
  const seen = new Set();
  let steps = 0, played = 0;
  while (g.phase !== 'final' && steps++ < 5000) {
    if (g.phase === 'puzzle') {
      if (!seen.has(g.puzzle.id)) { seen.add(g.puzzle.id); played++; }
      tick(MS.choicesAt);
      for (const p of g.players) if (g.phase === 'puzzle' && rng() < 0.5) g.guess(p.id, rng() < 0.5 ? g.puzzle.correct : wrongIdx(g));
      if (g.phase === 'puzzle') tick(g.puzzleMs);
    }
    if (g.phase === 'stop') { if (rng() < 0.8) g.stop(g.result.winner); else tick(MS.stop + 10); }
    if (g.phase === 'bonus') {
      if (rng() < 0.3) { g.bonusGuess(g.result.winner, g.bonus.correct); bonusesWon++; } else g.bonusGuess(g.result.winner, (g.bonus.correct + 1) % 6);
    }
    if (g.phase === 'buzz') {
      const other = g.players.find((p) => p.id !== g.result.winner);
      if (rng() < 0.3) { g.guess(other.id, g.bonus.correct); buzzWins++; } else tick(MS.buzz + 10);
    }
    tick(1000);
  }
  assert.strictEqual(g.phase, 'final', 'game did not end');
  assert.strictEqual(played, rounds, `played ${played} puzzles, wanted ${rounds}`);
  assert(g.players.every((p) => p.points >= 0));
  games++;
}
// the real puzzle files: well formed, one right answer each, no repeats within a level, nothing unkind in the kids' set
const { loadPuzzles } = require('../games/catchphrase/catchphrase');
const real = loadPuzzles();
const BLOCK = /\b(sex|sexy|drunk|beer|wine|kill|killed|dead|die|hell|damn|bloody|god)\b/i;
let realCount = 0;
for (const [kind, n, lo, hi, want] of [['main', 4, 2, 7, 150], ['bonus', 6, 1, 6, 40]]) {
  for (const lvl of ['kids', 'adults']) {
    const list = real[`${kind}-${lvl}`];
    assert(list.length >= want, `${kind}-${lvl}: only ${list.length} puzzles`);
    const answers = new Set();
    list.forEach((p, i) => {
      const pieces = kind === 'main' ? p.steps : p.pic, id = `${kind}-${lvl}#${i} ${p.a && p.a[0]}`;
      assert(Array.isArray(pieces) && pieces.length >= lo && pieces.length <= hi, `${id}: ${pieces && pieces.length} pieces`);
      assert(pieces.every((s) => typeof s.e === 'string' && s.e.trim() && [...s.e].length <= 6), `${id}: bad piece`);
      assert(Array.isArray(p.a) && p.a.length === n, `${id}: needs ${n} answers`);
      assert.strictEqual(new Set(p.a.map((x) => x.trim().toLowerCase())).size, n, `${id}: duplicate answers`);
      assert(!answers.has(p.a[0].toLowerCase()), `${id}: answer repeated`);
      answers.add(p.a[0].toLowerCase());
      if (lvl === 'kids') assert(!p.a.some((x) => BLOCK.test(x)), `${id}: not for kids`);
      realCount++;
    });
  }
}
// a bonus picture never has the same answer as a main-round picture of the same level
for (const lvl of ['kids', 'adults']) {
  const mains = new Set(real[`main-${lvl}`].map((p) => p.a[0].toLowerCase()));
  const clash = real[`bonus-${lvl}`].filter((p) => mains.has(p.a[0].toLowerCase())).map((p) => p.a[0]);
  assert.deepStrictEqual(clash, [], `${lvl}: bonus answers also used in the main round: ${clash.join(', ')}`);
}
console.log(`OK — ${games} catchphrase games, ${bonusesWon} bonuses won by the round winner, ${buzzWins} by the buzzer; lockout, carry-over, pause and puzzle memory work; ${realCount} real puzzles checked.`);
