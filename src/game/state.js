// ゲーム全体の状態。各モジュールはここを共有し、UIへは hooks 経由で通知する
export const G = {
  mode: 'title', // title | play | dead
  world: null,
  time: 0, // 経過秒
  clock: 0.36, // 1日の時刻 0..1
  p: null, // プレイヤー
  q: { main: 0, tam: 0, dogma: 0, moss: 0, valves: 0, prints: 0 },
  goods: {}, // 素材・触媒・核（所持数）
  gold: 0,
  flags: {}, // 開けた箱、回した弁、読んだ記録など
  wps: { town: true },
  enemies: [],
  shots: [],
  zones: [],
  tele: [],
  parts: [],
  texts: [],
  drops: [],
  turrets: [],
  npcs: [],
  walkers: [],
  shake: 0,
  hitstop: 0,
  slow: 0,
  boss: null, // ボス戦中の敵
  region: 0,
  seen: null, // 探索済みタイル
  stats: { kills: 0, played: 0, deaths: 0 },
};
export const hooks = {
  toast() {},
  banner() {},
  item() {},
  quest() {},
  dialogue() {},
  open() {},
  journal() {},
  levelUp() {},
  dead() {},
  say() {},
  ending() {},
  save() {},
};
export const addGood = (id, n = 1) => {
  G.goods[id] = (G.goods[id] || 0) + n;
};
export const canPay = (cost, gold = 0) => G.gold >= gold && Object.entries(cost || {}).every(([k, n]) => (G.goods[k] || 0) >= n);
export function pay(cost, gold = 0) {
  if (!canPay(cost, gold)) return false;
  for (const [k, n] of Object.entries(cost || {})) G.goods[k] -= n;
  G.gold -= gold;
  return true;
}
