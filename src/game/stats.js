// 装備・星盤・出自・バフからプレイヤーの最終性能を求める
import { BASE, UNIQUES, WEAPON_TYPES } from '../data/items.js';
import { NODE } from '../data/passives.js';
import { ORIGINS } from '../data/skills.js';
import { flat } from '../data/stats.js';
import { itemStats, weaponDamage } from './items.js';

export const ELEMENTS = ['phys', 'fire', 'cold', 'light', 'acid'];
const ADD = { addPhys: 'phys', addFire: 'fire', addCold: 'cold', addLight: 'light', addAcid: 'acid' };

export function computeStats(p) {
  const s = {},
    eff = new Set();
  const add = (o) => {
    for (const k in o) s[k] = (s[k] || 0) + o[k];
  };
  add(ORIGINS[p.origin].st);
  const adds = Object.fromEntries(ELEMENTS.map((e) => [e, [0, 0]]));
  for (const slot in p.eq) {
    const it = p.eq[slot];
    if (!it) continue;
    const is = itemStats(it);
    delete is.localPhys;
    for (const k in ADD)
      if (is[k]) {
        const [a, b] = flat(is[k], ADD[k]);
        adds[ADD[k]][0] += a;
        adds[ADD[k]][1] += b;
        delete is[k];
      }
    add(is);
    if (it.uq) eff.add(UNIQUES[it.uq].eff);
  }
  for (const id of p.nodes) {
    const n = NODE[id];
    add(n.st);
    if (n.eff) eff.add(n.eff);
  }
  const g = (k) => s[k] || 0;
  const w = p.eq.weapon,
    type = w ? BASE[w.base].type : 'sword',
    wt = WEAPON_TYPES[type];
  const lv = p.lv;
  const out = {
    raw: s,
    eff,
    adds,
    weapon: { type, dmg: w ? weaponDamage(w) : [2, 4], ...wt, tier: w ? Number(w.base.slice(2)) - 1 : 0, uq: w?.uq, none: !w },
    life: Math.round((62 + 11 * (lv - 1) + g('life')) * (1 + g('lifePct') / 100)),
    sp: Math.round(42 + 3 * (lv - 1) + g('sp')),
    spRegen: (5.2 + lv * 0.25) * (1 + g('spRegen') / 100),
    lifeRegen: 0.6 + g('lifeRegen'),
    armour: Math.round((g('armour') + lv) * (1 + g('armourPct') / 100) * (eff.has('ironhide') ? 1.6 : 1)),
    evade: eff.has('ironhide') ? 0 : Math.min(60, 3 + g('evade')),
    res: {
      phys: 0,
      fire: g('resF') + g('resAll'),
      cold: g('resC') + g('resAll'),
      light: g('resL') + g('resAll'),
      acid: g('resA') + g('resAll'),
    },
    move: 82 * (1 + g('move') / 100),
    aspd: 1 + g('atkSpd') / 100,
    crit: wt.crit + g('crit'),
    critMul: 1.5 + g('critMul') / 100,
    inc: { all: g('dmg'), phys: g('phys'), fire: g('fire'), cold: g('cold'), light: g('light'), acid: g('acid') },
    aoe: 1 + g('aoe') / 100,
    proj: g('proj'),
    pierce: g('pierce'),
    chain: g('chain'),
    skillLv: 1 + Math.floor((lv - 1) / 2) + g('skillLv'),
    cost: 1 + g('cost') / 100,
    cdr: 1 - Math.min(50, g('cdr')) / 100,
  };
  for (const k in out.res) out.res[k] = Math.min(75, out.res[k]);
  for (const k of [
    'leech',
    'onHit',
    'spOnHit',
    'ignite',
    'shock',
    'chill',
    'bleed',
    'ailment',
    'stun',
    'thorns',
    'flask',
    'charge',
    'rarity',
    'mats',
    'lightR',
    'turret',
    'turretMax',
    'boss',
  ])
    out[k] = g(k);
  // 通常攻撃の目安DPS（装備比較用）
  const avg = (a) => (a[0] + a[1]) / 2;
  let hit = 0;
  for (const e of ELEMENTS) hit += ((e === 'phys' ? avg(out.weapon.dmg) : 0) + avg(adds[e])) * (1 + (out.inc.all + out.inc[e]) / 100);
  out.dps = (hit * (1 + (out.crit / 100) * (out.critMul - 1)) * out.aspd) / wt.time;
  return out;
}
export const damageTakenFactor = (armour, dmg) => 1 - Math.min(0.8, armour / (armour + 6 * dmg + 20));
