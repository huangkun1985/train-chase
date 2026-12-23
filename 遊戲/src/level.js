// 關卡產生器：純邏輯，冇 three.js，測試可以直接用
export const LANE = 0.95;
export const KIND = { pole: 'block', trolley: 'block', bag: 'jump', wet: 'jump', steam: 'jump', lowbar: 'slide' };
export function rng(seed) { let a = seed >>> 0; return () => { a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
export const speedAt = t => 7.2 + Math.min(1, t / 50) * 3.3;                 // 米／秒
const pick = (r, a) => a[r() * a.length | 0];
export class Level {
  constructor(seed, tutorial = true) { this.r = rng(seed); this.t = 2.6; this.d = 0; this.n = 0; this.rows = []; this.items = []; this.crates = []; this.lane = 1; this.sinceCrate = 0; this.tutorial = tutorial; this.last = ''; this.lastPow = 'magnet'; this.d = this.dist(2.6); }
  dist(t) { let d = 0; for (let i = 0; i < t * 20; i++) d += speedAt(i / 20) / 20; return d; }
  next() {
    const r = this.r, n = this.n++, t = this.t, hard = Math.min(1, t / 45), J = ['bag', 'wet', 'steam'], K = ['pole', 'trolley']; let L = [null, null, null], hint = null;
    if (this.tutorial && n < 3) { if (n === 0) { L[1] = 'pole'; hint = 'side'; } if (n === 1) { L = ['bag', 'bag', 'bag']; hint = 'jump'; } if (n === 2) { L = ['lowbar', 'lowbar', 'lowbar']; hint = 'slide'; } }
    else {
      const w = [['one', 3 - 2 * hard], ['two', 1.6 + 1.2 * hard], ['mix', .5 + 2 * hard], ['bars', .9], ['jumps', .8]].filter(x => x[0] !== this.last || x[0] === 'two'); let s = r() * w.reduce((a, x) => a + x[1], 0), type = w[0][0]; for (const x of w) { if ((s -= x[1]) <= 0) { type = x[0]; break; } } this.last = type;
      if (type === 'one') { const l = r() < .6 ? this.lane : r() * 3 | 0; L[l] = pick(r, [...K, ...J, 'pole']); }
      if (type === 'two') { const free = r() * 3 | 0; for (let i = 0; i < 3; i++) if (i !== free) L[i] = pick(r, [...K, ...J, 'lowbar']); }
      if (type === 'mix') { const soft = r() * 3 | 0; for (let i = 0; i < 3; i++) L[i] = i === soft ? pick(r, [...J, 'lowbar']) : pick(r, [...K, ...K, ...J]); }
      if (type === 'bars') L = ['lowbar', 'lowbar', 'lowbar'];
      if (type === 'jumps') { const k = pick(r, J); L = [k, k, k]; }
    }
    const d = this.d, row = { d, lanes: L, hint, n };
    // 指引路綫：由上一排嘅線行去最近可以過嘅線（永遠起碼有一條）
    const open = [0, 1, 2].filter(i => !L[i] || KIND[L[i]] !== 'block'); if (!open.length) throw Error('冇路行');
    const free = open.filter(i => !L[i]), near = a => a.slice().sort((x, y) => Math.abs(x - this.lane) - Math.abs(y - this.lane))[0], prev = this.lane; this.lane = free.length && r() < .75 ? near(free) : near(open); row.guide = this.lane; this.rows.push(row);
    const gapT = (this.tutorial && n < 3 ? 2.5 : 1.75 - .55 * hard + r() * .25), v = speedAt(t), len = v * gapT;
    // 收集品：過咗障礙之後沿住指引線排；跳障礙上面排弧形
    const kind = L[this.lane] && KIND[L[this.lane]], it = pick(r, ['tart', 'tart', 'bolo', 'bolo', 'lolly']);
    if (kind === 'jump' && r() < .8) for (let i = -1; i <= 1; i++) this.items.push({ d: d + i * v * .16, lane: this.lane, y: i ? 1.0 : 1.45, k: it });
    const s0 = v * .42, s1 = len - v * .5; this.sinceCrate += gapT;
    if (this.sinceCrate > 8.5 && n > 3) { this.sinceCrate = 0; this.lastPow = this.lastPow === 'magnet' ? 'bolt' : 'magnet'; this.crates.push({ d: d + (s0 + s1) / 2, lane: this.lane, pow: this.lastPow }); }
    else { const c = Math.max(2, Math.floor((s1 - s0) / 1.5) + 1), duck = r() < .12 && n > 3; if (duck) this.items.push({ d: d + (s0 + s1) / 2, lane: this.lane, y: .75, k: 'duck' }); else for (let i = 0; i < c; i++) this.items.push({ d: d + s0 + i * 1.5, lane: this.lane, y: .7, k: it }); }
    this.t += gapT; this.d += len; return row;
  }
}
