// セーブデータの読み書き（localStorage）
const KEY = 'poe2-sootbound-save';
const CFG = 'poe2-sootbound-config';
export const SAVE_VERSION = 1;

export function loadSave() {
  try {
    const s = JSON.parse(localStorage.getItem(KEY));
    return s && s.v === SAVE_VERSION ? s : null;
  } catch {
    return null;
  }
}
export function writeSave(data) {
  try {
    localStorage.setItem(KEY, JSON.stringify({ v: SAVE_VERSION, at: Date.now(), ...data }));
    return true;
  } catch {
    return false;
  }
}
export function clearSave() {
  try {
    localStorage.removeItem(KEY);
  } catch {
    /* 保存不可の環境 */
  }
}
export const config = { sfx: 0.7, music: 0.45, shake: 1, autoAim: false, hint: true };
export function loadConfig() {
  try {
    Object.assign(config, JSON.parse(localStorage.getItem(CFG)) || {});
  } catch {
    /* 既定値のまま */
  }
}
export function saveConfig() {
  try {
    localStorage.setItem(CFG, JSON.stringify(config));
  } catch {
    /* 保存不可の環境 */
  }
}

/** 探索済みマップ(0/1配列)をランレングスで文字列化する */
export function packBits(arr) {
  const out = [];
  let cur = 0,
    run = 0;
  for (let i = 0; i < arr.length; i++) {
    const b = arr[i] ? 1 : 0;
    if (b === cur) run++;
    else {
      out.push(run.toString(36));
      cur = b;
      run = 1;
    }
  }
  out.push(run.toString(36));
  return out.join(',');
}
export function unpackBits(str, len) {
  const arr = new Uint8Array(len);
  let i = 0,
    cur = 0;
  for (const n of str.split(',')) {
    const run = parseInt(n, 36);
    if (cur) arr.fill(1, i, i + run);
    i += run;
    cur ^= 1;
  }
  return arr;
}
