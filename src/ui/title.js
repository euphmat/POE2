// タイトル画面：背景の街並み、出自の選択、導入の語り
import { h, $ } from './dom.js';
import { propSprite } from '../art/props.js';
import { humanSprite, LOOKS, weaponCanvas } from '../art/actors.js';
import { Px, tint } from '../art/px.js';
import { ORIGINS, SKILLS } from '../data/skills.js';
import { WEAPON_TYPES } from '../data/items.js';
import { TITLE, TITLE_EN } from '../data/story.js';
import { iconURL } from '../art/icons.js';
import { sfx, initAudio } from '../core/audio.js';
import { R, hash2 } from '../core/util.js';

const smokeP = [];
let bigGear, sky;
export function drawTitle(c, W, H, t) {
  if (!sky || sky.height !== H) {
    sky = document.createElement('canvas');
    sky.width = 4;
    sky.height = H;
    const g = sky.getContext('2d'),
      im = g.createImageData(4, H),
      ST = [
        [18, 13, 28],
        [40, 24, 48],
        [84, 40, 60],
        [150, 70, 58],
        [214, 122, 66],
      ];
    for (let y = 0; y < H; y++)
      for (let x = 0; x < 4; x++) {
        const k = Math.min(3.99, (y / H) * 5.2),
          b = ([0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5][(y & 3) * 4 + x] / 16 - 0.5) * 0.5,
          q = Math.max(0, Math.min(4, Math.round(k + b))),
          o = (y * 4 + x) * 4;
        im.data[o] = ST[q][0];
        im.data[o + 1] = ST[q][1];
        im.data[o + 2] = ST[q][2];
        im.data[o + 3] = 255;
      }
    g.putImageData(im, 0, 0);
    const p = new Px(220, 220);
    p.gear(110, 110, 104, 22, ['#2b1a2e', '#35203a', '#412643', '#4c2c48'], 0, { spokes: 8, hole: 0.16 });
    bigGear = p.canvas();
  }
  c.imageSmoothingEnabled = false;
  c.fillStyle = c.createPattern(sky, 'repeat');
  c.fillRect(0, 0, W, H);
  for (let i = 0; i < 40; i++) {
    c.fillStyle = i % 5 ? '#6b5068' : '#e4d2a8';
    c.globalAlpha = 0.4 + Math.sin(t * 2 + i) * 0.3;
    c.fillRect(Math.floor(hash2(i, 1) * W), Math.floor(hash2(i, 2) * H * 0.4), 1, 1);
  }
  c.globalAlpha = 1;
  const gx = W * 0.74,
    gy = H * 0.36;
  c.save();
  c.translate(Math.round(gx), Math.round(gy));
  c.rotate(t * 0.05);
  c.drawImage(bigGear, -110, -110);
  c.restore();
  c.save();
  c.translate(Math.round(gx - 128), Math.round(gy + 78));
  c.rotate(-t * 0.09 + 0.1);
  c.scale(0.55, 0.55);
  c.drawImage(bigGear, -110, -110);
  c.restore();
  // 遠景のシルエット
  const G0 = H - 34;
  drawSkyline(c, W, H, G0);
  if (R.chance(0.35)) {
    const x = R.pick([0.12, 0.3, 0.46, 0.66, 0.88]) * W;
    smokeP.push({ x, y: G0 - 84 - R() * 20, t: 0, s: R.range(3, 7) });
  }
  for (const s of smokeP) {
    s.t += 0.016;
    s.x += 0.16;
    s.y -= 0.28;
    c.globalAlpha = Math.max(0, 0.3 - s.t * 0.07);
    c.fillStyle = '#b89a90';
    const r = Math.round(s.s + s.t * 3);
    c.fillRect((s.x - r) | 0, (s.y - r) | 0, r * 2, r * 2 - 2);
  }
  while (smokeP.length && smokeP[0].t > 4) smokeP.shift();
  c.globalAlpha = 1;
  c.fillStyle = '#1b141c';
  c.fillRect(0, G0 - 4, W, H);
  c.fillStyle = '#2a2028';
  c.fillRect(0, G0 - 4, W, 2);
  for (let x = -((t * 0) % 12); x < W; x += 9) {
    c.fillStyle = '#3d2622';
    c.fillRect(x, G0 + 10, 5, 7);
  }
  c.fillStyle = '#788492';
  c.fillRect(0, G0 + 10, W, 1);
  c.fillRect(0, G0 + 15, W, 1);
  const f = Math.floor(t * 6),
    draw = (k, x, v = 0, st = 0, an = 1) => {
      const q = propSprite(k, v, an ? f % an : 0, st);
      c.drawImage(q.cv, Math.round(x - q.ax), Math.round(G0 + 2 - q.ay));
    };
  draw('houseB', W * 0.06, 1);
  draw('forge', W * 0.86, 0, 0, 6);
  draw('houseA', W * 0.99, 2);
  draw('boiler', W * 0.63, 0, 0, 4);
  draw('lamp', W * 0.48);
  draw('lamp', W * 0.78);
  draw('loco', W * 0.24);
  draw('crates', W * 0.4, 1);
  const p = humanSprite('hammer', LOOKS.hammer, 's', 0);
  c.drawImage(p.cv, Math.round(W * 0.735 - 15), G0 - 26);
  c.globalCompositeOperation = 'lighter';
  for (const [x, y, r, a] of [
    [W * 0.48, G0 - 32, 44, 0.16],
    [W * 0.78, G0 - 32, 44, 0.16],
    [W * 0.63, G0 - 26, 66, 0.2 + Math.sin(t * 9) * 0.02],
    [W * 0.92, G0 - 14, 40, 0.16],
  ])
    for (let i = 4; i > 0; i--) {
      c.globalAlpha = a / 3;
      c.fillStyle = '#ff9a4a';
      c.beginPath();
      c.arc(x, y, (r * i) / 4, 0, 7);
      c.fill();
    }
  c.globalAlpha = 1;
  c.globalCompositeOperation = 'source-over';
  for (let i = 0; i < 46; i++) {
    const s = hash2(i, 5),
      x = (hash2(i, 3) * W + t * (6 + s * 9) + Math.sin(t + i) * 6) % W,
      y = (hash2(i, 4) * H + t * (9 + s * 12)) % H;
    c.globalAlpha = 0.35;
    c.fillStyle = '#e4d2c8';
    c.fillRect(x | 0, y | 0, s > 0.7 ? 2 : 1, 1);
  }
  c.globalAlpha = 1;
}
let silC, silK;
function drawSkyline(c, W, H, G0) {
  const k = W + 'x' + H;
  if (silK !== k) {
    silK = k;
    silC = document.createElement('canvas');
    silC.width = W;
    silC.height = H;
    const g = silC.getContext('2d');
    g.imageSmoothingEnabled = false;
    const s2 = (kk, x, v, col, s, dy = 0) => {
      const q = propSprite(kk, v, 0, 0),
        cv = tint(q.cv, col);
      g.drawImage(cv, Math.round(x - q.ax * s), Math.round(G0 + dy - q.ay * s), q.cv.width * s, q.cv.height * s);
    };
    const N = Math.ceil(W / 60);
    for (let i = 0; i <= N; i++) s2(['houseA', 'tower', 'houseC', 'houseB', 'station'][i % 5], i * 62 + 10, i, '#4a2c40', 1, -14);
    for (let i = 0; i <= N; i++) s2(['houseB', 'houseC', 'houseA', 'pole', 'lab'][(i * 3) % 5], i * 66 - 16, i + 2, '#33202f', 1, -4);
  }
  c.drawImage(silC, 0, 0);
}

export function showTitle({ save, onNew, onContinue }) {
  const el = $('#title');
  el.className = 'on';
  const main = () =>
    el.replaceChildren(
      h('div.logo', h('h1', TITLE), h('h2', TITLE_EN)),
      h(
        'div.tmenu',
        save
          ? h(
              'button.btn.wide.go',
              {
                onclick: () => {
                  initAudio();
                  sfx('valve');
                  el.className = '';
                  onContinue();
                },
              },
              'つづきから',
              h('small', `${ORIGINS[save.p.origin].name}　Lv ${save.p.lv}`),
            )
          : null,
        h(
          'button.btn.wide' + (save ? '' : '.go'),
          {
            onclick: () => {
              initAudio();
              sfx('click');
              if (save && !confirm('いまのセーブデータは上書きされます。新しく始めますか？')) return;
              pick();
            },
          },
          'はじめから',
        ),
        h('p.dim', 'マウスとキーボード推奨。タッチ操作にも対応'),
      ),
    );
  const pick = () => {
    let cur = 'hammer';
    const d = () => {
      const o = ORIGINS[cur];
      el.replaceChildren(
        h(
          'div.origins',
          h('h2', 'あなたは何者だったか'),
          h(
            'div.ocards',
            Object.entries(ORIGINS).map(([k, q]) => {
              const s = humanSprite(k, LOOKS[k], 'd', 0),
                w = weaponCanvas(q.weapon.startsWith('hm') ? 'hammer' : k, 0, false),
                cv = h('canvas', { width: 64, height: 44 }),
                c = cv.getContext('2d');
              c.imageSmoothingEnabled = false;
              c.drawImage(w.cv, 26, 14);
              c.drawImage(s.cv, 10, 4);
              return h(
                'button.ocard' + (k === cur ? '.sel' : ''),
                {
                  onclick: () => {
                    cur = k;
                    sfx('click');
                    d();
                  },
                },
                cv,
                h('b', q.name),
              );
            }),
          ),
          h(
            'div.odesc',
            h('p', o.text),
            h(
              'p.play',
              h('img', { src: iconURL(SKILLS[o.skill].icon) }),
              h(
                'span',
                h('b', `${WEAPON_TYPES[cur].name}　初期スキル：${SKILLS[o.skill].name}`),
                o.play,
                h('em', `${WEAPON_TYPES[cur].mech}：${WEAPON_TYPES[cur].mechText}`),
              ),
            ),
            h('p.dim', '出自は出発点。武器もスキルも、あとから自由に変えられる。'),
          ),
          h(
            'div.orow',
            h(
              'button.btn',
              {
                onclick: () => {
                  sfx('click');
                  main();
                },
              },
              '戻る',
            ),
            h(
              'button.btn.go',
              {
                onclick: () => {
                  sfx('gate');
                  el.className = '';
                  onNew(cur);
                },
              },
              'この者として目覚める',
            ),
          ),
        ),
      );
    };
    d();
  };
  main();
}
/** 黒い画面に一行ずつ語る。クリックで送る */
export function narrate(lines, done, end) {
  const el = $('#story');
  let i = -1,
    tm;
  const box = h('p'),
    skip = h('span.skip', 'クリックで進む');
  el.replaceChildren(box, skip);
  el.className = 'on';
  const next = () => {
    clearTimeout(tm);
    if (++i >= lines.length) {
      el.onclick = null;
      removeEventListener('keydown', key, true);
      el.classList.add('out');
      setTimeout(() => {
        el.className = '';
        el.replaceChildren();
      }, 700);
      done?.();
      return;
    }
    box.className = '';
    void box.offsetWidth;
    box.replaceChildren(typeof lines[i] === 'string' ? lines[i] : lines[i]());
    box.className = 'in';
    sfx('tick');
    tm = setTimeout(next, end && i === lines.length - 1 ? 60000 : 2600 + (typeof lines[i] === 'string' ? lines[i].length * 65 : 4000));
  };
  const key = (e) => {
    if (['Space', 'Enter', 'KeyF', 'Escape'].includes(e.code)) {
      e.preventDefault();
      e.stopImmediatePropagation();
      next();
    }
  };
  el.onclick = next;
  addEventListener('keydown', key, true);
  next();
}
