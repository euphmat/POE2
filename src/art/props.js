// 建物・置物のドット絵。すべて関数で描き、種類と変種ごとに一度だけ焼く
import { Px } from './px.js';
import { C, INK } from './palette.js';
import { RNG, hash2, TAU } from '../core/util.js';

// ---- 部品 ----------------------------------------------------------------
function brick(p, x, y, w, h, r, seed = 1) {
  p.rect(x, y, w, h, r[1]);
  for (let j = 0; j < h; j++)
    for (let i = 0; i < w; i++) {
      const row = (j / 4) | 0,
        col = ((i + (row & 1) * 4) / 8) | 0;
      if (j % 4 === 3 || (i + (row & 1) * 4) % 8 === 7) {
        p.set(x + i, y + j, r[0]);
        continue;
      }
      const s = hash2(col, row, seed);
      p.set(x + i, y + j, r[s < 0.25 ? 1 : s < 0.8 ? 2 : 3]);
      if (j % 4 === 0 && s > 0.5) p.set(x + i, y + j, r[3]);
    }
}
function planks(p, x, y, w, h, r, seed = 1) {
  for (let i = 0; i < w; i++)
    for (let j = 0; j < h; j++) {
      const col = (i / 5) | 0,
        s = hash2(col, 3, seed);
      let k = i % 5 === 0 ? 0 : 1 + (s > 0.4 ? 1 : 0) + (i % 5 === 1 ? 1 : 0);
      if (hash2(i, j >> 2, seed + 4) < 0.08) k = Math.max(0, k - 1);
      p.set(x + i, y + j, r[Math.min(r.length - 1, k)]);
    }
}
/** 波板のトタン屋根。ところどころ錆びて継ぎ当てがある */
function tin(p, x, y, w, h, r, seed = 1, skew = 0) {
  for (let j = 0; j < h; j++) {
    const s = Math.round(skew * (1 - j / h));
    for (let i = s; i < w - s; i++) {
      const sheet = (((i - s) / 14) | 0) + ((j / 13) | 0) * 7,
        hv = hash2(sheet, seed, 2);
      const rr = hv < 0.2 ? C.rust : r;
      let k = [3, 2, 1, 2][i & 3];
      if (j % 13 === 12) k = 0;
      if (j < 2) k = 4;
      if (j > h * 0.7 && k > 1) k--;
      if (hash2(x + i, y + j, seed + 3) < 0.04) k = Math.max(0, k - 1);
      p.set(x + i, y + j, rr[Math.min(rr.length - 1, k)]);
    }
  }
}
function windowLit(p, x, y, w, h, lit = true) {
  p.rect(x - 1, y - 1, w + 2, h + 2, C.brass[1]);
  p.rect(x - 1, y - 1, w + 2, 1, C.brass[3]);
  for (let j = 0; j < h; j++)
    for (let i = 0; i < w; i++) p.set(x + i, y + j, lit ? (j < h / 2 ? '#ffe28c' : '#ff9d42') : C.navy[1 + ((i + j) % 2)]);
  p.rect(x + (w >> 1), y, 1, h, C.brass[1]);
  if (h > 5) p.rect(x, y + (h >> 1), w, 1, C.brass[1]);
}
function door(p, x, y, w, h, r = C.wood) {
  p.rect(x - 1, y - 1, w + 2, h + 1, C.iron[1]);
  planks(p, x, y, w, h, r, 9);
  p.rect(x, y + 3, w, 1, C.iron[3]);
  p.rect(x, y + h - 4, w, 1, C.iron[3]);
  p.set(x + w - 3, y + (h >> 1), C.brass[4]);
}
function chimney(p, x, y, w, h, r = C.iron) {
  p.cylV(x, y, w, h, r);
  p.rect(x - 1, y, w + 2, 2, r[1]);
  p.rect(x - 1, y, w + 2, 1, r[Math.min(4, r.length - 1)]);
  p.rect(x + 1, y, w - 2, 1, INK);
  p.rect(x, y + 5, w, 1, r[0]);
}
function gauge(p, cx, cy, r, ang = -0.8) {
  p.ell(cx, cy, r, r, C.brass[2]);
  p.ell(cx, cy, r - 1, r - 1, C.cream[4]);
  p.line(cx - 0.5, cy - 0.5, cx + Math.cos(ang) * (r - 2), cy + Math.sin(ang) * (r - 2), C.red[3]);
}
function pipeH(p, x, y, w, r = C.copper) {
  p.cylH(x, y, w, 4, r);
  for (let i = 6; i < w; i += 14) {
    p.rect(x + i, y - 1, 3, 6, r[1]);
    p.rect(x + i, y - 1, 2, 3, r[3]);
  }
}
function pipeV(p, x, y, h, r = C.copper) {
  p.cylV(x, y, 4, h, r);
  for (let j = 5; j < h; j += 13) {
    p.rect(x - 1, y + j, 6, 3, r[1]);
    p.rect(x - 1, y + j, 4, 1, r[4]);
  }
}
function flame(p, cx, by, w, h, f) {
  for (let i = -w; i <= w; i++) {
    const n = Math.sin(i * 1.7 + f * 2.1) * 0.25 + Math.sin(i * 0.9 - f * 1.3) * 0.2;
    const hh = h * (1 - (i / (w + 1)) ** 2) * (0.75 + n);
    for (let j = 0; j < hh; j++) {
      const u = j / h + (Math.abs(i) / (w + 1)) * 0.5;
      p.set(cx + i, by - j, C.ember[u < 0.25 ? 4 : u < 0.5 ? 3 : u < 0.8 ? 2 : 1]);
    }
  }
}
function house(p, x, base, w, o) {
  const { wallH = 26, roofH = 30, roof = C.patina, wall = 'brick', wr = C.rust, seed = 1 } = o;
  const wy = base - wallH;
  if (wall === 'brick') brick(p, x, wy, w, wallH, wr, seed);
  else planks(p, x, wy, w, wallH, wr, seed);
  p.rect(x, base - 3, w, 3, C.iron[1]);
  p.rect(x, base - 3, w, 1, C.iron[2]);
  p.rect(x, wy, 3, wallH, C.wood[1]);
  p.rect(x + w - 3, wy, 3, wallH, C.wood[1]);
  p.rect(x, wy, 1, wallH, C.wood[3]);
  tin(p, x - 5, wy - roofH + 4, w + 10, roofH, roof, seed, 6);
  p.rect(x - 5, wy + 4, w + 10, 2, roof[0]);
  p.rect(x - 4, wy + 6, w + 8, 1, INK);
  p.rect(x + 2, wy - roofH + 3, w - 4, 2, C.brass[2]);
  p.rect(x + 2, wy - roofH + 3, w - 4, 1, C.brass[4]);
}

const sp = (w, h, ax, ay, draw, o = {}) => {
  const p = new Px(w, h);
  draw(p);
  if (o.outline !== false) p.outline(o.ink || INK);
  return { cv: p, ax, ay };
};

// ---- 個別の絵。引数は (変種, フレーム, 状態) --------------------------------
export const ART = {
  boiler: (v, f, warm) =>
    sp(132, 158, 66, 154, (p) => {
      // 台座
      brick(p, 14, 128, 104, 26, C.cloth, 5);
      p.rect(12, 126, 108, 3, C.iron[3]);
      p.rect(12, 128, 108, 1, C.iron[1]);
      // 脇の補助タンクと煙突
      chimney(p, 24, 22, 11, 90, C.iron);
      chimney(p, 97, 12, 13, 100, C.iron);
      p.cylV(14, 78, 24, 48, C.patina);
      p.ball(26, 78, 12, 8, C.patina);
      p.cylV(94, 72, 26, 54, C.brass);
      p.ball(107, 72, 13, 9, C.brass);
      for (const y of [92, 112]) {
        p.rect(14, y, 24, 2, C.patina[0]);
        p.rect(94, y - 2, 26, 2, C.brass[0]);
      }
      // 本体のドーム
      p.cylV(36, 52, 60, 76, C.copper);
      p.ball(66, 53, 30, 24, C.copper, { d: 0.9 });
      p.rect(60, 22, 12, 10, C.brass[2]);
      p.rect(58, 20, 16, 4, C.brass[3]);
      p.rect(58, 23, 16, 1, C.brass[1]);
      p.rect(63, 14, 6, 7, C.iron[3]);
      for (const y of [54, 78, 102]) {
        p.rect(35, y, 62, 4, C.brass[2]);
        p.rect(35, y, 62, 1, C.brass[4]);
        p.rect(35, y + 3, 62, 1, C.brass[0]);
        for (let i = 38; i < 96; i += 6) p.set(i, y + 1, C.brass[0]);
      }
      p.speckle(36, 58, 60, 68, C.copper[1], 0.03, 3);
      // 炉口
      p.ell(66, 122, 19, 19, C.iron[1]);
      p.ell(66, 122, 17, 17, C.iron[3]);
      p.ell(66, 123, 14, 14, warm ? '#3a0c10' : '#150d14');
      p.rect(46, 128, 40, 26, null);
      brick(p, 46, 128, 40, 26, C.cloth, 8);
      p.rect(46, 127, 40, 3, C.iron[2]);
      p.rect(46, 127, 40, 1, C.iron[4]);
      if (warm) flame(p, 66, 126, 11, 17, f);
      else flame(p, 66, 126, 6, 5, f);
      for (let i = 55; i <= 78; i += 5) p.rect(i, 112, 1, 15, C.iron[1]);
      gauge(p, 50, 92, 7, warm ? 0.2 : -2.6);
      gauge(p, 82, 92, 7, warm ? -0.3 : -2.9);
      // 歯車
      p.gear(25, 60, 15, 10, C.brass, (f * TAU) / 40, { spokes: 5, hole: 0.22 });
      p.gear(43, 46, 9, 7, C.iron, (-f * TAU) / 28 + 0.2, { hole: 0.3 });
      pipeH(p, 96, 60, 22);
      pipeV(p, 114, 60, 30);
      pipeH(p, 8, 108, 12, C.brass);
      // 階段
      for (let i = 0; i < 5; i++) {
        p.rect(56 - i, 134 + i * 4, 20 + i * 2, 4, C.iron[2]);
        p.rect(56 - i, 134 + i * 4, 20 + i * 2, 1, C.iron[4]);
      }
    }),
  forge: (v, f) =>
    sp(136, 104, 68, 100, (p) => {
      house(p, 10, 98, 62, { roof: C.iron, wr: C.cloth, seed: 3, wallH: 30, roofH: 34 });
      // 開いた作業場
      p.rect(72, 62, 56, 36, '#1a121a');
      brick(p, 72, 60, 56, 14, C.cloth, 4);
      p.rect(72, 60, 3, 38, C.wood[2]);
      p.rect(125, 60, 3, 38, C.wood[2]);
      p.rect(125, 60, 1, 38, C.wood[3]);
      tin(p, 68, 40, 64, 24, C.rust, 5, 5);
      p.rect(68, 63, 64, 2, C.rust[0]);
      chimney(p, 104, 8, 13, 40, C.iron);
      chimney(p, 20, 18, 8, 22, C.copper);
      brick(p, 88, 74, 32, 24, C.rust, 6);
      p.ell(104, 88, 11, 10, INK);
      flame(p, 104, 95, 8, 13, f);
      p.rect(88, 95, 32, 3, C.iron[2]);
      p.rect(88, 95, 32, 1, C.iron[4]);
      door(p, 34, 78, 14, 20);
      windowLit(p, 16, 76, 11, 9);
      windowLit(p, 54, 76, 11, 9);
      p.gear(41, 56, 10, 8, C.brass, f * 0.12, { spokes: 4, hole: 0.2 });
      // 掛けられた工具
      p.line(76, 70, 76, 80, C.wood[3]);
      p.rect(74, 80, 5, 4, C.iron[3]);
      p.line(82, 70, 82, 84, C.iron[4]);
    }),
  lab: (v, f) =>
    sp(120, 108, 60, 104, (p) => {
      house(p, 12, 102, 72, { roof: C.violet, wr: C.wood, wall: 'plank', seed: 7, wallH: 32, roofH: 32 });
      door(p, 40, 81, 14, 21, C.patina);
      windowLit(p, 19, 80, 14, 11);
      windowLit(p, 62, 80, 14, 11);
      p.rect(19, 86, 14, 2, C.wood[2]);
      p.rect(21, 82, 3, 4, C.acid[3]);
      p.rect(26, 83, 3, 3, C.aether[3]);
      p.rect(64, 82, 3, 5, C.violet[4]);
      p.rect(70, 83, 3, 4, C.red[3]);
      // 巨大なフラスコ
      p.cylV(88, 54, 9, 16, C.navy);
      p.ball(92, 84, 15, 16, C.navy);
      p.rect(84, 52, 17, 3, C.brass[3]);
      p.rect(84, 54, 17, 1, C.brass[1]);
      for (let j = 80; j < 98; j++)
        for (let i = 78; i < 107; i++) {
          const q = Math.hypot(i + 0.5 - 92, j + 0.5 - 84);
          if (q < 13) p.set(i, j, C.aether[j < 82 ? 4 : hash2(i, j + f, 4) < 0.07 ? 4 : q < 8 ? 3 : 2]);
        }
      p.rect(86, 76, 2, 9, '#eafcff');
      p.rect(78, 98, 29, 5, C.iron[2]);
      p.rect(78, 98, 29, 1, C.iron[4]);
      pipeH(p, 66, 44, 24, C.brass);
      pipeV(p, 90, 44, 10, C.brass);
      chimney(p, 22, 16, 9, 34, C.copper);
      chimney(p, 34, 24, 6, 24, C.iron);
      p.gear(58, 60, 7, 7, C.brass, f * 0.15);
    }),
  shop: (v, f) =>
    sp(116, 88, 58, 84, (p) => {
      // 荷馬車を改造した露店
      p.rect(12, 44, 92, 34, C.wood[1]);
      planks(p, 12, 50, 92, 26, C.wood, 4);
      p.rect(12, 48, 92, 3, C.wood[4]);
      p.gear(26, 76, 9, 12, C.iron, 0, { spokes: 6, hole: 0.2 });
      p.gear(90, 76, 9, 12, C.iron, 0, { spokes: 6, hole: 0.2 });
      p.rect(14, 22, 3, 30, C.brass[2]);
      p.rect(99, 22, 3, 30, C.brass[2]);
      p.rect(17, 30, 82, 18, '#22161c');
      const goods = [C.acid, C.aether, C.red, C.brass, C.violet, C.patina, C.ember];
      for (let i = 0; i < 9; i++) {
        const g = goods[i % 7];
        p.ball(23 + i * 9, 42, 3, 4, g);
        p.rect(22 + i * 9, 36, 2, 3, C.brass[3]);
      }
      p.rect(17, 46, 82, 2, C.wood[3]);
      for (let i = 0; i < 100; i++)
        for (let j = 0; j < 18; j++) {
          const s = ((i / 10) | 0) % 2;
          if (j < 14 + (i % 10 > 2 && i % 10 < 8 ? 3 : 0)) p.set(8 + i, 10 + j, (s ? C.cream : C.red)[j < 2 ? 4 : j < 9 ? 3 : 2]);
        }
      p.rect(8, 10, 100, 1, C.cream[4]);
      p.rect(48, 56, 20, 12, C.brass[2]);
      p.rect(49, 57, 18, 10, C.wood[0]);
      p.gear(58, 62, 5, 7, C.brass, f * 0.1);
    }),
  station: (v, f) =>
    sp(150, 92, 75, 88, (p) => {
      brick(p, 14, 52, 122, 34, C.rust, 11);
      p.rect(14, 83, 122, 4, C.iron[1]);
      p.rect(12, 50, 126, 3, C.cream[2]);
      tin(p, 4, 20, 142, 32, C.navy, 9, 8);
      p.rect(4, 50, 142, 2, C.navy[0]);
      p.rect(12, 18, 126, 2, C.brass[3]);
      for (const x of [22, 44, 92, 114]) windowLit(p, x, 60, 13, 12);
      door(p, 68, 64, 14, 20, C.patina);
      // 時計
      p.rect(60, 4, 30, 32, C.wood[1]);
      p.rect(60, 4, 30, 2, C.brass[3]);
      p.ell(75, 20, 12, 12, C.brass[2]);
      p.ell(75, 20, 10, 10, C.cream[4]);
      p.line(75, 20, 75, 12, INK);
      p.line(75, 20, 80, 23, INK);
      for (let a = 0; a < 12; a++) p.set(75 + Math.cos((a / 12) * TAU) * 8.4, 20 + Math.sin((a / 12) * TAU) * 8.4, C.wood[1]);
      for (const x of [10, 138]) {
        p.rect(x, 50, 3, 37, C.iron[2]);
        p.rect(x, 50, 1, 37, C.iron[4]);
      }
    }),
  houseA: (v) =>
    sp(96, 84, 48, 80, (p) => {
      const roofs = [C.patina, C.copper, C.navy, C.iron];
      house(p, 12, 78, 72, { roof: roofs[v % 4], wr: v % 2 ? C.cloth : C.rust, seed: v + 1, wallH: 28, roofH: 32 });
      door(p, 24, 59, 12, 19);
      windowLit(p, 46, 58, 12, 10);
      windowLit(p, 66, 58, 11, 10, v % 3 !== 0);
      chimney(p, 66, 6, 8, 26, C.iron);
      pipeV(p, 78, 34, 40, C.copper);
    }),
  houseB: (v) =>
    sp(82, 94, 41, 90, (p) => {
      // 二階建て
      house(p, 11, 88, 60, { roof: C.wood, wr: C.cloth, seed: v + 4, wallH: 24, roofH: 14 });
      house(p, 15, 62, 52, { roof: v % 2 ? C.copper : C.patina, wr: C.wood, wall: 'plank', seed: v + 2, wallH: 20, roofH: 26 });
      door(p, 34, 70, 12, 18);
      windowLit(p, 17, 70, 11, 9);
      windowLit(p, 53, 70, 11, 9, v % 2 === 0);
      windowLit(p, 22, 47, 10, 9);
      windowLit(p, 47, 47, 10, 9);
      chimney(p, 52, 4, 7, 22, C.iron);
      pipeH(p, 60, 66, 12);
    }),
  houseC: (v) =>
    sp(108, 92, 54, 88, (p) => {
      // 半円の車庫と母屋
      house(p, 48, 86, 50, { roof: v % 2 ? C.rust : C.patina, wr: C.cloth, seed: v + 6, wallH: 28, roofH: 30 });
      for (let j = 0; j < 46; j++) {
        const hw = j < 26 ? Math.sqrt(1 - ((26 - j) / 26) ** 2) * 24 : 24;
        for (let i = -hw; i < hw; i++) p.set(30 + i, 40 + j, C.iron[(i + 60) % 7 === 0 ? 1 : i < -hw * 0.5 ? 3 : i > hw * 0.6 ? 1 : 2]);
      }
      p.ell(30, 68, 15, 16, INK);
      p.rect(15, 68, 30, 18, null);
      planks(p, 15, 66, 30, 20, C.wood, 3);
      p.rect(15, 66, 30, 1, C.iron[3]);
      p.rect(29, 60, 2, 26, INK);
      windowLit(p, 78, 65, 11, 10);
      door(p, 60, 68, 12, 18);
      p.gear(30, 50, 7, 8, C.brass, v);
      chimney(p, 84, 10, 8, 28, C.copper);
      chimney(p, 74, 18, 5, 20, C.iron);
    }),
  lamp: () =>
    sp(18, 46, 9, 43, (p) => {
      p.rect(8, 12, 2, 30, C.iron[2]);
      p.rect(8, 12, 1, 30, C.iron[3]);
      p.rect(5, 40, 8, 3, C.iron[1]);
      p.rect(5, 40, 8, 1, C.iron[3]);
      p.rect(6, 26, 6, 1, C.brass[3]);
      p.rect(5, 2, 8, 2, C.brass[2]);
      p.rect(6, 1, 6, 1, C.brass[4]);
      p.rect(5, 4, 8, 8, C.ember[3]);
      p.rect(6, 5, 6, 6, C.ember[4]);
      p.rect(8, 5, 2, 5, '#fffbe0');
      p.rect(4, 12, 10, 1, C.brass[2]);
    }),
  gatepost: () =>
    sp(26, 64, 13, 61, (p) => {
      brick(p, 4, 18, 18, 43, C.cloth, 3);
      p.rect(2, 15, 22, 4, C.iron[3]);
      p.rect(2, 18, 22, 1, C.iron[1]);
      p.rect(3, 57, 20, 4, C.iron[1]);
      p.rect(8, 2, 10, 13, C.brass[2]);
      p.rect(9, 4, 8, 9, C.ember[4]);
      p.rect(12, 4, 2, 9, '#fffbe0');
      p.rect(7, 1, 12, 2, C.brass[4]);
      p.rect(6, 30, 14, 2, C.rust[3]);
    }),
  wallV: (v) =>
    sp(24, 72, 12, 70, (p) => {
      // 継ぎはぎの鉄板の壁
      for (let j = 0; j < 68; j++)
        for (let i = 0; i < 16; i++) {
          const s = hash2((j / 16) | 0, v, 2),
            r = s < 0.3 ? C.rust : s < 0.6 ? C.iron : C.patina;
          p.set(4 + i, 2 + j, r[j % 16 === 0 ? 3 : j % 16 === 15 ? 0 : i < 2 ? 3 : i > 13 ? 0 : 1 + (hash2(i, j, v) > 0.85 ? 1 : 0)]);
        }
      for (let j = 4; j < 68; j += 16) {
        p.set(6, 2 + j, C.iron[4]);
        p.set(17, 2 + j, C.iron[4]);
      }
      p.rect(3, 0, 18, 3, C.iron[3]);
      p.rect(3, 2, 18, 1, C.iron[1]);
      if (v % 3 === 0) for (let i = 0; i < 3; i++) p.line(5 + i * 5, 0, 7 + i * 5, 0, C.iron[5]);
    }),
  crate: (v) => sp(20, 20, 10, 18, (p) => crate(p, 2, 3, 16, v)),
  crates: (v) =>
    sp(38, 34, 19, 32, (p) => {
      crate(p, 2, 16, 16, v);
      crate(p, 19, 17, 15, v + 1);
      crate(p, 10, 2, 15, v + 2);
    }),
  barrel: (v) => sp(16, 20, 8, 18, (p) => barrel(p, 2, 2, v % 3 === 0 ? C.patina : C.wood)),
  boombarrel: () =>
    sp(16, 20, 8, 18, (p) => {
      barrel(p, 2, 2, C.red);
      p.rect(5, 8, 6, 5, C.brass[3]);
      p.set(7, 9, INK);
      p.set(8, 9, INK);
      p.set(7, 10, INK);
      p.set(8, 10, INK);
      p.set(7, 12, INK);
    }),
  bench: () =>
    sp(30, 16, 15, 14, (p) => {
      p.rect(2, 4, 26, 3, C.wood[3]);
      p.rect(2, 4, 26, 1, C.wood[4]);
      p.rect(2, 8, 26, 3, C.wood[2]);
      p.rect(4, 10, 2, 4, C.iron[2]);
      p.rect(24, 10, 2, 4, C.iron[2]);
    }),
  anvil: () =>
    sp(26, 20, 13, 18, (p) => {
      p.box(3, 4, 20, 5, C.iron, { m: 3 });
      p.rect(1, 5, 3, 2, C.iron[3]);
      p.rect(8, 9, 10, 4, C.iron[2]);
      p.rect(6, 13, 14, 5, C.wood[2]);
      p.rect(6, 13, 14, 1, C.wood[4]);
      p.rect(12, 3, 6, 1, C.ember[3]);
    }),
  stash: () =>
    sp(34, 28, 17, 26, (p) => {
      p.box(3, 10, 28, 15, C.wood, { m: 2 });
      p.cylH(3, 3, 28, 9, C.wood);
      for (const x of [6, 25]) {
        p.rect(x, 3, 3, 22, C.brass[2]);
        p.rect(x, 3, 1, 22, C.brass[4]);
      }
      p.rect(3, 11, 28, 2, C.brass[1]);
      p.rect(14, 10, 6, 6, C.brass[3]);
      p.rect(16, 12, 2, 3, INK);
    }),
  sign: () =>
    sp(28, 30, 14, 28, (p) => {
      p.rect(13, 8, 3, 20, C.wood[2]);
      p.rect(13, 8, 1, 20, C.wood[4]);
      p.box(2, 4, 24, 9, C.wood, { m: 3 });
      p.rect(5, 7, 14, 1, C.wood[0]);
      p.rect(5, 9, 10, 1, C.wood[0]);
      p.poly(
        [
          [24, 3],
          [28, 8],
          [24, 13],
        ],
        C.wood[3],
      );
    }),
  waypoint: (v, f, on) =>
    sp(38, 50, 19, 46, (p) => {
      p.ell(19, 40, 16, 6, C.iron[1]);
      p.ell(19, 38, 16, 6, C.iron[3]);
      p.ell(19, 38, 13, 4.5, C.iron[1]);
      p.ell(19, 38, 10, 3.2, on ? C.aether[3] : C.iron[2]);
      p.cylV(5, 10, 5, 28, C.brass);
      p.cylV(28, 10, 5, 28, C.brass);
      p.rect(4, 8, 7, 3, C.brass[3]);
      p.rect(27, 8, 7, 3, C.brass[3]);
      p.cylH(5, 4, 28, 5, C.copper);
      p.ball(19, 6, 5, 5, C.brass);
      if (on) {
        p.ell(19, 22, 6, 9, C.aether[2]);
        p.ell(19, 22, 4, 7, C.aether[3]);
        p.rect(18, 17 + (f % 3), 2, 7, C.aether[4]);
      } else p.line(19, 12, 19, 20, C.iron[3]);
    }),
  loco: (v, f) =>
    sp(148, 78, 74, 72, (p) => {
      // 脱線した機関車（少し傾いている）
      p.rect(12, 56, 120, 6, C.iron[1]);
      p.rect(12, 56, 120, 1, C.iron[3]);
      p.cylH(16, 24, 72, 32, C.iron);
      for (const x of [28, 50, 72]) {
        p.rect(x, 23, 4, 34, C.brass[2]);
        p.rect(x, 23, 1, 34, C.brass[4]);
      }
      p.ell(16, 40, 9, 16, C.iron[2]);
      p.ell(15, 40, 7, 13, C.iron[1]);
      p.ell(15, 40, 3, 5, C.ember[2]);
      chimney(p, 26, 4, 10, 22, C.iron);
      p.rect(23, 3, 16, 4, C.iron[3]);
      p.ball(62, 24, 8, 7, C.brass);
      p.rect(60, 14, 4, 5, C.brass[3]);
      p.box(88, 12, 38, 46, C.red, { m: 2 });
      tin(p, 84, 6, 46, 9, C.iron, 3);
      windowLit(p, 95, 22, 10, 12, false);
      windowLit(p, 110, 22, 10, 12, false);
      p.rect(88, 40, 38, 2, C.brass[3]);
      for (const [x, r] of [
        [30, 10],
        [52, 10],
        [76, 11],
        [104, 9],
        [120, 9],
      ])
        p.gear(x, 62, r, 14, C.iron, 0.2, { spokes: 6, hole: 0.22 });
      p.rect(28, 60, 52, 3, C.iron[4]);
      p.poly(
        [
          [4, 68],
          [14, 50],
          [18, 68],
        ],
        C.rust[2],
      );
      p.speckle(12, 20, 120, 40, C.rust[2], 0.05, 5);
      p.line(66, 30, 72, 44, INK);
      p.line(72, 44, 69, 50, INK);
    }),
  wagon: () =>
    sp(108, 56, 54, 52, (p) => {
      planks(p, 8, 14, 92, 28, C.wood, 12);
      p.rect(6, 12, 96, 3, C.iron[3]);
      p.rect(6, 40, 96, 4, C.iron[1]);
      for (const x of [8, 38, 68, 98]) p.rect(x, 12, 3, 30, C.iron[2]);
      p.rect(44, 16, 20, 24, '#120b12');
      p.rect(44, 16, 20, 1, C.iron[4]);
      for (const x of [22, 34, 76, 90]) p.gear(x, 46, 7, 10, C.iron, 0, { hole: 0.25 });
      p.poly(
        [
          [8, 12],
          [54, 4],
          [102, 12],
        ],
        C.iron[2],
      );
      p.speckle(8, 6, 94, 36, C.rust[2], 0.05, 8);
    }),
  buffer: () =>
    sp(30, 26, 15, 24, (p) => {
      p.rect(4, 6, 4, 18, C.wood[2]);
      p.rect(22, 6, 4, 18, C.wood[2]);
      p.box(2, 6, 26, 6, C.red, { m: 3 });
      p.rect(6, 7, 4, 4, C.cream[4]);
      p.rect(18, 7, 4, 4, C.cream[4]);
      p.rect(3, 20, 24, 4, C.iron[2]);
    }),
  pipeH: () =>
    sp(54, 16, 27, 14, (p) => {
      pipeH(p, 2, 5, 50, C.copper);
      p.rect(8, 9, 3, 5, C.iron[2]);
      p.rect(42, 9, 3, 5, C.iron[2]);
      p.ball(26, 5, 4, 4, C.red);
    }),
  pipeV: () => sp(12, 40, 6, 38, (p) => pipeV(p, 4, 2, 36, C.copper)),
  fountain: (v, f, warm) =>
    sp(48, 42, 24, 38, (p) => {
      p.ell(24, 30, 21, 8, C.cloth[1]);
      p.ell(24, 27, 21, 8, C.cloth[3]);
      p.ell(24, 27, 17, 6, warm ? C.aether[1] : C.navy[2]);
      p.ell(24, 26, 13, 4, warm ? C.aether[2] : C.navy[3]);
      p.cylV(21, 8, 6, 20, C.patina);
      p.ell(24, 11, 8, 3, C.patina[3]);
      p.gear(24, 7, 6, 7, C.brass, f * 0.1);
    }),
  pole: () =>
    sp(32, 60, 16, 58, (p) => {
      p.rect(15, 4, 3, 54, C.wood[2]);
      p.rect(15, 4, 1, 54, C.wood[3]);
      p.rect(4, 8, 25, 2, C.wood[3]);
      p.rect(7, 14, 19, 2, C.wood[2]);
      for (const x of [5, 11, 21, 27]) {
        p.rect(x, 5, 2, 3, C.aether[3]);
      }
      p.rect(13, 54, 7, 4, C.ash[1]);
    }),
  tree: (v) =>
    sp(44, 56, 22, 53, (p) => {
      const r = RNG(v * 7 + 1);
      const grow = (x, y, a, l, w) => {
        const X = x + Math.cos(a) * l,
          Y = y + Math.sin(a) * l;
        p.line(x, y, X, Y, C.wood[w > 2 ? 1 : 2], Math.max(1, w));
        if (w > 1) p.line(x - 1, y, X - 1, Y, C.wood[3]);
        if (l > 5) {
          grow(X, Y, a - r.range(0.3, 0.8), l * r.range(0.6, 0.78), w - 1);
          grow(X, Y, a + r.range(0.3, 0.8), l * r.range(0.6, 0.78), w - 1);
        }
      };
      grow(22, 52, -Math.PI / 2 + r.range(-0.15, 0.15), 17, 4);
      p.ell(22, 53, 6, 2, C.ash[1]);
    }),
  bush: (v) =>
    sp(
      18,
      14,
      9,
      12,
      (p) => {
        const r = RNG(v);
        for (let i = 0; i < 9; i++) {
          const a = -Math.PI / 2 + r.range(-1.1, 1.1),
            l = r.range(4, 9);
          p.line(9, 12, 9 + Math.cos(a) * l, 12 + Math.sin(a) * l, ['#6a6040', '#8a7c4c', '#4a4434', '#a8985e'][i % 4]);
        }
      },
      { outline: false },
    ),
  rockS: (v) =>
    sp(20, 16, 10, 14, (p) => {
      p.ball(9, 9, 7, 5, C.ash.slice(0, 5));
      if (v % 2) p.ball(15, 11, 4, 3, C.ash.slice(0, 5));
    }),
  rockL: (v) =>
    sp(40, 34, 20, 31, (p) => {
      p.ball(17, 18, 14, 13, C.cliff);
      p.ball(28, 23, 9, 8, C.cliff);
      p.speckle(2, 2, 36, 30, C.cliff[1], 0.06, v);
      p.line(14, 10, 18, 20, C.cliff[0]);
      p.line(18, 20, 15, 26, C.cliff[0]);
    }),
  heap: (v) =>
    sp(44, 34, 22, 31, (p) => {
      const r = RNG(v + 3);
      p.ell(22, 24, 18, 8, C.rust[1]);
      for (let i = 0; i < 26; i++) {
        const x = r.range(6, 36),
          y = 30 - r.range(2, 20) * (1 - Math.abs(x - 21) / 22),
          k = r.int(0, 4),
          rr = r.pick([C.rust, C.iron, C.brass, C.iron]);
        if (k === 0) p.gear(x, y, r.range(3, 6), 7, rr, r());
        else if (k === 1) p.rect(x, y, r.int(4, 9), 2, rr[3]);
        else if (k === 2) p.box(x - 3, y - 2, 7, 5, rr);
        else p.line(x, y, x + r.range(-7, 7), y - r.range(1, 6), rr[2]);
      }
    }),
  gearbig: (v) =>
    sp(56, 40, 28, 37, (p) => {
      p.gear(28, 34, 24, 13, v % 2 ? C.rust : C.brass, v * 0.1, { spokes: 6, hole: 0.2 });
      p.rect(0, 37, 56, 3, null);
      p.speckle(2, 4, 52, 34, C.rust[1], 0.09, v);
      p.ell(12, 36, 9, 3, C.ash[2]);
      p.ell(42, 36, 10, 3, C.ash[2]);
    }),
  airship: () =>
    sp(196, 124, 98, 116, (p) => {
      // 裂けた気嚢の骨組みと、傾いたゴンドラ
      for (let j = 0; j < 62; j++)
        for (let i = 0; i < 180; i++) {
          const dx = (i - 90) / 88,
            dy = (j - 34) / 30,
            q = dx * dx + dy * dy;
          if (q > 1) continue;
          const rib = Math.abs(((i - 90) / Math.sqrt(1.02 - dy * dy)) % 22) < 1.6,
            torn = Math.sin(i * 0.09 + 1) * 0.5 + Math.sin(i * 0.23 + j * 0.13) * 0.35 + hash2(i >> 2, j >> 2, 4) * 0.5 > 0.52;
          if (rib) p.set(8 + i, 4 + j, C.brass[dy < -0.2 ? 3 : 1]);
          else if (!torn) {
            const k = 3 - Math.round((dy + 0.6) * 1.7);
            p.set(8 + i, 4 + j, C.red[Math.max(0, Math.min(4, k + (j % 9 === 0 ? -1 : 0)))]);
          }
        }
      p.line(8, 38, 188, 38, C.brass[2], 2);
      p.poly(
        [
          [176, 12],
          [194, 4],
          [194, 60],
          [178, 52],
        ],
        C.red[2],
      );
      p.line(194, 4, 194, 60, C.brass[3]);
      planks(p, 56, 80, 88, 26, C.wood, 6);
      p.poly(
        [
          [40, 78],
          [56, 78],
          [56, 104],
        ],
        C.wood[2],
      );
      p.rect(40, 77, 106, 4, C.brass[2]);
      p.rect(40, 77, 106, 1, C.brass[4]);
      p.rect(56, 104, 88, 4, C.iron[2]);
      for (const x of [68, 88, 108]) {
        p.ell(x + 5, 91, 6, 6, C.brass[2]);
        p.ell(x + 5, 91, 4, 4, C.navy[1]);
        p.line(x + 3, 89, x + 7, 93, C.navy[3]);
      }
      for (const [a, b] of [
        [62, 60],
        [90, 64],
        [122, 62],
        [138, 58],
      ])
        p.line(a, b, a + 2, 78, C.wood[3]);
      p.gear(156, 92, 14, 3, C.iron, 0.6, { hole: 0.1 });
      p.rect(144, 90, 12, 5, C.iron[3]);
      p.ell(98, 113, 70, 5, C.ash[1]);
      for (let i = 0; i < 40; i++)
        p.rect(30 + hash2(i, 1) * 130, 108 + hash2(i, 2) * 8, 3 + hash2(i, 3) * 6, 2, [C.wood[2], C.red[2], C.iron[3], C.brass[2]][i % 4]);
    }),
  tower: () =>
    sp(64, 108, 32, 104, (p) => {
      for (const [a, b] of [
        [14, 6],
        [48, 58],
        [26, 24],
        [38, 42],
      ]) {
        p.line(a, 50, b, 103, C.iron[2], 3);
        p.line(a - 1, 50, b - 1, 103, C.iron[3]);
      }
      p.line(12, 64, 54, 84, C.iron[2]);
      p.line(52, 64, 10, 84, C.iron[2]);
      p.rect(9, 84, 46, 2, C.iron[3]);
      p.cylV(8, 16, 48, 36, C.rust);
      p.poly(
        [
          [4, 18],
          [32, 2],
          [60, 18],
        ],
        C.patina[2],
      );
      p.poly(
        [
          [4, 18],
          [32, 2],
          [32, 18],
        ],
        C.patina[3],
      );
      p.rect(6, 28, 52, 2, C.iron[3]);
      p.rect(6, 46, 52, 3, C.iron[3]);
      p.rect(6, 48, 52, 1, C.iron[1]);
      p.rect(26, 34, 12, 8, C.cream[2]);
      p.rect(28, 36, 8, 1, C.wood[1]);
      p.rect(28, 39, 6, 1, C.wood[1]);
      p.speckle(8, 16, 48, 36, C.rust[1], 0.1, 4);
    }),
  bridge: () =>
    sp(76, 104, 38, 60, (p) => {
      for (let j = 0; j < 58; j++) {
        const cut = j > 44 && hash2((j / 3) | 0, 2) > 0.5;
        if (!cut) {
          p.rect(12, j, 52, 1, C.iron[j % 8 === 0 ? 0 : j % 8 === 1 ? 3 : 2]);
          if (j % 8 > 3) p.rect(16, j, 44, 1, C.wood[2]);
        }
        p.rect(8, j, 4, 1, C.rust[3]);
        p.rect(64, j, 4, 1, C.rust[2]);
      }
      for (let i = 0; i < 6; i++) p.line(14 + i * 9, 56, 12 + i * 9 + (i % 3) * 3, 66 + ((i * 7) % 12), C.iron[2], 2);
    }),
  tunnel: () =>
    sp(112, 92, 56, 86, (p) => {
      brick(p, 6, 12, 100, 74, C.cloth, 14);
      p.rect(4, 8, 104, 5, C.iron[3]);
      p.rect(4, 12, 104, 1, C.iron[1]);
      p.ell(56, 48, 34, 34, C.brass[1]);
      p.ell(56, 48, 31, 31, '#0c0810');
      p.rect(22, 48, 68, 38, C.brass[1]);
      p.rect(25, 48, 62, 38, '#0c0810');
      for (let i = 0; i < 9; i++) {
        p.rect(27 + i * 7, 24, 3, 62, C.iron[2]);
        p.rect(27 + i * 7, 24, 1, 62, C.iron[3]);
      }
      for (const y of [34, 54, 74]) {
        p.rect(25, y, 62, 3, C.iron[1]);
        p.rect(25, y, 62, 1, C.iron[3]);
      }
      p.gear(56, 12, 11, 9, C.brass, 0.1, { spokes: 4, hole: 0.2 });
      p.rect(92, 28, 9, 18, C.iron[1]);
      p.ell(96.5, 33, 3, 3, C.red[3]);
      p.ell(96.5, 41, 3, 3, C.green[1]);
    }),
  mouth: () =>
    sp(44, 112, 22, 62, (p) => {
      // 坑口の木枠（奥行き方向に2本の門柱）
      for (const y of [2, 86]) {
        p.rect(12, y, 9, 24, C.wood[2]);
        p.rect(12, y, 2, 24, C.wood[4]);
        p.rect(19, y, 2, 24, C.wood[1]);
        p.rect(10, y, 13, 3, C.iron[3]);
      }
      p.rect(25, 0, 8, 8, C.ember[3]);
      p.rect(26, 1, 6, 6, C.ember[4]);
      p.rect(24, -1, 10, 2, C.brass[3]);
    }),
  ore: (v, f, empty) =>
    sp(36, 30, 18, 27, (p) => {
      p.ball(18, 18, 15, 10, C.rock);
      p.ball(10, 21, 8, 6, C.rock);
      p.ball(27, 21, 7, 6, C.rock);
      if (!empty) {
        const r = RNG(v);
        for (let i = 0; i < 7; i++) {
          const x = r.int(7, 27),
            y = r.int(12, 23);
          p.rect(x, y, 4, 3, '#0d0b12');
          p.set(x, y, C.iron[4]);
          p.set(x + 1, y, C.iron[5]);
        }
        for (let i = 0; i < 4; i++) {
          const x = r.int(8, 26),
            y = r.int(11, 22);
          p.rect(x, y, 2, 2, C.copper[3]);
          p.set(x, y, C.copper[4]);
        }
      }
    }),
  frost: (v, f, empty) => crystal(v, empty, ['#17466a', '#2a7fae', '#6ac4ea', '#c4f1ff', '#ffffff']),
  aether: (v, f, empty) => crystal(v + 5, empty, C.aether.concat('#ffffff').slice(1)),
  mossc: (v, f, empty) =>
    sp(22, 16, 11, 13, (p) => {
      const r = RNG(v);
      for (let i = 0; i < (empty ? 3 : 10); i++) {
        const x = r.range(4, 18),
          y = r.range(6, 13);
        p.ball(x, y, 3, 2.4, empty ? C.moss.slice(0, 3) : C.moss);
      }
      if (!empty) for (let i = 0; i < 5; i++) p.set(r.int(4, 17), r.int(5, 11), '#f2ffb0');
    }),
  shroom: (v) =>
    sp(24, 28, 12, 26, (p) => {
      const s = v % 2;
      const cap = s ? ['#154a4a', '#1f7a72', '#3ab89a', '#8af0c4', '#e4fff0'] : ['#2b2a5a', '#44489a', '#6f86d8', '#a8c8ff', '#eef6ff'];
      p.rect(11, 14, 3, 12, C.cream[2]);
      p.rect(11, 14, 1, 12, C.cream[4]);
      p.ball(12, 11, 9, 7, cap);
      p.rect(3, 14, 19, 3, null);
      p.rect(5, 13, 15, 1, cap[4]);
      if (v % 3) {
        p.rect(4, 21, 2, 5, C.cream[2]);
        p.ball(5, 20, 4, 3, cap);
        p.rect(1, 22, 8, 1, null);
      }
    }),
  stalag: (v) =>
    sp(20, 32, 10, 29, (p) => {
      const h = 14 + (v % 12);
      p.poly(
        [
          [3, 29],
          [9, 29 - h],
          [11, 29 - h],
          [17, 29],
        ],
        C.rock[2],
      );
      p.poly(
        [
          [3, 29],
          [9, 29 - h],
          [10, 29],
        ],
        C.rock[4],
      );
      p.poly(
        [
          [13, 29],
          [11, 29 - h],
          [17, 29],
        ],
        C.rock[1],
      );
      if (v % 2) {
        p.poly(
          [
            [12, 30],
            [16, 18],
            [19, 30],
          ],
          C.rock[3],
        );
      }
    }),
  timber: () =>
    sp(60, 56, 30, 40, (p) => {
      for (const x of [4, 50]) {
        p.rect(x, 8, 6, 46, C.wood[2]);
        p.rect(x, 8, 2, 46, C.wood[4]);
        p.rect(x + 5, 8, 1, 46, C.wood[1]);
      }
      p.rect(0, 4, 60, 7, C.wood[2]);
      p.rect(0, 4, 60, 2, C.wood[4]);
      p.rect(0, 10, 60, 1, C.wood[0]);
      p.line(10, 22, 20, 11, C.wood[3], 3);
      p.line(49, 22, 39, 11, C.wood[2], 3);
      for (const x of [6, 52]) p.set(x, 7, C.iron[4]);
    }),
  lantern: () =>
    sp(14, 24, 7, 22, (p) => {
      p.rect(6, 1, 2, 3, C.iron[3]);
      p.rect(3, 4, 8, 2, C.brass[2]);
      p.rect(3, 6, 8, 9, C.ember[3]);
      p.rect(4, 7, 6, 7, C.ember[4]);
      p.rect(6, 8, 2, 5, '#fffbe0');
      p.rect(2, 15, 10, 3, C.brass[1]);
      p.rect(2, 15, 10, 1, C.brass[4]);
      p.rect(4, 18, 6, 3, C.wood[2]);
    }),
  cart: (v) =>
    sp(40, 32, 20, 29, (p) => {
      p.poly(
        [
          [4, 8],
          [36, 8],
          [32, 24],
          [8, 24],
        ],
        C.iron[2],
      );
      p.rect(3, 7, 34, 3, C.iron[4]);
      p.rect(3, 9, 34, 1, C.iron[1]);
      p.poly(
        [
          [28, 10],
          [36, 10],
          [32, 24],
          [28, 24],
        ],
        C.iron[1],
      );
      const r = RNG(v);
      for (let i = 0; i < 9; i++) p.ball(r.range(8, 32), 6 + r.range(-2, 1), 4, 3, v % 2 ? C.rock : C.brass);
      p.gear(12, 26, 5, 8, C.iron, 0, { hole: 0.25 });
      p.gear(28, 26, 5, 8, C.iron, 0, { hole: 0.25 });
      p.speckle(4, 8, 32, 16, C.rust[2], 0.12, v);
    }),
  web: (v) =>
    sp(
      48,
      34,
      24,
      20,
      (p) => {
        const c = '#6b5e86',
          r = RNG(v);
        for (let a = 0; a < 9; a++) {
          const th = (a / 9) * TAU + r.range(-0.1, 0.1);
          p.line(24, 17, 24 + Math.cos(th) * 22, 17 + Math.sin(th) * 14, c);
        }
        for (let k = 1; k < 4; k++)
          for (let a = 0; a < 9; a++) {
            const t0 = (a / 9) * TAU,
              t1 = ((a + 1) / 9) * TAU;
            p.line(24 + Math.cos(t0) * k * 6, 17 + Math.sin(t0) * k * 4, 24 + Math.cos(t1) * k * 6, 17 + Math.sin(t1) * k * 4, '#8d7fa8');
          }
      },
      { outline: false },
    ),
  cocoon: (v) =>
    sp(24, 34, 12, 31, (p) => {
      p.ball(12, 17, 8, 13, ['#4b4258', '#6b5f7c', '#978aa8', '#c5bad0', '#ece6f0']);
      for (let y = 6; y < 30; y += 4) p.line(5, y + 2, 19, y - 1, '#7d7090');
      if (v % 2) {
        p.rect(9, 11, 2, 2, C.brass[3]);
        p.rect(13, 11, 2, 2, C.brass[3]);
      }
      p.line(12, 0, 12, 5, '#b9adc6');
    }),
  bones: (v) =>
    sp(26, 14, 13, 10, (p) => {
      p.line(4, 10, 14, 6, C.cream[3], 2);
      p.line(8, 4, 18, 10, C.cream[2], 1);
      p.ball(19, 6, 4, 4, C.cream);
      p.set(18, 6, INK);
      p.set(20, 6, INK);
      if (v % 2) p.gear(6, 6, 4, 6, C.iron, 0.3);
    }),
  chest: (v, f, open) =>
    sp(30, 28, 15, 25, (p) => {
      p.box(3, 12, 24, 13, C.iron, { m: 2 });
      for (const x of [6, 21]) p.rect(x, 12, 3, 13, C.brass[2]);
      if (open) {
        p.rect(4, 9, 22, 5, INK);
        p.rect(3, 3, 24, 6, C.iron[2]);
        p.rect(3, 3, 24, 1, C.iron[4]);
        p.rect(6, 3, 3, 6, C.brass[2]);
        p.rect(21, 3, 3, 6, C.brass[2]);
      } else {
        p.cylH(3, 5, 24, 9, C.iron);
        for (const x of [6, 21]) p.rect(x, 5, 3, 9, C.brass[3]);
        p.rect(12, 11, 6, 6, C.brass[3]);
        p.set(14, 13, INK);
        p.set(15, 13, INK);
        p.set(14, 14, INK);
        p.set(15, 14, INK);
      }
    }),
  vaultbox: (v, f, open) =>
    sp(40, 40, 20, 37, (p) => {
      p.box(4, 10, 32, 27, C.brass, { m: 2 });
      p.rect(4, 8, 32, 3, C.brass[4]);
      p.rivets(6, 13, 27, 20, 5, C.brass[4]);
      p.gear(20, 23, 9, 9, open ? C.rust : C.iron, 0.2, { spokes: 4, hole: 0.24 });
      if (open) {
        p.rect(9, 14, 22, 19, INK);
        p.rect(11, 28, 18, 4, C.brass[1]);
      }
      p.rect(8, 2, 3, 7, C.iron[3]);
      p.rect(29, 2, 3, 7, C.iron[3]);
      p.gear(20, 5, 5, 7, C.brass, f * 0.2);
    }),
  vent: () =>
    sp(28, 18, 14, 12, (p) => {
      p.ell(14, 9, 12, 7, C.iron[1]);
      p.ell(14, 8, 12, 7, C.iron[3]);
      p.ell(14, 9, 9, 5, '#0c0810');
      for (let i = 7; i < 22; i += 3) p.rect(i, 5, 1, 8, C.iron[2]);
    }),
  gate: (v, f, open) =>
    sp(92, 88, 46, 80, (p) => {
      p.rect(2, 10, 88, 6, C.iron[3]);
      p.rect(2, 15, 88, 1, C.iron[1]);
      for (const x of [2, 78]) {
        p.cylV(x, 14, 12, 66, C.iron);
        p.rect(x, 34, 12, 3, C.brass[2]);
        p.rect(x, 60, 12, 3, C.brass[2]);
      }
      if (!open) {
        p.rect(14, 16, 64, 62, C.iron[2]);
        p.rect(14, 16, 64, 1, C.iron[4]);
        p.rivets(17, 19, 57, 54, 9, C.iron[4]);
        p.rect(45, 16, 2, 62, INK);
        p.gear(46, 46, 22, 14, C.brass, f * 0.02, { spokes: 5, hole: 0.24 });
        p.ell(46, 46, 6, 6, C.iron[1]);
        p.ell(46, 46, 4, 4, C.ember[2]);
        for (let i = 0; i < 8; i++)
          p.poly(
            [
              [14 + i * 8, 78],
              [18 + i * 8, 78],
              [22 + i * 8, 72],
              [18 + i * 8, 72],
            ],
            C.brass[3],
          );
      } else {
        p.rect(14, 16, 7, 62, C.iron[1]);
        p.rect(71, 16, 7, 62, C.iron[1]);
      }
      p.rect(42, 4, 9, 7, C.iron[2]);
      p.rect(44, 5, 5, 5, open ? C.aether[3] : C.ember[2]);
      for (let i = 0; i < 3; i++) {
        p.ell(26 + i * 20, 12, 3, 3, C.brass[2]);
        p.ell(26 + i * 20, 12, 2, 2, v > i ? C.acid[3] : C.red[1]);
      }
    }),
  crack: () =>
    sp(48, 92, 24, 84, (p) => {
      const r = RNG(4);
      for (let i = 0; i < 34; i++) {
        const y = 22 + (i / 34) * 60;
        p.ball(r.range(9, 39), y, r.range(7, 11), r.range(6, 9), C.rock);
      }
      p.line(20, 24, 26, 40, INK, 2);
      p.line(26, 40, 19, 56, INK, 2);
      p.line(19, 56, 28, 78, INK, 2);
      p.line(26, 40, 36, 48, INK);
      p.line(19, 56, 10, 62, INK);
      p.set(27, 42, C.brass[3]);
      p.set(21, 58, C.brass[4]);
    }),
  valve: (v, f, open) =>
    sp(40, 48, 20, 45, (p) => {
      p.cylV(15, 16, 10, 29, C.iron);
      p.rect(12, 40, 16, 5, C.iron[1]);
      p.rect(12, 40, 16, 1, C.iron[4]);
      pipeH(p, 0, 32, 16);
      pipeH(p, 24, 32, 16);
      p.gear(20, 15, 12, 8, open ? C.patina : C.red, open ? 0.4 + f * 0.05 : 0, { spokes: 4, hole: 0.24 });
      p.ell(20, 15, 3, 3, C.brass[3]);
      gauge(p, 32, 26, 5, open ? 0.3 : -2.8);
    }),
  journal: () =>
    sp(18, 18, 9, 15, (p) => {
      p.cylH(3, 7, 11, 7, C.cream);
      p.rect(2, 7, 1, 7, C.brass[2]);
      p.rect(14, 7, 1, 7, C.brass[2]);
      for (let i = 5; i < 13; i += 2) p.rect(i, 8, 1, 5, C.cream[1]);
      p.poly(
        [
          [10, 6],
          [16, 1],
          [17, 7],
        ],
        C.brass[3],
      );
    }),
  print: () =>
    sp(20, 16, 10, 13, (p) => {
      p.poly(
        [
          [2, 4],
          [15, 2],
          [18, 12],
          [5, 14],
        ],
        C.navy[3],
      );
      p.line(5, 6, 13, 5, C.navy[4]);
      p.line(6, 9, 15, 8, C.navy[4]);
      p.gear(11, 8, 3, 6, [C.navy[4], C.navy[4], C.navy[4]]);
    }),
  tamlamp: () =>
    sp(18, 24, 9, 21, (p) => {
      p.line(4, 6, 9, 1, C.brass[2]);
      p.line(9, 1, 14, 6, C.brass[2]);
      p.rect(4, 6, 10, 2, C.brass[3]);
      p.rect(5, 8, 8, 9, C.ember[4]);
      p.rect(7, 9, 4, 7, '#fffbe0');
      p.rect(3, 17, 12, 4, C.brass[2]);
      p.rect(3, 17, 12, 1, C.brass[4]);
    }),
  coil: (v, f) =>
    sp(26, 52, 13, 49, (p) => {
      p.rect(5, 40, 16, 9, C.iron[2]);
      p.rect(5, 40, 16, 1, C.iron[4]);
      for (let y = 14; y < 40; y += 3) {
        p.rect(9, y, 8, 2, C.copper[3]);
        p.rect(9, y + 1, 8, 1, C.copper[1]);
        p.rect(10, y + 2, 6, 1, C.iron[1]);
      }
      p.ball(13, 9, 9, 6, C.iron);
      if (f % 3 === 0) {
        p.line(13, 3, 18, 0, '#dcffff');
        p.line(4, 9, 0, 13, '#dcffff');
      }
    }),
  pump: (v, f) =>
    sp(58, 60, 29, 56, (p) => {
      const k = Math.sin(f * 0.6) * 4;
      p.rect(8, 46, 42, 10, C.iron[2]);
      p.rect(8, 46, 42, 1, C.iron[4]);
      p.line(28, 46, 28, 16, C.rust[2], 4);
      p.line(8, 16 - k, 50, 16 + k, C.rust[3], 4);
      p.ball(8, 18 - k, 6, 8, C.iron);
      p.line(50, 18 + k, 46, 46, C.iron[4], 2);
      p.gear(44, 44, 9, 9, C.brass, f * 0.2, { spokes: 4 });
      p.cylV(12, 34, 10, 14, C.copper);
    }),
  corepipe: (v, f) =>
    sp(26, 44, 13, 41, (p) => {
      p.cylV(6, 4, 13, 37, C.iron);
      p.rect(4, 4, 17, 4, C.brass[2]);
      p.rect(4, 36, 17, 5, C.brass[1]);
      const g = [C.ember[2], C.ember[3], C.ember[4], C.ember[3]][f % 4];
      p.rect(9, 12, 7, 20, '#2a0a10');
      for (let i = 0; i < 4; i++) p.rect(10, 14 + i * 5, 5, 3, g);
    }),
};
function crate(p, x, y, s, v) {
  p.box(x, y, s, s - 1, C.wood, { m: 2 });
  planks(p, x + 1, y + 5, s - 2, s - 7, C.wood, v);
  p.rect(x, y + 4, s, 1, C.wood[0]);
  p.rect(x + 1, y + 1, s - 2, 3, C.wood[4]);
  p.rect(x, y, 2, s - 1, C.iron[2]);
  p.rect(x + s - 2, y, 2, s - 1, C.iron[1]);
  if (v % 3 === 0) p.gear(x + s / 2, y + s / 2 + 2, 3.5, 6, C.brass);
}
function barrel(p, x, y, r) {
  p.cylV(x, y + 1, 12, 15, r);
  p.ell(x + 6, y + 2, 6, 2, r[3]);
  p.ell(x + 6, y + 2, 4.4, 1.2, r[1]);
  for (const j of [5, 12]) {
    p.rect(x, y + j, 12, 2, C.iron[2]);
    p.rect(x + 1, y + j, 6, 1, C.iron[4]);
  }
}
function crystal(v, empty, r) {
  return sp(30, 32, 15, 29, (p) => {
    p.ball(15, 25, 11, 5, C.rock);
    const rn = RNG(v);
    if (empty) {
      p.poly(
        [
          [10, 25],
          [12, 20],
          [15, 25],
        ],
        r[1],
      );
      return;
    }
    for (const [dx, h, w, l] of [
      [-7, 11, 5, -4],
      [6, 13, 5, 4],
      [0, 21, 7, 0],
      [-3, 9, 5, -7],
      [4, 8, 5, 7],
    ]) {
      const x = 15 + dx,
        hh = h + rn.int(0, 4),
        b = 27;
      p.poly(
        [
          [x - w / 2, b],
          [x - w / 2 + l * 0.7, b - hh * 0.7],
          [x + l, b - hh],
          [x + w / 2 + l * 0.7, b - hh * 0.7],
          [x + w / 2, b],
        ],
        r[2],
      );
      p.poly(
        [
          [x - w / 2, b],
          [x - w / 2 + l * 0.7, b - hh * 0.7],
          [x + l, b - hh],
          [x + l * 0.4, b],
        ],
        r[3],
      );
      p.line(x + l, b - hh, x + l * 0.5, b - hh * 0.5, r[4]);
    }
  });
}

const cache = new Map();
/** 種類・変種・フレーム・状態に応じたスプライトを返す（初回だけ描く） */
export function propSprite(k, v = 0, f = 0, st = 0) {
  const vv = {
    gate: 4,
    houseA: 4,
    houseB: 4,
    houseC: 2,
    tree: 9,
    bush: 8,
    rockS: 2,
    rockL: 3,
    heap: 5,
    gearbig: 4,
    ore: 5,
    frost: 4,
    aether: 4,
    mossc: 5,
    shroom: 6,
    stalag: 12,
    cart: 4,
    web: 3,
    cocoon: 2,
    bones: 2,
    crate: 3,
    crates: 3,
    barrel: 3,
    wallV: 6,
  }[k];
  v = k === 'gate' ? v : vv ? v % vv : 0;
  const key = `${k}|${v}|${f}|${st ? 1 : 0}`;
  let s = cache.get(key);
  if (!s) {
    const r = ART[k](v, f, st);
    s = { cv: r.cv.canvas ? r.cv.canvas() : r.cv, ax: r.ax, ay: r.ay };
    cache.set(key, s);
  }
  return s;
}
/** アニメーションする置物の [フレーム数, 1秒あたりのコマ数] */
export const ANIM = {
  boiler: [4, 6],
  forge: [6, 8],
  lab: [4, 3],
  shop: [6, 3],
  fountain: [6, 4],
  waypoint: [3, 5],
  coil: [6, 7],
  pump: [10, 7],
  corepipe: [4, 3],
  gate: [1, 1],
  valve: [1, 1],
  vaultbox: [4, 2],
};
