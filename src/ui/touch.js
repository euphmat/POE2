// タッチ操作：左に仮想スティック、右に行動ボタン
import { h } from './dom.js';
import { input } from '../core/input.js';
import { G } from '../game/state.js';
import { SLOT_KEYS } from '../game/player.js';
import { SKILLS } from '../data/skills.js';
import { iconURL } from '../art/icons.js';

let pad,
  nub,
  id = null,
  ox = 0,
  oy = 0,
  btns = [];
export function initTouch(canvas, onUse) {
  const enable = () => {
    if (input.touch) return;
    input.touch = true;
    document.body.classList.add('touch');
    pad = h('div.stick', (nub = h('i')));
    const hold = (k, t, c) => {
      const b = h('button.tb.' + c, t);
      const off = (e) => {
        e.preventDefault();
        input.release(k);
        b.classList.remove('on');
      };
      b.addEventListener('pointerdown', (e) => {
        e.preventDefault();
        input.press(k);
        b.classList.add('on');
      });
      b.addEventListener('pointerup', off);
      b.addEventListener('pointercancel', off);
      b.addEventListener('pointerleave', off);
      return b;
    };
    const use = h('button.tb.use', '調');
    use.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      onUse();
    });
    btns = SLOT_KEYS.map((k, i) => hold(k, '', 's' + i));
    document.body.append(pad, h('div.tbtns', hold('MouseL', '攻', 'atk'), hold('Space', '避', 'dodge'), use, btns));
  };
  canvas.addEventListener('pointerdown', (e) => {
    if (e.pointerType !== 'touch') return;
    enable();
    e.preventDefault();
    if (id !== null || e.clientX > innerWidth * 0.55) return;
    id = e.pointerId;
    ox = e.clientX;
    oy = e.clientY;
    pad.style.left = ox + 'px';
    pad.style.top = oy + 'px';
    pad.classList.add('on');
    input.stick = { x: 0, y: 0 };
    canvas.setPointerCapture(id);
  });
  canvas.addEventListener('pointermove', (e) => {
    if (e.pointerId !== id) return;
    let x = (e.clientX - ox) / 46,
      y = (e.clientY - oy) / 46;
    const l = Math.hypot(x, y);
    if (l > 1) {
      x /= l;
      y /= l;
    }
    nub.style.transform = `translate(${x * 34}px,${y * 34}px)`;
    input.stick = l < 0.18 ? { x: 0, y: 0 } : { x, y };
  });
  const end = (e) => {
    if (e.pointerId !== id) return;
    id = null;
    input.stick = null;
    pad.classList.remove('on');
    nub.style.transform = '';
  };
  canvas.addEventListener('pointerup', end);
  canvas.addEventListener('pointercancel', end);
}
export function updateTouch() {
  if (!input.touch) return;
  btns.forEach((b, i) => {
    const s = G.p.slots[i];
    if (b._s === s) return;
    b._s = s;
    b.style.backgroundImage = s ? `url(${iconURL(SKILLS[s].icon)})` : 'none';
    b.style.display = s ? '' : 'none';
  });
}
