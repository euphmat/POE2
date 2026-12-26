// 起動とメインループ
import { G, hooks } from './game/state.js';
import { generate } from './world/gen.js';
import { prepareWalls } from './art/ground.js';
import { initRender, render, setWorld, cam } from './render.js';
import { initInput, input } from './core/input.js';
import { loadSave, writeSave, clearSave, loadConfig, packBits, unpackBits } from './core/save.js';
import { initAudio, sfx, music, suspendAudio } from './core/audio.js';
import { newPlayer, initRuntime, updatePlayer, addItem } from './game/player.js';
import { initPacks, updatePacks, updateEnemies, closeGate } from './game/enemies.js';
import { updateShots, updateZones, updateTele, updateDrops, hurtPlayer } from './game/combat.js';
import { updateTurrets } from './game/skills.js';
import { updateFx } from './game/fx.js';
import { updateField, reveal, blocked, moveBy } from './game/world.js';
import { initInteract, updateProps, updateRegion, findTouch, interact, teleport, travel } from './game/quests.js';
import { initHud, updateHud, refreshQuests, toast, banner, gained } from './ui/hud.js';
import { initPanels, open, close, talk, talkFrom, speak, panelKey, dialogOpen } from './ui/panels.js';
import { initMap, redrawMap } from './ui/map.js';
import { drawTitle, showTitle, narrate } from './ui/title.js';
import { initTouch, updateTouch } from './ui/touch.js';
import { h, $, initTip } from './ui/dom.js';
import { Px } from './art/px.js';
import { C, INK } from './art/palette.js';
import { INTRO, JOURNALS, BARKS } from './data/story.js';
import { R, TAU, dist } from './core/util.js';

const canvas = $('#game');

// ---- セーブ ------------------------------------------------------------------
const PKEYS = [
  'origin',
  'lv',
  'xp',
  'pts',
  'nodes',
  'hp',
  'sp',
  'eq',
  'bag',
  'stash',
  'skills',
  'slots',
  'sockets',
  'gears',
  'flask',
  'x',
  'y',
];
function save() {
  if (G.mode !== 'play' || G.p.dead) return;
  const p = Object.fromEntries(PKEYS.map((k) => [k, G.p[k]]));
  writeSave({
    seed: G.world.seed,
    p,
    q: G.q,
    goods: G.goods,
    gold: G.gold,
    flags: G.flags,
    wps: G.wps,
    seen: packBits(G.seen),
    clock: G.clock,
    stats: G.stats,
    ret: G.ret,
  });
}

function setup(seed, s) {
  const w = generate(seed);
  prepareWalls(w);
  Object.assign(G, {
    world: w,
    time: 0,
    enemies: [],
    shots: [],
    zones: [],
    tele: [],
    parts: [],
    texts: [],
    drops: [],
    turrets: [],
    boss: null,
    ambush: null,
    region: 0,
    shake: 0,
    hitstop: 0,
    slow: 0,
    lock: false,
    snapCam: true,
    ret: null,
  });
  if (s) {
    Object.assign(G, {
      q: s.q,
      goods: s.goods,
      gold: s.gold,
      flags: s.flags,
      wps: s.wps,
      clock: s.clock,
      stats: s.stats,
      ret: s.ret || null,
    });
    G.seen = unpackBits(s.seen, w.W * w.H);
    G.p = s.p;
  } else {
    Object.assign(G, {
      q: { main: 0, tam: 0, dogma: 0, moss: 0, valves: 0, prints: 0 },
      goods: { screw: 2, nut: 1, whet: 1 },
      gold: 30,
      flags: {},
      wps: { town: true },
      clock: 0.68,
      stats: { kills: 0, played: 0, deaths: 0 },
    });
    G.seen = new Uint8Array(w.W * w.H);
  }
  G.npcs = w.npcs.map((n) => ({ ...n, npc: true }));
  G.walkers = w.walkers.map((o) => ({ ...o, walker: true, hx: o.x, hy: o.y, r: 4, an: 0, t: R.range(0, 3), barkT: 0 }));
  setWorld(w);
  initPacks();
  initInteract();
  initMap();
}
function begin() {
  G.mode = 'play';
  $('#hud').className = 'on';
  initRuntime(G.p);
  if (blocked(G.p.x, G.p.y, 5) || G.world.region[(G.p.y >> 4) * G.world.W + (G.p.x >> 4)] === 8) travel(G.wps.deep ? 'deep' : 'town');
  updateField(G.p.x, G.p.y);
  reveal(G.p.x, G.p.y);
  redrawMap();
  refreshQuests();
}
function startNew(origin) {
  clearSave();
  setup((Math.random() * 1e9) | 0);
  G.p = newPlayer(origin);
  [G.p.x, G.p.y] = G.world.marks.start;
  narrate(INTRO, () => {
    begin();
    G.p.hp = G.p.S.life;
    toast(input.touch ? '左側をなぞって移動。人の近くで「調」' : 'WASD で移動、マウスで狙い、左クリックで攻撃');
    setTimeout(() => toast(input.touch ? '「避」で回避できる' : 'Space で回避、F で話す・調べる。H で操作一覧'), 3000);
    save();
  });
}
function startSaved(s) {
  setup(s.seed, s);
  begin();
  banner('おかえり、流刑者', '', 'region');
}

// ---- UI からの通知 ------------------------------------------------------------
Object.assign(hooks, {
  toast,
  banner,
  item: gained,
  save,
  hurt: hurtPlayer,
  quest(id) {
    refreshQuests();
    if (id) sfx('quest');
  },
  dialogue: talk,
  open(id, a) {
    open(id, a);
  },
  say(t, n) {
    speak(t, n);
  },
  journal(id) {
    speak(JOURNALS[id].text, JOURNALS[id].name);
  },
  levelUp(l) {
    banner(`レベル ${l}`, '星盤のポイントを1つ得た', 'level');
    save();
  },
  recall() {
    G.ret = { x: G.p.x, y: G.p.y };
    travel('town');
    toast('街へ帰還した。転送柱から元の場所へ戻れる');
    save();
  },
  dead() {
    setTimeout(() => {
      const el = $('#story');
      el.className = 'on dead';
      const lost = Math.round(G.p.xp * 0.1);
      el.replaceChildren(
        h('p.in', '心機、停止。'),
        h('small', `経験値を ${lost} 失った`),
        h(
          'button.btn.go',
          {
            onclick: () => {
              el.className = '';
              el.replaceChildren();
              G.p.xp -= lost;
              respawn();
            },
          },
          '最後の転送柱で再起動する',
        ),
      );
    }, 1300);
  },
  ending() {
    G.clock = 0.74;
    const m = Math.round(G.stats.played / 60);
    narrate(
      [
        '炉に火が入った。\n三十日ぶりに、街の煙突という煙突が息を吐く。',
        '子どもたちが手袋を脱ぎ、誰かが歌い出し、\nそれはやがて街じゅうの歌になった。',
        'あなたの胸の歯車は、\n炉の鼓動と、同じ拍で回っている。',
        () =>
          h(
            'div.fin',
            h('b', '第一章「錆喉の坑道」　完'),
            h('span', `所要 ${m}分　討伐 ${G.stats.kills}　停止 ${G.stats.deaths}回　Lv ${G.p.lv}`),
            h('em', '北の隧道の信号が、青に変わった。'),
          ),
      ],
      () => {
        refreshQuests();
        talkFrom('vesta', 'v6');
      },
      true,
    );
  },
});
function respawn() {
  const p = G.p;
  let best = 'town',
    bd = 1e9;
  for (const [id, on] of Object.entries(G.wps))
    if (on) {
      const w = G.world.props.find((q) => q.k === 'waypoint' && (q.wp || 'town') === id),
        d = dist(p.x, p.y, w.x, w.y);
      if (d < bd) {
        bd = d;
        best = id;
      }
    }
  if (G.gateShut) closeGate(false);
  G.boss = null;
  G.enemies = [];
  G.shots = [];
  G.zones = [];
  G.tele = [];
  for (const k of G.packs) k.live = false;
  Object.assign(p, { dead: false, act: null, roll: 0, burn: 0, slow: 0, smoke: 0, kx: 0, ky: 0, z: 0, hp: p.S.life, sp: p.S.sp });
  p.flask.forEach((f) => {
    f.c = Math.max(f.c, 40);
  });
  travel(best);
  p.inv = 2;
  save();
}

// ---- 1コマぶんの更新 -----------------------------------------------------------
let fieldT = 0,
  revT = 0,
  mapT = 0,
  saveT = 0,
  freshMap = false;
function step(dt) {
  const p = G.p;
  G.time += dt;
  G.stats.played += dt;
  G.clock = (G.clock + dt / 960) % 1;
  if ((fieldT -= dt) <= 0) {
    fieldT = 0.22;
    updateField(p.x, p.y);
    updatePacks();
  }
  updatePlayer(dt, cam);
  updateEnemies(dt);
  updateTurrets(dt);
  updateShots(dt);
  updateZones(dt);
  updateTele(dt);
  updateDrops(dt);
  updateProps(dt);
  updateFx(dt);
  updateWalkers(dt);
  if ((revT -= dt) <= 0) {
    revT = 0.16;
    if (reveal(p.x, p.y)) freshMap = true;
    updateRegion();
  }
  if ((mapT -= dt) <= 0) {
    mapT = 0.4;
    if (freshMap) {
      freshMap = false;
      redrawMap();
    }
    refreshQuests();
  }
  if ((saveT += dt) > 20) {
    saveT = 0;
    if (!G.boss?.awake) save();
  }
  if (p.dead) {
    G.near = G.nearDrop = null;
    return;
  }
  // 拾う・調べる
  let nd = null,
    bd = 30;
  for (const d of G.drops)
    if (d.kind === 'item' && d.z <= 0) {
      const q = dist(d.x, d.y, p.x, p.y);
      if (q < bd) {
        bd = q;
        nd = d;
      }
    }
  G.nearDrop = nd;
  G.near = nd || findTouch();
  if (input.hit('MouseL') && G.hoverDrop) {
    if (dist(G.hoverDrop.x, G.hoverDrop.y, p.x, p.y) < 90) take(G.hoverDrop);
    else toast('遠くて手が届かない');
  }
  if (input.hit('KeyF')) use();
}
function use() {
  if (G.lock || G.p.dead || G.mode !== 'play') {
    if (dialogOpen()) panelKey('KeyF');
    return;
  }
  if (G.nearDrop) take(G.nearDrop);
  else if (G.near) interact(G.near);
}
function take(d) {
  if (!addItem(d.item)) {
    sfx('err');
    toast('持ち物がいっぱい。街で売るか、分解しよう');
    return;
  }
  G.drops.splice(G.drops.indexOf(d), 1);
  G.hoverDrop = null;
  gained({ item: d.item });
  sfx(d.item.r >= 2 ? 'pick2' : 'pick');
}
function updateWalkers(dt) {
  if (G.region !== 1) return;
  const B = BARKS[G.q.main >= 5 ? 'warm' : 'cold'];
  for (const o of G.walkers) {
    o.t -= dt;
    o.barkT -= dt;
    if (o.t <= 0) {
      o.mv = !o.mv && R.chance(0.7);
      o.t = o.mv ? R.range(1, 2.6) : R.range(1.5, 5);
      o.a = dist(o.x, o.y, o.hx, o.hy) > 70 ? Math.atan2(o.hy - o.y, o.hx - o.x) : R() * TAU;
      o.face = Math.cos(o.a);
    }
    if (o.mv) {
      const v = o.cat ? 34 : 24;
      if (moveBy(o, Math.cos(o.a) * v * dt, Math.sin(o.a) * v * dt, 4)) o.t = 0;
      o.an += dt * 3;
    }
    if (!o.cat && o.barkT < -7 && dist(o.x, o.y, G.p.x, G.p.y) < 46) {
      o.bark = R.pick(B);
      o.barkT = 3.4;
    }
  }
}

let last = 0,
  tt = 0;
function frame(now) {
  requestAnimationFrame(frame);
  const dt = Math.min(0.05, (now - last) / 1000 || 0.016);
  last = now;
  if (G.mode === 'title') {
    tt += dt;
    titleFrame();
    return;
  }
  advance(dt);
}
/** テストからも呼べるよう、時間を進める処理を分けてある */
function advance(dt) {
  if (G.mode !== 'play') return;
  if (!G.lock) {
    let d = dt;
    if (G.hitstop > 0) {
      G.hitstop -= dt;
      d = 0;
    } else if (G.slow > 0) {
      G.slow -= dt;
      d = dt * 0.3;
    }
    const n = Math.max(1, Math.ceil(d / 0.0171));
    for (let i = 0; i < n && d; i++) {
      step(d / n);
      if (i === 0) input.endFrame();
      if (G.lock) break;
    }
  } else input.endFrame();
  render(dt);
  updateHud(dt);
  updateTouch();
}
let tc, tctx;
function titleFrame() {
  if (!tc) {
    tc = document.createElement('canvas');
    tctx = tc.getContext('2d');
  }
  if (tc.width !== cam.vw || tc.height !== cam.vh) {
    tc.width = cam.vw;
    tc.height = cam.vh;
  }
  drawTitle(tctx, tc.width, tc.height, tt);
  const c = canvas.getContext('2d', { alpha: false });
  c.imageSmoothingEnabled = false;
  c.drawImage(tc, 0, 0, tc.width * cam.scale, tc.height * cam.scale);
}

/** 画面の枠に使う真鍮のフレームを描いて CSS に渡す */
function frames() {
  const mk = (r, bg) => {
    const p = new Px(24, 24);
    p.rect(0, 0, 24, 24, INK);
    p.rect(1, 1, 22, 22, r[2]);
    p.rect(1, 1, 22, 1, r[4]);
    p.rect(1, 1, 1, 22, r[3]);
    p.rect(1, 22, 22, 1, r[1]);
    p.rect(22, 1, 1, 22, r[1]);
    p.rect(3, 3, 18, 18, INK);
    p.rect(4, 4, 16, 16, bg);
    for (const [x, y] of [
      [1, 1],
      [18, 1],
      [1, 18],
      [18, 18],
    ]) {
      p.rect(x, y, 5, 5, r[3]);
      p.rect(x + 1, y + 1, 3, 3, r[1]);
      p.set(x + 2, y + 2, r[4]);
    }
    return p.canvas().toDataURL();
  };
  const st = document.documentElement.style;
  st.setProperty('--frame', `url(${mk(C.brass, '#1a141d')})`);
  st.setProperty('--frame2', `url(${mk(C.iron, '#17131c')})`);
}

function boot() {
  loadConfig();
  frames();
  initRender(canvas);
  initTip();
  initPanels();
  initHud({ open });
  initInput(canvas, (code) => {
    initAudio();
    return panelKey(code);
  });
  initTouch(canvas, use);
  addEventListener('pointerdown', initAudio);
  document.addEventListener('visibilitychange', () => {
    suspendAudio(document.hidden);
    if (document.hidden) save();
  });
  addEventListener('pagehide', save);
  const s = loadSave();
  music('town');
  showTitle({ save: s, onNew: startNew, onContinue: () => startSaved(s) });
  requestAnimationFrame(frame);
  if (location.hostname === 'localhost')
    globalThis.__poe = {
      G,
      hooks,
      step,
      advance,
      render,
      input,
      cam,
      startNew,
      startSaved,
      setup,
      begin,
      newPlayer,
      open,
      close,
      teleport,
      save,
      use,
      updatePacks,
      addItem,
    };
  if ('serviceWorker' in navigator && location.protocol === 'https:') navigator.serviceWorker.register('./sw.js').catch(() => {});
}
const fonts = document.fonts
  ? Promise.race([document.fonts.load('16px "DotGothic16"', 'あ蒸'), new Promise((r) => setTimeout(r, 2500))])
  : Promise.resolve();
fonts.then(boot, boot);
