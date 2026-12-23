import * as THREE from 'three';
// 角色：動作同表情分開播。動作會淡接，表情即時轉（唔會撈埋變形）
export class Actor {
  constructor(gltf, scene) {
    this.root = new THREE.Group(); this.body = gltf.scene; this.root.add(this.body); scene.add(this.root); this.mix = new THREE.AnimationMixer(this.body); this.acts = {}; this.faces = {}; this.cur = null; this.name = ''; this.bones = {}; this.log = [];
    this.body.traverse(o => { if (o.isBone) this.bones[o.name] = o; if (o.isMesh) { o.frustumCulled = false; const f = m => { const map = m.map || m.emissiveMap; if (map) { map.magFilter = THREE.NearestFilter; map.minFilter = THREE.LinearMipmapLinearFilter; map.colorSpace = THREE.SRGBColorSpace; } return new THREE.MeshLambertMaterial({ name: m.name, map, flatShading: true, vertexColors: !!o.geometry.attributes.color, side: m.side }); }; o.material = Array.isArray(o.material) ? o.material.map(f) : f(o.material); } });
    for (const c of gltf.animations) { const isF = t => t.name.startsWith('face_'); this.acts[c.name] = this.mix.clipAction(new THREE.AnimationClip(c.name, c.duration, c.tracks.filter(t => !isF(t)))); const ft = c.tracks.filter(isF); if (ft.length) this.faces[c.name] = this.mix.clipAction(new THREE.AnimationClip(c.name + '_f', c.duration, ft)); }
  }
  has(n) { return !!this.acts[n]; }
  play(n, { fade = .12, once = false, len = 0, speed = 1, restart = false, at = 0 } = {}) {
    if (!this.acts[n]) return; const same = this.name === n; if (same && !restart) { if (!len) this.speed(speed); return; } const a = this.acts[n], f = this.faces[n], prev = this.cur, pf = this.pf, d = a.getClip().duration, ts = len ? d / len : speed;
    for (const x of [a, f]) if (x) { x.reset(); x.setLoop(once ? THREE.LoopOnce : THREE.LoopRepeat, Infinity); x.clampWhenFinished = once; x.timeScale = ts; x.time = at; x.enabled = true; x.setEffectiveWeight(1); }
    if (pf && pf !== f) pf.stop(); if (f) f.play(); this.pf = f; a.play();
    if (prev && prev !== a) { if (fade) { for (const x of Object.values(this.acts)) if (x !== a && x !== prev && x.isRunning()) x.stop(); prev.crossFadeTo(a, fade, false); } else { for (const x of Object.values(this.acts)) if (x !== a) x.stop(); } }
    this.cur = a; this.name = n; this.log.push(n); if (this.log.length > 300) this.log.shift();
  }
  speed(s) { if (this.cur) this.cur.timeScale = s; if (this.pf) this.pf.timeScale = s; }
  tick(dt) { this.mix.update(dt); }
  bone(n, v) { const b = this.bones[n] || this.bones[n.replace('.', '')]; return b ? b.getWorldPosition(v) : v.copy(this.root.position); }
}
