// Big screen: lobby with settings, then the picture puzzles, the Bonus Catchphrase board, scores and host tools.
const socket = io('/catchphrase');
let S = null, code = null, stageKey = '', finalShown = false, adminOpen = false;
let pzT0 = 0, shownPieces = 0, hopTimer = null, lastRemoved = [], openedFor = '', revealTimers = [], boardHold = null;

const joinUrl = () => `${location.origin}/catchphrase/play?g=${code}`;
const qrSrc = () => `/qr.svg?u=${encodeURIComponent(joinUrl())}`;
const hostDo = (type, extra = {}, playerId) => socket.emit('host:do', { type, extra, playerId, settings: extra.settings }, (r) => r && r.error && toast(t(r.error)));
const P = (id) => S.players.find((p) => p.id === id);
const who = (id) => { const p = id && P(id); return p ? `${p.avatar} ${esc(p.name)}` : ''; };

function boot() {
  let saved = null;
  try { saved = JSON.parse(localStorage.getItem('cp_host') || 'null'); } catch (e) {}
  if (saved) socket.emit('host:resume', saved, (r) => (r.error ? create() : enter(r.code, r.state)));
  else create();
}
function create() {
  socket.emit('host:create', { lang: guessLang() }, (r) => {
    try { localStorage.setItem('cp_host', JSON.stringify({ code: r.code, hostKey: r.hostKey })); } catch (e) {}
    enter(r.code, r.state);
  });
}
function enter(c, state) {
  code = c; finalShown = state.phase === 'final';
  render(state);
  if (state.phase === 'lobby' && state.settings.lang !== guessLang()) sendSettings({ lang: guessLang() });
}
socket.on('connect', () => { if (code) boot(); });
socket.on('state', (s) => s.code === code && render(s));
boot();

// ---------- lobby ----------
function sendSettings(change) { socket.emit('host:do', { type: 'settings', settings: { ...S.settings, ...change } }, (r) => r && r.error && toast(t(r.error))); }
function setLang(lang) { try { localStorage.setItem('hub_lang', lang); } catch (e) {} sendSettings({ lang }); }
const opt = (attr, val, on, label) => `<button class="${on ? 'on' : ''}" data-${attr}="${val}">${label}</button>`;

function renderLobby() {
  $('#lobby').classList.remove('hidden');
  $('#show').classList.add('hidden');
  $('#final').classList.add('hidden');
  $('#adminPanel').classList.add('hidden');
  $('#qr').src = qrSrc();
  $('#code').textContent = code;
  $('#url').textContent = joinUrl();
  $('#kids').innerHTML = S.players.length
    ? S.players.map((p) => `<span class="kid ${p.connected ? '' : 'off'}" style="--oc:#7c3aed"><span class="a">${p.avatar}</span>${esc(p.name)}<button class="x" data-kick="${p.id}" title="${t('remove')}">✕</button></span>`).join('')
    : `<div class="waiting">${t('waitingKids')}</div>`;
  const st = S.settings;
  $('#level').innerHTML = opt('lvl', 'kids', st.level === 'kids', t('kids')) + opt('lvl', 'adults', st.level === 'adults', t('adults'));
  $('#rounds').innerHTML = [5, 10, 15].map((n) => opt('rounds', n, st.rounds === n, n)).join('');
  for (const b of $('#langPick').children) b.classList.toggle('sel', b.dataset.lang === LANG);
  $('#startBtn').disabled = !S.players.length;
  $('#startBtn').textContent = S.players.length ? t('start', { n: S.players.length }) : t('waitingPlayers');
}

$('#kids').onclick = (e) => { const id = e.target.dataset.kick; if (id) hostDo('kick', {}, id); };
$('#lobby').addEventListener('click', (e) => {
  const b = e.target.closest('button');
  if (!b || !S) return;
  const d = b.dataset;
  if (d.lvl) sendSettings({ level: d.lvl });
  else if (d.rounds) sendSettings({ rounds: Number(d.rounds) });
  else if (d.lang) setLang(d.lang);
});
// puzzles this big screen has already shown, so the next games pick new ones first
const SEEN_KEY = 'cp_seen';
function loadSeen() { try { return JSON.parse(localStorage.getItem(SEEN_KEY)) || []; } catch (e) { return []; } }
function rememberPuzzle(id) {
  if (!id) return;
  const list = loadSeen().filter((x) => x[0] !== id);
  list.push([id, Date.now()]);
  try { localStorage.setItem(SEEN_KEY, JSON.stringify(list.slice(-5000))); } catch (e) {}
}
$('#startBtn').onclick = () => { SFX.theme(); socket.emit('host:do', { type: 'start', settings: S.settings, seen: loadSeen() }, (r) => r && r.error && toast(t(r.error))); };
$('#newBtn').onclick = () => askConfirm(t('newCodeQ'), t('newCodeYes'), () => { localStorage.removeItem('cp_host'); create(); });

// ---------- stage ----------
const optsHTML = (choices, correct, six = choices.length > 4) => `<div class="opts ${six ? 'six' : ''}">${choices.map((a, i) =>
  `<div class="opt ${correct === i ? 'right' : ''}"><span class="L" style="background:${LCOL[i]}">${LETTERS[i]}</span>${esc(a)}</div>`).join('')}</div>`;
const roundLine = () => `<div class="roundline">${t('round', { n: S.round, of: S.settings.rounds })}</div>`;

// The picture builds up piece by piece, timed from the server's elapsed time so a pause or reconnect stays in step.
function growPicture() {
  cancelAnimationFrame(growPicture.raf);
  const tv = $('#tv');
  if (!tv || (S.phase !== 'puzzle' && S.phase !== 'climb')) return;
  const steps = S.puzzle.steps;
  const elapsed = S.paused ? S.puzzle.elapsedMs : performance.now() - pzT0;
  const want = Math.min(steps.length, Math.floor(elapsed / (S.puzzle.stepMs || STEP_MS)) + 1);
  while (shownPieces < want) { tv.insertAdjacentHTML('beforeend', pieceHTML(steps[shownPieces])); shownPieces++; SFX.piece(shownPieces); }
  if (shownPieces < steps.length && !S.paused) growPicture.raf = requestAnimationFrame(growPicture);
}

function bonusBoard() {
  const b = S.bonus;
  return `<div class="tv bonusbox ${b.pic.length > 3 ? 'wide' : ''}" id="btv">${b.pic.map((s) => pieceHTML({ ...s, anim: null }, 'a-none')).join('')}
    <div class="grid9">${[0, 1, 2, 3, 4, 5, 6, 7, 8].map((i) => `<div class="sq" data-sq="${i}">${i + 1}</div>`).join('')}</div></div>`;
}
function updateSquares() {
  const removed = S.bonus.removed;
  for (const el of document.querySelectorAll('.sq')) {
    const i = Number(el.dataset.sq), gone = removed.includes(i);
    if (gone && !lastRemoved.includes(i)) { el.classList.add('lit'); setTimeout(() => { el.classList.remove('lit'); el.classList.add('gone'); }, 700); SFX.stopped(); }
    else el.classList.toggle('gone', gone);
  }
  lastRemoved = removed.slice();
}
// a light hops between the remaining squares until the winner presses STOP
function startHop() {
  stopHop();
  hopTimer = setInterval(() => {
    const left = [...document.querySelectorAll('.sq:not(.gone)')];
    if (!left.length) return;
    left.forEach((el) => el.classList.remove('lit'));
    const el = left[Math.floor(Math.random() * left.length)];
    el.classList.add('lit'); SFX.hop();
  }, 220);
}
function stopHop() { clearInterval(hopTimer); hopTimer = null; document.querySelectorAll('.sq.lit').forEach((el) => el.classList.remove('lit')); }

function renderStage() {
  const st = $('#stage');
  const ph = S.phase, pz = S.puzzle;
  const inBonus = ['stop', 'bonus', 'bonusResult'].includes(ph);
  if (['finalIntro', 'climb', 'climbResult'].includes(ph)) return renderPyramidStage();
  const key = (inBonus ? 'bonus:' + (S.bonus && S.bonus.id) : ph + ':' + (pz && pz.id) + ':' + S.round) + ':' + LANG;
  const fresh = key !== stageKey;
  stageKey = key;
  if (ph !== 'stop') stopHop();

  if (ph === 'puzzle' || ph === 'result') {
    if (fresh) {
      if (ph === 'puzzle') rememberPuzzle(pz.id);
      st.innerHTML = `${roundLine()}<div class="tv ${pz.steps.length > 4 ? 'wide' : ''}" id="tv"><span class="sayit">${t('sayWhatYouSee')}</span></div>
        <div class="stagebox"><div id="opts"></div><div class="timer" id="bar"><i></i></div></div><div class="lockrow" id="locks"></div><div id="after"></div>`;
      shownPieces = 0;
      if (ph === 'result') { $('#tv').insertAdjacentHTML('beforeend', pz.steps.map((s) => pieceHTML(s)).join('')); shownPieces = pz.steps.length; }
    }
    if (ph === 'puzzle') {
      pzT0 = performance.now() - pz.elapsedMs;
      growPicture();
      $('#opts').innerHTML = pz.choices ? optsHTML(pz.choices) : `<div class="soon">${t('answersSoon')}</div>`;
      if (pz.choices && openedFor !== pz.id) { openedFor = pz.id; SFX.open(); }
      $('#locks').innerHTML = S.players.filter((p) => p.locked).map((p) => `<span>❌ ${p.avatar}</span>`).join('');
      syncTimer(S, S.phaseMs);
      if (!S.paused) runTimerBar($('#bar')); else cancelAnimationFrame(runTimerBar.raf);
    } else if (fresh || !$('#after').innerHTML) {
      cancelAnimationFrame(growPicture.raf);
      while (shownPieces < pz.steps.length) $('#tv').insertAdjacentHTML('beforeend', pieceHTML(pz.steps[shownPieces++]));
      cancelAnimationFrame(runTimerBar.raf); $('#bar').classList.add('hidden'); $('#locks').innerHTML = '';
      $('#opts').innerHTML = optsHTML(pz.choices, pz.correct);
      const r = S.result;
      $('#after').innerHTML = `<div class="banner">${r.winner ? t('gotIt', { who: who(r.winner), pts: r.points }) : t('nobody')}</div>`;
      if (r.winner) { confetti(40); SFX.right(); } else SFX.nobody();
    }
    return;
  }

  if (inBonus) {
    const b = S.bonus;
    if (fresh) {
      rememberPuzzle(b.id);
      lastRemoved = b.removed.slice();
      st.innerHTML = `<div class="banner">${t('bonusTitle')}</div>${bonusBoard()}<div class="worth" id="worth"></div>
        <div class="stagebox"><div id="bopts"></div><div class="timer" id="bar"><i></i></div></div><div class="banner" id="bstatus" style="font-size:3.4vh"></div>`;
      updateSquares();
    } else updateSquares();
    $('#worth').textContent = t('bonusWorth', { n: b.value });
    const winner = S.result && S.result.winner;
    if (ph === 'stop') { if (!hopTimer) startHop(); $('#bstatus').innerHTML = t('stopping', { who: who(winner) }); $('#bopts').innerHTML = ''; }
    if (ph === 'bonus') { $('#bstatus').innerHTML = t('guessingBonus', { who: who(winner) }); $('#bopts').innerHTML = optsHTML(b.choices, undefined, true); }
    if (ph === 'bonusResult') {
      const r = S.bonusResult;
      cancelAnimationFrame(runTimerBar.raf); $('#bar').classList.add('hidden');
      if (r.over) for (const el of document.querySelectorAll('.sq')) el.classList.add('gone');
      $('#bopts').innerHTML = r.over ? optsHTML(b.choices, b.correct, true) : '';
      if ($('#bstatus').dataset.done !== String(S.round)) {
        $('#bstatus').dataset.done = String(S.round);
        $('#bstatus').innerHTML = r.solved ? t('bonusWon', { who: who(r.by), pts: r.points }) : r.over ? t('bonusGone') : t('bonusMissed');
        if (r.solved) { confetti(90); SFX.fanfare(); } else SFX.wrong();
      }
    } else {
      $('#bar').classList.remove('hidden');
      syncTimer(S, S.phaseMs);
      if (!S.paused) runTimerBar($('#bar')); else cancelAnimationFrame(runTimerBar.raf);
    }
  }
}

// ---------- the Pyramid Race ----------
const PCOL = ['#f43f5e', '#3b82f6', '#f59e0b', '#22c55e', '#a855f7', '#ec4899', '#14b8a6', '#f97316', '#6366f1', '#84cc16', '#06b6d4', '#d946ef'];
const pcol = (id) => PCOL[Math.max(0, S.players.findIndex((p) => p.id === id)) % PCOL.length];
// 5 rows (5 hexagons at the bottom, 1 at the top); players sit on the row they've reached, row 0 is the start line
function pyramidHTML(rows, { star = null, popped = null } = {}) {
  let html = '';
  for (let r = 5; r >= 1; r--) {
    const here = S.players.filter((p) => rows[p.id] === r), n = 6 - r, cells = Array.from({ length: n }, () => []);
    here.forEach((p, i) => cells[i % n].push(p));
    html += `<div class="prow">${cells.map((c) => `<div class="hex ${c.length ? 'taken' : ''} ${r === 5 ? 'top' : ''} ${c.some((p) => p.id === star) ? 'star' : ''} ${c.some((p) => p.id === popped) ? 'pop' : ''}" style="--pc:${c.length ? pcol(c[0].id) : 'transparent'}">
      ${c.map((p) => `<span title="${esc(p.name)}">${p.avatar}</span>`).join('')}${r === 5 && !c.length ? '🏆' : ''}${c.some((p) => p.id === star) ? '<b class="starb">⭐</b>' : ''}</div>`).join('')}</div>`;
  }
  const start = S.players.filter((p) => !rows[p.id]);
  return html + `<div class="startline">${start.map((p) => `<span title="${esc(p.name)}" class="${p.id === popped ? 'pop' : ''}">${p.avatar}</span>`).join('') || '&nbsp;'}</div>`;
}
function clearReveal() { revealTimers.forEach(clearTimeout); revealTimers = []; boardHold = null; }
function later(ms, fn) { revealTimers.push(setTimeout(fn, ms)); }

function renderPyramidStage() {
  const st = $('#stage'), ph = S.phase, pz = S.puzzle, py = S.pyramid;
  const key = 'pyr:' + ph + ':' + py.n + ':' + LANG, fresh = key !== stageKey;
  stageKey = key;
  if (ph === 'finalIntro') {
    if (!fresh) return;
    clearReveal();
    st.innerHTML = `<div class="banner" style="font-size:7vh">${t('pyrTitle')}</div><div class="rules" style="font-size:2.8vh;max-width:90%">${t('pyrRules')}</div>
      <div class="pyr">${pyramidHTML(py.rows)}</div>`;
    SFX.theme(); later(1400, () => ['finalIntro', 'climb'].includes(S.phase) && SFX.startMusic('tense'));
    return;
  }
  if (fresh) {
    clearReveal();
    if (ph === 'climb') rememberPuzzle(pz.id);
    st.innerHTML = `<div class="finalwrap"><div class="pyr" id="pyr"></div>
      <div class="fside"><div class="roundline">${t('pyrPuzzle', { n: py.n })}</div>
        <div class="tv small" id="tv"><span class="sayit">${t('sayWhatYouSee')}</span></div>
        <div class="stagebox"><div id="opts"></div><div class="timer" id="bar"><i></i></div></div>
        <div class="banner" id="pstatus" style="font-size:3.2vh"></div></div></div>`;
    shownPieces = 0;
  }
  if (ph === 'climb') {
    SFX.startMusic('tense');
    $('#pyr').innerHTML = pyramidHTML(py.rows);
    pzT0 = performance.now() - pz.elapsedMs;
    growPicture();
    $('#opts').innerHTML = pz.choices ? optsHTML(pz.choices) : `<div class="soon">${t('answersSoon')}</div>`;
    if (pz.choices && openedFor !== pz.id + ':f') { openedFor = pz.id + ':f'; SFX.open(); }
    const here = S.players.filter((p) => p.connected).length;
    $('#pstatus').innerHTML = t('answeredN', { n: py.answered, m: here });
    syncTimer(S, S.phaseMs);
    if (!S.paused) runTimerBar($('#bar')); else cancelAnimationFrame(runTimerBar.raf);
    return;
  }
  // climbResult: show the answer, then everyone who was right climbs one at a time (random order), then the star
  if (!fresh) return;
  SFX.stopMusic();
  cancelAnimationFrame(growPicture.raf); cancelAnimationFrame(runTimerBar.raf); $('#bar').classList.add('hidden');
  while (shownPieces < pz.steps.length) $('#tv').insertAdjacentHTML('beforeend', pieceHTML(pz.steps[shownPieces++], 'a-none'));
  $('#opts').innerHTML = optsHTML(pz.choices, pz.correct);
  const cr = S.climbResult, rows = { ...py.rows };
  for (const id of cr.order) rows[id] = Math.max(0, (rows[id] || 0) - 1); // where they stood before this puzzle
  $('#pyr').innerHTML = pyramidHTML(rows);
  if (!cr.order.length) { $('#pstatus').innerHTML = t('pyrNobody'); SFX.nobody(); return; }
  // the scoreboard keeps the old scores until the star is revealed, so it doesn't spoil the surprise
  boardHold = { gained: cr.gained, rows: { ...rows } };
  renderBoard();
  $('#pstatus').innerHTML = t('pyrClimbing');
  cr.order.forEach((id, i) => later(2500 + 900 * i, () => {
    rows[id] = (rows[id] || 0) + 1;
    if (boardHold) { boardHold.rows[id] = rows[id]; renderBoard(); }
    $('#pyr').innerHTML = pyramidHTML(rows, { popped: id });
    $('#pstatus').innerHTML = t('pyrUp', { who: who(id) });
    SFX.whoosh();
  }));
  const t0 = 2500 + 900 * cr.order.length;
  later(t0, () => { $('#pstatus').innerHTML = t('pyrWhoFirst'); SFX.drumroll(1.5); });
  later(t0 + 1600, () => {
    $('#pyr').innerHTML = pyramidHTML(rows, { star: cr.first });
    boardHold = null; renderBoard();
    $('#pstatus').innerHTML = `<span class="firstb">${t('pyrFirst', { who: who(cr.first), s: (cr.firstMs / 1000).toFixed(1) })}</span>`;
    SFX.fanfare(); confetti(30);
    if (cr.summit.length) later(1200, () => { $('#pstatus').innerHTML = `<span class="firstb">${t('pyrSummit', { who: cr.summit.map(who).join(' & ') })}</span>`; SFX.summit(); confetti(150); });
  });
}

function renderBoard() {
  const winner = S.result && S.result.winner && ['stop', 'bonus', 'bonusResult'].includes(S.phase) ? S.result.winner : null;
  const hold = S.phase === 'climbResult' ? boardHold : null;
  const rows = S.pyramid ? (hold ? hold.rows : S.pyramid.rows) : null;
  const shown = (p) => p.points - (hold && hold.gained[p.id] || 0);
  $('#board').innerHTML = S.players.slice().sort((a, b) => shown(b) - shown(a)).map((p) =>
    `<div class="row-p ${p.locked ? 'out' : ''} ${p.id === winner ? 'win' : ''}" style="--oc:${p.connected ? '#7c3aed' : '#cbd5e1'}"><span class="av">${p.avatar}</span><span class="nm">${esc(p.name)}${p.locked ? (S.phase === 'climb' ? ` <small>🔒</small>` : ` <small>❌ ${t('locked')}</small>`) : ''}${rows ? ` <small>🔺${rows[p.id] || 0}</small>` : ''}</span><span class="pts">${shown(p)}</span></div>`).join('');
}

// ---------- host tools ----------
function renderAdmin() {
  const box = $('#adminPanel');
  box.classList.toggle('hidden', !adminOpen || S.phase === 'final');
  if (!adminOpen) return;
  box.innerHTML = `<div class="row" style="justify-content:space-between"><h3 style="margin:0">${t('hostTools')}</h3><button class="btn-soft" data-close>${t('close')}</button></div>
    ${S.players.map((p) => `<div class="pm"><span style="font-size:1.6rem">${p.avatar}</span> <b>${esc(p.name)}</b> · ${t('pts', { n: p.points })}<span class="grow"></span>
      <button class="btn-soft" data-pts="-50" data-p="${p.id}">−50</button><button class="btn-soft" data-pts="50" data-p="${p.id}">+50</button>
      <button class="btn-soft" data-kickp="${p.id}" title="${t('kick')}">✕</button></div>`).join('')}`;
}
$('#adminPanel').addEventListener('click', (e) => {
  const b = e.target.closest('button');
  if (!b) return;
  const d = b.dataset;
  if ('close' in d) { adminOpen = false; renderAdmin(); }
  else if (d.pts) hostDo('points', { playerId: d.p, delta: Number(d.pts) });
  else if (d.kickp) hostDo('kick', {}, d.kickp);
});

function renderControls() {
  const playing = S.phase !== 'final' && S.phase !== 'lobby';
  for (const id of ['#manageBtn', '#skipBtn', '#endBtn']) $(id).classList.toggle('hidden', !playing);
  $('#pauseBtn').textContent = S.paused ? t('resume') : t('pause');
  $('#pauseBtn').classList.toggle('hidden', !playing || !S.remainingMs);
}

function renderFinal() {
  $('#final').classList.remove('hidden');
  const order = S.ranking.map(P).filter(Boolean);
  const pod = (p, i) => (p ? `<div class="pod p${i + 1}" style="animation-delay:${(2 - i) * 0.3}s"><div class="av">${p.avatar}</div><div class="nm">${esc(p.name)}</div><div class="block">${p.points}</div></div>` : '');
  $('#finalBox').innerHTML = `<h1 style="margin:0">${t('finalTitle')}</h1>
    ${order[0] ? `<h2 style="margin:6px 0">${t('winnerIs', { who: who(order[0].id) })}</h2>` : ''}
    <div class="podium">${pod(order[1], 1)}${pod(order[0], 0)}${pod(order[2], 2)}</div>
    <div class="rest">${order.slice(3).map((p, i) => `<div><b>${ordinal(i + 4)}</b> ${p.avatar} ${esc(p.name)}<span class="grow"></span><b>${t('points', { n: p.points })}</b></div>`).join('')}</div>
    <details style="text-align:left;margin-top:10px"><summary><b>📜</b> (${S.history.length})</summary>
      <div class="rest">${S.history.map((h) => `<div>${h.winner ? '✅ ' + who(h.winner) : '❌'} <b>→ ${esc(h.answer)}</b></div>`).join('')}</div></details>
    <button class="btn-pink big" id="againBtn" style="margin-top:14px">${t('toLobby')}</button>`;
  $('#againBtn').onclick = () => hostDo('lobby');
  if (!finalShown) { finalShown = true; confetti(120); SFX.stopMusic(); SFX.summit(); }
}

function render(state) {
  S = state;
  if (useLang(S.settings.lang)) {
    stageKey = '';
    document.title = `${t('titlePlain')} — ${t('bigScreen')}`;
    $('#soundBtn').textContent = t(soundOn ? 'soundOn' : 'soundOff');
    $('#langBtn').textContent = t('langBtn');
  }
  if (S.phase === 'lobby') { finalShown = false; stageKey = ''; stopHop(); clearReveal(); SFX.stopMusic(); return renderLobby(); }
  // leaving the final (e.g. End game mid-reveal): stop the music and any reveal still waiting to play
  if (!['finalIntro', 'climb', 'climbResult'].includes(S.phase)) { SFX.stopMusic(); clearReveal(); }
  $('#lobby').classList.add('hidden');
  $('#show').classList.remove('hidden');
  $('#qrSmall').src = qrSrc();
  $('#codeSmall').textContent = code;
  // the results come first so a problem elsewhere never hides them
  if (S.phase === 'final') { try { renderFinal(); } catch (e) { console.error(e); } } else $('#final').classList.add('hidden');
  for (const part of [renderStage, renderBoard, renderAdmin, renderControls]) { try { part(); } catch (e) { console.error(e); } }
}

$('#manageBtn').onclick = () => { adminOpen = !adminOpen; renderAdmin(); };
$('#pauseBtn').onclick = () => hostDo('pause');
$('#skipBtn').onclick = () => hostDo('skip');
$('#endBtn').onclick = () => askConfirm(t('endQ'), t('endYes'), () => hostDo('end'));
$('#langBtn').onclick = () => setLang(LANG === 'el' ? 'en' : 'el');
$('#fsBtn').onclick = () => (document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen());
$('#soundBtn').onclick = (e) => { soundOn = !soundOn; e.target.textContent = t(soundOn ? 'soundOn' : 'soundOff'); if (!soundOn) SFX.stopMusic(); };
// lobby music starts with the first tap (browsers only allow sound after one)
document.addEventListener('pointerdown', () => { if (S && S.phase === 'lobby') SFX.startMusic('happy'); });
