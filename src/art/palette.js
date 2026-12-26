// ゲーム全体で共有する色。暗い→明るいの順のランプで持つ
export const INK = '#120d17';
export const C = {
  wood: ['#24161a', '#3d2622', '#5e3a2a', '#855636', '#b07c48'],
  brass: ['#3a2413', '#6e4718', '#a87328', '#d9a441', '#f8dd85'],
  copper: ['#34151a', '#66291f', '#9c482a', '#cf7440', '#f0ac74'],
  iron: ['#191c26', '#2d333f', '#4b5563', '#788492', '#aab5bc', '#e2e8e6'],
  patina: ['#0f2629', '#1b4543', '#2c6e63', '#4fa085', '#95d6b2'],
  ash: ['#1f1a1f', '#332b2e', '#4a3f3e', '#63554f', '#807066', '#a39181'],
  aether: ['#0c2c42', '#145a7a', '#25a0bd', '#74e2ea', '#dcffff'],
  ember: ['#4a1012', '#932514', '#db501c', '#ff9433', '#ffe28c'],
  rust: ['#2c1214', '#582019', '#8c3820', '#bd5c30', '#e39258'],
  skin: ['#6d3f34', '#a96a4c', '#dc9f78', '#f6cfa2'],
  skinD: ['#3d231f', '#633a2c', '#8f5a40', '#b98058'],
  moss: ['#142420', '#234430', '#3f6d38', '#74a044', '#bdd860'],
  violet: ['#1c1230', '#392252', '#623a80', '#9a62b4', '#d5a4dc'],
  cloth: ['#1e1a2b', '#352f45', '#524a62', '#786e86', '#a59cae'],
  navy: ['#121a30', '#1f2f50', '#324d78', '#5479a4', '#8eb4cc'],
  red: ['#2e0f1c', '#5e1826', '#96272f', '#cc4a3e', '#f08a62'],
  green: ['#13261f', '#21443a', '#356654', '#568c6e', '#8ab890'],
  cream: ['#5a4838', '#8c745a', '#bfa67f', '#e4d2a8', '#fbf3d6'],
  rock: ['#15121c', '#241f2b', '#37303c', '#4e4550', '#6b6069', '#8c8083'],
  cliff: ['#1c171d', '#322a2e', '#4e4140', '#6c5a52', '#8e7968', '#b09a80'],
  acid: ['#1f2a10', '#40551a', '#76942a', '#b4d13f', '#eeff94'],
  oil: ['#08070d', '#12101c', '#1e1a2e', '#3a3050', '#6a5a88'],
};
export const RARITY = ['#c9c2b4', '#8fb4ff', '#ffd84a', '#f0914a'];
export const DMG = { phys: '#e8e0d0', fire: '#ff9433', cold: '#8fdcff', light: '#fff07a', acid: '#b4d13f' };

const cache = new Map();
/** '#rrggbb' → リトルエンディアンの ABGR 整数 */
export function u32(hex, a = 255) {
  const key = a === 255 ? hex : hex + a;
  let v = cache.get(key);
  if (v === undefined) {
    const n = parseInt(hex.slice(1), 16);
    v = ((a << 24) | ((n & 255) << 16) | (n & 0xff00) | (n >> 16)) >>> 0;
    cache.set(key, v);
  }
  return v;
}
