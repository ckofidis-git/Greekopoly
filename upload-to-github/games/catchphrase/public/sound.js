// Music and sound effects, all made in the browser (no audio files). The tunes are our own, not the TV show's.
// Everything respects the 🔊 button (soundOn in common.js).
const SFX = (() => {
  const ctx = () => { actx = actx || new (window.AudioContext || window.webkitAudioContext)(); if (actx.state === 'suspended') actx.resume(); return actx; };
  const ok = () => { if (!soundOn) return false; try { ctx(); return true; } catch (e) { return false; } };
  // one note: frequency, start offset (s), length (s), wave, volume
  function note(f, at = 0, len = 0.15, type = 'triangle', vol = 0.12, dest = null) {
    const c = ctx(), o = c.createOscillator(), g = c.createGain(), t = c.currentTime + at;
    o.type = type; o.frequency.setValueAtTime(f, t);
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + 0.01); g.gain.exponentialRampToValueAtTime(0.0001, t + len);
    o.connect(g).connect(dest || c.destination); o.start(t); o.stop(t + len + 0.05);
    return o;
  }
  // a burst of noise through a filter (drums, whooshes)
  function noise(at, len, vol, freq, sweepTo = null, q = 1) {
    const c = ctx(), n = Math.floor(c.sampleRate * len), buf = c.createBuffer(1, n, c.sampleRate), d = buf.getChannelData(0);
    for (let i = 0; i < n; i++) d[i] = Math.random() * 2 - 1;
    const src = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain(), t = c.currentTime + at;
    src.buffer = buf; f.type = 'bandpass'; f.Q.value = q; f.frequency.setValueAtTime(freq, t);
    if (sweepTo) f.frequency.exponentialRampToValueAtTime(sweepTo, t + len);
    g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0001, t + len);
    src.connect(f).connect(g).connect(c.destination); src.start(t); src.stop(t + len);
  }
  const N = (s) => 440 * Math.pow(2, (s - 9) / 12); // semitones from C4 (0 = C4)

  // ---------- music: a looping pattern scheduled a little ahead ----------
  let loop = null;
  const PATTERNS = {
    // the Pyramid Race: driving minor bass, ticking hi-hat, rising stabs
    tense: { bpm: 132, bass: [-15, -15, -3, -15, -13, -13, -1, -13, -10, -10, 2, -10, -12, -12, 0, -8], stab: [9, null, null, null, 8, null, null, null, 12, null, null, null, 11, null, 7, null] },
    // the lobby / waiting music: bouncy major groove
    happy: { bpm: 112, bass: [-12, null, -5, null, -7, null, -5, -3, -10, null, -3, null, -5, null, -7, -8], stab: [null, 4, null, 7, null, 4, null, 7, null, 5, null, 9, null, 7, null, 11] },
  };
  function startMusic(name) {
    if (loop && loop.name === name) return;
    stopMusic();
    if (!ok()) return;
    const p = PATTERNS[name], c = ctx(), master = c.createGain();
    master.gain.value = 0.55; master.connect(c.destination);
    const step = 60 / p.bpm / 4;
    let i = 0, next = c.currentTime + 0.05;
    const timer = setInterval(() => {
      if (!soundOn) return stopMusic();
      while (next < c.currentTime + 0.25) {
        const at = next - c.currentTime, k = i % 16;
        if (p.bass[k] !== null) note(N(p.bass[k]), at, step * 1.8, 'sawtooth', 0.05, master);
        if (p.stab[k] !== null) note(N(p.stab[k] + 12), at, step * 1.2, 'square', 0.025, master);
        if (k % 2 === 0) noiseTo(master, at, 0.04, 0.05, 9000);
        if (k % 8 === 4) noiseTo(master, at, 0.12, 0.12, 1800);
        next += step; i++;
      }
    }, 60);
    loop = { name, timer, master };
  }
  function noiseTo(dest, at, len, vol, freq) {
    const c = ctx(), n = Math.floor(c.sampleRate * len), buf = c.createBuffer(1, n, c.sampleRate), d = buf.getChannelData(0);
    for (let k = 0; k < n; k++) d[k] = Math.random() * 2 - 1;
    const src = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain(), t = c.currentTime + at;
    src.buffer = buf; f.type = 'highpass'; f.frequency.value = freq;
    g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0001, t + len);
    src.connect(f).connect(g).connect(dest); src.start(t); src.stop(t + len);
  }
  function stopMusic() {
    if (!loop) return;
    clearInterval(loop.timer);
    try { loop.master.gain.setTargetAtTime(0.0001, ctx().currentTime, 0.15); } catch (e) {}
    loop = null;
  }

  return {
    startMusic, stopMusic,
    // our own little theme tune, for the start of the game and the final
    theme() { if (!ok()) return; [0, 4, 7, 12, 7, 12, 16, 19].forEach((s, i) => note(N(s + 12), i * 0.11, 0.2, 'square', 0.06)); [0, 0, 5, 7].forEach((s, i) => note(N(s - 12), i * 0.22, 0.25, 'triangle', 0.12)); note(N(24), 0.95, 0.6, 'triangle', 0.12); note(N(31), 0.95, 0.6, 'triangle', 0.08); },
    tick() { if (ok()) note(1900, 0, 0.04, 'square', 0.03); },
    piece(n) { if (ok()) { note(N(12 + n * 2), 0, 0.12, 'triangle', 0.09); noise(0, 0.08, 0.05, 3000, 6000); } },
    open() { if (ok()) { note(N(28), 0, 0.15, 'sine', 0.12); note(N(35), 0.08, 0.3, 'sine', 0.1); } },
    right() { if (ok()) [0, 4, 7, 12].forEach((s, i) => note(N(s + 12), i * 0.08, 0.25, 'triangle', 0.12)); },
    wrong() { if (ok()) { note(N(-2), 0, 0.25, 'sawtooth', 0.06); note(N(-7), 0.22, 0.45, 'sawtooth', 0.06); } },
    nobody() { if (ok()) [7, 5, 4, 0].forEach((s, i) => note(N(s), i * 0.14, 0.2, 'triangle', 0.09)); },
    hop() { if (ok()) note(1300 + Math.random() * 400, 0, 0.05, 'square', 0.03); },
    stopped() { if (ok()) { note(N(19), 0, 0.12, 'square', 0.08); note(N(24), 0.1, 0.35, 'triangle', 0.12); } },
    whoosh() { if (ok()) { noise(0, 0.35, 0.18, 400, 4000, 2); note(N(19), 0.28, 0.15, 'triangle', 0.1); } },
    drumroll(sec = 1.5) { if (!ok()) return; for (let t = 0; t < sec; t += 0.045) noise(t, 0.05, 0.05 + 0.12 * (t / sec), 900, null, 0.7); noise(sec, 0.5, 0.3, 200, null, 0.5); },
    fanfare() { if (!ok()) return; [[0, 4, 7], [5, 9, 12], [7, 11, 14], [12, 16, 19]].forEach((ch, i) => ch.forEach((s) => note(N(s + 7), i * 0.16, i === 3 ? 0.9 : 0.18, 'sawtooth', 0.05))); },
    summit() { if (!ok()) return; this.fanfare(); [0, 4, 7, 12, 16, 19, 24, 28].forEach((s, i) => note(N(s + 12), 0.8 + i * 0.07, 0.3, 'square', 0.05)); note(N(24), 1.4, 1.2, 'triangle', 0.14); note(N(19), 1.4, 1.2, 'triangle', 0.1); },
  };
})();
