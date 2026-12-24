// 音效＝真實錄音；背景音樂＝即時合成
import { SND, LOOPS } from './sounds.js';
let ac, out, sfx, mus, noise, on = true, timer = 0, next = 0, step = 0, playing = false;
const hz = m => 440 * 2 ** ((m - 69) / 12);
export function start() {
  if (ac) { if (ac.state === 'suspended') ac.resume(); return; } const C = window.AudioContext || window.webkitAudioContext; if (!C) return; ac = new C();
  const cp = ac.createDynamicsCompressor(); out = ac.createGain(); out.gain.value = on ? .8 : 0; out.connect(cp); cp.connect(ac.destination); sfx = ac.createGain(); sfx.gain.value = .9; sfx.connect(out); mus = ac.createGain(); mus.gain.value = .26; mus.connect(out);
  noise = ac.createBuffer(1, ac.sampleRate, ac.sampleRate); const d = noise.getChannelData(0); let s = 1; for (let i = 0; i < d.length; i++) { s = s * 16807 % 2147483647; d[i] = s / 1073741824 - 1; }
  loadAll(); timer = setInterval(sched, 60);
}
export const setOn = v => { on = v; if (out) out.gain.setTargetAtTime(v ? .8 : 0, ac.currentTime, .02); };
export const suspend = v => { if (ac) v ? ac.suspend() : ac.resume(); };
export const music = v => { playing = v; if (ac) { next = ac.currentTime + .06; step = 0; } };
function tone(t, f0, f1, len, type, g, dst) { const o = ac.createOscillator(), v = ac.createGain(); o.type = type; o.frequency.setValueAtTime(f0, t); if (f1 !== f0) o.frequency.exponentialRampToValueAtTime(f1, t + len); v.gain.setValueAtTime(0, t); v.gain.linearRampToValueAtTime(g, t + .006); v.gain.exponentialRampToValueAtTime(.0008, t + len); o.connect(v); v.connect(dst || sfx); o.start(t); o.stop(t + len + .02); }
function hiss(t, len, f0, f1, g, type = 'bandpass', q = 1, dst) { const s = ac.createBufferSource(), f = ac.createBiquadFilter(), v = ac.createGain(); s.buffer = noise; s.loop = true; f.type = type; f.Q.value = q; f.frequency.setValueAtTime(f0, t); f.frequency.exponentialRampToValueAtTime(f1, t + len); v.gain.setValueAtTime(g, t); v.gain.exponentialRampToValueAtTime(.0008, t + len); s.connect(f); f.connect(v); v.connect(dst || sfx); s.start(t, (t * 7.3) % .8); s.stop(t + len + .02); }
// ---------- 真實錄音（鳴謝見 音效鳴謝.txt；由 音效/make_sfx.py 剪出） ----------
const buf = {}, live = {}, loops = {}, wantLoop = {}, pick = a => a[Math.random() * a.length | 0];
function loadAll() { for (const n in SND) { const b = atob(SND[n]), a = new Uint8Array(b.length); for (let i = 0; i < b.length; i++) a[i] = b.charCodeAt(i); ac.decodeAudioData(a.buffer, d => { buf[n] = d; if (LOOPS[n] && wantLoop[n]) loop(n, wantLoop[n]); }, () => console.error('聲音解碼失敗 ' + n)); } }
export const ready = () => Object.keys(buf).length === Object.keys(SND).length;
function P(n, g = 1, rate = 1, delay = 0) { if (!buf[n]) return; const s = ac.createBufferSource(), v = ac.createGain(), t = ac.currentTime + delay; s.buffer = buf[n]; s.playbackRate.value = rate; v.gain.value = g; s.connect(v); v.connect(sfx); s.start(t); const o = { s, v }; (live[n] ||= new Set()).add(o); s.onended = () => live[n].delete(o); }
export function stop(n, fade = .08) { if (!ac || !live[n]) return; const t = ac.currentTime; for (const o of live[n]) { o.v.gain.setTargetAtTime(0, t, fade / 3); try { o.s.stop(t + fade); } catch { } } }
let voN = null; export function vo(k) { const n = 'vo_' + k; if (!ac || !buf[n]) return 0; voN = n; played.push(n); const t = ac.currentTime, d = buf[n].duration; P(n, .9); mus.gain.setTargetAtTime(.09, t, .08); mus.gain.setTargetAtTime(.26, t + d, .3); return d; }     // 報站：音樂自動細聲
export function voStop() { if (voN) stop(voN, .1); voN = null; if (ac) { mus.gain.cancelScheduledValues(ac.currentTime); mus.gain.setTargetAtTime(.26, ac.currentTime, .2); } }
function loop(n, g) { wantLoop[n] = g; if (!ac || !buf[n]) return; let o = loops[n]; if (!o) { if (!g) return; const s = ac.createBufferSource(), v = ac.createGain(); s.buffer = buf[n]; s.loop = true; s.loopStart = .25; s.loopEnd = .25 + LOOPS[n]; v.gain.value = 0; s.connect(v); v.connect(out); s.start(0, .25); o = loops[n] = { s, v }; } o.v.gain.setTargetAtTime(g, ac.currentTime, .35); }
export const setRumble = v => { if (wantLoop.train !== v) loop('train', v); };        // 車廂行車聲
export const setStation = v => { if (wantLoop.station !== v) loop('station', v); };   // 月台環境聲
let chain = 0, chainT = 0, foot = 0; const N = () => .95 + Math.random() * .1;
const S = {
  step: () => { foot = (foot + 1 + (Math.random() * 3 | 0)) % 5; P('step' + (foot + 1), .55, N()); }, beep: () => P('octo', .95), gate: () => P('gate', .55), warn: () => P('warn', 1.35), chime: () => P('doorbeep', .5), gap: () => P('gap', 1.3), door: () => P('door', .9, .8),
  jump: () => P('jump', .8, N()), land: () => P('land', .8, 1.1 * N()), slide: () => P('slide', 1.7, N()), lane: () => P('lane', .55, 1.15 * N()), whoosh: () => { P('dash', 1, .8); P('whistle', .4); },
  item: () => { const t = ac.currentTime; chain = t - chainT < .7 ? Math.min(chain + 1, 9) : 0; chainT = t; P('bell', .38, 2 ** ([0, 2, 4, 7, 9, 12, 14, 16, 19, 21][chain] / 12)); },
  duck: () => { P('duck1', .9); P('duck2', .9, 1.08, .3); }, crate: () => P('crate', 1, N()), power: () => [0, 4, 7, 12].forEach((n, i) => P('bell', .4, 2 ** (n / 12), i * .07)),
  clang: () => P('clang', 1, .9), thud: () => P('thud', 1), crash: () => { P('crash', .85); P('thud', .8); }, bump: () => P('thud', .7, 1.2), bump_bag: () => P('bag', 1), bump_wet: () => { P('clatter', 1); P('thud', .5, 1.2); }, bump_steam: () => { P('bamboo', .9); P('bamboo', .6, 1.25, .12); P('crate', .3, 1.3, .05); },
  dizzy: () => P('birds', .8), giggle: () => P(pick(['giggle1', 'giggle2']), .75, 1.05), go: () => P('whistle', .6), ui: () => P('click', .9), win: () => { P('cheer', .8); P('bell', .35, 1, .1); }, star: () => P('bell', .4, 1.5)
};
export const played = [];
export function play(n) { played.push(n); if (played.length > 400) played.shift(); if (ac && on && S[n]) S[n](); }
// 追逐音樂：四小節循環，方波主旋律＋三角波低音＋噪音鼓
const LEAD = [76, 0, 79, 76, 0, 74, 72, 74, 76, 0, 79, 84, 0, 83, 79, 0, 77, 0, 81, 77, 0, 76, 74, 76, 77, 79, 81, 83, 84, 0, 0, 0, 76, 0, 79, 76, 0, 74, 72, 74, 76, 0, 79, 88, 0, 86, 84, 0, 81, 84, 81, 77, 79, 83, 79, 74, 72, 0, 76, 79, 84, 0, 72, 0], BASS = [48, 48, 53, 55, 48, 48, 53, 48], SP = 60 / 152 / 4 * 2;
function sched() {
  if (!playing || !ac || ac.state !== 'running') return; if (next < ac.currentTime - .5) next = ac.currentTime + .05;
  while (next < ac.currentTime + .22) { const i = step % 64, b = BASS[i >> 3], t = next; if (LEAD[i]) tone(t, hz(LEAD[i]), hz(LEAD[i]), SP * 1.5, 'square', .13, mus); tone(t, hz(b + (i % 2 ? 12 : 0) - 0), hz(b + (i % 2 ? 12 : 0)), SP * .9, 'triangle', .34, mus); if (i % 4 === 0) tone(t, 150, 42, .11, 'sine', .6, mus); if (i % 4 === 2) hiss(t, .1, 2400, 1200, .3, 'bandpass', .6, mus); hiss(t, .03, 8000, 7000, .1, 'highpass', 1, mus); step++; next += SP; }
}
export const stream = () => { const d = ac.createMediaStreamDestination(); out.connect(d); return d.stream; };      // 錄影測試用
