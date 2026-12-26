// 人物と敵のドット絵。人物は共通の素体に帽子・上着・髭などを着せ替えて作る
import { Px } from './px.js';
import { C, INK } from './palette.js';
import { RNG, TAU, hash2 } from '../core/util.js';

const GLASS = ['#145a7a', '#25a0bd', '#74e2ea', '#dcffff'];

/** 人型。dir: 'd'正面 'u'背面 's'右向き / f: 歩行コマ0..3 */
export function human(o, dir, f, extra) {
  const p = new Px(30, 38),
    cx = 15;
  const sk = o.skin || C.skin,
    ct = o.coat || C.wood,
    pt = o.pants || C.cloth,
    hr = o.hair || C.wood,
    bt = o.boots || C.wood;
  const bob = f % 2;
  const y0 = 7 + bob;
  // 脚
  const leg = (x, lift, dx = 0) => {
    p.rect(x + dx, 28, 3, 6 - lift, pt[1]);
    p.rect(x + dx, 28, 1, 6 - lift, pt[2]);
    p.rect(x + dx, 33 - lift, dir === 's' ? 4 : 3, 2, bt[1]);
  };
  if (o.skirt) {
    p.poly(
      [
        [cx - 5, 24],
        [cx + 5, 24],
        [cx + 6, 34],
        [cx - 6, 34],
      ],
      pt[2],
    );
    p.rect(cx - 6, 33, 12, 1, pt[1]);
    p.rect(cx - 3, 25, 1, 8, pt[1]);
    p.rect(cx + 2, 25, 1, 8, pt[3]);
  } else if (dir === 's') {
    const s = [0, 3, 0, -3][f];
    leg(cx - 1, s < 0 ? 1 : 0, -s);
    leg(cx - 1, s > 0 ? 1 : 0, s);
  } else {
    leg(cx - 4, f === 1 ? 2 : 0);
    leg(cx + 1, f === 3 ? 2 : 0);
  }
  // 胴
  const tw = dir === 's' ? 8 : 10,
    tx = cx - (tw >> 1);
  if (dir === 's') backItem(p, o, cx, y0);
  p.rect(tx, y0 + 10, tw, 11, ct[2]);
  p.rect(tx, y0 + 10, 2, 11, ct[3]);
  p.rect(tx + tw - 2, y0 + 10, 2, 11, ct[1]);
  p.rect(tx, y0 + 10, tw, 1, ct[3]);
  if (o.long) {
    p.rect(tx - 1, y0 + 19, tw + 2, 6, ct[2]);
    p.rect(tx - 1, y0 + 19, 2, 6, ct[3]);
    p.rect(tx + tw - 1, y0 + 19, 2, 6, ct[1]);
    if (dir === 'd') p.rect(cx - 1, y0 + 19, 2, 6, pt[1]);
    if (dir === 'u') p.rect(cx, y0 + 18, 1, 7, ct[1]);
  }
  p.rect(tx, y0 + 17, tw, 2, C.wood[1]);
  if (dir !== 'u') {
    p.rect(dir === 's' ? cx + 2 : cx - 1, y0 + 17, 2, 2, C.brass[4]);
  }
  if (dir === 'd' && !o.apron) {
    p.rect(cx - 1, y0 + 11, 2, 6, ct[1]);
    p.set(cx + 1, y0 + 12, C.brass[3]);
    p.set(cx + 1, y0 + 14, C.brass[3]);
  }
  if (o.apron && dir !== 'u') {
    const a = o.apron;
    const ax = dir === 's' ? cx : cx - 3,
      aw = dir === 's' ? 4 : 7;
    p.rect(ax, y0 + 12, aw, 12, a[2]);
    p.rect(ax, y0 + 12, 1, 12, a[3]);
    p.rect(ax + 1, y0 + 19, aw - 2, 1, a[1]);
  }
  if (o.heart && dir === 'd') {
    p.ell(cx + 0.5, y0 + 13.5, 2, 2, C.brass[3]);
    p.set(cx, y0 + 13, C.ember[4]);
  }
  if (o.scarf) {
    p.rect(tx, y0 + 9, tw, 3, o.scarf[3]);
    p.rect(tx, y0 + 11, tw, 1, o.scarf[1]);
    if (dir === 'u') p.rect(cx + 1, y0 + 11, 3, 6 + bob, o.scarf[2]);
    if (dir === 's') p.rect(tx - 3, y0 + 10 + bob, 4, 2, o.scarf[2]);
  }
  // 腕
  if (!o.noArms) {
    const sw = [0, 1, 0, -1][f];
    if (dir === 's') {
      const ax = cx - 2 + sw * 2;
      p.rect(ax, y0 + 11, 4, 7, ct[1]);
      p.rect(ax, y0 + 11, 3, 6, ct[3]);
      p.rect(ax + 1 + sw, y0 + 17, 3, 2, sk[2]);
    } else {
      p.rect(tx - 2, y0 + 11, 3, 7 + sw, ct[3]);
      p.rect(tx - 2, y0 + 17 + sw, 3, 2, sk[2]);
      p.rect(tx + tw - 1, y0 + 11, 3, 7 - sw, ct[1]);
      p.rect(tx + tw - 1, y0 + 17 - sw, 3, 2, sk[1]);
    }
  }
  if (dir === 'u') backItem(p, o, cx, y0);
  // 頭
  const hx = cx - 5,
    hy = y0;
  p.rect(hx + 1, hy, 8, 10, sk[2]);
  p.rect(hx, hy + 1, 10, 8, sk[2]);
  p.rect(hx + 1, hy + 9, 8, 1, sk[1]);
  if (dir === 'd') {
    p.rect(hx + 8, hy + 3, 2, 6, sk[1]);
    p.rect(hx + 1, hy + 4, 1, 3, sk[3]);
    const e = o.eye || INK;
    p.rect(hx + 2, hy + 5, 1, 2, e);
    p.rect(hx + 7, hy + 5, 1, 2, e);
    p.set(hx + 4, hy + 7, sk[1]);
    if (o.beard) {
      p.rect(hx + 1, hy + 7, 8, 3, o.beard[2]);
      p.rect(hx + 2, hy + 10, 6, o.beardL || 2, o.beard[2]);
      p.rect(hx + 1, hy + 7, 8, 1, o.beard[3]);
      p.rect(hx + 4, hy + 8, 2, 1, sk[0]);
    }
    if (o.stache) {
      p.rect(hx + 1, hy + 7, 8, 2, o.stache[2]);
      p.rect(hx, hy + 7, 1, 1, o.stache[3]);
      p.rect(hx + 9, hy + 7, 1, 1, o.stache[3]);
    }
  } else if (dir === 's') {
    p.rect(hx + 1, hy + 3, 3, 6, sk[1]);
    p.rect(hx + 9, hy + 5, 2, 2, sk[2]);
    p.rect(hx + 7, hy + 5, 1, 2, o.eye || INK);
    if (o.beard) {
      p.rect(hx + 4, hy + 7, 6, 3, o.beard[2]);
      p.rect(hx + 5, hy + 10, 5, o.beardL || 2, o.beard[2]);
    }
    if (o.stache) p.rect(hx + 6, hy + 7, 5, 2, o.stache[2]);
  }
  headwear(p, o, dir, hx, hy, hr);
  if (extra) extra(p, dir, cx, y0);
  p.outline(o.ink || INK);
  return p;
}
function backItem(p, o, cx, y0) {
  if (o.tank) {
    const x = cx - (o._s ? 8 : 4);
    p.cylV(x, y0 + 10, 7, 9, C.copper);
    p.rect(x, y0 + 12, 7, 1, C.brass[3]);
    p.rect(x + 2, y0 + 8, 3, 2, C.brass[3]);
  }
}
function headwear(p, o, dir, hx, hy, hr) {
  const hair = (r) => {
    p.rect(hx, hy - 1, 10, 3, r[2]);
    p.rect(hx + 1, hy - 2, 8, 1, r[3]);
    p.rect(hx, hy + 1, 1, 4, r[1]);
    p.rect(hx + 9, hy + 1, 1, 4, r[1]);
    if (dir === 'u') {
      p.rect(hx, hy - 1, 10, 9, r[2]);
      p.rect(hx + 1, hy + 7, 8, 2, r[1]);
      p.rect(hx + 2, hy, 3, 1, r[3]);
    }
    if (dir === 's') {
      p.rect(hx, hy - 1, 5, 8, r[2]);
      p.rect(hx, hy + 5, 3, 3, r[1]);
    }
    if (dir === 'd') {
      p.rect(hx + 1, hy + 2, 3, 1, r[2]);
      p.rect(hx + 7, hy + 2, 2, 1, r[1]);
    }
  };
  if (o.hair !== null) hair(hr);
  if (o.longHair) {
    p.rect(hx - 1, hy + 2, 2, 11, hr[1]);
    p.rect(hx + 9, hy + 2, 2, 11, hr[1]);
    if (dir === 'u') p.rect(hx, hy + 5, 10, 9, hr[2]);
    if (dir === 's') p.rect(hx - 1, hy + 3, 4, 11, hr[2]);
  }
  if (o.bun) {
    p.ball(hx + 5, hy - 3, 3.5, 3, hr);
  }
  switch (o.hat) {
    case 'goggles': {
      p.rect(hx, hy + 1, 10, 1, C.wood[1]);
      if (dir === 'd') {
        p.rect(hx + 1, hy, 4, 3, C.brass[3]);
        p.rect(hx + 5, hy, 4, 3, C.brass[2]);
        p.rect(hx + 2, hy + 1, 2, 1, GLASS[2]);
        p.rect(hx + 6, hy + 1, 2, 1, GLASS[2]);
      }
      if (dir === 's') {
        p.rect(hx + 6, hy, 4, 3, C.brass[3]);
        p.rect(hx + 8, hy + 1, 2, 1, GLASS[2]);
      }
      break;
    }
    case 'top': {
      const r = o.hatC || C.cloth;
      p.rect(hx - 1, hy, 12, 2, r[1]);
      p.rect(hx + 1, hy - 7, 8, 7, r[2]);
      p.rect(hx + 1, hy - 7, 2, 7, r[3]);
      p.rect(hx + 1, hy - 2, 8, 2, C.brass[2]);
      break;
    }
    case 'cap': {
      const r = o.hatC || C.navy;
      p.rect(hx, hy - 3, 10, 4, r[2]);
      p.rect(hx + 1, hy - 4, 8, 1, r[3]);
      p.rect(hx, hy, 10, 1, C.brass[3]);
      if (dir === 'd') {
        p.rect(hx, hy + 1, 10, 2, r[0]);
        p.rect(hx + 4, hy - 2, 2, 2, C.brass[4]);
      }
      if (dir === 's') p.rect(hx + 7, hy + 1, 5, 1, r[0]);
      break;
    }
    case 'helmet': {
      const r = o.hatC || C.iron;
      p.rect(hx - 1, hy, 12, 2, r[1]);
      p.rect(hx, hy - 3, 10, 3, r[3]);
      p.rect(hx + 1, hy - 4, 8, 1, r[4]);
      p.rect(hx + 7, hy - 3, 3, 3, r[2]);
      if (dir !== 'u') {
        const lx = dir === 's' ? hx + 8 : hx + 3;
        p.rect(lx, hy - 4, 4, 4, C.brass[2]);
        p.rect(lx + 1, hy - 3, 2, 2, o.lampOff ? C.iron[1] : '#fff3b0');
      }
      break;
    }
    case 'hood': {
      const r = o.coat;
      p.rect(hx - 1, hy - 1, 12, 5, r[2]);
      p.rect(hx, hy - 3, 10, 2, r[3]);
      p.rect(hx - 1, hy + 3, 2, 7, r[1]);
      p.rect(hx + 9, hy + 3, 2, 7, r[1]);
      if (dir === 'u') p.rect(hx - 1, hy - 1, 12, 11, r[2]);
      break;
    }
    case 'band': {
      const r = o.hatC || C.red;
      p.rect(hx, hy + 1, 10, 2, r[3]);
      p.rect(hx, hy + 2, 10, 1, r[2]);
      if (dir !== 'd') p.rect(hx - 2, hy + 2, 3, 5, r[2]);
      break;
    }
    default:
  }
  if (o.mask && dir !== 'u') {
    const x = dir === 's' ? hx + 6 : hx + 2;
    p.rect(x, hy + 6, dir === 's' ? 5 : 6, 4, C.iron[2]);
    p.rect(x, hy + 6, 5, 1, C.iron[4]);
    p.rect(x + 1, hy + 8, 2, 2, C.brass[3]);
  }
}

export const LOOKS = {
  hammer: {
    coat: C.copper,
    pants: C.cloth,
    hair: C.wood,
    hat: 'goggles',
    beard: null,
    scarf: C.brass,
    long: true,
    heart: true,
    noArms: true,
  },
  sword: { coat: C.red, pants: C.iron, hair: C.cream, hat: 'goggles', long: true, heart: true, scarf: C.cloth, noArms: true },
  gun: { coat: C.green, pants: C.wood, hair: C.rust, hat: 'cap', hatC: C.wood, long: false, heart: true, scarf: C.red, noArms: true },
  rod: {
    coat: C.navy,
    pants: C.cloth,
    hair: C.violet,
    hat: 'goggles',
    long: true,
    heart: true,
    scarf: C.aether,
    longHair: true,
    noArms: true,
  },
  vesta: { coat: C.rust, pants: C.wood, hair: C.cloth, bun: true, apron: C.cream, skirt: true, hat: 'band', hatC: C.red },
  dogma: {
    coat: C.cloth,
    pants: C.wood,
    hair: null,
    beard: C.ember.map((c, i) => ['#4a2016', '#7a3420', '#a64c28', '#cf7440', '#f0ac74'][i]),
    beardL: 4,
    apron: C.wood,
    hat: 'goggles',
    skin: C.skinD,
  },
  pipette: { coat: C.patina, pants: C.violet, hair: C.violet, longHair: true, skirt: true, hat: 'goggles', apron: C.cream },
  ratchet: { coat: C.violet, pants: C.cloth, hair: C.wood, stache: C.wood, hat: 'top', hatC: C.violet, long: true, scarf: C.brass },
  ord: { coat: C.ash, pants: C.cloth, hair: C.iron, beard: C.iron, beardL: 3, hat: 'helmet', lampOff: true },
  station: { coat: C.navy, pants: C.navy, hair: C.wood, hat: 'cap', hatC: C.navy, long: true, longHair: true },
};
export function citizen(v) {
  const r = RNG(v * 97 + 5),
    coats = [C.wood, C.ash, C.green, C.navy, C.cloth, C.rust, C.patina];
  return {
    coat: r.pick(coats),
    pants: r.pick([C.cloth, C.wood, C.iron]),
    hair: r.pick([C.wood, C.iron, C.rust, C.cream, C.cloth]),
    hat: r.pick(['cap', 'band', undefined, 'hood', 'goggles', 'top']),
    hatC: r.pick(coats),
    skirt: r.chance(0.35),
    long: r.chance(0.5),
    longHair: r.chance(0.3),
    skin: r.chance(0.4) ? C.skinD : C.skin,
    scarf: r.chance(0.6) ? r.pick([C.red, C.brass, C.navy, C.cream]) : undefined,
    beard: r.chance(0.2) ? C.iron : undefined,
  };
}

// ---- 武器（右向き、握りは gx,gy） ------------------------------------------
export function weaponSprite(type, tier = 0, uniq = false) {
  const metal = [C.iron, C.brass, C.iron, C.copper][tier] || C.iron,
    trim = uniq ? C.ember : [C.wood, C.copper, C.brass, C.aether][tier] || C.brass;
  const p = new Px(40, 22);
  let gx = 8,
    gy = 11;
  if (type === 'hammer') {
    p.rect(3, 10, 24, 3, C.wood[2]);
    p.rect(3, 10, 24, 1, C.wood[4]);
    p.rect(5, 10, 4, 3, C.wood[1]);
    p.box(24, 3, 10, 17, metal, { m: 2 });
    p.rect(24, 3, 10, 2, metal[4]);
    p.rect(24, 18, 10, 2, metal[1]);
    p.rect(23, 7, 12, 2, trim[3]);
    p.rect(23, 14, 12, 2, trim[2]);
    p.rect(27, 10, 4, 3, uniq ? C.ember[4] : trim[4] || trim[3]);
    if (tier > 1) {
      p.cylH(30, 0, 5, 3, C.copper);
      p.rect(35, 9, 3, 5, metal[3]);
    }
  } else if (type === 'sword') {
    p.rect(3, 10, 8, 3, C.wood[2]);
    p.rect(3, 10, 8, 1, C.wood[3]);
    p.gear(12, 11.5, 5, 8, trim, 0, { hole: 0.25 });
    p.rect(15, 9, 20 + tier, 5, metal[3]);
    p.rect(15, 9, 20 + tier, 1, metal[4]);
    p.rect(15, 13, 20 + tier, 1, metal[1]);
    p.poly(
      [
        [35 + tier, 9],
        [39, 11.5],
        [35 + tier, 14],
      ],
      metal[4],
    );
    for (let i = 17; i < 34; i += 4) {
      p.rect(i, 8, 2, 1, metal[4]);
      p.rect(i + 1, 14, 2, 1, metal[2]);
    }
    p.rect(17, 11, 16, 1, uniq ? C.ember[3] : trim[2]);
  } else if (type === 'gun') {
    gx = 10;
    p.poly(
      [
        [5, 11],
        [11, 10],
        [11, 18],
        [7, 19],
      ],
      C.wood[2],
    );
    p.rect(9, 8, 14, 6, metal[2]);
    p.rect(9, 8, 14, 1, metal[4]);
    p.cylH(22, 8, 13 + tier, 4, C.iron);
    p.rect(33 + tier, 7, 3, 6, trim[3]);
    p.ball(17, 14, 4, 4, trim);
    p.rect(12, 5, 6, 3, C.brass[2]);
    p.rect(12, 5, 6, 1, C.brass[4]);
    if (tier > 0) p.cylH(24, 12, 9, 2, C.copper);
    if (uniq) p.rect(23, 9, 10, 1, C.ember[3]);
  } else {
    p.rect(2, 10, 26, 3, metal[2]);
    p.rect(2, 10, 26, 1, metal[4]);
    for (let i = 13; i < 26; i += 3) {
      p.rect(i, 9, 2, 5, C.copper[3]);
      p.rect(i, 9, 1, 2, C.copper[4]);
    }
    p.ball(31, 11.5, 5, 5, uniq ? C.aether : trim === C.wood ? C.aether : trim);
    p.rect(30, 9, 2, 2, '#ffffff');
    p.rect(26, 6, 2, 11, C.brass[3]);
    if (tier > 1) {
      p.line(28, 5, 36, 3, C.brass[3]);
      p.line(28, 17, 36, 19, C.brass[2]);
    }
  }
  p.outline();
  return { px: p, gx, gy };
}

// ---- 敵 --------------------------------------------------------------------
const legs = (p, cx, cy, n, len, f, r, th = 1) => {
  for (let i = 0; i < n; i++)
    for (const s of [-1, 1]) {
      const a = -0.75 + (i / (n - 1)) * 1.5,
        w = Math.sin(f * 1.6 + i * 2 + (s > 0 ? 1.5 : 0)) * 2;
      const kx = cx + s * Math.cos(a) * len * 0.62,
        ky = cy + Math.sin(a) * len * 0.45 - len * 0.42;
      const fx = cx + s * Math.cos(a) * len * 1.05 + w,
        fy = cy + Math.sin(a) * len * 0.6 + len * 0.18;
      p.line(cx, cy, kx, ky, r[1], th);
      p.line(kx, ky, fx, fy, r[2], th);
      p.set(kx, ky, r[4]);
    }
};
export const MOB_ART = {
  rat: {
    n: 4,
    ax: 13,
    ay: 17,
    draw(f) {
      const p = new Px(28, 20),
        b = f % 2;
      p.line(5, 12, 1, 9 + b, C.rust[3]);
      p.line(1, 9 + b, 2, 6 + b, C.rust[3]);
      p.ball(11, 11 + b * 0.5, 7, 5, C.cloth);
      p.ball(19, 11, 5, 4, C.cloth);
      p.poly(
        [
          [22, 10],
          [26, 13],
          [21, 14],
        ],
        C.cloth[3],
      );
      p.set(25, 12, C.skin[2]);
      p.rect(8, 7, 7, 3, C.rust[2]);
      p.rect(8, 7, 7, 1, C.rust[4]);
      p.gear(11, 7, 3.5, 6, C.iron, f * 0.3);
      p.ell(18, 7, 2, 2, C.rust[3]);
      p.rect(20, 10, 2, 1, '#ff5a3a');
      for (const [x, o] of [
        [7, 0],
        [12, 2],
        [17, 1],
      ])
        p.rect(x + [0, 1, 0, -1][(f + o) % 4], 15, 2, 3, C.cloth[1]);
      return p;
    },
  },
  wasp: {
    n: 4,
    ax: 13,
    ay: 24,
    draw(f) {
      const p = new Px(28, 26);
      const a = f * 0.4;
      p.gear(9, 6, 6, 8, ['#4b5563', '#788492', '#aab5bc', '#e2e8e6'], a, { hole: 0.5 });
      p.gear(17, 5, 6, 8, ['#4b5563', '#788492', '#aab5bc', '#e2e8e6'], -a, { hole: 0.5 });
      p.ball(12, 12, 7, 5, C.brass);
      for (const x of [8, 11, 14]) p.rect(x, 8, 1, 8, C.wood[0]);
      p.ball(20, 11, 4, 4, C.copper);
      p.rect(21, 9, 2, 2, C.ember[4]);
      p.poly(
        [
          [6, 11],
          [1, 15],
          [6, 14],
        ],
        C.iron[4],
      );
      p.line(21, 7, 24, 4, C.iron[3]);
      return p;
    },
  },
  drone: {
    n: 4,
    ax: 14,
    ay: 30,
    draw(f) {
      const p = new Px(28, 32);
      const w = [11, 7, 3, 7][f];
      p.rect(14 - w, 2, w * 2, 2, C.iron[4]);
      p.rect(13, 3, 2, 5, C.iron[2]);
      p.ball(14, 15, 9, 9, C.iron);
      p.rect(5, 14, 18, 3, C.brass[2]);
      p.rect(5, 14, 18, 1, C.brass[4]);
      p.ell(18, 15, 5, 5, C.iron[0]);
      p.ell(18, 15, 4, 4, '#b8301c');
      p.ell(18, 15, 2.4, 2.4, '#ff9433');
      p.set(18, 13, '#fff3b0');
      p.rect(10, 23, 3, 4, C.iron[2]);
      p.rect(16, 23, 3, 3, C.iron[2]);
      p.set(7, 10, C.iron[5]);
      p.set(11, 21, C.brass[4]);
      return p;
    },
  },
  miner: {
    n: 4,
    ax: 18,
    ay: 35,
    draw(f, st) {
      const h = human(
        {
          skin: ['#3a1a18', '#6b3020', '#99492a', '#c9713a'],
          coat: C.cloth,
          pants: C.wood,
          hair: null,
          hat: 'helmet',
          hatC: C.rust,
          eye: '#ffd84a',
          noArms: true,
        },
        's',
        f,
      );
      const p = new Px(42, 38);
      p.blit(h, 3, 0);
      const r = RNG(3);
      for (let i = 0; i < 6; i++)
        p.poly(
          [
            [11 + r.int(0, 8), 20],
            [10 + r.int(0, 9), 12 + r.int(0, 3)],
            [14 + r.int(0, 6), 20],
          ],
          C.rust[3 + (i % 2)],
        );
      // ツルハシ：st=1 で振りかぶり、2 で振り下ろし
      const a = st === 1 ? -2.1 : st === 2 ? 0.5 : -0.75 + (f % 2) * 0.08,
        hx = 19,
        hy = 23,
        ex = hx + Math.cos(a) * 15,
        ey = hy + Math.sin(a) * 15;
      p.line(hx - Math.cos(a) * 3, hy - Math.sin(a) * 3, ex, ey, C.wood[3], 2);
      const nx = -Math.sin(a),
        ny = Math.cos(a);
      for (let i = -7; i <= 7; i++)
        p.rect(ex + nx * i - Math.cos(a) * Math.abs(i) * 0.35, ey + ny * i - Math.sin(a) * Math.abs(i) * 0.35, 2, 2, C.iron[i < 0 ? 4 : 3]);
      p.rect(17, 21, 5, 4, C.rust[3]);
      return p.outline();
    },
  },
  lantern: {
    n: 4,
    ax: 15,
    ay: 35,
    draw(f, st) {
      return human(
        { skin: C.rust, coat: C.rust, pants: C.cloth, hair: null, long: true, tank: true, noArms: false },
        's',
        f,
        (p, d, cx, y0) => {
          p.rect(cx - 6, y0 - 4, 13, 15, null);
          p.rect(cx - 5, y0 - 2, 11, 2, C.brass[3]);
          p.rect(cx - 4, y0, 9, 10, C.ember[st ? 4 : 3]);
          p.rect(cx - 2, y0 + 1, 5, 8, C.ember[4]);
          p.rect(cx, y0 + 2, 2, 5, '#fffbe0');
          p.rect(cx - 5, y0 + 9, 11, 2, C.brass[2]);
          p.rect(cx - 1, y0 - 5, 3, 3, C.iron[3]);
          p.rect(cx + 1, y0 + 4, 1, 2, INK);
          p.rect(cx + 4, y0 + 4, 1, 2, INK);
          if (st) {
            p.ball(cx + 7, y0 + 5, 3, 3.5, C.ember);
          }
        },
      );
    },
  },
  spider: {
    n: 4,
    ax: 20,
    ay: 24,
    draw(f, st) {
      const p = new Px(40, 28);
      legs(p, 20, 15, 4, st === 1 ? 11 : 15, f, C.brass);
      p.ball(17, 13, 8, 7, C.brass);
      p.ell(17, 12, 5.4, 5, C.cream[4]);
      const a = f * 0.8;
      p.line(17, 12, 17 + Math.cos(a) * 4, 12 + Math.sin(a) * 4, INK);
      p.line(17, 12, 17, 9, C.red[2]);
      p.ball(26, 15, 4, 3.6, C.iron);
      p.set(27, 14, '#ff5a3a');
      p.set(29, 14, '#ff5a3a');
      p.set(28, 16, '#ff5a3a');
      return p.outline();
    },
  },
  slime: {
    n: 4,
    ax: 16,
    ay: 24,
    draw(f) {
      const p = new Px(32, 28),
        q = [0, 1.4, 0, -1.4][f];
      p.ball(16, 17 + q * 0.5, 12 + q, 8.5 - q, ['#08070d', '#14111f', '#231e36', '#3f3560', '#8a78b0'], { d: 0.4 });
      p.rect(2, 25, 28, 3, null);
      p.gear(12, 18, 3.4, 6, C.brass, f * 0.4);
      p.rect(17, 13, 3, 3, C.acid[4]);
      p.rect(23, 13, 3, 3, C.acid[4]);
      p.set(18, 14, INK);
      p.set(24, 14, INK);
      p.line(9, 11, 13, 9 + q, '#c5b4e0');
      return p.outline();
    },
  },
  slimelet: {
    n: 4,
    ax: 10,
    ay: 14,
    draw(f) {
      const p = new Px(20, 18),
        q = [0, 1, 0, -1][f];
      p.ball(10, 10, 7 + q, 5.5 - q, ['#08070d', '#14111f', '#231e36', '#3f3560', '#8a78b0'], { d: 0.4 });
      p.rect(11, 8, 2, 2, C.acid[4]);
      p.rect(14, 8, 2, 2, C.acid[4]);
      return p.outline();
    },
  },
  golem: {
    n: 4,
    ax: 28,
    ay: 50,
    draw(f, st) {
      const p = new Px(58, 54),
        b = f % 2,
        s = [0, 2, 0, -2][f];
      p.box(16 - s, 40, 9, 11, C.iron, { m: 2 });
      p.box(31 + s, 40, 9, 11, C.iron, { m: 1 });
      const up = st === 1 ? -12 : st === 2 ? 5 : 0;
      p.cylV(5, 18 + b + up * 0.4, 8, 16, C.iron);
      p.ball(9, 36 + b + up, 7, 7, C.brass);
      chimney2(p, 18, 2 + b);
      chimney2(p, 33, 0 + b);
      p.cylV(13, 13 + b, 30, 29, C.copper);
      p.ball(28, 14 + b, 15, 7, C.copper);
      for (const y of [15, 35]) {
        p.rect(12, y + b, 32, 3, C.brass[2]);
        p.rect(12, y + b, 32, 1, C.brass[4]);
        for (let i = 15; i < 43; i += 5) p.set(i, y + 1 + b, C.brass[0]);
      }
      p.rect(22, 25 + b, 18, 9, INK);
      for (let i = 0; i < 18; i++)
        p.rect(22 + i, 34 + b - 3 - ((i * 7 + f * 3) % 5), 1, 3 + ((i * 7 + f * 3) % 5), C.ember[(i + f) % 2 ? 3 : 2]);
      for (let i = 24; i < 40; i += 4) p.rect(i, 25 + b, 1, 9, C.iron[3]);
      p.ell(28, 21 + b, 2.5, 2.5, C.ember[4]);
      p.ell(37, 21 + b, 2.5, 2.5, C.ember[4]);
      p.cylV(43, 17 + b + up * 0.4, 8, 16, C.iron);
      p.ball(47, 36 + b + up, 8, 8, C.brass);
      p.speckle(12, 12, 32, 30, C.rust[1], 0.05, 6);
      return p.outline();
    },
  },
  widow: {
    n: 4,
    ax: 50,
    ay: 58,
    draw(f, st) {
      const p = new Px(100, 68);
      legs(p, 50, 36, 4, st === 1 ? 30 : 38, f, C.brass, 3);
      legs(p, 50, 36, 4, st === 1 ? 30 : 38, f, C.brass, 1);
      p.ball(42, 28, 22, 20, C.brass);
      p.ell(42, 27, 16, 15, C.iron[1]);
      p.ell(42, 27, 15, 14, C.cream[4]);
      p.ell(42, 27, 13, 12, C.cream[3]);
      for (let a = 0; a < 12; a++) p.rect(41 + Math.cos((a / 12) * TAU) * 11, 26 + Math.sin((a / 12) * TAU) * 10, 2, 2, C.wood[0]);
      p.line(42, 27, 42 + Math.cos(f * 0.5) * 9, 27 + Math.sin(f * 0.5) * 9, INK, 2);
      p.line(42, 27, 42, 17, C.red[2], 2);
      p.poly(
        [
          [38, 24],
          [46, 24],
          [42, 28],
        ],
        C.red[3],
      );
      p.poly(
        [
          [42, 27],
          [46, 32],
          [38, 32],
        ],
        C.red[3],
      );
      p.ball(68, 38, 11, 10, C.iron);
      for (const [x, y] of [
        [70, 33],
        [75, 35],
        [71, 38],
        [76, 40],
        [66, 34],
      ]) {
        p.rect(x, y, 2, 2, '#ff4a2a');
      }
      p.poly(
        [
          [72, 45],
          [80, 52],
          [76, 44],
        ],
        C.brass[3],
      );
      p.poly(
        [
          [66, 46],
          [69, 54],
          [70, 46],
        ],
        C.brass[2],
      );
      p.gear(24, 16, 8, 8, C.copper, f * 0.3, { spokes: 4 });
      return p.outline();
    },
  },
  mole: {
    n: 4,
    ax: 56,
    ay: 88,
    draw(f, st) {
      const p = new Px(136, 96),
        b = f % 2;
      // 履帯
      p.box(14, 72, 78, 17, C.iron, { m: 1 });
      for (let i = 0; i < 13; i++) p.rect(15 + ((i * 6 + f * 1.5) % 76), 72, 3, 17, C.iron[0]);
      for (let i = 0; i < 5; i++) p.gear(23 + i * 15, 81, 6, 8, C.iron, f * 0.35, { hole: 0.3 });
      p.rect(14, 71, 78, 2, C.iron[4]);
      // 機関部
      chimney2(p, 18, 12 + b, 26);
      chimney2(p, 30, 6 + b, 30);
      p.cylH(12, 38 + b, 64, 34, C.rust);
      for (const x of [18, 38, 58]) {
        p.rect(x, 37 + b, 4, 36, C.brass[2]);
        p.rect(x, 37 + b, 1, 36, C.brass[4]);
      }
      p.rect(22, 50 + b, 18, 14, INK);
      for (let i = 0; i < 18; i++)
        p.rect(22 + i, 64 + b - 4 - ((i * 5 + f * 3) % 7), 1, 4 + ((i * 5 + f * 3) % 7), C.ember[(i + f) % 2 ? 3 : 2]);
      p.speckle(12, 38, 64, 34, C.rust[1], 0.08, 7);
      // 埋め込まれた坑夫長の上半身
      p.rect(50, 24 + b, 20, 18, C.cloth[2]);
      p.rect(50, 24 + b, 4, 18, C.cloth[3]);
      p.rect(66, 24 + b, 4, 18, C.cloth[1]);
      p.ell(60, 32 + b, 5, 5, C.brass[2]);
      p.ell(60, 32 + b, 3.5, 3.5, st === 3 ? '#fff3b0' : C.ember[3]);
      p.set(60, 31 + b, '#ffffff');
      p.rect(53, 10 + b, 14, 14, '#8c3820');
      p.rect(53, 10 + b, 3, 14, '#bd5c30');
      p.rect(55, 18 + b, 12, 7, C.iron[3]);
      p.rect(55, 18 + b, 12, 1, C.iron[4]);
      p.rect(61, 14 + b, 2, 3, '#ffd84a');
      p.rect(65, 14 + b, 2, 3, '#ffd84a');
      p.rect(51, 6 + b, 18, 5, C.brass[2]);
      p.rect(53, 3 + b, 14, 4, C.brass[3]);
      p.rect(63, 3 + b, 6, 6, C.iron[2]);
      p.rect(64, 4 + b, 4, 4, '#fffbe0');
      for (const [x, y] of [
        [50, 22],
        [70, 26],
        [47, 30],
      ])
        p.poly(
          [
            [x - 3, y + 6 + b],
            [x, y - 4 + b],
            [x + 3, y + 6 + b],
          ],
          C.rust[4],
        );
      // 左腕（ツルハシ状の爪）と巨大ドリル
      p.cylH(66, 40 + b, 18, 16, C.iron);
      p.gear(84, 48 + b, 17, 14, C.brass, f * 0.12, { hole: 0.2 });
      const L = 40;
      for (let i = 0; i < L; i++) {
        const hh = 17 * (1 - i / L);
        for (let j = -hh; j <= hh; j++) {
          const sp2 = (i * 0.55 + j * 0.42 + f * 2.2) % 5;
          p.set(90 + i, 48 + b + j, C.iron[sp2 < 1.2 ? 0 : j < -hh * 0.3 ? 5 : j < hh * 0.3 ? 4 : 2]);
        }
      }
      return p.outline();
    },
  },
  cat: {
    n: 4,
    ax: 10,
    ay: 14,
    draw(f) {
      const p = new Px(22, 17);
      p.ball(9, 9, 6, 4, C.iron);
      p.ball(15, 7, 4, 3.6, C.iron);
      p.poly(
        [
          [12, 5],
          [13, 1],
          [15, 4],
        ],
        C.iron[3],
      );
      p.poly(
        [
          [15, 4],
          [18, 1],
          [18, 5],
        ],
        C.iron[3],
      );
      p.set(15, 7, C.acid[4]);
      p.set(18, 7, C.acid[4]);
      p.line(3, 8, 1, 4 - (f % 2), C.brass[3]);
      p.gear(8, 8, 2.6, 6, C.brass, f * 0.4);
      for (const [x, o] of [
        [5, 0],
        [8, 2],
        [12, 1],
        [14, 3],
      ])
        p.rect(x + [0, 1, 0, -1][(f + o) % 4], 12, 1, 3, C.iron[2]);
      return p.outline();
    },
  },
  turret: {
    n: 4,
    ax: 14,
    ay: 24,
    draw(f) {
      const p = new Px(28, 28);
      p.line(14, 16, 6, 25, C.iron[3], 2);
      p.line(14, 16, 22, 25, C.iron[2], 2);
      p.line(14, 16, 14, 26, C.iron[2], 2);
      p.ball(14, 13, 7, 6, C.brass);
      p.rect(10, 5, 8, 4, C.copper[2]);
      p.rect(10, 5, 8, 1, C.copper[4]);
      p.cylH(18, 11, 8, 4, C.iron);
      p.gear(12, 13, 3.6, 7, C.iron, f * 0.5);
      return p.outline();
    },
  },
};
function chimney2(p, x, y, h = 14) {
  p.cylV(x, y, 6, h, C.iron);
  p.rect(x - 1, y, 8, 2, C.iron[4]);
}

const cache = new Map();
export function mobSprite(kind, f, st = 0) {
  const a = MOB_ART[kind],
    key = `${kind}|${f % a.n}|${st}`;
  let s = cache.get(key);
  if (!s) {
    const p = a.draw(f % a.n, st);
    if (!['miner', 'spider', 'slime', 'slimelet', 'golem', 'widow', 'mole', 'cat', 'turret', 'lantern'].includes(kind)) p.outline();
    s = { cv: p.canvas(), ax: a.ax, ay: a.ay };
    cache.set(key, s);
  }
  return s;
}
export function humanSprite(id, look, dir, f) {
  const key = `h|${id}|${dir}|${f}`;
  let s = cache.get(key);
  if (!s) {
    s = { cv: human({ ...look, _s: dir === 's' }, dir, f).canvas(), ax: 15, ay: 35 };
    cache.set(key, s);
  }
  return s;
}
export function weaponCanvas(type, tier, uniq) {
  const key = `w|${type}|${tier}|${uniq}`;
  let s = cache.get(key);
  if (!s) {
    const w = weaponSprite(type, tier, uniq);
    s = { cv: w.px.canvas(), ax: w.gx, ay: w.gy };
    cache.set(key, s);
  }
  return s;
}

// ---- 会話用の肖像（56x56） ---------------------------------------------------
export function portrait(o) {
  const p = new Px(56, 56),
    sk = o.skin || C.skin,
    hr = o.hair || C.wood,
    ct = o.coat;
  for (let y = 0; y < 56; y++)
    for (let x = 0; x < 56; x++) p.set(x, y, hash2(x >> 1, y >> 1, 3) < 0.06 ? '#3d2f36' : y < 30 ? '#2a2028' : '#231a22');
  p.gear(12, 12, 13, 10, ['#231a22', '#33272f', '#3a2d35', '#42333b'], 0.2, { spokes: 5 });
  if (o.longHair) {
    p.ball(28, 28, 19, 21, hr);
    p.rect(10, 28, 36, 22, hr[1]);
    p.rect(12, 28, 6, 22, hr[2]);
  }
  // 肩
  p.poly(
    [
      [4, 56],
      [8, 44],
      [20, 39],
      [36, 39],
      [48, 44],
      [52, 56],
    ],
    ct[2],
  );
  p.poly(
    [
      [4, 56],
      [8, 44],
      [20, 39],
      [18, 56],
    ],
    ct[3],
  );
  p.poly(
    [
      [42, 56],
      [40, 40],
      [48, 44],
      [52, 56],
    ],
    ct[1],
  );
  if (o.apron) {
    p.rect(18, 45, 20, 11, o.apron[2]);
    p.rect(18, 45, 20, 1, o.apron[4]);
    p.rect(18, 40, 3, 6, o.apron[1]);
    p.rect(35, 40, 3, 6, o.apron[1]);
  } else {
    p.poly(
      [
        [22, 39],
        [28, 50],
        [34, 39],
      ],
      C.cream[2],
    );
    p.rect(27, 48, 2, 8, ct[0]);
    p.rect(30, 51, 2, 2, C.brass[3]);
  }
  p.rect(23, 34, 10, 8, sk[1]);
  p.rect(23, 38, 10, 2, sk[0]);
  if (o.scarf) {
    p.rect(18, 38, 20, 6, o.scarf[2]);
    p.rect(18, 38, 20, 2, o.scarf[3]);
    p.rect(18, 43, 20, 1, o.scarf[1]);
  }
  // 顔
  p.ell(28, 25, 12, 14, sk[2]);
  p.ell(24, 24, 7, 11, sk[2]);
  for (let y = 12; y < 40; y++)
    for (let x = 34; x < 41; x++) if (Math.hypot((x + 0.5 - 28) / 12, (y + 0.5 - 25) / 14) <= 1) p.set(x, y, sk[1]);
  p.rect(19, 27, 4, 2, sk[3]);
  p.rect(15, 25, 2, 5, sk[1]);
  p.rect(39, 25, 2, 5, sk[0]);
  for (const x of [21, 31]) {
    p.rect(x, 23, 5, 3, C.cream[4]);
    p.rect(x + 2, 23, 2, 3, o.iris || C.patina[1]);
    p.rect(x, 22, 5, 1, INK);
    p.rect(x - 1, 19, 6, 1, o.beard ? o.beard[1] : hr[1]);
    p.set(x + 2, 23, '#ffffff');
  }
  p.rect(28, 25, 1, 5, sk[1]);
  p.rect(26, 30, 4, 1, sk[1]);
  p.rect(25, 34, 7, 1, C.red[1]);
  p.rect(26, 35, 5, 1, sk[1]);
  if (o.old || o.beard) {
    p.rect(18, 29, 3, 1, sk[1]);
    p.rect(34, 29, 3, 1, sk[0]);
    p.rect(22, 27, 3, 1, sk[1]);
    p.rect(32, 27, 3, 1, sk[1]);
  }
  if (o.beard) {
    p.poly(
      [
        [16, 28],
        [20, 32],
        [36, 32],
        [40, 28],
        [38, 40],
        [32, 46 + (o.beardL || 0)],
        [24, 46 + (o.beardL || 0)],
        [18, 40],
      ],
      o.beard[2],
    );
    for (let i = 0; i < 26; i++)
      p.line(
        18 + ((i * 7) % 20),
        33 + ((i * 5) % 8),
        19 + ((i * 7) % 20),
        37 + ((i * 5) % 8),
        o.beard[i % 3 === 0 ? 3 : i % 3 === 1 ? 1 : 2],
      );
    p.rect(25, 34, 7, 2, sk[0]);
    p.rect(21, 31, 15, 2, o.beard[3]);
  }
  if (o.stache) {
    p.poly(
      [
        [16, 34],
        [28, 30],
        [40, 34],
        [36, 35],
        [28, 33],
        [20, 35],
      ],
      o.stache[2],
    );
    p.line(14, 32, 17, 34, o.stache[3]);
    p.line(42, 32, 39, 34, o.stache[2]);
  }
  // 髪と帽子
  if (o.hair !== null) {
    p.poly(
      [
        [15, 26],
        [15, 16],
        [20, 9],
        [36, 9],
        [41, 16],
        [41, 26],
        [38, 18],
        [30, 15],
        [22, 16],
        [18, 19],
      ],
      hr[2],
    );
    p.poly(
      [
        [17, 16],
        [21, 10],
        [30, 10],
        [24, 14],
      ],
      hr[3],
    );
    p.rect(15, 18, 2, 9, hr[1]);
    p.rect(39, 18, 2, 9, hr[1]);
  } else {
    p.ell(23, 14, 4, 2, sk[3]);
  }
  if (o.bun) {
    p.ball(28, 6, 7, 5, hr);
  }
  const h = o.hat,
    hc = o.hatC;
  if (h === 'goggles') {
    p.rect(15, 14, 26, 3, C.wood[1]);
    for (const x of [22, 34]) {
      p.ell(x, 14, 6, 5, C.brass[2]);
      p.ell(x, 14, 5, 4, C.brass[4]);
      p.ell(x, 14, 4, 3, C.aether[1]);
      p.ell(x - 1, 13, 2, 1.4, C.aether[3]);
    }
    p.rect(27, 13, 3, 2, C.brass[2]);
  }
  if (h === 'top') {
    p.ell(28, 13, 18, 3, hc[1]);
    p.rect(18, 0, 20, 13, hc[2]);
    p.rect(18, 0, 5, 13, hc[3]);
    p.rect(33, 0, 5, 13, hc[1]);
    p.rect(18, 9, 20, 3, C.brass[2]);
    p.gear(33, 9, 4, 7, C.brass, 0.2);
  }
  if (h === 'cap') {
    p.ell(28, 10, 15, 8, hc[2]);
    p.ell(24, 8, 9, 5, hc[3]);
    p.rect(14, 12, 28, 3, hc[1]);
    p.rect(14, 12, 28, 1, C.brass[3]);
    p.poly(
      [
        [14, 15],
        [42, 15],
        [38, 19],
        [18, 19],
      ],
      hc[0],
    );
    p.gear(28, 9, 4, 7, C.brass);
  }
  if (h === 'helmet') {
    p.ball(28, 13, 16, 11, C.iron);
    p.rect(10, 15, 36, 3, C.iron[2]);
    p.rect(10, 15, 36, 1, C.iron[4]);
    p.rect(12, 18, 32, 2, null);
    p.ell(28, 9, 5, 5, C.brass[2]);
    p.ell(28, 9, 3.4, 3.4, C.iron[1]);
    for (let y = 18; y < 20; y++) for (let x = 12; x < 44; x++) if (!p.has(x, y)) p.set(x, y, x > 16 && x < 40 ? sk[1] : '#2a2028');
  }
  if (h === 'band') {
    p.poly(
      [
        [15, 17],
        [20, 10],
        [36, 10],
        [41, 17],
        [41, 20],
        [15, 20],
      ],
      hc[2],
    );
    p.rect(15, 18, 26, 2, hc[1]);
    p.poly(
      [
        [17, 15],
        [21, 11],
        [30, 11],
        [22, 15],
      ],
      hc[3],
    );
  }
  if (o.monocle) {
    p.ell(33, 24, 4, 4, C.brass[3]);
    p.ell(33, 24, 3, 3, C.aether[4]);
    p.rect(32, 23, 2, 2, INK);
    p.line(36, 27, 38, 36, C.brass[3]);
  }
  if (o.soot) {
    p.rect(20, 31, 4, 1, C.cloth[1]);
    p.rect(34, 26, 3, 2, C.cloth[1]);
  }
  return p;
}
export const PORTRAIT_EXTRA = {
  vesta: { old: true, soot: true, iris: C.ember[1] },
  dogma: { iris: C.wood[1], soot: true },
  pipette: { iris: C.violet[2] },
  ratchet: { monocle: true },
  ord: { old: true },
  station: { iris: C.navy[2] },
};
