// 星盤（パッシブツリー）。4本の腕と、それを結ぶ外周の環でできている
const ARMS = [
  {
    key: 'might',
    name: '鋼の腕',
    ang: -135,
    n: [
      ['鍛えた肉体', { life: 10 }],
      ['重い槌', { phys: 10 }],
      ['厚い装甲', { armour: 10, armourPct: 8 }],
      ['*破城', { phys: 18, stun: 25, aoe: 8 }],
      ['*鉄の胃袋', { life: 22, lifeRegen: 2 }],
      ['衝撃', { stun: 15, phys: 8 }],
      ['鍛造', { life: 12, armour: 8 }],
      ['*炉守りの誓い', { lifePct: 12, resAll: 8, thorns: 6 }],
      ['!鉄皮', {}, 'ironhide'],
      ['山師の勘', { mats: 20, life: 8 }],
    ],
  },
  {
    key: 'precise',
    name: '時計の腕',
    ang: -45,
    n: [
      ['調律された指', { atkSpd: 4 }],
      ['精密', { crit: 2 }],
      ['軽やかな足', { move: 4 }],
      ['*急所の設計図', { crit: 4, critMul: 25 }],
      ['*無駄のない所作', { atkSpd: 10, move: 5 }],
      ['鋸刃', { bleed: 12, ailment: 10 }],
      ['照準', { critMul: 15 }],
      ['*正午の鐘', { crit: 4, atkSpd: 8, onHit: 2 }],
      ['!血の燃料', {}, 'bloodfuel'],
      ['残像', { evade: 4 }],
    ],
  },
  {
    key: 'heat',
    name: '炉の腕',
    ang: 45,
    n: [
      ['火種', { fire: 10 }],
      ['延焼', { ignite: 12 }],
      ['拡圧', { aoe: 8 }],
      ['*大炉の申し子', { fire: 22, ignite: 15 }],
      ['*鉄道王の弾帯', { proj: 1, pierce: 1 }],
      ['熱狂', { dmg: 8 }],
      ['冷媒循環', { cold: 12, chill: 15 }],
      ['*熱と霜の理', { fire: 14, cold: 14, ailment: 25 }],
      ['!長い導火線', {}, 'longfuse'],
      ['蒸留', { flask: 15, charge: 15 }],
    ],
  },
  {
    key: 'volt',
    name: '雷の腕',
    ang: 135,
    n: [
      ['蓄電', { sp: 10 }],
      ['帯電', { light: 10 }],
      ['循環', { spRegen: 15 }],
      ['*嵐瓶', { light: 20, chain: 1, shock: 12 }],
      ['*永久機関', { spRegen: 30, sp: 15, cost: -10 }],
      ['導体', { shock: 12, light: 8 }],
      ['砲塔技師', { turret: 20 }],
      ['*第二の砲塔', { turretMax: 1, turret: 25, cdr: 8 }],
      ['!番兵', { turret: 60, turretMax: 1 }, 'sentinel'],
      ['同期', { cdr: 6, sp: 8 }],
    ],
  },
];
// [半径, 角度のずれ]
const POS = [
  [62, 0],
  [106, -15],
  [106, 15],
  [152, -20],
  [152, 20],
  [200, -11],
  [200, 11],
  [246, 0],
  [300, 0],
  [176, 45],
];
const LINKS = [
  [0, 1],
  [0, 2],
  [1, 3],
  [2, 4],
  [3, 5],
  [4, 6],
  [5, 7],
  [6, 7],
  [7, 8],
  [4, 9],
];

export const NODES = [{ id: 'core', name: '心機', x: 0, y: 0, st: {}, kind: 'core', links: [], arm: -1 }];
ARMS.forEach((arm, a) => {
  arm.n.forEach(([name, st, eff], i) => {
    const th = ((arm.ang + POS[i][1]) * Math.PI) / 180;
    const c = name[0];
    NODES.push({
      id: `${arm.key}${i}`,
      name: name.replace(/^[*!]/, ''),
      st,
      eff: eff || null,
      arm: a,
      kind: c === '*' ? 'notable' : c === '!' ? 'keystone' : 'small',
      x: Math.cos(th) * POS[i][0],
      y: Math.sin(th) * POS[i][0],
      links: [],
    });
  });
});
export const NODE = Object.fromEntries(NODES.map((n) => [n.id, n]));
const link = (a, b) => {
  NODE[a].links.push(b);
  NODE[b].links.push(a);
};
ARMS.forEach((arm, a) => {
  link('core', `${arm.key}0`);
  for (const [p, q] of LINKS) link(arm.key + p, arm.key + q);
  link(`${arm.key}9`, `${ARMS[(a + 1) % 4].key}3`); // 隣の腕へ渡る環
});
export const ARM_NAMES = ARMS.map((a) => a.name);

export function canAllocate(alloc, id) {
  return !alloc.includes(id) && NODE[id].links.some((l) => alloc.includes(l));
}
/** 外しても残りが中心から繋がっていれば true */
export function canRefund(alloc, id) {
  if (id === 'core' || !alloc.includes(id)) return false;
  const rest = new Set(alloc.filter((n) => n !== id));
  const seen = new Set(['core']),
    q = ['core'];
  while (q.length)
    for (const l of NODE[q.pop()].links)
      if (rest.has(l) && !seen.has(l)) {
        seen.add(l);
        q.push(l);
      }
  return seen.size === rest.size;
}
