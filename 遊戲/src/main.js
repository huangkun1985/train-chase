import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { Level, LANE, KIND, speedAt } from './level.js';
import { Actor } from './actor.js';
import * as AU from './audio.js';
const Q = new URLSearchParams(location.search), $ = s => document.querySelector(s), clamp = (v, a, b) => Math.min(b, Math.max(a, v)), lerp = (a, b, t) => a + (b - a) * t, ease = t => t * t * (3 - 2 * t), damp = (a, b, k, dt) => lerp(a, b, 1 - Math.exp(-k * dt));
const store = { get: k => { try { return localStorage.getItem('mtrrun_' + k); } catch { return null; } }, set: (k, v) => { try { localStorage.setItem('mtrrun_' + k, v); } catch { } } };
const RUN_T = 60, CATCH_T = 45, UNIT = 19.2, AIR = .66, G_ = 8 * .8 / AIR / AIR, V0 = G_ * AIR / 2, SLIDE_T = .66;
// ---------- 畫面 ----------
const canvas = $('#c'), R = new THREE.WebGLRenderer({ canvas, antialias: false, alpha: true, powerPreference: 'high-performance', preserveDrawingBuffer: Q.has('rec') }); R.setPixelRatio(1); R.info.autoReset = false;
const scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(66, 9 / 16, .1, 90), v3 = new THREE.Vector3(), v3b = new THREE.Vector3(); scene.background = new THREE.Color(0x23262b); scene.fog = new THREE.Fog(0x23262b, 22, 54);
const hemi = new THREE.HemisphereLight(0xffffff, 0x8d8f9c, 2.3), sun = new THREE.DirectionalLight(0xfff4e0, 1.9); sun.position.set(.6, 2, 1.2); scene.add(hemi, sun);
let W = 360, H = 640; const rt = new THREE.WebGLRenderTarget(W, H, { minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter, type: THREE.HalfFloatType });
const post = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({ depthTest: false, uniforms: { t: { value: rt.texture } }, vertexShader: 'varying vec2 u;void main(){u=uv;gl_Position=vec4(position.xy,0.,1.);}', fragmentShader: `uniform sampler2D t;varying vec2 u;
float B(vec2 p){ivec2 q=ivec2(mod(p,4.));int i=q.x+q.y*4;float m[16]=float[16](0.,8.,2.,10.,12.,4.,14.,6.,3.,11.,1.,9.,15.,7.,13.,5.);return (m[i]+.5)/16.-.5;}
void main(){vec3 c=texture2D(t,u).rgb;c=mix(c*12.92,1.055*pow(max(c,vec3(1e-5)),vec3(1./2.4))-.055,step(.0031308,c));c=mix(vec3(dot(c,vec3(.3,.59,.11))),c,1.08);c=floor(clamp(c,0.,1.)*31.+.5+B(gl_FragCoord.xy)*.9)/31.;gl_FragColor=vec4(c,1.);}` })); post.frustumCulled = false; const postS = new THREE.Scene(), postC = new THREE.Camera(); postS.add(post);
function resize() { const w = innerWidth, h = innerHeight, fw = Math.min(w, h * .62), f = $('#frame'); f.style.width = fw + 'px'; f.style.height = h + 'px'; f.style.setProperty('--u', Math.min(fw / 100, h / 170) + 'px'); H = h > 500 ? 640 : 480; W = Math.round(H * fw / h / 2) * 2; R.setSize(W, H, false); rt.setSize(W, H); cam.aspect = W / H; cam.updateProjectionMatrix(); }
addEventListener('resize', resize);
// ---------- 素材 ----------
const T = {}, units = [], b64 = s => { const b = atob(s), a = new Uint8Array(b.length); for (let i = 0; i < b.length; i++) a[i] = b.charCodeAt(i); return a.buffer; };
let dad, quin, tunnel, st = {}, fx = [], icons = {};
const envMats = {};
function envMat(m) { return envMats[m.name] ||= (() => { const map = m.map; map.magFilter = map.minFilter = THREE.NearestFilter; map.generateMipmaps = false; if (m.name === 'TUNNEL') { map.wrapS = map.wrapT = THREE.RepeatWrapping; tunnel = map; } return new THREE.MeshBasicMaterial({ name: m.name, map, vertexColors: true, fog: m.name !== 'LIGHT' }); })(); }
async function load() {
  const L = new GLTFLoader(), g = n => L.parseAsync(b64(window.GLB[n]), ''); const [s, q, d] = await Promise.all([g('scene'), g('quinney'), g(window.GLB.dad ? 'dad' : 'quinney')]);
  for (const o of [...s.scene.children]) { o.traverse(m => { if (m.isMesh) { if (!m.material.map) m.material.map = m.material.emissiveMap; m.material = envMat(m.material); } }); o.position.set(0, 0, 0); T[o.name] = o; }
  quin = new Actor(q, scene); dad = new Actor(d, scene); if (!window.GLB.dad) dad.body.scale.setScalar(1.5);
  for (let i = 0; i < 5; i++) { const u = new THREE.Group(); for (let k = 0; k < 3; k++) { const b = T.car_bay.clone(); b.position.z = -6 * k; u.add(b); } const c = T.car_gangway.clone(); c.position.z = -18; u.add(c); scene.add(u); units.push(u); }
  const sg = new THREE.Group(); st.g = sg; sg.add(T.station); st.L = T.train_door_L; st.R = T.train_door_R; sg.add(st.L, st.R); st.flaps = [];
  for (const k of [-2, -1, 0, 1, 2, 3]) { const x = (k - .5) * 1.44, a = T.gate.clone(); a.position.set(x, 0, 0); sg.add(a); for (const s_ of [-1, 1]) { const f = T.gate_flap.clone(); f.position.set(x + s_ * .15, 0, -.25); f.scale.x = s_; f.userData = { s: s_, mid: (k === 0 && s_ === 1) || (k === 1 && s_ === -1) }; sg.add(f); st.flaps.push(f); } }
  scene.add(sg);
  const sh = new THREE.CircleGeometry(.36, 10); sh.rotateX(-Math.PI / 2); const sm = new THREE.MeshBasicMaterial({ color: 0, transparent: true, opacity: .38, depthWrite: false }); dad.sh = new THREE.Mesh(sh, sm); quin.sh = new THREE.Mesh(sh, sm); quin.sh.scale.setScalar(.72); T.shadow = new THREE.Mesh(sh, sm); scene.add(dad.sh, quin.sh);
  dad.stars = new THREE.Group(); for (let i = 0; i < 5; i++) { const s_ = T.star.clone(), a = i / 5 * 6.283; s_.position.set(Math.cos(a) * .42, Math.sin(a * 2) * .05, Math.sin(a) * .42); s_.scale.setScalar(.55); dad.stars.add(s_); } dad.stars.visible = false; scene.add(dad.stars);
  quin.duck = T.itm_duck.clone(); quin.duck.scale.setScalar(.62); quin.duck.visible = false; scene.add(quin.duck);
  dad.pow = T.pow_magnet.clone(); dad.pow.visible = false; dad.pow.scale.setScalar(.8); scene.add(dad.pow);
  const lg = new THREE.BoxGeometry(.025, .025, 2.4), lm = new THREE.MeshBasicMaterial({ color: 0xfff6c8, fog: false }); T.lines = new THREE.Group(); for (let i = 0; i < 16; i++) { const m = new THREE.Mesh(lg, lm), a = i / 16 * 6.283; m.position.set(Math.cos(a) * 1.25, 1.35 + Math.sin(a) * 1.05, -i * 1.7 % 12); T.lines.add(m); } T.lines.visible = false; scene.add(T.lines);
  snap();
}
function snap() {        // 進度條用嘅大頭相：直接影模型
  const s2 = new THREE.Scene(), c2 = new THREE.PerspectiveCamera(24, 1, .1, 20); s2.add(new THREE.HemisphereLight(0xffffff, 0x999999, 2.6), sun.clone()); R.setSize(112, 112, false); R.setClearColor(0, 0);
  for (const [k, a, z] of [['dad', dad, 1.5], ['quinney', quin, 1.5]]) { a.play('Idle', { fade: 0 }); a.tick(.01); s2.add(a.root); a.root.position.set(0, 0, 0); a.root.rotation.y = 0; a.root.updateMatrixWorld(true); a.bone('head', v3); const h = v3.y + (k === 'dad' ? .15 : .13); c2.position.set(.35, h + .05, z); c2.lookAt(0, h, 0); R.render(s2, c2); icons[k] = canvas.toDataURL(); scene.add(a.root); }
  $('#iD').src = icons.dad; $('#iQ').src = icons.quinney;
}
// ---------- 遊戲狀態 ----------
let S = { mode: 'load' }, paused = false, bot = Q.has('bot'), clock = 0;
const objs = [], ui = { hint: null };
function clearObjs() { for (const o of objs) scene.remove(o.m, ...(o.sh ? [o.sh] : [])); objs.length = 0; for (const f of fx) scene.remove(f.m); fx.length = 0; }
function newRun() {
  clearObjs(); const seed = +(Q.get('seed') || (Math.random() * 1e9 | 0)); S = { mode: 'intro', seed, t: 0, it: 0, d: 0, x: 0, lane: 1, y: 0, vy: 0, act: 'run', at: 0, inv: 0, stun: null, slow: 0, gap: 7, qx: 0, qlane: 1, qy: 0, qact: 'run', qt: 0, qlook: 3, score: 0, got: 0, hits: 0, ducks: 0, crates: 0, magnet: 0, dash: 0, buf: null, v: 0, orbit: 0, lvl: new Level(seed, true), spawned: 0, tuts: {}, bump: 0, fin: null, shake: 0, ev: [], pas: [], paQ: null }; { const a = ['tart', 'bolo'], b = ['norun', 'lost', 'chase', 'duck']; for (const q of [a, b]) q.sort(() => Math.random() - .5); S.paQ = [[8, a[0]], [20, b[0]], [32, a[1]], [43, b[1]]]; } paStop(); ui.hint = null;
  dad.stars.visible = quin.duck.visible = dad.pow.visible = false; $('#end').hidden = true; $('#title').hidden = true; $('#hud').hidden = true; $('#skip').hidden = false; $('#tap').hidden = true; bubble(null); hint(null); st.g.visible = true; units.forEach(u => u.visible = false); st.L.position.set(-.76, 0, -9.24); st.R.position.set(.76, 0, -9.24); st.flaps.forEach(f => f.scale.x = f.userData.s); quin.root.visible = dad.root.visible = true; T.lines.visible = false; S.intro = { ph: 0, t: 0, dd: -5.4, qd: -2.6, qx: 0, tap: false, f: {} }; quin.play('Run', { fade: 0 }); dad.play('Run', { fade: 0 }); AU.music(false); AU.setRumble(0); AU.setStation(.2); for (const n of ['cheer', 'gap', 'doorbeep', 'warn']) AU.stop(n);
}
// ---------- 開場：拍卡 → 月台 → 飛身入車廂 ----------
function intro(dt) {
  const I = S.intro, once = (k, f) => { if (!I.f[k]) { I.f[k] = 1; f(); } }; I.t += dt; S.it += dt; const V = 3.6;
  // Quinney
  const flap = (o, sp) => st.flaps.forEach(f => { if (f.userData.mid) f.scale.x = damp(f.scale.x, f.userData.s * (o ? .04 : 1), sp || 16, dt); });
  if (I.t < .55) { I.qd += dt * V * .9; } else if (I.t < 1.25) { once('qt', () => { quin.play('TapCard', { once: true, len: .75 }); }); if (I.t > .82) once('qb', () => { AU.play('beep'); AU.play('gate'); I.open = 1; }); }
  else { once('qr', () => quin.play('Run', { speed: 1.25 })); if (I.qd < 11) I.qd += dt * 4.6; else once('qi', () => { quin.play('Idle'); }); }
  if (I.t > 1.3) once('warn', () => AU.play('warn'));
  if (I.qd > 1.5 && I.ph === 0) { I.open = 0; once('fg', () => AU.play('gate')); }
  // 爸爸
  if (I.ph === 0) { if (I.dd < -1.15) { I.dd = Math.min(-1.15, I.dd + dt * 2.0); step(dt, .36); } else { once('wait', () => { dad.play('Idle'); $('#tap').hidden = false; I.w = 0; }); I.w += dt; if (I.tap || I.w > 3.2) { I.ph = 1; I.t1 = 0; $('#tap').hidden = true; dad.play('TapCard', { once: true, len: .72 }); } } }
  else if (I.ph === 1) { I.t1 += dt; if (I.t1 > .32) once('db', () => { AU.play('beep'); AU.play('gate'); I.open = 1; }); if (I.t1 > .62) { I.ph = 2; dad.play('Run', { speed: 1.15 }); AU.play('chime'); bubble('dad', '等埋我呀！', 1.6); } }
  else if (I.ph === 2) { I.dd += dt * 5.4; step(dt, .29); if (I.dd > 5.6) once('dc', () => { I.close = 1; }); if (I.dd > 7.3) once('dj', () => { dad.play('Jump', { once: true, len: .8 }); AU.play('jump'); }); if (I.dd > 7.3) S.y = Math.sin(clamp((I.dd - 7.3) / 2.8, 0, 1) * Math.PI) * .55; if (I.dd > 9.7) { I.close = 2; } if (I.dd > 10.4) { S.y = 0; startRun(); return; } }
  flap(I.open); if (I.close) { const g = I.close === 1 ? clamp(.76 - (I.dd - 5.6) * .1, .42, .76) : 0; st.L.position.x = damp(st.L.position.x, -g, 14, dt); st.R.position.x = damp(st.R.position.x, g, 14, dt); }
  I.qx = lerp(0, .5, ease(clamp((I.qd - 9) / 2, 0, 1))); quin.root.position.set(I.qx, 0, -I.qd); quin.root.rotation.y = I.qd >= 11 ? damp(quin.root.rotation.y, .2, 10, dt) : Math.PI; dad.root.position.set(0, S.y, -I.dd); dad.root.rotation.y = Math.PI;
  const k = ease(clamp(S.it / 1.6, 0, 1)), cz = -I.dd + lerp(4.2, 3.1, k), cx = lerp(1.5, .55, k); cam.position.set(cx * (I.ph === 2 ? 1 - clamp(I.dd / 9, 0, .8) : 1), lerp(2.6, 1.95, k), cz); cam.lookAt(0, 1.0, -I.dd - 2.2); cam.rotation.z += Math.sin(S.it * 9) * .004;
  if (S.it > 14) startRun();
}
let stepAcc = 0; function step(dt, p) { stepAcc += dt; if (stepAcc > p) { stepAcc = 0; AU.play('step'); } }
function startRun() {
  S.mode = 'run'; S.t = 0; S.d = 0; S.y = 0; S.act = 'run'; st.g.visible = false; units.forEach((u, i) => { u.visible = true; u.userData.n = i - 1; }); $('#skip').hidden = $('#tap').hidden = true; $('#hud').hidden = false; dad.play('Run', { fade: 0 }); quin.play('LookBack', { fade: 0 }); S.hey = 1; flash(); AU.stop('warn'); AU.stop('doorbeep', .5); AU.setStation(0); AU.play('door'); AU.play('go'); AU.music(true); AU.setRumble(.24); say('追！', .9); quin.root.rotation.y = dad.root.rotation.y = Math.PI;
}
// ---------- 生成物件 ----------
function add(name, d, x, y, o) { const m = T[name].clone(); m.position.set(x, y, -d); scene.add(m); let sh = null; if (o.sh) { sh = T.shadow.clone(); sh.position.set(x, .012, -d); sh.scale.setScalar(o.sh); scene.add(sh); } const e = { ...o, name, m, sh, d, x, y }; objs.push(e); return e; }
function spawn() {
  const L = S.lvl; while (L.d < S.d + 58) { L.next(); }
  for (; S.spawned < L.rows.length; S.spawned++) { const r = L.rows[S.spawned]; r.lanes.forEach((k, i) => { if (k) add('obs_' + k, r.d, (i - 1) * LANE, 0, { type: 'obs', k, kind: KIND[k], lane: i, row: r, sh: k === 'lowbar' ? 0 : .9 }); }); }
  for (const i of L.items.splice(0)) add('itm_' + i.k, i.d, (i.lane - 1) * LANE, i.y, { type: 'item', k: i.k, lane: i.lane, sh: .45, ph: i.d });
  for (const c of L.crates.splice(0)) add('crate', c.d, (c.lane - 1) * LANE, .06, { type: 'crate', pow: c.pow, lane: c.lane, sh: 1.1 });
}
function burst(name, n, p, sp, sc = 1, col) { for (let i = 0; i < n; i++) { const m = T[name].clone(), a = Math.random() * 6.283, u = Math.random(); m.position.copy(p); m.scale.setScalar(sc * (.6 + Math.random() * .7)); scene.add(m); fx.push({ m, v: new THREE.Vector3(Math.cos(a) * sp * u, 1.5 + Math.random() * sp * .9, Math.sin(a) * sp * u - (S.v || 0) * .55), w: new THREE.Vector3(Math.random() * 12 - 6, Math.random() * 12 - 6, Math.random() * 12 - 6), t: 0, life: .7 + Math.random() * .5 }); } }
function fling(m, vx, vy, vz) { fx.push({ m, v: new THREE.Vector3(vx, vy, vz), w: new THREE.Vector3(Math.random() * 10 - 5, Math.random() * 8 - 4, Math.random() * 12 - 6), t: 0, life: 1.3 }); }
function smash(o) { o.dead = true; if (o.sh) scene.remove(o.sh); const vz = -S.v * 1.1; if (o.k === 'steam') { [...o.m.children].forEach((c, i) => { scene.attach(c); fling(c, (Math.random() - .5) * 5, 2.5 + i, vz * (.7 + i * .12)); }); scene.remove(o.m); } else if (o.k === 'pole') { scene.remove(o.m); burst('star', 5, o.m.position.clone().setY(1.2), 3, .6); } else fling(o.m, (o.x - S.x) * 3 + (Math.random() - .5) * 4, 4.2, vz); }
// ---------- 操作 ----------
function input(k) {
  if (S.mode === 'intro') { if (S.intro.ph === 0) S.intro.tap = true; return; } if (S.mode !== 'run' || paused || S.fin) return; if (S.stun) { S.buf = { k, t: .3 }; return; }
  if (k === 'L' || k === 'R') { const n = clamp(S.lane + (k === 'L' ? -1 : 1), 0, 2); if (n !== S.lane) { S.lane = n; S.tuts.side = 1; AU.play('lane'); if (S.act === 'run') { dad.play(k === 'L' ? 'DodgeLeft' : 'DodgeRight', { fade: .05, once: true, len: .3, restart: true }); S.dodge = .26; } } }
  if (k === 'U') { if (S.y < .03 && S.act !== 'air') { S.act = 'air'; S.vy = V0; S.y = .001; S.dodge = 0; S.tuts.jump = 1; dad.play('Jump', { fade: .05, once: true, len: AIR * 1.12, restart: true }); AU.play('jump'); } else S.buf = { k, t: .2 }; }
  if (k === 'D') { if (S.act === 'air') { S.vy = Math.min(S.vy, -9); S.buf = { k, t: .35 }; } else if (S.act !== 'slide') { S.act = 'slide'; S.at = 0; S.dodge = 0; S.tuts.slide = 1; dad.play('Slide', { fade: .05, once: true, len: SLIDE_T * 1.3, restart: true }); AU.play('slide'); } else S.at = Math.min(S.at, .1); }
}
const keys = { ArrowLeft: 'L', KeyA: 'L', ArrowRight: 'R', KeyD: 'R', ArrowUp: 'U', KeyW: 'U', Space: 'U', ArrowDown: 'D', KeyS: 'D' };
addEventListener('keydown', e => { AU.start(); if (e.code === 'KeyP' || e.code === 'Escape') { if (!e.repeat) pause(); return; } if (e.code === 'KeyM' && !e.repeat) { mute(); return; } if ((e.code === 'Enter' || e.code === 'Space') && !e.repeat) { if (S.mode === 'title') { e.preventDefault(); go(); return; } if (S.mode === 'end' && !$('#end').hidden) { e.preventDefault(); go(); return; } } const k = keys[e.code]; if (k) { e.preventDefault(); if (!e.repeat) input(k); } });
let tp = null; const fr = $('#frame');
fr.addEventListener('pointerdown', e => { AU.start(); if (e.target.closest('button')) return; tp = { x: e.clientX, y: e.clientY, id: e.pointerId, t: performance.now() }; if (S.mode === 'intro') input('U'); });
addEventListener('pointermove', e => { if (!tp || e.pointerId !== tp.id) return; const dx = e.clientX - tp.x, dy = e.clientY - tp.y, th = Math.max(18, fr.clientWidth * .055); if (Math.max(Math.abs(dx), Math.abs(dy)) > th) { input(Math.abs(dx) > Math.abs(dy) ? dx < 0 ? 'L' : 'R' : dy < 0 ? 'U' : 'D'); tp = null; } });
addEventListener('pointerup', () => tp = null); addEventListener('pointercancel', () => tp = null);
// ---------- 撞到 ----------
function hit(o) {
  S.hits++; S.inv = 9; S.ev.push({ e: 'hit', k: o.k, d: S.d, t: S.t }); if (navigator.vibrate) try { navigator.vibrate(60); } catch { }
  if (['bag', 'wet', 'steam'].includes(o.k)) { smash(o); S.slow = .75; S.inv = 1.2; S.gap += 1; S.shake = .25; AU.play('bump_' + o.k); dad.play('Stumble', { fade: .05, once: true, len: .75, restart: true }); S.dodge = .72; bubble('quin', '哈哈！', 1); return; }
  const pole = o.k === 'pole'; S.stun = { t: 0, pole, o, ph: 0 }; S.act = 'stun'; S.y = 0; S.vy = 0; S.gap += 2; S.shake = .45; S.magnet = 0; AU.play(pole ? 'clang' : 'crash'); AU.play('dizzy'); dad.play(pole && dad.has('HitPole') ? 'HitPole' : 'Hit', { fade: .04, once: true, len: .5, restart: true }); burst('star', 6, v3.set(S.x, 1.6, -S.d - .3), 2.4, .6); if (!pole) { o.dead = true; if (o.k === 'trolley') { if (o.sh) scene.remove(o.sh); fling(o.m, (Math.random() < .5 ? -1 : 1) * 2.5, 3, -6); } else scene.remove(o.m); } else { S.d = o.d - .31; S.x = o.x; } bubble('quin', '嘻嘻，捉我唔到！', 1.8); setTimeout(() => AU.play('giggle'), 350);
}
function stun(dt) {
  const s = S.stun; s.t += dt; S.v = 0; if (s.t > .5 && s.ph === 0) { s.ph = 1; dad.play(s.pole && dad.has('DizzyPole') ? 'DizzyPole' : 'Dizzy', { fade: .05 }); }
  if (s.t > 1.55 && s.ph === 1) { s.ph = 2; dad.play('GetUp', { fade: .08, once: true, len: .55 }); const r = s.o.row; if (r && !s.o.dead) { const c = [S.lane - 1, S.lane + 1].filter(i => i >= 0 && i < 3), f = c.find(i => !r.lanes[i]) ?? c.find(i => KIND[r.lanes[i]] !== 'block') ?? c[0]; S.lane = f; for (const q of objs) if (q.type === 'obs' && q.row === r && q.lane === f && !q.dead) smash(q); } }
  if (s.t > 2.1) { S.stun = null; S.act = 'run'; S.inv = 1.5; dad.play('Run'); if (S.buf) { const k = S.buf.k; S.buf = null; input(k); } }
  S.orbit = damp(S.orbit, s.t < 1.5 ? 1 : 0, s.t < 1.5 ? 11 : 9, dt);
}
// ---------- 搞笑報站（原創 AI 廣播聲；LED 字幕同步） ----------
const PA = { tart: '下一站 蛋撻環｜落車嘅乘客 請先抹嘴', bolo: '下一站 菠蘿角｜菠蘿包入面 係冇菠蘿嘅｜敬請留意', norun: '請勿喺車廂內奔跑｜爸爸 講緊你呀', pole: '請緊握扶手｜唔好用塊面握', lost: '有乘客遺失咗一位爸爸｜請小朋友到客務中心認領', chase: '三號車廂有位爸爸 追緊佢個女｜我哋都好想知結果', duck: '請勿靠近車門｜請靠近鴨仔', end: '終點站到喇 多謝乘搭｜爸爸 今晚早啲瞓' };
let pa = null; function announce(k) { const d = AU.vo(k); if (!d) return; const parts = PA[k].split('｜'), n = parts.join('').length; let t = 0; pa = { t: 0, d, k, cues: parts.map(x => { const c = { at: t, x }; t += d * x.length / n; return c; }), i: -1 }; S.pas && S.pas.push(k); }
function paStop() { if (pa) { pa = null; AU.voStop(); } $('#pa').hidden = true; }
function paTick(dt) { if (!pa) return; pa.t += dt; if (pa.t > pa.d + .5) { pa = null; $('#pa').hidden = true; return; } const i = pa.cues.filter(c => c.at <= pa.t).length - 1; if (i !== pa.i) { pa.i = i; $('#pa').hidden = false; $('#pa').textContent = pa.cues[i].x; } }
function paPlan() { if (S.fin) return; if (S.stun && S.stun.pole && !S.paPole && S.stun.t > .75) { S.paPole = 1; paStop(); announce('pole'); return; } if (!pa && S.paQ.length && S.t > S.paQ[0][0] && !S.stun) announce(S.paQ.shift()[1]); }
// ---------- 追逐 ----------
function run(dt) {
  S.t += dt; const base = speedAt(S.t); S.inv = Math.max(0, S.inv - dt); S.magnet = Math.max(0, S.magnet - dt); S.shake = Math.max(0, S.shake - dt);
  if (S.dash > 0) { S.dash -= dt; S.inv = Math.max(S.inv, .3); if (S.dash <= 0) { T.lines.visible = false; S.inv = .8; } }
  if (S.fin) return finish(dt);
  if (S.stun) stun(dt); else { S.slow = Math.max(0, S.slow - dt); S.orbit = damp(S.orbit, 0, 9, dt); S.v = damp(S.v, base * (S.dash > 0 ? 1.5 : 1) * (S.slow > 0 ? .5 : 1), 6, dt); }
  const d0 = S.d; S.d += S.v * dt; S.x = damp(S.x, (S.lane - 1) * LANE, 17, dt);
  if (S.act === 'air') { S.y += S.vy * dt; S.vy -= G_ * dt; if (S.y <= 0 && S.vy < 0) { S.y = 0; S.act = 'run'; AU.play('land'); dad.play('Run', { fade: .08 }); } }
  if (S.act === 'slide') { S.at += dt; if (S.at > SLIDE_T) { S.act = 'run'; dad.play('Run', { fade: .1 }); } }
  if (S.act === 'run') { if (S.dodge > 0) { S.dodge -= dt; if (S.dodge <= 0) dad.play('Run', { fade: .1 }); } dad.name === 'Run' && dad.speed(S.v / 7); step(dt * S.v / 8, .27); }
  if (S.buf && !S.stun) { S.buf.t -= dt; const k = S.buf.k; if (S.buf.t <= 0) S.buf = null; else if (S.act === 'run') { S.buf = null; input(k); } }
  spawn(); if (bot) autopilot();
  // 碰撞
  for (const o of objs) {
    if (o.dead) continue; const dd = o.d - S.d, dx = Math.abs(o.x - S.x);
    if (o.type === 'item') { const mag = S.magnet > 0 && dd < 7 && dd > -1; if (mag || o.pull) { o.pull = (o.pull || 0) + dt * 5; const k = 1 - Math.exp(-(6 + o.pull * 8) * dt); o.d = lerp(o.d, S.d + .1, k); o.x = lerp(o.x, S.x, k); o.y = lerp(o.y, S.y + 1, k); } if (dd < .55 && dd > -.6 && dx < .6 && Math.abs(o.y - S.y - .85) < .85) take(o); }
    else if (o.type === 'crate') { if (dd < .5 && dd > -.4 && dx < .62 && S.y < .95) crack(o); }
    else if (dx < (o.kind === 'block' ? .5 : .56) && !S.stun) { const near = dd < .30 && dd > -.24; if (!near) continue; const safe = o.kind === 'jump' ? S.y > .34 : o.kind === 'slide' ? S.act === 'slide' && S.at < SLIDE_T + .02 : false; if (S.dash > 0) { smash(o); S.score += 20; AU.play('crate'); S.shake = .15; } else if (!safe && S.inv <= 0) { hit(o); } }
  }
  if (S.stun) S.d = Math.max(d0 - .4, Math.min(S.d, S.stun.o.d - .31));
  // 追近／走遠
  if (!S.stun) S.gap -= dt * (.045 + (S.dash > 0 ? .3 : 0)); S.gap = clamp(S.gap, S.t < CATCH_T ? 2.6 : 1.6, 12.5);
  if (S.t >= CATCH_T && S.gap <= 2.75 && !S.stun && S.act === 'run') endRun('catch'); else if (S.t >= RUN_T && !S.stun && S.act === 'run') endRun('arrive');
  if (S.hey && S.t > .95) { S.hey = 0; bubble('quin', '捉我啊！', 1.4); }
  paPlan(); quinney(dt); hud(); tutorial();
}
function take(o) { o.dead = true; scene.remove(o.m); if (o.sh) scene.remove(o.sh); const duck = o.k === 'duck'; S.got++; S.score += duck ? 100 : 10; S.gap -= duck ? .25 : .02; if (duck) S.ducks++; AU.play(duck ? 'duck' : 'item'); burst('star', duck ? 7 : 2, o.m.position, duck ? 2.5 : 1.3, duck ? .55 : .32); pop(); }
function crack(o) { o.dead = true; scene.remove(o.m); scene.remove(o.sh); S.crates++; S.score += 50; AU.play('crate'); AU.play('power'); v3.copy(o.m.position).setY(.5); burst('crate_plank', 9, v3, 3.6); burst('crate_chip', 9, v3, 3.2, .9); burst('star', 5, v3, 3, .6); S.shake = .15; if (o.pow === 'bolt') { S.dash = 3; T.lines.visible = true; say('加速！', .9); AU.play('whoosh'); } else { S.magnet = 8; say('磁石！', .9); } S.ev.push({ e: 'crate', pow: o.pow, t: S.t }); }
// Quinney 自己識避：睇住前面一排障礙
function quinney(dt) {
  S.gs = damp(S.gs ?? S.gap, S.gap, 2.2, dt); const qd = S.d + S.gs; S.qt -= dt; S.qlook -= dt; let r = null; for (const w of S.lvl.rows) if (w.d > qd - .3 && (!r || w.d < r.d)) r = w; const dd = r ? r.d - qd : 99, rel = S.stun ? 2.5 : Math.max(2, S.v);
  if (r && dd < rel * .62) { const k = r.lanes[S.qlane]; if (k && KIND[k] === 'block' && (S.qact === 'run' || S.qact === 'dodge')) { const f = [0, 1, 2].filter(i => !r.lanes[i] || KIND[r.lanes[i]] !== 'block').sort((a, b) => Math.abs(a - S.qlane) - Math.abs(b - S.qlane))[0]; const l = f < S.qlane; S.qlane = f; quin.play(l ? 'DodgeLeft' : 'DodgeRight', { fade: .05, once: true, len: .4, restart: true }); S.qact = 'dodge'; S.qt = .32; } else if (k && KIND[k] === 'jump' && dd < rel * .3 && S.qact !== 'jump') { S.qact = 'jump'; S.qt = .66; quin.play('Jump', { fade: .05, once: true, len: .72, restart: true }); } else if (k && KIND[k] === 'slide' && dd < rel * .3 && S.qact !== 'slide') { S.qact = 'slide'; S.qt = .66; quin.play('Slide', { fade: .05, once: true, len: .85, restart: true }); } }
  else if (S.qact === 'run' && !S.stun && S.t > 1 && (S.qs = (S.qs || 0) - dt) < 0 && S.qlane === S.lane && dd > rel * .95) { const f = [S.qlane - 1, S.qlane + 1].filter(i => i >= 0 && i < 3 && (!r || !r.lanes[i] || KIND[r.lanes[i]] !== 'block')); if (f.length) { const n = f[Math.random() * f.length | 0]; quin.play(n < S.qlane ? 'DodgeLeft' : 'DodgeRight', { fade: .05, once: true, len: .4, restart: true }); S.qlane = n; S.qact = 'dodge'; S.qt = .34; } S.qs = .8; }
  if (S.qact !== 'run' && S.qt <= 0) S.qact = 'run'; S.qy = S.qact === 'jump' ? Math.sin(clamp(1 - S.qt / .66, 0, 1) * Math.PI) * .42 : 0;
  if (S.qact === 'run') { const lb = S.stun || S.qlook < 1.6; if (S.qlook < 0) { S.qlook = 6 + Math.random() * 3; } if (S.qlook < 1.6 && !S.said) { S.said = 1; if (!S.stun && Math.random() < .7) bubble('quin', ['呢度呀！', '快啲啦爸爸！', '捉我啊！', '嘻嘻！'][Math.random() * 4 | 0], 1.3); } if (S.qlook > 2) S.said = 0; quin.play(lb ? 'LookBack' : 'Run', { fade: .16, speed: S.stun ? .8 : Math.max(.9, S.v / 6.4) }); }
  S.qx = damp(S.qx, (S.qlane - 1) * LANE, 13, dt);
}
function autopilot() { const r = S.lvl.rows.find(w => w.d > S.d - .1); if (!r || S.stun) return; const dd = r.d - S.d, tt = dd / Math.max(3, S.v); if (tt < .85 && S.lane !== r.guide && !(S.x - (S.lane - 1) * LANE > .3)) { input(r.guide < S.lane ? 'L' : 'R'); } const k = r.lanes[S.lane] && KIND[r.lanes[S.lane]]; if (S.lane === r.guide && k === 'jump' && tt < .3 && S.act === 'run') input('U'); if (S.lane === r.guide && k === 'slide' && tt < .28 && S.act === 'run') input('D'); }
function tutorial() { const r = S.lvl.rows.find(w => w.hint && w.d > S.d + .3); if (r && !S.stun && r.d - S.d < 11) hint(r.hint); else hint(null); }
// ---------- 結尾 ----------
function endRun(kind) { paStop(); S.fin = { kind, t: 0, f: {} }; S.dash = 0; S.magnet = 0; dad.pow.visible = false; T.lines.visible = false; hint(null); for (const o of objs) if (!o.dead && o.d > S.d - 1) { scene.remove(o.m); if (o.sh) scene.remove(o.sh); o.dead = true; } dad.root.visible = true; }
function finish(dt) {
  const F = S.fin, one = (k, f) => { if (!F.f[k]) { F.f[k] = 1; f(); } }; F.t += dt; S.y = 0;
  if (F.t < 1.25) {       // 追到／到站：收步
    one('a', () => { if (F.kind === 'catch') { dad.play('Reach', { once: true, len: 1.0 }); say('捉到喇！', 1.2); quin.play('LookBack', { speed: .9 }); } else { dad.play('Run', {}); say('到站喇！', 1.2); quin.play('LookBack', {}); } S.orbit = 0; }); S.v = damp(S.v, F.kind === 'catch' ? 3 : 1.5, 3, dt); S.d += S.v * dt; S.x = damp(S.x, -.5, 6, dt); S.qx = damp(S.qx, .42, 6, dt); S.gs = damp(S.gs, F.kind === 'catch' ? .95 : 3, F.kind === 'catch' ? 3 : 1, dt); S.lane = 1; return;
  }
  one('b', () => { flash(); AU.music(false); AU.setRumble(.09); AU.play('win'); if (F.kind !== 'catch') setTimeout(() => S.mode === 'end' && S.fin === F && announce('end'), 2600); S.v = 0; clearObjs(); $('#hud').hidden = true; S.mode = 'end'; S.d = Math.round((S.d - 2) / UNIT) * UNIT + 8; quin.play('Win', { fade: 0, once: true, speed: .9 }); dad.play(F.kind === 'catch' && dad.has('Win') ? 'Win' : dad.has('Tired') ? 'Tired' : 'Idle', { fade: 0 }); });
}
function ending(dt) {
  const F = S.fin; F.t += dt; const e = F.t - 1.25; dad.root.position.set(-.45, 0, -S.d + .05); dad.root.rotation.y = .42; quin.root.position.set(.42, 0, -S.d + .7); quin.root.rotation.y = -.06; const k = ease(clamp(e / 1.3, 0, 1)); cam.position.set(lerp(.9, .1, k), lerp(1.0, 1.28, k), -S.d + lerp(3.2, 4.7, k)); cam.lookAt(0, lerp(1.0, 1.06, k), -S.d);
  if (e > .22 && !F.duck) { F.duck = 1; quin.duck.visible = true; AU.play('duck'); } if (quin.duck.visible) { quin.bone('hand.R', v3); quin.duck.position.set(v3.x, v3.y + .17, v3.z + .03); quin.duck.rotation.y = Math.sin(e * 3) * .5; }
  if (e > .5 && !F.st) { F.st = 1; for (let i = 0; i < 3; i++) setTimeout(() => S.mode === 'end' && burst('star', 8, new THREE.Vector3((i - 1) * .6, 1.7, -S.d + .3), 2.2, .7), i * 260); }
  if (e > 1.9 && !F.show) { F.show = 1; card(); }
}
function card() {
  const best = Math.max(+(store.get('best') || 0), S.score), nw = S.score > +(store.get('best') || 0); store.set('best', best); const stars = 1 + (S.score >= 900) + (S.score >= 1500); S.stars = stars; $('#eT').textContent = S.fin.kind === 'catch' ? '爸爸捉到 Quinney！' : 'Quinney 贏咗鴨仔！'; $('#eS').innerHTML = [0, 1, 2].map(i => `<i class="${i < stars ? 'on' : ''}" style="animation-delay:${.15 + i * .22}s">★</i>`).join(''); $('#eN').textContent = S.score; $('#eB').textContent = nw && best ? '新紀錄！' : '最高 ' + best; $('#end').hidden = false; for (let i = 0; i < stars; i++) setTimeout(() => AU.play('star'), 200 + i * 220);
}
// ---------- 介面 ----------
let popT = 0; const pop = () => popT = .18; let sayT = 0; function say(t, s) { const e = $('#say'); e.textContent = t; e.hidden = false; e.classList.remove('in'); void e.offsetWidth; e.classList.add('in'); sayT = s; }
let bub = null; function bubble(w, t, s) { bub = w ? { w, s } : null; const e = $('#bub'); e.hidden = !w; if (w) e.textContent = t; }
function hint(k) { if (ui.hint === k) return; ui.hint = k; const e = $('#hint'); e.hidden = !k; if (k) e.innerHTML = { side: '<b>◀</b><span>左右避開</span><b>▶</b>', jump: '<b>▲</b><span>跳過去</span>', slide: '<b>▼</b><span>滑低身</span>' }[k]; }
function flash() { if (Q.has('step')) return; const e = $('#fl'); e.classList.remove('go'); void e.offsetWidth; e.classList.add('go'); }
let hs = ''; function hud() { const k = clamp(1 - (S.gap - 2) / 9.5, 0, 1), s = [S.score, k.toFixed(2), Math.ceil(S.dash), Math.ceil(S.magnet), Math.ceil(RUN_T - S.t)].join(); if (s === hs) return; hs = s; $('#sc').textContent = S.score; $('#iD').style.left = 4 + k * 70 + '%'; $('#bar i').style.width = 8 + k * 72 + '%'; $('#tm').textContent = Math.max(0, Math.ceil(RUN_T - S.t)); }
const go = () => { AU.start(); AU.play('ui'); newRun(); };
function pause(v = !paused) { if (S.mode !== 'run' && S.mode !== 'intro') return; paused = v; $('#pause').hidden = !v; AU.suspend(v); }
function mute() { const v = store.get('mute') !== '1'; store.set('mute', v ? '1' : '0'); setMute(v); } function setMute(v) { ui.muted = v; AU.setOn(!v); document.querySelectorAll('.mute').forEach(b => { b.classList.toggle('off', v); b.setAttribute('aria-label', v ? '開聲' : '靜音'); }); }
function title() { paStop(); clearObjs(); S = { mode: 'title', t: 0, d: 6, v: 0, x: 0 }; paused = false; $('#pause').hidden = true; $('#end').hidden = $('#hud').hidden = $('#skip').hidden = $('#tap').hidden = true; $('#title').hidden = false; st.g.visible = false; units.forEach((u, i) => { u.visible = true; u.userData.n = i - 1; }); quin.duck.visible = dad.stars.visible = dad.pow.visible = T.lines.visible = false; bubble(null); hint(null); quin.play('LookBack', { fade: 0 }); dad.play('Run', { fade: 0 }); AU.music(false); AU.setStation(0); AU.setRumble(.18); for (const n of ['cheer', 'gap', 'doorbeep', 'warn']) AU.stop(n); }
$('#go').onclick = go; $('#again').onclick = go; $('#skip').onclick = () => { AU.start(); if (S.mode === 'intro') { S.y = 0; startRun(); } }; $('#bP').onclick = () => { AU.play('ui'); pause(); }; $('#resume').onclick = () => { pause(false); AU.play('ui'); }; $('#restart').onclick = () => { pause(false); go(); }; $('#home').onclick = $('#home2').onclick = () => { if (paused) pause(false); title(); }; $('#tap').onclick = () => { AU.start(); input('U'); }; document.querySelectorAll('.mute').forEach(b => b.onclick = () => { AU.start(); mute(); });
document.addEventListener('visibilitychange', () => { if (document.hidden && (S.mode === 'run' || S.mode === 'intro') && !paused) pause(true); });
// ---------- 每格 ----------
function view(dt) {
  const D = S.d; if (S.mode !== 'intro') { const n0 = Math.floor((D + (S.orbit > .05 || S.mode === 'end' ? 0 : -2)) / UNIT); for (const u of units) { let n = u.userData.n; while (n < n0 - 1) n += 5; while (n > n0 + 3) n -= 5; u.userData.n = n; u.position.z = -n * UNIT; } }
  if (tunnel) tunnel.offset.x = (tunnel.offset.x - dt * (S.mode === 'end' ? .12 : 1.7)) % 1;
  if (S.mode === 'title') { S.t += dt; S.d += dt * 7; dad.root.position.set(-.5, 0, -S.d); quin.root.position.set(.5, 0, -S.d - 1.5 + 2.4); dad.root.rotation.y = quin.root.rotation.y = 0; S.d -= dt * 14; if (S.d < -1e4) S.d = 0; cam.position.set(Math.sin(S.t * .5) * .35, 1.15, -S.d + 4.1); cam.lookAt(0, 1.02, -S.d); }
  if (S.mode === 'run') {
    dad.root.position.set(S.x, S.y, -D); quin.root.position.set(S.qx, S.qy, -D - (S.gs ?? S.gap)); dad.root.rotation.y = Math.PI; quin.root.rotation.y = Math.PI + (S.fin ? 0 : (S.qx - (S.qlane - 1) * LANE) * .35); dad.root.rotation.y += (S.x - (S.lane - 1) * LANE) * .35; dad.root.visible = !(S.inv > 0 && S.inv < 1.5 && S.dash <= 0 && !S.stun && Math.sin(S.inv * 38) > .35);
    const a = S.orbit * 2.78, r = lerp(3.55 + (S.dash > 0 ? .5 : 0), 2.45, S.orbit), cx = S.x * .72, px = lerp(cx, S.x, S.orbit); S.cx = px; cam.position.set(clamp(px + Math.sin(a) * r, -1.36, 1.36), lerp(2.28 + S.y * .1, 1.5, S.orbit), -D + Math.cos(a) * r); v3.set(lerp(S.x * .82, S.x, S.orbit), lerp(1.0 + S.y * .2, 1.12, S.orbit), -D - lerp(3.2, 0, S.orbit)); cam.lookAt(v3); if (S.shake > 0) { cam.position.x += (Math.random() - .5) * S.shake * .3; cam.position.y += (Math.random() - .5) * S.shake * .3; } cam.position.y += Math.sin(clock * 11) * .008; const fv = S.dash > 0 ? 78 : 66 + clamp(S.v - 7, 0, 4) * 1; S.fov = damp(S.fov || 66, fv, 6, dt); if (Math.abs(cam.fov - S.fov) > .05) { cam.fov = S.fov; cam.updateProjectionMatrix(); }
  } else if (cam.fov !== 66) { cam.fov = S.mode === 'end' ? 48 : 66; cam.updateProjectionMatrix(); } if (S.mode === 'end' && cam.fov !== 48) { cam.fov = 48; cam.updateProjectionMatrix(); }
  for (let i = objs.length - 1; i >= 0; i--) { const o = objs[i]; if (o.d < D - 7 || o.dead) { if (!o.dead) { scene.remove(o.m); if (o.sh) scene.remove(o.sh); } objs.splice(i, 1); continue; } if (o.type === 'item') { o.m.position.set(o.x, o.y + Math.sin(clock * 4 + o.ph) * .05, -o.d); o.m.rotation.y = clock * 3 + o.ph * .4; if (o.sh) o.sh.position.set(o.x, .012, -o.d); } if (o.type === 'crate') { o.m.rotation.y = Math.sin(clock * 3) * .12; o.m.position.y = .08 + Math.abs(Math.sin(clock * 4)) * .1; } if (S.mode === 'run') { const back = D - o.d; o.m.visible = S.orbit > .25 ? !(o !== S.stun?.o && o.d > D - .2 && o.d < D + 4 && o.type !== 'item' && Math.abs(o.x - S.x) < 1.2) : !(back > 1.0 && Math.abs(o.x - (S.cx || 0)) < .85); } }
  for (let i = fx.length - 1; i >= 0; i--) { const f = fx[i]; f.t += dt; if (f.t > f.life) { scene.remove(f.m); fx.splice(i, 1); continue; } f.v.y -= 11 * dt; f.m.position.addScaledVector(f.v, dt); if (f.m.position.y < .05 && f.v.y < 0) { f.m.position.y = .05; f.v.y *= -.4; f.v.x *= .7; f.v.z *= .7; } f.m.rotation.x += f.w.x * dt; f.m.rotation.y += f.w.y * dt; f.m.rotation.z += f.w.z * dt; if (f.t > f.life - .2) f.m.scale.multiplyScalar(Math.max(.01, 1 - dt * 8)); }
  for (const a of [dad, quin]) { a.sh.position.set(a.root.position.x, .014, a.root.position.z); a.sh.visible = a.root.visible; const s = (a === quin ? .72 : 1) * (1 - a.root.position.y * .45); a.sh.scale.set(s, 1, s); }
  const sv = !!(S.stun && S.stun.t > .3 && S.stun.ph < 2) || (S.mode === 'end' && S.fin.kind !== 'catch' && false); dad.stars.visible = sv; if (sv) { dad.root.updateMatrixWorld(true); dad.bone('head', v3); dad.stars.position.set(v3.x, v3.y + .42, v3.z); dad.stars.rotation.y = clock * 4.5; dad.stars.children.forEach(c => c.rotation.y = -clock * 7); }
  dad.pow.visible = S.mode === 'run' && S.magnet > 0 && !S.fin && !(S.magnet < 1.5 && Math.sin(clock * 24) > 0); if (dad.pow.visible) { dad.pow.position.set(S.x + .52, S.y + 1.62 + Math.sin(clock * 5) * .05, -D); dad.pow.rotation.y = clock * 3; }
  if (T.lines?.visible) { T.lines.position.set(S.x * .7, 0, -D); T.lines.children.forEach(m => { m.position.z += dt * 26; if (m.position.z > 3) m.position.z -= 14; }); }
  if (popT > 0) { popT -= dt; $('#sc').style.transform = popT > 0 ? 'scale(1.18)' : ''; } if (sayT > 0 && (sayT -= dt) <= 0) $('#say').hidden = true;
  if (bub) { bub.s -= dt; if (bub.s <= 0) bubble(null); else { const a = bub.w === 'dad' ? dad : quin; a.root.updateMatrixWorld(true); a.bone('head', v3); v3.y += bub.w === 'dad' ? .5 : .55; v3.project(cam); const e = $('#bub'), vis = v3.z < 1; e.style.opacity = vis ? 1 : 0; const w = fr.clientWidth, h = fr.clientHeight, hw = e.offsetWidth / 2 + 6; e.style.left = clamp((v3.x * .5 + .5) * w, hw, w - hw) + 'px'; e.style.top = clamp((-v3.y * .5 + .5) * h, h * .16, h * .8) + 'px'; } }
}
function tick(dt) { clock += dt; if (S.mode === 'intro') intro(dt); else if (S.mode === 'run') run(dt); else if (S.mode === 'end') ending(dt); dad.tick(dt); quin.tick(dt); paTick(dt); }
function draw() { R.info.reset(); R.setRenderTarget(rt); R.render(scene, cam); R.setRenderTarget(null); R.render(postS, postC); }
let last = 0, acc = 0; const FS = 1 / 120, frames = [];
function advance(dt) { if (paused) return; acc += dt; let n = 0; while (acc >= FS && n++ < 16) { tick(FS); acc -= FS; } if (n >= 16) acc = 0; view(dt); }
function loop(now) { requestAnimationFrame(loop); const dt = Math.min(.1, (now - last) / 1000 || 0); last = now; frames.push(dt); if (frames.length > 240) frames.shift(); if (!Q.has('step')) { advance(dt); draw(); } }
window.__G = { get S() { return S; }, get paused() { return paused; }, input, objs, get dad() { return dad; }, get quin() { return quin; }, scene, cam, R, AU, frames, setBot: v => bot = v, step: s => { for (let t = 0; t < s - 1e-6; t += 1 / 30) advance(1 / 30); draw(); }, fx, units, title, go };
(async () => { try { resize(); await load(); resize(); setMute(store.get('mute') === '1'); title(); $('#load').hidden = true; window.__G.ready = true; requestAnimationFrame(loop); if (Q.has('auto')) go(); } catch (e) { console.error(e); $('#load').textContent = '開唔到遊戲：' + e.message; } })();
