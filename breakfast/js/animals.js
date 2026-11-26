// 像素小动物：猫、兔子、小熊、青蛙、小鸟。14×20 格，一格画成 P 个设计像素，
// 描边是自动沿着外形加的一圈深色，眼睛和表情另画，这样换表情不用重画整只。
'use strict';
const W = 14, H = 20;
export const ANIMAL = { w: W, h: H };

export const KINDS = {
  cat: [{ b: '#e09f60', l: '#f7e4c6', p: '#ee9d92' }, { b: '#a9a19e', l: '#efe8de', p: '#eaa097' }],
  rabbit: [{ b: '#f2ebe0', l: '#ffffff', p: '#f0a29d' }, { b: '#caa180', l: '#f3e2cc', p: '#ee9f97' }],
  bear: [{ b: '#a26e48', l: '#e2c39b', p: '#e59585' }, { b: '#e2c597', l: '#f8ecd6', p: '#ec9c90' }],
  frog: [{ b: '#91bd6c', l: '#e4ecbf', p: '#e8958a' }, { b: '#7bb8a6', l: '#daeee2', p: '#e8958a' }],
  bird: [{ b: '#7da2c6', l: '#f3e8d8', p: '#ee9d94' }, { b: '#ecc556', l: '#fbefd2', p: '#ef9a8e' }],
};
const OUTLINE = '#3b3134', EYE = '#2b2427';

// 每种动物：在格子上填色，返回眼睛位置和嘴的位置
function shape(kind, g) {
  const f = (x, y, w, h, ch) => { for (let j = y; j < y + h; j++) for (let i = x; i < x + w; i++) if (i >= 0 && i < W && j >= 0 && j < H) g[j][i] = ch; };
  const head = (y0, x0 = 2, w = 10, h = 7) => { f(x0 + 1, y0, w - 2, h, 'b'); f(x0, y0 + 1, w, h - 2, 'b'); };
  const body = (y0, wide = 8) => { const x0 = 7 - wide / 2; f(x0, y0, wide, H - y0, 'b'); f(x0 + 2, y0 + 1, wide - 4, H - y0 - 1, 'l'); };
  if (kind === 'cat') {
    f(3, 2, 1, 2, 'b'); f(4, 3, 1, 1, 'b'); f(10, 2, 1, 2, 'b'); f(9, 3, 1, 1, 'b');
    head(4); f(3, 3, 1, 1, 'p'); f(10, 3, 1, 1, 'p');
    f(5, 9, 4, 1, 'l'); f(6, 8, 2, 1, 'p');
    body(11); return { eyes: [[4, 6], [9, 6]], mouth: [6, 9], cheeks: [[3, 8], [10, 8]] };
  }
  if (kind === 'rabbit') {
    f(4, 0, 2, 5, 'b'); f(8, 0, 2, 5, 'b'); f(5, 1, 1, 3, 'p'); f(8, 1, 1, 3, 'p');
    head(5); f(5, 10, 4, 1, 'l'); f(6, 9, 2, 1, 'p');
    body(12, 8); return { eyes: [[4, 7], [9, 7]], mouth: [6, 10], cheeks: [[3, 9], [10, 9]] };
  }
  if (kind === 'bear') {
    f(2, 3, 3, 2, 'b'); f(9, 3, 3, 2, 'b'); f(3, 4, 1, 1, 'p'); f(10, 4, 1, 1, 'p');
    head(4); f(5, 8, 4, 2, 'l'); f(6, 8, 2, 1, 'n');
    body(11, 10); return { eyes: [[4, 6], [9, 6]], mouth: [6, 9], cheeks: [[3, 8], [10, 8]] };
  }
  if (kind === 'frog') {
    f(2, 3, 4, 3, 'b'); f(8, 3, 4, 3, 'b');
    head(5, 2, 10, 6); f(4, 9, 6, 1, 'l');
    body(11, 10); return { eyes: [[3, 3], [10, 3]], eyeW: 2, mouth: [5, 9], mouthW: 4, cheeks: [[2, 8], [11, 8]] };
  }
  // bird
  f(6, 2, 2, 2, 'b'); f(7, 1, 1, 1, 'b');
  head(4); f(4, 7, 6, 3, 'l');
  f(6, 8, 2, 1, 'k');
  body(11, 10); f(2, 12, 2, 5, 'w'); f(10, 12, 2, 5, 'w');
  return { eyes: [[4, 6], [9, 6]], mouth: null, cheeks: [[3, 8], [10, 8]] };
}

const cache = new Map();
export function animalSprite(kind, pal, mood, frame = 0) {
  const key = kind + JSON.stringify(pal) + mood + frame;
  if (cache.has(key)) return cache.get(key);
  const g = Array.from({ length: H }, () => Array(W).fill('.'));
  const info = shape(kind, g);
  // 自动描边
  const filled = (i, j) => i >= 0 && i < W && j >= 0 && j < H && g[j][i] !== '.' && g[j][i] !== 'o';
  for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) if (g[j][i] === '.' && (filled(i - 1, j) || filled(i + 1, j) || filled(i, j - 1) || filled(i, j + 1))) g[j][i] = 'o';
  const cv = document.createElement('canvas'); cv.width = W; cv.height = H;
  const c = cv.getContext('2d');
  const col = { b: pal.b, l: pal.l, p: pal.p, o: OUTLINE, n: '#5a3a30', k: '#e8943e', w: shade(pal.b, -0.12) };
  for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) { const ch = g[j][i]; if (ch === '.') continue; c.fillStyle = col[ch] || pal.b; c.fillRect(i, j, 1, 1); }
  // 走路：身子下半截左右轮流缩一格（藏在柜台后面，只是轻轻颠）
  const px = (x, y, color, w = 1, h = 1) => { c.fillStyle = color; c.fillRect(x, y, w, h); };
  const [[lx, ly], [rx, ry]] = info.eyes, ew = info.eyeW || 1;
  if (mood === 'happy') {
    for (const [x, y] of info.eyes) { px(x, y, EYE, ew, 1); px(x - 1, y + 1, EYE); px(x + ew, y + 1, EYE); }
    for (const [x, y] of info.cheeks) px(x, y, pal.p);
  } else if (mood === 'frown') {
    px(lx - 1, ly - 1, EYE, 2, 1); px(rx, ry - 1, EYE, 2, 1);
    for (const [x, y] of info.eyes) px(x, y + 1, EYE, ew, 1);
    if (info.mouth) px(info.mouth[0], info.mouth[1] + 1, EYE, info.mouthW || 2, 1);
  } else if (mood === 'blink') {
    for (const [x, y] of info.eyes) px(x, y + 1, EYE, ew, 1);
  } else if (mood === 'shiftyL' || mood === 'shiftyR') {
    const d = mood === 'shiftyL' ? -1 : 1;
    for (const [x, y] of info.eyes) { px(x, y, shade(pal.b, -0.3), ew, 1); px(x + d, y + 1, EYE, ew, 1); }
  } else {
    for (const [x, y] of info.eyes) px(x, y, EYE, ew, 2);
  }
  cache.set(key, cv);
  return cv;
}
function shade(hex, k) {
  const n = parseInt(hex.slice(1), 16); let r = n >> 16 & 255, g = n >> 8 & 255, b = n & 255;
  const f = v => Math.max(0, Math.min(255, Math.round(k < 0 ? v * (1 + k) : v + (255 - v) * k)));
  return `rgb(${f(r)},${f(g)},${f(b)})`;
}
