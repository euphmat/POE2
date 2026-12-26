// 開閉する画面：持ち物、スキル、星盤、鍛冶、店、倉庫、手帳、地図、設定、会話
import { h, $, img, itemIcon, itemCard, goodCard, skillCard, bindTip, hideTip, showTip, compareCards, sellPrice } from './dom.js';
import { G, hooks, addGood, pay, canPay } from '../game/state.js';
import { SLOTS, slotOf, BASE, MATS, CATALYSTS, CORES, ALL_GOODS, UNIQUES } from '../data/items.js';
import { RECIPES, UNIQUE_RECIPES, INFUSIONS, FLASK_LEVELS } from '../data/craft.js';
import { SKILLS, SUPPORTS, supportFits, ORIGINS } from '../data/skills.js';
import { NODES, NODE, canAllocate, canRefund, ARM_NAMES } from '../data/passives.js';
import { statLine, EFFECTS } from '../data/stats.js';
import { QUESTS, JOURNALS, NPCS } from '../data/story.js';
import { makeItem, randomItem, itemName, typeOf, randomBase } from '../game/items.js';
import { applyCatalyst, infuse, salvage, forge, tierCost } from '../game/craft.js';
import { refreshStats, drop } from '../game/combat.js';
import { addItem, startRecall } from '../game/player.js';
import { QUEST_ACTS, WP_NAMES, travel, teleport } from '../game/quests.js';
import { damageTakenFactor } from '../game/stats.js';
import { sfx, setVolumes } from '../core/audio.js';
import { config, saveConfig } from '../core/save.js';
import { input } from '../core/input.js';
import { portrait, LOOKS, PORTRAIT_EXTRA } from '../art/actors.js';
import { bigMap } from './map.js';
import { refreshQuests, gained } from './hud.js';
import { R } from '../core/util.js';

let cur = null,
  arg = null,
  root,
  sel = null,
  tab = {};
export function initPanels() {
  root = $('#panel');
  root.addEventListener('pointerdown', (e) => {
    if (e.target === root) close();
  });
}
export function open(id, a) {
  if (G.mode !== 'play') return;
  if (cur === id && a === undefined) return close();
  closeDialog();
  cur = id;
  arg = a;
  sel = null;
  G.lock = true;
  input.clear();
  sfx('open');
  redraw();
}
export function close() {
  if (!cur) return;
  cur = null;
  G.lock = !!dlg;
  root.className = '';
  root.replaceChildren();
  hideTip();
  sfx('click');
  input.clear();
  hooks.save();
}
export function redraw() {
  if (!cur) return;
  hideTip();
  const sc = [...root.querySelectorAll('[data-scroll]')].map((e) => e.scrollTop);
  const v = VIEWS[cur](arg);
  root.className = 'on p-' + cur;
  root.replaceChildren(
    h(
      'div.win',
      { style: v.w ? { width: `min(${v.w}px, 96vw)` } : {} },
      h('div.head', h('h2', v.title), v.sub ? h('span.sub', v.sub) : null, h('button.x', { onclick: close, 'aria-label': '閉じる' }, '×')),
      h('div.body', v.body),
    ),
  );
  [...root.querySelectorAll('[data-scroll]')].forEach((e, i) => {
    e.scrollTop = sc[i] || 0;
  });
  v.after?.();
}
const dirty = () => {
  refreshStats();
  refreshQuests();
  redraw();
};
const err = (m) => {
  sfx('err');
  hooks.toast(m);
};

// ---- 共通：持ち物の格子 --------------------------------------------------------
function cell(it, acts, hint, o = {}) {
  const c = h('div.cell' + (it ? '.r' + it.r : '') + (o.sel ? '.sel' : ''));
  if (!it) {
    if (o.ph) c.append(h('span.ph', o.ph));
    return c;
  }
  c.append(itemIcon(it));
  if (it.q) c.append(h('em', '+' + it.q));
  bindTip(c, () => compareCards(it, { hint, price: o.price }), acts);
  return c;
}
function bagGrid(actsOf, hint, o = {}) {
  const p = G.p;
  return h(
    'div.bag',
    p.bag.map((it, i) => cell(it, it ? actsOf(it, i) : [], hint, { sel: sel && it === sel, price: o.price && it ? sellPrice(it) : 0 })),
  );
}
function goodsRow(list, acts) {
  return h(
    'div.goods',
    list.filter((k) => G.goods[k] > 0).map((k) => bindTip(h('div.good', img(k), h('em', G.goods[k])), () => goodCard(k), acts?.(k) || [])),
  );
}
function sortBag() {
  const p = G.p,
    l = p.bag.filter(Boolean).sort((a, b) => b.r - a.r || typeOf(a).localeCompare(typeOf(b)));
  p.bag = [...l, ...Array(p.bag.length - l.length).fill(null)];
  sfx('equip');
  redraw();
}
export function equip(it, i, want) {
  const p = G.p,
    ss = slotOf(typeOf(it));
  if (BASE[it.base].lvl > p.lv + 1) return err(`レベル ${BASE[it.base].lvl - 1} から装備できる`);
  const s = want || ss.find((x) => !p.eq[x]) || ss[0],
    old = p.eq[s];
  p.eq[s] = it;
  p.bag[i] = old || null;
  sfx('equip');
  p.ammo = 6;
  p.reload = 0;
  dirty();
}
function unequip(s) {
  const p = G.p;
  if (!p.eq[s]) return;
  if (!addItem(p.eq[s])) return err('持ち物がいっぱい');
  p.eq[s] = null;
  sfx('equip');
  dirty();
}
function toss(i) {
  const p = G.p,
    it = p.bag[i];
  p.bag[i] = null;
  drop(p.x, p.y, { kind: 'item', item: it });
  G.drops[G.drops.length - 1].tossed = true;
  redraw();
}
function statSheet() {
  const s = G.p.S,
    p = G.p,
    r = (v) => Math.round(v),
    row = (a, b, c) => h('div', h('span', a), h('b' + (c ? '.' + c : ''), b));
  return h(
    'div.sheet',
    row('通常攻撃 DPS', s.dps.toFixed(1)),
    row('ライフ', `${r(p.hp)} / ${s.life}`),
    row('蒸気圧', `${r(p.sp)} / ${s.sp}`),
    row('装甲', `${s.armour}（物理 -${r((1 - damageTakenFactor(s.armour, 12 + p.lv * 3)) * 100)}%）`),
    row('回避率', s.evade + '%'),
    row('クリティカル', `${s.crit}% / ${r(s.critMul * 100)}%`),
    row('攻撃速度', `${r(s.aspd * 100)}%`),
    row('移動速度', `${r((s.move / 82) * 100)}%`),
    row('スキルLv', s.skillLv),
    h('div.res', h('i.f', '火 ' + s.res.fire), h('i.c', '冷 ' + s.res.cold), h('i.l', '雷 ' + s.res.light), h('i.a', '腐 ' + s.res.acid)),
    [...s.eff].map((e) => h('p.eff', EFFECTS[e])),
  );
}

// ---- 各画面 --------------------------------------------------------------------
const VIEWS = {
  inv() {
    const p = G.p,
      sl = (s) => {
        const it = p.eq[s];
        const c = cell(it, [{ label: '外す', fn: () => unequip(s) }], 'クリックで外す', { ph: SLOTS[s] });
        c.classList.add('eq', 'e-' + s);
        return c;
      };
    return {
      title: '持ち物',
      w: 860,
      sub: `${ORIGINS[p.origin].name}　Lv ${p.lv}`,
      body: h(
        'div.cols',
        h('div.left', h('div.doll', Object.keys(SLOTS).map(sl)), statSheet()),
        h(
          'div.right',
          h(
            'div.rowhead',
            h('span', `装備 ${p.bag.filter(Boolean).length}/${p.bag.length}`),
            h('button.btn.sm', { onclick: sortBag }, '整理'),
          ),
          bagGrid(
            (it, i) => [
              { label: '装備する', fn: () => equip(it, i) },
              { label: '捨てる', fn: () => toss(i) },
            ],
            input.touch ? '' : 'クリックで装備　右クリックで捨てる',
          ),
          h('div.rowhead', h('span', '素材')),
          goodsRow(Object.keys(MATS)),
          h('div.rowhead', h('span', '触媒と核'), h('small', '鍛冶師ドグマの製作台で使う')),
          goodsRow([...Object.keys(CATALYSTS), ...Object.keys(CORES)]),
        ),
      ),
    };
  },
  skills() {
    const p = G.p,
      KEY = ['右クリック', 'Q', 'E', 'R'];
    sel = p.skills.includes(sel) ? sel : p.skills[0];
    const id = sel,
      so = (p.sockets[id] ||= [null, null]);
    const used = (g) =>
      Object.values(p.sockets)
        .flat()
        .filter((x) => x === g).length;
    const slots = h(
      'div.slotrow',
      [0, 1, 2, 3].map((i) =>
        h(
          'button.slotbtn' + (p.slots[i] === id ? '.sel' : ''),
          {
            onclick: () => {
              const o = p.slots.indexOf(id);
              if (o === i) p.slots[i] = null;
              else {
                if (o >= 0) p.slots[o] = p.slots[i];
                p.slots[i] = id;
              }
              sfx('equip');
              redraw();
            },
          },
          p.slots[i] ? img(SKILLS[p.slots[i]].icon) : h('span.empty', '空'),
          h('em', input.touch ? `スロット${i + 1}` : KEY[i]),
        ),
      ),
    );
    const sockets = h(
      'div.sockets',
      [0, 1].map((i) => {
        const g = so[i];
        return h(
          'div.socket',
          g
            ? bindTip(
                h('div.sk', img(SUPPORTS[g].icon), h('span', SUPPORTS[g].name)),
                () =>
                  h('div.tipcard', h('div.tname', SUPPORTS[g].name), h('div.tstats', SUPPORTS[g].desc), h('div.hint', 'クリックで外す')),
                [
                  {
                    label: '外す',
                    fn: () => {
                      so[i] = null;
                      sfx('equip');
                      redraw();
                    },
                  },
                ],
              )
            : h('div.sk.none', '空きソケット'),
        );
      }),
    );
    const gears = h(
      'div.gearlist',
      Object.keys(p.gears).length
        ? Object.keys(p.gears).map((g) => {
            const free = p.gears[g] - used(g),
              fit = supportFits(g, id);
            return bindTip(
              h('div.gearitem' + (free > 0 && fit ? '' : '.off'), img(SUPPORTS[g].icon), h('span', SUPPORTS[g].name), h('em', `×${free}`)),
              () =>
                h(
                  'div.tipcard',
                  h('div.tname', SUPPORTS[g].name),
                  h('div.tstats', SUPPORTS[g].desc),
                  h('div.hint', fit ? 'クリックで噛み合わせる' : 'このスキルには噛み合わない'),
                ),
              [
                {
                  label: '噛み合わせる',
                  fn: () => {
                    if (!fit) return err('このスキルには噛み合わない');
                    if (free <= 0) return err('余っている歯車がない');
                    if (so.includes(g)) return err('同じ歯車は1つまで');
                    const e = so.indexOf(null);
                    if (e < 0) return err('ソケットに空きがない');
                    so[e] = g;
                    sfx('equip');
                    redraw();
                  },
                },
              ],
            );
          })
        : h('p.dim', '補助歯車をまだ持っていない。敵や箱から出る「未刻印の補助歯車」を刻むと手に入る。'),
    );
    const cut = (good, label, list, add) =>
      G.goods[good] > 0
        ? h(
            'div.cut',
            h('div.rowhead', img(good, 'mini'), h('span', `${label} ×${G.goods[good]}　ひとつ選んで刻む`)),
            h(
              'div.cutlist',
              list.map((x) => {
                const d = good === 'skillCore' ? SKILLS[x] : SUPPORTS[x];
                return bindTip(
                  h('div.cutitem', img(d.icon), h('span', d.name)),
                  () =>
                    good === 'skillCore'
                      ? skillCard(x, { hint: 'クリックで刻む' })
                      : h('div.tipcard', h('div.tname', d.name), h('div.tstats', d.desc), h('div.hint', 'クリックで刻む')),
                  [
                    {
                      label: '刻む',
                      fn: () => {
                        G.goods[good]--;
                        add(x);
                        sfx('level');
                        hooks.toast(`${d.name} を刻んだ`);
                        redraw();
                      },
                    },
                  ],
                );
              }),
            ),
          )
        : null;
    return {
      title: 'スキル',
      w: 900,
      body: h(
        'div.cols',
        h(
          'div.left',
          { 'data-scroll': 1 },
          h('div.rowhead', h('span', '機関核')),
          h(
            'div.sklist',
            p.skills.map((s) =>
              bindTip(
                h(
                  'div.skitem' + (s === id ? '.sel' : ''),
                  img(SKILLS[s].icon),
                  h('span', SKILLS[s].name),
                  p.slots.includes(s) ? h('em', input.touch ? p.slots.indexOf(s) + 1 : KEY[p.slots.indexOf(s)].slice(0, 1)) : null,
                ),
                () => skillCard(s),
                [
                  {
                    label: '選ぶ',
                    fn: () => {
                      sel = s;
                      sfx('click');
                      redraw();
                    },
                  },
                ],
              ),
            ),
          ),
          cut(
            'skillCore',
            '未刻印の機関核',
            Object.keys(SKILLS).filter((x) => !p.skills.includes(x)),
            (x) => {
              p.skills.push(x);
              sel = x;
              const e = p.slots.indexOf(null);
              if (e >= 0) p.slots[e] = x;
            },
          ),
        ),
        h(
          'div.right',
          { 'data-scroll': 1 },
          skillCard(id),
          h('div.rowhead', h('span', '割り当て')),
          slots,
          h('div.rowhead', h('span', '補助歯車（1スキルに2つまで）')),
          sockets,
          gears,
          cut('gearCore', '未刻印の補助歯車', Object.keys(SUPPORTS), (x) => {
            p.gears[x] = (p.gears[x] || 0) + 1;
          }),
        ),
      ),
    };
  },
  tree() {
    const p = G.p,
      cv = h('canvas.tree');
    let pin = null;
    const size = () => Math.min(innerWidth * 0.94 - 40, innerHeight * 0.92 - 130, 700);
    const draw = (hov) => {
      const S = size(),
        d = Math.min(2, devicePixelRatio || 1);
      cv.width = cv.height = S * d;
      cv.style.width = cv.style.height = S + 'px';
      const c = cv.getContext('2d'),
        k = (S * d) / 660,
        X = (n) => (S * d) / 2 + n.x * k,
        Y = (n) => (S * d) / 2 + n.y * k;
      c.imageSmoothingEnabled = false;
      c.fillStyle = '#15101a';
      c.fillRect(0, 0, cv.width, cv.height);
      c.strokeStyle = '#2c2430';
      c.lineWidth = 2 * k;
      for (const r of [62, 152, 246, 300]) {
        c.beginPath();
        c.arc((S * d) / 2, (S * d) / 2, r * k, 0, 7);
        c.stroke();
      }
      for (let i = 0; i < 60; i++) {
        const a = (i / 60) * Math.PI * 2,
          q = i % 5 ? 312 : 306;
        c.beginPath();
        c.moveTo((S * d) / 2 + Math.cos(a) * q * k, (S * d) / 2 + Math.sin(a) * q * k);
        c.lineTo((S * d) / 2 + Math.cos(a) * 320 * k, (S * d) / 2 + Math.sin(a) * 320 * k);
        c.stroke();
      }
      for (const n of NODES)
        for (const l of n.links) {
          if (l < n.id) continue;
          const m = NODE[l],
            on = p.nodes.includes(n.id) && p.nodes.includes(l),
            can = p.nodes.includes(n.id) || p.nodes.includes(l);
          c.strokeStyle = on ? '#f8dd85' : can ? '#7a5a34' : '#3a2f38';
          c.lineWidth = (on ? 4 : 2.4) * k;
          c.beginPath();
          c.moveTo(X(n), Y(n));
          c.lineTo(X(m), Y(m));
          c.stroke();
        }
      const COL = ['#cf7440', '#5479a4', '#db501c', '#9a62b4'];
      for (const n of NODES) {
        const on = p.nodes.includes(n.id),
          can = !on && canAllocate(p.nodes, n.id),
          r = { core: 20, small: 10, notable: 15, keystone: 20 }[n.kind] * k,
          x = X(n),
          y = Y(n),
          teeth = n.kind === 'small' ? 8 : 12;
        c.save();
        c.translate(x, y);
        c.rotate(on ? G.time * 0.1 * (n.arm % 2 ? 1 : -1) : 0.2);
        c.fillStyle = '#0b080f';
        gearPath(c, r + 3 * k, teeth);
        c.fill();
        c.fillStyle = on ? '#f8dd85' : can ? '#a87328' : '#4b4048';
        gearPath(c, r, teeth);
        c.fill();
        c.fillStyle = on ? (n.arm < 0 ? '#db501c' : COL[n.arm]) : '#1d1722';
        c.beginPath();
        c.arc(0, 0, r * 0.62, 0, 7);
        c.fill();
        if (n.kind === 'keystone') {
          c.strokeStyle = on ? '#fff' : '#a59cae';
          c.lineWidth = 1.6 * k;
          c.strokeRect(-r * 0.26, -r * 0.26, r * 0.52, r * 0.52);
        }
        if (n === hov) {
          c.strokeStyle = '#fff';
          c.lineWidth = 2 * k;
          c.beginPath();
          c.arc(0, 0, r + 4 * k, 0, 7);
          c.stroke();
        }
        c.restore();
      }
      c.font = `${20 * k}px "DotGothic16"`;
      c.textAlign = 'center';
      [
        [-216, -270],
        [216, -270],
        [216, 284],
        [-216, 284],
      ].forEach(([x, y], i) => {
        c.fillStyle = COL[i];
        c.fillText(ARM_NAMES[i], (S * d) / 2 + x * k, (S * d) / 2 + y * k);
      });
    };
    const at = (e) => {
      const b = cv.getBoundingClientRect(),
        k = b.width / 660,
        x = (e.clientX - b.left - b.width / 2) / k,
        y = (e.clientY - b.top - b.height / 2) / k;
      return NODES.find((n) => Math.hypot(n.x - x, n.y - y) < (n.kind === 'small' ? 15 : 22));
    };
    const card = (n) => {
      const on = p.nodes.includes(n.id),
        cost = 8 + p.lv * 3;
      return h(
        'div.tipcard' + (n.kind === 'keystone' ? '.r3' : n.kind === 'notable' ? '.r2' : ''),
        h('div.tname', n.name),
        h('div.ttype', { core: 'すべてはここから始まる', small: '', notable: '要点', keystone: '要石：大きな利点と代償' }[n.kind]),
        h(
          'div.tmods',
          Object.entries(n.st).map(([a, b]) => h('div', statLine(a, b))),
          n.eff ? h('div.eff', EFFECTS[n.eff]) : null,
        ),
        n.kind === 'core'
          ? null
          : h(
              'div.hint',
              on
                ? `右クリックで外す（${cost} ボルト）`
                : canAllocate(p.nodes, n.id)
                  ? p.pts > 0
                    ? 'クリックで習得'
                    : 'ポイントが足りない'
                  : '繋がっていない',
            ),
      );
    };
    const take = (n) => {
      if (p.pts <= 0 || !canAllocate(p.nodes, n.id)) return sfx('err');
      p.pts--;
      p.nodes.push(n.id);
      sfx(n.kind === 'small' ? 'equip' : 'level');
      dirty();
    };
    const back = (n) => {
      const cost = 8 + p.lv * 3;
      if (!canRefund(p.nodes, n.id)) return err('先に外側を外す必要がある');
      if (G.gold < cost) return err('ボルトが足りない');
      G.gold -= cost;
      p.nodes = p.nodes.filter((x) => x !== n.id);
      p.pts++;
      sfx('click');
      dirty();
    };
    cv.addEventListener('pointermove', (e) => {
      if (e.pointerType === 'touch') return;
      const n = at(e);
      draw(n);
      if (n) showTip(e.clientX, e.clientY, card(n));
      else hideTip();
    });
    cv.addEventListener('pointerleave', () => {
      if (!pin) hideTip();
    });
    cv.addEventListener('click', (e) => {
      const n = at(e);
      if (!n) return hideTip();
      if (e.pointerType === 'touch') {
        const on = p.nodes.includes(n.id);
        pin = n;
        draw(n);
        const c = card(n);
        showTip(
          e.clientX,
          e.clientY,
          c,
          h(
            'div.tipbtns',
            n.kind === 'core'
              ? null
              : h(
                  'button.btn',
                  {
                    onclick: () => {
                      hideTip();
                      on ? back(n) : take(n);
                    },
                  },
                  on ? '外す' : '習得する',
                ),
          ),
        );
        $('#tip').style.pointerEvents = 'auto';
        return;
      }
      if (!p.nodes.includes(n.id)) take(n);
    });
    cv.addEventListener('contextmenu', (e) => {
      e.preventDefault();
      const n = at(e);
      if (n && p.nodes.includes(n.id) && n.kind !== 'core') back(n);
    });
    return {
      title: '星盤',
      sub: `残りポイント ${p.pts}`,
      body: h('div.treewrap', cv, h('p.dim', 'レベルが上がるごとに1ポイント。中心の心機から、繋がった歯車を噛み合わせていく。')),
      after: () => draw(),
    };
  },
  craft() {
    const p = G.p,
      t = (tab.craft ||= 'make'),
      tabs = h(
        'div.tabs',
        [
          ['make', '製作'],
          ['mod', '改造と注入'],
          ['break', '分解'],
        ].map(([k, n]) =>
          h(
            'button' + (t === k ? '.on' : ''),
            {
              onclick: () => {
                tab.craft = k;
                sel = null;
                sfx('click');
                redraw();
              },
            },
            n,
          ),
        ),
      );
    const costEl = (cost, gold) =>
      h(
        'div.cost',
        Object.entries(cost).map(([k, n]) =>
          h('span' + ((G.goods[k] || 0) >= n ? '' : '.lack'), { title: ALL_GOODS[k].name }, img(k, 'mini'), `${G.goods[k] || 0}/${n}`),
        ),
        gold ? h('span' + (G.gold >= gold ? '' : '.lack'), img('gold', 'mini'), gold) : null,
      );
    if (t === 'make') {
      const rows = RECIPES.map((r) => {
        let tier = 0;
        r.base.forEach((b, i) => {
          if (BASE[b].lvl <= p.lv + 1) tier = i;
        });
        if (r.base[0].startsWith('rg')) tier = Math.min(tier, tab.ring ?? tier);
        const b = BASE[r.base[tier]],
          cost = tierCost(r.cost, r.base[0].startsWith('rg') ? 0 : tier),
          gold = 6 + b.lvl * 5;
        return h(
          'div.recipe',
          bindTip(h('div.cell', img(b.id)), () =>
            itemCard(
              { base: b.id, r: 0, ilvl: Math.max(p.lv, b.lvl), q: 0, aff: [] },
              { hint: '出来上がりの品質と特性は、打ってみるまで分からない' },
            ),
          ),
          h('div.rinfo', h('b', b.name), h('small', r.name), costEl(cost, gold)),
          h(
            'button.btn' + (canPay(cost, gold) ? '' : '.dim'),
            {
              onclick: () => {
                if (!p.bag.includes(null)) return err('持ち物がいっぱい');
                if (!pay(cost, gold)) return err('素材が足りない');
                const it = forge(r.base, tier, p.lv + 1);
                addItem(it);
                sfx('forge');
                gained({ item: it });
                redraw();
                showResult(it);
              },
            },
            '打つ',
          ),
        );
      });
      const uq = UNIQUE_RECIPES.map((r) => {
        const u = UNIQUES[r.unique],
          known = G.flags[r.need];
        return h(
          'div.recipe.uq',
          h('div.cell.r3', known ? img(u.base + '!u') : h('span.ph', '？')),
          h(
            'div.rinfo',
            h('b', known ? u.name : '失われた設計図'),
            h('small', known ? 'ユニーク' : '断片が三つ、どこかに散らばっている'),
            known ? costEl(r.cost) : null,
          ),
          known
            ? h(
                'button.btn' + (canPay(r.cost) ? '' : '.dim'),
                {
                  onclick: () => {
                    if (!p.bag.includes(null)) return err('持ち物がいっぱい');
                    if (!pay(r.cost)) return err('素材が足りない');
                    const it = makeItem({ unique: r.unique, ilvl: p.lv + 1 });
                    addItem(it);
                    sfx('forge');
                    sfx('level');
                    gained({ item: it });
                    redraw();
                    showResult(it);
                  },
                },
                '打つ',
              )
            : null,
        );
      });
      return {
        title: 'ドグマの鍛冶場',
        w: 820,
        body: h(
          'div',
          tabs,
          h('p.dim', '素材から装備を打つ。レベルが上がると、より上位の型を打てる。8%でレア、32%でマジックに仕上がる。'),
          h('div.recipes', { 'data-scroll': 1 }, uq, rows),
        ),
      };
    }
    const all = [
      ...Object.entries(p.eq)
        .filter(([, it]) => it)
        .map(([s, it]) => ({ it, s })),
      ...p.bag.map((it, i) => ({ it, i })).filter((x) => x.it),
    ];
    if (t === 'mod') {
      const ref = all.find((x) => x.it === sel),
        it = ref?.it,
        set = (n) => {
          if (ref.s) p.eq[ref.s] = n;
          else p.bag[ref.i] = n;
          sel = n;
        };
      const act = (res, cost) => {
        if (res.err) return err(res.err);
        if (!pay(cost)) return err('素材が足りない');
        set(res.item);
        sfx('forge');
        hooks.toast(res.msg);
        dirty();
      };
      const cat = h(
        'div.catal',
        Object.keys(CATALYSTS).map((k) =>
          bindTip(
            h(
              'button.catbtn' + (G.goods[k] > 0 && it ? '' : '.off'),
              img(k),
              h('span', CATALYSTS[k].name),
              h('em', '×' + (G.goods[k] || 0)),
            ),
            () => goodCard(k, { hint: it ? 'クリックで使用' : '先に装備を選ぶ' }),
            [
              {
                label: '使う',
                fn: () => {
                  if (!it) return err('先に装備を選ぶ');
                  if (!G.goods[k]) return err('触媒が足りない');
                  act(applyCatalyst(k, it), { [k]: 1 });
                },
              },
            ],
          ),
        ),
      );
      const inf = h(
        'div.catal',
        Object.entries(INFUSIONS).map(([k, f]) =>
          bindTip(
            h(
              'button.catbtn.inf-' + f.tag + ((G.goods[k] || 0) >= f.n && it ? '' : '.off'),
              img(k),
              h('span', `${f.name}を注入`),
              h('em', `${G.goods[k] || 0}/${f.n}`),
            ),
            () =>
              h(
                'div.tipcard',
                h('div.tname', `${f.name}の注入`),
                h(
                  'div.tstats',
                  `${MATS[k].name} ${f.n}個で、${f.name}の特性を必ず付ける。武器なら追加ダメージ、防具と装身具なら耐性。空きが無ければ同じ側の特性と入れ替わる。`,
                ),
              ),
            [
              {
                label: '注入する',
                fn: () => {
                  if (!it) return err('先に装備を選ぶ');
                  act(infuse(k, it), { [k]: f.n });
                },
              },
            ],
          ),
        ),
      );
      return {
        title: 'ドグマの鍛冶場',
        w: 900,
        body: h(
          'div',
          tabs,
          h(
            'div.cols',
            h(
              'div.left',
              { 'data-scroll': 1 },
              h('div.rowhead', h('span', '装備中')),
              h(
                'div.bag.small',
                all
                  .filter((x) => x.s)
                  .map((x) =>
                    cell(
                      x.it,
                      [
                        {
                          label: '選ぶ',
                          fn: () => {
                            sel = x.it;
                            sfx('click');
                            redraw();
                          },
                        },
                      ],
                      '',
                      { sel: x.it === sel },
                    ),
                  ),
              ),
              h('div.rowhead', h('span', '持ち物')),
              bagGrid(
                (x) => [
                  {
                    label: '選ぶ',
                    fn: () => {
                      sel = x;
                      sfx('click');
                      redraw();
                    },
                  },
                ],
                '',
              ),
            ),
            h(
              'div.right',
              { 'data-scroll': 1 },
              it ? itemCard(it, { compare: false }) : h('p.dim.pick', '← 改造する装備を選ぶ'),
              h('div.rowhead', h('span', '触媒')),
              cat,
              h('div.rowhead', h('span', '素材注入'), h('small', '洞窟の素材で属性を狙って付ける')),
              inf,
            ),
          ),
        ),
      };
    }
    const brk = (it, i) => {
      const got = salvage(it, p.S.mats);
      p.bag[i] = null;
      for (const k in got) {
        addGood(k, got[k]);
        gained({ good: k, n: got[k] });
      }
      sfx('hit');
    };
    return {
      title: 'ドグマの鍛冶場',
      w: 720,
      body: h(
        'div',
        tabs,
        h('p.dim', '装備を素材に戻す。レアからは触媒、ユニークからは霊素結晶と黄金バルブが取れる。'),
        bagGrid(
          (it, i) => [
            {
              label: '分解する',
              fn: () => {
                if (it.r >= 2 && !confirm(`${itemName(it)} を分解しますか？`)) return;
                brk(it, i);
                redraw();
              },
            },
          ],
          'クリックで分解',
        ),
        h(
          'div.rowhead',
          h(
            'button.btn',
            {
              onclick: () => {
                let n = 0;
                p.bag.forEach((it, i) => {
                  if (it && it.r <= 1) {
                    brk(it, i);
                    n++;
                  }
                });
                hooks.toast(n ? `${n} 個を分解した` : '対象がない');
                redraw();
              },
            },
            'ノーマルとマジックをまとめて分解',
          ),
        ),
        goodsRow(Object.keys(MATS)),
      ),
    };
  },
  shop(who) {
    const p = G.p,
      st = stock(who),
      buy = (e) => {
        if (G.gold < e.price) return err('ボルトが足りない');
        if (e.item && !addItem(e.item)) return err('持ち物がいっぱい');
        G.gold -= e.price;
        if (e.good) {
          addGood(e.good, 1);
          if (--e.n <= 0) st.list.splice(st.list.indexOf(e), 1);
        } else st.list.splice(st.list.indexOf(e), 1);
        sfx('coin');
        dirty();
      };
    const sell = (it, i) => {
      if (it.r >= 3 && !confirm(`${itemName(it)} を売りますか？`)) return;
      const v = sellPrice(it);
      p.bag[i] = null;
      G.gold += v;
      st.list.push({ item: it, price: v, back: true });
      if (st.list.length > 34)
        st.list.splice(
          st.list.findIndex((x) => x.back),
          1,
        );
      sfx('coin');
      redraw();
    };
    return {
      title: `${NPCS[who].name}の店`,
      w: 860,
      sub: h('span', img('gold', 'mini'), ` ${G.gold}`),
      body: h(
        'div.cols',
        h(
          'div.left',
          { 'data-scroll': 1 },
          h('div.rowhead', h('span', '売り物')),
          h(
            'div.bag',
            st.list.filter((e) => !e.back).map((e) => shopCell(e, buy)),
          ),
          st.list.some((e) => e.back)
            ? [
                h('div.rowhead', h('span', '買い戻し')),
                h(
                  'div.bag',
                  st.list.filter((e) => e.back).map((e) => shopCell(e, buy)),
                ),
              ]
            : null,
          h('p.dim', '品揃えは時間が経つか、レベルが上がると入れ替わる。'),
        ),
        h(
          'div.right',
          h(
            'div.rowhead',
            h('span', '持ち物'),
            h(
              'button.btn.sm',
              {
                onclick: () => {
                  p.bag.forEach((it, i) => {
                    if (it && it.r === 0) {
                      G.gold += sellPrice(it);
                      p.bag[i] = null;
                    }
                  });
                  sfx('coin');
                  redraw();
                },
              },
              'ノーマルを全部売る',
            ),
          ),
          bagGrid((it, i) => [{ label: '売る', fn: () => sell(it, i) }], 'クリックで売る', { price: true }),
        ),
      ),
    };
  },
  stash() {
    const p = G.p,
      mv = (from, i, to) => {
        const e = to.indexOf(null);
        if (e < 0) return err('空きがない');
        to[e] = from[i];
        from[i] = null;
        sfx('equip');
        redraw();
      };
    return {
      title: '倉庫',
      w: 860,
      body: h(
        'div.cols',
        h(
          'div.left',
          h('div.rowhead', h('span', '倉庫')),
          h(
            'div.bag',
            { 'data-scroll': 1 },
            p.stash.map((it, i) => cell(it, it ? [{ label: '取り出す', fn: () => mv(p.stash, i, p.bag) }] : [], 'クリックで取り出す')),
          ),
        ),
        h(
          'div.right',
          h('div.rowhead', h('span', '持ち物')),
          bagGrid((it, i) => [{ label: '預ける', fn: () => mv(p.bag, i, p.stash) }], 'クリックで預ける'),
        ),
      ),
    };
  },
  flask() {
    const p = G.p;
    return {
      title: 'フラスコの強化',
      w: 560,
      body: h(
        'div',
        p.flask.map((f, i) => {
          const c = FLASK_LEVELS[f.lv],
            n = FLASK_LEVELS[f.lv + 1],
            v = i ? 'sp' : 'life';
          return h(
            'div.recipe',
            h('div.cell', img(i ? 'spFlask' : 'lifeFlask')),
            h(
              'div.rinfo',
              h('b', `${i ? '蒸気圧' : 'ライフ'}フラスコ Lv${f.lv + 1}`),
              h('small', `回復量 ${c[v]}${n ? ` → ${n[v]}` : '（最大）'}`),
              n
                ? h(
                    'div.cost',
                    Object.entries(n.cost).map(([k, q]) =>
                      h('span' + ((G.goods[k] || 0) >= q ? '' : '.lack'), img(k, 'mini'), `${G.goods[k] || 0}/${q}`),
                    ),
                    h('span' + (G.gold >= n.gold ? '' : '.lack'), img('gold', 'mini'), n.gold),
                  )
                : null,
            ),
            n
              ? h(
                  'button.btn' + (canPay(n.cost, n.gold) ? '' : '.dim'),
                  {
                    onclick: () => {
                      if (!pay(n.cost, n.gold)) return err('素材が足りない');
                      f.lv++;
                      f.c = 60;
                      sfx('flask');
                      sfx('level');
                      dirty();
                    },
                  },
                  '煎じる',
                )
              : null,
          );
        }),
        h('p.dim', 'フラスコは敵を倒すと充填される。街の炉や転送柱でも満タンになる。'),
      ),
    };
  },
  waypoint(here) {
    return {
      title: '転送柱',
      w: 460,
      body: h(
        'div.wps',
        Object.entries(WP_NAMES).map(([id, n]) =>
          h(
            'button.btn.wide' + (G.wps[id] && id !== here ? '' : '.dim'),
            {
              onclick: () => {
                if (!G.wps[id] || id === here) return sfx('err');
                close();
                travel(id);
              },
            },
            G.wps[id] ? n : '？？？',
            id === here ? '（現在地）' : '',
          ),
        ),
        here === 'town' && G.ret
          ? h(
              'button.btn.wide',
              {
                onclick: () => {
                  const r = G.ret;
                  G.ret = null;
                  close();
                  teleport(r.x, r.y);
                },
              },
              '帰還する前の場所へ戻る',
            )
          : null,
        h('p.dim', '圧力管を通って、起動済みの柱へ移動する。'),
      ),
    };
  },
  journal() {
    const t = (tab.j ||= 'q');
    return {
      title: '手帳',
      w: 720,
      body: h(
        'div',
        h(
          'div.tabs',
          [
            ['q', '依頼'],
            ['r', '記録'],
          ].map(([k, n]) =>
            h(
              'button' + (t === k ? '.on' : ''),
              {
                onclick: () => {
                  tab.j = k;
                  sfx('click');
                  redraw();
                },
              },
              n,
            ),
          ),
        ),
        h(
          'div.jlist',
          { 'data-scroll': 1 },
          t === 'q'
            ? Object.entries(QUESTS).map(([id, q]) => {
                const n = G.q[id],
                  st = q.steps[n];
                if (!st) return null;
                const done = n === q.steps.length - 1;
                return h(
                  'div.jq' + (done ? '.done' : ''),
                  h('h3', q.name, done ? '　済' : ''),
                  h('p', typeof st.t === 'function' ? st.t(G.q, G) : st.t),
                  done ? null : h('small', '報酬：' + q.reward),
                );
              })
            : Object.entries(JOURNALS).map(([id, j]) =>
                G.flags['j_' + id]
                  ? h('details.jr', h('summary', j.name, h('small', j.where)), h('p', j.text))
                  : h('div.jr.un', '？？？', h('small', j.where)),
              ),
        ),
      ),
    };
  },
  map() {
    return { title: '地図', body: bigMap(Math.min(innerWidth * 0.96 - 40, 1100), Math.min(innerHeight * 0.92 - 90, 660)) };
  },
  help() {
    return {
      title: '操作',
      w: 620,
      body: h(
        'div.help',
        (input.touch
          ? [
              ['左側をなぞる', '移動'],
              ['攻', '近くの敵へ通常攻撃（長押しで連続）'],
              ['避', '回避。直前に無敵時間がある'],
              ['1〜4', 'スキル'],
              ['調', '話す・拾う・調べる'],
            ]
          : [
              ['W A S D / 矢印', '移動'],
              ['マウス', '狙いをつける'],
              ['左クリック（長押し）', '通常攻撃'],
              ['右クリック・Q・E・R', 'スキル'],
              ['Space', '回避。動き出しに無敵時間がある'],
              ['1・2', 'ライフ / 蒸気圧フラスコ'],
              ['F', '話す・拾う・調べる'],
              ['T', '街へ帰還（立ち止まって1.5秒）'],
              ['I K P J M', '持ち物・スキル・星盤・手帳・地図'],
              ['Esc', '閉じる / 設定'],
            ]
        ).map(([a, b]) => h('div', h('kbd', a), h('span', b))),
        h('h3', '戦いの勘どころ'),
        h(
          'ul',
          h('li', '赤く光る予告範囲が出たら、回避で抜ける。'),
          h('li', '敵の頭上の白い線はよろめきゲージ。溜まると大きな隙ができる。'),
          h('li', '黒油は火で燃え上がる。油スライムの跡や赤い樽も利用できる。'),
          h('li', '鉱石、結晶、苔、瓦礫は攻撃すると素材になる。'),
        ),
      ),
    };
  },
  pause() {
    const sl = (k, n, max = 1) =>
      h(
        'label.set',
        h('span', n),
        h('input', {
          type: 'range',
          min: 0,
          max,
          step: 0.05,
          value: config[k],
          oninput: (e) => {
            config[k] = +e.target.value;
            setVolumes();
            saveConfig();
          },
        }),
      );
    return {
      title: '設定',
      w: 460,
      body: h(
        'div.pause',
        sl('sfx', '効果音'),
        sl('music', '音楽'),
        sl('shake', '画面の揺れ'),
        h(
          'label.set',
          h('span', '自動照準'),
          h('input', {
            type: 'checkbox',
            checked: config.autoAim,
            onchange: (e) => {
              config.autoAim = e.target.checked;
              saveConfig();
            },
          }),
        ),
        h(
          'button.btn.wide',
          {
            onclick: () => {
              cur = null;
              open('help');
            },
          },
          '操作説明',
        ),
        h(
          'button.btn.wide',
          {
            onclick: () => {
              close();
              startRecall();
            },
          },
          '街へ帰還',
        ),
        h('button.btn.wide', { onclick: close }, 'ゲームに戻る'),
        h(
          'button.btn.wide.dim',
          {
            onclick: () => {
              hooks.save();
              location.reload();
            },
          },
          'セーブしてタイトルへ',
        ),
        h('p.dim', '進行状況はこのブラウザに自動で保存されます。'),
      ),
    };
  },
};
function gearPath(c, r, n) {
  c.beginPath();
  for (let i = 0; i < n * 2; i++) {
    const a = (i / (n * 2)) * Math.PI * 2,
      q = i % 2 ? r : r * 0.8,
      w = Math.PI / n / 2.2;
    c.lineTo(Math.cos(a - w) * q, Math.sin(a - w) * q);
    c.lineTo(Math.cos(a + w) * q, Math.sin(a + w) * q);
  }
  c.closePath();
}
function shopCell(e, buy) {
  const c = h(
    'div.cell' + (e.item ? '.r' + e.item.r : '') + (G.gold < e.price ? '.poor' : ''),
    e.item ? itemIcon(e.item) : img(e.good),
    e.n > 1 ? h('em', '×' + e.n) : null,
  );
  return bindTip(
    c,
    () =>
      e.item
        ? compareCards(e.item, { price: e.price, hint: 'クリックで買う' })
        : goodCard(e.good, { price: e.price, hint: 'クリックで買う' }),
    [{ label: '買う', fn: () => buy(e) }],
  );
}
function showResult(it) {
  const b = h('div.result', itemCard(it), h('button.btn', { onclick: () => b.remove() }, '受け取る'));
  root.querySelector('.win').append(b);
}

const shops = {};
function stock(who) {
  const s = shops[who],
    p = G.p;
  if (s && G.time - s.t < 420 && s.lv === p.lv) return s;
  const list = [],
    lv = p.lv + 1,
    add = (item, k = 1) => list.push({ item, price: Math.round((sellPrice(item) * 3.6 + 5 + lv * 2) * k) }),
    good = (id, n) => list.push({ good: id, n, price: (CATALYSTS[id] || CORES[id] || { price: 6 }).price });
  if (who === 'dogma') {
    for (let i = 0; i < 9; i++) {
      const u = R(),
        types = i < 5 ? ['hammer', 'sword', 'gun', 'rod'] : ['head', 'body', 'hands', 'feet', 'belt'];
      add(makeItem({ base: randomBase(lv, R, types), r: u < 0.1 ? 2 : u < 0.5 ? 1 : 0, ilvl: lv }));
    }
    good('whet', 3);
    good('screw', 4);
    good('scrap', 20);
    good('coal', 6);
  } else if (who === 'pipette') {
    for (let i = 0; i < 4; i++) add(makeItem({ base: randomBase(lv, R, ['ring', 'amulet', 'rod']), r: R.chance(0.6) ? 1 : 0, ilvl: lv }));
    good('skillCore', 1);
    good('gearCore', 2);
    good('nut', 3);
    good('frost', 6);
    good('wire', 8);
  } else {
    for (let i = 0; i < 10; i++) {
      const it = randomItem(lv, 90);
      add(it.r === 3 ? makeItem({ base: it.base, r: 2, ilvl: lv }) : it, 1.15);
    }
    good('bulb', 1);
    good('nut', 2);
    good('spring', 1);
    good('gear', 12);
    good('hide', 8);
    good('oil', 6);
  }
  return (shops[who] = { t: G.time, lv: p.lv, list });
}

// ---- 会話 -----------------------------------------------------------------------
let dlg = null,
  typing = null;
export const dialogOpen = () => !!dlg;
export function closeDialog() {
  if (!dlg) return;
  clearInterval(typing);
  dlg.remove();
  dlg = null;
  G.lock = !!cur;
  input.clear();
}
export function talk(id) {
  const n = NPCS[id];
  show(id, n.talk(G));
}
/** 決まった台詞から会話を始める */
export const talkFrom = (id, key) => show(id, NPCS[id].say[key]);
export function speak(text, name, done) {
  show(null, { text, opts: [{ t: '閉じる', act: 'close' }] }, name, done);
}
function show(id, node, name, done) {
  closeDialog();
  hideTip();
  G.lock = true;
  input.clear();
  const n = id && NPCS[id],
    body = h('p.dtext'),
    opts = h('div.dopts');
  const pic = id ? portrait({ ...LOOKS[id], ...PORTRAIT_EXTRA[id] }).canvas() : null;
  dlg = h(
    'div.dialog',
    pic ? h('div.pic', pic) : null,
    h('div.dmain', h('div.dname', n ? [n.name, h('small', n.title)] : name || ''), body, opts),
  );
  document.body.append(dlg);
  let i = 0;
  const full = node.text,
    fin = () => {
      clearInterval(typing);
      body.textContent = full;
      opts.classList.add('on');
    };
  body.textContent = '';
  typing = setInterval(() => {
    i += 1;
    body.textContent = full.slice(0, i);
    if (i % 3 === 0) sfx('tick');
    if (i >= full.length) fin();
  }, 22);
  dlg.addEventListener('click', (e) => {
    if (!e.target.closest('button') && i < full.length) {
      i = full.length;
      fin();
    }
  });
  dlg._fin = () => {
    if (i < full.length) {
      i = full.length;
      fin();
      return true;
    }
    return false;
  };
  dlg._opts = node.opts;
  dlg._pick = (o) => {
    sfx('click');
    if (o.act === 'close') {
      closeDialog();
      done?.();
      return;
    }
    if (o.act === 'say') return show(id, NPCS[id].say[o.arg]);
    if (['craft', 'flask'].includes(o.act)) {
      closeDialog();
      return open(o.act);
    }
    if (o.act === 'shop') {
      closeDialog();
      return open('shop', o.arg);
    }
    if (o.act === 'help') {
      closeDialog();
      return open('help');
    }
    const r = QUEST_ACTS[o.act]?.();
    if (r) return show(r[0], NPCS[r[0]].say[r[1]]);
    closeDialog();
    done?.();
  };
  opts.append(...node.opts.map((o, k) => h('button', { onclick: () => dlg._pick(o) }, h('em', k + 1), o.t)));
}
/** キー入力を画面側で処理したら true */
export function panelKey(code) {
  if (dlg) {
    if (['KeyF', 'Space', 'Enter'].includes(code)) {
      if (!dlg._fin() && dlg._opts.length === 1) dlg._pick(dlg._opts[0]);
    } else if (code === 'Escape') {
      if (!dlg._fin()) {
        const c = dlg._opts.find((o) => o.act === 'close');
        if (c) dlg._pick(c);
      }
    } else if (/^Digit[1-9]$/.test(code)) {
      const o = dlg._opts[+code[5] - 1];
      if (!dlg._fin() && o) dlg._pick(o);
    }
    return true;
  }
  const K = { KeyI: 'inv', KeyB: 'inv', Tab: 'map', KeyM: 'map', KeyK: 'skills', KeyP: 'tree', KeyJ: 'journal', KeyH: 'help' };
  if (cur) {
    if (code === 'Escape' || K[code] === cur || code === 'KeyF') close();
    else if (K[code]) open(K[code]);
    return true;
  }
  if (G.mode !== 'play') return false;
  if (code === 'Escape') {
    open('pause');
    return true;
  }
  if (K[code]) {
    open(K[code]);
    return true;
  }
  return false;
}
