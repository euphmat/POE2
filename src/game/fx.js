// 粒子・浮き文字・衝撃波などの演出。ゲームの結果には影響しない
import { G } from './state.js';
import { R, TAU } from '../core/util.js';
import { C } from '../art/palette.js';

const MAX = 900;
export function part(o) {
  if (G.parts.length > MAX) G.parts.splice(0, 60);
  G.parts.push({ z: 8, vx: 0, vy: 0, vz: 0, g: 0, life: 0.5, t: 0, size: 1, col: '#fff', kind: 'px', drag: 1, ...o });
}
export function burst(x, y, n, cols, o = {}) {
  for (let i = 0; i < n; i++) {
    const a = o.ang !== undefined ? o.ang + R.range(-(o.spread ?? 0.6), o.spread ?? 0.6) : R() * TAU,
      v = R.range(o.v0 ?? 20, o.v1 ?? 90);
    part({
      x,
      y,
      z: o.z ?? 10,
      vx: Math.cos(a) * v,
      vy: Math.sin(a) * v * 0.7,
      vz: R.range(o.up0 ?? 10, o.up1 ?? 70),
      g: o.g ?? 190,
      life: R.range(0.25, o.life ?? 0.65),
      size: R.chance(0.3) ? 2 : 1,
      col: R.pick(cols),
      glow: o.glow,
    });
  }
}
export const SPARK = [C.ember[3], C.ember[4], '#fffbe0'];
export const COLS = {
  phys: ['#e8e0d0', '#aab5bc', C.brass[3]],
  fire: SPARK,
  cold: ['#6ac4ea', '#c4f1ff', '#ffffff'],
  light: ['#fff07a', '#dcffff', '#74e2ea'],
  acid: C.acid.slice(2),
};
export function smoke(x, y, n = 1, o = {}) {
  for (let i = 0; i < n; i++)
    part({
      x: x + R.range(-4, 4),
      y: y + R.range(-2, 2),
      z: o.z ?? 6,
      vx: R.range(-8, 8) + (o.vx || 0),
      vy: R.range(-4, 4) + (o.vy || 0),
      vz: R.range(10, 26),
      life: R.range(0.5, 1.2) * (o.life ?? 1),
      size: R.range(2, 5) * (o.size ?? 1),
      col: o.col || '#d8cfc8',
      kind: 'smoke',
      a: o.a ?? 0.4,
      drag: 0.96,
    });
}
export const ring = (x, y, r, col = '#ffe28c', life = 0.32, o = {}) => part({ x, y, z: 0, r, col, life, kind: 'ring', ...o });
export const slash = (x, y, ang, r, arc, col, life = 0.16, dir = 1) => part({ x, y, z: 10, ang, r, arc, col, life, kind: 'slash', dir });
export function bolt(x0, y0, x1, y1, col = '#dcffff', life = 0.16, w = 1) {
  const n = Math.max(3, Math.round(Math.hypot(x1 - x0, y1 - y0) / 9)),
    pts = [];
  for (let i = 0; i <= n; i++) {
    const k = i / n,
      j = i === 0 || i === n ? 0 : 5;
    pts.push([x0 + (x1 - x0) * k + R.range(-j, j), y0 + (y1 - y0) * k + R.range(-j, j)]);
  }
  part({ x: x0, y: y0, z: 0, pts, col, life, kind: 'bolt', w, glow: 1 });
}
export function text(x, y, s, col = '#fff', o = {}) {
  if (G.texts.length > 60) G.texts.shift();
  G.texts.push({ x: x + R.range(-5, 5), y, z: o.z ?? 24, s: String(s), col, t: 0, life: o.life ?? 0.8, big: o.big, vx: R.range(-10, 10) });
}
export const shake = (v) => {
  G.shake = Math.min(9, Math.max(G.shake, v));
};

export function updateFx(dt) {
  const ps = G.parts;
  let j = 0;
  for (let i = 0; i < ps.length; i++) {
    const p = ps[i];
    p.t += dt;
    if (p.t >= p.life) continue;
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    if (p.kind === 'px' || p.kind === 'gear') {
      p.vz -= p.g * dt;
      p.z += p.vz * dt;
      if (p.z < 0) {
        p.z = 0;
        p.vz *= -0.4;
        p.vx *= 0.6;
        p.vy *= 0.6;
      }
    } else if (p.kind === 'smoke') {
      p.z += p.vz * dt;
      p.vx *= p.drag;
    }
    ps[j++] = p;
  }
  ps.length = j;
  G.texts = G.texts.filter((t) => (t.t += dt) < t.life);
  G.shake = Math.max(0, G.shake - dt * 22);
}
