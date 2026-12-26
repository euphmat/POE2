// キーボード・マウス・タッチ入力をひとつの状態にまとめる
const down = new Set();
const hit = new Set();
export const input = {
  mx: 0,
  my: 0, // 画面座標(CSS px)
  stick: null, // タッチの仮想スティック {x,y} -1..1
  touch: false,
  usedMouse: false,
  down: (k) => down.has(k),
  hit: (k) => hit.has(k),
  press(k) {
    if (!down.has(k)) hit.add(k);
    down.add(k);
  },
  release(k) {
    down.delete(k);
  },
  consume(k) {
    hit.delete(k);
  },
  endFrame() {
    hit.clear();
  },
  clear() {
    down.clear();
    hit.clear();
    this.stick = null;
  },
  axis() {
    if (this.stick) return this.stick;
    const x = (down.has('KeyD') || down.has('ArrowRight') ? 1 : 0) - (down.has('KeyA') || down.has('ArrowLeft') ? 1 : 0);
    const y = (down.has('KeyS') || down.has('ArrowDown') ? 1 : 0) - (down.has('KeyW') || down.has('ArrowUp') ? 1 : 0);
    if (!x && !y) return { x: 0, y: 0 };
    const l = Math.hypot(x, y);
    return { x: x / l, y: y / l };
  },
};
export function initInput(canvas, onKey) {
  addEventListener('keydown', (e) => {
    if (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA') return;
    if (['Tab', 'Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'AltLeft'].includes(e.code)) e.preventDefault();
    if (e.repeat) return;
    if (onKey(e.code)) return; // UI側が処理した
    input.press(e.code);
  });
  addEventListener('keyup', (e) => input.release(e.code));
  addEventListener('blur', () => input.clear());
  canvas.addEventListener('pointerdown', (e) => {
    if (e.pointerType === 'touch') return;
    input.usedMouse = true;
    input.mx = e.clientX;
    input.my = e.clientY;
    input.press(e.button === 2 ? 'MouseR' : e.button === 1 ? 'MouseM' : 'MouseL');
  });
  addEventListener('pointerup', (e) => {
    if (e.pointerType === 'touch') return;
    input.release(e.button === 2 ? 'MouseR' : e.button === 1 ? 'MouseM' : 'MouseL');
  });
  addEventListener('pointermove', (e) => {
    if (e.pointerType === 'touch') return;
    input.mx = e.clientX;
    input.my = e.clientY;
    input.usedMouse = true;
  });
  addEventListener('contextmenu', (e) => e.preventDefault());
}
