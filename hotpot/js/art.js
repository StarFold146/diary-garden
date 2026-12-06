// 火锅店的画：墙、桌子、锅里的汤、六样菜、盘子、调料碗、水壶、火力旋钮。全部 canvas 现画，不用图。
// 第四版：毛肚换成丸子、虾滑换成鱼片（内部 id 还叫 tripe / shrimp，玩法不动）；六样菜重画，煮到正好比生的更馋人
'use strict';

/* ---------- 小工具 ---------- */
export function rr(c, x, y, w, h, r) {
  r = Math.min(r, w / 2, h / 2);
  c.beginPath(); c.moveTo(x + r, y); c.arcTo(x + w, y, x + w, y + h, r); c.arcTo(x + w, y + h, x, y + h, r);
  c.arcTo(x, y + h, x, y, r); c.arcTo(x, y, x + w, y, r); c.closePath();
}
const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));
function hx(h) { const n = parseInt(h.slice(1), 16); return [n >> 16 & 255, n >> 8 & 255, n & 255]; }
export function mix(a, b, t) { const A = hx(a), B = hx(b); t = clamp(t);
  return `rgb(${Math.round(A[0] + (B[0] - A[0]) * t)},${Math.round(A[1] + (B[1] - A[1]) * t)},${Math.round(A[2] + (B[2] - A[2]) * t)})`; }
export function rgba(h, a) { const [r, g, b] = hx(h); return `rgba(${r},${g},${b},${a})`; }
// 熟度 v：0 生 → 1 刚好 → 2 老
const cook3 = (raw, ok, old, v) => v <= 1 ? mix(raw, ok, v) : v <= 1.3 ? ok : mix(ok, old, (v - 1.3) / .7);
// ok：生到正好 0→1，正好那段一直是 1，烂了往回掉；old：烂了多少 0→1
const okOf = v => v <= 1 ? v : v <= 1.3 ? 1 : Math.max(0, 1 - (v - 1.3) / .7);
const oldOf = v => clamp((v - 1.3) / .7);
// 每块菜自己的一点随机（形状不一样），seed 固定
const hash = (n) => { const x = Math.sin(n * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); };

/* ---------- 菜单 ---------- */
// 中火下的秒数。ok：下锅几秒到「正好」；win：「正好」那段有几秒，过了就煮烂；cat：meat 荤 / veg 素
// n：一盘几块；price：一盘多少。小火慢 0.6 倍、大火快 1.7 倍（main.js 的 FIRE_COOK），正好那段跟着一起缩放
// 第四版只换了两样的名字和画法：tripe 现在是丸子，shrimp 现在是鱼片，数值照旧
export const FOODS = {
  tripe:  { name: '丸子', cat: 'meat', ok: 3,   win: 2.5, n: 4, price: 7 },
  beef:   { name: '肥牛', cat: 'meat', ok: 4,   win: 4,   n: 4, price: 6 },
  shrimp: { name: '鱼片', cat: 'meat', ok: 7,   win: 6,   n: 3, price: 6 },
  greens: { name: '青菜', cat: 'veg',  ok: 2.5, win: 4,   n: 3, price: 3 },
  tofu:   { name: '豆腐', cat: 'veg',  ok: 6,   win: 14,  n: 3, price: 3 },
  potato: { name: '土豆片', cat: 'veg', ok: 9,  win: 18,  n: 4, price: 3 },
};
for (const k in FOODS) FOODS[k].old = FOODS[k].ok + FOODS[k].win;
// 状态条上「煮烂了」那一段画多长（秒）
export const MUSH_TAIL = 4;
export const FOOD_KEYS = ['beef', 'tripe', 'shrimp', 'tofu', 'greens', 'potato'];
// 熟度画法用的 v：生到刚好走 0→1，刚好那一段只走到 1.3，过了 old 再往 2 走
export function cookV(kind, t) {
  const f = FOODS[kind];
  if (t < f.ok) return t / f.ok;
  if (t < f.old) return 1 + .3 * (t - f.ok) / (f.old - f.ok);
  return Math.min(2, 1.3 + (t - f.old) / 5 * .7);
}

/* ---------- 一块菜（锅里、筷子上、碗里、状态卡、盘子里都用这个） ---------- */
// s=1 时一块大约 26 宽；rot 转角；side 0 红汤 1 白汤 -1 还没下锅（煮熟了身上挂一层那边的汤色）
export function drawPiece(c, kind, x, y, s, v, rot = 0, seed = 1, side = -1) {
  c.save(); c.translate(x, y);
  // 丸子是圆的、豆腐是斜着看的方块，转了反而怪：丸子不转，豆腐只歪一点
  c.rotate(kind === 'tripe' ? 0 : kind === 'tofu' ? rot * .2 : rot); c.scale(s, s);
  const old = oldOf(v), ok = okOf(v);
  const shrink = 1 - .1 * old;
  c.scale(shrink, shrink);
  if (kind === 'beef') beefSlice(v, seed);
  else if (kind === 'tripe') meatball(v, seed);
  else if (kind === 'shrimp') fishSlice(v, seed);
  else if (kind === 'tofu') tofuCube(v, seed);
  else if (kind === 'greens') greenLeaf(v, seed);
  else potatoDisc(v, seed);
  c.restore();

  // 煮好了挂一层汤：红汤是一层橘红的油，白汤是一点奶色。在已经 clip 好的形状里调用
  function coat(k, w = 30, h = 24) {
    if (side < 0 || k <= .02) return;
    if (side === 0) { c.fillStyle = `rgba(236,72,18,${.3 * k})`; c.fillRect(-w, -h, w * 2, h * 2);
      c.fillStyle = `rgba(200,30,10,${.45 * k})`;
      for (let i = 0; i < 4; i++) { c.beginPath(); c.arc(-w * .5 + hash(seed * 9 + i) * w, -h * .3 + hash(seed * 4 + i) * h * .6, .5 + hash(i + seed) * .6, 0, 7); c.fill(); } }
    else { c.fillStyle = `rgba(255,238,205,${.14 * k})`; c.fillRect(-w, -h, w * 2, h * 2); }
  }
  // 一道湿亮的高光：k 越大越亮
  function glint(x0, y0, x1, y1, cx, cy, k, lw = 1.3) {
    if (k <= .02) return;
    c.strokeStyle = `rgba(255,244,222,${Math.min(1, k) * .7})`; c.lineWidth = lw * .7; c.lineCap = 'round';
    c.beginPath(); c.moveTo(x0, y0); c.quadraticCurveTo(cx, cy, x1, y1); c.stroke();
  }

  function beefSlice(v, sd) {
    // 涮开的一片肥牛：边缘起伏有褶，一侧一条肥边，满面弯弯的白色雪花纹。生的鲜红，熟了粉褐挂汤发亮，烂了缩成灰褐
    const pts = [], N = 40, ruf = .035 + ok * .03;
    for (let i = 0; i < N; i++) { const a = i / N * Math.PI * 2, r = 1 + ruf * Math.sin(a * 6 + sd * 5) + .06 * Math.sin(a * 2 + sd) + .02 * Math.sin(a * 13 + sd * 3);
      pts.push([Math.cos(a) * 13.5 * r, Math.sin(a) * 7.6 * r * (1 - .12 * old)]); }
    const path = () => { c.beginPath(); pts.forEach((p, i) => c[i ? 'lineTo' : 'moveTo'](p[0], p[1])); c.closePath(); };
    c.save(); c.translate(.4, 1.8); path(); c.fillStyle = 'rgba(70,18,8,.32)'; c.fill(); c.restore();
    const meat = cook3('#d8263a', '#c4694a', '#806052', v), fat = cook3('#fff4f0', '#fbe6cb', '#c9b39c', v), deep = cook3('#9e1226', '#93402a', '#5e463c', v);
    path(); c.fillStyle = meat; c.fill();
    c.save(); path(); c.clip();
    // 肥边
    c.fillStyle = fat; c.beginPath(); c.moveTo(-16, -11);
    for (let i = 0; i <= 12; i++) c.lineTo(-16 + i * 2.7, -5.4 + Math.sin(i * 1.3 + sd) * 1.2);
    c.lineTo(17, -11); c.closePath(); c.fill();
    // 雪花：粗细不匀的白筋，加零星小白点
    marble(c, sd, -14, -4, 28, 12, fat, 1 - .45 * ok, .12);
    marble(c, sd * 1.7 + 3, -13, -3, 26, 10, fat, .7 - .35 * ok, .2);
    // 褶子：几道竖的暗带，旁边贴一道亮
    for (let k = 0; k < 4; k++) { const xx = -10 + k * 6.6 + (hash(sd + k * 11) - .5) * 2;
      c.fillStyle = rgbaS(deep, .28); c.beginPath(); c.ellipse(xx, 1, 1.7, 9, .15, 0, 7); c.fill();
      c.fillStyle = 'rgba(255,236,226,.14)'; c.beginPath(); c.ellipse(xx + 2.1, 0, 1, 9, .15, 0, 7); c.fill(); }
    const g = c.createLinearGradient(0, -8, 0, 8); g.addColorStop(0, 'rgba(255,240,230,.12)'); g.addColorStop(1, rgbaS(deep, .45)); c.fillStyle = g; c.fillRect(-16, -10, 32, 20);
    coat(ok * (1 - old * .6));
    c.restore();
    path(); c.strokeStyle = rgbaS(deep, .7); c.lineWidth = .8; c.stroke();
    glint(-8, -3.5, 3, -4.6, -3, -5.6, .35 + .45 * ok - .6 * old);
    glint(5, 2, 10, 0, 8, 1.6, .25 + .4 * ok - .5 * old, 1);
  }
  function meatball(v, sd) {
    // 丸子：多数是牛肉丸（粉褐带肉粒），少数是白的鱼丸。生的哑光，正好时鼓起来、油亮、挂汤，烂了起皱裂口发灰
    const fish = hash(sd * 3.7 + 1) < .28, r = 9.6 * (1 + .1 * ok);
    c.fillStyle = 'rgba(60,22,10,.32)'; c.beginPath(); c.ellipse(1, r * .78, r * .95, r * .32, 0, 0, 7); c.fill();
    const base = fish ? cook3('#efe6da', '#fffaf2', '#d6c6a8', v) : cook3('#cf9a86', '#a65e3c', '#857064', v);
    const lite = fish ? cook3('#ffffff', '#ffffff', '#ece3cf', v) : cook3('#ecc6b6', '#dc9c70', '#a7968a', v);
    const dark = fish ? cook3('#c4b3a0', '#d2b994', '#a28c6c', v) : cook3('#93604e', '#5a2814', '#53443c', v);
    // 烂了：边上缺掉一两块，轮廓起毛
    const b1 = hash(sd * 2.3) * 6.28, b2 = b1 + 2 + hash(sd * 4.1) * 2;
    const body = () => { c.beginPath(); for (let i = 0; i <= 48; i++) { const a = i / 48 * Math.PI * 2;
      const dent = old * (.26 * Math.exp(-((Math.atan2(Math.sin(a - b1), Math.cos(a - b1))) ** 2) / .09) + .18 * Math.exp(-((Math.atan2(Math.sin(a - b2), Math.cos(a - b2))) ** 2) / .06))
        + old * .04 * Math.sin(a * 11 + sd * 3);
      const rr1 = r * (1 - dent); c[i ? 'lineTo' : 'moveTo'](Math.cos(a) * rr1, Math.sin(a) * rr1 * .95); } c.closePath(); };
    c.save(); body(); c.clip();
    const g = c.createRadialGradient(-r * .35, -r * .42, r * .1, 0, 0, r * 1.08); g.addColorStop(0, lite); g.addColorStop(.5, base); g.addColorStop(1, dark);
    c.fillStyle = g; c.fillRect(-r, -r, r * 2, r * 2);
    if (!fish) { // 肉粒：深的浅的小点
      for (let i = 0; i < 18; i++) { const a = hash(sd * 13 + i) * 7, d = Math.sqrt(hash(sd * 5 + i)) * r * .85;
        c.fillStyle = i % 3 ? rgbaS(dark, .45) : 'rgba(255,225,205,.35)'; c.beginPath(); c.arc(Math.cos(a) * d, Math.sin(a) * d, .45 + hash(i + sd) * .5, 0, 7); c.fill(); } }
    else for (let i = 0; i < 5; i++) { c.fillStyle = 'rgba(170,150,125,.3)'; c.beginPath(); c.arc((hash(sd + i) - .5) * r * 1.3, (hash(sd * 2 + i) - .3) * r, .5, 0, 7); c.fill(); }
    // 下沿一弯汤的反光
    c.strokeStyle = side === 0 ? `rgba(255,120,60,${.25 + .35 * ok})` : 'rgba(255,245,225,.45)'; c.lineWidth = 2.2;
    c.beginPath(); c.ellipse(0, 0, r - 1.1, r * .95 - 1.1, 0, Math.PI * .15, Math.PI * .75); c.stroke();
    coat(ok * (1 - old * .6));
    if (old > 0) { // 煮烂：灰掉、表面起渣（一片片浅的深的碎点），没有线
      c.fillStyle = `rgba(150,135,120,${.35 * old})`; c.fillRect(-r, -r, r * 2, r * 2);
      for (let i = 0; i < 26; i++) { const a = hash(sd * 31 + i) * 7, d = Math.sqrt(hash(sd * 37 + i)) * r;
        c.fillStyle = i % 2 ? `rgba(225,210,190,${.5 * old})` : `rgba(80,62,50,${.35 * old})`;
        c.beginPath(); c.ellipse(Math.cos(a) * d, Math.sin(a) * d, .5 + hash(i * 3 + sd) * .9, .4 + hash(i + sd * 2) * .5, a, 0, 7); c.fill(); } }
    c.restore();
    c.strokeStyle = rgbaS(dark, .55); c.lineWidth = .7; body(); c.stroke();
    // 掉下来的碎粒，浮在旁边
    if (old > .15) for (let i = 0; i < 5; i++) { const a = b1 + (hash(sd + i * 7) - .5) * 1.4, d = r * (1.05 + hash(sd * 3 + i) * .45);
      c.fillStyle = rgbaS(i % 2 ? base : dark, .85 * old); c.beginPath(); c.ellipse(Math.cos(a) * d, Math.sin(a) * d * .95, .8 + hash(i + sd) * 1, .6 + hash(i * 2 + sd) * .6, a, 0, 7); c.fill(); }
    // 高光：贴着左上的轮廓一道窄的暖亮，生的哑一点
    const hk = clamp(.25 + .55 * ok - .8 * old);
    c.strokeStyle = `rgba(255,244,222,${hk * .75})`; c.lineWidth = r * .09; c.lineCap = 'round';
    c.beginPath(); c.ellipse(0, 0, r * .7, r * .66, 0, Math.PI * 1.12, Math.PI * 1.4); c.stroke();
    c.fillStyle = `rgba(255,244,222,${hk * .45})`; c.beginPath(); c.arc(r * .32, -r * .55, r * .045, 0, 7); c.fill();
    // 正好时沾两三粒葱花
    if (ok > .6 && old < .4) for (let i = 0; i < 3; i++) { const a = hash(sd * 7 + i) * 6, d = r * (.2 + hash(sd + i * 3) * .5);
      c.save(); c.translate(Math.cos(a) * d, Math.sin(a) * d * .8 - r * .1); c.rotate(a);
      c.fillStyle = '#3f9a2e'; c.beginPath(); c.ellipse(0, 0, 1.5, 1, 0, 0, 7); c.fill(); c.fillStyle = '#bfe28a'; c.beginPath(); c.ellipse(0, 0, .7, .45, 0, 0, 7); c.fill(); c.restore(); }
  }
  function fishSlice(v, sd) {
    // 鱼片：左尖右宽的一片，上沿一条银灰的鱼皮，面上斜着一道道肌理。生的粉白半透，正好时变白、边卷起来，烂了碎成几块
    const body = () => { c.beginPath(); c.moveTo(-14.5, 1.5); c.bezierCurveTo(-8, -8.5, 6, -10, 13.5, -4.2); c.bezierCurveTo(16, -1, 14.5, 4.5, 11, 6.4);
      c.bezierCurveTo(4, 8.8, -6, 7.2, -14.5, 1.5); c.closePath(); };
    const pieces = old > .2 ? [[-16, -3.5], [-3.5, 5], [5, 17]] : [[-16, 17]];
    const spread = old > .2 ? (old - .2) * 3.4 : 0;
    pieces.forEach(([x0, x1], fi) => {
      c.save(); c.translate((fi - 1) * spread, (fi % 2 ? 1 : -.5) * spread * .5); c.rotate((fi - 1) * .08 * spread);
      c.beginPath(); c.rect(x0, -12, x1 - x0, 24); c.clip();
      c.save(); c.translate(.3, 1.6); body(); c.fillStyle = side === 0 ? 'rgba(90,15,5,.3)' : 'rgba(120,90,60,.22)'; c.fill(); c.restore();
      const a = .74 + .26 * Math.min(1, v);
      body(); c.fillStyle = cook3('#f6dcd6', '#fdf8f0', '#e6d8c0', v); c.globalAlpha = a; c.fill(); c.globalAlpha = 1;
      c.save(); body(); c.clip();
      // 肌理：一道道斜弯线
      c.strokeStyle = v < 1 ? `rgba(255,248,246,${.45 - .2 * v})` : `rgba(205,182,158,${.3 + .2 * old})`; c.lineWidth = .6;
      for (let k = 0; k < 7; k++) { const xx = -11 + k * 3.8 + (hash(sd + k) - .5); c.beginPath(); c.moveTo(xx - 1.2, -8); c.quadraticCurveTo(xx + 2.6, 0, xx + .4, 8); c.stroke(); }
      // 生的中间透一点粉红
      if (v < 1) { c.fillStyle = `rgba(236,130,130,${.2 * (1 - v)})`; c.beginPath(); c.ellipse(1, 1, 8, 3, -.05, 0, 7); c.fill(); }
      // 鱼皮：贴着上沿一窄条银灰，里侧一道冷亮
      c.lineCap = 'round';
      c.strokeStyle = cook3('#9aa4b2', '#b3aca3', '#988e80', v); c.lineWidth = 3.4; c.beginPath(); c.moveTo(-14.5, 1.5); c.bezierCurveTo(-8, -8.5, 6, -10, 13.5, -4.2); c.stroke();
      c.strokeStyle = cook3('#eef2f7', '#e6e1da', '#c4bcae', v); c.lineWidth = .8; c.beginPath(); c.moveTo(-12.5, -.4); c.bezierCurveTo(-7, -7.6, 5.5, -8.8, 12.4, -3.6); c.stroke();
      // 正好：边卷起来，卷边亮一道、里侧一道浅影
      if (ok > .05) { c.strokeStyle = `rgba(170,140,110,${.28 * ok})`; c.lineWidth = 2.4; c.beginPath(); c.moveTo(-11, 3.8); c.bezierCurveTo(-4, 6.6, 5, 6.6, 10.5, 3.6); c.stroke(); }
      coat(ok * (1 - old * .6));
      c.restore();
      body(); c.strokeStyle = cook3('#c9a6a2', '#d9cbb8', '#b4a48c', v); c.lineWidth = .6; c.stroke();
      if (ok > .05) { c.strokeStyle = `rgba(255,246,228,${.55 * ok * (1 - old)})`; c.lineWidth = .9; c.beginPath(); c.moveTo(-10, 4.4); c.bezierCurveTo(-3, 7.2, 5, 7, 10.5, 4.3); c.stroke(); }
      c.restore();
    });
    glint(-5, -3, 6, -4.5, 0, -5.6, .3 + .4 * ok - .6 * old, 1.1);
  }
  function tofuCube(v, sd) {
    // 豆腐：斜着看的一块，顶面亮、前面暗、右侧最暗；煮久了吸汤染色（红汤橘红、白汤金黄），老了起蜂窝、角塌掉
    const tint = side === 0 ? '#f0a062' : '#f6e3b6', tintF = side === 0 ? '#d97f42' : '#e6c98f';
    const top = cook3('#fbf6ea', tint, side === 0 ? '#c27a4a' : '#d4b685', v), front = cook3('#ebe1cc', tintF, side === 0 ? '#a0603a' : '#b59766', v);
    const sideC = cook3('#d4c7ad', side === 0 ? '#b8622e' : '#c9aa72', side === 0 ? '#7e4a2c' : '#94784e', v);
    const w = 10.5, d = 5.5, h = 7.5, sk = 3.4;
    c.fillStyle = 'rgba(60,25,10,.3)'; c.beginPath(); c.ellipse(1.5, h - 1, w + 4, 3.4, 0, 0, 7); c.fill();
    // 顶
    c.beginPath(); c.moveTo(-w, -h + 2); c.lineTo(-w + sk, -h - d); c.lineTo(w + sk, -h - d); c.lineTo(w, -h + 2); c.closePath(); c.fillStyle = top; c.fill();
    // 前
    rr(c, -w, -h + 2, w * 2, h + 4, 1.2); c.fillStyle = front; c.fill();
    // 右侧
    c.beginPath(); c.moveTo(w, -h + 2); c.lineTo(w + sk, -h - d); c.lineTo(w + sk, 6 - d * .4); c.lineTo(w, 6); c.closePath(); c.fillStyle = sideC; c.fill();
    // 面上细孔
    c.fillStyle = 'rgba(150,120,80,.22)';
    for (let i = 0; i < 10; i++) { c.beginPath(); c.arc(-w + 2 + hash(sd + i * 2) * (w * 2 - 2), -h - d + 1.5 + hash(sd * 3 + i) * (d + 1), .35, 0, 7); c.fill(); }
    coatRect(top);
    if (v > 1.2) { const k = clamp((v - 1.2) / .6); c.fillStyle = `rgba(90,55,30,${.45 * k})`;
      for (let i = 0; i < 12; i++) { c.beginPath(); c.ellipse(-w + 2 + hash(sd + i) * (w * 2 - 4), -h + 4 + hash(sd * 3 + i) * (h + 1), .6 + hash(i) * .7, .5 + hash(i + 2) * .5, 0, 0, 7); c.fill(); }
      for (let i = 0; i < 6; i++) { c.beginPath(); c.arc(-w + 3 + hash(sd * 7 + i) * (w * 2), -h - d + 1.6 + hash(sd * 9 + i) * d, .7, 0, 7); c.fill(); } }
    // 棱上一道湿亮
    const hk = .45 + .4 * ok - .6 * old;
    c.strokeStyle = `rgba(255,255,250,${hk})`; c.lineWidth = .9; c.beginPath(); c.moveTo(-w + .6, -h + 2.2); c.lineTo(w - .5, -h + 2.2); c.stroke();
    c.strokeStyle = `rgba(255,255,250,${hk * .6})`; c.beginPath(); c.moveTo(-w + sk + .8, -h - d + .6); c.lineTo(w + sk - 1.6, -h - d + .6); c.stroke();
    c.strokeStyle = 'rgba(90,60,35,.3)'; c.lineWidth = .6; rr(c, -w, -h + 2, w * 2, h + 4, 1.2); c.stroke();
    function coatRect() { if (side < 0) return; const k = ok * (1 - old * .5); if (k <= .02) return;
      c.save(); c.beginPath(); c.moveTo(-w, -h + 2); c.lineTo(-w + sk, -h - d); c.lineTo(w + sk, -h - d); c.lineTo(w + sk, 6 - d * .4); c.lineTo(w, 6); c.lineTo(-w, 6); c.closePath(); c.clip();
      coat(k); c.restore(); }
  }
  function greenLeaf(v, sd) {
    // 一片小青菜（油菜）：勺子形的叶子，叶脉浅，根上一截白梗。生的嫩绿，正好时油绿发亮，烂了塌下去发黄
    c.save(); c.scale(1, 1 - .28 * old);
    const leaf = () => { c.beginPath(); c.moveTo(-9, 1.5); c.bezierCurveTo(-6, -8, 6, -11, 13, -5.5); c.bezierCurveTo(17.5, -1, 14, 6.5, 6, 7);
      c.bezierCurveTo(0, 7.4, -5, 5, -9, 1.5); c.closePath(); };
    c.save(); c.translate(.5, 1.8); leaf(); c.fillStyle = 'rgba(30,50,10,.3)'; c.fill(); c.restore();
    const lc = cook3('#7ec44a', '#2f9a3b', '#8a8a3c', v), ld = cook3('#4f9a2c', '#1d6e28', '#646328', v), ll = cook3('#b6e27c', '#6ccc5c', '#b0ac62', v);
    leaf(); const g = c.createLinearGradient(-6, -9, 8, 7); g.addColorStop(0, ll); g.addColorStop(.45, lc); g.addColorStop(1, ld); c.fillStyle = g; c.fill();
    c.save(); leaf(); c.clip();
    // 叶脉：一根主脉往右上，几根侧脉
    c.strokeStyle = cook3('#d8efb4', '#a9de8a', '#c4c07c', v); c.lineWidth = 1.1; c.lineCap = 'round';
    c.beginPath(); c.moveTo(-9, 2); c.quadraticCurveTo(2, -1, 14, -2); c.stroke();
    c.lineWidth = .6;
    for (let k = 0; k < 4; k++) { const xx = -3 + k * 4.2; c.beginPath(); c.moveTo(xx, .2 - k * .3); c.quadraticCurveTo(xx + 2, -3.5, xx + 3.6, -6 + k * .4); c.stroke();
      c.beginPath(); c.moveTo(xx + .5, .3 - k * .3); c.quadraticCurveTo(xx + 2.4, 3, xx + 3.6, 5.2 - k * .3); c.stroke(); }
    coat(ok * (1 - old * .6) * (side === 0 ? .3 : 1));
    c.restore();
    c.strokeStyle = rgbaS(ld, .7); c.lineWidth = .6; leaf(); c.stroke();
    // 白梗：一截扁的，根部宽
    c.beginPath(); c.moveTo(-17, 2.2); c.quadraticCurveTo(-13, -1.8, -8, 0); c.lineTo(-7.5, 3.6); c.quadraticCurveTo(-12, 5.5, -17, 4.6); c.closePath();
    c.fillStyle = cook3('#f1f6e2', '#dcefc0', '#cbc28c', v); c.fill(); c.strokeStyle = 'rgba(110,140,70,.45)'; c.lineWidth = .5; c.stroke();
    c.fillStyle = 'rgba(255,255,255,.6)'; c.fillRect(-15.5, 1.6, 6, .7);
    glint(-3, -4, 9, -6.5, 3, -7.4, .25 + .55 * ok - .7 * old, 1.2);
    glint(2, 3.5, 10, 2.4, 7, 4, .2 + .4 * ok - .6 * old, .9);
    c.restore();
  }
  function potatoDisc(v, sd) {
    // 土豆片：薄薄一片，看得到下面一圈切面的厚度，边上一圈浅皮。生的奶白微黄，正好时浅金黄、半透，烂了边软塌、碎开
    const r = 10.5, ry = .8;
    const shape = (dy = 0) => { c.beginPath();
      for (let i = 0; i <= 36; i++) { const a = i / 36 * Math.PI * 2;
        const k = 1 - old * (.1 + .1 * Math.sin(a * 5 + sd * 3) + .06 * Math.sin(a * 9 + sd)) - old * .1 * Math.max(0, Math.sin(a));
        c[i ? 'lineTo' : 'moveTo'](Math.cos(a) * r * k, Math.sin(a) * r * ry * k * (1 - .12 * old) + dy); }
      c.closePath(); };
    c.save(); c.translate(.4, 2.2); shape(); c.fillStyle = 'rgba(80,45,10,.24)'; c.fill(); c.restore();
    // 切面厚度：同一个形往下挪一点，颜色深一档
    shape(1.5); c.fillStyle = cook3('#dccb98', '#e2b85e', '#bf9a5e', v); c.fill();
    const face = cook3('#f6edd2', '#f8de92', '#dcc08a', v), mid = cook3('#fbf5e2', '#fcebb8', '#e6cfa0', v);
    shape(); const g = c.createRadialGradient(-2, -2, 1, 0, 0, r * 1.05);
    g.addColorStop(0, mid); g.addColorStop(.75, face); g.addColorStop(1, cook3('#eadcb2', '#efcd78', '#cfae74', v));
    c.globalAlpha = .93 + .07 * (1 - ok); c.fillStyle = g; c.fill(); c.globalAlpha = 1;
    c.save(); shape(); c.clip();
    // 细细的淀粉纹
    c.strokeStyle = `rgba(255,250,232,${.32 - .18 * ok})`; c.lineWidth = .5;
    for (let k = 1; k < 4; k++) { c.beginPath(); c.ellipse(0, 0, r * k / 4, r * ry * k / 4, 0, 0, 7); c.stroke(); }
    coat(ok * (1 - old * .6) * (side === 0 ? .45 : 1));
    if (old > 0) { for (let i = 0; i < 10; i++) { c.fillStyle = i % 2 ? `rgba(160,120,70,${.3 * old})` : `rgba(255,245,220,${.35 * old})`;
      c.beginPath(); c.arc(-7 + hash(sd + i) * 14, -5 + hash(sd * 3 + i) * 9, .6 + hash(i) * .9, 0, 7); c.fill(); } }
    c.restore();
    // 皮：一圈浅褐的边
    c.strokeStyle = cook3('#cdab76', '#d0a25a', '#a88350', v); c.lineWidth = .9; shape(); c.stroke();
    // 烂了：边上碎下来几小块
    if (old > .15) for (let i = 0; i < 4; i++) { const a = hash(sd * 5 + i) * 6.28, d = r * (1.02 + hash(sd + i * 3) * .3);
      c.fillStyle = rgbaS(face, .9 * old); c.beginPath(); c.ellipse(Math.cos(a) * d, Math.sin(a) * d * ry, 1 + hash(i + sd) * 1.2, .7 + hash(i * 2) * .6, a, 0, 7); c.fill(); }
    // 湿亮：贴着左上边一道窄的暖光
    const hk = clamp(.3 + .45 * ok - .6 * old);
    c.strokeStyle = `rgba(255,246,226,${hk * .75})`; c.lineWidth = .9; c.lineCap = 'round';
    c.beginPath(); c.ellipse(0, 0, r * .72, r * ry * .7, 0, Math.PI * 1.1, Math.PI * 1.45); c.stroke();
  }
}
// 雪花纹：顺着肉纹走的白色脂肪，一些不规则的小块、一些短絮，有粗有细，边上晕开一圈；ang 是肉纹的方向，k 是对比（熟了变淡）
function marble(c, sd, x, y, w, h, col, k, ang = 0) {
  c.save(); c.fillStyle = col; c.strokeStyle = col; c.lineCap = 'round';
  const ca = Math.cos(ang), sa = Math.sin(ang);
  // 小块：沿纹路拉长的不规则一团，先画一圈淡的晕，再画实的芯
  for (let i = 0; i < 12; i++) {
    const cx = x + hash(sd * 3 + i) * w, cy = y + hash(sd * 7 + i * 2) * h, L = 1.2 + hash(sd + i * 5) * 3.2, T = .45 + hash(sd * 2 + i * 3) * 1.1, tw = (hash(sd + i) - .5) * .5;
    c.save(); c.translate(cx, cy); c.rotate(ang + tw);
    c.globalAlpha = k * .3; c.beginPath(); c.ellipse(0, 0, L * 1.35, T * 1.7, 0, 0, 7); c.fill();
    c.globalAlpha = k * .9; c.beginPath(); c.moveTo(-L, 0);
    c.bezierCurveTo(-L * .5, -T * (1 + hash(i + sd * 9) * .6), L * .4, -T * .8, L, (hash(i * 7 + sd) - .5) * T);
    c.bezierCurveTo(L * .5, T * (1 + hash(i * 3 + sd) * .5), -L * .3, T * .7, -L, 0); c.fill();
    c.restore();
  }
  // 短絮：顺着纹路的细短弯线，两头尖
  for (let i = 0; i < 9; i++) {
    const cx = x + hash(sd * 11 + i) * w, cy = y + hash(sd * 13 + i) * h, L = 2.5 + hash(sd * 17 + i) * 4, bend = (hash(sd * 19 + i) - .5) * 2.2;
    const x0 = cx - ca * L, y0 = cy - sa * L, x1 = cx + ca * L, y1 = cy + sa * L, mx = cx - sa * bend, my = cy + ca * bend;
    const lw = .3 + hash(i * 5 + sd) * .8;
    c.globalAlpha = k * .25; c.lineWidth = lw * 2.4; c.beginPath(); c.moveTo(x0, y0); c.quadraticCurveTo(mx, my, x1, y1); c.stroke();
    c.globalAlpha = k * .75; c.lineWidth = lw; c.beginPath(); c.moveTo(x0, y0); c.quadraticCurveTo(mx, my, x1, y1); c.stroke();
  }
  c.globalAlpha = k * .7;
  for (let i = 0; i < 8; i++) { c.beginPath(); c.arc(x + hash(sd * 23 + i) * w, y + hash(sd * 29 + i) * h, .25 + hash(i * 7 + sd) * .35, 0, 7); c.fill(); }
  c.restore();
}
// rgb(...) 或 #hex 加透明度
function rgbaS(col, a) { if (col[0] === '#') return rgba(col, a); return col.replace('rgb(', 'rgba(').replace(')', `,${a})`); }

/* ---------- 盘子和生菜 ---------- */
export function drawPlate(c, x, y, rx, ry, glaze = '#f6f1e8', rim = '#cdbfa8') {
  c.save();
  c.fillStyle = 'rgba(70,35,12,.32)'; c.beginPath(); c.ellipse(x + 2, y + ry * .5, rx * 1.02, ry * .95, 0, 0, 7); c.fill();
  // 盘底一点厚度
  c.fillStyle = mix(rim, '#7a5a40', .3); c.beginPath(); c.ellipse(x, y + 2.2, rx, ry, 0, 0, 7); c.fill();
  const g = c.createLinearGradient(x - rx, y - ry, x + rx, y + ry); g.addColorStop(0, '#fffdf8'); g.addColorStop(.55, glaze); g.addColorStop(1, mix(glaze, '#a88f72', .3));
  c.fillStyle = g; c.beginPath(); c.ellipse(x, y, rx, ry, 0, 0, 7); c.fill();
  c.strokeStyle = rim; c.lineWidth = 1; c.beginPath(); c.ellipse(x, y + .5, rx * .78, ry * .74, 0, 0, 7); c.stroke();
  c.strokeStyle = 'rgba(70,110,160,.55)'; c.lineWidth = .9; c.beginPath(); c.ellipse(x, y, rx - 2, ry - 1.4, 0, 0, 7); c.stroke();
  // 釉面一条反光
  c.strokeStyle = 'rgba(255,255,255,.75)'; c.lineWidth = 1.2; c.beginPath(); c.ellipse(x, y, rx - 3, ry - 2, 0, Math.PI * 1.1, Math.PI * 1.45); c.stroke();
  c.restore();
}
// 一盘生菜：k 是盘子大小（1 ≈ 宽 80），n 剩几块（上桌以后一块块被夹走）。盘子码满、前后压着
// 每种盘子画一次存成小图（按 k、n 分），之后每帧只贴图
const DISH_R = 3, dishCache = new Map();
export function drawDish(c, kind, x, y, k = 1, n = 99) {
  const key = kind + '|' + k + '|' + Math.min(n, 99);
  let im = dishCache.get(key);
  if (!im) {
    const w = Math.ceil(100 * k * DISH_R), h = Math.ceil(76 * k * DISH_R);
    im = document.createElement('canvas'); im.width = w; im.height = h;
    const g = im.getContext('2d'); g.scale(DISH_R, DISH_R); g.translate(50 * k, 44 * k);
    paintDish(g, kind, k, n); dishCache.set(key, im);
  }
  c.drawImage(im, x - 50 * k, y - 44 * k, 100 * k, 76 * k);
}
function paintDish(c, kind, k, n) {
  const rx = 40 * k, ry = 19 * k;
  drawPlate(c, 0, 0, rx, ry);
  c.save(); c.scale(k, k);
  const N = Math.min(n, 99);
  const take = list => N >= 99 ? list : list.slice(0, Math.min(list.length, N + 2));
  // 盘底一圈接触暗，东西像是压在盘子上
  c.fillStyle = 'rgba(120,80,50,.14)'; c.beginPath(); c.ellipse(0, 2, 30, 12, 0, 0, 7); c.fill();
  if (kind === 'beef') {
    // 肥牛卷：三排挨着码，后排先画，前排压住后排的下半截
    const spots = [[-17, -8, 0], [-1, -9, 1], [15, -8, 2], [-24, -1, 3], [-8, -1, 4], [8, -1, 5], [24, -1, 6], [-15, 6, 7], [1, 7, 8], [17, 6, 9]];
    take(spots).sort((a, b) => a[1] - b[1]).forEach(([u, v, i]) => beefRoll(u, v, i));
  } else if (kind === 'tripe') {
    // 丸子：堆成一小座，后排、中排、前排，中间再垒两颗；两颗白的是鱼丸；撒一把葱花
    const spots = [[-18, -6], [-6, -7.5], [6, -7.5], [18, -6], [-24, 0], [-12, 0], [0, 0], [12, 0], [24, 0], [-6, -4.5, 1], [6, -4.5, 1], [-14, 6.5], [0, 7], [14, 6.5]];
    // 每颗配一个 seed：挑两颗是鱼丸（hash 落在 .28 以下的 seed 就是白的）
    const order = spots.map((s, i) => ({ u: s[0], v: s[1], top: s[2] ? 1 : 0, sd: seedFor(i, i === 6 || i === 10) }))
      .sort((a, b) => (a.v + a.top * 6) - (b.v + b.top * 6));
    take(order).forEach(b => drawPiece(c, 'tripe', b.u, b.v - b.top * 5, .68, 0, 0, b.sd));
    scallions(9, 26, 10);
  } else if (kind === 'shrimp') {
    // 鱼片：沿盘子一圈扇形码开，尖朝里；里面再码一小圈
    const outer = [], R = 18, M = 10;
    for (let i = 0; i < M; i++) { const a = i / M * Math.PI * 2 + .3; outer.push({ a, x: Math.cos(a) * R, y: Math.sin(a) * R * .44, s: .78 }); }
    const inner = []; for (let i = 0; i < 5; i++) { const a = i / 5 * Math.PI * 2 + 1; inner.push({ a, x: Math.cos(a) * 6, y: Math.sin(a) * 2.8 - 1.5, s: .6 }); }
    const all = take(outer.sort((p, q) => p.y - q.y).concat(inner.sort((p, q) => p.y - q.y)));
    all.forEach((p, i) => { c.save(); c.translate(p.x, p.y); c.scale(1, .62); drawPiece(c, 'shrimp', 0, 0, p.s, 0, p.a, i + 4); c.restore(); });
  } else if (kind === 'tofu') {
    // 豆腐：两排四块码齐，上面再架两块
    const spots = [[-20, -6], [-7, -6], [6, -6], [19, -6], [-23, 3], [-10, 3], [3, 3], [16, 3], [-12, -4, 1], [4, -4, 1]];
    take(spots.map((s, i) => ({ u: s[0], v: s[1], top: s[2] ? 1 : 0, i })).sort((a, b) => (a.v + a.top * 10) - (b.v + b.top * 10)))
      .forEach(b => drawPiece(c, 'tofu', b.u, b.v + 2 - b.top * 8, .62, 0, 0, b.i + 1));
  } else if (kind === 'greens') {
    // 青菜：一把油菜叶，梗都朝左下，叶子往右上散开，一片压一片
    const spots = []; for (let r = 0; r < 3; r++) for (let i = 0; i < 4 - (r === 1 ? 0 : 1); i++) spots.push([-16 + i * 12 + (r === 1 ? -6 : 0) + (hash(i * 3 + r) - .5) * 3, -8 + r * 7, r * 4 + i]);
    take(spots).forEach(([u, v, i]) => drawPiece(c, 'greens', u, v, .82 + hash(i + 7) * .14, 0, -.3 + (hash(i * 5) - .5) * .5, i + 4));
  } else {
    // 土豆片：两排斜着一片压一片
    const spots = []; for (let r = 0; r < 2; r++) for (let i = 0; i < 6; i++) spots.push([-22 + i * 8.6 + r * 3, -5 + r * 8 + Math.sin(i * 1.4) * 1.2, r * 6 + i]);
    take(spots).forEach(([u, v, i]) => { c.save(); c.translate(u, v); c.scale(1, .7); drawPiece(c, 'potato', 0, 0, .78, 0, 0, i + 6); c.restore(); });
  }
  c.restore();
  function seedFor(i, fish) { // 找一个落在想要那边的 seed
    for (let s = 1 + i * .37; ; s += .113) { const f = hash(s * 3.7 + 1) < .28; if (f === fish) return s; }
  }
  function scallions(m, w, h) {
    for (let i = 0; i < m; i++) { const u = (hash(i * 7 + 1) - .5) * w * 2, v = (hash(i * 3 + 2) - .55) * h * 1.2;
      c.save(); c.translate(u, v); c.rotate(hash(i) * 6);
      c.fillStyle = '#3e9a2c'; c.beginPath(); c.ellipse(0, 0, 1.7, 1.15, 0, 0, 7); c.fill();
      c.fillStyle = '#d4efa0'; c.beginPath(); c.ellipse(0, 0, .8, .5, 0, 0, 7); c.fill(); c.restore(); }
  }
  function beefRoll(u, v, i) {
    // 一卷肥牛：侧面红里夹着弯弯的白色雪花，端头一圈圈卷进去，红白相间
    c.save(); c.translate(u, v); c.rotate(-.1 + hash(i) * .2);
    c.fillStyle = 'rgba(90,25,15,.3)'; c.beginPath(); c.ellipse(1, 4.5, 11, 2.6, 0, 0, 7); c.fill();
    rr(c, -11, -5, 22, 10, 5); c.fillStyle = '#d4263a'; c.fill();
    c.save(); c.clip();
    // 卷起来以后肉纹绕着卷走，侧面看是斜竖的：脂肪小块和短絮都顺着这个方向
    marble(c, i * 3.3 + 1, -11, -5, 22, 10, '#fff2ee', .95, 1.25); marble(c, i * 5.1 + 2, -11, -5, 22, 10, '#ffe2dc', .6, 1.15);
    const g = c.createLinearGradient(0, -5, 0, 5); g.addColorStop(0, 'rgba(255,240,235,.3)'); g.addColorStop(.5, 'rgba(255,240,235,0)'); g.addColorStop(1, 'rgba(90,5,15,.4)'); c.fillStyle = g; c.fillRect(-12, -6, 24, 12);
    c.restore();
    // 端头：螺旋
    c.beginPath(); c.ellipse(10.2, 0, 2.8, 4.8, 0, 0, 7); c.fillStyle = '#c11f33'; c.fill();
    c.strokeStyle = '#fbe4de'; c.lineWidth = .8;
    c.beginPath(); for (let t = 0; t <= 1; t += .05) { const a = t * Math.PI * 4.2, rr0 = .3 + t * .95; c[t ? 'lineTo' : 'moveTo'](10.2 + Math.cos(a) * 2.6 * rr0 * .9, Math.sin(a) * 4.5 * rr0 * .9); } c.stroke();
    c.strokeStyle = 'rgba(255,244,226,.45)'; c.lineWidth = .7; c.lineCap = 'round'; c.beginPath(); c.moveTo(-7, -3.7); c.quadraticCurveTo(-1, -4.3, 5, -3.9); c.stroke();
    c.strokeStyle = 'rgba(110,15,25,.55)'; c.lineWidth = .6; rr(c, -11, -5, 22, 10, 5); c.stroke();
    c.restore();
  }
}

/* ---------- 调料碗 ---------- */
// sauce: 'ma' 麻酱 / 'you' 油碟
export function drawBowl(c, x, y, k, sauce) {
  const rx = 15 * k, ry = 7.2 * k, h = 8 * k;
  c.save();
  c.fillStyle = 'rgba(20,10,5,.35)'; c.beginPath(); c.ellipse(x + 1.5, y + h + 1, rx * .8, ry * .6, 0, 0, 7); c.fill();
  // 碗身
  c.beginPath(); c.moveTo(x - rx, y); c.bezierCurveTo(x - rx, y + h * 1.1, x - rx * .55, y + h * 1.25, x, y + h * 1.25); c.bezierCurveTo(x + rx * .55, y + h * 1.25, x + rx, y + h * 1.1, x + rx, y); c.closePath();
  const g = c.createLinearGradient(x - rx, 0, x + rx, 0); g.addColorStop(0, '#d9d0c2'); g.addColorStop(.35, '#f6f1e8'); g.addColorStop(1, '#a99d8c'); c.fillStyle = g; c.fill();
  c.strokeStyle = 'rgba(80,100,130,.55)'; c.lineWidth = .9; c.beginPath(); c.moveTo(x - rx * .92, y + h * .45); c.quadraticCurveTo(x, y + h * .95, x + rx * .92, y + h * .45); c.stroke();
  // 碗口和里面的料
  c.fillStyle = '#efe9df'; c.beginPath(); c.ellipse(x, y, rx, ry, 0, 0, 7); c.fill();
  c.fillStyle = sauce === 'ma' ? '#b8864f' : '#a86a22'; c.beginPath(); c.ellipse(x, y + .8 * k, rx * .8, ry * .66, 0, 0, 7); c.fill();
  c.save(); c.clip();
  if (sauce === 'ma') { c.strokeStyle = '#8f3a1c'; c.lineWidth = 1.2 * k; c.beginPath(); c.moveTo(x - rx * .5, y); c.quadraticCurveTo(x, y - 3 * k, x + rx * .4, y + 2 * k); c.stroke();
    c.fillStyle = '#5d8a3a'; for (let i = 0; i < 4; i++) c.fillRect(x - 5 * k + i * 3 * k, y - 1 * k + (i % 2) * 2 * k, 1.6 * k, 1.2 * k); }
  else { c.fillStyle = '#f2ead6'; for (let i = 0; i < 7; i++) c.fillRect(x - 7 * k + hash(i) * 14 * k, y - 2 * k + hash(i + 5) * 4 * k, 1.5 * k, 1.3 * k);
    c.fillStyle = '#5d8a3a'; for (let i = 0; i < 4; i++) c.fillRect(x - 6 * k + hash(i + 11) * 12 * k, y - 2 * k + hash(i + 2) * 4 * k, 1.6 * k, 1.2 * k);
    c.fillStyle = 'rgba(255,220,140,.45)'; c.beginPath(); c.ellipse(x - 3 * k, y - 1 * k, 3 * k, 1 * k, 0, 0, 7); c.fill(); }
  c.restore();
  c.strokeStyle = 'rgba(255,255,255,.7)'; c.lineWidth = .9; c.beginPath(); c.ellipse(x, y, rx, ry, 0, Math.PI * 1.05, Math.PI * 1.5); c.stroke();
  c.strokeStyle = 'rgba(90,70,55,.4)'; c.beginPath(); c.ellipse(x, y, rx, ry, 0, 0, 7); c.stroke();
  c.restore();
}

/* ---------- 水壶（不锈钢高汤壶） ---------- */
// (x,y) 是壶底中心；ang 往左倒的角度（弧度，正数往左倾）；返回壶嘴尖在屏幕上的位置
export function kettleSpout(x, y, k, ang) {
  const lx = -27 * k, ly = -44 * k;
  const ca = Math.cos(-ang), sa = Math.sin(-ang);
  return [x + lx * ca - ly * sa, y + lx * sa + ly * ca];
}
export function drawKettle(c, x, y, k, ang, lift = 0) {
  c.save();
  if (lift < .5) { c.fillStyle = `rgba(20,10,5,${.4 * (1 - lift * 2)})`; c.beginPath(); c.ellipse(x + 3, y + 2, 22 * k, 6 * k, 0, 0, 7); c.fill(); }
  c.translate(x, y); c.rotate(-ang); c.scale(k, k);
  // 壶嘴：从壶身左下伸出去
  c.beginPath(); c.moveTo(-14, -14); c.quadraticCurveTo(-22, -22, -28, -45); c.lineTo(-25, -45.5); c.quadraticCurveTo(-18, -26, -12, -22); c.closePath();
  c.fillStyle = '#9fa3a3'; c.fill(); c.strokeStyle = '#4f5354'; c.lineWidth = .9; c.stroke();
  // 把手
  c.strokeStyle = '#2d2724'; c.lineWidth = 5; c.lineCap = 'round'; c.beginPath(); c.moveTo(14, -48); c.bezierCurveTo(32, -50, 32, -14, 16, -12); c.stroke();
  c.strokeStyle = 'rgba(255,230,200,.25)'; c.lineWidth = 1.2; c.beginPath(); c.moveTo(16, -47); c.bezierCurveTo(30, -48, 30, -18, 18, -14); c.stroke();
  // 壶身：上窄下宽，拉丝不锈钢
  c.beginPath(); c.moveTo(-15, -50); c.lineTo(15, -50); c.bezierCurveTo(20, -30, 22, -10, 20, 0); c.lineTo(-20, 0); c.bezierCurveTo(-22, -10, -20, -30, -15, -50); c.closePath();
  const g = c.createLinearGradient(-22, 0, 22, 0);
  g.addColorStop(0, '#585d5f'); g.addColorStop(.18, '#c9cccb'); g.addColorStop(.3, '#f2efe8'); g.addColorStop(.42, '#a5a9a9'); g.addColorStop(.75, '#7a7f80'); g.addColorStop(.9, '#d9b98a'); g.addColorStop(1, '#4b4f51');
  c.fillStyle = g; c.fill();
  c.save(); c.clip(); c.strokeStyle = 'rgba(255,255,255,.06)'; c.lineWidth = .6;
  for (let i = 0; i < 18; i++) { c.beginPath(); c.moveTo(-24, -48 + i * 2.8); c.lineTo(24, -48 + i * 2.8); c.stroke(); }
  c.restore();
  c.strokeStyle = '#3d4143'; c.lineWidth = 1; c.stroke();
  // 壶盖和提钮
  c.beginPath(); c.ellipse(0, -50, 15, 3.6, 0, 0, 7); c.fillStyle = '#b9bcbc'; c.fill(); c.strokeStyle = '#4b4f51'; c.stroke();
  c.fillStyle = '#2d2724'; rr(c, -3.5, -57, 7, 6, 2); c.fill();
  // 腰上一道箍
  c.strokeStyle = 'rgba(40,40,40,.5)'; c.lineWidth = 1; c.beginPath(); c.moveTo(-19.5, -14); c.quadraticCurveTo(0, -11, 19.5, -14); c.stroke();
  c.restore();
}

/* ---------- 火力旋钮面板 ---------- */
// 面板中心 (x,y)：左边一个旋钮，右边三档字「小 中 大」，亮着的那档底下一颗小灯
export const KNOB = { w: 146, h: 40, knobDx: -48, labDx: [-6, 26, 58] };
export function drawKnob(c, x, y, ang, level, flash = 0, t = 0) {
  c.save();
  rr(c, x - KNOB.w / 2, y - KNOB.h / 2, KNOB.w, KNOB.h, 8);
  const g = c.createLinearGradient(0, y - 20, 0, y + 20); g.addColorStop(0, '#76603f'); g.addColorStop(.5, '#59462f'); g.addColorStop(1, '#3a2d21'); c.fillStyle = g; c.fill();
  c.save(); c.clip(); c.strokeStyle = 'rgba(255,230,180,.05)'; c.lineWidth = .7;
  for (let i = 0; i < 16; i++) { c.beginPath(); c.moveTo(x - 80, y - 20 + i * 2.6); c.lineTo(x + 80, y - 20 + i * 2.6); c.stroke(); }
  c.restore();
  c.strokeStyle = 'rgba(255,222,165,.28)'; c.lineWidth = 1; rr(c, x - KNOB.w / 2, y - KNOB.h / 2, KNOB.w, KNOB.h, 8); c.stroke();
  // 两颗铆钉
  c.fillStyle = 'rgba(255,225,170,.35)'; for (const dx of [-66, 66]) { c.beginPath(); c.arc(x + dx, y, 1.6, 0, 7); c.fill(); }
  c.font = '13px -apple-system,"PingFang SC","Noto Sans CJK SC","Microsoft YaHei",sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle';
  ['小', '中', '大'].forEach((s, i) => { const lx = x + KNOB.labDx[i], on = i === level;
    c.fillStyle = on ? '#ffe0a8' : 'rgba(236,214,180,.5)'; c.fillText(s, lx, y - 3);
    c.fillStyle = on ? (i === 2 ? '#ff9a4a' : '#ffc46a') : 'rgba(0,0,0,.35)'; c.beginPath(); c.arc(lx, y + 11, 2.2, 0, 7); c.fill();
    if (on) { c.fillStyle = 'rgba(255,170,80,.25)'; c.beginPath(); c.arc(lx, y + 11, 4.5, 0, 7); c.fill(); } });
  const kx = x + KNOB.knobDx;
  c.fillStyle = 'rgba(0,0,0,.45)'; c.beginPath(); c.arc(kx + 1, y + 2.5, 14.5, 0, 7); c.fill();
  const kg = c.createRadialGradient(kx - 5, y - 6, 2, kx, y, 14); kg.addColorStop(0, '#5d544d'); kg.addColorStop(1, '#1c1816'); c.fillStyle = kg; c.beginPath(); c.arc(kx, y, 13.5, 0, 7); c.fill();
  // 旋钮一圈防滑齿
  c.strokeStyle = 'rgba(255,240,220,.12)'; c.lineWidth = 1; for (let i = 0; i < 18; i++) { const a = i / 18 * Math.PI * 2 + ang; c.beginPath(); c.moveTo(kx + Math.cos(a) * 11.5, y + Math.sin(a) * 11.5); c.lineTo(kx + Math.cos(a) * 13.3, y + Math.sin(a) * 13.3); c.stroke(); }
  c.save(); c.translate(kx, y); c.rotate(ang); c.fillStyle = '#ecd6ab'; rr(c, -1.7, -12, 3.4, 9, 1.6); c.fill(); c.restore();
  if (flash > 0) { c.strokeStyle = `rgba(255,215,154,${flash})`; c.lineWidth = 2; c.beginPath(); c.arc(kx, y, 16 + (1 - flash) * 6, 0, 7); c.stroke(); }
  c.restore();
}

/* ---------- 汤的底纹（一次生成，画的时候慢慢挪） ---------- */
function periodicNoise(seed, P) {
  const h = (i, j) => { i = ((i % P) + P) % P; j = ((j % P) + P) % P; return hash(seed * 1000 + i * 57 + j * 131); };
  const sm = t => t * t * (3 - 2 * t);
  return (x, y) => { const i = Math.floor(x), j = Math.floor(y), fx = sm(x - i), fy = sm(y - j);
    const a = h(i, j), b = h(i + 1, j), c2 = h(i, j + 1), d = h(i + 1, j + 1);
    return a + (b - a) * fx + (c2 - a) * fy + (a - b - c2 + d) * fx * fy; };
}
export function makeSoupTex(kind) {
  const N = 192, cv = document.createElement('canvas'); cv.width = cv.height = N;
  const c = cv.getContext('2d'), im = c.createImageData(N, N), d = im.data;
  const n1 = periodicNoise(kind === 'red' ? 3 : 7, 4), n2 = periodicNoise(kind === 'red' ? 5 : 9, 8), n3 = periodicNoise(kind === 'red' ? 11 : 13, 16), n4 = periodicNoise(kind === 'red' ? 17 : 19, 12);
  const R = kind === 'red'
    ? { lo: hx('#7c1006'), mid: hx('#b8200c'), hi: hx('#de3a12'), oil: hx('#f2661a'), glint: hx('#ffcf8a') }
    : { lo: hx('#e6d6b6'), mid: hx('#f3e9d3'), hi: hx('#fdf8ec'), oil: hx('#f3cf78'), glint: hx('#fffdf4') };
  const lerp3 = (A, B, t) => [A[0] + (B[0] - A[0]) * t, A[1] + (B[1] - A[1]) * t, A[2] + (B[2] - A[2]) * t];
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const u = x / N, v = y / N;
    const f = .5 * n1(u * 4, v * 4) + .3 * n2(u * 8, v * 8) + .2 * n3(u * 16, v * 16);
    let col = f < .5 ? lerp3(R.lo, R.mid, clamp((f - .2) / .3)) : lerp3(R.mid, R.hi, clamp((f - .5) / .3));
    // 油花：另一层噪声高的地方是一片片油，边上一圈亮
    const o = n4(u * 12, v * 12) * .7 + n2(u * 8 + 3, v * 8 + 1) * .3;
    if (o > .56) { const t = clamp((o - .56) / .1); col = lerp3(col, R.oil, t * (kind === 'red' ? .75 : .55));
      if (o > .6 && o < .63) col = lerp3(col, R.glint, kind === 'red' ? .5 : .6); }
    const k = (y * N + x) * 4; d[k] = col[0]; d[k + 1] = col[1]; d[k + 2] = col[2]; d[k + 3] = 255;
  }
  c.putImageData(im, 0, 0);
  return cv;
}

/* ---------- 木纹 ---------- */
export function makeWoodTex(w, h, base, dark, seed = 1, horizontal = true) {
  const cv = document.createElement('canvas'); cv.width = w; cv.height = h;
  const c = cv.getContext('2d'), im = c.createImageData(w, h), d = im.data;
  const n = periodicNoise(seed, 8), n2 = periodicNoise(seed + 4, 32);
  const B = hx(base), D = hx(dark);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const a = horizontal ? y / h : x / w, b = horizontal ? x / w : y / h;
    const warp = n(b * 2, a * 8) * 2.2;
    const ring = Math.sin((a * 26 + warp) * Math.PI) * .5 + .5;
    const fine = n2(b * 4, a * 32);
    let t = .55 * Math.pow(ring, 3) + .3 * fine + .15 * n(b * 8, a * 2);
    t = clamp(t);
    const k = (y * w + x) * 4; d[k] = B[0] + (D[0] - B[0]) * t; d[k + 1] = B[1] + (D[1] - B[1]) * t; d[k + 2] = B[2] + (D[2] - B[2]) * t; d[k + 3] = 255;
  }
  c.putImageData(im, 0, 0);
  return cv;
}
