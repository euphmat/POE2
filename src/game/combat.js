// ダメージ計算、状態異常、投射物、設置効果、撃破とドロップ
import { G, hooks, addGood } from './state.js';
import { R, TAU, clamp, dist, angDiff } from '../core/util.js';
import { DMG, C } from '../art/palette.js';
import { MONSTERS, xpNeed, MAX_LV } from '../data/monsters.js';
import { CATALYSTS, ALL_GOODS } from '../data/items.js';
import { ELEMENTS, damageTakenFactor, computeStats } from './stats.js';
import { randomItem, makeItem } from './items.js';
import { burst, smoke, ring, bolt, text, shake, part, COLS, SPARK } from './fx.js';
import { sfx } from '../core/audio.js';
import { blocked, los, wallAt } from './world.js';

export const S = () => G.p.S;
export function refreshStats() {
  const p = G.p,
    lr = p.S ? p.hp / p.S.life : 1,
    sr = p.S ? p.sp / p.S.sp : 1;
  p.S = computeStats(p);
  p.hp = Math.min(p.S.life, Math.max(1, Math.round(p.S.life * lr)));
  p.sp = Math.min(p.S.sp, p.S.sp * sr);
}

/** 1回の命中ぶんのダメージを組み立てる */
export function rollHit(mult, o = {}) {
  const p = G.p,
    s = p.S,
    d = {};
  for (const e of ELEMENTS) d[e] = R.range(s.adds[e][0], s.adds[e][1]);
  d.phys += R.range(s.weapon.dmg[0], s.weapon.dmg[1]);
  const conv = o.conv || {};
  const pool = d.phys + (o.flat || 0);
  d.phys = pool;
  for (const e in conv) {
    d[e] += pool * conv[e];
    d.phys -= pool * conv[e];
  }
  const total = ELEMENTS.reduce((a, e) => a + d[e], 0);
  const sup = o.sup || [];
  if (sup.includes('heat')) d.fire += total * 0.3;
  if (sup.includes('volt')) d.light += total * 0.3;
  if (sup.includes('frost')) d.cold += total * 0.25;
  let more = mult;
  if (sup.includes('brutal')) more *= 1.4;
  if (sup.includes('multi') && o.multi) more *= 0.8;
  if (p.buff.overdrive > 0) more *= 1.15;
  if (s.eff.has('overpressure') && p.sp >= s.sp * 0.8) more *= 1.3;
  if (s.eff.has('bloodfuel') && o.skill) more *= 1.2;
  if (s.eff.has('sentinel') && !o.turret) more *= 0.85;
  if (o.turret) more *= 1 + s.turret / 100;
  for (const e of ELEMENTS) d[e] = Math.max(0, d[e]) * (1 + (s.inc.all + s.inc[e]) / 100) * more;
  let cc = s.crit + (o.crit || 0);
  if (s.eff.has('lamplight') && p.dark) cc += 8;
  const crit = R() * 100 < cc;
  if (crit) for (const e of ELEMENTS) d[e] *= s.critMul;
  return {
    d,
    crit,
    sup,
    chill: o.chill || 0,
    stun: (o.stun ?? s.weapon.stun) * (1 + s.stun / 100),
    basic: o.basic,
    skill: o.skill,
    turret: o.turret,
  };
}

/** 敵にダメージを与える */
export function hurt(e, h, o = {}) {
  if (e.dead || e.spawnT > 0) return 0;
  const s = S(),
    res = MONSTERS[e.k].res || {};
  let tot = 0,
    top = 'phys',
    topV = 0;
  const dealt = {};
  for (const t of ELEMENTS) {
    let v = h.d[t];
    if (!v) continue;
    if (t === 'phys') v *= damageTakenFactor(e.armour * (e.corrode > 0 ? 0.4 : 1), v);
    v *= 1 - clamp((res[t] || 0) - (e.corrode > 0 ? 10 : 0), -100, 90) / 100;
    dealt[t] = v;
    tot += v;
    if (v > topV) {
      topV = v;
      top = t;
    }
  }
  let m = 1;
  if (e.shock > 0) m *= 1.2;
  if (e.open > 0) m *= 1.5;
  if (s.eff.has('frostcore') && (e.slow > 0 || e.freeze > 0)) m *= 1.25;
  if (e.rank || e.boss) m *= 1 + s.boss / 100;
  tot *= m;
  e.hp -= tot;
  e.flash = 0.09;
  e.awake = true;
  text(e.x, e.y, Math.max(1, Math.round(tot)), h.crit ? '#ffe28c' : DMG[top], { big: h.crit, z: e.h + 4 });
  burst(e.x, e.y, h.crit ? 9 : 4, COLS[top], { z: e.h * 0.5, ang: o.ang, spread: 0.9, v1: h.crit ? 130 : 80 });
  if (h.crit) {
    G.hitstop = Math.max(G.hitstop, 0.035);
    sfx('crit');
  } else sfx(top === 'light' ? 'zap' : top === 'fire' ? 'sizzle' : 'hit');

  // 吸収
  const lp = s.leech + (h.sup.includes('leech') ? 4 : 0);
  if (lp) heal(Math.min((tot * lp) / 100, s.life * 0.05));
  if (h.basic) {
    if (s.onHit) heal(s.onHit);
    G.p.sp = Math.min(s.sp, G.p.sp + 1.6 + s.spOnHit);
  }

  // 状態異常
  const long = s.eff.has('longfuse') ? 2 : 1,
    am = 1 + s.ailment / 100,
    bossMul = e.boss ? 0.4 : 1;
  if (dealt.fire && R() * 100 < 14 + s.ignite + (h.sup.includes('heat') ? 25 : 0)) {
    e.burn = Math.max(e.burn, 3 * long);
    e.burnD = Math.max(e.burnD, dealt.fire * 0.42 * am);
  }
  if (dealt.light && R() * 100 < 12 + s.shock + (h.sup.includes('volt') ? 25 : 0)) e.shock = 3.5 * long;
  if (dealt.acid) e.corrode = 4 * long;
  if (dealt.phys && R() * 100 < s.bleed + (h.basic && s.weapon.type === 'sword' ? 15 : 0)) {
    e.bleed = 4 * long;
    e.bleedD = Math.max(e.bleedD, dealt.phys * 0.32 * am);
  }
  if (dealt.cold || h.chill) {
    e.slow = 2.2 * long;
    e.frost += (((dealt.cold || 0) / e.maxhp) * 140 + h.chill * 0.6 + 6) * (1 + s.chill / 100) * bossMul;
    if (e.frost >= 100) {
      e.frost = 0;
      e.freeze = (e.boss ? 0.7 : 1.8) * Math.min(long, 1.5);
      sfx('freeze');
      burst(e.x, e.y, 14, COLS.cold, { z: 12 });
    }
  }
  // よろめき
  if (!e.open) {
    e.stun += (((tot / e.maxhp) * 110 + 3.2) * h.stun) / (e.stunRes || 1);
    if (e.stun >= 100) stagger(e, e.boss ? 2.2 : 1.1);
  }
  if (o.kb && !e.boss) {
    const k = o.kb / (e.r / 6);
    e.kx += Math.cos(o.ang) * k;
    e.ky += Math.sin(o.ang) * k;
  }
  if (s.eff.has('guillotine') && e.hp > 0 && e.hp < e.maxhp * (e.boss ? 0.08 : 0.18)) {
    e.hp = 0;
    text(e.x, e.y, '断頭', '#ff6a4a', { big: true, z: e.h + 14 });
  }
  if (e.hp <= 0) kill(e);
  return tot;
}
export function stagger(e, t) {
  e.stun = 0;
  e.stag = t;
  e.state = 'stagger';
  e.st = 0;
  e.tele = null;
  text(e.x, e.y, 'よろめき', '#f8dd85', { z: e.h + 14 });
  burst(e.x, e.y, 10, SPARK, { z: e.h });
}
/** 継続ダメージ（色だけ変えて静かに削る） */
export function dot(e, v, type) {
  if (e.dead) return;
  const res = MONSTERS[e.k].res || {};
  e.hp -= v * (1 - clamp(res[type] || 0, -100, 90) / 100);
  if (e.hp <= 0) kill(e);
}
export function heal(v, show) {
  const p = G.p;
  if (p.dead) return;
  p.hp = Math.min(p.S.life, p.hp + v);
  if (show) text(p.x, p.y, '+' + Math.round(v), '#9ae05a', { z: 34 });
}

export function near(x, y, r) {
  return G.enemies.filter((e) => !e.dead && Math.hypot(e.x - x, (e.y - y) * 1.15) < r + e.r);
}
/** 円範囲の攻撃 */
export function hitCircle(x, y, r, mk, o = {}) {
  let n = 0;
  for (const e of near(x, y, r)) {
    hurt(e, mk(), { ang: Math.atan2(e.y - y, e.x - x), kb: o.kb ?? 60 });
    n++;
  }
  hitProps(x, y, r, o.fire);
  if (o.fire) igniteOil(x, y, r);
  return n;
}
/** 扇状の攻撃 */
export function hitArc(x, y, ang, range, arc, mk, o = {}) {
  let n = 0;
  for (const e of near(x, y, range)) {
    const a = Math.atan2(e.y - y, e.x - x),
      d = dist(x, y, e.x, e.y);
    if (d > e.r + 6 && Math.abs(angDiff(ang, a)) > arc) continue;
    hurt(e, mk(), { ang: a, kb: o.kb ?? 70 });
    n++;
    if (o.each) o.each(e);
  }
  hitProps(x + Math.cos(ang) * range * 0.55, y + Math.sin(ang) * range * 0.55, range * 0.6, o.fire);
  if (o.fire) igniteOil(x + Math.cos(ang) * range * 0.6, y + Math.sin(ang) * range * 0.6, range * 0.6);
  return n;
}
let propHit = () => {};
export const onPropHit = (f) => {
  propHit = f;
};
function hitProps(x, y, r, fire) {
  propHit(x, y, r, fire);
}

export function chain(x, y, first, n, mk, range = 78) {
  const seen = new Set();
  let cx = x,
    cy = y,
    e = first,
    k = 0;
  while (e && k <= n) {
    bolt(cx, cy, e.x, e.y - e.h * 0.5, k % 2 ? '#74e2ea' : '#dcffff', 0.2, 2);
    seen.add(e);
    cx = e.x;
    cy = e.y - e.h * 0.5;
    const ex = e.x,
      ey = e.y;
    hurt(e, mk(), { ang: 0 });
    k++;
    e = near(ex, ey, range)
      .filter((q) => !seen.has(q) && los(ex, ey, q.x, q.y))
      .sort((a, b) => dist(ex, ey, a.x, a.y) - dist(ex, ey, b.x, b.y))[0];
  }
  return k;
}
export function targetNear(x, y, ang, range, arc) {
  let best = null,
    bs = 1e9;
  for (const e of near(x, y, range)) {
    const a = Math.atan2(e.y - y, e.x - x),
      d = dist(x, y, e.x, e.y),
      da = Math.abs(angDiff(ang, a));
    if (da > arc || !los(x, y, e.x, e.y)) continue;
    const sc = d + da * 70;
    if (sc < bs) {
      bs = sc;
      best = e;
    }
  }
  return best;
}

// ---- 投射物 --------------------------------------------------------------
export function shoot(o) {
  G.shots.push({ r: 3, life: 1.2, t: 0, pierce: 0, hits: new Set(), z: 11, friendly: true, sprite: 'rivet', ...o });
}
export function updateShots(dt) {
  const p = G.p;
  G.shots = G.shots.filter((b) => {
    b.t += dt;
    const step = Math.max(1, Math.ceil((Math.hypot(b.vx, b.vy) * dt) / 6));
    for (let i = 0; i < step; i++) {
      b.x += (b.vx * dt) / step;
      b.y += (b.vy * dt) / step;
      if (b.lob) continue;
      if (wallAt(b.x, b.y)) {
        if (b.back) continue;
        if (b.friendly) hitProps(b.x, b.y, 7, b.fire);
        burst(b.x, b.y, 4, SPARK, { z: b.z });
        if (b.end) b.end(b);
        return recall(b);
      }
      if (b.friendly) {
        for (const e of G.enemies) {
          if (e.dead || b.hits.has(e) || Math.hypot(e.x - b.x, e.y - 4 - b.y) > e.r + b.r + 2) continue;
          b.hits.add(e);
          hurt(e, b.mk(), { ang: Math.atan2(b.vy, b.vx), kb: b.kb ?? 50 });
          if (b.fire) igniteOil(b.x, b.y, 10);
          if (b.pierce-- <= 0 && !b.back) {
            if (b.end) b.end(b);
            return recall(b);
          }
        }
      } else if (!p.dead && Math.hypot(p.x - b.x, p.y - 2 - b.y) < 6 + b.r) {
        if (hurtPlayer(b.dmg, b.type, b.src)) {
          if (b.slow) p.slow = 1.6;
          if (b.end) b.end(b);
          return false;
        }
      }
    }
    if (b.trail && R.chance(0.5)) part({ x: b.x, y: b.y, z: b.z, life: 0.25, col: b.trail, size: 1, g: 0 });
    if (b.back && dist(b.x, b.y, p.x, p.y) < 10) return false;
    if (b.back) {
      const a = Math.atan2(p.y - b.y, p.x - b.x);
      b.vx = Math.cos(a) * 300;
      b.vy = Math.sin(a) * 300;
    }
    if (b.lob) b.z = 11 + Math.sin(Math.min(1, b.t / b.life) * Math.PI) * b.lob;
    if (b.t >= b.life) {
      if (b.end) b.end(b);
      return recall(b);
    }
    return true;
  });
}
function recall(b) {
  if (!b.ret || b.back) return false;
  b.back = true;
  b.hits = new Set();
  b.pierce = 99;
  b.life = b.t + 1.2;
  b.sprite = 'spike';
  return true;
}

// ---- 地面に残る効果 --------------------------------------------------------
export function zone(o) {
  const z = { t: 0, tk: 0, tick: 0.4, life: 3, friendly: true, seed: R() * 99, ...o };
  G.zones.push(z);
  return z;
}
export function igniteOil(x, y, r) {
  for (const z of G.zones)
    if (z.kind === 'oil' && !z.lit && Math.hypot(z.x - x, z.y - y) < z.r + r) {
      z.lit = true;
      z.t = z.life;
      sfx('ignite');
      burst(z.x, z.y, 18, SPARK, { v1: 120 });
      const base = G.p.S.weapon.dmg[1] + G.p.lv * 2;
      zone({
        kind: 'fire',
        x: z.x,
        y: z.y,
        r: z.r * 1.1,
        life: 4,
        friendly: 'both',
        dps: base * 0.9 * (1 + (G.p.S.inc.fire + G.p.S.inc.all) / 100),
        pdmg: 4 + G.p.lv,
      });
    }
}
export function explode(x, y, r, dmg, o = {}) {
  ring(x, y, r, '#ffb45a', 0.35);
  ring(x, y, r * 0.6, '#ffe28c', 0.25);
  burst(x, y, 26, SPARK, { v1: 170, up1: 120 });
  smoke(x, y, 9, { col: '#4a3f3e', size: 1.5 });
  shake(o.shake ?? 5);
  sfx('boom');
  if (o.friendly !== false)
    for (const e of near(x, y, r))
      hurt(
        e,
        { d: { phys: 0, fire: dmg, cold: 0, light: 0, acid: 0 }, crit: false, sup: [], chill: 0, stun: 1.5 },
        { ang: Math.atan2(e.y - y, e.x - x), kb: 120 },
      );
  if (o.hostile && dist(x, y, G.p.x, G.p.y) < r + 5) hurtPlayer(o.hostile, 'fire');
  igniteOil(x, y, r);
  hitProps(x, y, r, true);
}
export function updateZones(dt) {
  const p = G.p;
  for (let i = 0; i < G.zones.length; i++) {
    const z = G.zones[i];
    z.t += dt;
    z.tk -= dt;
    if (z.follow) {
      z.x = z.follow.x;
      z.y = z.follow.y;
    }
    const go = z.tk <= 0;
    if (go) z.tk += z.tick;
    if (z.kind === 'magnet') {
      for (const e of near(z.x, z.y, z.r))
        if (!e.boss) {
          const a = Math.atan2(z.y - e.y, z.x - e.x),
            d = dist(z.x, z.y, e.x, e.y);
          if (d > 6 && !blocked(e.x + Math.cos(a) * 3, e.y + Math.sin(a) * 3, 5, e.fly)) {
            e.x += Math.cos(a) * 95 * dt;
            e.y += Math.sin(a) * 95 * dt;
          }
        }
      if (R.chance(0.4)) {
        const a = R() * TAU;
        bolt(z.x, z.y - 6, z.x + Math.cos(a) * z.r * 0.8, z.y + Math.sin(a) * z.r * 0.6, '#d5a4dc', 0.12);
      }
    }
    if (z.kind === 'fire' && R.chance(z.r * dt * 0.5)) {
      const a = R() * TAU,
        q = Math.sqrt(R()) * z.r;
      part({
        x: z.x + Math.cos(a) * q,
        y: z.y + Math.sin(a) * q * 0.8,
        z: 0,
        vz: R.range(20, 50),
        g: 0,
        life: 0.45,
        size: 2,
        col: R.pick(SPARK),
        glow: 1,
      });
    }
    if (z.kind === 'steam' && R.chance(z.r * dt * 0.5))
      smoke(z.x + R.range(-z.r, z.r) * 0.7, z.y + R.range(-z.r, z.r) * 0.5, 1, { a: 0.35 });
    if (!go) continue;
    if (z.friendly)
      for (const e of near(z.x, z.y, z.r)) {
        if (z.kind === 'oil') e.oiled = 0.6;
        if (z.dps) dot(e, z.dps * z.tick, z.kind === 'acid' ? 'acid' : 'fire');
        if (z.kind === 'fire') {
          e.burn = Math.max(e.burn, 1);
          e.burnD = Math.max(e.burnD, z.dps * 0.3);
        }
        if (z.mk) hurt(e, z.mk(), { ang: 0, kb: 0 });
      }
    if (z.friendly !== true && !p.dead && Math.hypot(p.x - z.x, (p.y - z.y) * 1.2) < z.r + 2) {
      if (z.pdmg) hurtPlayer(z.pdmg, z.kind === 'acid' ? 'acid' : z.kind === 'frost' ? 'cold' : 'fire', null, true);
      if (z.kind === 'web' || z.kind === 'frost' || z.kind === 'slick') p.slow = 0.7;
    }
  }
  G.zones = G.zones.filter((z) => z.t < z.life);
}
/** 予告つき攻撃。dur 秒後に fn を呼ぶ */
export function telegraph(o) {
  const t = { t: 0, dur: 0.7, ...o };
  G.tele.push(t);
  return t;
}
export function updateTele(dt) {
  G.tele = G.tele.filter((t) => {
    if (t.owner && (t.owner.dead || t.owner.tele !== t) && t.bound) return false;
    t.t += dt;
    if (t.t < t.dur) return true;
    t.fn(t);
    return false;
  });
}

// ---- プレイヤーの被弾 ------------------------------------------------------
export function hurtPlayer(dmg, type = 'phys', src = null, isDot = false) {
  const p = G.p,
    s = p.S;
  if (p.dead || G.mode !== 'play') return false;
  if (!isDot) {
    if (p.inv > 0 || p.smoke > 0) return false;
    if (R() * 100 < s.evade) {
      text(p.x, p.y, '回避', '#a59cae', { z: 34 });
      return false;
    }
  } else if (p.roll > 0) return false;
  let v = dmg * R.range(0.9, 1.1);
  if (type === 'phys') v *= damageTakenFactor(s.armour, v);
  else v *= 1 - s.res[type] / 100;
  if (p.act?.kind === 'whirl') v *= 0.7;
  v = Math.max(1, v);
  p.hp -= v;
  p.hurtT = 0.25;
  p.lastHurt = G.time;
  text(p.x, p.y, Math.round(v), '#ff6a5a', { z: 34 });
  if (!isDot) {
    burst(p.x, p.y, 6, [C.red[3], C.red[4], C.brass[3]], { z: 14 });
    shake(Math.min(6, 1.5 + (v / s.life) * 22));
    sfx('ouch');
    if (type === 'cold') p.slow = 1.4;
    if (type === 'fire') {
      p.burn = 2;
      p.burnD = v * 0.16;
    }
    if (src && !src.dead) {
      if (s.thorns) dot(src, s.thorns, 'phys');
      if (src.mods?.includes('vampire')) src.hp = Math.min(src.maxhp, src.hp + v * 2);
    }
    if (s.eff.has('smokescreen') && R.chance(0.25)) {
      p.smoke = 2;
      smoke(p.x, p.y, 16, { col: '#1a1622', a: 0.7, size: 1.6 });
      text(p.x, p.y, '黒煙', '#a59cae', { z: 40 });
    }
  }
  if (p.hp <= 0) {
    if (s.eff.has('vow') && p.vowT <= 0) {
      p.vowT = 60;
      p.hp = s.life * 0.4;
      p.inv = 1.2;
      ring(p.x, p.y, 60, '#ffe28c', 0.6);
      text(p.x, p.y, '必ず、帰る', '#ffe28c', { big: true, z: 44, life: 1.6 });
      sfx('level');
      return true;
    }
    p.hp = 0;
    p.dead = true;
    G.stats.deaths++;
    sfx('death');
    burst(p.x, p.y, 30, [C.brass[3], C.brass[4], C.iron[4], C.ember[3]], { v1: 140 });
    hooks.dead();
  }
  return true;
}

// ---- 撃破 ------------------------------------------------------------------
export function gainXp(n) {
  const p = G.p;
  if (p.lv >= MAX_LV) return;
  p.xp += n;
  while (p.lv < MAX_LV && p.xp >= xpNeed(p.lv)) {
    p.xp -= xpNeed(p.lv);
    p.lv++;
    p.pts++;
    refreshStats();
    p.hp = p.S.life;
    p.sp = p.S.sp;
    ring(p.x, p.y, 46, '#ffe28c', 0.7);
    ring(p.x, p.y, 28, '#fffbe0', 0.5);
    burst(p.x, p.y, 34, [C.brass[4], '#fffbe0', C.brass[3]], { up1: 150, g: 120, life: 1.2 });
    text(p.x, p.y, 'レベルアップ', '#ffe28c', { big: true, z: 46, life: 1.6 });
    sfx('level');
    hooks.levelUp(p.lv);
  }
}
export function drop(x, y, o) {
  const a = R() * TAU,
    v = R.range(20, 60);
  G.drops.push({ x, y, z: 8, vx: Math.cos(a) * v, vy: Math.sin(a) * v * 0.7, vz: R.range(80, 130), t: 0, ...o });
}
let onKill = () => {};
export const onEnemyKilled = (f) => {
  onKill = f;
};
export function kill(e) {
  if (e.dead) return;
  e.dead = true;
  e.hp = 0;
  G.stats.kills++;
  const s = S(),
    m = MONSTERS[e.k];
  burst(e.x, e.y, e.boss ? 60 : 12 + e.r, [C.iron[3], C.iron[4], C.brass[3], C.rust[3], C.ember[3]], {
    z: e.h * 0.5,
    v1: e.boss ? 200 : 120,
    up1: 130,
    life: 1,
  });
  for (let i = 0; i < (e.boss ? 12 : 2); i++)
    part({
      x: e.x,
      y: e.y,
      z: e.h * 0.5,
      vx: R.range(-90, 90),
      vy: R.range(-60, 60),
      vz: R.range(60, 150),
      g: 260,
      life: R.range(0.7, 1.4),
      kind: 'gear',
      size: R.int(2, e.boss ? 6 : 4),
      col: R.pick([C.brass[3], C.iron[3], C.rust[3]]),
    });
  smoke(e.x, e.y, e.boss ? 18 : 4, { col: '#4a3f3e' });
  sfx(e.boss ? 'bossdie' : 'die');
  if (e.burst)
    telegraph({
      x: e.x,
      y: e.y,
      r: 36,
      dur: 0.75,
      col: '#ff7a3a',
      fn: () => explode(e.x, e.y, 36, e.maxhp * 0.25, { hostile: e.dmg * 1.1 }),
    });
  if (s.eff.has('burnout') && e.burn > 0) explode(e.x, e.y, 40, e.maxhp * 0.2, { shake: 3 });
  gainXp(e.xp);
  // フラスコの充填
  const ch = (e.boss ? 60 : e.rank === 2 ? 22 : e.rank === 1 ? 9 : 4) * (1 + s.charge / 100);
  G.p.flask[0].c = Math.min(60, G.p.flask[0].c + ch);
  G.p.flask[1].c = Math.min(60, G.p.flask[1].c + ch);
  loot(e, m, s);
  onKill(e);
}
function loot(e, m, s) {
  if (e.noLoot) return;
  const rk = e.boss ? 3 : e.rank,
    mt = 1 + s.mats / 100,
    luck = s.rarity + [0, 40, 110, 160][rk];
  if (R.chance([0.42, 0.8, 1, 1][rk]))
    drop(e.x, e.y, { kind: 'gold', n: Math.round(R.range(1, 4) * (1 + e.lv * 0.35) * [1, 1.6, 4, 14][rk]) });
  for (const k in m.drops)
    if (R() < m.drops[k] * (rk ? 1.5 : 1))
      drop(e.x, e.y, { kind: 'good', id: k, n: Math.max(1, Math.round(R.int(1, rk === 3 ? 4 : rk + 1) * mt)) });
  if (rk >= 2 || R.chance(rk ? 0.12 : 0.015)) drop(e.x, e.y, { kind: 'good', id: 'aether', n: 1 });
  let items = [0.115, 0.4, 2, 4][rk];
  while (items > 0) {
    if (R() < items) drop(e.x, e.y, { kind: 'item', item: randomItem(e.lv + (rk === 3 ? 2 : 0), luck, s.weapon.type) });
    items--;
  }
  let cur = [0.075, 0.28, 1.4, 4][rk];
  while (cur > 0) {
    if (R() < cur) dropCatalyst(e.x, e.y);
    cur--;
  }
  if (R.chance([0.006, 0.03, 0.2, 1][rk])) drop(e.x, e.y, { kind: 'good', id: 'skillCore', n: 1 });
  if (R.chance([0.009, 0.05, 0.3, 1][rk])) drop(e.x, e.y, { kind: 'good', id: 'gearCore', n: 1 });
  if (e.k === 'mole' && !G.flags.moleheart) {
    G.flags.moleheart = 1;
    drop(e.x, e.y, { kind: 'item', item: makeItem({ unique: 'moleheart', ilvl: 9 }) });
  }
}
export function dropCatalyst(x, y) {
  const c = R.weighted(Object.entries(CATALYSTS).map(([id, v]) => ({ id, w: v.w })));
  drop(x, y, { kind: 'good', id: c.id, n: 1 });
}
/** ドロップの物理と自動回収 */
export function updateDrops(dt) {
  const p = G.p;
  G.drops = G.drops.filter((d) => {
    d.t += dt;
    if (d.z > 0 || d.vz > 0) {
      d.vz -= 330 * dt;
      d.z += d.vz * dt;
      const nx = d.x + d.vx * dt,
        ny = d.y + d.vy * dt;
      if (!blocked(nx, ny, 3)) {
        d.x = nx;
        d.y = ny;
      }
      if (d.z <= 0) {
        d.z = 0;
        d.vz = 0;
        if (d.kind === 'item') {
          sfx(d.item.r >= 2 ? 'raredrop' : 'drop');
          if (d.item.r >= 2) ring(d.x, d.y, 18, d.item.r === 3 ? '#e8823a' : '#ffd84a', 0.5);
        }
      }
      return true;
    }
    if (p.dead || d.kind === 'item') return true;
    const q = dist(d.x, d.y, p.x, p.y);
    if (q < 48 && d.t > 0.45) {
      const a = Math.atan2(p.y - d.y, p.x - d.x);
      d.x += Math.cos(a) * 190 * dt;
      d.y += Math.sin(a) * 190 * dt;
    }
    if (q < 9) {
      if (d.kind === 'gold') {
        G.gold += d.n;
        text(p.x, p.y, `+${d.n}`, '#f8dd85', { z: 30 });
        sfx('coin');
      } else {
        addGood(d.id, d.n);
        hooks.item({ good: d.id, n: d.n });
        sfx(CATALYSTS[d.id] || !ALL_GOODS[d.id] ? 'pick2' : 'pick');
      }
      return false;
    }
    return true;
  });
}
