// 装備・製作・星盤・物語データの決まりごとが保たれているかを確かめる
import test from 'node:test';
import assert from 'node:assert/strict';
import { RNG } from '../src/core/util.js';
import { packBits, unpackBits } from '../src/core/save.js';
import { AFFIX, AFFIXES, ALL_GOODS, BASE, BASES, CATALYSTS, UNIQUES, WEAPON_TYPES } from '../src/data/items.js';
import { FLASK_LEVELS, INFUSIONS, RECIPES, SALVAGE, UNIQUE_RECIPES } from '../src/data/craft.js';
import { EFFECTS, STATS, statLine } from '../src/data/stats.js';
import { NODES, NODE, canAllocate, canRefund } from '../src/data/passives.js';
import { ORIGINS, SKILLS, SUPPORTS, supportFits } from '../src/data/skills.js';
import { MONSTERS, xpNeed, hpAt, MAX_LV } from '../src/data/monsters.js';
import { NPCS, QUESTS } from '../src/data/story.js';
import { itemName, itemScore, limits, makeItem, randomItem, typeOf } from '../src/game/items.js';
import { applyCatalyst, forge, infuse, salvage } from '../src/game/craft.js';
import { computeStats, damageTakenFactor } from '../src/game/stats.js';
import { QUEST_ACTS } from '../src/game/quests.js';

const checkItem = (it) => {
  const lim = limits(it.r),
    n = { p: 0, s: 0 };
  for (const a of it.aff) {
    n[AFFIX[a.id].k]++;
    assert.ok(AFFIX[a.id].on.includes(typeOf(it)), `${a.id} は ${it.base} に付かないはず`);
  }
  assert.ok(n.p <= lim.p && n.s <= lim.s, `特性の数が上限を超えている: ${JSON.stringify(n)}`);
  assert.equal(new Set(it.aff.map((a) => a.id)).size, it.aff.length, '同じ特性が重複している');
  assert.ok(itemName(it).length > 0);
  assert.ok(Number.isFinite(itemScore(it)));
};

test('拾った装備は、希少度ごとの特性の上限と重複なしを守る', () => {
  const rng = RNG(1);
  for (let i = 0; i < 3000; i++) checkItem(randomItem(1 + (i % 12), (i % 4) * 80, undefined, rng));
});

test('いまの武器種を渡すと、その武器種が落ちやすくなる', () => {
  const share = (favor) => {
    const rng = RNG(5);
    let gun = 0,
      all = 0;
    for (let i = 0; i < 4000; i++) {
      const t = typeOf(randomItem(8, 0, favor, rng));
      if (WEAPON_TYPES[t]) {
        all++;
        if (t === 'gun') gun++;
      }
    }
    return gun / all;
  };
  assert.ok(share('gun') > 0.5);
  assert.ok(share(undefined) < 0.35);
});

test('触媒は使える希少度を守り、元の装備を書き換えない', () => {
  const rng = RNG(2);
  for (let i = 0; i < 400; i++) {
    const it = makeItem({ base: rng.pick(BASES).id, r: rng.int(0, 2), ilvl: rng.int(1, 12), rng });
    for (const id of Object.keys(CATALYSTS)) {
      const before = JSON.stringify(it),
        res = applyCatalyst(id, it, rng);
      assert.equal(JSON.stringify(it), before, `${id} が元の装備を変えた`);
      if (res.err) continue;
      checkItem(res.item);
      assert.notEqual(JSON.stringify(res.item), before, `${id} を使っても何も変わらない`);
    }
  }
  const unique = makeItem({ unique: 'ordring', rng });
  for (const id of Object.keys(CATALYSTS)) assert.ok(applyCatalyst(id, unique, rng).err, `${id} がユニークに使えてしまう`);
});

test('素材注入は、狙った属性の特性を必ず1つ付ける', () => {
  const rng = RNG(3);
  for (let i = 0; i < 400; i++) {
    const it = makeItem({ base: rng.pick(BASES).id, r: rng.int(0, 2), ilvl: rng.int(1, 12), rng });
    for (const [mat, inf] of Object.entries(INFUSIONS)) {
      const res = infuse(mat, it, rng);
      if (res.err) continue;
      checkItem(res.item);
      const want = WEAPON_TYPES[typeOf(it)] ? inf.weapon : inf.other;
      assert.equal(res.item.aff.filter((a) => a.id === want).length, 1);
    }
  }
});

test('製作・分解・フラスコ強化の素材は、すべて実在する', () => {
  const rng = RNG(4);
  const real = (cost) => {
    for (const k of Object.keys(cost)) assert.ok(ALL_GOODS[k], k);
  };
  for (const r of RECIPES) {
    real(r.cost);
    r.base.forEach((b, tier) => {
      assert.ok(BASE[b], b);
      checkItem(forge(r.base, tier, 12, rng));
    });
  }
  for (const r of UNIQUE_RECIPES) {
    real(r.cost);
    assert.ok(UNIQUES[r.unique]);
  }
  for (const f of FLASK_LEVELS) real(f.cost || {});
  for (const b of BASES) {
    assert.ok(SALVAGE[b.type], b.type);
    real(salvage(makeItem({ base: b.id, r: 2, ilvl: 5, rng }), 0, rng));
  }
  for (const m of Object.values(MONSTERS)) for (const k of Object.keys(m.drops)) assert.ok(ALL_GOODS[k] || k === 'heart', k);
});

test('特性・ユニーク・星盤が参照する能力は、すべて説明文を持つ', () => {
  for (const a of AFFIXES) assert.ok(statLine(a.stat, 5), a.stat);
  for (const [id, u] of Object.entries(UNIQUES)) {
    assert.ok(EFFECTS[u.eff], id);
    assert.ok(BASE[u.base], id);
    for (const k of Object.keys(u.st)) assert.ok(STATS[k], `${id}: ${k}`);
  }
  for (const n of NODES) {
    for (const k of Object.keys(n.st)) assert.ok(STATS[k], `${n.id}: ${k}`);
    if (n.eff) assert.ok(EFFECTS[n.eff], n.id);
  }
});

test('星盤は、中心から全ての歯車へ届き、繋がりを切る払い戻しはできない', () => {
  const got = ['core'];
  for (let grew = true; grew;) {
    grew = false;
    for (const n of NODES)
      if (canAllocate(got, n.id)) {
        got.push(n.id);
        grew = true;
      }
  }
  assert.equal(got.length, NODES.length);
  const chain = ['core', 'might0', 'might1'];
  assert.ok(canAllocate(['core'], 'might0'));
  assert.ok(!canAllocate(['core'], 'might1'));
  assert.ok(!canRefund(chain, 'might0'));
  assert.ok(canRefund(chain, 'might1'));
  for (const n of NODES) for (const l of n.links) assert.ok(NODE[l].links.includes(n.id));
});

test('4つの出自とも、全ての星盤を取っても能力値が壊れない', () => {
  for (const [origin, o] of Object.entries(ORIGINS)) {
    const p = { origin, lv: 1, nodes: ['core'], eq: { weapon: makeItem({ base: o.weapon }) }, bag: [] };
    const low = computeStats(p),
      high = computeStats({ ...p, lv: MAX_LV, nodes: NODES.map((n) => n.id) });
    for (const s of [low, high]) {
      for (const k of ['life', 'sp', 'dps', 'aspd', 'move', 'cost', 'cdr'])
        assert.ok(s[k] > 0 && Number.isFinite(s[k]), `${origin} ${k}=${s[k]}`);
      for (const v of Object.values(s.res)) assert.ok(v <= 75);
    }
    assert.ok(high.life > low.life && high.dps > low.dps);
    assert.ok(SKILLS[o.skill]);
  }
  assert.equal(damageTakenFactor(0, 10), 1);
  assert.ok(damageTakenFactor(1e6, 1) >= 0.2 - 1e-9);
});

test('補助歯車はどれも、噛み合うスキルが1つ以上ある', () => {
  for (const g of Object.keys(SUPPORTS))
    assert.ok(
      Object.keys(SKILLS).some((k) => supportFits(g, k)),
      g,
    );
});

test('必要経験値と敵のライフは、レベルとともに必ず増える', () => {
  for (let l = 1; l < MAX_LV - 1; l++) {
    assert.ok(xpNeed(l + 1) > xpNeed(l));
    assert.ok(hpAt(50, l + 1) > hpAt(50, l));
  }
});

test('会話の選択肢は、どの進行状況でも行き先がある', () => {
  const acts = new Set(['say', 'close', 'shop', 'craft', 'flask', 'help', ...Object.keys(QUEST_ACTS)]);
  const visit = (id, node) => {
    assert.ok(node.text, id);
    assert.ok(node.opts.length > 0, `${id} に選択肢がない`);
    for (const o of node.opts) {
      assert.ok(acts.has(o.act), `${id}: ${o.act}`);
      if (o.act === 'say') assert.ok(NPCS[id].say[o.arg], `${id}: ${o.arg}`);
    }
  };
  for (const [id, n] of Object.entries(NPCS)) {
    for (let main = 0; main < QUESTS.main.steps.length; main++)
      for (let side = 0; side < 4; side++)
        for (const moss of [0, 6])
          visit(id, n.talk({ q: { main, tam: side, dogma: side, moss: side, valves: 0, prints: 0 }, goods: { moss }, flags: {} }));
    for (const node of Object.values(n.say)) visit(id, node);
  }
});

test('探索済みの地図は、保存して読み戻しても変わらない', () => {
  const rng = RNG(9),
    a = new Uint8Array(5000);
  for (let i = 0; i < a.length; i++) a[i] = rng.chance(0.3) ? 1 : 0;
  assert.deepEqual(unpackBits(packBits(a), a.length), a);
});
