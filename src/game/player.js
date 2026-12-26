// プレイヤーの生成・操作・行動
import { G, hooks } from './state.js';
import { input } from '../core/input.js';
import { config } from '../core/save.js';
import { R, TAU, clamp, dist } from '../core/util.js';
import { ORIGINS } from '../data/skills.js';
import { FLASK_LEVELS } from '../data/craft.js';
import { makeItem } from './items.js';
import { refreshStats, heal, zone, near } from './combat.js';
import { basicAttack, basicTime, canCast, payCast, cast, whirlTick, startLeap, landLeap } from './skills.js';
import { moveBy, los } from './world.js';
import { burst, smoke, text, part, SPARK } from './fx.js';
import { sfx } from '../core/audio.js';
import { REG } from '../world/propdefs.js';
import { C } from '../art/palette.js';

export const BAG = 40,
  STASH = 64;
export const SLOT_KEYS = ['MouseR', 'KeyQ', 'KeyE', 'KeyR'];

export function newPlayer(origin) {
  const o = ORIGINS[origin];
  const p = {
    origin,
    lv: 1,
    xp: 0,
    pts: 0,
    nodes: ['core'],
    hp: 1,
    sp: 1,
    eq: { weapon: makeItem({ base: o.weapon }), body: makeItem({ base: 'bd1' }) },
    bag: Array(BAG).fill(null),
    stash: Array(STASH).fill(null),
    skills: [o.skill],
    slots: [o.skill, null, null, null],
    sockets: {},
    gears: {},
    flask: [
      { lv: 0, c: 60 },
      { lv: 0, c: 60 },
    ],
  };
  return p;
}
export function initRuntime(p) {
  Object.assign(p, {
    r: 5,
    vx: 0,
    vy: 0,
    kx: 0,
    ky: 0,
    aim: 0,
    face: 'd',
    an: 0,
    act: null,
    roll: 0,
    rollCd: 0,
    inv: 0,
    dead: false,
    hurtT: 0,
    lastHurt: -99,
    slow: 0,
    smoke: 0,
    vowT: 0,
    burn: 0,
    burnD: 0,
    combo: 0,
    rpm: 0,
    rpmT: 0,
    ammo: 6,
    reload: 0,
    cds: {},
    cdMax: {},
    buff: { overdrive: 0 },
    regen: 0,
    regenT: 0,
    spGain: 0,
    spGainT: 0,
    z: 0,
    recall: 0,
    dark: false,
    stepT: 0,
    errT: 0,
  });
  p.S = null;
  const hp = p.hp,
    sp = p.sp;
  refreshStats();
  p.hp = hp > 1 ? Math.min(hp, p.S.life) : p.S.life;
  p.sp = sp > 1 ? Math.min(sp, p.S.sp) : p.S.sp;
}

export function addItem(it) {
  const p = G.p,
    i = p.bag.indexOf(null);
  if (i < 0) return false;
  p.bag[i] = it;
  return true;
}

export function useFlask(i) {
  const p = G.p,
    f = p.flask[i],
    L = FLASK_LEVELS[f.lv];
  if (p.dead) return;
  if (f.c < 20) {
    sfx('err');
    return;
  }
  if (i === 0 && p.hp >= p.S.life) return;
  if (i === 1 && p.sp >= p.S.sp) return;
  f.c -= 20;
  sfx('flask');
  const m = 1 + p.S.flask / 100;
  if (i === 0) {
    heal(L.life * m * 0.35, true);
    p.regen = (L.life * m * 0.65) / 2;
    p.regenT = 2;
    p.burn = 0;
    burst(p.x, p.y, 12, [C.red[4], C.red[3], '#ffd0b0'], { up1: 110 });
  } else {
    p.sp = Math.min(p.S.sp, p.sp + L.sp * m * 0.6);
    p.spGain = (L.sp * m * 0.6) / 3;
    p.spGainT = 3;
    burst(p.x, p.y, 12, C.aether.slice(2), { up1: 110 });
  }
}

/** 立ち止まって1.5秒待つと街へ戻る */
export function startRecall() {
  if (G.boss?.awake) return hooks.toast('戦いの最中は帰還できない');
  if (G.region === REG.town) return hooks.toast('ここはもう街の中だ');
  G.p.recall = 0.01;
  hooks.toast('帰還中……動くと中断');
}

function aimPoint(cam) {
  const p = G.p;
  if (input.touch || config.autoAim || !input.usedMouse) {
    const e = near(p.x, p.y, 170)
      .filter((q) => los(p.x, p.y, q.x, q.y))
      .sort((a, b) => dist(p.x, p.y, a.x, a.y) - dist(p.x, p.y, b.x, b.y))[0];
    if (e) return [e.x, e.y];
    const a = input.axis();
    if (a.x || a.y) p.lastDir = Math.atan2(a.y, a.x);
    const q = p.lastDir ?? 0;
    return [p.x + Math.cos(q) * 60, p.y + Math.sin(q) * 60];
  }
  return [cam.x + input.mx / cam.css, cam.y + input.my / cam.css + 8];
}

export function updatePlayer(dt, cam) {
  const p = G.p,
    s = p.S;
  for (const k of ['hurtT', 'slow', 'smoke', 'vowT', 'inv', 'rollCd', 'errT']) if (p[k] > 0) p[k] -= dt;
  for (const k in p.cds) if (p.cds[k] > 0) p.cds[k] -= dt;
  if (p.buff.overdrive > 0) {
    p.buff.overdrive -= dt;
    if (R.chance(dt * 16)) smoke(p.x, p.y, 1, { a: 0.3, z: 14, col: '#ffcf9a' });
  }
  if (p.rpmT > 0) p.rpmT -= dt;
  else p.rpm = Math.max(0, p.rpm - dt * 0.8);
  if (p.dead) {
    p.vx = p.vy = 0;
    return;
  }
  // 回復
  p.hp = Math.min(s.life, p.hp + s.lifeRegen * dt + (p.regenT > 0 ? p.regen * dt : 0));
  p.regenT -= dt;
  p.sp = Math.min(s.sp, p.sp + s.spRegen * dt + (p.spGainT > 0 ? p.spGain * dt : 0));
  p.spGainT -= dt;
  if (p.burn > 0) {
    p.burn -= dt;
    p.hp = Math.max(1, p.hp - p.burnD * dt * 2);
    if (R.chance(dt * 14))
      part({ x: p.x + R.range(-4, 4), y: p.y, z: R.range(2, 18), vz: 34, g: 0, life: 0.35, size: 2, col: R.pick(SPARK), glow: 1 });
  }
  if (p.reload > 0) {
    p.reload -= dt;
    if (p.reload <= 0) {
      p.ammo = 6;
      sfx('reload');
    }
  }
  p.dark = G.world.indoor[(p.y >> 4) * G.world.W + (p.x >> 4)] > 0.5;

  const [tx, ty] = aimPoint(cam);
  p.tx = tx;
  p.ty = ty;
  if (!p.act || p.act.kind === 'whirl' || p.act.t < p.act.at) p.aim = Math.atan2(ty - p.y, tx - p.x);
  const ax = input.axis(),
    moving = ax.x || ax.y;
  let mv = s.move * (p.slow > 0 ? 0.6 : 1) * (p.buff.overdrive > 0 ? 1.15 : 1);

  // 回避
  if (input.hit('Space') && p.roll <= 0 && p.rollCd <= 0 && p.act?.kind !== 'leap') {
    input.consume('Space');
    const a = moving ? Math.atan2(ax.y, ax.x) : p.aim;
    p.roll = 0.36;
    p.rollA = a;
    p.inv = Math.max(p.inv, 0.32);
    p.rollCd = 0.62;
    p.act = null;
    p.recall = 0;
    sfx('dodge');
    smoke(p.x, p.y, 5, { a: 0.4 });
  }
  if (p.roll > 0) {
    p.roll -= dt;
    const v = 262 * Math.max(0.35, p.roll / 0.36) * (1 + (s.move / 82 - 1) * 0.5);
    p.vx = Math.cos(p.rollA) * v;
    p.vy = Math.sin(p.rollA) * v;
    moveBy(p, p.vx * dt, p.vy * dt);
    if (R.chance(0.4)) smoke(p.x, p.y, 1, { a: 0.3 });
    if (s.eff.has('steamstep') && (p.stepT -= dt) <= 0) {
      p.stepT = 0.07;
      zone({ kind: 'steam', x: p.x, y: p.y, r: 17, life: 1.8, friendly: true, dps: s.weapon.dmg[1] * 0.8 + p.lv * 2, tick: 0.3 });
    }
    return;
  }
  // 行動中
  const act = p.act;
  if (act) {
    act.t += dt;
    if (act.kind === 'whirl') {
      whirlTick(act, dt);
      mv *= 0.92;
    } else if (act.kind === 'leap') {
      const k = clamp((act.t - 0.08) / (act.dur - 0.08), 0, 1);
      p.x = act.x0 + (act.x1 - act.x0) * k;
      p.y = act.y0 + (act.y1 - act.y0) * k;
      p.z = Math.sin(k * Math.PI) * 34;
      p.inv = Math.max(p.inv, 0.05);
      if (k >= 1) {
        p.z = 0;
        p.act = null;
        p.inv = 0.1;
        landLeap(act);
      }
      return;
    } else {
      if (!act.fired && act.t >= act.at) {
        act.fired = true;
        if (act.kind === 'basic') basicAttack(p.aim);
        else cast(act.id, p.aim, p.tx, p.ty);
      }
      mv *= act.slow;
    }
    if (act.t >= act.dur) p.act = null;
  }
  // 移動
  if (p.kx || p.ky) {
    moveBy(p, p.kx * dt, p.ky * dt);
    const f = Math.exp(-7 * dt);
    p.kx *= f;
    p.ky *= f;
    if (Math.abs(p.kx) + Math.abs(p.ky) < 4) p.kx = p.ky = 0;
  }
  if (moving) {
    p.vx = ax.x * mv;
    p.vy = ax.y * mv;
    moveBy(p, p.vx * dt, p.vy * dt);
    p.an += (dt * mv) / 13;
    p.recall = 0;
    p.stepT -= dt;
    if (p.stepT <= 0) {
      p.stepT = 0.26;
      part({ x: p.x, y: p.y, z: 1, vx: R.range(-8, 8), vz: 8, life: 0.4, size: 2, col: '#8e7968', kind: 'smoke', a: 0.25, drag: 0.95 });
    }
  } else {
    p.vx = p.vy = 0;
    p.an = 0;
  }
  // 帰還
  if (p.recall > 0) {
    p.recall += dt;
    if (R.chance(dt * 40)) {
      const a = R() * TAU;
      part({
        x: p.x + Math.cos(a) * 16,
        y: p.y + Math.sin(a) * 9,
        z: 0,
        vz: 70,
        g: 0,
        life: 0.5,
        size: 1,
        col: R.pick(C.aether.slice(2)),
        glow: 1,
      });
    }
    if (G.time - p.lastHurt < 0.2) {
      p.recall = 0;
      hooks.toast('攻撃を受けて帰還が途切れた');
    }
    if (p.recall > 1.5) {
      p.recall = 0;
      hooks.recall();
      return;
    }
  }
  if (G.lock) return; // 会話や画面を開いている間は攻撃しない

  // 攻撃とスキル
  if (input.hit('Digit1')) useFlask(0);
  if (input.hit('Digit2')) useFlask(1);
  if (input.hit('KeyT')) startRecall();
  if (p.act) return;
  for (let i = 0; i < 4; i++) {
    const id = p.slots[i];
    if (!id || !input.down(SLOT_KEYS[i])) continue;
    const err = canCast(id);
    if (err) {
      if (input.hit(SLOT_KEYS[i]) && p.errT <= 0) {
        text(p.x, p.y, err, '#a59cae', { z: 36 });
        sfx('err');
        p.errT = 0.5;
      }
      continue;
    }
    const info = payCast(id);
    p.recall = 0;
    if (id === 'leap') {
      p.act = { kind: 'leap', id, t: 0, dur: info.time, at: 0 };
      startLeap(p.act, p.tx, p.ty);
    } else if (id === 'whirl') p.act = { kind: 'whirl', id, t: 0, at: 9, dur: info.time * (s.weapon.type === 'sword' ? 1.5 : 1) };
    else
      p.act = { kind: 'skill', id, t: 0, dur: info.time, at: info.time * (id === 'slam' ? 0.5 : 0.35), slow: id === 'slam' ? 0.12 : 0.4 };
    return;
  }
  if (input.down('MouseL') && !G.hoverDrop) {
    if (s.weapon.type === 'gun' && p.reload > 0) return;
    const dur = basicTime();
    p.recall = 0;
    p.act = {
      kind: 'basic',
      t: 0,
      dur,
      at: dur * (s.weapon.type === 'hammer' ? 0.42 : s.weapon.type === 'gun' ? 0.05 : 0.25),
      slow: { hammer: 0.4, sword: 0.6, gun: 0.6, rod: 0.62 }[s.weapon.type],
    };
  }
}
export function facing(a) {
  const x = Math.cos(a),
    y = Math.sin(a);
  return Math.abs(x) > Math.abs(y) * 0.85 ? (x > 0 ? 'r' : 'l') : y > 0 ? 'd' : 'u';
}
