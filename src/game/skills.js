// 通常攻撃（武器種の機構）と機関核スキルの発動
import { G } from './state.js';
import { SKILLS, supportFits } from '../data/skills.js';
import { R, dist } from '../core/util.js';
import { rollHit, hitArc, hitCircle, shoot, zone, chain, targetNear, telegraph, igniteOil, explode, near } from './combat.js';
import { burst, smoke, ring, slash, bolt, shake, part, SPARK, COLS } from './fx.js';
import { sfx } from '../core/audio.js';
import { C } from '../art/palette.js';
import { blocked, los } from './world.js';

const dirV = (a, l = 1) => [Math.cos(a) * l, Math.sin(a) * l];

// ---- 通常攻撃 --------------------------------------------------------------
export function basicTime() {
  const p = G.p,
    s = p.S;
  let sp = s.aspd;
  if (s.weapon.type === 'sword') sp *= 1 + p.rpm * 0.4;
  if (p.buff.overdrive > 0) sp *= 1.35;
  if (p.slow > 0) sp *= 0.8;
  return s.weapon.time / sp;
}
export function basicAttack(ang) {
  const p = G.p,
    s = p.S,
    w = s.weapon,
    x = p.x,
    y = p.y - 2;
  const mk =
    (m = 1, o = {}) =>
    () =>
      rollHit(m, { basic: true, ...o });
  if (w.type === 'hammer') {
    p.combo = (p.combo + 1) % 3;
    const third = p.combo === 0;
    slash(x, y, ang, w.range + 6, w.arc, '#e8e0d0', 0.18);
    sfx('swingH');
    const n = hitArc(x, y, ang, w.range, w.arc, mk(1), { kb: 110 });
    const [dx, dy] = dirV(ang, 24);
    if (n) shake(1.6);
    if (third) {
      // 排圧
      ring(x + dx, y + dy, 34 * s.aoe, '#ffb45a');
      smoke(x + dx, y + dy, 10, { a: 0.5, size: 1.4 });
      burst(x + dx, y + dy, 14, SPARK);
      sfx('steam');
      sfx('slam');
      shake(3);
      hitCircle(x + dx, y + dy, 34 * s.aoe, mk(0.7, { conv: { fire: 0.7 } }), { fire: true });
    }
    if (s.eff.has('thunderhammer')) {
      const e = targetNear(x, y, ang, 90, 2);
      if (e) {
        chain(x + dx, y + dy, e, 3, () => rollHit(0.45, { conv: { light: 1 } }));
        sfx('zap');
      }
    }
  } else if (w.type === 'sword') {
    p.combo ^= 1;
    slash(x, y, ang, w.range + 6, w.arc, p.rpm > 0.7 ? '#ffb45a' : '#e2e8e6', 0.13, p.combo ? 1 : -1);
    sfx('swing');
    if (hitArc(x, y, ang, w.range, w.arc, mk(1), { kb: 45 })) {
      p.rpm = Math.min(1, p.rpm + 0.14);
      p.rpmT = 2.2;
    }
  } else if (w.type === 'gun') {
    const last = p.ammo === 1;
    p.ammo--;
    const n = 1 + s.proj;
    for (let i = 0; i < n; i++) {
      const a = ang + (i - (n - 1) / 2) * 0.12 + R.range(-0.02, 0.02),
        [dx, dy] = dirV(a);
      shoot({
        x: x + dx * 14,
        y: y + dy * 10,
        vx: dx * 390,
        vy: dy * 390,
        life: 0.62,
        pierce: s.pierce + (last ? 4 : 0),
        mk: mk(last ? 2.2 : n > 1 ? 0.8 : 1),
        sprite: s.eff.has('spike') ? 'spike' : last ? 'big' : 'rivet',
        trail: last ? '#ffb45a' : undefined,
        kb: last ? 120 : 35,
        ret: s.eff.has('spike'),
        r: last ? 5 : 3,
      });
    }
    const [mx, my] = dirV(ang, 18);
    burst(x + mx, y + my, last ? 8 : 3, SPARK, { ang, spread: 0.5, z: 12 });
    smoke(x + mx, y + my, 1, { a: 0.3, z: 12 });
    sfx(last ? 'shotBig' : 'shot');
    if (last) shake(2);
    if (p.ammo <= 0) {
      p.reload = 0.75 / s.aspd;
    }
  } else {
    const e = targetNear(x, y, ang, w.range * 1.05, 0.65),
      [dx, dy] = dirV(ang, 16);
    sfx('zap');
    burst(x + dx, y + dy, 3, COLS.light, { z: 14 });
    if (e) chain(x + dx, y + dy - 10, e, 2 + s.chain, () => rollHit(1, { basic: true, conv: { light: 0.6 } }));
    else {
      // 空撃ち。壁や地面に落ちる
      let l = w.range;
      const [ux, uy] = dirV(ang);
      while (l > 20 && !los(x, y, x + ux * l, y + uy * l)) l -= 8;
      bolt(x + dx, y + dy - 10, x + ux * l, y + uy * l, '#74e2ea', 0.14);
      hitCircle(x + ux * l, y + uy * l, 10, mk(1, { conv: { light: 0.6 } }));
    }
  }
}

// ---- スキル ----------------------------------------------------------------
export function skillInfo(id) {
  const p = G.p,
    s = p.S,
    k = SKILLS[id],
    sup = (p.sockets[id] || []).filter((g) => g && supportFits(g, id));
  let cost = k.cost,
    time = k.time,
    cd = k.cd;
  const COST = {
    multi: 1.3,
    wide: 1.2,
    heat: 1.15,
    volt: 1.15,
    frost: 1.15,
    thrift: 0.6,
    haste: 1.1,
    leech: 1.2,
    brutal: 1.35,
    echo: 1.45,
  };
  for (const g of sup) cost *= COST[g];
  if (sup.includes('haste')) {
    time /= 1.25;
    cd *= 0.85;
  }
  if (sup.includes('brutal')) time *= 1.15;
  if (id === 'cryo' && s.weapon.type === 'gun') cd *= 0.6;
  const lv = s.skillLv;
  return {
    k,
    sup,
    cost: Math.max(1, Math.round(cost * s.cost * (1 + (lv - 1) * 0.05))),
    time: time / (1 + (s.aspd - 1) * 0.6) / (p.buff.overdrive > 0 && id !== 'whirl' ? 1.25 : 1),
    cd: cd * s.cdr,
    lv,
    mult: k.mult * (1 + (lv - 1) * 0.07),
    flat: 2 + lv * 1.2,
    aoe: s.aoe * (sup.includes('wide') ? 1.35 : 1),
    multi: sup.includes('multi'),
  };
}
export function canCast(id) {
  const p = G.p,
    i = skillInfo(id);
  if ((p.cds[id] || 0) > 0) return '再使用まで待つ';
  if (p.S.eff.has('bloodfuel')) return p.hp > i.cost + 5 ? null : 'ライフが足りない';
  return p.sp >= i.cost ? null : '蒸気圧が足りない';
}
export function payCast(id) {
  const p = G.p,
    i = skillInfo(id);
  if (p.S.eff.has('bloodfuel')) p.hp -= i.cost;
  else p.sp -= i.cost;
  if (i.cd) {
    p.cds[id] = i.cd;
    p.cdMax[id] = i.cd;
  }
  return i;
}
export function cast(id, ang, tx, ty, echo = 1) {
  const p = G.p,
    s = p.S,
    i = skillInfo(id),
    x = p.x,
    y = p.y - 2,
    wt = s.weapon.type;
  const mk =
    (m = 1, o = {}) =>
    () =>
      rollHit(i.mult * m * echo, {
        conv: i.k.conv,
        flat: i.flat,
        sup: i.sup,
        stun: i.k.stun,
        skill: id,
        chill: i.k.chill,
        multi: i.multi && i.k.tags.length,
        ...o,
      });
  const [ux, uy] = dirV(ang);
  if (i.sup.includes('echo') && echo === 1) telegraph({ hidden: true, x, y, dur: 0.3, fn: () => !p.dead && cast(id, p.aim, tx, ty, 0.55) });
  // 範囲スキルの着地点は射程内に収める
  const reach = (max) => {
    let d = Math.min(max, dist(x, y, tx, ty));
    while (d > 8 && !los(x, y, x + ux * d, y + uy * d)) d -= 6;
    return [x + ux * d, y + uy * d];
  };
  switch (id) {
    case 'steamburst': {
      const r = 66 * i.aoe * (wt === 'hammer' ? 1.3 : 1);
      sfx('steam');
      shake(1);
      for (let k = 0; k < 26; k++) {
        const a = ang + R.range(-0.45, 0.45),
          v = R.range(0.6, 1) * r * 2.4;
        part({
          x: x + ux * 10,
          y: y + uy * 8,
          z: 10,
          vx: Math.cos(a) * v,
          vy: Math.sin(a) * v,
          vz: R.range(0, 14),
          life: 0.42,
          size: R.range(3, 7),
          col: R.pick(['#fff3e0', '#ffcf9a', '#ff9433', '#e8dcd0']),
          kind: 'smoke',
          a: 0.6,
          drag: 0.93,
          glow: k % 3 === 0,
        });
      }
      hitArc(x, y, ang, r, 0.55, mk(), { kb: 90, fire: true });
      break;
    }
    case 'slam': {
      const r = 38 * i.aoe,
        cx = x + ux * 26,
        cy = y + uy * 22;
      const go = (m, rr) => {
        ring(cx, cy, rr, '#f8dd85', 0.35);
        ring(cx, cy, rr * 0.6, '#fffbe0', 0.22);
        burst(cx, cy, 20, [C.ash[4], C.ash[3], C.brass[3]], { z: 2, up1: 130, v1: 130 });
        sfx('slam');
        shake(4.5);
        hitCircle(cx, cy, rr, mk(m), { kb: 130 });
      };
      go(1, r);
      if (s.eff.has('thunderhammer')) {
        const e = targetNear(x, y, ang, 100, 3);
        if (e) chain(cx, cy, e, 3, () => rollHit(0.6, { conv: { light: 1 }, skill: id }));
      }
      if (wt === 'hammer') telegraph({ hidden: true, x: cx, y: cy, dur: 0.35, fn: () => go(0.5, r * 1.35) });
      break;
    }
    case 'volley': {
      const n = 5 + s.proj + (i.multi ? 2 : 0) + (wt === 'gun' ? 2 : 0);
      sfx('shotBig');
      shake(1.5);
      smoke(x + ux * 14, y + uy * 12, 3, { z: 12 });
      for (let k = 0; k < n; k++) {
        const a = ang + (k - (n - 1) / 2) * 0.13,
          [dx, dy] = dirV(a);
        shoot({
          x: x + dx * 12,
          y: y + dy * 10,
          vx: dx * 350,
          vy: dy * 350,
          life: 0.55,
          pierce: s.pierce,
          mk: mk(),
          sprite: s.eff.has('spike') ? 'spike' : 'rivet',
          kb: 60,
          ret: s.eff.has('spike'),
          fire: i.sup.includes('heat'),
        });
      }
      break;
    }
    case 'arc': {
      const e = targetNear(x, y, ang, 170, 0.9) || targetNear(tx, ty, 0, 50, 9);
      sfx('zap');
      shake(1);
      if (e) chain(x + ux * 12, y + uy * 10 - 10, e, 3 + s.chain + (i.multi ? 1 : 0) + (wt === 'rod' ? 2 : 0), mk(), 92);
      else bolt(x + ux * 12, y - 10, x + ux * 120, y + uy * 120, '#74e2ea', 0.16);
      break;
    }
    case 'cryo': {
      const [gx, gy] = reach(190),
        d = dist(x, y, gx, gy),
        life = 0.25 + d / 420,
        r = 46 * i.aoe;
      sfx('swing');
      shoot({
        x,
        y,
        vx: (gx - x) / life,
        vy: (gy - y) / life,
        life,
        lob: 26,
        sprite: 'cryo',
        mk: null,
        end: (b) => {
          sfx('freeze');
          sfx('boom');
          ring(b.x, b.y, r, '#c4f1ff', 0.4);
          ring(b.x, b.y, r * 0.6, '#ffffff', 0.25);
          burst(b.x, b.y, 26, COLS.cold, { v1: 130 });
          smoke(b.x, b.y, 10, { col: '#c4f1ff' });
          shake(2.5);
          hitCircle(b.x, b.y, r, mk(), { kb: 40 });
        },
      });
      break;
    }
    case 'oilslick': {
      const [gx, gy] = reach(160),
        d = dist(x, y, gx, gy),
        life = 0.2 + d / 420,
        r = 38 * i.aoe * (wt === 'hammer' ? 1.3 : 1);
      sfx('swing');
      shoot({
        x,
        y,
        vx: (gx - x) / life,
        vy: (gy - y) / life,
        life,
        lob: 20,
        sprite: 'oil',
        mk: null,
        end: (b) => {
          sfx('drop');
          burst(b.x, b.y, 16, [C.oil[2], C.oil[3], C.oil[4]], { z: 4 });
          zone({ kind: 'oil', x: b.x, y: b.y, r, life: 9, friendly: true });
          hitCircle(b.x, b.y, r, mk(), { kb: 0 });
          if (i.sup.includes('heat')) igniteOil(b.x, b.y, 5);
        },
      });
      break;
    }
    case 'turret': {
      const [gx, gy] = reach(60),
        max = 1 + s.turretMax;
      while (G.turrets.length >= max) popTurret(G.turrets[0]);
      sfx('equip');
      smoke(gx, gy, 6);
      G.turrets.push({
        x: gx,
        y: gy,
        t: 0,
        life: 10,
        cd: 0.3,
        ang,
        mk: mk(1, { turret: true }),
        n: 1 + s.proj + (i.multi ? 1 : 0),
        rate: 0.42 / (wt === 'gun' ? 1.3 : 1) / s.aspd,
      });
      break;
    }
    case 'magnet': {
      const [gx, gy] = reach(180);
      sfx('zap');
      ring(gx, gy, 60 * i.aoe, '#d5a4dc', 0.5);
      zone({ kind: 'magnet', x: gx, y: gy, r: 62 * i.aoe, life: 2.5 * (wt === 'rod' ? 1.4 : 1), tick: 0.42, mk: mk() });
      break;
    }
    case 'overdrive':
      p.buff.overdrive = 7;
      if (wt === 'sword') {
        p.rpm = 1;
        p.rpmT = 7;
      }
      sfx('level');
      ring(p.x, p.y, 34, '#ff9433', 0.5);
      burst(p.x, p.y, 20, SPARK, { up1: 130 });
      break;
    default:
  }
}
/** 旋回刃：動いている間、毎フレーム呼ばれる */
export function whirlTick(act, dt) {
  const p = G.p,
    i = skillInfo('whirl'),
    r = 33 * i.aoe;
  act.tk = (act.tk || 0) - dt;
  if (act.tk > 0) return;
  act.tk = 0.17 / p.S.aspd;
  slash(p.x, p.y - 2, act.t * 14, r, 2.4, '#e2e8e6', 0.18);
  sfx('swing');
  hitCircle(p.x, p.y, r, () => rollHit(i.mult, { flat: i.flat * 0.5, sup: i.sup, skill: 'whirl', stun: 0.5 }), { kb: 20 });
}
export function startLeap(act, tx, ty) {
  const p = G.p,
    i = skillInfo('leap');
  let d = Math.min(135, dist(p.x, p.y, tx, ty));
  const a = Math.atan2(ty - p.y, tx - p.x);
  while (
    d > 0 &&
    (blocked(p.x + Math.cos(a) * d, p.y + Math.sin(a) * d, 5) || !los(p.x, p.y, p.x + Math.cos(a) * d, p.y + Math.sin(a) * d))
  )
    d -= 5;
  d = Math.max(0, d);
  Object.assign(act, { x0: p.x, y0: p.y, x1: p.x + Math.cos(a) * d, y1: p.y + Math.sin(a) * d, info: i });
  sfx('leap');
  smoke(p.x, p.y, 8);
}
export function landLeap(act) {
  const p = G.p,
    i = act.info,
    r = 40 * i.aoe * (p.S.weapon.type === 'hammer' ? 1.3 : 1);
  ring(p.x, p.y, r, '#f8dd85', 0.35);
  burst(p.x, p.y, 22, [C.ash[4], C.ash[3], C.brass[3]], { z: 2, up1: 120 });
  smoke(p.x, p.y, 8);
  sfx('slam');
  shake(4.5);
  hitCircle(p.x, p.y, r, () => rollHit(i.mult, { flat: i.flat, sup: i.sup, stun: i.k.stun, skill: 'leap' }), {
    kb: 120,
    fire: i.sup.includes('heat'),
  });
}

export function popTurret(t) {
  G.turrets.splice(G.turrets.indexOf(t), 1);
  if (G.p.S.eff.has('sentinel')) explode(t.x, t.y, 44, G.p.S.weapon.dmg[1] * 2.2 * (1 + G.p.S.turret / 100), { shake: 3 });
  else smoke(t.x, t.y, 5);
}
export function updateTurrets(dt) {
  for (const t of G.turrets.slice()) {
    t.t += dt;
    t.cd -= dt;
    t.fl = Math.max(0, (t.fl || 0) - dt);
    if (t.t > t.life) {
      popTurret(t);
      continue;
    }
    if (t.cd > 0) continue;
    const e = near(t.x, t.y, 150)
      .filter((q) => los(t.x, t.y, q.x, q.y))
      .sort((a, b) => dist(t.x, t.y, a.x, a.y) - dist(t.x, t.y, b.x, b.y))[0];
    if (!e) {
      t.cd = 0.15;
      continue;
    }
    t.cd = t.rate;
    t.fl = 0.07;
    t.ang = Math.atan2(e.y - t.y, e.x - t.x);
    for (let k = 0; k < t.n; k++) {
      const a = t.ang + (k - (t.n - 1) / 2) * 0.16;
      shoot({
        x: t.x + Math.cos(a) * 10,
        y: t.y + Math.sin(a) * 8,
        vx: Math.cos(a) * 340,
        vy: Math.sin(a) * 340,
        life: 0.5,
        pierce: G.p.S.pierce,
        mk: t.mk,
        sprite: 'rivet',
        kb: 20,
      });
    }
    sfx('shot');
  }
}
