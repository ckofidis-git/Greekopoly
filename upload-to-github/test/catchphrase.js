// Bots play Catchphrase with a fake clock and made-up puzzles; checks the main round, the bonus board and the host tools.
const assert = require('assert');
const { Catchphrase, PTS, MS, LEVEL } = require('../games/catchphrase/catchphrase');
const CA = LEVEL.kids.choicesAt;

let seed = 7; const rng = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
let now = 0; const timers = [];
const clock = { rng, now: () => now, schedule: (fn, ms) => { const t = { at: now + ms, fn }; timers.push(t); return t; }, cancel: (t) => { const i = timers.indexOf(t); if (i >= 0) timers.splice(i, 1); } };
const tick = (ms) => { const end = now + ms; for (;;) { timers.sort((a, b) => a.at - b.at); const t = timers[0]; if (!t || t.at > end) break; timers.shift(); now = t.at; t.fn(); } now = end; };

// made-up puzzles: 30 main and 10 bonus per level
const fake = {};
for (const lvl of ['kids', 'adults']) {
  fake[`main-${lvl}`] = Array.from({ length: 30 }, (_, i) => ({ steps: [{ e: '🐝' }, { e: '➕' }, { e: '🍃' }].slice(0, 2 + (i % 2)), a: [`${lvl} right ${i}`, `w1 ${i}`, `w2 ${i}`, `w3 ${i}`, `w4 ${i}`, `w5 ${i}`].slice(0, lvl === 'kids' ? 4 : 6) }));
  fake[`bonus-${lvl}`] = Array.from({ length: 10 }, (_, i) => ({ pic: [{ e: '🐘' }, { e: '🏠' }], a: [`${lvl} bonus ${i}`, ...Array.from({ length: 11 }, (_, k) => `decoy ${k}`)] }));
}
const game = (n, settings = {}, puzzles = fake) => {
  const g = new Catchphrase('G', () => {}, { ...clock, puzzles });
  for (let i = 0; i < n; i++) assert.strictEqual(g.join('p' + i, 'Kid' + i, '🦄'), null);
  g.setSettings(settings);
  assert.strictEqual(g.start(), null);
  return g;
};
const wrongIdx = (g) => [0, 1, 2, 3, 4, 5].find((i) => i !== g.puzzle.correct);
const P = (g, id) => g.players.find((p) => p.id === id);

// main round: choices hidden at first, first right answer wins, a wrong guess locks you out
{
  const g = game(3);
  assert.strictEqual(g.phase, 'puzzle');
  assert.strictEqual(g.view('p0').puzzle.choices, null, 'choices shown too early');
  assert.strictEqual(g.guess('p0', 0), 'err.notYet');
  tick(CA);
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
  tick(CA);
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
  tick(CA); g.guess('p2', g.puzzle.correct); tick(MS.result);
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
// bonus: only the winner guesses; a miss carries over (no buzzer); each attempt shows fresh wrong answers
{
  const g = game(3);
  tick(CA); g.guess('p0', g.puzzle.correct); tick(MS.result);
  tick(MS.stop + 10); // stop timer removes a square by itself
  assert.strictEqual(g.bonus.removed.length, 1);
  const first = g.view('p0').bonus.choices.slice();
  assert.strictEqual(first.length, 6);
  assert.strictEqual(first.filter((x) => x === g.bonus.answer).length, 1, 'right answer missing or doubled');
  assert.strictEqual(g.guess('p1', 0), 'err.notNow', 'others cannot guess the bonus');
  g.bonusGuess('p0', [0, 1, 2, 3, 4, 5].find((i) => i !== g.bonus.correct));
  assert.strictEqual(g.phase, 'bonusResult', 'a missed bonus should not open a buzzer');
  assert(!g.bonusResult.solved);
  assert.strictEqual(g.view('p1').bonus.correct, undefined, 'carried-over bonus answer leaked');
  const id = g.bonus.id;
  tick(MS.bonusResult);
  tick(CA); g.guess('p1', g.puzzle.correct); tick(MS.result);
  assert.strictEqual(g.bonus.id, id, 'bonus did not carry over');
  g.stop('p1');
  assert.strictEqual(g.bonus.removed.length, 2);
  assert.strictEqual(new Set(g.bonus.removed).size, 2, 'same square removed twice');
  assert(g.view('p1').bonus.choices.includes(g.bonus.answer));
}
// Review focus 5: a carried-over bonus shows a different set of wrong answers each attempt
{
  let differ = 0;
  for (let k = 0; k < 20; k++) {
    const g = game(2);
    tick(CA); g.guess('p0', g.puzzle.correct); tick(MS.result); g.stop('p0');
    const a1 = new Set(g.view('p0').bonus.choices);
    g.bonusGuess('p0', [0, 1, 2, 3, 4, 5].find((i) => i !== g.bonus.correct)); tick(MS.bonusResult);
    tick(CA); g.guess('p0', g.puzzle.correct); tick(MS.result); g.stop('p0');
    const a2 = g.view('p0').bonus.choices;
    if (a2.some((x) => !a1.has(x))) differ++;
  }
  assert(differ >= 18, `wrong answers repeated too often (${differ}/20 changed)`);
}
// adults: 6 answers, shown after 6 s; kids: 4 answers after 3 s
{
  assert.deepStrictEqual(LEVEL, { kids: { choices: 4, choicesAt: 3000 }, adults: { choices: 6, choicesAt: 6000 } });
  const a = game(2, { level: 'adults' });
  tick(3000);
  assert.strictEqual(a.view('p0').puzzle.choices, null, 'adult answers shown too early');
  assert.strictEqual(a.guess('p0', 0), 'err.notYet');
  tick(3000);
  assert.strictEqual(a.view('p0').puzzle.choices.length, 6);
  assert.strictEqual(a.guess('p0', a.puzzle.correct), null);
  const k = game(2);
  tick(3000);
  assert.strictEqual(k.view('p0').puzzle.choices.length, 4);
}
// all nine squares gone and unsolved -> answer shown, a new bonus next time
{
  const g = game(2, { rounds: 15 });
  let rounds = 0;
  for (let r = 0; r < 9; r++) {
    rounds++;
    tick(CA); g.guess('p0', g.puzzle.correct); tick(MS.result);
    g.stop('p0');
    const bad = [0, 1, 2, 3, 4, 5].find((i) => i !== g.bonus.correct);
    g.bonusGuess('p0', bad);
    if (g.bonus.removed.length === 9) { assert(g.view('p0').bonus.correct !== undefined, 'answer not shown after the last square'); }
    tick(MS.bonusResult);
  }
  assert.strictEqual(rounds, 9);
  assert.strictEqual(g.bonus, null);
}
// Review focus 1: the winner's bonus timer runs out -> not solved, carries over
{
  const g = game(3);
  tick(CA); g.guess('p0', g.puzzle.correct); tick(MS.result); g.stop('p0');
  tick(MS.bonus + 10);
  assert.strictEqual(g.phase, 'bonusResult');
  assert(!g.bonusResult.solved);
}
// Review focus 2: one player -> no buzzer, bonus carries over straight away
{
  const g = game(1);
  tick(CA); g.guess('p0', g.puzzle.correct); tick(MS.result); g.stop('p0');
  g.bonusGuess('p0', [0, 1, 2, 3, 4, 5].find((i) => i !== g.bonus.correct));
  assert.strictEqual(g.phase, 'bonusResult');
}
// Review focus 3: every player locked out early -> round ends with no winner (also after someone leaves)
{
  const g = game(3);
  tick(CA); g.guess('p0', wrongIdx(g)); g.guess('p1', wrongIdx(g));
  g.removePlayer('p2');
  assert.strictEqual(g.phase, 'result');
  assert.strictEqual(g.result.winner, null);
}
// Review focus 4: a player joining mid-game plays the current puzzle from 0 points
{
  const g = game(2);
  assert.strictEqual(g.join('late', 'Late', '🐢'), null);
  tick(CA);
  assert.strictEqual(g.guess('late', g.puzzle.correct), null);
  assert.strictEqual(g.result.winner, 'late');
}
// review: a disconnected player does not keep a round open when everyone else is locked out
{
  const g = game(3);
  P(g, 'p2').connected = false;
  tick(CA); g.guess('p0', wrongIdx(g)); g.guess('p1', wrongIdx(g));
  assert.strictEqual(g.phase, 'result', 'round stayed open for a sleeping phone');
  const h = game(3);
  tick(CA); h.guess('p0', wrongIdx(h)); h.guess('p1', wrongIdx(h));
  P(h, 'p2').connected = false; h.playerLeft('p2');
  assert.strictEqual(h.phase, 'result', 'round did not end when the last guesser left');
}
// review: the bonus winner gone -> a square comes off and the bonus ends straight away (carried over)
{
  const g = game(3);
  tick(CA); g.guess('p0', g.puzzle.correct);
  P(g, 'p0').connected = false;
  tick(MS.result);
  assert.strictEqual(g.phase, 'bonusResult', 'waited for a disconnected winner');
  assert.strictEqual(g.bonus.removed.length, 1);
  const k = game(3);
  tick(CA); k.guess('p1', k.puzzle.correct); tick(MS.result);
  assert.strictEqual(k.phase, 'stop');
  P(k, 'p1').connected = false; k.playerLeft('p1');
  assert.strictEqual(k.phase, 'bonusResult', 'waited after the winner left during STOP');
  const r = game(3);
  tick(CA); r.guess('p2', r.puzzle.correct); tick(MS.result); r.stop('p2');
  r.removePlayer('p2');
  assert.strictEqual(r.phase, 'bonusResult', 'waited after the winner was removed during the bonus guess');
}
// review: nobody can play while the host has paused
{
  const g = game(2);
  tick(CA);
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
// ---------- Pyramid Race ----------
// play main rounds quickly (nobody right) until the final starts
const toFinal = (g) => { let n = 0; while (g.phase !== 'finalIntro' && n++ < 100) { if (g.phase === 'puzzle') g.admin('skip'); tick(MS.result + 10); } assert.strictEqual(g.phase, 'finalIntro', 'the final did not start'); tick(MS.finalIntro + 10); assert.strictEqual(g.phase, 'climb'); };
const row = (g, id) => g.view(id).me.row;
{
  const g = game(3, { rounds: 5 });
  toFinal(g);
  assert.deepStrictEqual(g.view(null).pyramid.rows, { p0: 0, p1: 0, p2: 0 });
  const before = g.players.map((p) => p.points);
  tick(CA + 1000); g.guess('p1', g.puzzle.correct);
  tick(500); g.guess('p0', g.puzzle.correct);
  // Review focus 4: nothing reveals who is right before the puzzle ends
  const mid = g.view('p2');
  assert.deepStrictEqual(mid.pyramid.rows, { p0: 0, p1: 0, p2: 0 }, 'rows changed mid-puzzle');
  assert.deepStrictEqual(mid.players.map((p) => p.points), before, 'points changed mid-puzzle');
  assert.strictEqual(mid.puzzle.correct, undefined);
  assert.strictEqual(g.phase, 'climb', 'the puzzle should stay open for the others');
  g.guess('p2', wrongIdx(g));
  assert.strictEqual(g.phase, 'climbResult', 'should end once everyone has answered');
  const r = g.climbResult;
  assert.deepStrictEqual([...r.order].sort(), ['p0', 'p1']);
  assert.strictEqual(r.first, 'p1');
  assert.strictEqual(row(g, 'p0'), 1); assert.strictEqual(row(g, 'p1'), 1); assert.strictEqual(row(g, 'p2'), 0);
  assert.strictEqual(r.gained.p1 - r.gained.p0 >= PTS.star, true, 'fastest did not get the star');
  assert.strictEqual(PTS.star, 50);
  assert.strictEqual(P(g, 'p1').points, before[1] + r.gained.p1);
  assert.strictEqual(P(g, 'p2').points, before[2], 'wrong answer changed points');
}
// five right answers reach the top: +500 and the game ends; two together get +250 each
{
  const g = game(2, { rounds: 5 });
  toFinal(g);
  for (let k = 0; k < 5; k++) {
    tick(CA); g.guess('p0', g.puzzle.correct); g.guess('p1', k < 4 ? g.puzzle.correct : wrongIdx(g));
    if (k < 4) { assert.strictEqual(g.climbResult.summit.length, 0); tick(MS.climbResult(2) + 10); }
  }
  assert.deepStrictEqual(g.climbResult.summit, ['p0']);
  assert.strictEqual(g.climbResult.gained.p0 >= PTS.summit, true);
  assert.strictEqual(PTS.summit, 500);
  tick(MS.climbResult(1) + 10);
  assert.strictEqual(g.phase, 'final');
  const h = game(2, { rounds: 5 });
  toFinal(h);
  for (let k = 0; k < 5; k++) { tick(CA); h.guess('p0', h.puzzle.correct); h.guess('p1', h.puzzle.correct); if (k < 4) tick(MS.climbResult(2) + 10); }
  assert.deepStrictEqual([...h.climbResult.summit].sort(), ['p0', 'p1']);
  const extra = (id) => h.climbResult.gained[id] - (h.climbResult.first === id ? PTS.star : 0);
  assert(extra('p0') >= PTS.summit / 2 && extra('p0') < PTS.summit, 'shared summit should be +250 each');
}
// Review focus 1: nobody right for 40 puzzles (pool of 30) keeps the race going
{
  const g = game(2, { rounds: 5 });
  toFinal(g);
  for (let k = 0; k < 40; k++) {
    assert.strictEqual(g.phase, 'climb', `stalled at puzzle ${k}`);
    tick(CA); g.guess('p0', wrongIdx(g)); g.guess('p1', wrongIdx(g));
    tick(MS.climbResult(0) + 10);
  }
  assert.strictEqual(g.phase, 'climb');
}
// Review focus 2 + 3: a late joiner starts at row 0 and can climb; a disconnected player doesn't hold a puzzle open
{
  const g = game(2, { rounds: 5 });
  toFinal(g);
  assert.strictEqual(g.join('late', 'Late', '🐢'), null);
  assert.strictEqual(row(g, 'late'), 0);
  P(g, 'p1').connected = false;
  tick(CA); g.guess('late', g.puzzle.correct); g.guess('p0', wrongIdx(g));
  assert.strictEqual(g.phase, 'climbResult', 'waited for a disconnected player');
  assert.strictEqual(row(g, 'late'), 1);
}
// review: pausing a pyramid puzzle before the answers open, then resuming, still opens them (and tells the screens)
{
  let sent = 0;
  const g = new Catchphrase('Q', () => { sent++; }, { ...clock, puzzles: fake });
  g.join('a', 'A', '🦄'); g.join('b', 'B', '🐱'); g.setSettings({ rounds: 5 }); g.start();
  toFinal(g);
  tick(1000); g.admin('pause'); tick(5000); g.admin('pause');
  sent = 0;
  tick(CA);
  assert(g.choicesOpen(), 'answers did not open after resume');
  assert(sent > 0, 'screens were not told the answers opened');
}
// review: if everyone has left during the final, the race stops instead of running forever
{
  const g = game(2, { rounds: 5 });
  toFinal(g);
  for (const p of g.players) { p.connected = false; g.playerLeft(p.id); }
  tick(g.puzzleMs + MS.climbResult(0) + 100);
  assert.strictEqual(g.phase, 'final', 'abandoned race kept running');
}
// host: skip ends a pyramid puzzle at once; end finishes
{
  const g = game(2, { rounds: 5 });
  toFinal(g);
  assert.strictEqual(g.admin('skip'), null);
  assert.strictEqual(g.phase, 'climbResult');
  assert.strictEqual(g.admin('end'), null);
  assert.strictEqual(g.phase, 'final');
}
// random bot games
let games = 0, bonusesWon = 0;
for (let n = 0; n < 200; n++) {
  const players = 1 + (n % 8), rounds = [5, 10, 15][n % 3];
  const g = game(players, { level: n % 2 ? 'adults' : 'kids', rounds });
  const seen = new Set();
  let steps = 0, played = 0;
  while (g.phase !== 'final' && steps++ < 20000) {
    if (g.phase === 'puzzle') {
      if (!seen.has(g.puzzle.id)) { seen.add(g.puzzle.id); played++; }
      tick(LEVEL[g.settings.level].choicesAt);
      for (const p of g.players) if (g.phase === 'puzzle' && rng() < 0.5) g.guess(p.id, rng() < 0.5 ? g.puzzle.correct : wrongIdx(g));
      if (g.phase === 'puzzle') tick(g.puzzleMs);
    }
    if (g.phase === 'climb') {
      tick(LEVEL[g.settings.level].choicesAt);
      for (const p of g.players) if (g.phase === 'climb' && rng() < 0.8) g.guess(p.id, rng() < 0.5 ? g.puzzle.correct : wrongIdx(g));
      if (g.phase === 'climb') tick(g.puzzleMs);
    }
    if (g.phase === 'stop') { if (rng() < 0.8) g.stop(g.result.winner); else tick(MS.stop + 10); }
    if (g.phase === 'bonus') {
      if (rng() < 0.3) { g.bonusGuess(g.result.winner, g.bonus.correct); bonusesWon++; } else g.bonusGuess(g.result.winner, (g.bonus.correct + 1) % 6);
    }
    tick(1000);
  }
  assert.strictEqual(g.phase, 'final', 'game did not end');
  assert(Object.values(g.view(null).pyramid.rows).some((r) => r >= 5), 'final ended without anyone at the top');
  assert.strictEqual(played, rounds, `played ${played} puzzles, wanted ${rounds}`);
  assert(g.players.every((p) => p.points >= 0));
  games++;
}
// the real puzzle files: well formed, one right answer each, no repeats within a level, nothing unkind in the kids' set
const { loadPuzzles } = require('../games/catchphrase/catchphrase');
const real = loadPuzzles();
const BLOCK = /\b(sex|sexy|drunk|beer|wine|kill|killed|dead|die|hell|damn|bloody|god)\b/i;
let realCount = 0;
// answers per puzzle: kids main 4, adults main 6 (correct + 5 close wrong ones), every bonus 12 (correct + 11 to draw from)
const ANSWERS = { 'main-kids': 4, 'main-adults': 6, 'bonus-kids': 12, 'bonus-adults': 12 };
for (const [kind, , lo, hi, want] of [['main', 0, 2, 7, 150], ['bonus', 0, 1, 6, 40]]) {
  for (const lvl of ['kids', 'adults']) {
    const n = ANSWERS[`${kind}-${lvl}`];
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
console.log(`OK — ${games} catchphrase games, ${bonusesWon} bonuses won; lockout, carry-over, pause and puzzle memory work; ${realCount} real puzzles checked.`);
