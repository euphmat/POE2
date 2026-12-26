// 効果音と音楽。音源ファイルは使わず WebAudio で合成する
import { config } from './save.js';
import { R } from './util.js';

let ac = null,
  master,
  sfxBus,
  musBus,
  echo,
  noiseBuf;
export function initAudio() {
  if (ac) {
    if (ac.state === 'suspended') ac.resume();
    return;
  }
  const AC = globalThis.AudioContext || globalThis.webkitAudioContext;
  if (!AC) return;
  ac = new AC();
  master = ac.createDynamicsCompressor();
  master.threshold.value = -16;
  master.ratio.value = 5;
  master.connect(ac.destination);
  sfxBus = ac.createGain();
  musBus = ac.createGain();
  sfxBus.connect(master);
  musBus.connect(master);
  echo = ac.createDelay(1);
  echo.delayTime.value = 0.33;
  const fb = ac.createGain();
  fb.gain.value = 0.36;
  const lp = ac.createBiquadFilter();
  lp.type = 'lowpass';
  lp.frequency.value = 1600;
  echo.connect(lp);
  lp.connect(fb);
  fb.connect(echo);
  lp.connect(musBus);
  noiseBuf = ac.createBuffer(1, ac.sampleRate, ac.sampleRate);
  const d = noiseBuf.getChannelData(0);
  for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  setVolumes();
  setInterval(tick, 90);
}
export function setVolumes() {
  if (!ac) return;
  sfxBus.gain.value = config.sfx * 0.55;
  musBus.gain.value = config.music * 0.5;
}
export function suspendAudio(on) {
  if (ac) on ? ac.suspend() : ac.resume();
}

function env(g, t, a, peak, d) {
  g.gain.setValueAtTime(0.0001, t);
  g.gain.linearRampToValueAtTime(peak, t + a);
  g.gain.exponentialRampToValueAtTime(0.0001, t + a + d);
}
function tone(type, f0, f1, dur, vol, o = {}) {
  const t = ac.currentTime + (o.at || 0),
    os = ac.createOscillator(),
    g = ac.createGain();
  os.type = type;
  os.frequency.setValueAtTime(f0, t);
  os.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + dur);
  env(g, t, o.a ?? 0.004, vol, dur);
  os.connect(g);
  g.connect(o.bus || sfxBus);
  os.start(t);
  os.stop(t + dur + 0.05);
}
function noise(dur, vol, type, f0, f1, q = 1, o = {}) {
  const t = ac.currentTime + (o.at || 0),
    s = ac.createBufferSource(),
    f = ac.createBiquadFilter(),
    g = ac.createGain();
  s.buffer = noiseBuf;
  s.loop = true;
  f.type = type;
  f.Q.value = q;
  f.frequency.setValueAtTime(f0, t);
  f.frequency.exponentialRampToValueAtTime(Math.max(30, f1), t + dur);
  env(g, t, o.a ?? 0.003, vol, dur);
  s.connect(f);
  f.connect(g);
  g.connect(o.bus || sfxBus);
  s.start(t, Math.random());
  s.stop(t + dur + 0.05);
}
const v = (f, a = 0.08) => f * R.range(1 - a, 1 + a);
const SFX = {
  swing: () => noise(0.13, 0.3, 'bandpass', v(700), 1800, 1.2),
  swingH: () => noise(0.24, 0.42, 'bandpass', v(260), 900, 1),
  hit: () => {
    noise(0.07, 0.4, 'lowpass', v(2600), 400);
    tone('square', v(170), 70, 0.07, 0.22);
  },
  crit: () => {
    noise(0.12, 0.55, 'lowpass', 4200, 300);
    tone('square', v(240), 60, 0.14, 0.3);
    tone('triangle', v(1900), 900, 0.12, 0.22);
  },
  slam: () => {
    tone('sine', 130, 34, 0.34, 0.8);
    noise(0.26, 0.5, 'lowpass', 1300, 120);
  },
  shot: () => {
    noise(0.08, 0.45, 'highpass', v(1300), 700);
    tone('square', v(420), 90, 0.07, 0.22);
  },
  shotBig: () => {
    noise(0.2, 0.6, 'lowpass', 3400, 300);
    tone('sawtooth', 320, 50, 0.2, 0.34);
  },
  reload: () => {
    tone('square', 900, 700, 0.03, 0.14);
    tone('square', 1300, 1000, 0.03, 0.16, { at: 0.09 });
  },
  zap: () => {
    tone('sawtooth', v(1500), 220, 0.09, 0.15);
    noise(0.08, 0.25, 'highpass', 3200, 5200);
  },
  steam: () => noise(0.42, 0.42, 'bandpass', 3000, 1300, 0.7, { a: 0.02 }),
  sizzle: () => noise(0.12, 0.26, 'highpass', v(3000), 1800),
  ignite: () => noise(0.5, 0.5, 'bandpass', 400, 1500, 0.8, { a: 0.03 }),
  boom: () => {
    tone('sine', 110, 26, 0.55, 0.95);
    noise(0.5, 0.7, 'lowpass', 1700, 70);
  },
  freeze: () => {
    tone('triangle', 2100, 2900, 0.12, 0.18);
    tone('triangle', 2700, 3500, 0.16, 0.13, { at: 0.05 });
  },
  dodge: () => noise(0.17, 0.3, 'bandpass', 1300, 500, 0.8),
  leap: () => {
    noise(0.3, 0.35, 'bandpass', 500, 2300, 0.9);
  },
  ouch: () => {
    tone('square', v(190), 80, 0.12, 0.3);
    noise(0.08, 0.3, 'lowpass', 1200, 200);
  },
  death: () => {
    tone('sawtooth', 220, 32, 1.1, 0.4);
    noise(0.9, 0.35, 'lowpass', 900, 60);
  },
  die: () => {
    noise(0.16, 0.34, 'lowpass', v(1900), 180);
    tone('square', v(130), 45, 0.15, 0.2);
    for (let i = 0; i < 3; i++) tone('triangle', v(1500, 0.3), 900, 0.05, 0.07, { at: 0.08 + i * 0.06 });
  },
  bossdie: () => {
    for (let i = 0; i < 5; i++) {
      noise(0.5, 0.5, 'lowpass', 1500, 80, 1, { at: i * 0.22 });
      tone('sine', 120, 28, 0.45, 0.6, { at: i * 0.22 });
    }
  },
  coin: () => {
    tone('square', 1560, 1560, 0.04, 0.08);
    tone('square', 2090, 2090, 0.08, 0.08, { at: 0.05 });
  },
  pick: () => tone('triangle', v(700), 1000, 0.06, 0.18),
  pick2: () => {
    tone('triangle', 880, 880, 0.07, 0.18);
    tone('triangle', 1320, 1320, 0.12, 0.18, { at: 0.06 });
  },
  drop: () => {
    tone('triangle', v(1100), 700, 0.05, 0.13);
    tone('triangle', v(800), 600, 0.05, 0.1, { at: 0.07 });
  },
  raredrop: () => {
    [784, 1175, 1568].forEach((f, i) => tone('triangle', f, f, 0.45, 0.2, { at: i * 0.07 }));
  },
  click: () => tone('square', 660, 520, 0.03, 0.08),
  open: () => {
    tone('square', 320, 420, 0.05, 0.08);
    noise(0.09, 0.1, 'bandpass', 1500, 2400, 1);
  },
  err: () => tone('square', 170, 130, 0.13, 0.14),
  equip: () => {
    tone('square', 520, 400, 0.04, 0.13);
    noise(0.08, 0.22, 'highpass', 2500, 1500, 1, { at: 0.04 });
  },
  forge: () => {
    for (let i = 0; i < 3; i++) {
      tone('triangle', v(1750, 0.03), 1500, 0.35, 0.24, { at: i * 0.24 });
      noise(0.05, 0.42, 'highpass', 2600, 1800, 1, { at: i * 0.24 });
    }
  },
  valve: () => {
    for (let i = 0; i < 6; i++) tone('square', 200 + i * 26, 170, 0.06, 0.16, { at: i * 0.1 });
    noise(1.3, 0.5, 'bandpass', 900, 3600, 0.6, { at: 0.55, a: 0.12 });
  },
  gate: () => {
    tone('sawtooth', 62, 42, 1.7, 0.4);
    noise(1.6, 0.36, 'lowpass', 520, 180, 1, { a: 0.1 });
  },
  flask: () => {
    for (let i = 0; i < 4; i++) tone('sine', 420 + i * 120, 620 + i * 120, 0.07, 0.17, { at: i * 0.055 });
  },
  level: () => {
    [523, 659, 784, 1047].forEach((f, i) => {
      tone('triangle', f, f, 0.6, 0.23, { at: i * 0.09 });
      tone('square', f / 2, f / 2, 0.3, 0.06, { at: i * 0.09 });
    });
  },
  quest: () => {
    [392, 523, 659].forEach((f, i) => tone('triangle', f, f, 0.7, 0.2, { at: i * 0.13 }));
  },
  roar: () => {
    tone('sawtooth', 95, 42, 1.1, 0.5);
    tone('square', 71, 36, 1.1, 0.26);
    noise(1, 0.4, 'lowpass', 750, 140);
  },
  drill: () => {
    tone('sawtooth', 85, 250, 0.7, 0.24);
    noise(0.7, 0.26, 'bandpass', 400, 1700, 2);
  },
  tick: () => tone('square', 1900, 1400, 0.02, 0.09),
  meow: () => {
    tone('triangle', 640, 930, 0.14, 0.18);
    tone('triangle', 930, 520, 0.22, 0.16, { at: 0.14 });
  },
};
const last = {};
export function sfx(name) {
  if (!ac || ac.state !== 'running' || config.sfx <= 0) return;
  const t = ac.currentTime;
  if (last[name] && t - last[name] < 0.045) return;
  last[name] = t;
  SFX[name]?.();
}

// ---- 音楽：小さなシーケンサー ------------------------------------------------
const N = (m) => 440 * 2 ** ((m - 69) / 12);
// 音階上の番号で書く（短調）。null は休符
const MIN = [0, 2, 3, 5, 7, 8, 10];
const deg = (root, d) => root + MIN[((d % 7) + 7) % 7] + 12 * Math.floor(d / 7);
const TRACKS = {
  // オルゴールの三拍子
  town: {
    bpm: 92,
    len: 48,
    root: 57,
    play(i, t) {
      const ch = [0, 5, 3, 4][Math.floor(i / 12) % 4],
        b = i % 6;
      if (i % 6 === 0) bass(t, deg(33, ch), 0.9, 0.2);
      if (b === 2 || b === 4) for (const k of [0, 2, 4]) box(t, deg(57, ch + k), 0.05);
      const mel = [
        7,
        null,
        9,
        null,
        8,
        7,
        4,
        null,
        null,
        null,
        5,
        null,
        5,
        null,
        7,
        null,
        9,
        8,
        7,
        null,
        null,
        null,
        null,
        null,
        10,
        null,
        9,
        null,
        8,
        null,
        7,
        null,
        5,
        null,
        4,
        null,
        6,
        null,
        4,
        null,
        6,
        8,
        7,
        null,
        null,
        null,
        null,
        null,
      ][i % 48];
      if (mel !== null && loop % 3 !== 2) box(t, deg(69, mel), 0.15, true);
      if (i % 12 === 0)
        pad(
          t,
          [0, 2, 4].map((k) => deg(45, ch + k)),
          3.6,
          0.045,
        );
      if (b === 0 || b === 3) tickS(t, b ? 0.02 : 0.035);
    },
  },
  // 風と時計
  field: {
    bpm: 76,
    len: 64,
    root: 50,
    play(i, t) {
      const ch = [0, 0, 5, 6][Math.floor(i / 16) % 4];
      if (i % 16 === 0) {
        pad(
          t,
          [0, 4, 7, 8].map((k) => deg(38, ch + k)),
          6,
          0.06,
        );
        bass(t, deg(26, ch), 3, 0.2);
      }
      if (i % 4 === 0) tickS(t, 0.025);
      if (i % 4 === 2) tickS(t, 0.012);
      const mel = { 4: 9, 7: 8, 10: 7, 20: 11, 24: 9, 36: 8, 39: 9, 42: 4, 52: 7, 56: 5, 60: 6 }[i % 64];
      if (mel !== undefined && loop % 2 === 0) box(t, deg(62, mel), 0.11, true);
    },
  },
  // 低い唸りと、遠くの滴
  cave: {
    bpm: 60,
    len: 64,
    root: 45,
    play(i, t) {
      if (i % 32 === 0) {
        pad(t, [deg(33, 0), deg(33, 4), deg(33, i % 64 ? 8 : 7)], 9, 0.08);
        bass(t, deg(21, i % 64 ? 5 : 0), 6, 0.22);
      }
      if (Math.random() < 0.09) box(t, deg(69, Math.floor(Math.random() * 9)), 0.07, true);
      if (i % 16 === 0) thud(t, 0.18);
      if (i % 16 === 3) thud(t, 0.1);
      if (Math.random() < 0.03) clank(t, 0.03);
    },
  },
  // 掘削機の機関音
  boss: {
    bpm: 146,
    len: 64,
    root: 45,
    play(i, t) {
      const ch = [0, 0, 5, 4][Math.floor(i / 16) % 4],
        s = i % 16;
      if (s % 4 === 0) thud(t, 0.55);
      if (s % 8 === 4) clank(t, 0.14);
      if (s % 2 === 0) tickS(t, 0.05);
      bass(t, deg(33, ch) + (s % 4 === 3 ? 12 : 0), 0.13, 0.24, 'sawtooth');
      if (s === 0)
        pad(
          t,
          [0, 2, 4].map((k) => deg(45, ch + k)),
          1.7,
          0.08,
        );
      const mel = [7, null, null, 8, null, null, 9, null, 11, null, 9, null, 8, null, 7, null][s];
      if (mel !== null && loop % 2) lead(t, deg(57, mel + ch - (ch ? 3 : 0)), 0.08);
    },
  },
};
function box(t, m, vol, ec) {
  const f = N(m);
  for (const [k, g] of [
    [1, 1],
    [3.01, 0.25],
    [5.4, 0.08],
  ]) {
    const o = ac.createOscillator(),
      e = ac.createGain();
    o.type = 'sine';
    o.frequency.value = f * k;
    env(e, t, 0.003, vol * g, 1.1 / k ** 0.6);
    o.connect(e);
    e.connect(musBus);
    if (ec) e.connect(echo);
    o.start(t);
    o.stop(t + 1.4);
  }
}
function bass(t, m, d, vol, type = 'triangle') {
  const o = ac.createOscillator(),
    g = ac.createGain(),
    f = ac.createBiquadFilter();
  f.type = 'lowpass';
  f.frequency.value = 420;
  o.type = type;
  o.frequency.value = N(m);
  env(g, t, 0.012, vol, d);
  o.connect(f);
  f.connect(g);
  g.connect(musBus);
  o.start(t);
  o.stop(t + d + 0.1);
}
function pad(t, ms, d, vol) {
  for (const m of ms)
    for (const det of [-6, 6]) {
      const o = ac.createOscillator(),
        g = ac.createGain(),
        f = ac.createBiquadFilter();
      f.type = 'lowpass';
      f.frequency.value = 620;
      o.type = 'sawtooth';
      o.detune.value = det;
      o.frequency.value = N(m);
      g.gain.setValueAtTime(0.0001, t);
      g.gain.linearRampToValueAtTime(vol, t + d * 0.35);
      g.gain.linearRampToValueAtTime(0.0001, t + d);
      o.connect(f);
      f.connect(g);
      g.connect(musBus);
      o.start(t);
      o.stop(t + d + 0.05);
    }
}
function lead(t, m, vol) {
  const o = ac.createOscillator(),
    g = ac.createGain();
  o.type = 'square';
  o.frequency.value = N(m);
  env(g, t, 0.01, vol, 0.24);
  o.connect(g);
  g.connect(musBus);
  g.connect(echo);
  o.start(t);
  o.stop(t + 0.4);
}
function tickS(t, vol) {
  const s = ac.createBufferSource(),
    f = ac.createBiquadFilter(),
    g = ac.createGain();
  s.buffer = noiseBuf;
  f.type = 'bandpass';
  f.frequency.value = 5200;
  f.Q.value = 6;
  env(g, t, 0.001, vol * 3, 0.03);
  s.connect(f);
  f.connect(g);
  g.connect(musBus);
  s.start(t, Math.random());
  s.stop(t + 0.06);
}
function thud(t, vol) {
  const o = ac.createOscillator(),
    g = ac.createGain();
  o.frequency.setValueAtTime(120, t);
  o.frequency.exponentialRampToValueAtTime(38, t + 0.16);
  env(g, t, 0.003, vol, 0.22);
  o.connect(g);
  g.connect(musBus);
  o.start(t);
  o.stop(t + 0.3);
}
function clank(t, vol) {
  for (const f of [823, 1217, 1730]) {
    const o = ac.createOscillator(),
      g = ac.createGain();
    o.type = 'square';
    o.frequency.value = f;
    env(g, t, 0.001, vol * 0.5, 0.18);
    o.connect(g);
    g.connect(musBus);
    g.connect(echo);
    o.start(t);
    o.stop(t + 0.25);
  }
}

let track = null,
  step = 0,
  next = 0,
  loop = 0,
  want = null;
export function music(name) {
  want = name;
}
function tick() {
  if (!ac || ac.state !== 'running') return;
  if (want !== track) {
    track = want;
    step = 0;
    loop = 0;
    next = ac.currentTime + 0.5;
  }
  const tr = TRACKS[track];
  if (!tr || config.music <= 0) {
    next = ac.currentTime + 0.1;
    return;
  }
  const dt = (60 / tr.bpm / 4) * (track === 'town' ? 1.5 : 1);
  if (next < ac.currentTime - 0.5) next = ac.currentTime + 0.05;
  while (next < ac.currentTime + 0.25) {
    tr.play(step, next);
    next += dt;
    if (++step >= tr.len) {
      step = 0;
      loop++;
    }
  }
}
