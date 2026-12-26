// ミニマップと全体地図。歩いた場所だけが描かれる
import { G } from '../game/state.js';
import { REG, GR } from '../world/propdefs.js';
import { questTargets } from '../game/quests.js';
import { h } from './dom.js';

let base, bx, im;
const COL = {
  [REG.town]: [150, 122, 92],
  [REG.field]: [104, 88, 80],
  [REG.mine]: [92, 82, 96],
  [REG.moss]: [64, 112, 92],
  [REG.nest]: [104, 78, 132],
  [REG.oilworks]: [120, 94, 62],
  [REG.deep]: [130, 74, 70],
  [REG.arena]: [160, 70, 58],
};
export function initMap() {
  const w = G.world;
  base = document.createElement('canvas');
  base.width = w.W;
  base.height = w.H;
  bx = base.getContext('2d');
  im = bx.createImageData(w.W, w.H);
}
export function redrawMap() {
  const w = G.world,
    d = im.data;
  for (let i = 0; i < w.W * w.H; i++) {
    const o = i * 4;
    if (!G.seen[i]) {
      d[o + 3] = 0;
      continue;
    }
    if (w.solid[i]) {
      if (w.wallDist[i] > 1) {
        d[o + 3] = 0;
        continue;
      }
      d[o] = 34;
      d[o + 1] = 26;
      d[o + 2] = 32;
      d[o + 3] = 255;
      continue;
    }
    const c = COL[w.region[i]] || [90, 80, 80],
      g = w.ground[i],
      k = g === GR.road || g === GR.plate ? 1.3 : g === GR.oil || g === GR.chasm ? 0.3 : 1;
    d[o] = c[0] * k;
    d[o + 1] = c[1] * k;
    d[o + 2] = c[2] * k;
    d[o + 3] = 255;
  }
  bx.putImageData(im, 0, 0);
}
const seenAt = (x, y) => G.seen[(y >> 4) * G.world.W + (x >> 4)];
function icons(c, X, Y, k, big) {
  const dot = (x, y, r, col) => {
    c.fillStyle = '#120d17';
    c.fillRect(X(x) - r - 1, Y(y) - r - 1, r * 2 + 2, r * 2 + 2);
    c.fillStyle = col;
    c.fillRect(X(x) - r, Y(y) - r, r * 2, r * 2);
  };
  for (const p of G.world.props) {
    if (p.gone || !seenAt(p.x, p.y)) continue;
    if (p.k === 'waypoint') dot(p.x, p.y, 2 * k, G.wps[p.wp || 'town'] ? '#74e2ea' : '#788492');
    else if ((p.k === 'chest' || p.k === 'vaultbox') && !G.flags[p.id]) dot(p.x, p.y, 1.5 * k, '#d9a441');
    else if (p.k === 'valve') dot(p.x, p.y, 2 * k, G.flags[p.id] ? '#4fa085' : '#cc4a3e');
    else if (p.k === 'boiler') dot(p.x, p.y - 10, 3 * k, '#ff9433');
  }
  if (big) for (const n of G.npcs) if (seenAt(n.x, n.y)) dot(n.x, n.y, 1.4 * k, '#f8dd85');
}
export function drawMini(cv) {
  const c = cv.getContext('2d'),
    S = cv.width,
    z = 2,
    p = G.p;
  c.imageSmoothingEnabled = false;
  c.fillStyle = '#0b080f';
  c.fillRect(0, 0, S, S);
  const ox = S / 2 - (p.x / 16) * z,
    oy = S / 2 - (p.y / 16) * z;
  c.drawImage(base, ox, oy, base.width * z, base.height * z);
  const X = (x) => Math.round(ox + (x / 16) * z),
    Y = (y) => Math.round(oy + (y / 16) * z);
  icons(c, X, Y, 1);
  for (const e of G.enemies)
    if (!e.dead && Math.hypot(e.x - p.x, e.y - p.y) < 330 && (e.awake || seenAt(e.x, e.y))) {
      c.fillStyle = e.boss ? '#ff5a3a' : e.rank ? '#ffd84a' : '#cc4a3e';
      const r = e.boss ? 4 : 2;
      c.fillRect(X(e.x) - r / 2, Y(e.y) - r / 2, r, r);
    }
  const blink = Math.floor(G.time * 2.4) % 2;
  for (const t of questTargets()) {
    let x = X(t.p[0]),
      y = Y(t.p[1]);
    const a = Math.atan2(y - S / 2, x - S / 2),
      q = Math.hypot(x - S / 2, y - S / 2);
    if (q > S / 2 - 7) {
      x = S / 2 + Math.cos(a) * (S / 2 - 7);
      y = S / 2 + Math.sin(a) * (S / 2 - 7);
    }
    c.fillStyle = '#120d17';
    c.fillRect(x - 3, y - 3, 7, 7);
    c.fillStyle = t.main ? (blink ? '#ffd84a' : '#ff9433') : '#74e2ea';
    c.fillRect(x - 2, y - 2, 5, 5);
  }
  c.fillStyle = '#120d17';
  c.fillRect(S / 2 - 3, S / 2 - 3, 6, 6);
  c.fillStyle = '#ffffff';
  c.fillRect(S / 2 - 2, S / 2 - 2, 4, 4);
}
export function bigMap(width, height) {
  redrawMap();
  // 探索済みの範囲にちょうど収まる倍率を選ぶ
  const w = G.world;
  let x0 = w.W,
    y0 = w.H,
    x1 = 0,
    y1 = 0;
  for (let y = 0; y < w.H; y++)
    for (let x = 0; x < w.W; x++)
      if (G.seen[y * w.W + x]) {
        if (x < x0) x0 = x;
        if (x > x1) x1 = x;
        if (y < y0) y0 = y;
        if (y > y1) y1 = y;
      }
  x0 = Math.max(0, x0 - 6);
  y0 = Math.max(0, y0 - 6);
  x1 = Math.min(w.W, x1 + 7);
  y1 = Math.min(w.H, y1 + 7);
  const dpr = Math.min(2, devicePixelRatio || 1),
    W = Math.round(width * dpr),
    H = Math.round(height * dpr),
    cv = h('canvas.bigmap', { width: W, height: H });
  cv.style.width = width + 'px';
  cv.style.height = height + 'px';
  const c = cv.getContext('2d');
  c.imageSmoothingEnabled = false;
  const z = Math.min(W / (x1 - x0), H / (y1 - y0), 9 * dpr),
    ox = (W - (x1 - x0) * z) / 2 - x0 * z,
    oy = (H - (y1 - y0) * z) / 2 - y0 * z;
  c.drawImage(base, ox, oy, w.W * z, w.H * z);
  const X = (x) => Math.round(ox + (x / 16) * z),
    Y = (y) => Math.round(oy + (y / 16) * z);
  icons(c, X, Y, 1.8 * dpr, true);
  c.font = `${13 * dpr}px "DotGothic16"`;
  c.textAlign = 'center';
  const lab = (t, x, y, col) => {
    c.fillStyle = '#120d17';
    for (const [a, b] of [
      [-1, 0],
      [1, 0],
      [0, -1],
      [0, 1],
    ])
      c.fillText(t, x + a * dpr, y + b * dpr);
    c.fillStyle = col;
    c.fillText(t, x, y);
  };
  const names = [
    ['ラストボルト', 46, 66, '#f8dd85'],
    ['灰の原', 112, 82, '#c9c2b4'],
    ['苔の洞', w.rooms.moss.x, w.rooms.moss.y, '#95d6b2'],
    ['時計蜘蛛の巣', w.rooms.nest.x, w.rooms.nest.y + 4, '#d5a4dc'],
    ['黒油の採掘場', w.rooms.oil.x, w.rooms.oil.y - 6, '#e4d2a8'],
    ['深部動脈', w.rooms.hubB.x, w.rooms.hubB.y + 4, '#f08a62'],
    ['掘削王の間', w.rooms.arena.x, w.rooms.arena.y, '#ff9433'],
    ['錆喉の坑道', w.rooms.hubA.x, w.rooms.hubA.y - 3, '#c9c2b4'],
  ];
  for (const [t, x, y, col] of names) if (G.seen[Math.round(y) * w.W + Math.round(x)]) lab(t, X(x * 16), Y(y * 16), col);
  for (const o of w.pois) if (G.flags['poi_' + o.name]) lab(o.name, X(o.x), Y(o.y) + 16 * dpr, '#a59cae');
  for (const t of questTargets()) {
    const x = X(t.p[0]),
      y = Y(t.p[1]);
    c.fillStyle = '#120d17';
    c.beginPath();
    c.arc(x, y, 8 * dpr, 0, 7);
    c.fill();
    c.fillStyle = t.main ? '#ffd84a' : '#74e2ea';
    c.beginPath();
    c.arc(x, y, 5 * dpr, 0, 7);
    c.fill();
  }
  c.fillStyle = '#120d17';
  c.beginPath();
  c.arc(X(G.p.x), Y(G.p.y), 7 * dpr, 0, 7);
  c.fill();
  c.fillStyle = '#fff';
  c.beginPath();
  c.arc(X(G.p.x), Y(G.p.y), 4.4 * dpr, 0, 7);
  c.fill();
  return cv;
}
