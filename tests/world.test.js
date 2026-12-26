import test from 'node:test';
import assert from 'node:assert/strict';
import { generate, flood } from '../src/world/gen.js';
import { PROPS } from '../src/world/propdefs.js';
import { JOURNALS } from '../src/data/story.js';

const nearSeen = (w, seen, x, y, r = 4) => {
  const gx = Math.floor(x / 8),
    gy = Math.floor(y / 8);
  for (let dy = -r; dy <= r; dy++) for (let dx = -r; dx <= r; dx++) if (seen[(gy + dy) * w.GW + gx + dx]) return true;
  return false;
};

test('どのシードでも、物語に必要な場所へ歩いて行ける', () => {
  for (let s = 1; s <= 60; s++) {
    const w = generate(s * 7919);
    let seen = flood(w, ...w.marks.start);
    const must = w.props.filter(
      (p) =>
        ['valve', 'journal', 'print', 'tamlamp', 'waypoint', 'chest', 'vaultbox', 'stash', 'anvil'].includes(p.k) && p.id !== 'c_vault',
    );
    for (const p of must) assert.ok(nearSeen(w, seen, p.x, p.y + 4), `seed ${s}: ${p.k} ${p.id || p.j || ''}`);
    for (const n of w.npcs) assert.ok(nearSeen(w, seen, n.x, n.y, 2), `seed ${s}: npc ${n.id}`);
    assert.ok(!nearSeen(w, seen, ...w.marks.boss), `seed ${s}: 扉が閉じている間はボスの間に入れない`);
    const vault = w.props.find((p) => p.id === 'c_vault');
    assert.ok(!nearSeen(w, seen, vault.x, vault.y + 4), `seed ${s}: 隠し部屋は壁を壊すまで閉じている`);
    w.stamp(
      w.props.find((p) => p.k === 'gate'),
      false,
    );
    w.stamp(
      w.props.find((p) => p.k === 'crack'),
      false,
    );
    seen = flood(w, ...w.marks.start);
    assert.ok(nearSeen(w, seen, ...w.marks.boss), `seed ${s}: 扉が開けばボスへ行ける`);
    assert.ok(nearSeen(w, seen, vault.x, vault.y + 4), `seed ${s}: 壁が崩れれば隠し部屋へ行ける`);
    for (const sp of w.spawns) assert.ok(nearSeen(w, seen, sp.x, sp.y, 3), `seed ${s}: 敵 ${sp.kinds} が孤立`);
  }
});

test('置物はすべて定義済みで、記録は全種類が世界にある', () => {
  const w = generate(12345);
  for (const p of w.props) assert.ok(PROPS[p.k], p.k);
  const found = new Set(w.props.filter((p) => p.k === 'journal').map((p) => p.j));
  assert.deepEqual([...found].sort(), Object.keys(JOURNALS).sort());
});
