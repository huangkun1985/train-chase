// 關卡公平性：逐個種子用真實速度、轉線同跳滑時間推演，確保每排都有得過，而且趕得切
import { Level, KIND, speedAt } from './src/level.js';
let rows = 0, min = 9, kinds = {}, bad = 0; const SWITCH = .2, BUSY = .66;
for (let s = 1; s <= 5000; s++) {
  const L = new Level(s); let t = 2.6, prev = null, reach = new Set([1]), tt = 0; while (L.t < 66) { const t0 = L.t; const r = L.next(); const gap = L.t - t0; rows++; const open = [0, 1, 2].filter(i => !r.lanes[i] || KIND[r.lanes[i]] !== 'block'); if (!open.length) { bad++; continue; }
    const avail = prev === null ? 2 : prev - BUSY * .5; const nr = new Set(open.filter(i => [...reach].some(j => Math.abs(i - j) * SWITCH <= avail - .12))); if (nr.size !== open.length) bad++; reach = nr; if (prev !== null) min = Math.min(min, prev); prev = gap; r.lanes.forEach(k => k && (kinds[k] = (kinds[k] || 0) + 1)); if (!open.includes(r.guide)) bad++; }
  for (const c of L.crates) for (const r of L.rows) if (Math.abs(c.d - r.d) < 1.2) bad++;
  for (const i of L.items) for (const r of L.rows) if (Math.abs(i.d - r.d) < .8 && r.lanes[i.lane] && KIND[r.lanes[i.lane]] !== 'jump') bad++;
}
console.log({ seeds: 5000, rows, minGap: +min.toFixed(2), kinds, bad }); process.exit(bad ? 1 : 0);
