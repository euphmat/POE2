// 装備の生成と性能計算。DOM にも G にも依存しない
import { BASES, BASE, AFFIXES, AFFIX, UNIQUES, WEAPON_TYPES, RARE_NAMES } from '../data/items.js';
import { R } from '../core/util.js';

let uid = Date.now() % 1e9;
export const isWeapon = (it) => !!WEAPON_TYPES[BASE[it.base].type];
export const typeOf = (it) => BASE[it.base].type;
export const limits = (r) => (r === 1 ? { p: 1, s: 1 } : r === 2 ? { p: 3, s: 3 } : { p: 0, s: 0 });

export function rollAffix(it, rng = R, only) {
  const type = typeOf(it),
    lim = limits(it.r);
  const cnt = { p: 0, s: 0 };
  for (const a of it.aff) cnt[AFFIX[a.id].k]++;
  const pool = AFFIXES.filter(
    (a) =>
      a.on.includes(type) && a.tiers[0].lvl <= it.ilvl && cnt[a.k] < lim[a.k] && !it.aff.some((x) => x.id === a.id) && (!only || only(a)),
  );
  if (!pool.length) return null;
  return makeAffix(rng.weighted(pool), it.ilvl, rng);
}
export function makeAffix(a, ilvl, rng = R) {
  const ts = a.tiers.filter((t) => t.lvl <= Math.max(ilvl, a.tiers[0].lvl));
  // 高い段階ほど出にくい
  const t = rng.weighted(ts.map((x, i) => ({ i, w: 1 + (ts.length - 1 - i) * 0.6 + (i === ts.length - 1 ? 0.3 : 0) }))).i;
  return { id: a.id, t, v: rng.int(ts[t].a, ts[t].b) };
}
export function makeItem({ base, r = 0, ilvl = 1, unique, rng = R }) {
  if (unique) {
    const u = UNIQUES[unique],
      st = {};
    for (const k in u.st) st[k] = rng.int(u.st[k][0], u.st[k][1]);
    return { uid: ++uid, base: u.base, r: 3, ilvl: Math.max(ilvl, u.lvl), q: 0, aff: [], uq: unique, st };
  }
  const it = { uid: ++uid, base, r, ilvl, q: 0, aff: [] };
  const n =
    r === 1
      ? rng.int(1, 2)
      : r === 2
        ? rng.weighted([
            { n: 4, w: 6 },
            { n: 5, w: 3 },
            { n: 6, w: 1 },
          ]).n
        : 0;
  for (let i = 0; i < n; i++) {
    const a = rollAffix(it, rng);
    if (a) it.aff.push(a);
  }
  if (r === 2) it.name = rareName(it, rng);
  return it;
}
export function rareName(it, rng = R) {
  const t = typeOf(it),
    g = isWeapon(it) ? 'weapon' : t === 'ring' || t === 'amulet' ? 'jewel' : 'armour';
  return rng.pick(RARE_NAMES.a).replace(/の$/, '') + rng.pick(RARE_NAMES[g]);
}
/** 敵のレベルに合ったベースを選ぶ。低位のベースは次第に出なくなる */
/** favor: いま使っている武器種。その武器が落ちやすくなり、更新が途切れにくい */
export function randomBase(ilvl, rng = R, types, favor) {
  const pool = BASES.filter((b) => b.lvl <= ilvl && (!types || types.includes(b.type)));
  return rng.weighted(
    pool.map((b) => ({
      id: b.id,
      w:
        ((b.type === 'ring' ? 0.55 : b.type === 'amulet' ? 1 : 1.2) *
          (WEAPON_TYPES[b.type] ? (!favor ? 0.9 : b.type === favor ? 2.4 : 0.45) : 1)) /
        (1 + Math.max(0, ilvl - b.lvl - 3) * 0.8),
    })),
  ).id;
}
export function randomItem(ilvl, luck = 0, favor, rng = R) {
  const k = 1 + luck / 100;
  const u = rng();
  if (u < 0.012 * k) {
    const pool = Object.entries(UNIQUES)
      .filter(([, x]) => x.w && x.lvl <= ilvl + 1)
      .map(([id, x]) => ({ id, w: x.w }));
    if (pool.length) return makeItem({ unique: rng.weighted(pool).id, ilvl, rng });
  }
  const r = u < 0.1 * k ? 2 : u < 0.42 * k ? 1 : 0;
  return makeItem({ base: randomBase(ilvl, rng, undefined, favor), r, ilvl, rng });
}

export function itemName(it) {
  const b = BASE[it.base];
  if (it.uq) return UNIQUES[it.uq].name;
  if (it.r === 2) return it.name;
  if (it.r === 1) {
    const p = it.aff.find((a) => AFFIX[a.id].k === 'p'),
      s = it.aff.find((a) => AFFIX[a.id].k === 's');
    return (p ? AFFIX[p.id].n[p.t] : '') + b.name + (s ? `〈${AFFIX[s.id].n[s.t]}〉` : '');
  }
  return b.name;
}
export function itemStats(it) {
  const s = {};
  const add = (k, v) => {
    s[k] = (s[k] || 0) + v;
  };
  const b = BASE[it.base];
  for (const k in b.imp || {}) if (b.imp[k]) add(k, b.imp[k]);
  for (const a of it.aff) add(AFFIX[a.id].stat, a.v);
  for (const k in it.st || {}) add(k, it.st[k]);
  if (b.arm) add('armour', Math.round(b.arm * (1 + it.q / 100)));
  return s;
}
export function weaponDamage(it) {
  const b = BASE[it.base],
    s = itemStats(it),
    m = (1 + (s.localPhys || 0) / 100) * (1 + it.q / 100);
  return [Math.max(1, Math.round(b.dmg[0] * m)), Math.max(2, Math.round(b.dmg[1] * m))];
}
/** 大まかな強さ（比較表示・売値に使う） */
export function itemScore(it) {
  const s = itemStats(it),
    b = BASE[it.base];
  let v = 0;
  if (b.dmg) {
    const [a, c] = weaponDamage(it),
      w = WEAPON_TYPES[b.type];
    v += ((a + c) / 2 / w.time) * (1 + (s.atkSpd || 0) / 100) * 1.4;
  }
  const W = {
    life: 1,
    armour: 0.6,
    addPhys: 3.4,
    addFire: 3,
    addCold: 3,
    addLight: 3,
    addAcid: 3,
    dmg: 0.9,
    atkSpd: 1.4,
    crit: 1.7,
    critMul: 0.35,
    move: 1.2,
    resF: 0.55,
    resC: 0.55,
    resL: 0.55,
    resA: 0.4,
    resAll: 2,
    sp: 0.6,
    spRegen: 0.35,
    leech: 5,
    onHit: 4,
    skillLv: 14,
    lifeRegen: 4,
    evade: 1.6,
  };
  for (const k in s) if (k !== 'localPhys') v += s[k] * (W[k] ?? 0.3);
  return v + (it.uq ? 20 : 0);
}
export const sellPrice = (it) => Math.max(1, Math.round((1 + itemScore(it) * 0.16) * [1, 1.5, 2.4, 4][it.r]));
