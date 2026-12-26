// 実行時の世界：当たり判定、視線、追跡用の距離場、探索状況
import { T, dist } from '../core/util.js';
import { G } from './state.js';

export function blocked(x, y, r, fly = false) {
  const w = G.world,
    x0 = Math.floor((x - r) / 8),
    x1 = Math.floor((x + r) / 8),
    y0 = Math.floor((y - r * 0.6) / 8),
    y1 = Math.floor((y + r * 0.3) / 8);
  for (let j = y0; j <= y1; j++)
    for (let i = x0; i <= x1; i++) {
      const v = w.grid[j * w.GW + i];
      if (v === 2 || (v === 1 && !fly)) return true;
    }
  return false;
}
/** 軸ごとに動かし、壁に沿って滑る。ぶつかったら true */
export function moveBy(e, dx, dy, r = Math.min(e.r, 9), fly = e.fly) {
  let hit = false;
  const n = Math.max(1, Math.ceil(Math.max(Math.abs(dx), Math.abs(dy)) / 5));
  for (let i = 0; i < n; i++) {
    const sx = dx / n,
      sy = dy / n;
    if (sx && !blocked(e.x + sx, e.y, r, fly)) e.x += sx;
    else if (sx) hit = true;
    if (sy && !blocked(e.x, e.y + sy, r, fly)) e.y += sy;
    else if (sy) hit = true;
  }
  return hit;
}
export function los(ax, ay, bx, by) {
  const w = G.world,
    n = Math.ceil(dist(ax, ay, bx, by) / 6);
  for (let i = 1; i < n; i++) {
    const x = ax + ((bx - ax) * i) / n,
      y = ay + ((by - ay) * i) / n;
    if (w.grid[(y >> 3) * w.GW + (x >> 3)] === 2) return false;
  }
  return true;
}
export const wallAt = (x, y) => {
  const w = G.world;
  return w.grid[(y >> 3) * w.GW + (x >> 3)] === 2;
};

// プレイヤーからの歩行距離（8px格子）。敵はこれを下って追いかける
const FR = 44,
  FS = FR * 2 + 1;
const field = { ox: 0, oy: 0, d: new Uint16Array(FS * FS), t: 0 };
const queue = new Int32Array(FS * FS);
export function updateField(px, py) {
  const w = G.world,
    cx = px >> 3,
    cy = py >> 3;
  field.ox = cx - FR;
  field.oy = cy - FR;
  field.d.fill(65535);
  let head = 0,
    tail = 0;
  const s = FR * FS + FR;
  field.d[s] = 0;
  queue[tail++] = s;
  while (head < tail) {
    const c = queue[head++],
      x = c % FS,
      y = (c / FS) | 0,
      nd = field.d[c] + 1;
    for (let k = 0; k < 4; k++) {
      const nx = x + (k === 0 ? 1 : k === 1 ? -1 : 0),
        ny = y + (k === 2 ? 1 : k === 3 ? -1 : 0);
      if (nx < 0 || ny < 0 || nx >= FS || ny >= FS) continue;
      const i = ny * FS + nx;
      if (field.d[i] !== 65535) continue;
      const gx = nx + field.ox,
        gy = ny + field.oy;
      if (gx < 1 || gy < 1 || gx >= w.GW - 1 || gy >= w.GH - 1 || w.grid[gy * w.GW + gx]) continue;
      field.d[i] = nd;
      queue[tail++] = i;
    }
  }
}
export function fieldDir(x, y) {
  const cx = (x >> 3) - field.ox,
    cy = (y >> 3) - field.oy;
  if (cx < 1 || cy < 1 || cx >= FS - 1 || cy >= FS - 1) return null;
  let best = field.d[cy * FS + cx],
    bx = 0,
    by = 0;
  for (let j = -1; j <= 1; j++)
    for (let i = -1; i <= 1; i++) {
      const v = field.d[(cy + j) * FS + cx + i];
      if (v < best && (!(i && j) || (field.d[cy * FS + cx + i] !== 65535 && field.d[(cy + j) * FS + cx] !== 65535))) {
        best = v;
        bx = i;
        by = j;
      }
    }
  if (!bx && !by) return null;
  const l = Math.hypot(bx, by);
  return [bx / l, by / l];
}
/** 周囲を探索済みにする。洞窟では壁の向こうは見えない */
export function reveal(px, py) {
  const w = G.world,
    tx = px >> 4,
    ty = py >> 4,
    dark = w.indoor[ty * w.W + tx] > 0.5,
    r = dark ? 9 : 15;
  let fresh = false;
  for (let y = ty - r; y <= ty + r; y++)
    for (let x = tx - r; x <= tx + r; x++) {
      if (x < 0 || y < 0 || x >= w.W || y >= w.H || (x - tx) ** 2 + (y - ty) ** 2 > r * r) continue;
      const i = y * w.W + x;
      if (G.seen[i]) continue;
      if (dark && !w.solid[i] && !los(px, py, x * T + 8, y * T + 8)) continue;
      if (dark && w.solid[i] && w.wallDist[i] > 2) continue;
      G.seen[i] = 1;
      fresh = true;
    }
  return fresh;
}
