// 製作レシピ・素材注入・分解・フラスコ強化
export const RECIPES = [
  { base: ['hm1', 'hm2', 'hm3', 'hm4'], name: '蒸気槌', cost: { scrap: 10, coal: 2, gear: 3 } },
  { base: ['sw1', 'sw2', 'sw3', 'sw4'], name: '歯車剣', cost: { scrap: 7, gear: 6 } },
  { base: ['gn1', 'gn2', 'gn3', 'gn4'], name: 'リベット銃', cost: { scrap: 8, gear: 4, oil: 2 } },
  { base: ['rd1', 'rd2', 'rd3', 'rd4'], name: 'テスラ杖', cost: { scrap: 4, wire: 6, gear: 2 } },
  { base: ['hd1', 'hd2', 'hd3'], name: '頭防具', cost: { scrap: 5, hide: 2 } },
  { base: ['bd1', 'bd2', 'bd3'], name: '胴防具', cost: { scrap: 6, hide: 5 } },
  { base: ['hn1', 'hn2', 'hn3'], name: '手防具', cost: { scrap: 4, hide: 3 } },
  { base: ['ft1', 'ft2', 'ft3'], name: '足防具', cost: { scrap: 4, hide: 3 } },
  { base: ['bl1', 'bl2', 'bl3'], name: 'ベルト', cost: { hide: 4, gear: 2 } },
  { base: ['rg1', 'rg2', 'rg3', 'rg4', 'rg5'], name: '指輪', cost: { gear: 3, wire: 2 } },
  { base: ['am1', 'am2', 'am3'], name: '首飾り', cost: { gear: 4, aether: 1 } },
];
/** ドグマの設計図クエストで解放される固有レシピ */
export const UNIQUE_RECIPES = [{ unique: 'dogma', need: 'dogmaBlueprint', cost: { scrap: 20, gear: 12, wire: 14, coal: 8, aether: 3 } }];
// 素材注入：狙った属性の特性を必ず1つ付ける
export const INFUSIONS = {
  oil: { tag: 'fire', name: '火炎', n: 6, weapon: 'afire', other: 'rf' },
  frost: { tag: 'cold', name: '冷却', n: 6, weapon: 'acold', other: 'rc' },
  wire: { tag: 'light', name: '電撃', n: 8, weapon: 'alight', other: 'rl' },
  rustc: { tag: 'acid', name: '腐食', n: 6, weapon: 'aacid', other: 'ra' },
};
// 分解で得られる素材
export const SALVAGE = {
  hammer: { scrap: 4, gear: 1 },
  sword: { scrap: 3, gear: 2 },
  gun: { scrap: 3, gear: 1, oil: 1 },
  rod: { scrap: 1, wire: 3 },
  head: { scrap: 2, hide: 1 },
  body: { scrap: 2, hide: 2 },
  hands: { scrap: 2, hide: 1 },
  feet: { scrap: 2, hide: 1 },
  belt: { hide: 1, gear: 1 },
  amulet: { gear: 2 },
  ring: { gear: 1, wire: 1 },
};
export const FLASK_LEVELS = [
  { life: 45, sp: 40 },
  { life: 75, sp: 55, cost: { moss: 5 }, gold: 40 },
  { life: 115, sp: 75, cost: { moss: 8, frost: 4 }, gold: 120 },
  { life: 170, sp: 100, cost: { moss: 12, aether: 3 }, gold: 260 },
];
