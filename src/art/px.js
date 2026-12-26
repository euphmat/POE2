// ドット絵を手続き的に描くための小さなキャンバス。
// 画像ファイルを一切使わず、起動時にすべてのスプライトをここから生成する。
import { u32, INK } from './palette.js';
import { hash2 } from '../core/util.js';

const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5].map((v) => (v + 0.5) / 16 - 0.5);

export class Px {
  constructor(w, h) {
    this.w = w;
    this.h = h;
    this.d = new Uint32Array(w * h);
  }
  set(x, y, c) {
    x |= 0;
    y |= 0;
    if (x >= 0 && y >= 0 && x < this.w && y < this.h) this.d[y * this.w + x] = c ? u32(c) : 0;
    return this;
  }
  has(x, y) {
    return x >= 0 && y >= 0 && x < this.w && y < this.h && this.d[y * this.w + x] !== 0;
  }
  rect(x, y, w, h, c) {
    const v = c ? u32(c) : 0;
    x = Math.round(x);
    y = Math.round(y);
    for (let j = Math.max(0, y); j < Math.min(this.h, y + h); j++)
      for (let i = Math.max(0, x); i < Math.min(this.w, x + w); i++) this.d[j * this.w + i] = v;
    return this;
  }
  line(x0, y0, x1, y1, c, th = 1) {
    const n = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0), 1);
    for (let i = 0; i <= n; i++) {
      const x = Math.round(x0 + ((x1 - x0) * i) / n),
        y = Math.round(y0 + ((y1 - y0) * i) / n);
      if (th === 1) this.set(x, y, c);
      else this.rect(x - (th >> 1), y - (th >> 1), th, th, c);
    }
    return this;
  }
  ell(cx, cy, rx, ry, c) {
    for (let y = Math.floor(cy - ry); y <= cy + ry; y++)
      for (let x = Math.floor(cx - rx); x <= cx + rx; x++) {
        const dx = (x + 0.5 - cx) / rx,
          dy = (y + 0.5 - cy) / ry;
        if (dx * dx + dy * dy <= 1) this.set(x, y, c);
      }
    return this;
  }
  /** ディザ付きで陰影をつけた球 */
  ball(cx, cy, rx, ry, ramp, o = {}) {
    const n = ramp.length,
      lx = o.lx ?? -0.5,
      ly = o.ly ?? -0.65,
      dith = o.d ?? 0.7;
    for (let y = Math.floor(cy - ry); y <= cy + ry; y++)
      for (let x = Math.floor(cx - rx); x <= cx + rx; x++) {
        const dx = (x + 0.5 - cx) / rx,
          dy = (y + 0.5 - cy) / ry,
          q = dx * dx + dy * dy;
        if (q > 1) continue;
        const nz = Math.sqrt(1 - q);
        let v = (dx * lx + dy * ly + nz * 0.6) * 0.62 + 0.36;
        v = v * n + BAYER[(y & 3) * 4 + (x & 3)] * dith;
        this.set(x, y, ramp[Math.max(0, Math.min(n - 1, Math.floor(v)))]);
      }
    return this;
  }
  /** 上が明るく下が暗い箱 */
  box(x, y, w, h, r, o = {}) {
    const m = o.m ?? 2;
    this.rect(x, y, w, h, r[m]);
    this.rect(x, y, w, 1, r[Math.min(m + 1, r.length - 1)]);
    this.rect(x, y + h - 1, w, 1, r[Math.max(m - 1, 0)]);
    if (w > 3) this.rect(x + w - 1, y, 1, h, r[Math.max(m - 1, 0)]);
    return this;
  }
  /** 縦向きの円筒（煙突・ボイラー） */
  cylV(x, y, w, h, ramp) {
    const n = ramp.length;
    for (let i = 0; i < w; i++) {
      const u = (i + 0.5) / w;
      const v = Math.sin(Math.pow(u, 0.75) * Math.PI);
      for (let j = 0; j < h; j++) {
        const k = v * (n - 0.4) + BAYER[((y + j) & 3) * 4 + ((x + i) & 3)] * 0.6;
        this.set(x + i, y + j, ramp[Math.max(0, Math.min(n - 1, Math.floor(k)))]);
      }
    }
    return this;
  }
  /** 横向きの円筒（配管・機関車） */
  cylH(x, y, w, h, ramp) {
    const n = ramp.length;
    for (let j = 0; j < h; j++) {
      const u = (j + 0.5) / h;
      const v = Math.sin(Math.pow(u, 0.7) * Math.PI);
      for (let i = 0; i < w; i++) {
        const k = v * (n - 0.4) + BAYER[((y + j) & 3) * 4 + ((x + i) & 3)] * 0.5;
        this.set(x + i, y + j, ramp[Math.max(0, Math.min(n - 1, Math.floor(k)))]);
      }
    }
    return this;
  }
  poly(pts, c) {
    let y0 = Infinity,
      y1 = -Infinity;
    for (const p of pts) {
      y0 = Math.min(y0, p[1]);
      y1 = Math.max(y1, p[1]);
    }
    for (let y = Math.floor(y0); y <= y1; y++) {
      const xs = [];
      for (let i = 0; i < pts.length; i++) {
        const [ax, ay] = pts[i],
          [bx, by] = pts[(i + 1) % pts.length];
        const yy = y + 0.5;
        if ((ay <= yy && by > yy) || (by <= yy && ay > yy)) xs.push(ax + ((yy - ay) / (by - ay)) * (bx - ax));
      }
      xs.sort((a, b) => a - b);
      for (let i = 0; i + 1 < xs.length; i += 2) for (let x = Math.round(xs[i]); x < Math.round(xs[i + 1]); x++) this.set(x, y, c);
    }
    return this;
  }
  /** 歯車。ang で回転 */
  gear(cx, cy, r, teeth, ramp, ang = 0, o = {}) {
    const hole = o.hole ?? 0.3,
      spokes = o.spokes ?? 0;
    for (let y = Math.floor(cy - r - 2); y <= cy + r + 2; y++)
      for (let x = Math.floor(cx - r - 2); x <= cx + r + 2; x++) {
        const dx = x + 0.5 - cx,
          dy = y + 0.5 - cy,
          q = Math.hypot(dx, dy);
        const a = Math.atan2(dy, dx) - ang;
        const tooth = Math.cos(a * teeth) > 0 ? r : r * 0.8;
        if (q > tooth) continue;
        if (q < r * hole) continue;
        if (spokes && q > r * (hole + 0.16) && q < r * 0.58 && Math.cos(a * spokes) < 0.45) continue;
        let k = 2 - (dx + dy) / (r * 1.5) + (q > r * 0.62 && q < r * 0.72 ? -0.7 : 0) + BAYER[(y & 3) * 4 + (x & 3)] * 0.5;
        this.set(x, y, ramp[Math.max(1, Math.min(ramp.length - 1, Math.round(k)))]);
      }
    return this;
  }
  rivets(x, y, w, h, step, c) {
    for (let i = x; i <= x + w; i += step) {
      this.set(i, y, c);
      this.set(i, y + h, c);
    }
    for (let j = y; j <= y + h; j += step) {
      this.set(x, j, c);
      this.set(x + w, j, c);
    }
    return this;
  }
  /** 不透明部分だけに汚れ・粒を散らす */
  speckle(x, y, w, h, c, p, seed = 1) {
    for (let j = y; j < y + h; j++) for (let i = x; i < x + w; i++) if (this.has(i, j) && hash2(i, j, seed) < p) this.set(i, j, c);
    return this;
  }
  /** 外周1pxの縁取り */
  outline(c = INK, diag = false) {
    const { w, h } = this,
      src = this.d.slice(),
      v = u32(c);
    const at = (x, y) => x >= 0 && y >= 0 && x < w && y < h && src[y * w + x] !== 0;
    for (let y = 0; y < h; y++)
      for (let x = 0; x < w; x++) {
        if (src[y * w + x]) continue;
        if (
          at(x - 1, y) ||
          at(x + 1, y) ||
          at(x, y - 1) ||
          at(x, y + 1) ||
          (diag && (at(x - 1, y - 1) || at(x + 1, y - 1) || at(x - 1, y + 1) || at(x + 1, y + 1)))
        )
          this.d[y * w + x] = v;
      }
    return this;
  }
  /** 文字列でドットを直接打つ。'.' は透明 */
  map(rows, pal, ox = 0, oy = 0) {
    rows.forEach((row, y) => {
      for (let x = 0; x < row.length; x++) {
        const c = pal[row[x]];
        if (c) this.set(ox + x, oy + y, c);
      }
    });
    return this;
  }
  blit(src, ox, oy, flip = false) {
    for (let y = 0; y < src.h; y++)
      for (let x = 0; x < src.w; x++) {
        const v = src.d[y * src.w + (flip ? src.w - 1 - x : x)];
        const X = x + ox,
          Y = y + oy;
        if (v && X >= 0 && Y >= 0 && X < this.w && Y < this.h) this.d[Y * this.w + X] = v;
      }
    return this;
  }
  rot(ang) {
    const s = Math.ceil(Math.hypot(this.w, this.h)),
      out = new Px(s, s);
    const c = Math.cos(-ang),
      n = Math.sin(-ang);
    for (let y = 0; y < s; y++)
      for (let x = 0; x < s; x++) {
        const dx = x + 0.5 - s / 2,
          dy = y + 0.5 - s / 2;
        const sx = Math.floor(dx * c - dy * n + this.w / 2),
          sy = Math.floor(dx * n + dy * c + this.h / 2);
        if (sx >= 0 && sy >= 0 && sx < this.w && sy < this.h) out.d[y * s + x] = this.d[sy * this.w + sx];
      }
    return out;
  }
  canvas() {
    const cv = document.createElement('canvas');
    cv.width = this.w;
    cv.height = this.h;
    const ctx = cv.getContext('2d');
    ctx.putImageData(new ImageData(new Uint8ClampedArray(this.d.buffer), this.w, this.h), 0, 0);
    return cv;
  }
}

/** 白く塗りつぶした版（被弾フラッシュ用） */
export function tint(cv, color) {
  const o = document.createElement('canvas');
  o.width = cv.width;
  o.height = cv.height;
  const c = o.getContext('2d');
  c.drawImage(cv, 0, 0);
  c.globalCompositeOperation = 'source-in';
  c.fillStyle = color;
  c.fillRect(0, 0, o.width, o.height);
  return o;
}
