// ステータスの種類と表示文。装備・星盤・バフはすべてこのキーで効果を持つ
const s = (v) => (v >= 0 ? '+' : '') + v;
const more = (v) => (v >= 0 ? `${v}%増加` : `${-v}%減少`);
export const flat = (v, k) =>
  k === 'light' ? [1, Math.round(v * 2)] : [Math.max(1, Math.round(v * 0.65)), Math.max(2, Math.round(v * 1.35))];
const addf = (n, k) => (v) => {
  const [a, b] = flat(v, k);
  return `${n}ダメージ ${a}〜${b} を追加`;
};

export const STATS = {
  life: (v) => `最大ライフ ${s(v)}`,
  lifePct: (v) => `最大ライフが${more(v)}`,
  sp: (v) => `最大蒸気圧 ${s(v)}`,
  spRegen: (v) => `蒸気圧の自然回復が${more(v)}`,
  lifeRegen: (v) => `毎秒 ${v} のライフを回復`,
  armour: (v) => `装甲 ${s(v)}`,
  armourPct: (v) => `装甲が${more(v)}`,
  evade: (v) => `回避率 ${s(v)}%`,
  resF: (v) => `火炎耐性 ${s(v)}%`,
  resC: (v) => `冷却耐性 ${s(v)}%`,
  resL: (v) => `電撃耐性 ${s(v)}%`,
  resA: (v) => `腐食耐性 ${s(v)}%`,
  resAll: (v) => `全属性耐性 ${s(v)}%`,
  dmg: (v) => `ダメージが${more(v)}`,
  phys: (v) => `物理ダメージが${more(v)}`,
  fire: (v) => `火炎ダメージが${more(v)}`,
  cold: (v) => `冷却ダメージが${more(v)}`,
  light: (v) => `電撃ダメージが${more(v)}`,
  acid: (v) => `腐食ダメージが${more(v)}`,
  localPhys: (v) => `この武器の物理ダメージが${more(v)}`,
  addPhys: addf('物理'),
  addFire: addf('火炎'),
  addCold: addf('冷却'),
  addLight: addf('電撃', 'light'),
  addAcid: addf('腐食'),
  atkSpd: (v) => `攻撃速度が${more(v)}`,
  crit: (v) => `クリティカル率 ${s(v)}%`,
  critMul: (v) => `クリティカル倍率 ${s(v)}%`,
  move: (v) => `移動速度が${more(v)}`,
  leech: (v) => `与ダメージの ${v}% をライフとして吸収`,
  onHit: (v) => `命中ごとにライフを ${v} 回復`,
  spOnHit: (v) => `命中ごとに蒸気圧を ${v} 回復`,
  aoe: (v) => `効果範囲が${more(v)}`,
  proj: (v) => `投射物 ${s(v)}`,
  pierce: (v) => `投射物が追加で ${v} 体を貫通`,
  chain: (v) => `電撃の連鎖回数 ${s(v)}`,
  ignite: (v) => `燃焼の付与率 ${s(v)}%`,
  shock: (v) => `感電の付与率 ${s(v)}%`,
  chill: (v) => `冷却の蓄積が${more(v)}`,
  bleed: (v) => `出血の付与率 ${s(v)}%`,
  ailment: (v) => `状態異常のダメージが${more(v)}`,
  stun: (v) => `よろめき蓄積が${more(v)}`,
  cost: (v) => `スキルの消費圧が${more(v)}`,
  cdr: (v) => `再使用時間が${v}%短縮`,
  skillLv: (v) => `すべてのスキルレベル ${s(v)}`,
  thorns: (v) => `被弾時に ${v} の物理ダメージを反射`,
  flask: (v) => `フラスコの効果が${more(v)}`,
  charge: (v) => `フラスコの充填速度が${more(v)}`,
  rarity: (v) => `アイテムのレア度が${more(v)}`,
  mats: (v) => `素材の入手量が${more(v)}`,
  lightR: (v) => `灯りの半径が${more(v)}`,
  turret: (v) => `砲塔のダメージが${more(v)}`,
  turretMax: (v) => `砲塔の設置数 ${s(v)}`,
  boss: (v) => `精鋭とボスへのダメージが${more(v)}`,
};
export const statLine = (k, v) => (STATS[k] ? STATS[k](v) : `${k} ${v}`);

/** ユニーク装備や星盤の要石だけが持つ特殊効果 */
export const EFFECTS = {
  burnout: '燃焼中の敵は死亡時に爆発し、周囲に最大ライフの20%の火炎ダメージ',
  guillotine: '残りライフ18%以下の敵を即座に断頭する（ボスは8%）',
  spike: '投射物が着弾点から手元へ戻り、戻り際にもう一度命中する',
  thunderhammer: '打撃が着弾点から電撃を放ち、4体の敵へ連鎖する',
  overpressure: '蒸気圧が80%以上の間、ダメージが30%上乗せ',
  steamstep: '回避の軌跡に高熱の蒸気を残し、触れた敵を焼く',
  smokescreen: '被弾時25%の確率で黒煙をまとい、2秒間すべての攻撃を回避',
  lamplight: '暗闇（洞窟内）にいる間、クリティカル率 +8%',
  vow: '致命傷を一度だけ耐え、ライフを40%回復する（60秒ごと）',
  frostcore: '冷却された敵へのダメージが25%上乗せ',
  bloodfuel: 'スキルは蒸気圧の代わりにライフを消費し、ダメージが20%上乗せ',
  ironhide: '回避できなくなるが、装甲が60%上乗せ',
  longfuse: '状態異常の持続時間が2倍になる',
  sentinel: '砲塔が破棄されるとき爆発する。自身の直接ダメージは15%低下',
};
