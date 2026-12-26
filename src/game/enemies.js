// 敵の出現と行動。すべての攻撃には予備動作があり、見てから回避できる
import { G, hooks } from './state.js';
import { MONSTERS, ELITE_MODS, RARE_A, RARE_B, hpAt, dmgAt, xpAt } from '../data/monsters.js';
import { BOSS_LINES } from '../data/story.js';
import { R, TAU, dist, angDiff } from '../core/util.js';
import { hurtPlayer, telegraph, zone, shoot, dot, near } from './combat.js';
import { burst, smoke, ring, bolt, shake, text, part, SPARK } from './fx.js';
import { moveBy, los, fieldDir, wallAt, blocked } from './world.js';
import { sfx } from '../core/audio.js';
import { C } from '../art/palette.js';

export function spawn(k, x, y, lv, o = {}) {
  const m = MONSTERS[k],
    rank = o.rank || 0,
    mods = [];
  if (rank && !m.boss) {
    const pool = R.shuffle(Object.keys(ELITE_MODS));
    mods.push(...pool.slice(0, rank === 2 ? 2 : 1));
  }
  const M = mods.map((i) => ELITE_MODS[i]);
  const hp = hpAt(m.hp, lv) * [1, 1.8, 4.4][rank] * M.reduce((a, q) => a * (q.hp || 1), 1);
  const e = {
    k,
    x,
    y,
    hx: x,
    hy: y,
    r: m.r * (rank === 2 ? 1.25 : 1),
    h: m.h * (rank === 2 ? 1.25 : 1),
    lv,
    hp,
    maxhp: hp,
    dmg: dmgAt(m.dmg, lv) * [1, 1.15, 1.35][rank],
    spd: m.spd * R.range(0.92, 1.08) * M.reduce((a, q) => a * (q.spd || 1), 1),
    cdm: M.reduce((a, q) => a * (q.cd || 1), 1),
    armour: (m.armour || 4) + lv * 2 + M.reduce((a, q) => a + (q.armour || 0), 0),
    xp: xpAt(m.xp, lv) * [1, 2, 5][rank],
    rank,
    mods,
    boss: m.boss || 0,
    stunRes: (m.stunRes || 1) * [1, 1.5, 3][rank],
    burst: m.burst || M.some((q) => q.burst),
    name: rank === 2 ? R.pick(RARE_A) + R.pick(RARE_B) : rank === 1 ? ELITE_MODS[mods[0]].name + m.name : m.name,
    fly: !!m.fly,
    ai: m.ai,
    state: 'idle',
    st: 0,
    cd: R.range(0.3, 1.2),
    kx: 0,
    ky: 0,
    face: R.chance(0.5) ? 1 : -1,
    an: R() * 4,
    flash: 0,
    burn: 0,
    burnD: 0,
    bleed: 0,
    bleedD: 0,
    shock: 0,
    slow: 0,
    freeze: 0,
    frost: 0,
    corrode: 0,
    stun: 0,
    stag: 0,
    open: 0,
    oiled: 0,
    spawnT: o.rise ? 0.5 : 0,
    noLoot: o.noLoot,
    scale: rank === 2 ? 1.25 : 1,
    orbit: R.chance(0.5) ? 1 : -1,
    pid: o.pid,
    modT: R.range(1, 3),
  };
  if (o.noLoot) e.xp *= 0.3;
  G.enemies.push(e);
  return e;
}

/** 群れの出し入れ。近づくと現れ、倒してから時間が経つと戻る */
export function initPacks() {
  G.packs = G.world.spawns.map((s, i) => ({ s, i, live: false, dead: false, t: 0 }));
}
export function updatePacks() {
  const p = G.p;
  for (const k of G.packs) {
    const d = dist(p.x, p.y, k.s.x, k.s.y);
    if (k.live) {
      const alive = G.enemies.filter((e) => e.pid === k.i && !e.dead);
      if (!alive.length) {
        k.live = false;
        k.dead = true;
        k.t = G.time;
      } else if (d > 1100 && !k.s.boss) {
        G.enemies = G.enemies.filter((e) => e.pid !== k.i);
        k.live = false;
      }
      continue;
    }
    if (d > 520 || (k.dead && (G.time - k.t < 300 || d < 380))) continue;
    if (k.s.boss && G.flags['boss_' + k.s.boss]) continue;
    k.live = true;
    k.dead = false;
    k.s.kinds.forEach((kind, i) => {
      let x = k.s.x,
        y = k.s.y;
      for (let t = 0; t < 12 && i; t++) {
        const a = R() * TAU,
          q = R.range(16, 46),
          nx = k.s.x + Math.cos(a) * q,
          ny = k.s.y + Math.sin(a) * q;
        if (!blocked(nx, ny, 6) && los(k.s.x, k.s.y, nx, ny)) {
          x = nx;
          y = ny;
          break;
        }
      }
      const rank = k.s.boss ? 0 : k.s.rank === 1 ? 1 : k.s.rank === 2 && i === 0 ? 2 : 0;
      const e = spawn(kind, x, y, k.s.lv, { rank, pid: k.i });
      if (k.s.boss) e.asleep = true;
    });
  }
}

export function updateEnemies(dt) {
  const p = G.p,
    act = [];
  for (const e of G.enemies) {
    if (e.dead) continue;
    const d = dist(e.x, e.y, p.x, p.y);
    if (d > 460 && !(e.boss && e.awake)) continue;
    act.push(e);
    think(e, d, dt);
  }
  // 重なりをほどく
  for (let i = 0; i < act.length; i++)
    for (let j = i + 1; j < act.length; j++) {
      const a = act[i],
        b = act[j],
        dx = b.x - a.x,
        dy = b.y - a.y,
        m = (a.r + b.r) * 1.05,
        q = dx * dx + dy * dy;
      if (q > m * m || q < 0.01) continue;
      const l = Math.sqrt(q),
        k = (m - l) * 0.25,
        ra = b.r / (a.r + b.r),
        rb = 1 - ra;
      moveBy(a, (-dx / l) * k * ra * 2, (-dy / l) * k * ra * 2);
      moveBy(b, (dx / l) * k * rb * 2, (dy / l) * k * rb * 2);
    }
  G.enemies = G.enemies.filter((e) => !e.dead);
}

const toP = (e) => Math.atan2(G.p.y - e.y, G.p.x - e.x);
function walk(e, a, spd, dt) {
  const m = (e.slow > 0 ? 0.62 : 1) * (e.oiled > 0 ? 0.5 : 1);
  e.moving = true;
  e.an += (dt * (spd * m)) / 11;
  if (Math.abs(Math.cos(a)) > 0.15) e.face = Math.cos(a) > 0 ? 1 : -1;
  return moveBy(e, Math.cos(a) * spd * m * dt, Math.sin(a) * spd * m * dt);
}
function chase(e, dt, k = 1) {
  const p = G.p;
  let a = toP(e);
  if (!e.fly && !los(e.x, e.y, p.x, p.y)) {
    const f = fieldDir(e.x, e.y);
    if (f) a = Math.atan2(f[1], f[0]);
  }
  if (walk(e, a, e.spd * k, dt)) {
    const f = fieldDir(e.x, e.y);
    if (f) walk(e, Math.atan2(f[1], f[0]), e.spd * k * 0.7, dt);
  }
}
const go = (e, s) => {
  e.state = s;
  e.st = 0;
};
function wake(e) {
  if (e.awake) return;
  e.awake = true;
  e.asleep = false;
  for (const q of G.enemies)
    if (q.pid === e.pid && q.pid !== undefined && !q.awake) {
      q.awake = true;
      q.asleep = false;
    }
}

function think(e, d, dt) {
  const p = G.p,
    m = MONSTERS[e.k];
  e.st += dt;
  e.flash -= dt;
  e.moving = false;
  for (const k of ['shock', 'slow', 'corrode', 'open', 'oiled', 'burn', 'bleed']) if (e[k] > 0) e[k] -= dt;
  if (e.burn > 0) {
    dot(e, e.burnD * dt, 'fire');
    if (R.chance(dt * 12))
      part({
        x: e.x + R.range(-e.r, e.r),
        y: e.y,
        z: R.range(2, e.h * 0.7),
        vz: 34,
        g: 0,
        life: 0.4,
        size: 2,
        col: R.pick(SPARK),
        glow: 1,
      });
  } else e.burnD = 0;
  if (e.bleed > 0) {
    dot(e, e.bleedD * dt * (e.moving ? 2 : 1), 'phys');
    if (R.chance(dt * 7)) part({ x: e.x, y: e.y, z: e.h * 0.4, vx: R.range(-20, 20), vz: 20, g: 200, life: 0.5, col: '#96272f' });
  } else e.bleedD = 0;
  if (e.shock > 0 && R.chance(dt * 6)) bolt(e.x - e.r, e.y - R() * e.h, e.x + e.r, e.y - R() * e.h, '#fff07a', 0.08);
  if (e.dead) return;
  e.stun = Math.max(0, e.stun - dt * 6);
  e.frost = Math.max(0, e.frost - dt * 5);
  if (e.kx || e.ky) {
    moveBy(e, e.kx * dt * 5, e.ky * dt * 5);
    e.kx *= Math.exp(-9 * dt);
    e.ky *= Math.exp(-9 * dt);
    if (Math.abs(e.kx) + Math.abs(e.ky) < 1) e.kx = e.ky = 0;
  }
  if (e.spawnT > 0) {
    e.spawnT -= dt;
    return;
  }
  if (e.freeze > 0) {
    e.freeze -= dt;
    return;
  }
  if (e.state === 'stagger') {
    e.stag -= dt;
    if (e.stag <= 0) {
      go(e, 'chase');
      e.cd = 0.5;
    }
    return;
  }
  if (e.mods.length && e.awake) modTick(e, d, dt);
  if (e.boss === 2) return mole(e, d, dt);
  if (e.boss === 1) return widow(e, d, dt);

  if (!e.awake) {
    if (!p.dead && (d < 88 || (d < 178 && los(e.x, e.y, p.x, p.y)))) wake(e);
    else {
      // うろつく
      if (e.st > 2.2) {
        e.st = R.range(-1.5, 0.6);
        e.wa = R() * TAU;
        e.wt = R.range(0.4, 1);
      }
      if (e.wt > 0) {
        e.wt -= dt;
        walk(e, e.wa, e.spd * 0.35, dt);
      }
      return;
    }
  }
  if (p.dead || (d > 400 && !los(e.x, e.y, p.x, p.y))) {
    if (dist(e.x, e.y, e.hx, e.hy) > 14) walk(e, Math.atan2(e.hy - e.y, e.hx - e.x), e.spd * 0.6, dt);
    else {
      e.awake = false;
      e.hp = Math.min(e.maxhp, e.hp + e.maxhp * dt * 0.2);
    }
    return;
  }
  e.cd -= dt * (e.slow > 0 ? 0.7 : 1);
  const cd = m.cd * e.cdm * R.range(0.9, 1.25),
    wind = m.wind;
  switch (e.state) {
    case 'wind':
      if (e.st >= wind) {
        strike(e, m);
        go(e, e.dash ? 'dash' : 'rec');
        e.cd = cd;
      }
      return;
    case 'dash': {
      e.x += 0;
      const t = e.dash;
      if (t.leap) {
        const k = Math.min(1, e.st / t.dur);
        const nx = t.x0 + (t.x1 - t.x0) * k,
          ny = t.y0 + (t.y1 - t.y0) * k;
        if (!blocked(nx, ny, 5)) {
          e.x = nx;
          e.y = ny;
        }
        e.z = Math.sin(k * Math.PI) * 18;
        if (k >= 1) {
          e.z = 0;
          if (dist(e.x, e.y, p.x, p.y) < e.r + 12) hurtPlayer(e.dmg, m.type, e);
          burst(e.x, e.y, 5, [C.ash[4]], { z: 1 });
          e.dash = null;
          go(e, 'rec');
        }
        return;
      }
      moveBy(e, Math.cos(t.a) * t.v * dt, Math.sin(t.a) * t.v * dt);
      e.an += dt * 10;
      if (!t.hit && dist(e.x, e.y, p.x, p.y) < e.r + 8) t.hit = hurtPlayer(e.dmg, m.type, e);
      if (e.st >= t.dur) {
        e.dash = null;
        go(e, 'rec');
      }
      return;
    }
    case 'rec':
      if (e.st > 0.3) go(e, 'chase');
      return;
    default:
  }
  const sees = los(e.x, e.y, p.x, p.y),
    a = toP(e);
  const begin = () => {
    e.aim = a;
    e.face = Math.cos(a) > 0 ? 1 : -1;
    go(e, 'wind');
  };
  switch (e.ai) {
    case 'melee':
      if (d < m.range * e.scale + 5) {
        if (e.cd <= 0) begin();
        else if (d < m.range * 0.7) return;
      } else chase(e, dt);
      break;
    case 'golem':
      if (d < 40 && e.cd <= 0) {
        e.mv = 'slam';
        begin();
        telegraph({ owner: e, bound: true, x: e.x, y: e.y, r: 40 * e.scale, dur: wind, col: '#ff7a3a', fn: () => {} });
        e.tele = G.tele[G.tele.length - 1];
      } else if (d < 105 && e.cd <= 0 && sees) {
        e.mv = 'breath';
        begin();
        e.tele = telegraph({
          owner: e,
          bound: true,
          shape: 'cone',
          x: e.x,
          y: e.y,
          ang: a,
          r: 100,
          arc: 0.42,
          dur: wind,
          col: '#ff7a3a',
          fn: () => {},
        });
      } else if (d > 30) chase(e, dt);
      break;
    case 'leap':
      if (d < m.range && sees && e.cd <= 0) {
        begin();
      } else if (d > 30 || !sees) chase(e, dt);
      else walk(e, a + e.orbit * 1.7, e.spd * 0.6, dt);
      break;
    case 'dart':
      if (sees && d < 88 && e.cd <= 0) begin();
      else if (d > 74) chase(e, dt);
      else walk(e, a + e.orbit * (d < 48 ? 2.3 : 1.5), e.spd * 0.7, dt);
      break;
    case 'shoot':
    case 'lob':
      if (sees && d < m.range + 20 && e.cd <= 0) begin();
      else if (d > m.range || !sees) chase(e, dt);
      else if (d < m.range * 0.55) walk(e, a + Math.PI + e.orbit * 0.5, e.spd * 0.9, dt);
      else walk(e, a + e.orbit * 1.57, e.spd * 0.45, dt);
      e.face = Math.cos(a) > 0 ? 1 : -1;
      break;
    default:
      chase(e, dt);
  }
}

function strike(e, m) {
  const p = G.p,
    a = e.aim,
    d = dist(e.x, e.y, p.x, p.y);
  switch (e.ai) {
    case 'melee':
      sfx('swing');
      if (d < m.range * e.scale + 12 && Math.abs(angDiff(a, toP(e))) < 1.1) hurtPlayer(e.dmg, m.type, e);
      break;
    case 'golem':
      if (e.mv === 'slam') {
        const r = 40 * e.scale;
        ring(e.x, e.y, r, '#ffb45a', 0.35);
        burst(e.x, e.y, 18, [C.ash[4], C.ember[3]], { z: 2, up1: 110 });
        shake(4);
        sfx('slam');
        if (d < r + 5) hurtPlayer(e.dmg, 'phys', e);
      } else {
        sfx('ignite');
        for (let i = 0; i < 24; i++) {
          const q = a + R.range(-0.4, 0.4),
            v = R.range(120, 260);
          part({
            x: e.x + Math.cos(a) * 14,
            y: e.y + Math.sin(a) * 10,
            z: 14,
            vx: Math.cos(q) * v,
            vy: Math.sin(q) * v,
            life: 0.42,
            size: R.range(3, 6),
            col: R.pick(SPARK),
            kind: 'smoke',
            a: 0.8,
            drag: 0.94,
            glow: 1,
          });
        }
        if (d < 104 && Math.abs(angDiff(a, toP(e))) < 0.48) hurtPlayer(e.dmg * 0.9, 'fire', e);
        for (const q of [46, 80])
          zone({ kind: 'fire', x: e.x + Math.cos(a) * q, y: e.y + Math.sin(a) * q, r: 15, life: 2.2, friendly: false, pdmg: e.dmg * 0.22 });
      }
      break;
    case 'leap': {
      const k = Math.min(1, (m.range * 1.1) / Math.max(1, d));
      e.dash = { leap: true, dur: 0.36, x0: e.x, y0: e.y, x1: e.x + (p.x - e.x) * k, y1: e.y + (p.y - e.y) * k };
      sfx('swing');
      break;
    }
    case 'dart':
      e.dash = { a, v: 270, dur: 0.38 };
      sfx('swing');
      break;
    case 'shoot': {
      const n = e.rank === 2 ? 3 : 1;
      sfx('zap');
      for (let i = 0; i < n; i++) {
        const q = a + (i - (n - 1) / 2) * 0.22;
        shoot({
          friendly: false,
          x: e.x + Math.cos(q) * 9,
          y: e.y + Math.sin(q) * 7,
          vx: Math.cos(q) * 165,
          vy: Math.sin(q) * 165,
          life: 1.5,
          dmg: e.dmg,
          type: m.type,
          src: e,
          sprite: 'ebolt',
          z: 14,
          trail: '#74e2ea',
          r: 3,
        });
      }
      break;
    }
    case 'lob': {
      const life = 0.75,
        x1 = p.x + p.vx * 0.3,
        y1 = p.y + p.vy * 0.3;
      sfx('swing');
      telegraph({ x: x1, y: y1, r: 24, dur: life, col: '#ff9433', fn: () => {} });
      shoot({
        friendly: false,
        lob: 40,
        x: e.x,
        y: e.y,
        vx: (x1 - e.x) / life,
        vy: (y1 - e.y) / life,
        life,
        sprite: 'flask',
        src: e,
        end: (b) => {
          sfx('ignite');
          burst(b.x, b.y, 14, SPARK, { v1: 90 });
          ring(b.x, b.y, 24, '#ff9433');
          if (dist(b.x, b.y, p.x, p.y) < 28) hurtPlayer(e.dmg, 'fire', e);
          zone({ kind: 'fire', x: b.x, y: b.y, r: 18, life: 2.6, friendly: false, pdmg: e.dmg * 0.22 });
        },
      });
      break;
    }
    default:
  }
}

function modTick(e, d, dt) {
  e.modT -= dt;
  for (const id of e.mods) {
    const q = ELITE_MODS[id];
    if (q.regen) e.hp = Math.min(e.maxhp, e.hp + e.maxhp * q.regen * dt);
    if (q.aura && R.chance(dt * 14)) {
      const a = R() * TAU;
      part({ x: e.x + Math.cos(a) * 24, y: e.y + Math.sin(a) * 18, z: 0, vz: 40, g: 0, life: 0.4, size: 2, col: R.pick(SPARK), glow: 1 });
    }
    if (q.aura && d < 30 && e.modT % 0.5 < dt) hurtPlayer(e.dmg * 0.2, 'fire', null, true);
    if (q.nova && e.modT <= 0 && d < 190) {
      e.modT = 4.2;
      const cold = q.nova === 'cold';
      sfx(cold ? 'freeze' : 'zap');
      ring(e.x, e.y, 22, q.col);
      for (let i = 0; i < 8; i++) {
        const a = (i / 8) * TAU + e.st;
        shoot({
          friendly: false,
          x: e.x,
          y: e.y,
          vx: Math.cos(a) * 105,
          vy: Math.sin(a) * 105,
          life: 1.3,
          dmg: e.dmg * 0.6,
          type: q.nova,
          src: e,
          sprite: cold ? 'ice' : 'ebolt',
          slow: cold,
          z: 8,
        });
      }
    }
  }
  if (e.modT < -6) e.modT = 0;
}

// ---- 中ボス：時計蜘蛛 --------------------------------------------------------
function widow(e, d, dt) {
  const p = G.p;
  if (!e.awake) {
    if (d < 125 && !p.dead) {
      wake(e);
      startBoss(e);
      go(e, 'chase');
      e.cd = 0.8;
    }
    return;
  }
  if (p.dead || d > 430) return resetBoss(e, dt);
  e.cd -= dt;
  const a = toP(e),
    mad = e.hp < e.maxhp * 0.5;
  switch (e.state) {
    case 'bite':
      if (e.st > 0.5) {
        sfx('swingH');
        if (d < 56 && Math.abs(angDiff(e.aim, a)) < 0.8) hurtPlayer(e.dmg, 'phys', e);
        go(e, 'rest');
      }
      return;
    case 'jump': {
      const k = Math.min(1, Math.max(0, (e.st - 0.45) / 0.45));
      if (k > 0) {
        e.x = e.jx0 + (e.jx1 - e.jx0) * k;
        e.y = e.jy0 + (e.jy1 - e.jy0) * k;
        e.z = Math.sin(k * Math.PI) * 46;
      }
      if (k >= 1) {
        e.z = 0;
        sfx('slam');
        shake(5);
        ring(e.x, e.y, 44, '#f8dd85');
        burst(e.x, e.y, 24, [C.brass[3], C.ash[4]], { z: 2, up1: 130 });
        if (d < 46) hurtPlayer(e.dmg * 1.25, 'phys', e);
        go(e, 'rest');
      }
      return;
    }
    case 'webs':
      if (e.st > 0.45) {
        sfx('steam');
        const n = mad ? 7 : 5;
        for (let i = 0; i < n; i++) {
          const q = a + (i - (n - 1) / 2) * 0.24;
          shoot({
            friendly: false,
            x: e.x + Math.cos(q) * 20,
            y: e.y + Math.sin(q) * 14,
            vx: Math.cos(q) * 150,
            vy: Math.sin(q) * 150,
            life: 1.5,
            dmg: e.dmg * 0.55,
            type: 'phys',
            src: e,
            sprite: 'web',
            slow: true,
            r: 5,
          });
        }
        go(e, 'rest');
      }
      return;
    case 'bell': // 正午の鐘：針の方向へ放射
      if (e.st > 0.7 + e.n * 0.42) {
        sfx('tick');
        sfx('zap');
        for (let i = 0; i < 12; i++) {
          const q = (i / 12) * TAU + e.n * 0.26;
          shoot({
            friendly: false,
            x: e.x,
            y: e.y,
            vx: Math.cos(q) * 118,
            vy: Math.sin(q) * 118,
            life: 1.7,
            dmg: e.dmg * 0.6,
            type: 'light',
            src: e,
            sprite: 'ebolt',
          });
        }
        if (++e.n >= (mad ? 4 : 2)) go(e, 'rest');
      }
      return;
    case 'rest':
      if (e.st > (mad ? 0.45 : 0.75)) go(e, 'chase');
      return;
    default:
  }
  if (e.cd <= 0) {
    const kids = G.enemies.filter((q) => q.k === 'spider' && !q.dead && dist(q.x, q.y, e.x, e.y) < 260).length;
    const o = R.weighted([
      { m: 'jump', w: d > 60 ? 4 : 1.5 },
      { m: 'webs', w: 3 },
      { m: 'bell', w: 2.4 },
      { m: 'bite', w: d < 52 ? 6 : 0 },
      { m: 'brood', w: kids < 3 ? 2 : 0 },
    ]).m;
    e.cd = mad ? 1 : 1.5;
    e.aim = a;
    e.face = Math.cos(a) > 0 ? 1 : -1;
    e.n = 0;
    if (o === 'brood') {
      sfx('roar');
      for (let i = 0; i < (mad ? 4 : 3); i++) {
        const q = R() * TAU;
        const x = e.x + Math.cos(q) * 34,
          y = e.y + Math.sin(q) * 26;
        if (!blocked(x, y, 6)) {
          const s = spawn('spider', x, y, e.lv - 1, { rise: true, noLoot: true });
          s.awake = true;
          smoke(x, y, 5);
        }
      }
      go(e, 'rest');
      return;
    }
    if (o === 'jump') {
      e.jx0 = e.x;
      e.jy0 = e.y;
      let x1 = p.x,
        y1 = p.y;
      if (blocked(x1, y1, 8)) {
        x1 = e.x;
        y1 = e.y;
      }
      e.jx1 = x1;
      e.jy1 = y1;
      telegraph({ x: x1, y: y1, r: 44, dur: 0.9, col: '#ff5a3a', fn: () => {} });
    }
    if (o === 'bite')
      e.tele = telegraph({
        owner: e,
        bound: true,
        shape: 'cone',
        x: e.x,
        y: e.y,
        ang: a,
        r: 58,
        arc: 0.75,
        dur: 0.5,
        col: '#ff5a3a',
        fn: () => {},
      });
    if (o === 'bell') {
      sfx('quest');
      ring(e.x, e.y, 30, '#fff07a', 0.7);
    }
    go(e, o);
  } else if (d > 44) chase(e, dt, mad ? 1.25 : 1);
  else walk(e, a + e.orbit * 1.6, e.spd * 0.5, dt);
}

// ---- ボス：掘削王グレイヴ ------------------------------------------------------
export function startBoss(e) {
  G.boss = e;
  sfx('roar');
  shake(6);
  hooks.banner(MONSTERS[e.k].name, MONSTERS[e.k].title, 'boss');
  if (e.k === 'mole') {
    hooks.say(BOSS_LINES.start);
    closeGate(true);
  }
}
/** 戦闘中はボスの間の扉を閉ざす */
export function closeGate(on) {
  const g = G.world.props.find((p) => p.k === 'gate');
  if (!g || !G.flags.gate) return;
  G.gateShut = on;
  G.world.stamp(g, on);
  sfx('gate');
}
function resetBoss(e, dt) {
  e.hp = Math.min(e.maxhp, e.hp + e.maxhp * dt * 0.5);
  e.phase = 0;
  e.tele = null;
  e.z = 0;
  if (dist(e.x, e.y, e.hx, e.hy) > 10) walk(e, Math.atan2(e.hy - e.y, e.hx - e.x), e.spd * 2, dt);
  if (e.hp >= e.maxhp) {
    e.awake = false;
    go(e, 'idle');
    if (G.boss === e) G.boss = null;
    if (e.k === 'mole' && G.gateShut) closeGate(false);
  }
}
function mole(e, d, dt) {
  const p = G.p;
  if (!e.awake) {
    if (d < 150 && !p.dead && p.y < 58 * 16) {
      wake(e);
      startBoss(e);
      go(e, 'rest');
      e.cd = 1.4;
    }
    return;
  }
  if (p.dead || d > 520) return resetBoss(e, dt);
  e.an += dt * 3;
  e.cd -= dt;
  const a = toP(e),
    mad = e.hp < e.maxhp * 0.55,
    k = mad ? 1.2 : 1;
  if (mad && !e.phase) {
    // 第二形態
    e.phase = 1;
    sfx('roar');
    shake(8);
    hooks.say(BOSS_LINES.p2);
    ring(e.x, e.y, 120, '#ff5a2a', 0.8);
    e.tele = null;
    e.stun = 0;
    for (let i = 0; i < 3; i++) summon(e);
    go(e, 'rest');
    e.cd = 1.2;
    return;
  }
  switch (e.state) {
    case 'aim':
      if (e.st > 0.95 / k) {
        sfx('drill');
        go(e, 'charge');
        e.hitP = false;
      }
      return;
    case 'charge': {
      const v = 330 * k;
      e.an += dt * 14;
      const hit = moveBy(e, Math.cos(e.aim) * v * dt, Math.sin(e.aim) * v * dt, 13);
      if (R.chance(0.7)) smoke(e.x - Math.cos(e.aim) * 20, e.y - Math.sin(e.aim) * 16, 1, { col: '#8e7968' });
      shake(1.6);
      if (!e.hitP && dist(e.x, e.y, p.x, p.y) < e.r + 11) {
        e.hitP = hurtPlayer(e.dmg * 1.35, 'phys', e);
        if (e.hitP) {
          p.kx = Math.cos(e.aim) * 260;
          p.ky = Math.sin(e.aim) * 260;
        }
      }
      if (hit && e.st > 0.12) {
        // 壁に突っ込むと過熱して隙ができる
        sfx('boom');
        shake(9);
        burst(e.x + Math.cos(e.aim) * 30, e.y + Math.sin(e.aim) * 24, 34, [C.ash[4], C.iron[3], C.ember[3]], { v1: 170, up1: 150 });
        e.open = 3;
        e.stag = 3;
        go(e, 'stagger');
        e.stun = 0;
        text(e.x, e.y, '過熱！　弱点露出', '#ff9433', { big: true, z: e.h + 18, life: 1.8 });
        smoke(e.x, e.y, 14, { z: 30 });
        for (let i = 0; i < (mad ? 6 : 3); i++) rock(p.x + R.range(-80, 80), p.y + R.range(-60, 60), 0.6 + i * 0.12, e);
        e.combo = 0;
      } else if (e.st > 1.15) {
        if (mad && !e.combo) {
          e.combo = 1;
          aimCharge(e, a, k);
        } else {
          e.combo = 0;
          go(e, 'rest');
        }
      }
      return;
    }
    case 'slam':
      if (e.st > 0.72 / k) {
        const [x, y] = [e.sx, e.sy];
        sfx('slam');
        shake(6);
        ring(x, y, 52, '#ffb45a', 0.4);
        burst(x, y, 30, [C.ash[4], C.ash[3], C.ember[3]], { z: 2, up1: 150, v1: 150 });
        if (dist(x, y, p.x, p.y) < 56) hurtPlayer(e.dmg * 1.1, 'phys', e);
        if (mad)
          for (let i = 0; i < 10; i++) {
            const q = (i / 10) * TAU;
            shoot({
              friendly: false,
              x,
              y,
              vx: Math.cos(q) * 130,
              vy: Math.sin(q) * 130,
              life: 1.1,
              dmg: e.dmg * 0.5,
              type: 'phys',
              src: e,
              sprite: 'rock',
              r: 4,
            });
          }
        go(e, 'rest');
      }
      return;
    case 'spin':
      if (e.st > 0.95 / k) {
        sfx('drill');
        sfx('slam');
        shake(7);
        ring(e.x, e.y, 86, '#ff5a2a', 0.45);
        ring(e.x, e.y, 58, '#ffb45a', 0.35);
        if (d < 88) {
          hurtPlayer(e.dmg * 1.2, 'phys', e);
          p.kx = Math.cos(a) * 220;
          p.ky = Math.sin(a) * 220;
        }
        go(e, 'rest');
      }
      return;
    case 'rocks':
      if (e.st > 0.3 + e.n * 0.17) {
        rock(p.x + p.vx * 0.5 + R.range(-26, 26), p.y + p.vy * 0.5 + R.range(-20, 20), 0.85, e);
        if (++e.n > (mad ? 11 : 7)) go(e, 'rest');
      }
      return;
    case 'vents':
      if (e.st > 0.25 + e.n * 0.3) {
        const q = e.aim + (e.n % 2 ? 0.39 : 0);
        for (let i = 0; i < 8; i++)
          for (const s of [46, 92, 138]) {
            const x = e.x + Math.cos(q + (i / 8) * TAU) * s,
              y = e.y + Math.sin(q + (i / 8) * TAU) * s * 0.85;
            if (!wallAt(x, y)) steamBurst(x, y, 17, 0.95, e.dmg * 0.8, e);
          }
        if (++e.n > 2) go(e, 'rest');
      }
      return;
    case 'rest':
      if (e.st > (mad ? 0.5 : 0.85)) go(e, 'chase');
      return;
    default:
  }
  if (e.cd <= 0) {
    const mob = G.enemies.filter((q) => !q.boss && !q.dead && dist(q.x, q.y, e.x, e.y) < 300).length;
    const o = R.weighted(
      [
        { m: 'aim', w: d > 60 ? 5 : 2 },
        { m: 'slam', w: d < 80 ? 5 : 0.5 },
        { m: 'spin', w: d < 80 ? 2.6 : 0 },
        { m: 'rocks', w: 2.4 },
        { m: 'vents', w: mad ? 3 : 0 },
        { m: 'call', w: mob < 2 ? (mad ? 1.6 : 0.8) : 0 },
      ].filter((q) => q.m !== e.last),
    ).m;
    e.last = o;
    e.cd = mad ? 0.7 : 1.2;
    e.n = 0;
    e.aim = a;
    e.face = Math.cos(a) > 0 ? 1 : -1;
    if (o === 'call') {
      sfx('roar');
      summon(e);
      summon(e);
      go(e, 'rest');
      return;
    }
    if (o === 'aim') return aimCharge(e, a, k);
    if (o === 'slam') {
      e.sx = e.x + Math.cos(a) * 40;
      e.sy = e.y + Math.sin(a) * 32;
      e.tele = telegraph({ owner: e, bound: true, x: e.sx, y: e.sy, r: 52, dur: 0.72 / k, col: '#ff5a3a', fn: () => {} });
    }
    if (o === 'spin') e.tele = telegraph({ owner: e, bound: true, x: e.x, y: e.y, r: 86, dur: 0.95 / k, col: '#ff5a3a', fn: () => {} });
    if (o === 'rocks') {
      sfx('roar');
      shake(5);
    }
    if (o === 'vents') sfx('steam');
    go(e, o);
  } else if (d > 58) chase(e, dt, k);
  else e.face = Math.cos(a) > 0 ? 1 : -1;
}
function aimCharge(e, a, k) {
  e.aim = a;
  e.face = Math.cos(a) > 0 ? 1 : -1;
  go(e, 'aim');
  sfx('drill');
  e.tele = telegraph({
    owner: e,
    bound: true,
    shape: 'line',
    x: e.x,
    y: e.y,
    ang: a,
    len: 330,
    w: 46,
    dur: 0.95 / k,
    col: '#ff5a3a',
    fn: () => {},
  });
}
function summon(e) {
  for (let t = 0; t < 14; t++) {
    const q = R() * TAU,
      x = e.x + Math.cos(q) * R.range(60, 130),
      y = e.y + Math.sin(q) * R.range(50, 100);
    if (blocked(x, y, 7) || !los(e.x, e.y, x, y)) continue;
    const m = spawn(R.chance(0.7) ? 'miner' : 'lantern', x, y, e.lv - 2, { rise: true, noLoot: true });
    m.awake = true;
    smoke(x, y, 8, { col: '#8c3820' });
    return;
  }
}
function rock(x, y, dur, e) {
  if (wallAt(x, y)) return;
  telegraph({
    x,
    y,
    r: 22,
    dur,
    col: '#ffb45a',
    falling: true,
    fn: () => {
      sfx('slam');
      shake(2.4);
      burst(x, y, 12, [C.ash[4], C.ash[3], C.iron[3]], { z: 2, up1: 110 });
      if (dist(x, y, G.p.x, G.p.y) < 25) hurtPlayer(e.dmg * 0.8, 'phys', e);
    },
  });
}
export function steamBurst(x, y, r, dur, dmg, src) {
  telegraph({
    x,
    y,
    r,
    dur,
    col: '#ffcf9a',
    fn: () => {
      sfx('steam');
      for (let i = 0; i < 9; i++) smoke(x + R.range(-r, r) * 0.6, y + R.range(-r, r) * 0.4, 1, { a: 0.6, size: 1.4, z: R.range(0, 26) });
      if (dist(x, y, G.p.x, G.p.y) < r + 4) hurtPlayer(dmg, 'fire', src);
      for (const e of near(x, y, r)) if (!e.boss && e !== src) dot(e, dmg, 'fire');
    },
  });
}
