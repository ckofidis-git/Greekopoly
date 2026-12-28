// Phone: pick the phrase, press STOP and guess the bonus when you win a round, and race up the pyramid in the final.
const socket = io('/catchphrase');
let code = (new URLSearchParams(location.search).get('g') || '').toUpperCase();
let me = null, S = null, avatar = null, shownKey = '', starTimer = null;
const store = { get: (k) => { try { return localStorage.getItem(k); } catch (e) { return null; } }, set: (k, v) => { try { localStorage.setItem(k, v); } catch (e) {} } };

// ---------- joining ----------
function tryJoin(extra = {}) {
  if (!code) return showJoin();
  socket.emit('player:join', { code, playerId: store.get('cp_p_' + code), ...extra }, (r) => {
    if (r.lang) useLang(r.lang);
    if (r.error) { toast(t(r.error)); if (r.error === 'err.nogame') code = ''; return showJoin(); }
    if (r.needJoin) return showJoin();
    me = r.playerId;
    store.set('cp_p_' + code, me);
    history.replaceState(null, '', '/catchphrase/play?g=' + code);
    $('#joinScreen').classList.add('hidden');
    $('#gameScreen').classList.remove('hidden');
  });
}
useLang(guessLang());
document.title = `${t('titlePlain')} — ${t('player')}`;
socket.on('connect', () => tryJoin());
socket.on('state', (s) => { if (me && s.code === code) render(s); });

function showJoin() {
  $('#joinScreen').classList.remove('hidden');
  $('#gameScreen').classList.add('hidden');
  $('#codeBox').classList.toggle('hidden', !!code);
  $('#avs').innerHTML = AVATARS.map((a) => `<button class="${a === avatar ? 'sel' : ''}" data-a="${a}">${a}</button>`).join('');
}
$('#codeIn').addEventListener('input', () => {
  const c = $('#codeIn').value.trim().toUpperCase();
  if (c.length === 4) socket.emit('player:join', { code: c }, (r) => { if (r && r.lang) useLang(r.lang); });
});
$('#avs').onclick = (e) => {
  const b = e.target.closest('button');
  if (!b) return;
  avatar = b.dataset.a;
  for (const x of $('#avs').children) x.classList.toggle('sel', x === b);
  beep([880], 0.05);
};
$('#joinBtn').onclick = () => {
  const c = $('#codeIn').value.trim().toUpperCase();
  if (!code && c) code = c;
  const name = $('#nameIn').value.trim();
  if (!code) return toast(t('typeCode'));
  if (!name) return toast(t('typeName'));
  if (!avatar) return toast(t('pickAv'));
  tryJoin({ name, avatar });
};

// ---------- playing ----------
const P = (id) => S.players.find((p) => p.id === id);
const who = (id) => { const p = id && P(id); return p ? `${p.avatar} ${esc(p.name)}` : ''; };
function act(type, extra = {}) {
  socket.emit('act', { type, ...extra }, (r) => { if (r && r.error) { toast(t(r.error)); beep([300, 220], 0.12); } });
}
const choicesHTML = (list, kind, mark, picked = -1) => `<div class="choice ${list.length > 4 ? 'six' : ''}">${list.map((a, i) =>
  `<button data-${kind}="${i}" class="${mark === i ? 'right' : ''} ${picked === i ? 'picked' : ''}" style="--c:${LCOL[i]}" ${kind === 'none' ? 'disabled' : ''}><span class="L">${LETTERS[i]}</span>${esc(a)}</button>`).join('')}</div>`;
const card = (emoji, title, sub = '') => `<div class="card"><div class="big-e">${emoji}</div><h2>${title}</h2>${sub ? `<div class="muted" style="font-size:1.1rem">${sub}</div>` : ''}</div>`;

function render(state) {
  S = state;
  if (!S.me) { store.set('cp_p_' + code, ''); me = null; return showJoin(); } // removed by the host
  if (useLang(S.settings.lang)) { shownKey = ''; document.title = `${t('titlePlain')} — ${t('player')}`; }
  const p = P(me), m = S.me, main = $('#main');
  $('#hA').textContent = p.avatar;
  $('#hN').textContent = p.name;
  // during a pyramid reveal the star and summit points stay hidden until the big screen shows them
  const cr0 = S.phase === 'climbResult' && S.climbResult, hidden = cr0 && cr0.gained[me] ? cr0.gained[me] - cr0.speed[me] : 0;
  $('#hT').textContent = S.phase === 'lobby' ? '' : t('pts', { n: m.points - hidden });
  const timed = ['puzzle', 'stop', 'bonus', 'climb'].includes(S.phase);
  $('#bar').classList.toggle('hidden', !timed);
  if (timed) { syncTimer(S, S.phaseMs); if (!S.paused) runTimerBar($('#bar')); else cancelAnimationFrame(runTimerBar.raf); }
  const winner = S.result && S.result.winner;
  // only redraw when something the player sees has changed (keeps taps from being lost mid-redraw)
  const key = [S.phase, S.round, S.puzzle && S.puzzle.choices ? 1 : 0, m.locked, m.isWinner, S.bonus && S.bonus.removed.length, S.pyramid && S.pyramid.n, LANG, S.players.length].join('|');
  if (key === shownKey) return;
  shownKey = key;
  clearTimeout(starTimer);

  if (S.phase === 'lobby') {
    main.innerHTML = card(p.avatar, t('youreIn'), t('lookBig')) + `<div class="panel" style="font-size:1rem;line-height:1.5">${t('rules')}</div>`;
    return;
  }
  if (S.phase === 'final') {
    const place = S.ranking.indexOf(me) + 1;
    main.innerHTML = card(place === 1 ? '👑' : '🎬', place === 1 ? t('youWon') : t('youPlace', { ord: ordinal(place) }), t('yourPoints', { n: m.points }));
    if (place === 1) confetti(80);
    return;
  }
  // ---------- Pyramid Race ----------
  if (S.phase === 'finalIntro') { main.innerHTML = card('🔺', t('pyrTitle'), t('pyrPhone')); navigator.vibrate && navigator.vibrate([100, 60, 100]); return; }
  if (S.phase === 'climb') {
    const pz = S.puzzle, row = `<div class="banner2">${t('pyrYourRow', { n: m.row })}</div>`;
    if (!pz.choices) main.innerHTML = row + card('👀', t('watchPic'), t('answersComing'));
    else if (m.locked) main.innerHTML = `<div class="banner2">${t('pyrLocked')}</div>${choicesHTML(pz.choices, 'none', -1, m.myGuess)}`;
    else { main.innerHTML = `${row}<div class="banner2 mine">${t('pickPhrase')}</div>${choicesHTML(pz.choices, 'guess')}`; navigator.vibrate && navigator.vibrate(60); }
    return;
  }
  if (S.phase === 'climbResult') {
    const cr = S.climbResult, a = esc(S.puzzle.choices[S.puzzle.correct]), mine = cr.order.indexOf(me);
    if (mine < 0) { main.innerHTML = card('🧗', t('pyrNotThis'), t('wasIt', { a })); return; }
    main.innerHTML = card('⬆️', t('pyrClimbed', { n: m.row }), `+${cr.speed[me]}`);
    beep([523, 784], 0.08);
    // the star is revealed on the big screen after everyone has climbed, so the phone waits for the same moment
    starTimer = setTimeout(() => {
      $('#hT').textContent = t('pts', { n: m.points });
      if (cr.summit.includes(me)) { main.innerHTML = card('🏆', t('pyrYouTop'), cr.first === me ? t('pyrYouFirst') : ''); confetti(90); beep([523, 659, 784, 1046, 1318], 0.1); }
      else if (cr.first === me) { main.innerHTML = card('⚡', t('pyrYouFirst'), t('pyrClimbed', { n: m.row })); confetti(50); beep([784, 1046, 1318], 0.1); }
    }, 2500 + 900 * cr.order.length + 1600);
    return;
  }
  if (S.phase === 'puzzle') {
    const pz = S.puzzle;
    if (!pz.choices) main.innerHTML = card('👀', t('watchPic'), t('answersComing'));
    else if (m.locked) main.innerHTML = `<div class="banner2">${t('youLocked')}</div>${choicesHTML(pz.choices, 'none')}`;
    else { main.innerHTML = `<div class="banner2 mine">${t('pickPhrase')}</div>${choicesHTML(pz.choices, 'guess')}`; navigator.vibrate && navigator.vibrate(60); }
    return;
  }
  if (S.phase === 'result') {
    const r = S.result, a = S.puzzle.choices[S.puzzle.correct];
    if (r.winner === me) { main.innerHTML = card('🏅', t('youGot', { pts: r.points }), esc(a)); confetti(40); beep([523, 659, 784, 1046], 0.09); }
    else main.innerHTML = card(r.winner ? '🙌' : '🤔', r.winner ? t('otherGot', { who: who(r.winner) }) : t('nobody'), t('wasIt', { a: esc(a) }));
    return;
  }
  const b = S.bonus;
  if (S.phase === 'stop') {
    main.innerHTML = m.isWinner
      ? `<div class="banner2 mine">${t('pressStop')}</div><button class="stopbtn" data-stop>${t('stopBtn')}</button>`
      : card('🔦', t('bonusTitle'), t('otherStopping', { who: who(winner) }));
    if (m.isWinner) navigator.vibrate && navigator.vibrate([100, 50, 100]);
    return;
  }
  if (S.phase === 'bonus') {
    main.innerHTML = m.isWinner
      ? `<div class="banner2 mine">${t('yourBonus')}</div>${choicesHTML(b.choices, 'bonus')}`
      : card('👀', t('bonusTitle'), t('otherBonus', { who: who(winner) }));
    return;
  }
  if (S.phase === 'bonusResult') {
    const r = S.bonusResult;
    if (r.solved && r.by === me) { main.innerHTML = card('🏆', t('youSolved', { pts: r.points })); confetti(70); beep([523, 659, 784, 1046, 1318], 0.1); }
    else if (r.solved) main.innerHTML = card('👏', t('otherSolved', { who: who(r.by) }));
    else main.innerHTML = card('🧩', r.over ? t('bonusGone') : t('bonusMissed'), r.over && b && b.correct !== undefined ? t('wasIt', { a: esc(b.choices[b.correct]) }) : '');
  }
}

$('#main').addEventListener('click', (e) => {
  const b = e.target.closest('button');
  if (!b || !S || b.disabled) return;
  if ('stop' in b.dataset) { act('stop'); beep([1046, 784], 0.08); return; }
  if (b.dataset.guess !== undefined) { act('guess', { idx: Number(b.dataset.guess) }); beep([700], 0.05); return; }
  if (b.dataset.bonus !== undefined) { act('bonus', { idx: Number(b.dataset.bonus) }); beep([700], 0.05); }
});
