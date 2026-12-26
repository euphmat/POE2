// クエスト進行と、世界に置かれたもの（弁・箱・鉱脈・記録）とのやりとり
import { G, hooks, addGood, pay } from './state.js';
import { REGIONS, BOSS_LINES, CAT_LINES } from '../data/story.js';
import { REG_KEYS, REG } from '../world/propdefs.js';
import { R, TAU, dist } from '../core/util.js';
import { drop, dropCatalyst, explode, onPropHit, onEnemyKilled, refreshStats, gainXp, telegraph } from './combat.js';
import { makeItem, randomItem } from './items.js';
import { spawn, closeGate, initPacks } from './enemies.js';
import { addItem } from './player.js';
import { burst, smoke, ring, shake, COLS, SPARK } from './fx.js';
import { sfx, music } from '../core/audio.js';
import { C } from '../art/palette.js';

const NODES = {
  ore: {
    hp: 3,
    cols: [C.iron[3], '#1c1824', C.copper[3]],
    give: () => [['coal', R.int(1, 2)], ['scrap', R.int(1, 2)], R.chance(0.2) && ['gear', 1]],
  },
  heap: {
    hp: 3,
    cols: [C.rust[3], C.iron[3], C.brass[3]],
    give: () => [['scrap', R.int(2, 4)], ['gear', R.int(0, 2)], R.chance(0.25) && ['wire', 1]],
    item: 0.14,
  },
  frost: { hp: 2, cols: COLS.cold, give: () => [['frost', R.int(1, 3)]] },
  aether: { hp: 3, cols: C.aether.slice(2), give: () => [['aether', R.int(1, 2)]] },
  mossc: { hp: 1, cols: C.moss.slice(2), give: () => [['moss', R.int(1, 2)]] },
  cocoon: {
    hp: 2,
    cols: ['#c5bad0', '#978aa8'],
    give: () => [R.chance(0.5) && ['hide', 1], R.chance(0.4) && ['wire', 1]],
    item: 0.12,
    once: true,
  },
  boombarrel: { hp: 1, boom: true, once: true },
  crack: { hp: 5, cols: C.rock.slice(2), wall: true, once: true },
};
export function initInteract() {
  const w = G.world;
  G.breakables = w.props.filter((p) => NODES[p.k]);
  G.touch = w.props.filter((p) =>
    [
      'chest',
      'vaultbox',
      'valve',
      'journal',
      'print',
      'tamlamp',
      'waypoint',
      'stash',
      'anvil',
      'sign',
      'gate',
      'tunnel',
      'bridge',
      'loco',
    ].includes(p.k),
  );
  G.vents = w.props.filter((p) => p.k === 'vent');
  G.gateShut = false;
  if (G.flags.gate)
    w.stamp(
      w.props.find((p) => p.k === 'gate'),
      false,
    );
  if (G.flags.crack) {
    const c = w.props.find((p) => p.k === 'crack');
    c.gone = true;
    w.stamp(c, false);
  }
  for (const p of w.props)
    if ((p.k === 'journal' && G.flags['j_' + p.j]) || (p.k === 'print' && G.flags[p.id]) || (p.k === 'tamlamp' && G.flags.tamLamp))
      p.gone = true;
}

onPropHit((x, y, r, fire) => {
  for (const p of G.breakables) {
    if (p.gone || p.empty) continue;
    const d = NODES[p.k];
    if (Math.abs(p.x - x) > r + 16 || Math.abs(p.y - (d.wall ? 24 : 6) - y) > r + (d.wall ? 34 : 12)) continue;
    if (G.time - (p.hitT || -1) < 0.1) continue;
    p.hitT = G.time;
    p.dmgd = (p.dmgd || 0) + 1;
    p.jolt = 0.12;
    if (d.cols) burst(p.x, p.y, 7, d.cols, { z: 10 });
    if (p.dmgd < d.hp) {
      sfx('hit');
      continue;
    }
    if (d.boom) {
      p.gone = true;
      G.world.stamp(p, false);
      telegraph({
        x: p.x,
        y: p.y,
        r: 46,
        dur: fire ? 0.16 : 0.42,
        col: '#ff7a3a',
        fn: () => explode(p.x, p.y, 46, 16 + (G.p.lv + 1) * 11, { hostile: 8 + G.p.lv * 3 }),
      });
      continue;
    }
    if (d.wall) {
      p.gone = true;
      G.flags.crack = 1;
      G.world.stamp(p, false);
      sfx('boom');
      shake(6);
      burst(p.x, p.y, 44, d.cols, { v1: 150, up1: 140 });
      smoke(p.x, p.y, 16, { col: '#6b6069' });
      hooks.toast('壁が崩れ、隠された部屋が現れた');
      hooks.save();
      continue;
    }
    sfx('crit');
    burst(p.x, p.y, 16, d.cols, { up1: 130 });
    const mt = 1 + G.p.S.mats / 100;
    for (const g of d.give())
      if (g && g[1] > 0) {
        const n = Math.floor(g[1] * mt + R());
        if (n) drop(p.x, p.y, { kind: 'good', id: g[0], n });
      }
    if (d.item && R.chance(d.item)) drop(p.x, p.y, { kind: 'item', item: randomItem(regionLv(), 0, G.p.S.weapon.type) });
    p.dmgd = 0;
    if (d.once) {
      p.gone = true;
      G.world.stamp(p, false);
    } else {
      p.empty = true;
      p.back = G.time + 260;
    }
  }
});
const regionLv = () => ({ field: 2, mine: 4, moss: 4, nest: 6, oilworks: 6, deep: 7, arena: 9 })[REG_KEYS[G.region]] || 1;

export function updateProps(dt) {
  for (const p of G.breakables) {
    if (p.jolt > 0) p.jolt -= dt;
    if (p.empty && G.time > p.back && dist(p.x, p.y, G.p.x, G.p.y) > 200) {
      p.empty = false;
      p.dmgd = 0;
    }
  }
  // 蒸気孔：周期的に噴き出す
  for (const v of G.vents) {
    if (Math.abs(v.x - G.p.x) > 260 || Math.abs(v.y - G.p.y) > 180) continue;
    v.vt = (v.vt ?? (v.v % 30) / 10) - dt;
    if (v.vt < 0.9 && R.chance(dt * 14)) smoke(v.x, v.y, 1, { a: 0.3 });
    if (v.vt <= 0) {
      v.vt = R.range(3, 4.2);
      telegraph({ x: v.x, y: v.y, r: 17, dur: 0.75, col: '#ffcf9a', fn: () => ventBlow(v) });
    }
  }
  // 時限金庫の守り
  if (G.ambush) {
    if (!G.enemies.some((e) => e.ambush === G.ambush.id)) {
      if (G.ambush.wave < 2) {
        G.ambush.wave++;
        wave(G.ambush);
      } else {
        const b = G.ambush.p;
        G.ambush = null;
        openChest(b);
        hooks.toast('金庫のゼンマイが止まり、蓋が開いた');
      }
    } else if (G.p.dead) {
      G.enemies = G.enemies.filter((e) => !e.ambush);
      G.ambush = null;
    }
  }
}
function ventBlow(v) {
  sfx('steam');
  for (let i = 0; i < 12; i++) smoke(v.x, v.y, 1, { a: 0.6, size: 1.4, z: R.range(0, 34) });
  if (dist(v.x, v.y, G.p.x, G.p.y) < 20) hooks.hurt(6 + regionLv() * 2, 'fire');
  explodeSoft(v.x, v.y, 20, 10 + regionLv() * 5);
}
const explodeSoft = (x, y, r, dmg) => {
  for (const e of G.enemies)
    if (!e.dead && !e.boss && dist(e.x, e.y, x, y) < r) {
      e.hp -= dmg;
      e.flash = 0.1;
      if (e.hp <= 1) e.hp = 1;
    }
};
function wave(a) {
  sfx('roar');
  const kinds = a.wave === 1 ? ['spider', 'spider', 'miner', 'miner', 'drone'] : ['miner', 'golem', 'lantern', 'spider', 'spider'];
  kinds.forEach((k, i) => {
    const q = (i / kinds.length) * TAU;
    let x = a.p.x + Math.cos(q) * 52,
      y = a.p.y + 16 + Math.sin(q) * 34;
    if (G.world.grid[(y >> 3) * G.world.GW + (x >> 3)]) {
      x = G.p.x;
      y = G.p.y;
    }
    const e = spawn(k, x, y, regionLv(), { rise: true, rank: i === 1 ? 1 : 0 });
    e.awake = true;
    e.ambush = a.id;
    smoke(x, y, 8);
  });
}
function openChest(p) {
  G.flags[p.id] = 1;
  sfx('open');
  sfx('raredrop');
  burst(p.x, p.y, 24, [C.brass[4], C.brass[3], '#fffbe0'], { up1: 150 });
  const lv = regionLv(),
    t = p.tier;
  for (let i = 0; i < t + 1; i++)
    drop(p.x, p.y, { kind: 'item', item: i === 0 && t >= 2 ? forceRare(lv + t - 1) : randomItem(lv + t - 1, 60 * t, G.p.S.weapon.type) });
  for (let i = 0; i < t + 1; i++) dropCatalyst(p.x, p.y);
  drop(p.x, p.y, { kind: 'gold', n: (R.int(8, 16) * t * (1 + lv * 0.2)) | 0 });
  if (t >= 2) drop(p.x, p.y, { kind: 'good', id: 'gearCore', n: 1 });
  if (t >= 3) drop(p.x, p.y, { kind: 'good', id: 'skillCore', n: 1 });
  hooks.save();
}
function forceRare(lv) {
  const it = randomItem(lv, 300, G.p.S.weapon.type);
  if (it.r >= 2) return it;
  return makeItem({ base: it.base, r: 2, ilvl: lv });
}

// ---- 話しかける・調べる ------------------------------------------------------
const SIGNS = [
  '東門　この先、灰の原。\n「日が落ちる前に戻ること。灯りのない者を門番は待たない」',
  '← 終着の街　　錆喉の坑道 →\n下に小さく、子どもの字で「あしもとちゅうい」',
  '南　塩の都方面\n（板に大きく「通行止」と書き殴られている）',
  '北　墜ちた船　帝都の隧道\n東　坑道\n矢印のひとつが、釘を抜かれて足元に落ちている。',
];
export function promptFor(o) {
  if (o.id && o.npc) return '話す';
  const f = G.flags;
  switch (o.k) {
    case 'chest':
    case 'vaultbox':
      return f[o.id] || G.ambush ? null : o.k === 'chest' ? '開ける' : 'ゼンマイ金庫を開ける（守りが動き出す）';
    case 'valve':
      return f[o.id] ? null : '圧力弁を回す';
    case 'journal':
      return '記録を拾う';
    case 'print':
      return '設計図の断片を拾う';
    case 'tamlamp':
      return 'ランプを拾う';
    case 'waypoint':
      return '転送柱を使う';
    case 'stash':
      return '倉庫を開く';
    case 'anvil':
      return '製作台を使う';
    case 'sign':
      return '読む';
    case 'gate':
      return f.gate ? null : '圧力扉を調べる';
    case 'tunnel':
    case 'bridge':
    case 'loco':
      return '調べる';
    default:
      return null;
  }
}
export function findTouch() {
  const p = G.p;
  let best = null,
    bd = 34;
  const test = (o, x, y, r = 0) => {
    const d = dist(p.x, p.y, x, y) - r;
    if (d < bd && promptFor(o)) {
      bd = d;
      best = o;
    }
  };
  for (const n of G.npcs) test(n, n.x, n.y, 4);
  for (const o of G.touch)
    if (!o.gone) test(o, o.x, o.y + 2, o.k === 'gate' || o.k === 'tunnel' ? 26 : o.k === 'loco' ? 40 : o.k === 'bridge' ? 70 : 6);
  for (const c of G.walkers) if (c.cat) test({ ...c, k: 'sign', catty: true, ref: c }, c.x, c.y);
  return best;
}
export function interact(o) {
  if (o.npc) {
    sfx('open');
    o.face = Math.atan2(G.p.y - o.y, G.p.x - o.x);
    hooks.dialogue(o.id);
    return;
  }
  if (o.catty) {
    sfx('meow');
    hooks.toast(R.pick(CAT_LINES));
    G.flags.cat = (G.flags.cat || 0) + 1;
    if (G.flags.cat === 5) {
      hooks.toast('猫が何かをくわえてきた');
      addGood('nut', 2);
      hooks.item({ good: 'nut', n: 2 });
    }
    return;
  }
  switch (o.k) {
    case 'chest':
      openChest(o);
      break;
    case 'vaultbox':
      G.ambush = { id: o.id, p: o, wave: 1 };
      hooks.banner('ゼンマイ金庫', '守りが動き出した', 'boss');
      wave(G.ambush);
      break;
    case 'valve':
      turnValve(o);
      break;
    case 'journal':
      o.gone = true;
      G.flags['j_' + o.j] = 1;
      sfx('pick2');
      gainXp(15 + G.p.lv * 8);
      hooks.journal(o.j);
      hooks.save();
      break;
    case 'print':
      o.gone = true;
      G.flags[o.id] = 1;
      G.q.prints++;
      sfx('quest');
      if (G.q.dogma === 0) G.q.dogma = 1;
      if (G.q.prints >= 3) G.q.dogma = 2;
      hooks.toast(`設計図の断片を拾った（${G.q.prints}/3）`);
      hooks.quest('dogma');
      hooks.save();
      break;
    case 'tamlamp':
      o.gone = true;
      G.flags.tamLamp = 1;
      G.q.tam = 2;
      sfx('quest');
      hooks.toast('ランプの底に、下手な字で「タム」と彫ってある');
      hooks.quest('tam');
      hooks.save();
      break;
    case 'waypoint':
      useWaypoint(o);
      break;
    case 'stash':
      hooks.open('stash');
      break;
    case 'anvil':
      hooks.open('craft');
      break;
    case 'sign':
      hooks.say(SIGNS[o.text ?? 0], '立て札');
      break;
    case 'gate':
      hooks.say(
        `三本の太い管が扉に繋がっている。圧力計の針は ${G.q.valves} つ目まで上がっている。\n三つの弁を開かなければ、この扉は動かない。`,
        '圧力扉',
      );
      sfx('err');
      break;
    case 'tunnel':
      hooks.say(
        G.q.main >= 5
          ? '信号は青。鉄の扉の奥から、列車とも鼓動ともつかない音が、規則正しく近づいてくる。\n\n……まだ、扉は開かない。今は。'
          : '鉄の扉が降りている。信号は赤のまま、もう何年も変わっていないらしい。\n扉に触れると、胸の歯車が一拍だけ速く打った。',
        '帝都への隧道',
      );
      break;
    case 'bridge':
      hooks.say('橋は谷の中ほどで途切れている。向こう岸に、白い塔の影が見える。\nいつか、誰かが直すだろう。', '落ちた鉄橋');
      break;
    case 'loco':
      hooks.say(
        'あなたを運んできた廃棄列車だ。貨車の扉は内側から破られている。\n……あなたが破ったのだろうか。覚えていない。',
        '脱線した機関車',
      );
      break;
    default:
  }
}
function useWaypoint(o) {
  const id = o.wp || 'town';
  if (!G.wps[id]) {
    G.wps[id] = true;
    sfx('level');
    ring(o.x, o.y, 44, '#74e2ea', 0.7);
    burst(o.x, o.y, 24, C.aether.slice(2), { up1: 150 });
    hooks.toast('転送柱が起動した。街との行き来ができる');
    hooks.save();
  }
  G.p.flask.forEach((f) => {
    f.c = 60;
  });
  hooks.open('waypoint', id);
}
export const WP_NAMES = { town: '終着の街 ラストボルト', mouth: '錆喉の坑道・坑口前', deep: '錆喉の坑道・深部動脈' };
export function travel(id) {
  const w = G.world.props.find((p) => p.k === 'waypoint' && (p.wp || 'town') === id);
  teleport(w.x, w.y + 14);
}
export function teleport(x, y) {
  const p = G.p;
  smoke(p.x, p.y, 10);
  p.x = x;
  p.y = y;
  p.vx = p.vy = p.kx = p.ky = 0;
  p.act = null;
  p.roll = 0;
  p.z = 0;
  p.inv = 1;
  G.snapCam = true;
  ring(x, y, 34, '#74e2ea', 0.6);
  burst(x, y, 24, C.aether.slice(2), { up1: 150 });
  sfx('gate');
}
function turnValve(o) {
  if (o.id === 'valve1' && !G.flags.boss_widow) {
    hooks.toast('弁に銅線の糸が何重にも巻きついている。巣の主を倒さなければ');
    sfx('err');
    return;
  }
  G.flags[o.id] = 1;
  G.q.valves++;
  G.q.main = Math.max(2, G.q.main);
  sfx('valve');
  shake(3);
  ring(o.x, o.y, 60, '#ffcf9a', 0.7);
  for (let i = 0; i < 24; i++) smoke(o.x + R.range(-14, 14), o.y, 1, { a: 0.6, size: 1.5, z: R.range(4, 30) });
  gainXp(60 + G.p.lv * 14);
  if (G.q.valves >= 3) {
    G.q.main = Math.max(3, G.q.main);
    G.flags.gate = 1;
    G.world.stamp(
      G.world.props.find((p) => p.k === 'gate'),
      false,
    );
    setTimeout(() => {
      sfx('gate');
      shake(7);
    }, 900);
    hooks.banner('圧力扉が開いた', '深部の奥で、何かが目を覚ました', 'quest');
  } else hooks.banner(`圧力弁 ${G.q.valves}/3`, G.q.valves === 1 ? '管の奥で、蒸気が動き出す' : '……低い鼓動が、岩を伝ってくる', 'quest');
  hooks.quest('main');
  hooks.save();
}

// ---- クエストの選択肢から呼ばれる処理 ------------------------------------------
export const QUEST_ACTS = {
  main1() {
    if (G.q.main < 1) G.q.main = 1;
    hooks.quest('main');
    hooks.toast('東の門を出て、道なりに進もう');
    addGood('scrap', 6);
    addGood('hide', 2);
    hooks.item({ good: 'scrap', n: 6 });
  },
  mainDone() {
    G.q.main = 5;
    G.p.pts += 2;
    addGood('aether', 3);
    G.gold += 350;
    gainXp(400);
    sfx('level');
    hooks.quest('main');
    hooks.save();
    hooks.ending();
  },
  tamStart() {
    if (G.q.tam < 1) {
      G.q.tam = 1;
      hooks.quest('tam');
    }
  },
  tamDone() {
    G.q.tam = 3;
    give(makeItem({ unique: 'ordring', ilvl: 5 }));
    gainXp(180);
    hooks.quest('tam');
    hooks.save();
    return ['ord', 't1'];
  },
  dogmaStart() {
    if (G.q.dogma < 1) {
      G.q.dogma = 1;
      hooks.quest('dogma');
    }
  },
  dogmaDone() {
    G.q.dogma = 3;
    G.flags.dogmaBlueprint = 1;
    gainXp(180);
    hooks.quest('dogma');
    hooks.save();
    return ['dogma', 'd2'];
  },
  mossStart() {
    if (G.q.moss < 1) {
      G.q.moss = 1;
      hooks.quest('moss');
    }
  },
  mossDone() {
    if (!pay({ moss: 6 })) return undefined;
    G.q.moss = 3;
    addGood('skillCore', 1);
    addGood('gearCore', 1);
    hooks.item({ good: 'skillCore', n: 1 });
    hooks.item({ good: 'gearCore', n: 1 });
    gainXp(140);
    hooks.quest('moss');
    hooks.save();
    return ['pipette', 'p3'];
  },
  rest() {
    const p = G.p;
    p.hp = p.S.life;
    p.sp = p.S.sp;
    p.flask.forEach((f) => {
      f.c = 60;
    });
    sfx('flask');
    hooks.toast('炉の熱が体に満ちる。フラスコも満タンになった');
    hooks.save();
  },
  respec() {
    const p = G.p;
    p.pts += p.nodes.length - 1;
    p.nodes = ['core'];
    refreshStats();
    sfx('valve');
    hooks.toast('星盤のポイントがすべて戻った');
    hooks.open('tree');
  },
  reset() {
    delete G.flags.boss_widow;
    delete G.flags.boss_mole;
    G.enemies = [];
    initPacks();
    sfx('gate');
    hooks.toast('坑道の奥で、また歯車が回り始めた');
    hooks.save();
  },
};
function give(it) {
  if (!addItem(it)) drop(G.p.x, G.p.y, { kind: 'item', item: it });
  hooks.item({ item: it });
}

onEnemyKilled((e) => {
  if (!e.boss) return;
  G.flags['boss_' + e.k] = 1;
  G.hitstop = 0.12;
  G.slow = 0.9;
  shake(9);
  if (G.boss === e) G.boss = null;
  if (e.k === 'widow') {
    hooks.banner('巣の主を倒した', '弁に絡んだ糸が、力を失っていく', 'quest');
    hooks.save();
  }
  if (e.k === 'mole') {
    if (G.gateShut) closeGate(false);
    for (const q of G.enemies)
      if (!q.dead && !q.boss && dist(q.x, q.y, e.x, e.y) < 360) ((q.hp = 0), (q.dead = true), burst(q.x, q.y, 14, SPARK));
    for (let i = 0; i < 5; i++)
      setTimeout(() => {
        if (G.mode !== 'play') return;
        ring(e.x + R.range(-30, 30), e.y + R.range(-20, 20), 40, '#ffb45a', 0.4);
        burst(e.x, e.y, 20, SPARK, { v1: 150, up1: 140 });
        shake(6);
      }, i * 220);
    if (G.q.main < 4) {
      G.q.main = 4;
      setTimeout(() => {
        hooks.say(BOSS_LINES.end, 'グレイヴ');
        hooks.quest('main');
      }, 1900);
    }
    hooks.save();
  }
});

/** 地域の出入り */
export function updateRegion() {
  const p = G.p,
    w = G.world,
    r = w.region[(p.y >> 4) * w.W + (p.x >> 4)];
  if (r && r !== G.region) {
    const old = G.region;
    G.region = r;
    const k = REG_KEYS[r],
      info = REGIONS[k];
    const seenKey = 'r_' + k,
      first = !G.flags[seenKey];
    G.flags[seenKey] = 1;
    if (first || (r === REG.town) !== (old === REG.town)) hooks.banner(info.name, first ? info.sub : '', 'region');
    if (first && r >= REG.mine && G.q.main < 2) {
      G.q.main = 2;
      hooks.quest('main');
    }
    if (r === REG.town) {
      hooks.save();
    }
  }
  for (const o of w.pois)
    if (!G.flags['poi_' + o.name] && dist(p.x, p.y, o.x, o.y) < 110) {
      G.flags['poi_' + o.name] = 1;
      gainXp(12 + p.lv * 5);
      hooks.toast(`発見：${o.name}`);
      sfx('quest');
    }
  music(G.boss?.awake ? 'boss' : G.region === REG.town ? 'town' : G.region === REG.field ? 'field' : 'cave');
}
/** 地図と画面端の案内に使う、目標の位置 */
export function questTargets() {
  const m = G.world.marks,
    q = G.q,
    out = [];
  const main = [m.vesta, m.caveMouth, null, m.arena, m.vesta, m.tunnel][q.main];
  if (q.main === 2) {
    m.valves.forEach((v, i) => {
      if (!G.flags['valve' + i]) out.push({ p: v, main: true });
    });
  } else if (main) out.push({ p: main, main: true });
  if (q.main === 3) out[0] = { p: G.flags.boss_mole ? m.arena : m.boss, main: true };
  if (q.tam === 1) out.push({ p: m.tamLamp });
  if (q.tam === 2) out.push({ p: m.ord });
  if (q.dogma === 1)
    m.prints.forEach((v, i) => {
      if (!G.flags['print' + i]) out.push({ p: v });
    });
  if (q.dogma === 2) out.push({ p: m.dogma });
  if (q.moss === 1) out.push({ p: (G.goods.moss || 0) >= 6 ? m.pipette : m.mossCave });
  return out;
}
export const npcMark = (id) => {
  const q = G.q;
  if (id === 'vesta' && (q.main === 0 || q.main === 4)) return q.main ? '?' : '!';
  if (id === 'ord' && (q.tam === 0 || q.tam === 2)) return q.tam ? '?' : '!';
  if (id === 'dogma' && (q.dogma === 0 || q.dogma === 2)) return q.dogma ? '?' : '!';
  if (id === 'pipette' && (q.moss === 0 || (q.moss === 1 && (G.goods.moss || 0) >= 6))) return q.moss ? '?' : '!';
  return null;
};
