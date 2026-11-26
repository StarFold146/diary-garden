// 所有图形都在这里用 canvas 画：食物、像素小人、螃蟹。
// 同一样东西在台子上、手上、客人单子上用同一个函数画，只是大小不同。
'use strict';

export const C = {
  wall: '#efe9e1', wallLine: '#e3dbd0',
  counter: '#a8937f', counterTop: '#c4b19d',
  table: '#d9ccbd', mat: '#e4d9cc', tray: '#f3eee7',
  ink: '#4b4248', mute: '#8a7e75', faint: '#b3a79c',
  ok: '#8fa585', warn: '#cfa65f', bad: '#bf7b70',
};

/* ---------- 小工具 ---------- */
export function rr(c, x, y, w, h, r) {
  r = Math.min(r, w / 2, h / 2);
  c.beginPath(); c.moveTo(x + r, y); c.arcTo(x + w, y, x + w, y + h, r); c.arcTo(x + w, y + h, x, y + h, r);
  c.arcTo(x, y + h, x, y, r); c.arcTo(x, y, x + w, y, r); c.closePath();
}
const lerp = (a, b, t) => a + (b - a) * t;
function hex(h) { const n = parseInt(h.slice(1), 16); return [n >> 16 & 255, n >> 8 & 255, n & 255]; }
export function mixHex(a, b, t) { const A = hex(a), B = hex(b); t = Math.max(0, Math.min(1, t));
  return `rgb(${Math.round(lerp(A[0], B[0], t))},${Math.round(lerp(A[1], B[1], t))},${Math.round(lerp(A[2], B[2], t))})`; }
// 熟度 v：0 生、1 熟、2 糊，三段颜色之间插
function cookCol(raw, done, burnt, v) { return v <= 1 ? mixHex(raw, done, v) : mixHex(done, burnt, v - 1); }

/* ---------- 平底锅里的三样（俯视） ---------- */
// up/down：朝上那面、贴锅那面的熟度 0..2；squash：翻面时压扁 0..1
export function drawBacon(c, x, y, w, up = 1, down = 1, squash = 0) {
  const h = w * .34, sy = 1 - squash * .85;
  c.save(); c.translate(x, y); c.rotate(-.18); c.scale(1, sy);
  const path = (dy, amp) => {
    c.beginPath();
    for (let i = 0; i <= 16; i++) { const t = i / 16, xx = -w / 2 + t * w; c[i ? 'lineTo' : 'moveTo'](xx, -h / 2 + Math.sin(t * 9.4) * amp + dy); }
    for (let i = 16; i >= 0; i--) { const t = i / 16, xx = -w / 2 + t * w; c.lineTo(xx, h / 2 + Math.sin(t * 9.4 + .6) * amp + dy); }
    c.closePath();
  };
  // 底面的颜色从边上透出来一点
  path(0, h * .16); c.fillStyle = cookCol('#c98a86', '#8f4e3a', '#2f2420', down); c.fill();
  c.save(); c.scale(.93, .7); path(0, h * .16); c.fillStyle = cookCol('#d99a94', '#a5583f', '#3a2b25', up); c.fill(); c.restore();
  // 肥的那两道
  c.strokeStyle = cookCol('#f0dcd4', '#d6a679', '#4a3a31', up); c.lineWidth = h * .14; c.lineCap = 'round';
  for (const k of [-.18, .2]) { c.beginPath();
    for (let i = 1; i <= 15; i++) { const t = i / 16; c[i > 1 ? 'lineTo' : 'moveTo'](-w / 2 + t * w, Math.sin(t * 9.4 + .3) * h * .16 + k * h); } c.stroke(); }
  c.restore();
}
export function drawSausage(c, x, y, w, up = 1, down = 1, squash = 0) {
  const h = w * .3;
  c.save(); c.translate(x, y); c.rotate(.22); c.scale(1, 1 - squash * .6);
  rr(c, -w / 2, -h / 2, w, h, h / 2); c.fillStyle = cookCol('#d6a092', '#9c5d43', '#2d2320', down); c.fill();
  rr(c, -w / 2 + 1.5, -h / 2, w - 3, h * .7, h / 2); c.fillStyle = cookCol('#e0aea0', '#b06d4c', '#38291f', up); c.fill();
  if (up > .5) { c.strokeStyle = cookCol('#b06d4c', '#6f3d2b', '#1e1714', Math.max(0, up - .3)); c.lineWidth = Math.max(1, h * .1);
    for (const k of [-.22, 0, .22]) { c.beginPath(); c.moveTo(k * w - h * .2, -h * .3); c.lineTo(k * w + h * .2, h * .25); c.stroke(); } }
  c.fillStyle = 'rgba(255,245,235,.35)'; rr(c, -w * .32, -h * .32, w * .5, h * .14, h * .07); c.fill();
  c.restore();
}
export function drawPattyTop(c, x, y, w, up = 1, down = 1, squash = 0) {
  const r = w / 2;
  c.save(); c.translate(x, y); c.scale(1, 1 - squash * .85);
  c.beginPath(); for (let i = 0; i <= 24; i++) { const a = i / 24 * Math.PI * 2, rr2 = r * (1 + .04 * Math.sin(a * 5 + 1)); c[i ? 'lineTo' : 'moveTo'](Math.cos(a) * rr2, Math.sin(a) * rr2); }
  c.fillStyle = cookCol('#bf7f78', '#7b4a36', '#2a201c', down); c.fill();
  c.beginPath(); c.arc(0, -r * .06, r * .8, 0, 7); c.fillStyle = cookCol('#cf8f88', '#8b5640', '#33271f', up); c.fill();
  // 肉的颗粒
  c.fillStyle = cookCol('#e3b1a8', '#6e4232', '#221a16', up);
  for (let i = 0; i < 14; i++) { const a = i * 2.4, d = r * (.2 + .6 * ((i * .37) % 1)); c.fillRect(Math.cos(a) * d - 1, Math.sin(a) * d - 1, r * .1, r * .08); }
  c.restore();
}
// 冒烟：糊了之前提醒一下，两根细灰线
export function drawSmoke(c, x, y, s, t, k) {
  c.save(); c.strokeStyle = `rgba(150,140,136,${.4 * k})`; c.lineWidth = 1.2; c.lineCap = 'round';
  for (let j = 0; j < 2; j++) { c.beginPath();
    for (let i = 0; i <= 8; i++) { const u = i / 8; const xx = x + (j - .5) * s * .4 + Math.sin(u * 5 + t * 3 + j * 2) * s * .1, yy = y - u * s * .9;
      c[i ? 'lineTo' : 'moveTo'](xx, yy); } c.stroke(); }
  c.restore();
}

/* ---------- 汉堡（侧面） ---------- */
const BURGER_H = { bunB: .2, patty: .17, cheese: .07, lettuce: .09, tomato: .09, bunT: .34 };
export function burgerHeight(layers, w) {
  let h = 0; layers.forEach((k, i) => { h += w * (k === 'bun' ? (i === 0 ? BURGER_H.bunB : BURGER_H.bunT) : BURGER_H[k]) * .92; }); return h;
}
export function drawBurger(c, cx, base, w, layers) {
  let y = base;
  c.save();
  layers.forEach((k, i) => {
    if (k === 'bun' && i === 0) { const h = w * BURGER_H.bunB;
      rr(c, cx - w / 2, y - h, w, h, h * .45); c.fillStyle = '#d4a266'; c.fill();
      c.fillStyle = '#ecd2a6'; c.fillRect(cx - w / 2 + h * .3, y - h, w - h * .6, h * .28);
      y -= h * .92; return; }
    if (k === 'bun') { const h = w * BURGER_H.bunT;
      c.beginPath(); c.moveTo(cx - w / 2, y); c.quadraticCurveTo(cx - w / 2, y - h * 1.05, cx, y - h * 1.05); c.quadraticCurveTo(cx + w / 2, y - h * 1.05, cx + w / 2, y); c.closePath();
      c.fillStyle = '#d29a5c'; c.fill();
      c.fillStyle = '#f2e3c4';
      for (const [u, v] of [[-.25, .62], [0, .78], [.22, .6], [-.08, .48], [.32, .4], [-.34, .38]]) { c.beginPath(); c.ellipse(cx + u * w, y - v * h, w * .028, w * .016, u, 0, 7); c.fill(); }
      y -= h * .92; return; }
    const h = w * BURGER_H[k];
    if (k === 'patty') { rr(c, cx - w * .52, y - h, w * 1.04, h, h * .45); c.fillStyle = '#7b4a36'; c.fill();
      c.fillStyle = '#5f3828'; c.fillRect(cx - w * .45, y - h * .35, w * .9, h * .14); }
    else if (k === 'cheese') { c.fillStyle = '#e9c26a'; c.fillRect(cx - w * .54, y - h, w * 1.08, h);
      c.beginPath(); c.moveTo(cx - w * .3, y); c.lineTo(cx - w * .22, y + h * 1.3); c.lineTo(cx - w * .14, y); c.moveTo(cx + w * .26, y); c.lineTo(cx + w * .34, y + h * 1.1); c.lineTo(cx + w * .42, y); c.fill(); }
    else if (k === 'lettuce') { c.beginPath(); c.moveTo(cx - w * .58, y);
      for (let i = 0; i <= 10; i++) { const u = i / 10; c.lineTo(cx - w * .58 + u * w * 1.16, y - h * (.55 + .45 * Math.abs(Math.sin(u * 15)))); }
      c.lineTo(cx + w * .58, y); c.closePath(); c.fillStyle = '#93ad72'; c.fill(); }
    else if (k === 'tomato') { rr(c, cx - w * .5, y - h, w * .48, h, h * .4); c.fillStyle = '#c9675a'; c.fill();
      rr(c, cx + w * .02, y - h, w * .48, h, h * .4); c.fill(); }
    y -= h * .92;
  });
  c.restore();
}

// 汉堡台按钮上的料：画成一眼认得的形，不是薄薄一层
export function drawBurgerBtn(c, k, x, y) {
  c.save();
  if (k === 'bun') { drawBurger(c, x, y + 12, 32, ['bun', 'bun']); }
  else if (k === 'cheese') { c.fillStyle = '#e9c26a'; c.save(); c.translate(x, y); c.rotate(.12); A_rr(c, -13, -11, 26, 22, 2); c.fill();
    c.fillStyle = '#d9ad52'; for (const [u, v, r] of [[-5, -3, 2.5], [5, 4, 2], [3, -6, 1.6]]) { c.beginPath(); c.arc(u, v, r, 0, 7); c.fill(); } c.restore(); }
  else if (k === 'lettuce') { c.fillStyle = '#93ad72'; c.beginPath();
    for (let i = 0; i <= 24; i++) { const a = i / 24 * Math.PI * 2, r = 13 + 2.2 * Math.sin(a * 7); c[i ? 'lineTo' : 'moveTo'](x + Math.cos(a) * r, y + Math.sin(a) * r * .78); }
    c.fill(); c.strokeStyle = '#b4c895'; c.lineWidth = 1.5; c.beginPath(); c.moveTo(x - 9, y + 5); c.lineTo(x + 9, y - 5); c.stroke(); }
  else if (k === 'tomato') { c.fillStyle = '#c9675a'; c.beginPath(); c.arc(x, y, 12, 0, 7); c.fill();
    c.fillStyle = '#e0897a'; for (let i = 0; i < 5; i++) { const a = i / 5 * Math.PI * 2; c.beginPath(); c.ellipse(x + Math.cos(a) * 5.5, y + Math.sin(a) * 5.5, 3, 2, a, 0, 7); c.fill(); } }
  c.restore();
}
const A_rr = (...a) => rr(...a);

/* ---------- 寿司 ---------- */
// s: {top, press 0..1, done}
export function drawSushi(c, cx, cy, w, s) {
  const pressed = s.done ? 1 : Math.min(1, s.press || 0) * .6;
  const rw = w * .46, rh = w * .22;
  c.save();
  if (!s.noRice) {
  // 饭：没捏是一小堆，捏好是一块整齐的椭圆
  c.fillStyle = '#f4f0e6';
  if (pressed < 1) {
    c.beginPath();
    for (let i = 0; i <= 20; i++) { const a = i / 20 * Math.PI * 2; const bump = (1 - pressed) * .12 * Math.sin(a * 7 + 1);
      c[i ? 'lineTo' : 'moveTo'](cx + Math.cos(a) * rw * (.9 + bump) * (1 - pressed * .05), cy + Math.sin(a) * rh * (1.25 - pressed * .25) * (1 + bump)); }
    c.fill();
  } else { c.beginPath(); c.ellipse(cx, cy, rw, rh, 0, 0, 7); c.fill(); }
  c.fillStyle = '#d9d2c4';
  for (let i = 0; i < 9; i++) { const a = i * 2.3, d = .6 * ((i * .41) % 1); c.fillRect(cx + Math.cos(a) * rw * d, cy + Math.sin(a) * rh * d + rh * .3, w * .04, w * .025); }
  }
  if (s.top) {
    const tw = rw * 1.9, th = rh * 1.05, ty = cy - rh * .6, tilt = s.done ? 0 : -.12;
    c.save(); c.translate(cx, ty); c.rotate(tilt);
    if (s.top === 'salmon') { rr(c, -tw / 2, -th / 2, tw, th, th * .5); c.fillStyle = '#e59a72'; c.fill();
      c.strokeStyle = '#f6d6c2'; c.lineWidth = Math.max(1, w * .03);
      for (const k of [-.25, 0, .25]) { c.beginPath(); c.moveTo(k * tw - th * .25, -th * .4); c.quadraticCurveTo(k * tw + th * .15, 0, k * tw - th * .1, th * .42); c.stroke(); } }
    else if (s.top === 'tamago') { rr(c, -tw / 2, -th * .62, tw, th * 1.15, th * .2); c.fillStyle = '#ecd07c'; c.fill();
      c.fillStyle = '#d9b75c'; c.fillRect(-tw / 2 + 2, -th * .1, tw - 4, th * .1);
      c.fillStyle = '#3d4640'; c.fillRect(-tw * .1, -th * .65, tw * .2, th * 1.3); }
    else if (s.top === 'shrimp') { rr(c, -tw / 2, -th / 2, tw * .92, th, th * .5); c.fillStyle = '#efb3a0'; c.fill();
      c.fillStyle = '#e0866c'; for (const k of [-.3, -.1, .1, .3]) c.fillRect(k * tw - w * .02, -th * .48, w * .05, th * .96);
      c.beginPath(); c.moveTo(tw * .4, 0); c.lineTo(tw * .58, -th * .55); c.lineTo(tw * .6, th * .5); c.closePath(); c.fillStyle = '#d4705a'; c.fill(); }
    c.restore();
  }
  c.restore();
}

/* ---------- 冰淇淋 ---------- */
export const FLAVOR = { vanilla: '#f1e6c9', strawberry: '#e3aeb0', matcha: '#b8c693', choco: '#8d6a55' };
export function iceHeight(cont, n, w) { return (cont === 'cone' ? w * 1.25 : w * .85) + (n ? w * .3 + n * w * .5 : 0); }
export function drawIce(c, cx, base, w, cont, scoops) {
  c.save();
  let top;
  if (cont === 'cone') {
    const h = w * 1.25; top = base - h;
    c.beginPath(); c.moveTo(cx - w * .48, top); c.lineTo(cx + w * .48, top); c.lineTo(cx, base); c.closePath(); c.fillStyle = '#d8a96c'; c.fill();
    c.save(); c.clip(); c.strokeStyle = '#c08f53'; c.lineWidth = Math.max(1, w * .05);
    for (let i = -3; i <= 3; i++) { c.beginPath(); c.moveTo(cx + i * w * .22 - w, top - w * .2); c.lineTo(cx + i * w * .22 + w, top + w * 1.8); c.stroke();
      c.beginPath(); c.moveTo(cx + i * w * .22 + w, top - w * .2); c.lineTo(cx + i * w * .22 - w, top + w * 1.8); c.stroke(); }
    c.restore();
  } else {
    const h = w * .85; top = base - h;
    c.beginPath(); c.moveTo(cx - w * .5, top); c.lineTo(cx + w * .5, top); c.lineTo(cx + w * .36, base); c.lineTo(cx - w * .36, base); c.closePath();
    c.fillStyle = '#ece4da'; c.fill();
    c.fillStyle = '#c99a8f'; c.fillRect(cx - w * .46, top + h * .3, w * .92, h * .16);
  }
  // 球：一个压一个往上叠
  scoops.forEach((f, i) => {
    const r = w * .42, y = top - w * .12 - i * w * .5;
    c.fillStyle = FLAVOR[f] || '#ccc';
    c.beginPath(); c.arc(cx, y - r * .25, r, Math.PI * .92, Math.PI * 2.08);
    for (let k = 0; k <= 6; k++) { const u = k / 6; c.lineTo(cx + r * 1.02 - u * r * 2.04, y + r * .32 + (k % 2 ? r * .14 : 0)); }
    c.closePath(); c.fill();
    c.fillStyle = 'rgba(255,255,255,.28)'; c.beginPath(); c.ellipse(cx - r * .38, y - r * .6, r * .22, r * .12, -.5, 0, 7); c.fill();
  });
  c.restore();
}

/* ---------- 饮料 ---------- */
export const DRINK = { lemon: '#e8dc93', tea: '#b98d5d', soda: '#b9d6cf' };
export function drawCup(c, cx, base, w, kind, fill = 1) {
  const h = w * 1.45, top = base - h;
  c.save();
  c.beginPath(); c.moveTo(cx - w / 2, top); c.lineTo(cx + w / 2, top); c.lineTo(cx + w * .38, base); c.lineTo(cx - w * .38, base); c.closePath();
  c.fillStyle = 'rgba(255,255,255,.55)'; c.fill();
  c.save(); c.clip();
  const fy = base - h * .94 * fill;
  c.fillStyle = DRINK[kind] || '#ddd'; c.fillRect(cx - w, fy, w * 2, base - fy);
  if (fill > .2) { c.fillStyle = 'rgba(255,255,255,.45)'; c.fillRect(cx - w * .2, fy + h * .15, w * .14, w * .14); c.fillRect(cx + w * .05, fy + h * .32, w * .12, w * .12); }
  c.restore();
  c.strokeStyle = 'rgba(120,110,105,.45)'; c.lineWidth = Math.max(1, w * .05); c.stroke();
  if (fill >= 1) { c.strokeStyle = '#c99a8f'; c.lineWidth = Math.max(1.2, w * .07); c.beginPath(); c.moveTo(cx + w * .1, top + h * .2); c.lineTo(cx + w * .3, top - h * .25); c.stroke(); }
  c.restore();
}

/* ---------- 统一入口：按订单项/手上的东西画 ---------- */
// 返回这样东西画出来大概多高，给单子排版用
export function foodHeight(f, w) {
  switch (f.t) {
    case 'burger': return burgerHeight(f.layers, w) + 2;
    case 'ice': return iceHeight(f.cont, f.scoops.length, w * .62);
    case 'drink': return w * .55 * 1.45 + 2;
    case 'sushi': return w * .55;
    default: return w * .62;
  }
}
// cy 是这一格的中线；burger/ice/drink 按底边画
export function drawFood(c, f, cx, cy, w, extra) {
  const hgt = foodHeight(f, w), base = cy + hgt / 2;
  switch (f.t) {
    case 'egg': return extra && extra.egg ? extra.egg(c, cx, cy, w * .92) : null;
    case 'bacon': return drawBacon(c, cx, cy, w * .95, 1, 1);
    case 'sausage': return drawSausage(c, cx, cy, w * .9, 1, 1);
    case 'patty': return drawPattyTop(c, cx, cy, w * .7, 1, 1);
    case 'burger': return drawBurger(c, cx, base, w * .9, f.layers);
    case 'sushi': return drawSushi(c, cx, cy, w, { top: f.top, done: true });
    case 'ice': return drawIce(c, cx, base, w * .62, f.cont, f.scoops);
    case 'drink': return drawCup(c, cx, base, w * .55, f.kind, 1);
  }
}

/* ---------- 像素小人 ---------- */
// 14×26 格。外观：发型、发色、肤色、衣服、裤子
export const LOOKS = {
  hair: ['short', 'bob', 'long', 'bun', 'cap', 'side'],
  hairCol: ['#3b302c', '#5e4232', '#8c6a4a', '#2e2d36', '#b59a72', '#7a4a40'],
  skin: ['#f1d6bf', '#e6bd9c', '#cfa07c', '#a77657'],
  shirt: ['#7f95a8', '#b8866f', '#8ea385', '#c6ab6e', '#9b84a2', '#6f8188', '#c79390', '#d8cfc2'],
  pants: ['#4f4d58', '#6b5b4e', '#3f4a5a', '#7a7069'],
  hat: ['#b46a5a', '#5d7183', '#8b9a6e'],
};
const PW = 14, PH = 26;
const spriteCache = new Map();
function personSprite(look, mood, frame) {
  const key = JSON.stringify(look) + mood + frame;
  let cv = spriteCache.get(key); if (cv) return cv;
  cv = document.createElement('canvas'); cv.width = PW; cv.height = PH;
  const c = cv.getContext('2d');
  const px = (x, y, col, w = 1, h = 1) => { c.fillStyle = col; c.fillRect(x, y, w, h); };
  const { hair, hairCol: hc, skin, shirt, pants } = look;
  const dark = 'rgba(0,0,0,.18)';
  const T = 2; // 头顶留两行给发髻
  // 长发在身子后面
  if (hair === 'long') { px(2, T + 2, hc, 2, 12); px(10, T + 2, hc, 2, 12); }
  // 腿和鞋（走路时一条腿抬一格）
  const la = frame === 1 ? 1 : 0, lb = frame === 2 ? 1 : 0;
  px(4, T + 16, pants, 3, 6 - la); px(7, T + 16, pants, 3, 6 - lb);
  px(4, T + 22 - la, '#3a3436', 3, 1); px(7, T + 22 - lb, '#3a3436', 3, 1);
  // 身子、胳膊、手
  px(3, T + 9, shirt, 8, 7); px(2, T + 10, shirt, 1, 5); px(11, T + 10, shirt, 1, 5);
  px(3, T + 15, dark, 8, 1);
  px(2, T + 15, skin); px(11, T + 15, skin);
  px(6, T + 8, skin, 2, 1);
  // 脸
  px(3, T + 1, skin, 8, 7);
  // 头发
  if (hair === 'cap') {
    px(3, T - 1, look.hat, 8, 1); px(2, T, look.hat, 10, 2); px(2, T + 2, 'rgba(0,0,0,.25)', 10, 1); px(2, T + 2, look.hat, 10, 1);
    px(2, T + 3, hc, 1, 2); px(11, T + 3, hc, 1, 2);
  } else {
    px(4, T - 1, hc, 6, 1); px(3, T, hc, 8, 2); px(2, T + 1, hc, 1, 3); px(11, T + 1, hc, 1, 3);
    if (hair === 'short') { px(3, T + 2, hc, 1, 1); px(10, T + 2, hc, 1, 1); }
    if (hair === 'bob') { px(2, T + 4, hc, 1, 5); px(11, T + 4, hc, 1, 5); px(3, T + 2, hc, 2, 1); px(10, T + 2, hc, 1, 2); }
    if (hair === 'long') { px(3, T + 2, hc, 1, 2); px(10, T + 2, hc, 1, 2); }
    if (hair === 'bun') { px(6, T - 3, hc, 2, 2); px(3, T + 2, hc, 1, 1); px(10, T + 2, hc, 1, 1); }
    if (hair === 'side') { px(3, T + 2, hc, 4, 1); px(3, T + 3, hc, 2, 1); px(10, T + 2, hc, 1, 1); }
  }
  // 表情
  const ink = '#2f2a2c';
  const ey = T + 4;
  if (mood === 'happy') { px(4, ey + 1, ink, 2, 1); px(8, ey + 1, ink, 2, 1); px(4, ey, ink); px(9, ey, ink); px(6, T + 6, '#b9666a', 2, 1); }
  else if (mood === 'frown') { px(4, ey - 1, 'rgba(47,42,44,.45)', 2, 1); px(8, ey - 1, 'rgba(47,42,44,.45)', 2, 1); px(5, ey, ink, 1, 2); px(8, ey, ink, 1, 2); px(6, T + 7, 'rgba(90,50,50,.55)', 2, 1); }
  else if (mood === 'blink') { px(5, ey + 1, ink); px(8, ey + 1, ink); }
  else if (mood === 'shiftyL') { px(4, ey, ink, 1, 2); px(7, ey, ink, 1, 2); px(4, ey - 1, 'rgba(0,0,0,.25)', 2, 1); px(7, ey - 1, 'rgba(0,0,0,.25)', 2, 1); }
  else if (mood === 'shiftyR') { px(6, ey, ink, 1, 2); px(9, ey, ink, 1, 2); px(5, ey - 1, 'rgba(0,0,0,.25)', 2, 1); px(8, ey - 1, 'rgba(0,0,0,.25)', 2, 1); }
  else { px(5, ey, ink, 1, 2); px(8, ey, ink, 1, 2); }
  spriteCache.set(key, cv);
  return cv;
}
export const PERSON = { w: PW, h: PH };
// (x, feet) 是脚底中点
export function drawPerson(c, look, mood, frame, x, feet, P) {
  const cv = personSprite(look, mood, frame);
  c.imageSmoothingEnabled = false;
  c.drawImage(cv, Math.round(x - PW * P / 2), Math.round(feet - PH * P), PW * P, PH * P);
}

/* ---------- 螃蟹：一只橙色像素小方螃蟹，格子坐标照原样 ---------- */
const CRAB_OUT = [[-6.17, -9.17, 12.34, 7.34], [-7.17, -7.17, 1.34, 2.34], [5.83, -10.17, 1.34, 3.34],
  [-5.17, -2.17, 1.34, 2.34], [-2.17, -2.17, 1.34, 2.34], [0.83, -2.17, 1.34, 2.34], [3.83, -2.17, 1.34, 2.34]];
const CRAB_BODY = [[-6, -9, 12, 7], [-7, -7, 1, 2], [6, -10, 1, 3], [-5, -2, 1, 2], [-2, -2, 1, 2], [1, -2, 1, 2], [4, -2, 1, 2]];
const CRAB_EYES = [[-3.5, -7.5, 1, 2], [2.5, -7.5, 1, 2]];
const CRAB_SHUT = [[-3.9, -6.1, 1.8, .5], [2.1, -6.1, 1.8, .5]];
const CRAB_CHEEK = [[-5.4, -5.5, 1.5, .6], [3.9, -5.5, 1.5, .6]];
export const CRAB = { w: 15, h: 11 };
// (x, feet) 是脚底中点；u 是一格多大；step 0/1 走路时腿交替抬一点
export function drawCrab(c, x, feet, u, shut, step = 0) {
  c.save(); c.translate(x, feet); c.scale(u, u);
  const f = (rs, col, legs) => { c.fillStyle = col; rs.forEach((r, i) => { const lift = legs && i >= 3 && ((i + step) % 2) && step ? .5 : 0; c.fillRect(r[0], r[1] - lift, r[2], r[3]); }); };
  f(CRAB_OUT, '#1c1a19', true); f(CRAB_BODY, '#d97757', true);
  f(shut ? CRAB_SHUT : CRAB_EYES, '#1c1a19');
  f(CRAB_CHEEK, 'rgba(242,166,189,.85)');
  c.restore();
}
