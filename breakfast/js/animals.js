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

// 店里的猫猫员工：和客人猫同一套画法（同样的头、耳朵、自动描边），系橘色围裙，露出两只脚，站在台面这一侧
// pose：idle 站着 / reachL reachR 朝左上、右上伸一只爪 / shrug 盘子满了，两手一摊
// coat：花色，只换配色和几格花纹，格子、围裙、脚、姿势都一样
export const STAFF = { w: 16, h: 21 };
const APRON = { a: '#e3863e', s: '#b5622c' };
// b 毛、l 嘴边和爪尖、p 耳朵里和鼻子、m n 两种花纹色、o 描边、eye 眼睛
export const CAT_COATS = {
  gray:   { name: '深灰', b: '#78707b', l: '#f1e9dd', p: '#ee9d92' },
  orange: { name: '橘', b: '#ecb57c', l: '#fbf0de', p: '#ee9d92', m: '#d98a4a' },
  black:  { name: '黑', b: '#47414b', l: '#6b6470', p: '#d98c86', o: '#1b1619', eye: '#e8c45a' },
  white:  { name: '白', b: '#fbf7f1', l: '#ffffff', p: '#f2a39b', o: '#5a4c4c' },
  tabby:  { name: '狸花', b: '#9d8d7b', l: '#efe5d6', p: '#e99a8f', m: '#54473f' },
  calico: { name: '三花', b: '#fbf7f1', l: '#ffffff', p: '#f2a39b', o: '#5a4c4c', m: '#e39a55', n: '#3d3437' },
  cow:    { name: '奶牛', b: '#fbf7f1', l: '#ffffff', p: '#f2a39b', o: '#5a4c4c', n: '#3d3437' },
};
export const COAT_KEYS = Object.keys(CAT_COATS);
// 花纹：每一项 [x, y, 宽, 高, 色]，只盖在毛（b）上，不碰眼睛、鼻子、围裙；眼睛那两格（5,6-7 / 10,6-7）永远空着
const COAT_MARKS = {
  orange: [[6, 4, 1, 1, 'm'], [9, 4, 1, 1, 'm'], [7, 4, 2, 1, 'm']],                                   // 额头一道浅一点的橘纹
  tabby: [[6, 4, 1, 2, 'm'], [9, 4, 1, 2, 'm'], [7, 4, 2, 1, 'm'], [3, 7, 1, 1, 'm'], [12, 7, 1, 1, 'm'],
    [5, 12, 1, 1, 'm'], [10, 13, 1, 1, 'm'], [4, 13, 1, 1, 'm'], [11, 13, 1, 1, 'm']],                    // 额头的 M、两腮各一道、肩和胳膊各一道
  calico: [[4, 2, 1, 2, 'm'], [5, 3, 1, 1, 'm'], [4, 4, 2, 1, 'm'], [3, 5, 2, 1, 'm'], [3, 6, 1, 1, 'm'],
    [11, 2, 1, 1, 'n'], [10, 3, 1, 1, 'n'], [10, 4, 2, 1, 'n'], [11, 5, 2, 1, 'n'],
    [10, 12, 1, 2, 'm'], [9, 18, 2, 1, 'n']],                                                             // 左耳一块橘、右耳一块黑、身侧一点橘、一只黑脚
  cow: [[4, 2, 1, 2, 'n'], [5, 3, 1, 1, 'n'], [4, 4, 2, 1, 'n'], [3, 5, 2, 1, 'n'], [3, 6, 1, 1, 'n'],
    [11, 5, 2, 1, 'n'], [12, 6, 1, 1, 'n'], [10, 12, 1, 2, 'n'], [5, 18, 2, 1, 'n']],               // 左耳连额角一块黑、右边头侧一小块（离眼睛隔一格）、身侧一块、一只黑脚
};
const staffCache = new Map();
export function staffCatSprite(pose = 'idle', blink = false, coat = 'gray') {
  const C = CAT_COATS[coat] || CAT_COATS.gray;
  const key = pose + (blink ? 1 : 0) + coat;
  if (staffCache.has(key)) return staffCache.get(key);
  const SW = STAFF.w, SH = STAFF.h, g = Array.from({ length: SH }, () => Array(SW).fill('.'));
  const f = (x, y, w, h, ch) => { for (let j = y; j < y + h; j++) for (let i = x; i < x + w; i++) if (i >= 0 && i < SW && j >= 0 && j < SH) g[j][i] = ch; };
  // 头：客人猫那颗头整体右移一格
  f(4, 2, 1, 2, 'b'); f(5, 3, 1, 1, 'b'); f(11, 2, 1, 2, 'b'); f(10, 3, 1, 1, 'b');
  f(4, 4, 8, 7, 'b'); f(3, 5, 10, 5, 'b'); f(4, 3, 1, 1, 'p'); f(11, 3, 1, 1, 'p');
  f(6, 9, 4, 1, 'l'); f(7, 8, 2, 1, 'p');
  // 身子和围裙：脖子上两根带子，胸前一块，腰上一道系带，下摆带个小口袋
  f(5, 11, 6, 7, 'b');
  f(6, 11, 1, 1, 's'); f(9, 11, 1, 1, 's'); f(6, 12, 4, 2, 'a'); f(5, 14, 6, 1, 's'); f(5, 15, 6, 3, 'a'); f(7, 16, 2, 1, 's');
  // 两只脚
  f(5, 18, 2, 1, 'b'); f(9, 18, 2, 1, 'b'); f(5, 19, 2, 1, 'l'); f(9, 19, 2, 1, 'l');
  // 胳膊
  const armDown = x => { f(x, 12, 1, 3, 'b'); f(x, 15, 1, 1, 'l'); };
  // 伸爪：先平着出肩，再离开脑袋一格往上举，爪尖是浅色；摊手：胳膊平着往外，爪心朝上。d=1 是右手，-1 是左手（左右对称：x 和 15-x）
  const M = (x, w, d) => d > 0 ? x : 15 - x - w + 1;
  const armUp = d => { f(M(11, 2, d), 12, 2, 1, 'b'); f(M(13, 1, d), 10, 1, 3, 'b'); f(M(14, 1, d), 8, 1, 3, 'b'); f(M(14, 1, d), 7, 1, 1, 'l'); };
  const armOut = d => { f(M(11, 3, d), 13, 3, 1, 'b'); f(M(14, 1, d), 12, 1, 2, 'b'); f(M(14, 1, d), 11, 1, 1, 'l'); };
  if (pose === 'reachL') { armUp(-1); armDown(11); }
  else if (pose === 'reachR') { armDown(4); armUp(1); }
  else if (pose === 'shrug') { armOut(-1); armOut(1); }
  else { armDown(4); armDown(11); }
  // 花纹：只盖在毛上（胳膊换姿势挪走了的那几格就自然不画）
  for (const [x, y, w, h, ch] of COAT_MARKS[coat] || []) for (let j = y; j < y + h; j++) for (let i = x; i < x + w; i++) if (g[j] && g[j][i] === 'b') g[j][i] = ch;
  const filled = (i, j) => i >= 0 && i < SW && j >= 0 && j < SH && g[j][i] !== '.' && g[j][i] !== 'o';
  for (let j = 0; j < SH; j++) for (let i = 0; i < SW; i++) if (g[j][i] === '.' && (filled(i - 1, j) || filled(i + 1, j) || filled(i, j - 1) || filled(i, j + 1))) g[j][i] = 'o';
  const col = Object.assign({ o: OUTLINE }, APRON, C);
  const cv = document.createElement('canvas'); cv.width = SW; cv.height = SH;
  const c = cv.getContext('2d');
  for (let j = 0; j < SH; j++) for (let i = 0; i < SW; i++) { const ch = g[j][i]; if (ch === '.') continue; c.fillStyle = col[ch]; c.fillRect(i, j, 1, 1); }
  const px = (x, y, w = 1, h = 1) => { c.fillStyle = C.eye || EYE; c.fillRect(x, y, w, h); };
  // 眼睛：平时两格高的竖眼；眨眼、摊手时闭成一条线
  for (const x of [5, 10]) { if (pose === 'shrug') px(x - (x < 8 ? 1 : 0), 7, 2, 1); else if (blink) px(x, 7); else px(x, 6, 1, 2); }
  staffCache.set(key, cv);
  return cv;
}
// 面板里选花色用的小猫头：站姿那张的头（第 1 到 11 行、第 2 到 13 列，带描边）
export function staffCatHead(coat) {
  const src = staffCatSprite('idle', false, coat), cv = document.createElement('canvas'); cv.width = 12; cv.height = 11;
  cv.getContext('2d').drawImage(src, 2, 1, 12, 11, 0, 0, 12, 11);
  return cv;
}

// 捣乱的猫把自己卷成一条寿司：从切口那头看，外圈海苔、一圈米饭、正中是猫脸，耳朵从卷顶上钻出来，尾巴从右边甩出来
// open 0–1：被点开了多少。海苔从右下角往上一格格揭开，揭下来的那截平铺在下面；开过一半米饭也开始掉
export const ROLL = { w: 24, h: 21, cx: 11, cy: 11 };
const NORI = { g: '#2e3a2c', h: '#4f6247', r: '#fbf8ef', q: '#e2dac8' };
const rollCache = new Map();
export function catRollSprite(coat = 'gray', open = 0, blink = false) {
  const C = CAT_COATS[coat] || CAT_COATS.gray, u = Math.round(Math.max(0, Math.min(1, open)) * 10) / 10;
  const key = coat + u + (blink ? 1 : 0);
  if (rollCache.has(key)) return rollCache.get(key);
  const RW = ROLL.w, RH = ROLL.h, g = Array.from({ length: RH }, () => Array(RW).fill('.'));
  const f = (x, y, w, h, ch) => { for (let j = y; j < y + h; j++) for (let i = x; i < x + w; i++) if (i >= 0 && i < RW && j >= 0 && j < RH) g[j][i] = ch; };
  const TAU = Math.PI * 2;
  for (let j = 0; j < RH; j++) for (let i = 0; i < RW; i++) {
    const dx = i + .5 - ROLL.cx, dy = j + .5 - ROLL.cy, r = Math.hypot(dx, dy);
    const ang = (Math.atan2(dx, dy) + TAU) % TAU;   // 0 是正下方，往右往上转
    if (r <= 3.9) g[j][i] = 'b';
    else if (r <= 4.9) g[j][i] = 'o';   // 脸外一圈描边：白猫、三花的脸和米饭一个颜色，不描就糊在一起
    else if (r <= 6.4) { if (!(u > .5 && ang < (u - .5) * 2 * TAU * .7)) g[j][i] = (i * 7 + j * 3) % 11 === 0 ? 'q' : 'r'; }
    else if (r <= 8.6) { if (!(ang < u * TAU * .9)) g[j][i] = r > 7.6 && ang > TAU * .55 && ang < TAU * .68 ? 'h' : 'g'; }
  }
  // 揭下来的海苔平铺在卷底下，往右伸出去
  if (u > 0) f(ROLL.cx, RH - 1, Math.round(u * 12), 1, 'g');
  // 耳朵（和员工猫同一种耳朵，左右对称），尾巴从右边甩出来往上卷，尾巴尖浅色
  f(7, 1, 1, 2, 'b'); f(8, 2, 1, 1, 'b'); f(7, 2, 1, 1, 'p');
  f(14, 1, 1, 2, 'b'); f(13, 2, 1, 1, 'b'); f(14, 2, 1, 1, 'p');
  f(20, 12, 2, 1, 'b'); f(21, 11, 1, 1, 'b'); f(22, 9, 1, 2, 'b'); f(22, 8, 1, 1, 'l');
  // 小小一张脸上也要认得出是哪只：橘和狸花额头一道纹，三花、奶牛的耳朵换色
  const mk = { orange: [[10, 8, 2, 1, 'm']], tabby: [[10, 8, 2, 1, 'm'], [9, 8, 1, 1, 'm'], [12, 8, 1, 1, 'm']],
    calico: [[7, 1, 1, 1, 'm'], [8, 2, 1, 1, 'm'], [14, 1, 1, 1, 'n'], [13, 2, 1, 1, 'n']], cow: [[7, 1, 1, 1, 'n'], [8, 2, 1, 1, 'n'], [8, 8, 2, 1, 'n']] }[coat] || [];
  for (const [x, y, w, h, ch] of mk) f(x, y, w, h, ch);
  f(10, 12, 2, 1, 'p'); f(9, 13, 4, 1, 'l');
  const filled = (i, j) => i >= 0 && i < RW && j >= 0 && j < RH && g[j][i] !== '.' && g[j][i] !== 'o';
  for (let j = 0; j < RH; j++) for (let i = 0; i < RW; i++) if (g[j][i] === '.' && (filled(i - 1, j) || filled(i + 1, j) || filled(i, j - 1) || filled(i, j + 1))) g[j][i] = 'o';
  const col = Object.assign({ o: OUTLINE }, NORI, C);
  const cv = document.createElement('canvas'); cv.width = RW; cv.height = RH;
  const c = cv.getContext('2d');
  for (let j = 0; j < RH; j++) for (let i = 0; i < RW; i++) { const ch = g[j][i]; if (ch === '.') continue; c.fillStyle = col[ch] || C.b; c.fillRect(i, j, 1, 1); }
  c.fillStyle = C.eye || EYE;
  for (const x of [9, 12]) if (blink) c.fillRect(x, 11, 1, 1); else c.fillRect(x, 10, 1, 2);
  rollCache.set(key, cv);
  return cv;
}
