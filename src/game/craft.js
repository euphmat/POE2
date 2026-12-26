// 製作と改造。すべて「結果 or エラー文」を返す純粋な操作で、支払いは呼び出し側が行う
import { AFFIX, BASE, WEAPON_TYPES } from '../data/items.js';
import { INFUSIONS, SALVAGE } from '../data/craft.js';
import { R } from '../core/util.js';
import { rollAffix, makeAffix, rareName, makeItem, typeOf, isWeapon, limits } from './items.js';

const ok = (item, msg) => ({ item, msg });
const no = (err) => ({ err });
const clone = (it) => structuredClone(it);

export const catalystOps = {
  screw(it, rng) {
    if (it.r !== 0) return no('ノーマル装備にのみ使えます');
    const n = clone(it);
    n.r = 1;
    n.aff = [];
    for (let i = 0, c = rng.int(1, 2); i < c; i++) {
      const a = rollAffix(n, rng);
      if (a) n.aff.push(a);
    }
    return ok(n, 'マジック装備になった');
  },
  nut(it, rng) {
    if (it.r !== 1) return no('マジック装備にのみ使えます');
    if (it.aff.length >= 2) return no('特性の空きがありません');
    const n = clone(it),
      a = rollAffix(n, rng);
    if (!a) return no('付けられる特性がありません');
    n.aff.push(a);
    return ok(n, '特性が1つ増えた');
  },
  bulb(it, rng) {
    if (it.r > 1) return no('ノーマルかマジックの装備にのみ使えます');
    const n = clone(it),
      want = it.r === 0 ? 4 : it.aff.length + 1;
    n.r = 2;
    while (n.aff.length < want) {
      const a = rollAffix(n, rng);
      if (!a) break;
      n.aff.push(a);
    }
    n.name = rareName(n, rng);
    return ok(n, 'レア装備になった');
  },
  spring(it, rng) {
    if (it.r !== 2) return no('レア装備にのみ使えます');
    const n = clone(it),
      gone = n.aff.splice(rng.int(0, n.aff.length - 1), 1)[0];
    const a = rollAffix(n, rng, (x) => x.id !== gone.id);
    n.aff.push(a || gone);
    return ok(n, '特性が1つ入れ替わった');
  },
  piston(it, rng) {
    if (it.r !== 2) return no('レア装備にのみ使えます');
    if (it.aff.length >= 6) return no('特性の空きがありません');
    const n = clone(it),
      a = rollAffix(n, rng);
    if (!a) return no('付けられる特性がありません');
    n.aff.push(a);
    return ok(n, '特性が1つ増えた');
  },
  whet(it) {
    if (it.q >= 20) return no('品質は最大です');
    if (!BASE[it.base].dmg && !BASE[it.base].arm) return no('武器と防具にのみ使えます');
    const n = clone(it);
    n.q = Math.min(20, n.q + 5);
    return ok(n, `品質が ${n.q}% になった`);
  },
};
export const applyCatalyst = (id, it, rng = R) => catalystOps[id](it, rng);

/** 素材注入：狙った属性の特性を確実に付ける。空きが無ければ同じ側の特性を1つ置き換える */
export function infuse(mat, it, rng = R) {
  const inf = INFUSIONS[mat],
    type = typeOf(it);
  if (it.r === 3) return no('ユニーク装備には注入できません');
  const id = WEAPON_TYPES[type] ? inf.weapon : inf.other,
    a = AFFIX[id];
  if (!a.on.includes(type)) return no('この装備には注入できません');
  const n = clone(it);
  if (n.r === 0) {
    n.r = 1;
    n.aff = [];
  }
  const old = n.aff.findIndex((x) => x.id === id),
    fresh = makeAffix(a, n.ilvl, rng);
  if (old >= 0) {
    if (fresh.t < n.aff[old].t || (fresh.t === n.aff[old].t && fresh.v < n.aff[old].v))
      ((fresh.t = n.aff[old].t), (fresh.v = n.aff[old].v));
    n.aff[old] = fresh;
    return ok(n, `${inf.name}の特性を打ち直した`);
  }
  const same = n.aff.map((x, i) => [x, i]).filter(([x]) => AFFIX[x.id].k === a.k);
  if (same.length >= limits(n.r)[a.k]) n.aff.splice(rng.pick(same)[1], 1);
  n.aff.push(fresh);
  return ok(n, `${inf.name}の特性が宿った`);
}
export function salvage(it, bonus = 0, rng = R) {
  const out = {};
  for (const [k, n] of Object.entries(SALVAGE[typeOf(it)])) out[k] = Math.max(1, Math.round(n * (1 + it.r * 0.4) * (1 + bonus / 100)));
  if (it.r === 2) out[rng.chance(0.3) ? 'nut' : 'screw'] = 1;
  if (it.r === 3) {
    out.aether = 2;
    out.bulb = 1;
  }
  return out;
}
/** 鍛冶：レベルに応じた段階のベースを作る。出来のよさは運次第 */
export function forge(bases, tier, lvl, rng = R) {
  const u = rng();
  const it = makeItem({ base: bases[tier], r: u < 0.08 ? 2 : u < 0.4 ? 1 : 0, ilvl: Math.max(lvl, BASE[bases[tier]].lvl), rng });
  if (isWeapon(it) || BASE[it.base].arm) it.q = rng.pick([0, 0, 5, 5, 10]);
  return it;
}
export const tierCost = (cost, tier) =>
  Object.fromEntries([
    ...Object.entries(cost).map(([k, n]) => [k, Math.round(n * (1 + tier * 0.6))]),
    ...(tier >= 2 && !cost.aether ? [['aether', tier - 1]] : []),
  ]);
