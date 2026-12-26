// 描画。低解像度のビューに世界を描き、整数倍に拡大してから文字を重ねる。
// 視点（見下ろし）に関わる処理はこのファイルと art/ground.js に閉じている。
import { G } from './game/state.js';
import { PROPS, REG } from './world/propdefs.js';
import { propSprite, ANIM } from './art/props.js';
import { mobSprite, humanSprite, weaponCanvas, LOOKS, citizen } from './art/actors.js';
import { icon } from './art/icons.js';
import { renderChunk, CH } from './art/ground.js';
import { Px, tint } from './art/px.js';
import { C, INK, RARITY } from './art/palette.js';
import { clamp, lerp, R, TAU, dist, hash2 } from './core/util.js';
import { input } from './core/input.js';
import { config } from './core/save.js';
import { itemName } from './game/items.js';
import { ALL_GOODS, CATALYSTS, CORES } from './data/items.js';
import { NPCS } from './data/story.js';
import { npcMark, promptFor, questTargets } from './game/quests.js';
import { facing } from './game/player.js';

export const cam = { x: 0, y: 0, vw: 480, vh: 270, scale: 4, css: 4, dpr: 1 };
let main, mx, view, v, lmap, lc, amb, ac, ambImg;
const FONT = '"DotGothic16", monospace';

export function initRender(canvas) {
  main = canvas;
  mx = main.getContext('2d', { alpha: false });
  view = document.createElement('canvas');
  v = view.getContext('2d', { alpha: false });
  lmap = document.createElement('canvas');
  lc = lmap.getContext('2d', { alpha: false });
  amb = document.createElement('canvas');
  ac = amb.getContext('2d');
  resize();
  addEventListener('resize', resize);
}
export function resize() {
  const dpr = Math.min(3, devicePixelRatio || 1),
    w = Math.round(innerWidth * dpr),
    h = Math.round(innerHeight * dpr);
  main.width = w;
  main.height = h;
  main.style.width = innerWidth + 'px';
  main.style.height = innerHeight + 'px';
  const s = Math.max(1, Math.floor(Math.min(w / (w < h ? 250 : 400), h / 235)));
  cam.scale = s;
  cam.dpr = dpr;
  cam.css = s / dpr;
  cam.vw = Math.ceil(w / s) + 1;
  cam.vh = Math.ceil(h / s) + 1;
  view.width = lmap.width = cam.vw;
  view.height = lmap.height = cam.vh;
  amb.width = Math.ceil(cam.vw / 16) + 3;
  amb.height = Math.ceil(cam.vh / 16) + 3;
  ambImg = ac.createImageData(amb.width, amb.height);
  v.imageSmoothingEnabled = false;
  mx.imageSmoothingEnabled = false;
}

// ---- 世界の準備 --------------------------------------------------------------
let chunks = new Map(),
  buckets = new Map();
export function setWorld(w) {
  chunks = new Map();
  buckets = new Map();
  for (const p of w.props) {
    const k = (p.x >> 8) + ',' + (p.y >> 8);
    (buckets.get(k) || buckets.set(k, []).get(k)).push(p);
  }
}
function chunk(cx, cy) {
  const k = cx + ',' + cy;
  let c = chunks.get(k);
  if (!c) {
    c = renderChunk(G.world, cx, cy);
    chunks.set(k, c);
    if (chunks.size > 60) chunks.delete(chunks.keys().next().value);
  }
  return c;
}
function* propsIn(x0, y0, x1, y1) {
  for (let cy = y0 >> 8; cy <= y1 >> 8; cy++)
    for (let cx = x0 >> 8; cx <= x1 >> 8; cx++) {
      const b = buckets.get(cx + ',' + cy);
      if (b) for (const p of b) if (!p.gone) yield p;
    }
}

// ---- 光 ----------------------------------------------------------------------
const lightCache = new Map();
const BAY = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];
function lightSprite(r, col) {
  r = Math.max(8, Math.round(r / 6) * 6);
  const k = r + col;
  let c = lightCache.get(k);
  if (c) return c;
  c = document.createElement('canvas');
  c.width = c.height = r * 2;
  const g = c.getContext('2d'),
    im = g.createImageData(r * 2, r * 2),
    n = parseInt(col.slice(1), 16);
  for (let y = 0; y < r * 2; y++)
    for (let x = 0; x < r * 2; x++) {
      const q = Math.hypot(x + 0.5 - r, (y + 0.5 - r) * 1.12) / r;
      if (q >= 1) continue;
      let a = (1 - q) ** 1.5;
      a = Math.floor(a * 9 + BAY[(y & 3) * 4 + (x & 3)] / 16) / 9; // 段階的な光
      const i = (y * r * 2 + x) * 4;
      im.data[i] = n >> 16;
      im.data[i + 1] = (n >> 8) & 255;
      im.data[i + 2] = n & 255;
      im.data[i + 3] = clamp(a, 0, 1) * 255;
    }
  g.putImageData(im, 0, 0);
  lightCache.set(k, c);
  return c;
}
const DAY = [
  [0, [0.44, 0.45, 0.68]],
  [0.2, [0.45, 0.46, 0.69]],
  [0.27, [0.82, 0.62, 0.6]],
  [0.36, [1, 0.96, 0.9]],
  [0.64, [1, 0.95, 0.86]],
  [0.74, [0.92, 0.62, 0.46]],
  [0.82, [0.56, 0.48, 0.68]],
  [1, [0.44, 0.45, 0.68]],
];
export function outdoor() {
  const t = G.clock;
  let i = 0;
  while (DAY[i + 1][0] < t) i++;
  const k = (t - DAY[i][0]) / (DAY[i + 1][0] - DAY[i][0]),
    a = DAY[i][1],
    b = DAY[i + 1][1];
  return [0, 1, 2].map((j) => lerp(a[j], b[j], k));
}
const CAVE = {
  [REG.mine]: [0.33, 0.28, 0.37],
  [REG.moss]: [0.18, 0.31, 0.3],
  [REG.nest]: [0.28, 0.21, 0.37],
  [REG.oilworks]: [0.37, 0.3, 0.25],
  [REG.deep]: [0.38, 0.25, 0.27],
  [REG.arena]: [0.42, 0.27, 0.27],
};
let lights = [];
const light = (x, y, r, col, a = 1) => lights.push(x, y, r, col, a);

function drawLighting(cx, cy) {
  const w = G.world,
    o = outdoor(),
    cold = G.q.main < 5;
  const tx = Math.floor(cx / 16) - 1,
    ty = Math.floor(cy / 16) - 1,
    d = ambImg.data;
  for (let y = 0; y < amb.height; y++)
    for (let x = 0; x < amb.width; x++) {
      const X = clamp(tx + x, 0, w.W - 1),
        Y = clamp(ty + y, 0, w.H - 1),
        i = Y * w.W + X,
        k = w.indoor[i],
        j = (y * amb.width + x) * 4,
        reg = w.nearReg[i];
      const cv = CAVE[reg] || CAVE[REG.mine];
      let f = 1;
      if (k > 0.35 && !G.seen[i]) f = 0.25;
      else if (w.solid[i] && k > 0.35) f = 0.85;
      let r = o[0],
        g = o[1],
        b = o[2];
      if (reg === REG.town) {
        if (cold) {
          r *= 0.95;
          g *= 0.99;
          b *= 1.08;
        } else {
          r *= 1.05;
          g *= 0.98;
          b *= 0.9;
        }
      }
      d[j] = lerp(r, cv[0], k) * f * 255;
      d[j + 1] = lerp(g, cv[1], k) * f * 255;
      d[j + 2] = lerp(b, cv[2], k) * f * 255;
      d[j + 3] = 255;
    }
  ac.putImageData(ambImg, 0, 0);
  lc.globalCompositeOperation = 'source-over';
  lc.imageSmoothingEnabled = true;
  lc.drawImage(amb, tx * 16 - cx, ty * 16 - cy, amb.width * 16, amb.height * 16);
  lc.globalCompositeOperation = 'lighter';
  for (let i = 0; i < lights.length; i += 5) {
    const r = lights[i + 2],
      s = lightSprite(r, lights[i + 3]);
    lc.globalAlpha = lights[i + 4];
    lc.drawImage(s, Math.round(lights[i] - cx - s.width / 2), Math.round(lights[i + 1] - cy - s.width / 2));
  }
  lc.globalAlpha = 1;
  v.globalCompositeOperation = 'multiply';
  v.drawImage(lmap, 0, 0);
  // 灯りのにじみ
  v.globalCompositeOperation = 'lighter';
  const night = 1 - (o[0] + o[1] + o[2]) / 3,
    dark = G.p.dark ? 0.8 : night;
  for (let i = 0; i < lights.length; i += 5) {
    if (lights[i + 3] === '#fff1d8') continue;
    const s = lightSprite(lights[i + 2] * 0.5, lights[i + 3]);
    v.globalAlpha = 0.08 + 0.2 * dark * lights[i + 4];
    v.drawImage(s, Math.round(lights[i] - cx - s.width / 2), Math.round(lights[i + 1] - cy - s.width / 2));
  }
  v.globalAlpha = 1;
  v.globalCompositeOperation = 'source-over';
}

// ---- スプライト ----------------------------------------------------------------
const tints = new Map();
function tinted(cv, col) {
  let m = tints.get(col);
  if (!m) tints.set(col, (m = new WeakMap()));
  let t = m.get(cv);
  if (!t) m.set(cv, (t = tint(cv, col)));
  return t;
}
function put(s, x, y, flip, scale = 1, white, alpha = 1) {
  const cv = white ? tinted(s.cv, white) : s.cv;
  if (alpha !== 1) v.globalAlpha = alpha;
  if (!flip && scale === 1) v.drawImage(cv, Math.round(x - s.ax), Math.round(y - s.ay));
  else {
    v.save();
    v.translate(Math.round(x), Math.round(y));
    v.scale(flip ? -scale : scale, scale);
    v.drawImage(cv, -s.ax, -s.ay);
    v.restore();
  }
  if (alpha !== 1) v.globalAlpha = 1;
}
const shadowCache = new Map();
function shadow(x, y, r) {
  r = Math.round(r);
  let s = shadowCache.get(r);
  if (!s) {
    const p = new Px(r * 2 + 2, r + 2);
    p.ell(r + 1, r / 2 + 1, r, r * 0.45, INK);
    s = p.canvas();
    shadowCache.set(r, s);
  }
  v.globalAlpha = 0.38;
  v.drawImage(s, Math.round(x - r - 1), Math.round(y - r / 2 - 1));
  v.globalAlpha = 1;
}
const halfCache = new Map();
function small(id) {
  let c = halfCache.get(id);
  if (c) return c;
  const src = icon(id);
  c = document.createElement('canvas');
  const n = src.width >> 1;
  c.width = c.height = n;
  const a = src.getContext('2d').getImageData(0, 0, src.width, src.height).data,
    g = c.getContext('2d'),
    im = g.createImageData(n, n);
  for (let y = 0; y < n; y++)
    for (let x = 0; x < n; x++) for (let k = 0; k < 4; k++) im.data[(y * n + x) * 4 + k] = a[((y * 2 + 1) * src.width + x * 2 + 1) * 4 + k];
  g.putImageData(im, 0, 0);
  halfCache.set(id, c);
  return c;
}
const SHOT = {};
function shotSprite(k) {
  if (SHOT[k]) return SHOT[k];
  const p = new Px(16, 16),
    E = C.ember,
    A = C.aether,
    I = C.iron;
  const D = {
    rivet: () => {
      p.rect(4, 7, 7, 2, I[5]);
      p.rect(3, 7, 3, 2, E[3]);
      p.rect(10, 6, 2, 4, I[4]);
    },
    big: () => {
      p.rect(2, 6, 11, 4, I[5]);
      p.rect(1, 7, 5, 2, E[4]);
      p.rect(12, 5, 2, 6, C.brass[4]);
    },
    spike: () => {
      p.rect(1, 7, 11, 2, C.rust[4]);
      p.poly(
        [
          [11, 5],
          [15, 8],
          [11, 11],
        ],
        I[5],
      );
      p.rect(1, 6, 2, 4, C.rust[3]);
    },
    cryo: () => {
      p.ball(8, 8, 5, 5, ['#17466a', '#2a7fae', '#6ac4ea', '#c4f1ff']);
      p.rect(7, 2, 3, 2, I[4]);
    },
    oil: () => {
      p.ball(8, 8, 4, 5, C.oil);
      p.rect(7, 2, 3, 2, C.brass[3]);
    },
    ebolt: () => {
      p.ell(8, 8, 4, 4, A[2]);
      p.ell(8, 8, 3, 3, A[3]);
      p.ell(8, 8, 1.6, 1.6, '#ffffff');
    },
    ice: () => {
      p.poly(
        [
          [8, 3],
          [13, 8],
          [8, 13],
          [3, 8],
        ],
        '#6ac4ea',
      );
      p.rect(7, 6, 2, 4, '#ffffff');
    },
    flask: () => {
      p.ball(8, 9, 4, 4, E);
      p.rect(7, 2, 3, 4, C.cream[3]);
    },
    web: () => {
      p.ell(8, 8, 5, 5, '#978aa8');
      p.ell(8, 8, 3, 3, '#ece6f0');
    },
    rock: () => p.ball(8, 8, 4.5, 4, C.cliff),
  };
  D[k]();
  if (k !== 'ebolt') p.outline();
  return (SHOT[k] = p.canvas());
}
const GLOWSHOT = {
  ebolt: ['#4ae0f0', 26],
  big: ['#ffb45a', 26],
  cryo: ['#6ad0ff', 34],
  ice: ['#6ad0ff', 24],
  flask: ['#ff9433', 34],
  spike: ['#ff9433', 18],
};

function drawProp(p, x, y, fr, warm) {
  const d = PROPS[p.k],
    an = ANIM[p.k],
    f = an ? Math.floor(fr * an[1]) % an[0] : 0,
    fl = G.flags;
  let st = 0,
    vv = p.v;
  if (p.k === 'boiler' || p.k === 'fountain') st = warm;
  else if (p.k === 'waypoint') st = G.wps[p.wp || 'town'];
  else if (p.k === 'chest' || p.k === 'vaultbox' || p.k === 'valve') st = fl[p.id];
  else if (p.k === 'gate') {
    st = fl.gate && !G.gateShut;
    vv = G.q.valves;
  } else if (p.empty) st = 1;
  const s = propSprite(p.k, vv, f, st);
  let a = 1;
  if (s.ay > 52 && !d.flat && G.p.y < p.y && G.p.y > p.y - s.ay + 6 && Math.abs(G.p.x - p.x) < s.cv.width / 2) a = 0.42;
  const jx = p.jolt > 0 ? Math.sin(p.jolt * 90) * 1.6 : 0;
  const bob = p.k === 'journal' || p.k === 'print' || p.k === 'tamlamp' ? Math.round(Math.sin(fr * 3 + p.x) * 1.5) - 2 : 0;
  put(s, x + jx, y + bob, p.flip && !p.id, 1, null, a);
}

const CHIM = {
  boiler: [
    [-37, 134],
    [38, 144],
  ],
  forge: [
    [42, 90],
    [-44, 80],
  ],
  lab: [
    [-34, 86],
    [-23, 78],
  ],
  houseA: [[22, 72]],
  houseB: [[14, 84]],
  houseC: [
    [34, 76],
    [22, 68],
  ],
  loco: [[-43, 68]],
};
const vis = [];
export function render(dt) {
  const p = G.p,
    w = G.world,
    fr = G.time,
    warm = G.q.main >= 5 ? 1 : 0;
  // カメラ
  const look = p.dead || input.touch ? 0 : 0.14,
    mxw = input.mx / cam.css - cam.vw / 2,
    myw = input.my / cam.css - cam.vh / 2;
  // ボス戦では相手も画面に収まるよう、カメラを少し寄せる。下側は HUD に隠れるので視点を下げる
  const b = G.boss?.awake && !p.dead ? G.boss : null,
    bx = b ? clamp((b.x - p.x) * 0.3, -70, 70) : 0,
    by = b ? clamp((b.y - p.y) * 0.3, -44, 44) : 0;
  const gx = clamp(p.x - cam.vw / 2 + mxw * look + bx, 0, w.W * 16 - cam.vw),
    gy = clamp(p.y + 2 - cam.vh / 2 + myw * look + by, 0, w.H * 16 - cam.vh);
  if (G.snapCam) {
    cam.x = gx;
    cam.y = gy;
    G.snapCam = false;
  }
  const k = 1 - Math.exp(-9 * dt);
  cam.x += (gx - cam.x) * k;
  cam.y += (gy - cam.y) * k;
  const sh = G.shake * config.shake,
    cx = Math.round(cam.x + (sh ? R.range(-sh, sh) * 0.5 : 0)),
    cy = Math.round(cam.y + (sh ? R.range(-sh, sh) * 0.5 : 0));
  const X1 = cx + cam.vw,
    Y1 = cy + cam.vh;

  for (let j = Math.max(0, Math.floor(cy / CH)); j * CH < Y1; j++)
    for (let i = Math.max(0, Math.floor(cx / CH)); i * CH < X1; i++) v.drawImage(chunk(i, j), i * CH - cx, j * CH - cy);
  // 進行方向のチャンクを先に焼いておく
  const ahead = [
    Math.floor((p.x + Math.sign(p.vx) * (cam.vw / 2 + 160)) / CH),
    Math.floor((p.y + Math.sign(p.vy) * (cam.vh / 2 + 140)) / CH),
  ];
  if (ahead[0] >= 0 && ahead[1] >= 0 && !chunks.has(ahead.join(','))) chunk(...ahead);

  v.save();
  v.translate(-cx, -cy);
  lights = [];
  vis.length = 0;
  for (const q of propsIn(cx - 110, cy - 10, X1 + 110, Y1 + 160)) {
    const d = PROPS[q.k];
    if (d.light && !q.empty && !(q.k === 'gate' && G.flags.gate)) {
      const [r, col, h, fl] = d.light,
        on = q.k !== 'waypoint' || G.wps[q.wp || 'town'];
      if (on && q.x > cx - r && q.x < X1 + r && q.y > cy - r && q.y - h < Y1 + r) {
        const f = fl ? 1 + (Math.sin(fr * 9 + q.x) * 0.05 + Math.sin(fr * 23 + q.y) * 0.04) * fl : 1,
          cold = q.k === 'boiler' && !warm ? 0.55 : 1;
        light(q.x, q.y - h, r * f * cold, col, q.k === 'lamp' && !warm ? 0.8 : 1);
      }
    }
    if (d.flat) drawProp(q, q.x, q.y, fr, warm);
    else vis.push(q);
    const ch = CHIM[q.k];
    if (ch && q.k !== 'loco' && R.chance(dt * (warm ? 5 : q.k === 'forge' || q.k === 'lab' ? 3 : 1.1))) {
      const c = R.pick(ch);
      G.parts.push({
        x: q.x + (q.flip ? -c[0] : c[0]),
        y: q.y + 2,
        z: c[1],
        vx: 9 + R() * 8,
        vy: 0,
        vz: 16 + R() * 12,
        life: 2.4,
        t: 0,
        size: R.range(3, warm ? 7 : 5),
        col: warm ? '#efe4da' : '#8c8083',
        kind: 'smoke',
        a: 0.32,
        drag: 1,
        high: 1,
      });
    }
  }
  drawZones(fr);
  drawTele(fr);
  for (const q of G.parts) if (q.kind === 'ring') drawRing(q);

  // 奥から手前へ
  for (const o of [
    ...G.enemies.filter((e) => e.x > cx - 70 && e.x < X1 + 70 && e.y > cy - 20 && e.y < Y1 + 90),
    ...G.npcs,
    ...G.walkers,
    ...G.drops,
    ...G.turrets,
  ]) {
    o.isMob = 1;
    vis.push(o);
  }
  if (!p.dead) vis.push(p);
  vis.sort((a, b) => a.y + (a.z0 || 0) - (b.y + (b.z0 || 0)));
  for (const o of vis) {
    if (o === p) drawPlayer(p, fr);
    else if (!o.isMob) drawProp(o, o.x, o.y, fr, warm);
    else if (o.npc) drawNpc(o, fr);
    else if (o.walker) drawWalker(o, fr);
    else if (o.kind) drawDrop(o, fr);
    else if (o.mk && o.rate) {
      shadow(o.x, o.y, 8);
      put(mobSprite('turret', Math.floor(fr * 8) % 4), o.x, o.y, Math.cos(o.ang) < 0, 1, o.fl > 0 ? '#fff3b0' : null);
      light(o.x, o.y - 10, 40, '#ffc46a', 0.7);
      v.fillStyle = INK;
      v.fillRect((o.x - 8) | 0, (o.y + 3) | 0, 16, 2);
      v.fillStyle = C.brass[4];
      v.fillRect((o.x - 8) | 0, (o.y + 3) | 0, (16 * (1 - o.t / o.life)) | 0, 2);
    } else drawEnemy(o, fr);
  }
  for (const b of G.shots) {
    const s = shotSprite(b.sprite),
      a = Math.atan2(b.vy, b.vx) * (b.lob ? 0 : 1) + (b.lob ? b.t * 12 : 0);
    shadow(b.x, b.y, 3);
    v.save();
    v.translate(Math.round(b.x), Math.round(b.y - b.z));
    v.rotate(a);
    v.drawImage(s, -8, -8);
    v.restore();
    const g = GLOWSHOT[b.sprite];
    if (g) light(b.x, b.y - b.z, g[1], g[0], 0.9);
  }
  drawParts(false);
  light(p.x, p.y - 10, (p.dark ? 104 : 60) * (1 + p.S.lightR / 100), '#fff1d8', p.dark ? 0.92 : 0.5);
  if (p.dark) light(p.x, p.y - 10, 44, '#ffcf9a', 0.35);
  v.restore();
  drawLighting(cx, cy);
  v.save();
  v.translate(-cx, -cy);
  drawParts(true);
  v.restore();
  weather(dt, cx, cy);
  mx.imageSmoothingEnabled = false;
  const ox = -Math.round((cam.x - Math.floor(cam.x)) * 0),
    S = cam.scale;
  mx.drawImage(view, ox, 0, cam.vw * S, cam.vh * S);
  overlay(cx, cy, S, fr);
}

function drawPlayer(p, fr) {
  const act = p.act,
    fightPose = act || G.time - p.lastHurt < 0 || p.fightT > G.time;
  if (act) p.fightT = G.time + 1.4;
  const mvA = Math.atan2(p.vy, p.vx),
    moving = p.vx || p.vy,
    look = fightPose || !moving ? p.aim : mvA,
    fc = facing(look),
    dir = fc === 'l' || fc === 'r' ? 's' : fc;
  const f = p.roll > 0 ? 1 : moving ? Math.floor(p.an) % 4 : 0,
    s = humanSprite(p.origin, LOOKS[p.origin], dir, f),
    y = p.y - p.z;
  shadow(p.x, p.y, 8 - p.z * 0.08);
  const al = p.smoke > 0 ? 0.35 : p.inv > 0 && p.roll <= 0 && Math.floor(fr * 20) % 2 ? 0.55 : 1,
    wh = p.hurtT > 0.17 ? '#ffffff' : null;
  if (p.roll > 0) {
    v.save();
    v.translate(Math.round(p.x), Math.round(y - 13));
    v.rotate((1 - p.roll / 0.36) * TAU * (Math.cos(p.rollA) < 0 ? -1 : 1));
    v.scale(0.9, 0.9);
    v.drawImage(s.cv, -s.ax, -s.ay + 13);
    v.restore();
    return;
  }
  const breathe = !moving && Math.sin(fr * 3) > 0 ? 0 : 0;
  const behind = fc === 'u' || (Math.sin(p.aim) < -0.35 && fightPose);
  if (behind) weapon(p, y);
  put(s, p.x, y + breathe, fc === 'l', 1, wh, al);
  if (!behind) weapon(p, y);
  if (p.buff.overdrive > 0) {
    v.globalCompositeOperation = 'lighter';
    put(s, p.x, y, fc === 'l', 1, '#ff7a3a', 0.28 + Math.sin(fr * 14) * 0.1);
    v.globalCompositeOperation = 'source-over';
  }
}
function weapon(p, y) {
  const w = p.S.weapon;
  if (w.none) return;
  const s = weaponCanvas(w.type, Math.min(3, w.tier), !!w.uq),
    act = p.act;
  let a = p.aim,
    ox = 0;
  const left = Math.cos(p.aim) < 0,
    sg = left ? -1 : 1;
  if (act && (act.kind === 'basic' || act.kind === 'skill') && !w.ranged) {
    const k = act.t / act.dur,
      at = act.at / act.dur,
      heavy = w.type === 'hammer',
      d = w.type === 'sword' && p.combo ? -1 : 1;
    a +=
      sg * d * (k < at ? lerp(-0.5, heavy ? -2.3 : -1.8, k / at) : lerp(heavy ? 1.5 : 1.7, 0.7, Math.min(1, ((k - at) / (1 - at)) * 1.1)));
  } else if (act?.kind === 'whirl') a = act.t * 16;
  else if (act?.kind === 'leap') a = -Math.PI / 2 + sg * lerp(-1.4, 1.6, act.t / act.dur);
  else if (w.ranged) ox = act && act.fired ? -3 * (1 - (act.t - act.at) / (act.dur - act.at)) : 0;
  else if (!(p.fightT > G.time)) a = left ? Math.PI * 1.22 : -Math.PI * 0.22;
  else a += sg * 0.55;
  if (w.type === 'gun' && p.reload > 0) a += sg * 0.7;
  v.save();
  v.translate(Math.round(p.x + Math.cos(a) * 5), Math.round(y - 13 + Math.sin(a) * 3));
  v.rotate(a);
  if (Math.cos(a) < 0) v.scale(1, -1);
  v.drawImage(s.cv, -s.ax + ox, -s.ay);
  v.restore();
}
const LIGHTMOB = {
  lantern: ['#ff9433', 62],
  golem: ['#ff7a2a', 58],
  miner: ['#ffe28c', 32],
  drone: ['#ff6a3a', 30],
  mole: ['#ff7a2a', 130],
  widow: ['#f8dd85', 70],
};
function drawEnemy(e, fr) {
  const st =
    e.state === 'wind' || e.state === 'aim' || (e.state === 'jump' && e.st < 0.45) || e.state === 'bite' || e.state === 'spin'
      ? 1
      : e.state === 'rec' && e.st < 0.2
        ? 2
        : e.open > 0
          ? 3
          : 0;
  const stv = ['miner', 'golem', 'mole'].includes(e.k) ? st : st === 1 && ['spider', 'widow', 'lantern'].includes(e.k) ? 1 : 0;
  const f =
    e.moving || e.fly || e.boss || e.k.startsWith('slime')
      ? Math.floor(e.boss || e.k.startsWith('slime') ? e.an * 1 + fr * 4 : e.fly ? fr * 14 : e.an) % 4
      : 0;
  const s = mobSprite(e.k, f, stv),
    z = (e.z || 0) + (e.fly ? Math.sin(fr * 4 + e.hx) * 2 : 0),
    sc = e.scale;
  shadow(e.x, e.y, e.boss === 2 ? 40 : e.boss ? 28 : e.r * 1.25);
  if (e.rank) {
    v.strokeStyle = e.rank === 2 ? '#ffd84a' : '#7fa8ff';
    v.globalAlpha = 0.55 + Math.sin(fr * 5) * 0.2;
    v.beginPath();
    v.ellipse(Math.round(e.x) + 0.5, Math.round(e.y) + 0.5, e.r * 1.7, e.r * 0.8, 0, 0, TAU);
    v.stroke();
    v.globalAlpha = 1;
  }
  if (e.spawnT > 0) {
    const k = 1 - e.spawnT / 0.5;
    v.save();
    v.beginPath();
    v.rect(e.x - 40, e.y - 80, 80, 80);
    v.clip();
    put(s, e.x, e.y + (1 - k) * 26, e.face < 0, sc);
    v.restore();
    return;
  }
  const j = e.stag > 0 && e.state === 'stagger' ? Math.sin(fr * 50) * 1.2 : 0;
  put(s, e.x + j, e.y - z, e.face < 0, sc, e.flash > 0 ? '#ffffff' : null);
  if (e.freeze > 0) put(s, e.x, e.y - z, e.face < 0, sc, '#8fdcff', 0.6);
  else if (st === 1 && Math.floor(fr * 16) % 2) put(s, e.x, e.y - z, e.face < 0, sc, '#ff5a3a', 0.32);
  else if (e.open > 0) put(s, e.x, e.y - z, e.face < 0, sc, '#ff9433', 0.25 + Math.sin(fr * 12) * 0.15);
  else if (e.slow > 0) put(s, e.x, e.y - z, e.face < 0, sc, '#8fdcff', 0.24);
  else if (e.corrode > 0) put(s, e.x, e.y - z, e.face < 0, sc, '#b4d13f', 0.2);
  if (e.state === 'stagger')
    for (let i = 0; i < 3; i++) {
      const a = fr * 5 + i * 2.1;
      v.fillStyle = C.brass[4];
      v.fillRect(Math.round(e.x + Math.cos(a) * e.r * 1.1), Math.round(e.y - e.h - 5 + Math.sin(a) * 3), 2, 2);
    }
  const L = LIGHTMOB[e.k];
  if (L) light(e.x + (e.k === 'miner' ? e.face * 10 : 0), e.y - e.h * 0.6, L[1], L[0], 0.85);
  else if (e.rank) light(e.x, e.y - 8, 34, e.rank === 2 ? '#ffd84a' : '#7fa8ff', 0.5);
  if (e.burn > 0) light(e.x, e.y - 8, 40, '#ff9433', 0.7);
  if (!e.boss && (e.hp < e.maxhp || e.rank)) {
    const wd = e.rank === 2 ? 34 : e.rank ? 26 : 18,
      x = Math.round(e.x - wd / 2),
      y = Math.round(e.y - e.h - 7 - z);
    v.fillStyle = INK;
    v.fillRect(x - 1, y - 1, wd + 2, 4);
    v.fillStyle = e.rank === 2 ? '#ffd84a' : e.rank ? '#7fa8ff' : '#cc4a3e';
    v.fillRect(x, y, Math.max(0, Math.round((wd * e.hp) / e.maxhp)), 2);
    if (e.stun > 5) {
      v.fillStyle = '#fffbe0';
      v.fillRect(x, y + 2, Math.round(wd * Math.min(1, e.stun / 100)), 1);
    }
  }
}
function drawNpc(n, fr) {
  const d = dist(n.x, n.y, G.p.x, G.p.y),
    a = d < 60 ? Math.atan2(G.p.y - n.y, G.p.x - n.x) : n.id === 'vesta' ? Math.PI / 2 : (n.face ?? Math.PI / 2),
    fc = facing(a),
    dir = fc === 'l' || fc === 'r' ? 's' : fc;
  shadow(n.x, n.y, 8);
  put(humanSprite(n.id, LOOKS[n.id], dir, 0), n.x, n.y - (Math.sin(fr * 2 + n.x) > 0.3 ? 0 : 0), fc === 'l');
}
function drawWalker(o, fr) {
  if (o.cat) {
    shadow(o.x, o.y, 6);
    put(mobSprite('cat', o.mv ? Math.floor(fr * 8) % 4 : (Math.floor(fr * 1.5) % 2) * 2), o.x, o.y, o.face < 0);
    return;
  }
  const fc = facing(o.a || 1.5),
    dir = fc === 'l' || fc === 'r' ? 's' : fc;
  shadow(o.x, o.y, 7);
  o.look ||= citizen(o.v);
  put(humanSprite('c' + o.v, o.look, dir, o.mv ? Math.floor(o.an) % 4 : 0), o.x, o.y, fc === 'l');
}
function dropColor(d) {
  return d.kind === 'item'
    ? RARITY[d.item.r]
    : d.kind === 'gold'
      ? '#f8dd85'
      : CORES[d.id]
        ? '#74e2ea'
        : CATALYSTS[d.id]
          ? '#f0ac74'
          : '#c9c2b4';
}
function drawDrop(d, fr) {
  shadow(d.x, d.y, 5);
  const c = small(d.kind === 'item' ? d.item.base + (d.item.uq ? '!u' : '') : d.kind === 'gold' ? 'gold' : d.id),
    y = d.y - d.z - (d.z > 0 ? 0 : 1 + Math.sin(fr * 4 + d.x) * 1.2);
  const col = dropColor(d),
    rare = (d.kind === 'item' && d.item.r >= 2) || CORES[d.id];
  if (rare && d.z <= 0) {
    v.globalCompositeOperation = 'lighter';
    const h = 74;
    for (let i = 0; i < 3; i++) {
      v.globalAlpha = 0.1 + i * 0.09 + Math.sin(fr * 4) * 0.02;
      v.fillStyle = col;
      v.fillRect(Math.round(d.x - 3 + i), Math.round(d.y - h + i * 10), 7 - i * 2, h - i * 10);
    }
    v.globalAlpha = 1;
    v.globalCompositeOperation = 'source-over';
    light(d.x, d.y - 10, 56, col, 0.9);
  }
  v.drawImage(c, Math.round(d.x - c.width / 2), Math.round(y - c.height + 3));
}
function drawZones(fr) {
  for (const z of G.zones) {
    const k = Math.min(1, z.t * 6) * Math.min(1, (z.life - z.t) * 2),
      r = z.r * k;
    if (r < 2) continue;
    const col =
      {
        oil: '#14111f',
        slick: '#14111f',
        fire: '#6e1c12',
        acid: '#40551a',
        steam: '#e8dcd0',
        magnet: '#4b2c63',
        web: '#8d7fa8',
        frost: '#2a7fae',
      }[z.kind] || '#444';
    v.globalAlpha = z.kind === 'steam' ? 0.12 : z.kind === 'magnet' ? 0.4 : 0.72;
    v.fillStyle = col;
    for (let y = -Math.ceil(r * 0.8); y <= r * 0.8; y += 1) {
      const q = 1 - (y / (r * 0.8)) ** 2;
      if (q <= 0) continue;
      const w = Math.sqrt(q) * r * (0.92 + hash2(Math.round(z.seed * 9), y >> 1, 3) * 0.14);
      v.fillRect(Math.round(z.x - w), Math.round(z.y + y), Math.round(w * 2), 1);
    }
    v.globalAlpha = 1;
    if (z.kind === 'oil') {
      v.fillStyle = '#6a5a88';
      for (let i = 0; i < 4; i++) {
        const a = z.seed + i * 1.7;
        v.globalAlpha = 0.5 + Math.sin(fr * 2 + i) * 0.3;
        v.fillRect(Math.round(z.x + Math.cos(a) * r * 0.5), Math.round(z.y + Math.sin(a) * r * 0.4), 6, 1);
      }
      v.globalAlpha = 1;
    }
    if (z.kind === 'fire') light(z.x, z.y - 6, z.r * 2.4, '#ff8a3a', 0.8 * k);
    if (z.kind === 'magnet') {
      light(z.x, z.y - 6, z.r * 1.5, '#b57fd0', 0.9);
      v.strokeStyle = '#d5a4dc';
      for (let i = 0; i < 3; i++) {
        const q = r * (1 - ((fr * 0.9 + i / 3) % 1));
        v.beginPath();
        v.ellipse(z.x, z.y, q, q * 0.8, 0, 0, TAU);
        v.stroke();
      }
    }
  }
}
function drawTele(fr) {
  for (const t of G.tele) {
    if (t.hidden) continue;
    const k = clamp(t.t / t.dur, 0, 1);
    v.fillStyle = v.strokeStyle = t.col || '#ff5a3a';
    const bl = 0.22 + (k > 0.75 && Math.floor(fr * 20) % 2 ? 0.2 : 0);
    if (t.shape === 'line') {
      v.save();
      v.translate(t.x, t.y);
      v.rotate(t.ang);
      v.globalAlpha = bl * 0.8;
      v.fillRect(0, -t.w / 2, t.len, t.w);
      v.globalAlpha = bl;
      v.fillRect(0, -t.w / 2, t.len * k, t.w);
      v.globalAlpha = 0.8;
      v.strokeRect(0, -t.w / 2, t.len, t.w);
      v.restore();
    } else if (t.shape === 'cone') {
      for (const [q, a] of [
        [1, bl * 0.8],
        [k, bl],
      ]) {
        v.globalAlpha = a;
        v.beginPath();
        v.moveTo(t.x, t.y);
        v.arc(t.x, t.y, t.r * q, t.ang - t.arc, t.ang + t.arc);
        v.fill();
      }
      v.globalAlpha = 0.8;
      v.beginPath();
      v.moveTo(t.x, t.y);
      v.arc(t.x, t.y, t.r, t.ang - t.arc, t.ang + t.arc);
      v.closePath();
      v.stroke();
    } else {
      v.globalAlpha = bl * 0.8;
      v.beginPath();
      v.ellipse(t.x, t.y, t.r, t.r * 0.86, 0, 0, TAU);
      v.fill();
      v.globalAlpha = bl;
      v.beginPath();
      v.ellipse(t.x, t.y, t.r * k, t.r * k * 0.86, 0, 0, TAU);
      v.fill();
      v.globalAlpha = 0.85;
      v.beginPath();
      v.ellipse(t.x, t.y, t.r, t.r * 0.86, 0, 0, TAU);
      v.stroke();
      if (t.falling) {
        v.globalAlpha = 1;
        const s = shotSprite('rock');
        v.save();
        v.translate(t.x, t.y - (1 - k) * 190);
        v.scale(1.7, 1.7);
        v.drawImage(s, -8, -10);
        v.restore();
      }
    }
    v.globalAlpha = 1;
  }
}
function drawRing(q) {
  const k = q.t / q.life;
  v.strokeStyle = q.col;
  v.globalAlpha = (1 - k) * 0.95;
  v.lineWidth = k < 0.4 ? 3 : k < 0.7 ? 2 : 1;
  const r = q.r * (0.25 + 0.75 * Math.sqrt(k));
  v.beginPath();
  v.ellipse(q.x, q.y, r, r * 0.8, 0, 0, TAU);
  v.stroke();
  v.lineWidth = 1;
  v.globalAlpha = 1;
  if (k < 0.5) light(q.x, q.y, q.r * 1.7, q.col, 0.6 * (1 - k * 2));
}
/** glow=true は照明の後に重ねる発光体だけ */
function drawParts(glow) {
  for (const q of G.parts) {
    if (q.kind === 'ring') continue;
    const lit = q.glow || q.kind === 'bolt' || q.kind === 'slash';
    if (!!lit !== glow) continue;
    const k = q.t / q.life,
      x = Math.round(q.x),
      y = Math.round(q.y - q.z);
    if (q.kind === 'px') {
      v.fillStyle = q.col;
      v.fillRect(x, y, q.size, q.size);
    } else if (q.kind === 'smoke') {
      v.globalAlpha = q.a * (1 - k);
      v.fillStyle = q.col;
      const r = Math.round(q.size * (0.7 + k * 0.9));
      v.fillRect(x - r, y - r + 1, r * 2, r * 2 - 2);
      v.fillRect(x - r + 1, y - r, r * 2 - 2, r * 2);
      v.globalAlpha = 1;
    } else if (q.kind === 'gear') {
      v.save();
      v.translate(x, y);
      v.rotate(q.t * 9);
      v.fillStyle = INK;
      v.fillRect(-q.size, -q.size, q.size * 2, q.size * 2);
      v.fillStyle = q.col;
      v.fillRect(-q.size + 1, -q.size + 1, q.size * 2 - 2, q.size * 2 - 2);
      v.restore();
    } else if (q.kind === 'slash') {
      const a0 = q.ang - q.arc * q.dir,
        a1 = q.ang + q.arc * q.dir,
        h = a0 + (a1 - a0) * Math.min(1, k * 1.7),
        tl = a0 + (a1 - a0) * Math.max(0, k * 1.7 - 0.7);
      v.fillStyle = q.col;
      const n = 16;
      for (let i = 0; i <= n; i++) {
        const u = i / n,
          a = tl + (h - tl) * u,
          th = Math.ceil(u * 5);
        v.globalAlpha = (0.3 + 0.7 * u) * (1 - k * 0.6);
        for (let j = 0; j < th; j++) {
          const r = q.r - j * 1.6;
          v.fillRect(Math.round(q.x + Math.cos(a) * r), Math.round(q.y - 9 + Math.sin(a) * r * 0.86), 2, 2);
        }
      }
      v.globalAlpha = 1;
    } else if (q.kind === 'bolt') {
      v.globalAlpha = 1 - k;
      for (const [c, w] of [
        [q.col, q.w + 2],
        ['#ffffff', q.w],
      ]) {
        v.strokeStyle = c;
        v.lineWidth = w;
        v.globalAlpha = (1 - k) * (w > q.w ? 0.5 : 1);
        v.beginPath();
        q.pts.forEach((a, i) => (i ? v.lineTo(a[0], a[1]) : v.moveTo(a[0], a[1])));
        v.stroke();
      }
      v.lineWidth = 1;
      v.globalAlpha = 1;
    }
  }
}
const flakes = Array.from({ length: 70 }, () => ({ x: Math.random(), y: Math.random(), s: Math.random() }));
function weather(dt, cx, cy) {
  if (G.p.dark) return;
  const warm = G.q.main >= 5 && G.region === REG.town;
  for (const f of flakes) {
    f.y += dt * (0.03 + f.s * 0.05);
    f.x += dt * (0.02 + Math.sin(G.time + f.s * 9) * 0.02);
    if (f.y > 1) f.y -= 1;
    if (f.x > 1) f.x -= 1;
    const x = (((f.x * cam.vw * 1.4 - cx * 0.6) % cam.vw) + cam.vw) % cam.vw,
      y = (((f.y * cam.vh * 1.4 - cy * 0.6) % cam.vh) + cam.vh) % cam.vh;
    v.globalAlpha = 0.25 + f.s * 0.3;
    v.fillStyle = warm ? '#ffb45a' : '#c9c2c4';
    v.fillRect(x | 0, y | 0, f.s > 0.7 ? 2 : 1, 1);
  }
  v.globalAlpha = 1;
}

// ---- 高解像度の文字と印 ----------------------------------------------------------
function label(s, x, y, size, col, o = {}) {
  mx.font = `${size}px ${FONT}`;
  const w = mx.measureText(s).width;
  if (o.box) {
    mx.fillStyle = o.hover ? 'rgba(58,40,30,.95)' : 'rgba(14,10,18,.82)';
    mx.fillRect(x - w / 2 - 6, y - size * 0.82, w + 12, size * 1.35);
    mx.strokeStyle = o.hover ? '#fff' : col;
    mx.lineWidth = Math.max(1, cam.dpr);
    mx.globalAlpha = o.hover ? 1 : 0.65;
    mx.strokeRect(x - w / 2 - 6, y - size * 0.82, w + 12, size * 1.35);
    mx.globalAlpha = 1;
  } else {
    mx.fillStyle = INK;
    for (const [a, b] of [
      [-1, 0],
      [1, 0],
      [0, -1],
      [0, 1],
      [1, 1],
      [-1, 1],
    ])
      mx.fillText(s, x - w / 2 + a * o.k, y + b * o.k + size * 0.1);
  }
  mx.fillStyle = col;
  mx.fillText(s, x - w / 2, y + size * 0.1);
  return w;
}
function overlay(cx, cy, S, fr) {
  const D = cam.dpr,
    base = Math.round((input.touch ? 13 : 16) * D),
    k = Math.max(1, Math.round(D)),
    X = (x) => (x - cx) * S,
    Y = (y) => (y - cy) * S;
  mx.textBaseline = 'middle';
  // 地面の装備の名札。重ならないように積む
  const rects = [];
  G.hoverDrop = null;
  const hx = input.mx * D,
    hy = input.my * D;
  const ds = G.drops
    .filter(
      (d) =>
        d.z <= 0 &&
        (d.kind === 'item' || CORES[d.id] || CATALYSTS[d.id]) &&
        d.x > cx &&
        d.x < cx + cam.vw &&
        d.y > cy &&
        d.y < cy + cam.vh + 10,
    )
    .sort((a, b) => b.y - a.y)
    .slice(0, 40);
  for (const d of ds) {
    const nm = d.kind === 'item' ? itemName(d.item) : ALL_GOODS[d.id].name + (d.n > 1 ? ` ×${d.n}` : '');
    mx.font = `${base}px ${FONT}`;
    const w = mx.measureText(nm).width + 14,
      h = base * 1.45,
      x = X(d.x);
    let y = Y(d.y - 13),
      g = 0;
    while (g++ < 14 && rects.some((r) => Math.abs(r.x - x) < (r.w + w) / 2 && Math.abs(r.y - y) < h)) y -= h * 0.55;
    rects.push({ x, y, w });
    const hov = d.kind === 'item' && !input.touch && Math.abs(hx - x) < w / 2 && Math.abs(hy - y) < h / 2;
    if (hov) G.hoverDrop = d;
    label(nm, x, y, base, dropColor(d), { box: true, hover: hov || d === G.nearDrop });
  }
  // 人物名とクエスト印
  for (const n of G.npcs) {
    if (n.x < cx - 30 || n.x > cx + cam.vw + 30 || n.y < cy || n.y > cy + cam.vh + 40) continue;
    const m = npcMark(n.id);
    label(NPCS[n.id].name, X(n.x), Y(n.y - 38), base, '#f8dd85', { k });
    if (m) label(m, X(n.x), Y(n.y - 48 - Math.abs(Math.sin(fr * 3)) * 3), base * 1.9, m === '!' ? '#ffd84a' : '#74e2ea', { k });
  }
  for (const o of G.walkers) if (o.bark && o.barkT > 0) label(o.bark, X(o.x), Y(o.y - 36), base * 0.95, '#e4d2a8', { box: true });
  for (const e of G.enemies)
    if (e.rank && !e.dead && e.awake && !e.boss) label(e.name, X(e.x), Y(e.y - e.h - 13), base, RARITY[e.rank === 2 ? 2 : 1], { k });
  // ダメージ数字
  for (const t of G.texts) {
    const u = t.t / t.life,
      s = (t.big ? 1.45 : 1.05) * base * (u < 0.12 ? 1.5 - u * 4 : 1);
    mx.globalAlpha = u > 0.65 ? 1 - (u - 0.65) / 0.35 : 1;
    label(t.s, X(t.x + t.vx * t.t), Y(t.y - t.z - 22 * Math.sqrt(u)), s, t.col, { k });
  }
  mx.globalAlpha = 1;
  // 調べられるもの
  const o = G.near;
  if (o && !G.lock) {
    const s = o === G.nearDrop ? null : promptFor(o);
    if (s) {
      const top = o.npc ? 58 : { waypoint: 56, gate: 84, valve: 54, tunnel: 70, loco: 74, sign: 40, chest: 34, vaultbox: 44 }[o.k] || 30;
      label(input.touch ? s : `F  ${s}`, X(o.x), Y(o.y - top), base * 1.05, '#fffbe0', { box: true });
    }
  }
  // 目標の方角
  if (!G.lock)
    for (const t of questTargets()) {
      const x = X(t.p[0]),
        y = Y(t.p[1] - 14),
        W = main.width,
        H = main.height,
        m = 46 * D;
      if (x > m && x < W - m && y > m && y < H - m * 2.2) continue;
      const a = Math.atan2(t.p[1] - G.p.y, t.p[0] - G.p.x),
        kx = (W / 2 - m) / Math.abs(Math.cos(a) || 1e-6),
        ky = (H / 2 - m * 2.1) / Math.abs(Math.sin(a) || 1e-6),
        q = Math.min(kx, ky);
      mx.save();
      mx.translate(W / 2 + Math.cos(a) * q, H / 2 + Math.sin(a) * q - m * 0.4);
      mx.rotate(a);
      mx.globalAlpha = t.main ? 0.9 : 0.55;
      mx.fillStyle = INK;
      const z = (t.main ? 11 : 8) * D;
      mx.beginPath();
      mx.moveTo(z + 2 * D, 0);
      mx.lineTo(-z, -z * 0.9);
      mx.lineTo(-z * 0.4, 0);
      mx.lineTo(-z, z * 0.9);
      mx.fill();
      mx.fillStyle = t.main ? '#ffd84a' : '#74e2ea';
      mx.beginPath();
      mx.moveTo(z - D, 0);
      mx.lineTo(-z * 0.75, -z * 0.6);
      mx.lineTo(-z * 0.25, 0);
      mx.lineTo(-z * 0.75, z * 0.6);
      mx.fill();
      mx.restore();
    }
  // 銃の残弾 / 帰還ゲージ
  const p = G.p;
  if (!p.dead) {
    if (p.S.weapon.type === 'gun') {
      for (let i = 0; i < 6; i++) {
        mx.fillStyle = INK;
        mx.fillRect(X(p.x) + (i - 3) * 4 * D - D, Y(p.y + 7) - D, 4 * D, 7 * D);
        mx.fillStyle =
          p.reload > 0
            ? i / 6 < 1 - p.reload / (0.75 / p.S.aspd)
              ? '#a87328'
              : '#332b2e'
            : i < p.ammo
              ? p.ammo === 1
                ? '#ff9433'
                : '#f8dd85'
              : '#332b2e';
        mx.fillRect(X(p.x) + (i - 3) * 4 * D, Y(p.y + 7), 2 * D, 5 * D);
      }
    } else if (p.S.weapon.type === 'sword' && p.rpm > 0.02) {
      mx.fillStyle = INK;
      mx.fillRect(X(p.x) - 13 * D, Y(p.y + 7), 26 * D, 4 * D);
      mx.fillStyle = p.rpm > 0.9 ? '#ff9433' : '#f8dd85';
      mx.fillRect(X(p.x) - 12 * D, Y(p.y + 7) + D, 24 * D * p.rpm, 2 * D);
    } else if (p.S.weapon.type === 'hammer')
      for (let i = 0; i < 2; i++) {
        mx.fillStyle = INK;
        mx.fillRect(X(p.x) + (i ? 1 : -9) * D, Y(p.y + 7), 8 * D, 4 * D);
        mx.fillStyle = p.combo > i ? '#ff9433' : '#332b2e';
        mx.fillRect(X(p.x) + (i ? 2 : -8) * D, Y(p.y + 7) + D, 6 * D, 2 * D);
      }
    if (p.recall > 0) {
      mx.fillStyle = INK;
      mx.fillRect(X(p.x) - 30 * D, Y(p.y - 46), 60 * D, 6 * D);
      mx.fillStyle = '#74e2ea';
      mx.fillRect(X(p.x) - 29 * D, Y(p.y - 46) + D, 58 * D * Math.min(1, p.recall / 1.5), 4 * D);
    }
  }
}
