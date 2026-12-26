// 常時表示：圧力計（ライフ・蒸気圧）、スキル欄、目標、ミニマップ、通知
import { h, $, img, bindTip, skillCard } from './dom.js';
import { G } from '../game/state.js';
import { Px } from '../art/px.js';
import { C } from '../art/palette.js';
import { SKILLS } from '../data/skills.js';
import { QUESTS } from '../data/story.js';
import { xpNeed, MAX_LV } from '../data/monsters.js';
import { canCast } from '../game/skills.js';
import { ALL_GOODS, CATALYSTS, CORES } from '../data/items.js';
import { itemName } from '../game/items.js';
import { drawMini, redrawMap } from './map.js';
import { input } from '../core/input.js';
import { useFlask } from '../game/player.js';
import { TAU } from '../core/util.js';

const OR = 34,
  OS = OR * 2 + 12;
let orbs = [],
  els = {},
  ui;
function rim() {
  const p = new Px(OS, OS),
    c = OS / 2;
  p.gear(c, c, OR + 5, 22, C.brass, 0, { hole: 0.84 });
  p.ell(c, c, OR + 2, OR + 2, C.brass[1]);
  p.ell(c, c, OR + 1, OR + 1, C.brass[3]);
  p.ell(c, c, OR - 1, OR - 1, C.brass[0]);
  p.ell(c, c, OR - 2.5, OR - 2.5, null);
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * TAU + 0.2;
    p.rect(c + Math.cos(a) * (OR + 0.2) - 1, c + Math.sin(a) * (OR + 0.2) - 1, 2, 2, C.brass[4]);
  }
  return p.outline().canvas();
}
function liquid(r) {
  const p = new Px(OS, OS),
    c = OS / 2;
  p.ball(c, c, OR - 1, OR - 1, r, { d: 1, lx: -0.35, ly: -0.5 });
  return p.canvas();
}
function makeOrb(cls, r) {
  const cv = h('canvas', { width: OS, height: OS }),
    num = h('div.num');
  const el = h('div.orb.' + cls, cv, num);
  return { el, cv, num, liq: liquid(r), rim: rim(), v: 1 };
}
function drawOrb(o, val, max, t, dark) {
  const c = o.cv.getContext('2d'),
    k = Math.max(0, Math.min(1, val / max));
  o.v += (k - o.v) * 0.14;
  c.clearRect(0, 0, OS, OS);
  c.fillStyle = dark;
  c.beginPath();
  c.arc(OS / 2, OS / 2, OR - 1, 0, 7);
  c.fill();
  const top = OS / 2 + OR - 2 - o.v * (OR * 2 - 4);
  for (let x = 7; x < OS - 7; x++) {
    const y = Math.round(top + Math.sin(x * 0.22 + t * 3) * 1.2 + Math.sin(x * 0.11 - t * 2) * 0.9);
    if (y < OS) c.drawImage(o.liq, x, y, 1, OS - y, x, y, 1, OS - y);
  }
  c.fillStyle = 'rgba(255,255,255,.2)';
  c.fillRect(20, 15, 12, 2);
  c.fillRect(16, 17, 8, 3);
  c.fillRect(14, 21, 4, 5);
  c.drawImage(o.rim, 0, 0);
  const s = `${Math.ceil(val)}/${max}`;
  if (o.num.textContent !== s) o.num.textContent = s;
}
export function initHud(actions) {
  ui = $('#hud');
  ui.replaceChildren();
  orbs = [makeOrb('life', C.red.concat('#ffb090').slice(1)), makeOrb('sp', C.aether)];
  const KEY = ['右', 'Q', 'E', 'R'];
  els.slots = [0, 1, 2, 3].map((i) => {
    const b = h('div.slot', h('div.cool'), h('span.key', KEY[i]));
    b.addEventListener('click', () => {
      if (!input.touch) actions.open('skills');
    });
    bindTip(
      b,
      () =>
        G.p.slots[i]
          ? skillCard(G.p.slots[i], { hint: 'クリックでスキル画面を開く' })
          : h('div.tipcard', h('div.tstats', '空きスロット。スキル画面で割り当てる')),
      [],
    );
    return b;
  });
  els.flasks = [0, 1].map((i) => {
    const b = h('div.flask', img(i ? 'spFlask' : 'lifeFlask'), h('div.pips', h('i'), h('i'), h('i')), h('span.key', i + 1));
    b.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      useFlask(i);
    });
    return b;
  });
  els.xp = h('i');
  els.lv = h('span.lv');
  els.pts = h('button.ptsbtn', { onclick: () => actions.open('tree') });
  els.quest = h('div.quest');
  els.mini = h('canvas', { width: 132, height: 132 });
  els.gold = h('span');
  els.clock = h('span.clock');
  els.boss = h('div.bossbar', h('div.bname'), h('div.btrack', h('i'), h('b')), h('div.btitle'));
  els.toasts = h('div.toasts');
  els.banner = h('div.banner');
  els.buffs = h('div.buffs');
  els.gain = h('div.gains');
  const M = [
    ['inv', '持ち物', 'I'],
    ['skills', 'スキル', 'K'],
    ['tree', '星盤', 'P'],
    ['journal', '手帳', 'J'],
    ['map', '地図', 'M'],
    ['pause', '設定', 'Esc'],
  ];
  els.menu = h(
    'div.menu',
    M.map(([id, n, k]) => h('button', { onclick: () => actions.open(id), title: `${n} (${k})` }, h('span', n), h('em', k))),
  );
  ui.append(
    h(
      'div.bottom',
      orbs[0].el,
      h('div.mid', els.buffs, h('div.bar', els.flasks[0], els.flasks[1], h('div.gap'), els.slots), h('div.xp', els.xp, els.lv)),
      orbs[1].el,
    ),
    h(
      'div.topright',
      h('div.mini', { onclick: () => actions.open('map') }, els.mini),
      h('div.goldline', img('gold', 'mini'), els.gold, els.clock),
      els.quest,
    ),
    els.menu,
    els.boss,
    els.toasts,
    els.banner,
    els.gain,
    els.pts,
  );
}
let slowT = 0;
export function updateHud(dt) {
  const p = G.p,
    s = p.S;
  drawOrb(orbs[0], p.hp, s.life, G.time, '#1c0a12');
  drawOrb(orbs[1], p.sp, s.sp, G.time, '#07141d');
  orbs[0].el.classList.toggle('low', p.hp < s.life * 0.3 && !p.dead);
  for (let i = 0; i < 4; i++) {
    const id = p.slots[i],
      b = els.slots[i];
    if (b._id !== id) {
      b._id = id;
      b.querySelector('img')?.remove();
      if (id) b.prepend(img(SKILLS[id].icon));
    }
    if (!id) continue;
    const cd = p.cds[id] > 0 ? p.cds[id] / (p.cdMax[id] || 1) : 0;
    b.firstElementChild.nextElementSibling.style.height = cd * 100 + '%';
    b.classList.toggle('no', !cd && !!canCast(id));
  }
  p.flask.forEach((f, i) => {
    const n = Math.floor(f.c / 20);
    if (els.flasks[i]._n !== n) {
      els.flasks[i]._n = n;
      els.flasks[i].querySelectorAll('.pips i').forEach((e, j) => e.classList.toggle('on', j < n));
      els.flasks[i].classList.toggle('no', n === 0);
    }
  });
  els.xp.style.width = (p.lv >= MAX_LV ? 100 : (p.xp / xpNeed(p.lv)) * 100) + '%';
  const b = G.boss;
  els.boss.classList.toggle('on', !!(b && b.awake));
  if (b && b.awake) {
    els.boss.querySelector('i').style.width = Math.max(0, (b.hp / b.maxhp) * 100) + '%';
    els.boss.querySelector('b').style.width = Math.min(100, b.stun) + '%';
  }
  if ((slowT -= dt) > 0) return;
  slowT = 0.12;
  drawMini(els.mini);
  els.gold.textContent = G.gold;
  const t = Math.floor(G.clock * 24 * 6) / 6;
  els.clock.textContent = `${String(Math.floor(t)).padStart(2, '0')}:${String(Math.round((t % 1) * 60)).padStart(2, '0')}`;
  els.lv.textContent = `Lv ${p.lv}`;
  els.pts.style.display = p.pts > 0 && G.region <= 1 && !G.lock ? 'block' : 'none';
  els.pts.textContent = `星盤ポイントが ${p.pts} あります`;
  if (b && b.awake && els.boss._n !== b.name) {
    els.boss._n = b.name;
    els.boss.querySelector('.bname').textContent = b.name;
  }
  const bf = [];
  if (p.buff.overdrive > 0) bf.push(['過給', '#ff9433', p.buff.overdrive]);
  if (p.smoke > 0) bf.push(['黒煙', '#a59cae', p.smoke]);
  if (p.burn > 0) bf.push(['炎上', '#ff6a3a']);
  if (p.slow > 0) bf.push(['鈍足', '#8fdcff']);
  if (s.eff.has('overpressure') && p.sp >= s.sp * 0.8) bf.push(['過圧', '#74e2ea']);
  if (s.eff.has('vow') && p.vowT > 0) bf.push(['約束 再装填', '#807066', p.vowT]);
  const key = bf.map((x) => x[0] + Math.ceil(x[2] || 0)).join();
  if (els.buffs._k !== key) {
    els.buffs._k = key;
    els.buffs.replaceChildren(
      ...bf.map(([n, c, v]) => h('span', { style: { color: c, borderColor: c } }, n + (v ? ` ${Math.ceil(v)}` : ''))),
    );
  }
}
export function refreshQuests() {
  const rows = [];
  for (const id in QUESTS) {
    const q = QUESTS[id],
      n = G.q[id],
      st = q.steps[n];
    if (!st || (id !== 'main' && n === q.steps.length - 1)) continue;
    const t = typeof st.t === 'function' ? st.t(G.q, G) : st.t;
    rows.push(h('div.q' + (q.main ? '.main' : ''), h('b', q.name), h('p', t)));
  }
  els.quest.replaceChildren(...rows);
}
export function toast(s) {
  const e = h('div', s);
  els.toasts.append(e);
  while (els.toasts.children.length > 4) els.toasts.firstChild.remove();
  setTimeout(() => e.remove(), 4200);
}
export function banner(a, b, cls = '') {
  const e = h('div.bn.b-' + (cls || 'x'), h('b', a), b ? h('span', b) : null);
  els.banner.replaceChildren(e);
  setTimeout(() => e.remove(), 3800);
}
export function gained(o) {
  const it = o.item,
    rar = it ? it.r : CORES[o.good] ? 'c' : CATALYSTS[o.good] ? 'k' : 'm';
  const old = !it && [...els.gain.children].find((e) => e._g === o.good && e.isConnected);
  if (old) {
    old._n += o.n;
    old.lastChild.textContent = `${ALL_GOODS[o.good].name} ×${old._n}`;
    clearTimeout(old._t);
    old._t = setTimeout(() => old.remove(), 2600);
    return;
  }
  const e = h(
    'div.g' + rar,
    img(it ? it.base + (it.uq ? '!u' : '') : o.good, 'mini'),
    h('span', it ? itemName(it) : `${ALL_GOODS[o.good].name} ×${o.n}`),
  );
  e._g = o.good;
  e._n = o.n;
  e._t = setTimeout(() => e.remove(), it ? 3600 : 2600);
  els.gain.append(e);
  while (els.gain.children.length > 7) els.gain.firstChild.remove();
}
export { redrawMap };
