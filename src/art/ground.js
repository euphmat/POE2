// 地面と岩壁の描画。タイル画像を並べるのではなく、1ドットごとに地形を評価して
// 256px 四方のチャンクに焼き込む。境界がノイズで揺らぐので、継ぎ目のない地形になる。
import { C, INK, u32 } from './palette.js';
import { hash2 } from '../core/util.js';
import { GR, REG } from '../world/propdefs.js';

export const CH = 256;
const FACE = 24; // 岩壁の正面が見える高さ
const PAD = FACE + 8;
const NS = 256;

function noiseTex(cell, seed) {
  const a = new Float32Array(NS * NS),
    m = NS / cell;
  const g = new Float32Array(m * m);
  for (let i = 0; i < g.length; i++) g[i] = hash2(i % m, (i / m) | 0, seed);
  for (let y = 0; y < NS; y++)
    for (let x = 0; x < NS; x++) {
      const gx = x / cell,
        gy = y / cell,
        xi = gx | 0,
        yi = gy | 0;
      let fx = gx - xi,
        fy = gy - yi;
      fx = fx * fx * (3 - 2 * fx);
      fy = fy * fy * (3 - 2 * fy);
      const A = g[(yi % m) * m + (xi % m)],
        B = g[(yi % m) * m + ((xi + 1) % m)];
      const D = g[((yi + 1) % m) * m + (xi % m)],
        E = g[((yi + 1) % m) * m + ((xi + 1) % m)];
      a[y * NS + x] = (A + (B - A) * fx) * (1 - fy) + (D + (E - D) * fx) * fy;
    }
  return a;
}
const N4 = noiseTex(4, 1),
  N8 = noiseTex(8, 2),
  N8b = noiseTex(8, 3),
  N16 = noiseTex(16, 4),
  N32 = noiseTex(32, 5);
const at = (n, x, y) => n[((y & 255) << 8) | (x & 255)];

const ramp = (r) => r.map((c) => u32(c));
const mix = (a, b, t) => {
  const p = (h, i) => parseInt(h.slice(1 + i * 2, 3 + i * 2), 16);
  return (
    '#' +
    [0, 1, 2]
      .map((i) =>
        Math.round(p(a, i) + (p(b, i) - p(a, i)) * t)
          .toString(16)
          .padStart(2, '0'),
      )
      .join('')
  );
};
const blendRamp = (a, b, t) => a.map((c, i) => mix(c, b[Math.min(i, b.length - 1)], t));

// 地域ごとの岩肌
const ROCK = {
  [REG.town]: ramp(C.cliff),
  [REG.field]: ramp(C.cliff),
  0: ramp(C.cliff),
  [REG.mine]: ramp(blendRamp(C.rock, C.cliff, 0.35)),
  [REG.moss]: ramp(blendRamp(C.rock, ['#0f1f22', '#17302f', '#24463f', '#33604f', '#4a7a5e', '#6a9a70'], 0.7)),
  [REG.nest]: ramp(blendRamp(C.rock, ['#1c1230', '#2b1d42', '#432c5c', '#5a4074', '#76598c', '#9a7fae'], 0.6)),
  [REG.oilworks]: ramp(blendRamp(C.rock, ['#1a1410', '#2b2118', '#443423', '#5c4730', '#786044', '#9a805c'], 0.7)),
  [REG.deep]: ramp(blendRamp(C.rock, ['#1d0f14', '#30181d', '#4a2529', '#643536', '#824a44', '#a86656'], 0.65)),
  [REG.arena]: ramp(blendRamp(C.rock, ['#1d0f14', '#30181d', '#4a2529', '#643536', '#824a44', '#a86656'], 0.8)),
};
const lift = (r, f, warm = 0) =>
  r.map(
    (c) =>
      '#' +
      [0, 1, 2]
        .map((i) =>
          Math.min(255, Math.round(parseInt(c.slice(1 + i * 2, 3 + i * 2), 16) * (f + warm * (1 - i))))
            .toString(16)
            .padStart(2, '0'),
        )
        .join(''),
  );
const ASH = ramp(lift(C.ash, 1.2, 0.05)),
  IRON = ramp(C.iron),
  WOOD = ramp(C.wood),
  OIL = ramp(C.oil),
  MOSS = ramp(C.moss),
  BRASS = ramp(C.brass);
const COB = ramp(lift(blendRamp(C.ash, C.cloth, 0.35), 1.3)),
  RUST = ramp(C.rust);
const GRASS = ramp(['#2e2a26', '#4a4434', '#6a6040', '#8a7c4c', '#a8985e']);
const DEEPI = ramp(blendRamp(C.iron, C.rust, 0.28));
const INKU = u32(INK),
  VOID = u32('#0b080f'),
  VOID2 = u32('#141019');
const mul = (c, f) => {
  const r = (c & 255) * f,
    g = ((c >>> 8) & 255) * f,
    b = ((c >>> 16) & 255) * f;
  return ((255 << 24) | (b << 16) | (g << 8) | r) >>> 0;
};

function floorColor(g, reg, x, y) {
  const n4 = at(N4, x, y),
    n8 = at(N8, x, y),
    n16 = at(N16, x, y),
    n32 = at(N32, x, y);
  const h = hash2(x, y, 9);
  switch (g) {
    case GR.cobble: {
      const row = Math.floor(y / 7),
        ox = x + (row & 1) * 5 + ((hash2(row, 0, 3) * 4) | 0),
        col = Math.floor(ox / 11);
      const yy = y - row * 7,
        xx = ox - col * 11,
        s = hash2(col, row, 4);
      if (yy === 0 || xx === 0) return n32 > 0.6 ? COB[1] : COB[0];
      let k = s < 0.2 ? 1 : s < 0.72 ? 2 : 3;
      if ((yy === 1 || xx === 1) && k < 4) k++;
      if (n32 < 0.32) k = Math.max(1, k - 1);
      if (h < 0.03) k = Math.max(0, k - 1);
      return COB[k];
    }
    case GR.plate: {
      const xx = x & 31,
        yy = y & 31,
        s = hash2(x >> 5, y >> 5, 5);
      if (xx === 0 || yy === 0) return IRON[0];
      if (xx === 1 || yy === 1) return IRON[3];
      if ((xx === 4 || xx === 28) && (yy === 4 || yy === 28)) return BRASS[3];
      if ((xx === 5 || xx === 29) && (yy === 5 || yy === 29)) return IRON[0];
      if (s > 0.8 && xx > 7 && xx < 26 && yy > 7 && yy < 26) return yy % 4 < 2 ? IRON[0] : IRON[2];
      if (((x + y) % 8 === 0 && (x >> 2) % 2) || ((x - y) % 8 === 0 && !((x >> 2) % 2))) return IRON[s > 0.4 ? 3 : 2];
      if (n16 > 0.72) return RUST[2];
      return IRON[n32 > 0.5 ? 2 : 1];
    }
    case GR.plank: {
      const row = Math.floor(y / 6),
        yy = y - row * 6,
        seg = Math.floor((x + hash2(row, 1, 2) * 60) / 38);
      const xx = (x + Math.floor(hash2(row, 1, 2) * 60)) % 38,
        s = hash2(seg, row, 6);
      if (yy === 0) return WOOD[0];
      if (xx === 0) return WOOD[0];
      if ((xx === 2 || xx === 36) && yy === 3) return IRON[3];
      const k = 1 + (s > 0.35 ? 1 : 0) + (yy === 1 ? 1 : 0);
      return WOOD[Math.min(4, hash2(x >> 3, y, 7) < 0.18 ? k - 1 : k)];
    }
    case GR.road: {
      let k = 2 + (n8 > 0.5 ? 1 : 0) + (n4 > 0.78 ? 1 : 0) - (n16 < 0.25 ? 1 : 0);
      if (h < 0.025) k = 5;
      else if (h < 0.05) k = 1;
      return ASH[Math.max(1, Math.min(5, k))];
    }
    case GR.grass: {
      const t = hash2(x >> 1, y >> 2, 8);
      if (t < 0.24 && (y & 3) < 3) return GRASS[1 + ((n8 * 3.4) | 0)];
      if (n8 > 0.6) return GRASS[1];
      return ASH[n16 > 0.45 ? 2 : 1];
    }
    case GR.moss: {
      const m = n16 * 0.6 + n8 * 0.4;
      if (m > 0.52) return MOSS[h < 0.035 ? 4 : n4 > 0.62 ? 3 : m > 0.62 ? 2 : 1];
      return ROCK[REG.moss][n8 > 0.55 ? 3 : 2];
    }
    case GR.iron: {
      const cx = x >> 4,
        cy = y >> 4,
        xx = x & 15,
        yy = y & 15,
        s = hash2(cx, cy, 12);
      if (xx === 0 || yy === 0) return DEEPI[0];
      if (s < 0.2) return (xx + yy) % 4 < 2 ? DEEPI[0] : DEEPI[1];
      if (s < 0.27) return yy % 3 === 0 ? INKU : DEEPI[2];
      if ((xx === 2 || xx === 13) && (yy === 2 || yy === 13)) return DEEPI[3];
      if (n16 > 0.7) return RUST[1];
      return DEEPI[yy === 1 || xx === 1 ? 3 : n32 > 0.45 ? 2 : 1];
    }
    case GR.oil: {
      const s = Math.sin(x * 0.07 + n32 * 9 + y * 0.16);
      if (s > 0.86) return OIL[4];
      if (s > 0.62) return OIL[3];
      return OIL[n16 > 0.5 ? 1 : 0];
    }
    case GR.sludge: {
      const rk = ROCK[REG.oilworks];
      if (n32 * 0.6 + n16 * 0.4 > 0.62) return OIL[n8 > 0.6 ? 3 : 2];
      if (h < 0.02) return rk[4];
      return rk[1 + (n8 > 0.42 ? 1 : 0) + (n4 > 0.75 ? 1 : 0)];
    }
    case GR.web:
    case GR.rock: {
      const rk = ROCK[reg] || ROCK[REG.mine];
      const c = (n8 > 0.42 && Math.abs(at(N32, x + 90, y) - 0.5) < 0.008) || (n32 > 0.62 && Math.abs(at(N16, x, y + 70) - 0.5) < 0.014);
      if (c) return rk[0];
      let k = 1 + (n8 > 0.4 ? 1 : 0) + (n16 > 0.66 ? 1 : 0);
      if (h < 0.018) k = 4;
      else if (h < 0.05) k--;
      return rk[Math.max(0, k)];
    }
    default: {
      // 灰の大地
      let k = 1 + (n8 > 0.38 ? 1 : 0) + (n16 * 0.6 + n32 * 0.4 > 0.58 ? 1 : 0);
      if (h < 0.014) k = 5;
      else if (h < 0.05) k--;
      if (n32 > 0.6 && n8 > 0.35 && Math.abs(at(N16, x + 31, y + 77) - 0.5) < 0.016) k = 0;
      return ASH[Math.max(0, k)];
    }
  }
}

/** 岩壁に最も近い床の地域と、床までの距離を全タイルぶん求める */
export function prepareWalls(w) {
  const n = w.W * w.H,
    near = new Uint8Array(n),
    wd = new Uint8Array(n).fill(255);
  let q = [];
  for (let i = 0; i < n; i++)
    if (!w.solid[i]) {
      near[i] = w.region[i];
      wd[i] = 0;
      q.push(i);
    }
  while (q.length) {
    const next = [];
    for (const i of q) {
      const x = i % w.W;
      for (const [d, ok] of [
        [1, x < w.W - 1],
        [-1, x > 0],
        [w.W, i + w.W < n],
        [-w.W, i >= w.W],
      ])
        if (ok && wd[i + d] === 255) {
          wd[i + d] = wd[i] + 1;
          near[i + d] = near[i];
          next.push(i + d);
        }
    }
    q = next;
  }
  w.nearReg = near;
  w.wallDist = wd;
}

const wallBuf = new Uint8Array((CH + PAD * 2) * (CH + PAD * 2));
export function renderChunk(w, cx, cy) {
  const x0 = cx * CH,
    y0 = cy * CH,
    bw = CH + PAD * 2;
  const tile = (px, py) => {
    const tx = px >> 4,
      ty = py >> 4;
    return tx < 0 || ty < 0 || tx >= w.W || ty >= w.H ? -1 : ty * w.W + tx;
  };
  // 壁マスク（ノイズで縁を崩す）
  for (let y = 0; y < bw; y++)
    for (let x = 0; x < bw; x++) {
      const px = x0 + x - PAD,
        py = y0 + y - PAD;
      const jx = Math.round((at(N8, px, py) - 0.5) * 9),
        jy = Math.round((at(N8b, px, py) - 0.5) * 7);
      const i = tile(px + jx, py + jy);
      wallBuf[y * bw + x] = i < 0 || w.solid[i] ? 1 : 0;
    }
  const img = new ImageData(CH, CH),
    out = new Uint32Array(img.data.buffer);
  for (let x = 0; x < CH; x++) {
    const bx = x + PAD;
    // 下から上へ走査して、床までの距離 d を得る
    let d = 999;
    for (let y = CH + PAD - 1; y >= 0; y--) {
      const b = (y + PAD) * bw + bx,
        wall = wallBuf[b];
      if (!wall) d = 0;
      else d++;
      if (y >= CH) continue;
      const px = x0 + x,
        py = y0 + y,
        o = y * CH + x;
      if (wall) {
        const ti = tile(px, py);
        const reg = ti < 0 ? 0 : w.nearReg[ti];
        const rk = ROCK[reg] || ROCK[0];
        if (d <= FACE) {
          // 正面の岩肌：縦の割れ目と水平の地層
          const col = at(N8, px, (py >> 2) + 40),
            str = at(N16, px >> 1, py * 2);
          let k = 2 + (col > 0.62 ? 1 : 0) - (col < 0.3 ? 1 : 0) + (str > 0.66 ? 1 : 0);
          if (d <= 2) k = 0;
          else if (d <= 5) k--;
          if (d >= FACE - 1) k = 5;
          else if (d >= FACE - 3) k = Math.max(k + 1, 3);
          if (!wallBuf[b - 1] || !wallBuf[b + 1]) k = 0;
          out[o] = rk[Math.max(0, Math.min(5, k))];
        } else {
          const wd = ti < 0 ? 9 : w.wallDist[ti];
          const nz = at(N16, px, py) * 0.6 + at(N4, px, py) * 0.4;
          let k = (reg <= REG.field ? 3 : 1) - (wd >> 1) + (nz > 0.6 ? 1 : 0) - (nz < 0.32 ? 1 : 0);
          if (!wallBuf[b - bw] || !wallBuf[b - 1] || !wallBuf[b + 1]) k = reg <= REG.field ? 4 : 3;
          out[o] = k < 0 ? (k < -2 ? VOID : VOID2) : rk[Math.min(5, k)];
        }
        continue;
      }
      const jx = Math.round((at(N8b, px, py) - 0.5) * 12),
        jy = Math.round((at(N16, px + 40, py) - 0.5) * 12);
      let ti = tile(px + jx, py + jy);
      const base = tile(px, py);
      if (ti < 0 || w.solid[ti]) ti = base < 0 ? 0 : base;
      let g = w.ground[ti];
      const real = base < 0 ? 0 : w.ground[base];
      if (g === GR.plate || real === GR.plate || real === GR.plank || g === GR.plank) {
        g = real;
      }
      let c = floorColor(g, w.solid[ti] ? w.nearReg[ti] : w.region[ti], px, py);
      if (g === GR.chasm) {
        // 谷：縁から崖が落ち込み、霧に沈む
        let up = 0;
        while (up < 40) {
          const u = tile(px + jx, py + jy - up);
          if (u < 0 || w.ground[u] !== GR.chasm || w.solid[u]) break;
          up++;
        }
        const rk = ROCK[REG.field],
          col = at(N8, px, py >> 2);
        if (up < 3) c = rk[4];
        else if (up < 34) c = mul(rk[1 + (col > 0.5 ? 1 : 0)], 1 - up / 44);
        else c = VOID2;
      } else if (g === GR.oil) {
        const u = tile(px + jx, py + jy - 3);
        if (u >= 0 && w.ground[u] !== GR.oil) c = OIL[4];
      }
      // 壁ぎわの影
      let sh = 1;
      if (wallBuf[b - bw] || wallBuf[b - bw * 2]) sh = 0.45;
      else if (wallBuf[b - bw * 5]) sh = 0.62;
      else if (wallBuf[b - bw * 8] || wallBuf[b - 3]) sh = 0.8;
      out[o] = sh < 1 ? mul(c, sh) : c;
    }
  }
  const cv = document.createElement('canvas');
  cv.width = cv.height = CH;
  const ctx = cv.getContext('2d');
  ctx.putImageData(img, 0, 0);
  for (const dc of w.decals) {
    if (dc.x + 16 < x0 || dc.y + 16 < y0 || dc.x > x0 + CH || dc.y > y0 + CH) continue;
    drawRail(ctx, dc.x - x0, dc.y - y0);
  }
  return cv;
}
function drawRail(c, x, y) {
  for (let i = 0; i < 2; i++) {
    c.fillStyle = C.wood[0];
    c.fillRect(x + i * 8, y - 2, 5, 18);
    c.fillStyle = C.wood[2];
    c.fillRect(x + i * 8, y - 2, 4, 16);
  }
  for (const dy of [2, 10]) {
    c.fillStyle = INK;
    c.fillRect(x, y + dy + 2, 16, 1);
    c.fillStyle = C.iron[2];
    c.fillRect(x, y + dy, 16, 2);
    c.fillStyle = C.iron[4];
    c.fillRect(x, y + dy, 16, 1);
  }
}
