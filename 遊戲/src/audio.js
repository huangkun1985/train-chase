// 全部音效同音樂即時合成，唔使外部檔案
let ac, out, sfx, mus, noise, on = true, timer = 0, next = 0, step = 0, playing = false, rumble, level = 0;
const hz = m => 440 * 2 ** ((m - 69) / 12);
export function start() {
  if (ac) { if (ac.state === 'suspended') ac.resume(); return; } const C = window.AudioContext || window.webkitAudioContext; if (!C) return; ac = new C();
  const cp = ac.createDynamicsCompressor(); out = ac.createGain(); out.gain.value = on ? .8 : 0; out.connect(cp); cp.connect(ac.destination); sfx = ac.createGain(); sfx.gain.value = .9; sfx.connect(out); mus = ac.createGain(); mus.gain.value = .32; mus.connect(out);
  noise = ac.createBuffer(1, ac.sampleRate, ac.sampleRate); const d = noise.getChannelData(0); let s = 1; for (let i = 0; i < d.length; i++) { s = s * 16807 % 2147483647; d[i] = s / 1073741824 - 1; }
  const r = ac.createBufferSource(), f = ac.createBiquadFilter(); r.buffer = noise; r.loop = true; f.type = 'lowpass'; f.frequency.value = 130; rumble = ac.createGain(); rumble.gain.value = 0; r.connect(f); f.connect(rumble); rumble.connect(out); r.start(); timer = setInterval(sched, 60);
}
export const setOn = v => { on = v; if (out) out.gain.setTargetAtTime(v ? .8 : 0, ac.currentTime, .02); };
export const suspend = v => { if (ac) v ? ac.suspend() : ac.resume(); };
export const setRumble = v => { if (rumble && v !== level) { level = v; rumble.gain.setTargetAtTime(v, ac.currentTime, .4); } };
export const music = v => { playing = v; if (ac) { next = ac.currentTime + .06; step = 0; } };
function tone(t, f0, f1, len, type, g, dst) { const o = ac.createOscillator(), v = ac.createGain(); o.type = type; o.frequency.setValueAtTime(f0, t); if (f1 !== f0) o.frequency.exponentialRampToValueAtTime(f1, t + len); v.gain.setValueAtTime(0, t); v.gain.linearRampToValueAtTime(g, t + .006); v.gain.exponentialRampToValueAtTime(.0008, t + len); o.connect(v); v.connect(dst || sfx); o.start(t); o.stop(t + len + .02); }
function hiss(t, len, f0, f1, g, type = 'bandpass', q = 1, dst) { const s = ac.createBufferSource(), f = ac.createBiquadFilter(), v = ac.createGain(); s.buffer = noise; s.loop = true; f.type = type; f.Q.value = q; f.frequency.setValueAtTime(f0, t); f.frequency.exponentialRampToValueAtTime(f1, t + len); v.gain.setValueAtTime(g, t); v.gain.exponentialRampToValueAtTime(.0008, t + len); s.connect(f); f.connect(v); v.connect(dst || sfx); s.start(t, (t * 7.3) % .8); s.stop(t + len + .02); }
let chain = 0, chainT = 0;
const S = {
  step: t => { hiss(t, .06, 420, 160, .16, 'lowpass'); tone(t, 95, 55, .06, 'sine', .16); },
  beep: t => { tone(t, 1760, 1760, .1, 'square', .16); tone(t + .11, 2217, 2217, .16, 'square', .14); },
  gate: t => { hiss(t, .16, 900, 300, .3); tone(t + .13, 120, 70, .08, 'square', .1); },
  chime: t => { for (let i = 0; i < 6; i++) tone(t + i * .16, i % 2 ? 988 : 1319, i % 2 ? 988 : 1319, .15, 'triangle', .22); },
  door: t => { hiss(t, .5, 700, 1800, .14); hiss(t + .48, .12, 300, 90, .6, 'lowpass'); tone(t + .48, 90, 45, .16, 'sine', .5); },
  jump: t => tone(t, 260, 720, .18, 'square', .1), land: t => { tone(t, 130, 50, .1, 'sine', .4); hiss(t, .08, 500, 150, .25, 'lowpass'); },
  slide: t => hiss(t, .42, 1800, 420, .3, 'bandpass', .8), lane: t => hiss(t, .1, 700, 1600, .14, 'bandpass', 1.4),
  item: t => { chain = t - chainT < .7 ? Math.min(chain + 1, 9) : 0; chainT = t; const n = [76, 78, 80, 83, 85, 88, 90, 92, 95, 97][chain]; tone(t, hz(n), hz(n), .07, 'square', .09); tone(t + .05, hz(n + 7), hz(n + 7), .12, 'square', .08); },
  duck: t => { for (let i = 0; i < 2; i++) { tone(t + i * .15, 620, 330, .13, 'sawtooth', .14); tone(t + i * .15, 930, 500, .13, 'square', .05); } [84, 88, 91, 96].forEach((n, i) => tone(t + .3 + i * .06, hz(n), hz(n), .12, 'square', .07)); },
  crate: t => { hiss(t, .22, 1500, 250, .6, 'bandpass', .7); tone(t, 210, 60, .14, 'square', .2); for (let i = 0; i < 4; i++) hiss(t + .05 + i * .05, .04, 2200 - i * 300, 900, .25); },
  power: t => [72, 76, 79, 84, 88].forEach((n, i) => tone(t + i * .055, hz(n), hz(n), .14, 'square', .09)),
  clang: t => { for (const [f, g] of [[310, .3], [742, .22], [1190, .14], [1873, .09]]) tone(t, f, f * .985, .7, 'triangle', g); hiss(t, .09, 900, 200, .7, 'lowpass'); tone(t, 110, 40, .2, 'sine', .7); },
  thud: t => { tone(t, 150, 45, .22, 'sine', .7); hiss(t, .16, 900, 160, .5, 'lowpass'); }, bump: t => { tone(t, 220, 80, .12, 'square', .16); hiss(t, .18, 1200, 300, .4); },
  dizzy: t => { for (let i = 0; i < 7; i++) tone(t + i * .2, hz(88 + (i % 2) * 4), hz(86 + (i % 2) * 4), .18, 'sine', .1); },
  giggle: t => { for (let i = 0; i < 5; i++) tone(t + i * .095, 860 + (i % 2) * 130, 640 + (i % 2) * 90, .075, 'triangle', .13); },
  go: t => { tone(t, 523, 523, .12, 'square', .12); tone(t + .14, 784, 784, .3, 'square', .12); }, count: t => tone(t, 523, 523, .1, 'square', .1),
  ui: t => tone(t, 660, 990, .07, 'square', .09), whoosh: t => hiss(t, .5, 300, 2600, .4, 'bandpass', .7),
  win: t => [[72, 0], [76, .12], [79, .24], [84, .36], [79, .54], [84, .66]].forEach(([n, d]) => { tone(t + d, hz(n), hz(n), .24, 'square', .1); tone(t + d, hz(n - 12), hz(n - 12), .24, 'triangle', .16); }),
  star: t => { tone(t, 1319, 1319, .12, 'square', .1); tone(t + .08, 1976, 1976, .3, 'triangle', .16); }
};
export const played = [];
export function play(n) { played.push(n); if (played.length > 400) played.shift(); if (ac && on && S[n]) S[n](ac.currentTime + .005); }
// 追逐音樂：四小節循環，方波主旋律＋三角波低音＋噪音鼓
const LEAD = [76, 0, 79, 76, 0, 74, 72, 74, 76, 0, 79, 84, 0, 83, 79, 0, 77, 0, 81, 77, 0, 76, 74, 76, 77, 79, 81, 83, 84, 0, 0, 0, 76, 0, 79, 76, 0, 74, 72, 74, 76, 0, 79, 88, 0, 86, 84, 0, 81, 84, 81, 77, 79, 83, 79, 74, 72, 0, 76, 79, 84, 0, 72, 0], BASS = [48, 48, 53, 55, 48, 48, 53, 48], SP = 60 / 152 / 4 * 2;
function sched() {
  if (!playing || !ac || ac.state !== 'running') return; if (next < ac.currentTime - .5) next = ac.currentTime + .05;
  while (next < ac.currentTime + .22) { const i = step % 64, b = BASS[i >> 3], t = next; if (LEAD[i]) tone(t, hz(LEAD[i]), hz(LEAD[i]), SP * 1.5, 'square', .13, mus); tone(t, hz(b + (i % 2 ? 12 : 0) - 0), hz(b + (i % 2 ? 12 : 0)), SP * .9, 'triangle', .34, mus); if (i % 4 === 0) tone(t, 150, 42, .11, 'sine', .6, mus); if (i % 4 === 2) hiss(t, .1, 2400, 1200, .3, 'bandpass', .6, mus); hiss(t, .03, 8000, 7000, .1, 'highpass', 1, mus); step++; next += SP; }
}
export const stream = () => { const d = ac.createMediaStreamDestination(); out.connect(d); return d.stream; };      // 錄影測試用
