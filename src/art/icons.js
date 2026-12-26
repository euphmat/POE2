// 24x24 のアイコン：装備・素材・触媒・スキル・補助歯車
import { Px } from './px.js';
import { C, INK } from './palette.js';
import { weaponSprite } from './actors.js';
import { TAU, RNG } from '../core/util.js';
import { BASE } from '../data/items.js';

const ic = (d, bg) => {
  const p = new Px(24, 24);
  d(p);
  return bg ? p : p.outline();
};
const EQ = {
  head: (t) =>
    ic((p) => {
      if (t === 0) {
        p.rect(1, 10, 22, 3, C.wood[2]);
        for (const x of [7, 17]) {
          p.ell(x, 12, 5.5, 5.5, C.brass[2]);
          p.ell(x, 12, 4.4, 4.4, C.brass[4]);
          p.ell(x, 12, 3.4, 3.4, C.aether[1]);
          p.ell(x - 1, 11, 1.5, 1.5, C.aether[4]);
        }
        p.rect(11, 11, 2, 2, C.brass[3]);
      } else if (t === 1) {
        p.ball(12, 10, 8, 8, C.wood);
        for (const x of [8.5, 15.5]) {
          p.ell(x, 9, 3.2, 3.2, C.brass[3]);
          p.ell(x, 9, 2.2, 2.2, C.aether[2]);
        }
        p.cylV(9, 14, 6, 7, C.iron);
        p.rect(9, 16, 6, 1, C.iron[1]);
        p.rect(9, 18, 6, 1, C.iron[1]);
      } else {
        p.ball(12, 11, 9, 9, C.brass);
        p.ell(12, 12, 5, 5, C.brass[1]);
        p.ell(12, 12, 4, 4, C.navy[1]);
        p.line(9, 12, 15, 12, C.brass[2]);
        p.line(12, 9, 12, 15, C.brass[2]);
        p.rect(4, 18, 16, 4, C.brass[2]);
        p.rect(4, 18, 16, 1, C.brass[4]);
      }
    }),
  body: (t) =>
    ic((p) => {
      const r = [C.cloth, C.wood, C.brass][t];
      p.poly(
        [
          [6, 2],
          [18, 2],
          [22, 7],
          [20, 13],
          [18, 11],
          [18, 22],
          [6, 22],
          [6, 11],
          [4, 13],
          [2, 7],
        ],
        r[2],
      );
      p.poly(
        [
          [6, 2],
          [10, 2],
          [9, 22],
          [6, 22],
          [6, 11],
          [4, 13],
          [2, 7],
        ],
        r[3],
      );
      p.rect(11, 5, 2, 17, r[0]);
      p.poly(
        [
          [8, 2],
          [16, 2],
          [12, 8],
        ],
        r[1],
      );
      p.rect(6, 15, 12, 2, C.wood[1]);
      p.rect(11, 15, 2, 2, C.brass[4]);
      if (t === 2) {
        p.rivets(7, 8, 9, 10, 3, r[4]);
        p.ell(8, 11, 2, 2, C.aether[2]);
      }
    }),
  hands: (t) =>
    ic((p) => {
      const r = [C.wood, C.red, C.iron][t];
      p.poly(
        [
          [6, 22],
          [5, 12],
          [7, 3],
          [9, 3],
          [9, 9],
          [10, 2],
          [12, 2],
          [12, 9],
          [13, 2],
          [15, 2],
          [15, 9],
          [16, 4],
          [18, 4],
          [18, 12],
          [21, 10],
          [22, 12],
          [17, 18],
          [17, 22],
        ],
        r[2],
      );
      p.rect(7, 5, 1, 9, r[3]);
      p.rect(6, 17, 11, 3, r[1]);
      p.rect(6, 17, 11, 1, C.brass[3]);
      if (t === 2) p.gear(11, 13, 3.6, 7, C.brass);
    }),
  feet: (t) =>
    ic((p) => {
      const r = [C.wood, C.cloth, C.copper][t];
      for (const x of [2, 12]) {
        p.rect(x + 1, 4, 6, 12, r[2]);
        p.rect(x + 1, 4, 2, 12, r[3]);
        p.rect(x + 1, 14, 9, 5, r[2]);
        p.rect(x + 1, 19, 10, 2, C.iron[t === 1 ? 4 : 1]);
        p.rect(x + 1, 4, 6, 2, r[1]);
        p.rect(x + 1, 10, 6, 1, C.brass[3]);
        if (t === 2) for (let j = 0; j < 3; j++) p.rect(x + 1, 13 + j * 2, 6, 1, C.iron[4]);
      }
    }),
  belt: (t) =>
    ic((p) => {
      const r = [C.wood, C.wood, C.iron][t];
      p.rect(1, 9, 22, 6, r[2]);
      p.rect(1, 9, 22, 1, r[4]);
      p.rect(1, 14, 22, 1, r[0]);
      p.box(9, 7, 7, 10, C.brass, { m: 3 });
      p.rect(11, 9, 3, 6, r[1]);
      if (t === 0) {
        p.rect(3, 14, 4, 6, C.wood[3]);
        p.rect(18, 14, 3, 7, C.iron[3]);
      }
      if (t === 1)
        for (const x of [2, 5, 17, 20]) {
          p.rect(x, 7, 2, 9, C.brass[3]);
          p.rect(x, 7, 2, 2, C.copper[3]);
        }
      if (t === 2) {
        p.ell(12, 12, 5, 5, C.brass[2]);
        p.ell(12, 12, 4, 4, C.cream[4]);
        p.line(12, 12, 14, 9, C.red[3]);
      }
    }),
  amulet: (t) =>
    ic((p) => {
      for (let a = 0; a < 20; a++) {
        const th = Math.PI + (a / 19) * Math.PI;
        p.set(12 + Math.cos(th) * 8, 11 + Math.sin(th) * 9, C.brass[a % 2 ? 3 : 1]);
      }
      p.line(4, 11, 10, 15, C.brass[2]);
      p.line(20, 11, 14, 15, C.brass[2]);
      if (t === 0) {
        p.ell(12, 17, 5, 5, C.brass[2]);
        p.ell(12, 17, 4, 4, C.cream[4]);
        p.line(12, 17, 12, 14, INK);
        p.line(12, 17, 14, 18, INK);
      } else if (t === 1) {
        p.ball(12, 17, 5, 5, C.ember);
        p.rect(10, 11, 4, 2, C.brass[3]);
      } else {
        p.rect(9, 13, 6, 9, C.aether[2]);
        p.rect(9, 13, 2, 9, C.aether[3]);
        p.rect(8, 12, 8, 2, C.brass[3]);
        p.rect(8, 21, 8, 1, C.brass[2]);
      }
    }),
  ring: (t) =>
    ic((p) => {
      const r = [C.iron, C.copper, C.brass, C.iron, C.brass][t],
        g = [null, null, C.red, C.navy, C.aether][t];
      p.ell(12, 14, 8, 8, r[2]);
      p.ell(11, 13, 7, 7, r[3]);
      p.ell(12, 14, 5, 5, null);
      for (let a = 0; a < 40; a++) {
        const th = (a / 40) * TAU;
        p.set(12 + Math.cos(th) * 7.4, 14 + Math.sin(th) * 7.4, r[Math.sin(th) + Math.cos(th) < 0 ? 4 : 1]);
      }
      if (g) {
        p.ball(12, 5, 4, 4, g);
        p.set(11, 4, '#ffffff');
      } else if (t === 0) {
        p.poly(
          [
            [8, 5],
            [10, 2],
            [14, 2],
            [16, 5],
            [14, 8],
            [10, 8],
          ],
          r[3],
        );
      } else for (let i = 0; i < 4; i++) p.rect(8 + i * 2, 4, 1, 5, r[4]);
    }),
};
const vial = (r) => (p) => {
  p.rect(10, 1, 4, 4, C.cream[2]);
  p.rect(9, 4, 6, 2, C.brass[3]);
  p.ball(12, 14, 7, 8, r);
  p.rect(8, 10, 2, 4, '#ffffff');
};
const GOODS = {
  scrap: (p) => {
    p.poly(
      [
        [3, 14],
        [9, 6],
        [14, 10],
        [11, 18],
      ],
      C.iron[3],
    );
    p.poly(
      [
        [10, 14],
        [18, 9],
        [22, 16],
        [14, 21],
      ],
      C.rust[3],
    );
    p.line(4, 14, 9, 7, C.iron[5]);
    p.rect(15, 5, 5, 3, C.iron[2]);
    p.rect(6, 18, 5, 3, C.iron[1]);
  },
  gear: (p) => p.gear(12, 12, 10, 9, C.brass, 0.1, { spokes: 5, hole: 0.22 }),
  wire: (p) => {
    for (let i = 0; i < 5; i++) {
      p.rect(4, 4 + i * 3.4, 16, 3, C.copper[3]);
      p.rect(4, 4 + i * 3.4, 16, 1, C.copper[4]);
      p.rect(16, 4 + i * 3.4, 4, 3, C.copper[2]);
    }
    p.rect(3, 2, 18, 3, C.wood[3]);
    p.rect(3, 20, 18, 3, C.wood[2]);
    p.line(19, 17, 23, 21, C.copper[4]);
  },
  oil: (p) => {
    p.box(5, 7, 14, 15, C.iron, { m: 2 });
    p.rect(5, 11, 14, 6, C.oil[1]);
    p.rect(8, 13, 5, 2, C.oil[4]);
    p.poly(
      [
        [14, 7],
        [19, 2],
        [21, 4],
        [18, 7],
      ],
      C.iron[3],
    );
    p.rect(7, 5, 5, 2, C.brass[3]);
  },
  frost: (p) => {
    p.poly(
      [
        [5, 20],
        [7, 9],
        [10, 20],
      ],
      '#2a7fae',
    );
    p.poly(
      [
        [8, 21],
        [12, 2],
        [16, 21],
      ],
      '#6ac4ea',
    );
    p.poly(
      [
        [12, 2],
        [16, 21],
        [12, 21],
      ],
      '#c4f1ff',
    );
    p.poly(
      [
        [14, 21],
        [19, 10],
        [20, 21],
      ],
      '#2a7fae',
    );
    p.rect(11, 8, 1, 8, '#ffffff');
  },
  rustc: (p) => {
    p.poly(
      [
        [4, 19],
        [6, 8],
        [11, 19],
      ],
      C.rust[2],
    );
    p.poly(
      [
        [8, 21],
        [13, 3],
        [17, 20],
      ],
      C.rust[3],
    );
    p.poly(
      [
        [13, 3],
        [17, 20],
        [13, 20],
      ],
      C.rust[4],
    );
    p.poly(
      [
        [15, 20],
        [20, 11],
        [21, 20],
      ],
      C.rust[2],
    );
    p.set(12, 8, '#ffd9b0');
  },
  moss: (p) => {
    const r = RNG(4);
    for (let i = 0; i < 14; i++) p.ball(r.range(5, 19), r.range(8, 19), 3.5, 3, C.moss);
    for (let i = 0; i < 8; i++) p.set(r.int(5, 18), r.int(7, 17), '#f7ffc0');
  },
  hide: (p) => {
    p.poly(
      [
        [4, 4],
        [9, 6],
        [15, 6],
        [20, 4],
        [18, 11],
        [21, 19],
        [14, 18],
        [12, 22],
        [10, 18],
        [3, 19],
        [6, 11],
      ],
      C.wood[3],
    );
    p.poly(
      [
        [4, 4],
        [9, 6],
        [8, 18],
        [3, 19],
        [6, 11],
      ],
      C.wood[4],
    );
    p.rect(12, 8, 1, 10, C.wood[2]);
  },
  coal: (p) => {
    p.poly(
      [
        [3, 15],
        [8, 6],
        [17, 5],
        [21, 13],
        [17, 20],
        [7, 21],
      ],
      '#1c1824',
    );
    p.poly(
      [
        [8, 6],
        [17, 5],
        [13, 11],
      ],
      '#4b4a63',
    );
    p.poly(
      [
        [3, 15],
        [8, 6],
        [13, 11],
        [8, 17],
      ],
      '#2c2838',
    );
    p.rect(12, 14, 3, 2, C.ember[2]);
    p.set(10, 8, '#a9a7c9');
  },
  aether: (p) => {
    p.poly(
      [
        [12, 1],
        [19, 9],
        [12, 23],
        [5, 9],
      ],
      C.aether[2],
    );
    p.poly(
      [
        [12, 1],
        [12, 23],
        [5, 9],
      ],
      C.aether[3],
    );
    p.poly(
      [
        [12, 5],
        [15, 9],
        [12, 16],
        [9, 9],
      ],
      C.aether[4],
    );
  },
  heart: (p) => {
    p.ball(12, 13, 8, 8, C.brass);
    p.ell(12, 13, 5, 5, C.ember[1]);
    p.ell(12, 13, 3.6, 3.6, C.ember[3]);
    p.ell(12, 13, 2, 2, C.ember[4]);
    p.rect(8, 2, 3, 6, C.copper[3]);
    p.rect(14, 1, 3, 7, C.copper[2]);
    p.rect(19, 9, 4, 3, C.copper[3]);
  },
  screw: (p) => {
    p.poly(
      [
        [6, 3],
        [18, 3],
        [16, 8],
        [8, 8],
      ],
      C.brass[3],
    );
    p.rect(6, 3, 12, 1, C.brass[4]);
    p.rect(11, 3, 2, 3, C.brass[0]);
    for (let i = 0; i < 7; i++) p.line(9 + i * 0.3, 9 + i * 2, 14 - i * 0.3, 8 + i * 2, C.brass[i % 2 ? 2 : 4], 2);
  },
  nut: (p) => {
    p.poly(
      [
        [7, 3],
        [17, 3],
        [22, 12],
        [17, 21],
        [7, 21],
        [2, 12],
      ],
      C.navy[3],
    );
    p.poly(
      [
        [7, 3],
        [17, 3],
        [19, 7],
        [5, 7],
      ],
      C.navy[4],
    );
    p.poly(
      [
        [5, 17],
        [19, 17],
        [17, 21],
        [7, 21],
      ],
      C.navy[2],
    );
    p.ell(12, 12, 5, 5, C.navy[1]);
    p.ell(12, 12, 4, 4, null);
  },
  bulb: (p) => {
    p.ball(12, 9, 7, 7.5, ['#a87328', '#d9a441', '#ffd84a', '#ffee9a', '#ffffff']);
    p.line(10, 8, 12, 12, C.rust[2]);
    p.line(14, 8, 12, 12, C.rust[2]);
    p.rect(9, 16, 6, 5, C.iron[3]);
    p.rect(9, 17, 6, 1, C.iron[1]);
    p.rect(9, 19, 6, 1, C.iron[1]);
    p.rect(11, 21, 2, 1, C.iron[2]);
  },
  spring: (p) => {
    for (let i = 0; i < 90; i++) {
      const a = i * 0.24,
        r = 1 + i * 0.105;
      p.rect(11 + Math.cos(a) * r, 11 + Math.sin(a) * r, 2, 2, C.violet[i % 9 < 4 ? 4 : 3]);
    }
    p.rect(20, 11, 3, 5, C.brass[3]);
  },
  piston: (p) => {
    p.cylV(7, 9, 10, 13, C.iron);
    p.rect(6, 9, 12, 2, C.brass[3]);
    p.rect(6, 19, 12, 2, C.brass[2]);
    p.rect(11, 1, 3, 8, C.iron[4]);
    p.rect(8, 1, 9, 3, C.red[3]);
    p.rect(8, 1, 9, 1, C.red[4]);
  },
  whet: (p) => {
    p.poly(
      [
        [2, 14],
        [15, 5],
        [22, 10],
        [9, 20],
      ],
      C.cloth[3],
    );
    p.poly(
      [
        [2, 14],
        [15, 5],
        [22, 10],
        [9, 16],
      ],
      C.cloth[4],
    );
    p.poly(
      [
        [2, 14],
        [9, 17],
        [9, 21],
        [2, 18],
      ],
      C.cloth[2],
    );
    p.line(8, 12, 16, 8, '#ffffff');
  },
  skillCore: (p) => {
    p.gear(12, 12, 11, 10, C.brass, 0.1, { hole: 0.4 });
    p.ball(12, 12, 6, 6, C.aether);
  },
  gearCore: (p) => {
    p.gear(12, 12, 11, 8, C.iron, 0.1, { hole: 0.4 });
    p.ball(12, 12, 5, 5, C.violet);
  },
  gold: (p) => {
    p.ell(12, 14, 8, 7, C.brass[1]);
    p.ell(12, 12, 8, 7, C.brass[3]);
    p.ell(12, 12, 6, 5, C.brass[2]);
    p.poly(
      [
        [9, 10],
        [12, 8],
        [15, 10],
        [15, 14],
        [12, 16],
        [9, 14],
      ],
      C.brass[4],
    );
  },
  lifeFlask: vial(C.red.concat('#ffc0a0').slice(1)),
  spFlask: vial(C.aether),
};
// スキル：背景色つきの正方形
const S = (r, d) =>
  ic((p) => {
    for (let y = 0; y < 24; y++)
      for (let x = 0; x < 24; x++) {
        const q = Math.hypot(x - 12, y - 12);
        p.set(x, y, r[q < 7 ? 2 : q < 11.5 ? 1 : 0]);
      }
    d(p);
    p.rect(0, 0, 24, 1, r[2]);
    p.rect(0, 23, 24, 1, INK);
    p.rect(0, 0, 1, 24, r[2]);
    p.rect(23, 0, 1, 24, INK);
  }, true);
const E = C.ember,
  A = C.aether,
  I = C.iron;
const SK = {
  steamburst: () =>
    S(E.slice(0, 3), (p) => {
      p.poly(
        [
          [3, 12],
          [20, 4],
          [22, 12],
          [20, 20],
        ],
        E[2],
      );
      p.poly(
        [
          [4, 12],
          [18, 7],
          [19, 12],
          [18, 17],
        ],
        E[3],
      );
      p.poly(
        [
          [5, 12],
          [14, 10],
          [14, 14],
        ],
        E[4],
      );
      p.ell(18, 6, 3, 3, C.cream[3]);
      p.ell(20, 17, 2, 2, C.cream[3]);
    }),
  slam: () =>
    S(C.cloth, (p) => {
      p.box(6, 3, 12, 9, I, { m: 3 });
      p.rect(11, 0, 2, 3, C.wood[3]);
      p.line(12, 14, 4, 21, E[4]);
      p.line(12, 14, 20, 21, E[4]);
      p.line(12, 14, 12, 22, E[4], 2);
      p.line(8, 15, 2, 16, E[3]);
      p.line(16, 15, 22, 16, E[3]);
    }),
  whirl: () =>
    S(C.navy, (p) => {
      for (let i = 0; i < 60; i++) {
        const a = i * 0.1,
          r = 4 + i * 0.1;
        p.rect(12 + Math.cos(a) * r, 12 + Math.sin(a) * r, 2, 2, I[Math.min(5, 2 + (i >> 4))]);
      }
      p.gear(12, 12, 4, 6, C.brass);
    }),
  volley: () =>
    S(C.wood, (p) => {
      for (let i = -2; i <= 2; i++) {
        p.line(4, 12, 19, 12 + i * 4, C.brass[2]);
        p.rect(18, 11 + i * 4, 4, 2, I[5]);
      }
    }),
  arc: () =>
    S(A.slice(0, 3), (p) => {
      p.poly(
        [
          [13, 1],
          [5, 13],
          [11, 13],
          [8, 23],
          [19, 9],
          [13, 9],
          [17, 1],
        ],
        '#fff07a',
      );
      p.poly(
        [
          [13, 3],
          [8, 12],
          [13, 12],
          [11, 18],
          [16, 10],
          [11, 10],
        ],
        '#ffffff',
      );
    }),
  cryo: () =>
    S(C.navy, (p) => {
      p.ball(12, 13, 7, 7, ['#17466a', '#2a7fae', '#6ac4ea', '#c4f1ff', '#ffffff']);
      p.rect(10, 3, 5, 4, I[3]);
      for (let a = 0; a < 6; a++) p.line(12, 13, 12 + Math.cos((a * TAU) / 6) * 5, 13 + Math.sin((a * TAU) / 6) * 5, '#ffffff');
    }),
  oilslick: () =>
    S(C.wood, (p) => {
      p.ell(12, 16, 10, 5, C.oil[1]);
      p.ell(9, 15, 4, 1.5, C.oil[4]);
      p.poly(
        [
          [12, 2],
          [16, 9],
          [12, 13],
          [8, 9],
        ],
        C.oil[2],
      );
      p.set(11, 7, C.oil[4]);
    }),
  turret: () =>
    S(C.patina, (p) => {
      p.line(12, 13, 5, 21, I[3], 2);
      p.line(12, 13, 19, 21, I[3], 2);
      p.ball(11, 11, 6, 5, C.brass);
      p.rect(15, 9, 8, 3, I[4]);
      p.rect(9, 4, 5, 3, C.copper[3]);
    }),
  leap: () =>
    S(C.copper, (p) => {
      for (let i = 0; i < 24; i++) {
        const a = Math.PI + (i / 23) * Math.PI;
        p.rect(12 + Math.cos(a) * 8, 15 + Math.sin(a) * 10, 2, 2, i > 17 ? C.cream[4] : C.cream[2]);
      }
      p.poly(
        [
          [16, 13],
          [24, 13],
          [20, 19],
        ],
        C.cream[4],
      );
      p.line(14, 21, 23, 21, E[4], 2);
    }),
  magnet: () =>
    S(C.violet, (p) => {
      for (let a = 0; a < 20; a++) {
        const th = Math.PI + (a / 19) * Math.PI;
        p.rect(11 + Math.cos(th) * 6, 10 + Math.sin(th) * 6, 4, 4, C.red[3]);
      }
      p.rect(5, 11, 4, 7, C.red[3]);
      p.rect(17, 11, 4, 7, C.red[3]);
      p.rect(5, 17, 4, 4, I[5]);
      p.rect(17, 17, 4, 4, I[5]);
      p.line(11, 15, 13, 19, '#fff07a');
      p.line(13, 15, 11, 21, '#fff07a');
    }),
  overdrive: () =>
    S(C.red, (p) => {
      p.ell(12, 13, 9, 9, C.brass[2]);
      p.ell(12, 13, 7.6, 7.6, C.cream[4]);
      for (let a = 0; a < 7; a++) {
        const th = Math.PI * 0.8 + (a / 6) * Math.PI * 1.4;
        p.set(12 + Math.cos(th) * 6, 13 + Math.sin(th) * 6, INK);
      }
      p.line(12, 13, 17, 9, C.red[3], 2);
      p.ell(12, 13, 1.6, 1.6, INK);
    }),
};
const G = {
  multi: [C.patina, 6],
  wide: [C.copper, 8],
  heat: [C.ember, 9],
  volt: [['#5a4a10', '#8a7418', '#c9ac2c', '#fff07a', '#ffffff'], 7],
  frost: [C.navy, 8],
  thrift: [C.green, 10],
  haste: [C.brass, 12],
  leech: [C.red, 7],
  brutal: [C.iron, 6],
  echo: [C.violet, 9],
};

const cache = new Map();
function build(id) {
  if (GOODS[id]) return ic(GOODS[id]);
  if (SK[id]) return SK[id]();
  if (id.startsWith('g_')) {
    const [r, n] = G[id.slice(2)];
    return ic((p) => {
      p.gear(12, 12, 11, n, r, 0.1, { spokes: n > 8 ? 4 : 0, hole: 0.28 });
      p.ell(12, 12, 2, 2, C.brass[4]);
    });
  }
  const [baseId, u] = id.split('!'),
    b = BASE[baseId],
    tier = Number(baseId.slice(2)) - 1;
  if (EQ[b.type]) {
    const p = EQ[b.type](tier);
    return p;
  }
  // 武器は斜めに置く
  const w = weaponSprite(b.type, tier, !!u).px.rot(-Math.PI / 4),
    p = new Px(30, 30);
  const o = Math.round((w.w - 30) / 2);
  for (let y = 0; y < 30; y++) for (let x = 0; x < 30; x++) if (w.has(x + o, y + o)) p.d[y * 30 + x] = w.d[(y + o) * w.w + x + o];
  return p;
}
export function icon(id) {
  let c = cache.get(id);
  if (!c) {
    c = build(id).canvas();
    cache.set(id, c);
  }
  return c;
}
const urls = new Map();
export function iconURL(id) {
  let u = urls.get(id);
  if (!u) {
    u = icon(id).toDataURL();
    urls.set(id, u);
  }
  return u;
}
