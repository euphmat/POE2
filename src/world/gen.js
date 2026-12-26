// 世界生成。街は手置き、灰の原と坑道はシードで地形が揺らぐ。
// DOM に依存しないので Node のテストからもそのまま呼べる。
import { RNG, T, fbm, vnoise, dist } from '../core/util.js';
import { PROPS, REG, GR } from './propdefs.js';

export const W = 280,
  H = 150;

const segDist = (px, py, ax, ay, bx, by) => {
  const dx = bx - ax,
    dy = by - ay,
    l = dx * dx + dy * dy || 1;
  let t = ((px - ax) * dx + (py - ay) * dy) / l;
  t = t < 0 ? 0 : t > 1 ? 1 : t;
  return Math.hypot(px - ax - dx * t, py - ay - dy * t);
};

/** 物語に必要な場所へ必ず歩いて行ける世界だけを返す。同じシードなら結果は常に同じ */
export function generate(seed) {
  for (let i = 0; ; i++) {
    const w = build(seed + i * 104729);
    if (i > 20 || playable(w)) {
      w.seed = seed;
      w.tries = i + 1;
      return w;
    }
  }
}
const KEY_PROPS = ['valve', 'journal', 'print', 'tamlamp', 'waypoint', 'chest', 'vaultbox', 'stash'];
export function playable(w) {
  const near = (seen, x, y, r) => {
    const gx = Math.floor(x / 8),
      gy = Math.floor(y / 8);
    for (let dy = -r; dy <= r; dy++) for (let dx = -r; dx <= r; dx++) if (seen[(gy + dy) * w.GW + gx + dx]) return true;
    return false;
  };
  const keys = w.props.filter((p) => KEY_PROPS.includes(p.k));
  const doors = w.props.filter((p) => p.k === 'gate' || p.k === 'crack');
  let seen = flood(w, ...w.marks.start);
  if (!keys.every((p) => p.id === 'c_vault' || near(seen, p.x, p.y + 4, 3))) return false;
  doors.forEach((d) => w.stamp(d, false));
  seen = flood(w, ...w.marks.start);
  doors.forEach((d) => w.stamp(d, true));
  return keys.every((p) => near(seen, p.x, p.y + 4, 3)) && w.spawns.every((s) => near(seen, s.x, s.y, 2)) && near(seen, ...w.marks.boss, 2);
}

function build(seed) {
  const rng = RNG(seed);
  const S = seed % 9973;
  const n = W * H,
    id = (x, y) => y * W + x;
  const solid = new Uint8Array(n).fill(1);
  const ground = new Uint8Array(n);
  const region = new Uint8Array(n);
  const props = [],
    spawns = [],
    pois = [],
    npcs = [],
    walkers = [];
  const marks = {};
  const add = (k, tx, ty, extra = {}) => {
    const p = { k, x: Math.round(tx * T), y: Math.round(ty * T), v: rng.int(0, 999), ...extra };
    props.push(p);
    return p;
  };
  const j = (v, a) => v + rng.int(-a, a);

  // ---- 街（手置き） ------------------------------------------------------
  for (let y = 50; y <= 104; y++)
    for (let x = 14; x <= 77; x++) {
      const w = (fbm(x * 0.13, y * 0.13, S) - 0.5) * 6;
      const inX = x > 17 + w && x < 77,
        inY = y > 53 + w && y < 101 + w;
      const corner = Math.max(0, 27 - x + w) + Math.max(0, 60 - y) < 11 && Math.max(0, 27 - x) + Math.max(0, y - 94) < 9;
      if (inX && inY && corner) {
        solid[id(x, y)] = 0;
        region[id(x, y)] = REG.town;
        ground[id(x, y)] = GR.cobble;
      }
    }

  // ---- 灰の原 ------------------------------------------------------------
  const fblobs = [
    [86, 78, 12],
    [100, 74, 14],
    [110, 60, 12],
    [114, 44, 13],
    [126, 72, 14],
    [102, 97, 12],
    [122, 100, 12],
    [140, 68, 11],
    [137, 46, 9],
    [149, 70, 7],
    [92, 60, 8],
  ];
  for (let y = 20; y < 126; y++)
    for (let x = 77; x < 156; x++) {
      let m = 9;
      for (const [bx, by, r] of fblobs) m = Math.min(m, dist(x, y, bx, by) / r);
      m += (fbm(x * 0.11, y * 0.11, S + 3) - 0.5) * 0.75;
      if (m < 1 && x < 154) {
        solid[id(x, y)] = 0;
        region[id(x, y)] = REG.field;
        ground[id(x, y)] = fbm(x * 0.09, y * 0.09, S + 5) > 0.56 ? GR.grass : GR.ash;
      }
    }
  // ---- 坑道 --------------------------------------------------------------
  const ax = 250 + rng.int(-2, 2);
  const qy = j(42, 2);
  const rooms = {
    entrance: { x: 162, y: 70, rx: 7, ry: 5.5, reg: 'mine' },
    hubA: { x: j(179, 2), y: j(72, 2), rx: 9, ry: 7, reg: 'mine' },
    quarry: { x: j(186, 2), y: qy, rx: 10, ry: 8, reg: 'mine' },
    vault: { x: 164, y: qy, rx: 4.5, ry: 3.6, reg: 'mine' },
    moss: { x: j(210, 2), y: j(26, 2), rx: 12, ry: 8.5, reg: 'moss' },
    side: { x: j(171, 2), y: j(97, 2), rx: 6, ry: 5, reg: 'mine' },
    mid: { x: j(199, 2), y: j(74, 3), rx: 6, ry: 5, reg: 'mine' },
    nest: { x: j(194, 2), y: j(116, 2), rx: 12, ry: 9.5, reg: 'nest' },
    oil: { x: j(227, 2), y: j(107, 2), rx: 14, ry: 10.5, reg: 'oilworks' },
    hubB: { x: j(220, 2), y: j(71, 2), rx: 9, ry: 7, reg: 'deep' },
    ante: { x: ax, y: 73, rx: 8, ry: 5.5, reg: 'deep' },
    arena: { x: ax, y: 44, rx: 16, ry: 12, reg: 'arena' },
    cache: { x: 254, y: j(105, 2), rx: 5.5, ry: 4.5, reg: 'deep' },
  };
  const halls = [
    ['entrance', 'hubA', 2.6],
    ['hubA', 'quarry', 2.2],
    ['quarry', 'moss', 2.1],
    ['hubA', 'side', 2.1],
    ['side', 'nest', 2.2],
    ['hubA', 'mid', 2.3],
    ['mid', 'hubB', 2.3],
    ['nest', 'oil', 2.2],
    ['oil', 'hubB', 2.3],
    ['moss', 'hubB', 2.1],
    ['hubB', 'ante', 2.5],
    ['oil', 'cache', 1.9],
  ];
  const carve = (x, y, reg, g) => {
    const i = id(x, y);
    if (solid[i]) {
      solid[i] = 0;
      region[i] = REG[reg];
      ground[i] = g;
    }
  };
  const floorOf = { mine: GR.rock, moss: GR.moss, nest: GR.web, oilworks: GR.sludge, deep: GR.iron, arena: GR.iron };
  for (const k in rooms) {
    const r = rooms[k];
    for (let y = Math.floor(r.y - r.ry - 3); y <= r.y + r.ry + 3; y++)
      for (let x = Math.floor(r.x - r.rx - 3); x <= r.x + r.rx + 3; x++) {
        const wob = k === 'arena' ? 0.12 : 0.55;
        const m = Math.hypot((x - r.x) / r.rx, (y - r.y) / r.ry) + (fbm(x * 0.2, y * 0.2, S + 11) - 0.5) * wob;
        if (m < 1) carve(x, y, r.reg, floorOf[r.reg]);
      }
  }
  const hall = (a, b, w, reg) => {
    // 途中で一度折れ、うねる坑道
    const mx = (a.x + b.x) / 2 + rng.range(-4, 4),
      my = (a.y + b.y) / 2 + rng.range(-4, 4);
    const x0 = Math.floor(Math.min(a.x, b.x, mx) - 6),
      x1 = Math.ceil(Math.max(a.x, b.x, mx) + 6);
    const y0 = Math.floor(Math.min(a.y, b.y, my) - 6),
      y1 = Math.ceil(Math.max(a.y, b.y, my) + 6);
    for (let y = Math.max(2, y0); y <= Math.min(H - 3, y1); y++)
      for (let x = Math.max(155, x0); x <= Math.min(W - 3, x1); x++) {
        const wx = x + (fbm(x * 0.12, y * 0.12, S + 21) - 0.5) * 7,
          wy = y + (fbm(x * 0.12, y * 0.12, S + 33) - 0.5) * 7;
        const d = Math.min(segDist(wx, wy, a.x, a.y, mx, my), segDist(wx, wy, mx, my, b.x, b.y));
        if (d < w) carve(x, y, reg, floorOf[reg]);
      }
  };
  for (const [a, b, w] of halls) {
    const reg = rooms[b].reg === 'deep' || rooms[a].reg === 'deep' ? 'deep' : 'mine';
    hall(rooms[a], rooms[b], w, reg);
  }
  // 坑口：山肌から玄関の広間へまっすぐ
  for (let x = 148; x < 163; x++)
    for (let y = 68; y <= 72; y++) {
      const i = id(x, y);
      solid[i] = 0;
      if (x >= 154) {
        region[i] = REG.mine;
        ground[i] = GR.rock;
      } else {
        region[i] = REG.field;
        ground[i] = GR.road;
      }
    }
  // ボスの間へ続く縦の通路（圧力扉がふさぐ）
  for (let y = 52; y < 72; y++)
    for (let x = ax - 6; x <= ax + 6; x++) {
      const i = id(x, y);
      if (Math.abs(x - ax + 0.5) <= 2) {
        solid[i] = 0;
        region[i] = y < 62 ? REG.arena : REG.deep;
        ground[i] = GR.iron;
      } else if (y >= 58 && y < 66) {
        solid[i] = 1;
        region[i] = 0;
      }
    }
  // 隠し部屋への横穴（ひび割れた壁がふさぐ）
  for (let x = 164; x < 184; x++) for (let y = qy - 1; y <= qy + 1; y++) carve(x, y, 'mine', GR.rock);
  for (let x = 170; x <= 174; x++)
    for (const y of [qy - 4, qy - 3, qy - 2, qy + 2, qy + 3, qy + 4]) {
      solid[id(x, y)] = 1;
      region[id(x, y)] = 0;
    }

  // 斜めの隙間や1マスの突起をならす
  for (let it = 0; it < 2; it++) {
    const src = solid.slice();
    for (let y = 2; y < H - 2; y++)
      for (let x = 2; x < W - 2; x++) {
        let c = 0,
          reg = 0,
          g = 0;
        for (let dy = -1; dy <= 1; dy++)
          for (let dx = -1; dx <= 1; dx++)
            if (dx || dy) {
              const i = id(x + dx, y + dy);
              if (src[i]) c++;
              else {
                reg = region[i];
                g = ground[i];
              }
            }
        const i = id(x, y);
        if (src[i] && c <= 3 && x !== 77) {
          solid[i] = 0;
          region[i] = reg;
          ground[i] = g;
        } else if (!src[i] && c >= 6 && region[i] !== REG.town) {
          solid[i] = 1;
          region[i] = 0;
        }
      }
  }
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (x < 2 || y < 2 || x > W - 3 || y > H - 3) solid[id(x, y)] = 1;

  // 本土から切れた飛び地は埋める
  const land = new Uint8Array(n),
    queue = [id(46, 78)];
  land[queue[0]] = 1;
  while (queue.length) {
    const c = queue.pop();
    for (const d of [1, -1, W, -W])
      if (!solid[c + d] && !land[c + d]) {
        land[c + d] = 1;
        queue.push(c + d);
      }
  }
  for (let i = 0; i < n; i++)
    if (!land[i]) {
      solid[i] = 1;
      region[i] = 0;
    }

  // ---- 地面の塗り分け ----------------------------------------------------
  const paint = (cx, cy, r, g, only) => {
    for (let y = Math.floor(cy - r - 2); y <= cy + r + 2; y++)
      for (let x = Math.floor(cx - r - 2); x <= cx + r + 2; x++) {
        if (x < 0 || y < 0 || x >= W || y >= H) continue;
        const i = id(x, y);
        if (!solid[i] && (only === undefined || region[i] === only) && dist(x, y, cx, cy) + (vnoise(x * 0.5, y * 0.5, S) - 0.5) * 2 < r)
          ground[i] = g;
      }
  };
  const road = (pts, r) => {
    for (let k = 0; k + 1 < pts.length; k++) {
      const [a, b] = [pts[k], pts[k + 1]],
        len = Math.ceil(dist(...a, ...b));
      for (let t = 0; t <= len; t++) paint(a[0] + ((b[0] - a[0]) * t) / len, a[1] + ((b[1] - a[1]) * t) / len, r, GR.road);
    }
  };
  road(
    [
      [48, 78],
      [78, 78],
      [88, 79],
      [100, 74],
      [114, 71],
      [128, 73],
      [140, 69],
      [152, 70],
    ],
    1.9,
  );
  road(
    [
      [104, 73],
      [108, 60],
      [113, 50],
    ],
    1.2,
  );
  road(
    [
      [126, 73],
      [134, 60],
      [137, 48],
    ],
    1.2,
  );
  road(
    [
      [100, 75],
      [102, 88],
      [104, 95],
    ],
    1.2,
  );
  road(
    [
      [118, 72],
      [121, 88],
      [122, 98],
    ],
    1.2,
  );
  road(
    [
      [46, 78],
      [36, 66],
    ],
    1.6,
  );
  road(
    [
      [46, 78],
      [34, 90],
    ],
    1.4,
  );
  road(
    [
      [48, 80],
      [60, 91],
    ],
    1.4,
  );
  road(
    [
      [54, 76],
      [61, 71],
    ],
    1.4,
  );
  for (let y = 66; y < 84; y++) for (let x = 36; x < 58; x++) if (Math.hypot((x - 46.5) / 9, (y - 75) / 7) < 1) ground[id(x, y)] = GR.plate;
  for (let y = 59; y < 64; y++) for (let x = 26; x < 40; x++) if (!solid[id(x, y)]) ground[id(x, y)] = GR.plank;
  // 黒油の湖と、渡し板
  const O = rooms.oil;
  for (let y = 0; y < H; y++)
    for (let x = 0; x < W; x++) {
      const i = id(x, y);
      if (solid[i] || region[i] !== REG.oilworks) continue;
      const m = Math.hypot((x - O.x - 2) / 7.5, (y - O.y) / 4.6) + (fbm(x * 0.25, y * 0.25, S + 41) - 0.5) * 0.5;
      if (m < 1) ground[i] = Math.abs(y - O.y) <= 1 ? GR.plank : GR.oil;
    }
  // 南の峡谷（落ちた鉄橋）
  for (let y = 104; y < 124; y++)
    for (let x = 108; x < 138; x++)
      if (!solid[id(x, y)] && region[id(x, y)] === REG.field && y > 107 + (vnoise(x * 0.4, 3, S) - 0.5) * 2.4) ground[id(x, y)] = GR.chasm;
  // 深部は岩と鉄板がまだらに混じる
  for (let i = 0; i < n; i++)
    if (!solid[i] && region[i] === REG.deep && fbm((i % W) * 0.17, Math.floor(i / W) * 0.17, S + 51) < 0.47) ground[i] = GR.rock;

  // ---- 街の置物 ----------------------------------------------------------
  marks.start = [31 * T, 63.4 * T];
  const boiler = add('boiler', 46.5, 74);
  add('station', 33, 59.4);
  add('loco', 21.5, 57);
  add('buffer', 41, 57.2);
  add('wagon', 49, 61.5, { flip: true });
  add('forge', 62, 69);
  add('anvil', 58.2, 71.6);
  add('lab', 32, 87.4);
  add('shop', 61, 88.6);
  add('houseA', 24, 72);
  add('houseC', 45, 95.5);
  add('houseB', 25, 95);
  add('houseB', 70.5, 95.8);
  add('houseA', 71, 86, { flip: true });
  add('houseC', 70, 61.5, { flip: true });
  add('houseB', 56, 60.5);
  add('stash', 52.6, 77.6);
  add('waypoint', 40.5, 78);
  add('fountain', 34, 77);
  add('sign', 74, 75.6, { text: 0 });
  for (const [x, y] of [
    [39, 72],
    [54, 72],
    [44, 83],
    [52, 83],
    [38, 63],
    [28, 63.6],
    [57, 80.4],
    [66, 76],
    [66, 80.6],
    [28, 80],
    [38, 90],
    [55, 92],
    [30, 66],
    [50, 66],
    [66, 91],
  ])
    add('lamp', x, y);
  for (const [x, y] of [
    [57, 70],
    [67.5, 70.5],
    [36.5, 88.4],
    [66, 89.4],
    [29, 60.6],
    [52, 97],
    [19.5, 74],
    [76, 84],
  ])
    add('crates', x, y);
  for (const [x, y] of [
    [56, 71.4],
    [27, 88.6],
    [37.3, 60.4],
    [66.6, 88],
    [41, 96.4],
    [31, 96],
    [21.5, 84],
    [75, 72],
    [64, 97],
  ])
    add('barrel', x, y);
  for (const [x, y] of [
    [42, 84.4],
    [58, 77],
    [70, 76],
  ])
    add('bench', x, y);
  for (const [x, y] of [
    [37.5, 73.4],
    [55.5, 73.2],
  ])
    add('pipeH', x, y);
  for (let y = 54; y < 104; y += 2) if (y < 75 || y > 80) add('wallV', 77.5, y + 2, { wall: 1 });
  add('gatepost', 77.5, 76.2);
  add('gatepost', 77.5, 81.6);
  npcs.push(
    { id: 'vesta', x: 46.5 * T, y: 77 * T },
    { id: 'dogma', x: 60 * T, y: 71.8 * T },
    { id: 'pipette', x: 33 * T, y: 89.6 * T },
    { id: 'ratchet', x: 60 * T, y: 90.6 * T },
    { id: 'ord', x: 70 * T, y: 77.3 * T },
    { id: 'station', x: 35 * T, y: 61.6 * T },
  );
  for (const [x, y] of [
    [44, 87],
    [53, 80],
    [28, 76],
    [62, 80],
    [40, 69],
    [58, 95],
  ])
    walkers.push({ x: x * T, y: y * T, v: rng.int(0, 9) });
  walkers.push({ x: 50 * T, y: 80 * T, cat: true });
  for (const np of npcs) marks[np.id] = [np.x, np.y];
  const decals = [];
  const rail = (x0, x1, y) => {
    for (let x = x0; x < x1; x++) decals.push({ k: 'rail', x: x * T, y: Math.round(y * T) });
  };
  rail(14, 41, 56);

  // ---- 灰の原の見どころ --------------------------------------------------
  add('airship', 114, 41.5);
  pois.push({ x: 114 * T, y: 43 * T, name: '墜ちた飛行船' });
  add('chest', 118, 44.6, { id: 'c_airship', tier: 2 });
  add('journal', 109.4, 45, { j: 'airship' });
  add('tower', 103, 94);
  pois.push({ x: 103 * T, y: 95 * T, name: '傾いた給水塔' });
  add('chest', 106.5, 97.5, { id: 'c_tower', tier: 1 });
  add('journal', 100.4, 95.6, { j: 'tower' });
  add('bridge', 122, 109);
  pois.push({ x: 122 * T, y: 103 * T, name: '落ちた鉄橋', text: '橋は谷の中ほどで途切れている。向こう岸に、白い塔の影が見える。' });
  add('sign', 119.5, 101, { text: 2 });
  add('tunnel', 137, 42.6);
  pois.push({ x: 137 * T, y: 45 * T, name: '帝都への隧道', text: '鉄の扉が降りている。信号は赤。' });
  marks.tunnel = [137 * T, 44 * T];
  add('sign', 131, 71.2, { text: 1 });
  add('sign', 111, 69, { text: 3 });
  add('waypoint', 144.5, 67.8, { wp: 'mouth' });
  pois.push({ x: 151 * T, y: 70 * T, name: '錆喉の坑口' });
  add('mouth', 154.5, 70);
  marks.caveMouth = [156 * T, 70.5 * T];
  add('lantern', 151, 67.8);
  add('lantern', 151, 73.4);
  add('cart', 146.6, 73.6);
  for (const [x, y] of [
    [84, 76],
    [93, 76.4],
    [103, 71],
    [115, 68.6],
    [125, 70.4],
    [135, 69],
  ])
    add('pole', x, y);

  // ---- 坑道の要所 --------------------------------------------------------
  const RM = rooms;
  marks.valves = [];
  const valve = (r, dx, dy, i) => {
    const p = add('valve', r.x + dx, r.y + dy, { id: `valve${i}` });
    marks.valves.push([p.x, p.y]);
  };
  valve(RM.quarry, 1, -3.5, 0);
  valve(RM.nest, 0, -4, 1);
  valve(RM.oil, 9.5, 0.6, 2);
  add('gate', ax, 63, { id: 'gate' });
  marks.arena = [ax * T, 64 * T];
  add('crack', 172.5, qy + 2, { id: 'crack' });
  add('waypoint', RM.hubB.x - 2, RM.hubB.y - 1, { wp: 'deep' });
  add('chest', RM.vault.x - 1, qy - 0.4, { id: 'c_vault', tier: 3 });
  add('chest', RM.side.x - 2, RM.side.y - 1.5, { id: 'c_side', tier: 1 });
  add('chest', RM.quarry.x + 5.6, RM.quarry.y + 2, { id: 'c_quarry', tier: 1 });
  add('chest', RM.mid.x + 1, RM.mid.y - 2.2, { id: 'c_mid', tier: 1 });
  add('chest', RM.nest.x + 7, RM.nest.y + 2, { id: 'c_nest', tier: 2 });
  add('vaultbox', RM.cache.x + 1, RM.cache.y - 0.6, { id: 'c_cache', tier: 3 });
  add('journal', RM.entrance.x + 1, RM.entrance.y - 2.6, { j: 'report' });
  add('journal', RM.side.x + 2.4, RM.side.y + 1, { j: 'order' });
  add('journal', RM.moss.x + 5.2, RM.moss.y - 1.4, { j: 'tamletter' });
  add('journal', RM.oil.x - 7, RM.oil.y - 4, { j: 'graves1' });
  add('journal', RM.hubB.x + 4, RM.hubB.y - 2.6, { j: 'graves2' });
  add('journal', RM.ante.x - 4, RM.ante.y - 0.6, { j: 'graves3' });
  const lampP = add('tamlamp', RM.moss.x + 6.6, RM.moss.y - 0.8);
  marks.tamLamp = [lampP.x, lampP.y];
  marks.prints = [];
  const pr = (r, dx, dy, i) => {
    const p = add('print', r.x + dx, r.y + dy, { id: `print${i}` });
    marks.prints.push([p.x, p.y]);
  };
  pr(RM.side, 0.5, 2.4, 0);
  pr(RM.moss, -6, 2, 1);
  pr(RM.oil, -4, 5.8, 2);
  marks.mossCave = [RM.moss.x * T, RM.moss.y * T];
  marks.hubA = [RM.hubA.x * T, RM.hubA.y * T];
  marks.boss = [ax * T, 42 * T];
  marks.widow = [RM.nest.x * T, (RM.nest.y + 1) * T];

  // 当たり判定。半タイル(8px)の格子。1=歩けない 2=弾も通らない
  const GW = W * 2,
    GH = H * 2;
  const grid = new Uint8Array(GW * GH);
  for (let y = 0; y < GH; y++)
    for (let x = 0; x < GW; x++) {
      const i = id(x >> 1, y >> 1);
      grid[y * GW + x] = solid[i] ? 2 : ground[i] === GR.oil || ground[i] === GR.chasm ? 1 : 0;
    }
  const stamp = (p, on = true) => {
    const d = PROPS[p.k];
    if (!d?.s || !d.s[0]) return;
    const [w, h] = d.s,
      v = on ? (d.low ? 1 : 2) : 0;
    for (let y = Math.floor((p.y - h) / 8 + 0.3); y <= Math.floor((p.y - 1) / 8); y++)
      for (let x = Math.floor((p.x - w / 2) / 8 + 0.4); x <= Math.floor((p.x + w / 2 - 1) / 8 - 0.0); x++) {
        const i = y * GW + x;
        if (i < 0 || i >= grid.length) continue;
        if (on) grid[i] = Math.max(grid[i], v);
        else if (!solid[id(x >> 1, y >> 1)]) grid[i] = 0;
      }
  };
  for (const p of props) stamp(p);

  // ---- 散らし：地形に合わせた飾り・採集点・敵 ----------------------------
  const openAt = (tx, ty, r) => {
    for (let y = Math.floor(ty - r); y <= ty + r; y++)
      for (let x = Math.floor(tx - r); x <= tx + r; x++)
        if (x < 1 || y < 1 || x >= W - 1 || y >= H - 1 || solid[id(x, y)] || ground[id(x, y)] === GR.oil || ground[id(x, y)] === GR.chasm)
          return false;
    return true;
  };
  const clearOf = (x, y, r) =>
    props.every((p) => Math.abs(p.x - x) > r + (PROPS[p.k].s?.[0] || 8) / 2 || Math.abs(p.y - (PROPS[p.k].s?.[1] || 0) / 2 - y) > r + 4);
  const wallNear = (tx, ty) => solid[id(tx - 1, ty)] || solid[id(tx + 1, ty)] || solid[id(tx, ty - 1)] || solid[id(tx, ty - 2)];
  // 縦横どちらかでも狭い所（通路）には、道をふさぐ物を置かない
  const roomy = (x, y) =>
    [
      [1, 0],
      [0, 1],
    ].every(([dx, dy]) => {
      let c = 1;
      for (const s of [1, -1]) for (let i = 1; i < 8 && !solid[id(x + dx * i * s, y + dy * i * s)]; i++) c++;
      return c >= 7;
    });
  const cells = {};
  for (let y = 2; y < H - 2; y++) for (let x = 2; x < W - 2; x++) if (!solid[id(x, y)]) (cells[region[id(x, y)]] ||= []).push([x, y]);
  /** region の中で条件を満たす場所へ最大 num 個置く。通路をふさがないよう幅を見る */
  const scatter = (reg, k, num, o = {}) => {
    const list = cells[REG[reg]] || [];
    let placed = 0;
    for (let t = 0; t < num * 14 && placed < num; t++) {
      const [x, y] = rng.pick(list),
        g = ground[id(x, y)];
      if (g === GR.road || g === GR.plank || g === GR.oil || g === GR.chasm) continue;
      if (o.g !== undefined && g !== o.g) continue;
      if (o.wall && !wallNear(x, y)) continue;
      if (PROPS[k].s && region[id(x, y)] >= REG.mine && !roomy(x, y)) continue;
      if (o.block && !openAt(x, y, o.block)) continue;
      if (o.edge && (openAt(x, y, 2) || !solid[id(x, y - 1)])) continue;
      if (o.far && dist(x, y, o.far[0], o.far[1]) < o.far[2]) continue;
      const px = x * T + rng.int(3, 13),
        py = y * T + rng.int(10, 15);
      if (!clearOf(px, py, o.gap ?? 14)) continue;
      const p = { k, x: px, y: py, v: rng.int(0, 999), flip: rng.chance(0.5), ...(o.extra || {}) };
      props.push(p);
      stamp(p);
      placed++;
    }
  };
  const near = [82, 78, 4];
  scatter('field', 'heap', 9, { block: 2, gap: 40, far: near, extra: { node: 1 } });
  scatter('field', 'gearbig', 8, { block: 2, gap: 40, far: near });
  scatter('field', 'rockL', 14, { block: 1, gap: 28, far: near });
  scatter('field', 'tree', 40, { block: 1, gap: 20, far: near });
  scatter('field', 'boombarrel', 8, { block: 1, gap: 20, far: near });
  scatter('field', 'rockS', 40, { gap: 12 });
  scatter('field', 'bush', 90, { gap: 8 });
  scatter('field', 'bones', 10);
  scatter('town', 'bush', 14, { wall: 1, gap: 8 });
  for (const reg of ['mine', 'deep']) {
    scatter(reg, 'ore', reg === 'mine' ? 15 : 6, { wall: 1, block: 0, gap: 22, extra: { node: 1 } });
    scatter(reg, 'frost', reg === 'mine' ? 9 : 5, { wall: 1, gap: 22, extra: { node: 1 } });
    scatter(reg, 'lantern', reg === 'mine' ? 26 : 9, { wall: 1, gap: 40 });
    scatter(reg, 'boombarrel', reg === 'mine' ? 12 : 6, { gap: 24, block: 1 });
    scatter(reg, 'stalag', 26, { wall: 1, gap: 12 });
    scatter(reg, 'rockS', 28, { gap: 12 });
    scatter(reg, 'bones', 8);
  }
  scatter('mine', 'cart', 5, { block: 2, gap: 34 });
  scatter('mine', 'timber', 16, { edge: 1, gap: 44 });
  scatter('deep', 'aether', 9, { wall: 1, gap: 26, extra: { node: 1 } });
  scatter('deep', 'corepipe', 14, { wall: 1, gap: 30 });
  scatter('deep', 'vent', 14, { block: 1, gap: 34 });
  scatter('deep', 'coil', 5, { block: 2, gap: 50 });
  scatter('moss', 'mossc', 16, { gap: 14, extra: { node: 1 } });
  scatter('moss', 'shroom', 26, { gap: 12 });
  scatter('moss', 'frost', 5, { wall: 1, gap: 20, extra: { node: 1 } });
  scatter('moss', 'stalag', 8, { wall: 1 });
  scatter('nest', 'web', 16, { gap: 16 });
  scatter('nest', 'cocoon', 14, { gap: 18, wall: 1 });
  scatter('nest', 'bones', 10);
  scatter('nest', 'lantern', 4, { wall: 1, gap: 50 });
  scatter('oilworks', 'pump', 4, { block: 2, gap: 50 });
  scatter('oilworks', 'boombarrel', 12, { gap: 20 });
  scatter('oilworks', 'lantern', 9, { wall: 1, gap: 40 });
  scatter('oilworks', 'vent', 6, { block: 1, gap: 40 });
  scatter('oilworks', 'stalag', 8, { wall: 1 });
  scatter('arena', 'corepipe', 9, { wall: 1, gap: 50 });
  scatter('arena', 'rockS', 8, { gap: 40 });

  const packs = (reg, num, lv, kinds, o = {}) => {
    const list = cells[REG[reg]] || [];
    const made = [];
    for (let t = 0; t < num * 60 && made.length < num; t++) {
      const [x, y] = rng.pick(list);
      if (!openAt(x, y, 1) || made.some((m) => dist(m[0], m[1], x, y) < (o.gap ?? 9))) continue;
      if (o.avoid && o.avoid.some(([ax2, ay2, r]) => dist(x, y, ax2, ay2) < r)) continue;
      made.push([x, y]);
      const kind = [...rng.pick(kinds)],
        weak = kind.find((k) => !['golem', 'drone', 'lantern', 'slime'].includes(k));
      if (weak) for (let n = rng.int(reg === REG.field ? 0 : 1, 2); n > 0; n--) kind.push(weak);
      spawns.push({
        x: x * T + 8,
        y: y * T + 8,
        kinds: kind,
        lv: rng.int(lv[0], lv[1]),
        rank: o.rank ?? (rng.chance(0.1) ? 2 : rng.chance(0.24) ? 1 : 0),
      });
    }
  };
  // 街道の東へ行くほど敵が強くなる
  packs(
    'field',
    11,
    [1, 2],
    [
      ['rat', 'rat', 'rat', 'rat'],
      ['rat', 'rat', 'rat'],
      ['wasp', 'wasp', 'wasp'],
      ['rat', 'rat', 'wasp'],
    ],
    {
      avoid: [
        [78, 78, 12],
        [137, 46, 12],
        [146, 70, 8],
      ],
    },
  );
  packs(
    'field',
    6,
    [2, 3],
    [
      ['drone', 'rat', 'rat'],
      ['drone', 'drone'],
      ['wasp', 'wasp', 'drone'],
    ],
    {
      avoid: [
        [78, 78, 24],
        [146, 70, 7],
      ],
    },
  );
  packs(
    'mine',
    15,
    [3, 5],
    [
      ['miner', 'miner', 'miner'],
      ['miner', 'miner', 'lantern'],
      ['spider', 'spider', 'spider', 'spider'],
      ['rat', 'rat', 'rat', 'miner'],
      ['miner', 'lantern', 'lantern'],
    ],
    {
      avoid: [
        [158, 70, 9],
        [164, qy, 7],
      ],
      gap: 8,
    },
  );
  packs(
    'moss',
    4,
    [4, 5],
    [
      ['slime', 'slime'],
      ['spider', 'spider', 'spider'],
      ['slime', 'wasp', 'wasp'],
    ],
    { gap: 7 },
  );
  packs(
    'nest',
    4,
    [5, 6],
    [
      ['spider', 'spider', 'spider', 'spider'],
      ['spider', 'spider', 'spider'],
    ],
    { gap: 7, avoid: [[RM.nest.x, RM.nest.y, 5]], rank: 0 },
  );
  packs('oilworks', 7, [5, 7], [['slime', 'slime', 'lantern'], ['slime', 'slime', 'slime'], ['miner', 'miner', 'lantern'], ['golem']], {
    gap: 7,
  });
  packs(
    'deep',
    10,
    [6, 8],
    [
      ['golem', 'miner'],
      ['miner', 'miner', 'lantern', 'lantern'],
      ['drone', 'drone', 'drone'],
      ['golem'],
      ['spider', 'spider', 'spider', 'miner'],
      ['miner', 'miner', 'miner', 'lantern'],
    ],
    { gap: 8, avoid: [[RM.hubB.x - 2, RM.hubB.y, 6]] },
  );
  spawns.push({ x: RM.vault.x * T + 24, y: qy * T + 8, kinds: ['golem'], lv: 5, rank: 2 });
  spawns.push({ x: marks.widow[0], y: marks.widow[1], kinds: ['widow'], lv: 6, rank: 0, boss: 'widow' });
  spawns.push({ x: marks.boss[0], y: marks.boss[1], kinds: ['mole'], lv: 9, rank: 0, boss: 'mole' });

  // 屋内の度合い（坑口でなめらかに暗くなる）
  const indoor = new Float32Array(n);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) indoor[id(x, y)] = x < 151 ? 0 : x > 162 ? 1 : (x - 151) / 11;

  return {
    seed,
    W,
    H,
    solid,
    ground,
    region,
    indoor,
    grid,
    GW,
    GH,
    props,
    decals,
    spawns,
    pois,
    npcs,
    walkers,
    marks,
    rooms,
    ax,
    stamp,
    boiler,
  };
}

/**
 * (sx,sy)から歩いて行けるマスの集合。体の幅があるので、左右のマスも空いている所だけを通る
 * （すり抜けられるはずの隙間で引っかからないよう、実際の当たり判定より少し厳しい）
 */
export function flood(w, sx, sy) {
  const g = w.grid,
    free = (i) => !g[i] && !g[i - 1] && !g[i + 1];
  const seen = new Uint8Array(w.GW * w.GH);
  const s = Math.floor(sy / 8) * w.GW + Math.floor(sx / 8);
  const q = [s];
  seen[s] = 1;
  while (q.length) {
    const i = q.pop();
    for (const d of [1, -1, w.GW, -w.GW])
      if (!seen[i + d] && free(i + d)) {
        seen[i + d] = 1;
        q.push(i + d);
      }
  }
  return seen;
}
