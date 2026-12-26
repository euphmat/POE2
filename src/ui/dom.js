// DOM の小道具と、装備・スキルのツールチップ
import { iconURL } from '../art/icons.js';
import { BASE, AFFIX, UNIQUES, WEAPON_TYPES, SLOTS, ALL_GOODS, MATS } from '../data/items.js';
import { SKILLS, SUPPORTS } from '../data/skills.js';
import { statLine, EFFECTS } from '../data/stats.js';
import { itemName, weaponDamage, itemScore, sellPrice, typeOf } from '../game/items.js';
import { skillInfo } from '../game/skills.js';
import { RARITY } from '../art/palette.js';
import { G } from '../game/state.js';

/** h('div.cls', {onclick}, ...children) */
export function h(tag, attrs, ...kids) {
  const [name, ...cls] = tag.split('.');
  const e = document.createElement(name || 'div');
  if (cls.length) e.className = cls.join(' ');
  if (attrs && (typeof attrs !== 'object' || attrs instanceof Node || Array.isArray(attrs))) {
    kids.unshift(attrs);
    attrs = null;
  }
  for (const k in attrs || {}) {
    const v = attrs[k];
    if (v === undefined || v === null || v === false) continue;
    if (k.startsWith('on')) e.addEventListener(k.slice(2), v);
    else if (k === 'style') Object.assign(e.style, v);
    else if (k === 'html') e.innerHTML = v;
    else e.setAttribute(k, v === true ? '' : v);
  }
  for (const c of kids.flat(3)) if (c !== null && c !== undefined && c !== false) e.append(c);
  return e;
}
export const $ = (s) => document.querySelector(s);
export const img = (id, cls = 'ico') => h('img.' + cls, { src: iconURL(id), draggable: 'false', alt: '' });
export const itemIcon = (it) => img(it.base + (it.uq ? '!u' : ''));

const RN = ['ノーマル', 'マジック', 'レア', 'ユニーク'];
export function itemCard(it, o = {}) {
  const b = BASE[it.base],
    type = b.type,
    wt = WEAPON_TYPES[type];
  const el = h('div.tipcard.r' + it.r);
  el.append(h('div.tname', itemName(it)));
  if (it.r >= 1) el.append(h('div.tbase', it.r === 2 || it.uq ? `${b.name}` : ''));
  el.append(
    h('div.ttype', `${RN[it.r]}　${wt ? wt.name : SLOTS[type] || SLOTS[type + '1']}　Lv${it.ilvl}${it.q ? `　品質 +${it.q}%` : ''}`),
  );
  const box = h('div.tstats');
  if (wt) {
    const [a, c] = weaponDamage(it);
    box.append(
      h('div', '物理ダメージ ', h('b', `${a}〜${c}`)),
      h('div', '攻撃間隔 ', h('b', `${wt.time.toFixed(2)}秒`), '　クリティカル ', h('b', `${wt.crit}%`)),
    );
    box.append(h('div.tmech', h('i', `【${wt.mech}】`), wt.mechText));
  }
  if (b.arm) box.append(h('div', '装甲 ', h('b', Math.round(b.arm * (1 + it.q / 100)))));
  for (const k in b.imp || {}) if (b.imp[k]) box.append(h('div.imp', statLine(k, b.imp[k])));
  el.append(box);
  if (it.aff.length || it.st) {
    const m = h('div.tmods');
    for (const k in it.st || {}) m.append(h('div', statLine(k, it.st[k])));
    for (const a of it.aff)
      m.append(h('div', statLine(AFFIX[a.id].stat, a.v), h('span.tier', `${AFFIX[a.id].k === 'p' ? '接頭' : '接尾'}${a.t + 1}`)));
    if (it.uq) m.append(h('div.eff', EFFECTS[UNIQUES[it.uq].eff]));
    el.append(m);
  }
  if (it.uq) el.append(h('div.lore', UNIQUES[it.uq].lore));
  if (o.compare !== false) {
    const cur = (type === 'ring' ? ['ring1', 'ring2'] : [wt ? 'weapon' : type]).map((s) => G.p.eq[s]).filter((x) => x && x !== it);
    if (cur.length) {
      const d = itemScore(it) - Math.min(...cur.map(itemScore));
      el.append(h('div.cmp' + (d >= 0 ? '.up' : '.down'), `装備中と比べて 総合 ${d >= 0 ? '▲' : '▼'}${Math.abs(d).toFixed(0)}`));
    }
  }
  if (o.price) el.append(h('div.price', img('gold', 'mini'), o.price));
  if (o.hint) el.append(h('div.hint', o.hint));
  return el;
}
export function goodCard(id, o = {}) {
  const g = ALL_GOODS[id],
    el = h('div.tipcard', h('div.tname', g.name), h('div.ttype', MATS[id] ? `素材　入手：${g.src}` : '触媒・核'), h('div.tstats', g.desc));
  if (o.price) el.append(h('div.price', img('gold', 'mini'), o.price));
  if (o.hint) el.append(h('div.hint', o.hint));
  return el;
}
export function skillCard(id, o = {}) {
  const k = SKILLS[id],
    i = skillInfo(id),
    s = G.p.S;
  const avg = ((s.weapon.dmg[0] + s.weapon.dmg[1]) / 2 + i.flat) * i.mult;
  const el = h(
    'div.tipcard.skill',
    h('div.tname', k.name),
    h('div.ttype', `Lv${i.lv}　${k.tags.join('・')}`),
    h(
      'div.tstats',
      h('div', k.desc),
      h(
        'div',
        '消費 ',
        h('b', i.cost),
        i.cd ? ['　再使用 ', h('b', i.cd.toFixed(1) + '秒')] : null,
        k.mult ? ['　威力 ', h('b', `約${Math.round(avg)}`), `（武器の${Math.round(i.mult * 100)}%）`] : null,
      ),
    ),
    h('div.tmods', h('div', '相性　', k.syn[Object.keys(k.syn)[0]])),
  );
  for (const g of i.sup) el.append(h('div.tmods', h('div', SUPPORTS[g].name + '：' + SUPPORTS[g].desc)));
  if (o.hint) el.append(h('div.hint', o.hint));
  return el;
}

// ---- ツールチップ ------------------------------------------------------------
let tip;
export function initTip() {
  tip = h('div', { id: 'tip' });
  document.body.append(tip);
  addEventListener('pointermove', (e) => {
    if (e.pointerType !== 'touch' && tip.style.display === 'block' && !tip.pinned) place(e.clientX, e.clientY);
  });
}
function place(x, y) {
  const r = tip.getBoundingClientRect();
  tip.style.left = Math.max(6, x + 18 + r.width > innerWidth - 6 ? x - r.width - 14 : x + 18) + 'px';
  tip.style.top = Math.max(6, Math.min(innerHeight - r.height - 6, y - 20)) + 'px';
}
export function hideTip() {
  if (tip) {
    tip.style.display = 'none';
    tip.pinned = false;
    tip.replaceChildren();
  }
}
export function showTip(x, y, ...cards) {
  tip.replaceChildren(...cards);
  tip.style.display = 'block';
  tip.style.pointerEvents = 'none';
  place(x, y);
}
/**
 * マウスはホバーで説明＋クリックで実行、タッチはタップで説明とボタンを出す。
 * acts: [{label, fn}] の先頭が主動作、2つ目が右クリック
 */
export function bindTip(el, card, acts = []) {
  const extra = () => (typeof card === 'function' ? card() : card);
  el.addEventListener('pointerenter', (e) => {
    if (e.pointerType !== 'touch') {
      const c = [].concat(extra());
      showTip(e.clientX, e.clientY, ...c);
    }
  });
  el.addEventListener('pointerleave', (e) => {
    if (e.pointerType !== 'touch') hideTip();
  });
  el.addEventListener('contextmenu', (e) => {
    e.preventDefault();
    if (acts[1] && !el._touch) {
      hideTip();
      acts[1].fn();
    }
  });
  el.addEventListener('pointerdown', (e) => {
    el._touch = e.pointerType === 'touch';
  });
  el.addEventListener('click', (e) => {
    if (!el._touch) {
      if (acts[0]) {
        hideTip();
        acts[0].fn(e);
      }
      return;
    }
    e.stopPropagation();
    const r = el.getBoundingClientRect(),
      c = [].concat(extra());
    showTip(
      r.right,
      r.top,
      ...c,
      h(
        'div.tipbtns',
        acts
          .filter((a) => a.label)
          .map((a) =>
            h(
              'button.btn',
              {
                onclick: (ev) => {
                  ev.stopPropagation();
                  hideTip();
                  a.fn(ev);
                },
              },
              a.label,
            ),
          ),
        h('button.btn.dim', { onclick: hideTip }, '閉じる'),
      ),
    );
    tip.style.pointerEvents = 'auto';
    tip.pinned = true;
  });
  return el;
}
export const compareCards = (it, o) => {
  const type = typeOf(it),
    out = [itemCard(it, o)];
  for (const s of type === 'ring' ? ['ring1', 'ring2'] : [WEAPON_TYPES[type] ? 'weapon' : type]) {
    const c = G.p.eq[s];
    if (c && c !== it && innerWidth > 720) {
      const k = itemCard(c, { compare: false });
      k.classList.add('worn');
      out.push(k);
    }
  }
  return out;
};
export { RARITY, sellPrice };
