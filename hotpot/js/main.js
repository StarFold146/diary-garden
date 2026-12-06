// 火锅店 第四版（只改美术：整店调暖调亮、汤和六样菜重画，毛肚换丸子、虾滑换鱼片）。第三版：一桌一口鸳鸯锅，四只小动物点菜，每样菜指定红汤或白汤。
// 玩家自己把菜拖进锅的红半或白半、看状态卡煮到正好、再拖给点它的客人；煮烂没人要的丢进渣碟。火、汤、荤素上限照旧。
'use strict';
import { animalSprite, KINDS, ANIMAL } from './animals.js?v=4';
import { rr, mix, rgba, FOODS, FOOD_KEYS, MUSH_TAIL, cookV, drawPiece, drawDish, drawPlate, drawBowl, drawKettle, kettleSpout, drawKnob, KNOB, makeSoupTex, makeWoodTex } from './art.js?v=4';
import { Snd } from './sound.js?v=4';
import { GLYPH_URL, GLYPH_CHARS, GLYPH_CELL } from './glyphs.js?v=4';

/* ---------- 开关 ---------- */
const qs = new URLSearchParams(location.search);
const TEST = qs.get('test') === '1';
const SPEED = Math.max(.1, Math.min(20, +qs.get('speed') || 1));
function mulberry32(a) { return () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
const SEED = qs.has('seed') ? (+qs.get('seed') | 0) : (Math.random() * 1e9) | 0;
const rnd = mulberry32(SEED), vr = Math.random;   // rnd 管玩法（可固定），vr 只管冒泡冒气这些看的
const pick = a => a[Math.floor(rnd() * a.length)];
const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));
const ease = t => t < .5 ? 2 * t * t : 1 - (-2 * t + 2) ** 2 / 2;
const lerp = (a, b, t) => a + (b - a) * t;

/* ---------- 版面（设计尺寸 390×844，竖屏） ---------- */
const W = 390, H = 844;
// 第二版：桌子这一整片（搁板、客人、桌、锅、旋钮、凳子）比第一版整体上移 64，备菜台下移 34，中间腾出两排状态卡
const TABLE = { cx: 195, cy: 388, rx: 186, ry: 96, th: 20 };
const POT = { cx: 195, cy: 376, rx: 106, ry: 51, wall: 26 };
const KNOB_P = { x: 195, y: 520 };
const COUNTER_Y = 668;
const KETTLE0 = { x: 350, y: 796, k: 1.12 };
const DISHES = [
  { key: 'beef', x: 62, y: 728, row: 0 }, { key: 'tripe', x: 155, y: 728, row: 0 }, { key: 'shrimp', x: 248, y: 728, row: 0 },
  { key: 'tofu', x: 106, y: 768, row: 1 }, { key: 'greens', x: 199, y: 768, row: 1 }, { key: 'potato', x: 290, y: 768, row: 1 },
];
// 每半边锅同时能放几块：荤、素分开算
const CAP = { meat: 3, veg: 2 };
// 渣碟：状态卡右边
const SCRAP = { x: 360, y: 626 };
// 开门后四个座位第几秒来第一位客人（前 30 秒从容）
const FIRST_ARRIVE = [1, 9, 20, 32];
// 点菜后等几秒开始掉满意、等几秒走人：开门时 20/45，越到后半晚越没耐心，打烊前 16/38
const PATIENCE = { frown: 20, leave: 45, frownLate: 16, leaveLate: 38 };
// 状态卡：两排，上红汤下白汤；每排左边一根汤量条，右边先荤后素的卡位
const CARD = { w: 56, h: 44, gap: 4, y0: 573, rowGap: 3, x0: 28, groupGap: 12 };
const PIECE_K = 1.55;   // 锅里一块菜画多大（第一版 1.05，第三版 1.25）
const DISH_K = 1.1;
// 四个座：0、1 后排正对镜头；2、3 前排背对镜头。dir：朝锅那边是右（+1）还是左（-1）
const SEATS = [
  { i: 0, view: 'front', x: 116, top: 229, ap: 4.8, dir: 1, plate: [92, 330], bowl: [150, 325], bub: [116, 192], from: -70 },
  { i: 1, view: 'front', x: 274, top: 229, ap: 4.8, dir: -1, plate: [298, 330], bowl: [240, 325], bub: [274, 192], from: W + 70 },
  { i: 2, view: 'back', x: 60, top: 436, ap: 5.4, dir: 1, plate: [122, 458], bowl: [152, 474], bub: [62, 384], from: -80 },
  { i: 3, view: 'back', x: 330, top: 436, ap: 5.4, dir: -1, plate: [268, 458], bowl: [238, 474], bub: [328, 384], from: W + 80 },
];
for (const s of SEATS) {
  const A = s.ap;
  if (s.view === 'front') { s.hand = [s.x + s.dir * 11, s.top + 15 * A]; s.rest = [s.x + s.dir * 30, 310]; s.mouth = [s.x, s.top + 9.5 * A]; }
  else { s.hand = [s.x + s.dir * 12, s.top + 10 * A]; s.rest = [s.x + s.dir * 40, 442]; s.mouth = [s.x + s.dir * 2, s.top + 7 * A]; }
}
const FIRE_COOK = [.6, 1, 1.7], FIRE_EVAP = [.004, .01, .024], FIRE_ANG = [-1.05, 0, 1.05];
const FIRE_NAME = ['小火', '中火', '大火'];
const DAY_LEN = +qs.get('dayLen') || 180;
const C = { ink: '#4b4248', cream: '#f4e6cf', mute: 'rgba(250,236,212,.78)', wood: 'rgba(74,38,14,.55)', ok: '#8fa585', warn: '#cfa65f', bad: '#bf7b70', gold: '#e9c46a' };

/* ---------- 汤的形状：太极那条 S 把锅分成两半，左红右白 ---------- */
function halfPath(c, side, cx, cy, rx, ry) {
  c.save(); c.translate(cx, cy); c.scale(rx, ry); c.beginPath();
  if (side === 0) { c.moveTo(0, -1); c.arc(0, 0, 1, -Math.PI / 2, Math.PI / 2, true); c.arc(0, .5, .5, Math.PI / 2, -Math.PI / 2, false); c.arc(0, -.5, .5, Math.PI / 2, -Math.PI / 2, true); }
  else { c.moveTo(0, -1); c.arc(0, 0, 1, -Math.PI / 2, Math.PI / 2, false); c.arc(0, .5, .5, Math.PI / 2, -Math.PI / 2, false); c.arc(0, -.5, .5, Math.PI / 2, -Math.PI / 2, true); }
  c.closePath(); c.restore();
}
function sPath(c, cx, cy, rx, ry) { c.save(); c.translate(cx, cy); c.scale(rx, ry); c.beginPath(); c.moveTo(0, -1); c.arc(0, -.5, .5, -Math.PI / 2, Math.PI / 2, false); c.arc(0, .5, .5, -Math.PI / 2, Math.PI / 2, true); c.restore(); }
function inRed(u, v) { if (u < 0) return !(Math.hypot(u, v - .5) < .5); return Math.hypot(u, v + .5) < .5; }
function sideOf(u, v) { return inRed(u, v) ? 0 : 1; }
function randIn(side, r = Math.random, m = .72) {
  for (let k = 0; k < 200; k++) { const u = r() * 2 - 1, v = r() * 2 - 1;
    if (u * u + v * v > m) continue; if (sideOf(u, v) !== side || sideOf(u + .17, v) !== side || sideOf(u - .17, v) !== side || sideOf(u, v + .17) !== side || sideOf(u, v - .17) !== side) continue; return [u, v]; }
  return [side ? .5 : -.5, 0];
}
// 汤面：水位越低，汤面越往下沉，露出更多锅内壁
const surfD = L => 5 + (1 - clamp(L)) * 17;
const surf = side => ({ cx: POT.cx, cy: POT.cy + surfD(G.soup[side]), rx: POT.rx * .9, ry: POT.ry * .88 });
function uvToXY(u, v, side) { const s = surf(side); return [s.cx + u * s.rx * .94, s.cy + v * s.ry * .94]; }

/* ---------- 状态 ---------- */
const G = {
  screen: 'title', t: 0, clock: 0, dayLen: DAY_LEN, closing: false, endT: 0, fire: 1, fireAng: 0, knobFlash: 0,
  soup: [.86, .86], seats: SEATS.map(s => ({ a: null, respawn: FIRST_ARRIVE[s.i] })), pieces: [], flies: [], nextId: 1,
  coins: 0, sel: null, selPiece: null, hint: null, fx: [], steam: [], bubbles: [], splash: [], smoke: [], scrapN: 0, guideDone: false,
  capFlash: [{ meat: 0, veg: 0 }, { meat: 0, veg: 0 }],
  kettle: { mode: 'rest', x: KETTLE0.x, y: KETTLE0.y, ang: 0, t: 0, pid: null, pour: false, side: 0, from: null, to: null, fullFx: 0 },
  stats: null,
};
function newStats() { return { guests: 0, full: 0, angry: 0, earned: 0, tips: 0, satSum: 0, satN: 0, drops: 0, bounced: 0, served: 0, good: 0, wrongSoup: 0, raw: 0, mush: 0, wrongPerson: 0, tossed: 0, pours: 0, poured: 0, fireChanges: 0 }; }
G.stats = newStats();

/* ---------- 客人：坐着等、点菜、吃、走 ---------- */
// 这一晚走到哪了（0 开门 → 1 打烊）：来客间隔、每位点几样、两样之间想多久都跟着它变
const ramp = () => clamp(G.t / G.dayLen);
const patFrown = () => lerp(PATIENCE.frown, PATIENCE.frownLate, ramp()), patLeave = () => lerp(PATIENCE.leave, PATIENCE.leaveLate, ramp());
function newAnimal(s) {
  const kind = pick(Object.keys(KINDS)), k = ramp();
  const a = { look: { kind, pal: pick(KINDS[kind]) }, state: 'arrive', t: 0, want: 2 + (rnd() < lerp(.25, .75, k) ? 1 : 0), dishes: 0,
    order: null, lastOrder: null, wait: 0, bowl: [], sat: .74, mood: 'normal', moodT: 0, blinkT: 2 + rnd() * 3,
    distract: 0, nextD: 6 + rnd() * 8, chew: 0, think: 0, sauce: rnd() < .5 ? 'ma' : 'you',
    hand: { ph: 'rest', t: 0, dur: 0, from: s.rest.slice(), tgt: null, carry: null } };
  G.stats.guests++;
  return a;
}
function setMood(a, m, d) { a.mood = m; a.moodT = d; }
// 一次点一样：哪样菜 + 要红汤（0）还是白汤（1）
function newOrder(s, a) {
  let k; do k = pick(FOOD_KEYS); while (k === a.lastOrder);
  a.order = { kind: k, soup: rnd() < .5 ? 0 : 1 }; a.lastOrder = k; a.wait = 0; a.state = 'order';
}
// 走的时候：钱在每样菜送到时已经收了，这里只算小费和满意
function pay(i, angry) {
  const s = SEATS[i], a = G.seats[i].a;
  const tip = !angry && a.sat > .85 ? 3 : 0;
  G.coins += tip; G.stats.earned += tip; G.stats.tips += tip;
  G.stats.satSum += angry ? Math.min(a.sat, .3) : a.sat; G.stats.satN++;
  if (angry) { G.stats.angry++; setMood(a, 'frown', 9); fx(s.bub[0], s.bub[1] - 10, '等太久，走了', C.bad); }
  else { G.stats.full++; setMood(a, 'happy', 9); fx(s.bub[0], s.bub[1] - 10, tip ? `吃饱了  小费 +${tip}` : '吃饱了', '#6f8a5f'); if (tip) Snd.coin(); }
  a.state = 'leave'; a.t = 0; a.order = null;
}
// 这半边这一类还有没有空位：有就给最小的空卡位号，没有给 -1
function freeSlot(side, cat) {
  const used = new Set(G.pieces.filter(p => p.side === side && p.cat === cat).map(p => p.slot));
  for (let k = 0; k < CAP[cat]; k++) if (!used.has(k)) return k;
  return -1;
}

/* ---------- 筷子：客人只从自己碗里夹起来吃，不再伸进锅里 ---------- */
function tipNow(s, a) {
  const h = a.hand;
  if (h.ph === 'rest') return s.rest;
  const to = typeof h.tgt === 'function' ? h.tgt() : h.tgt;
  const e = ease(clamp(h.t / h.dur)), lift = Math.sin(Math.PI * clamp(h.t / h.dur)) * (h.ph === 'toMouth' ? 6 : 14);
  return [lerp(h.from[0], to[0], e), lerp(h.from[1], to[1], e) - lift];
}
function go(s, a, ph, dur, tgt) { const h = a.hand; h.from = tipNow(s, a).slice(); h.ph = ph; h.t = 0; h.dur = dur; h.tgt = tgt; }
const piecePos = p => { const [x, y] = uvToXY(p.u, p.v, p.side); return [x, y + p.sub * 2 + Math.sin(G.clock * 3 + p.seed) * .8]; };
function handArrive(s, a) {
  const h = a.hand;
  switch (h.ph) {
    case 'toBowl': { h.carry = a.bowl.shift() || null; return go(s, a, 'toMouth', .32, s.mouth); }
    case 'toMouth': { h.carry = null; a.chew = 1.1; return go(s, a, 'back', .4, s.rest); }
    case 'back': h.ph = 'rest'; return;
  }
}

/* ---------- 下锅：玩家把一块生菜放进红半或白半 ---------- */
// 落点 (x,y) 在不在汤面上：在就给出哪半边，和放下的位置（往里收一点，离中间那条 S 留点边）
function potHit(x, y) {
  let s = surf(0), u = (x - s.cx) / (s.rx * .94), v = (y - s.cy) / (s.ry * .94);
  if (u * u + v * v > 1.3) { s = surf(1); u = (x - s.cx) / (s.rx * .94); v = (y - s.cy) / (s.ry * .94); if (u * u + v * v > 1.3) return null; }
  const side = sideOf(u, v);
  s = surf(side); u = (x - s.cx) / (s.rx * .94); v = (y - s.cy) / (s.ry * .94);
  const r = Math.hypot(u, v); if (r > .78) { u *= .78 / r; v *= .78 / r; }
  const okAt = (u, v) => [[0, 0], [.15, 0], [-.15, 0], [0, .15], [0, -.15]].every(([du, dv]) => sideOf(u + du, v + dv) === side);
  for (let k = 0; k < 12 && !okAt(u, v); k++) { u = lerp(u, side ? .5 : -.5, .25); v = lerp(v, 0, .25); }
  return { side, u, v };
}
// 返回 null（没落在锅里）/ 'full'（这半边这一类满了，弹回盘子）/ 'in'
function putIn(kind, x, y) {
  const h = potHit(x, y); if (!h) return null;
  const { side, u, v } = h, cat = FOODS[kind].cat, slot = freeSlot(side, cat);
  const [px, py] = uvToXY(u, v, side);
  if (slot < 0) {
    G.capFlash[side][cat] = 1; G.stats.bounced++; Snd.nope();
    const [gx, gy] = groupTop(side, cat); fx(gx, gy, `${side ? '白汤' : '红汤'}${cat === 'meat' ? '荤菜' : '素菜'}满了`, C.bad, 1.2);
    const d = DISHES.find(d => d.key === kind);
    G.flies.push({ p: { kind, t: 0, rot: 0, seed: 2, side: -1 }, owner: -1, from: [px, py], to: [d.x, d.y - 6], t: 0, dur: .4 });
    for (let k = 0; k < 4; k++) G.splash.push({ x: px, y: py, vx: (vr() - .5) * 30, vy: -30 - vr() * 30, t: 0, side });
    return 'full';
  }
  G.pieces.push({ id: G.nextId++, kind, cat, slot, side, u, v, t: 0, sub: 1, seed: 1 + rnd() * 9, rot: (rnd() - .5) * 1.6, held: false });
  G.stats.drops++; Snd.plop();
  for (let k = 0; k < 6; k++) G.splash.push({ x: px, y: py, vx: (vr() - .5) * 40, vy: -20 - vr() * 30, t: 0, side });
  return 'in';
}

/* ---------- 夹给客人：对不对当场判 ---------- */
// 'wrong' 他没点这个（回锅）/ 'raw' 生的不收（回锅、小扣）/ 'ok' 收下（再看汤对不对、烂没烂）
function give(p, si, from) {
  const i = G.pieces.indexOf(p); if (i < 0) return null;
  const s = SEATS[si], a = G.seats[si] && G.seats[si].a, f = FOODS[p.kind];
  p.held = false; G.selPiece = null;
  if (!a || a.state !== 'order' || a.order.kind !== p.kind) {
    G.stats.wrongPerson++; Snd.nope();
    if (a) { fx(s.bub[0], s.bub[1] - 36, a.state === 'order' ? `要的是${FOODS[a.order.kind].name}` : '没点这个', C.ink, 1.2); setMood(a, 'frown', .8); }
    return 'wrong';
  }
  const st = stageOf(p);
  if (st === 0) { a.sat = clamp(a.sat - .04); setMood(a, 'frown', 1); G.stats.raw++; Snd.nope(); fx(s.bub[0], s.bub[1] - 36, `${f.name}还生着`, C.bad, 1.2); return 'raw'; }
  G.pieces.splice(i, 1);
  G.flies.push({ p, owner: si, from, to: [s.bowl[0], s.bowl[1] - 3], t: 0, dur: .28 });
  const soupOk = p.side === a.order.soup;
  let mult = 1, d = 0, y = s.bub[1] - 36;
  if (st === 2) { d -= .15; mult *= .3; G.stats.mush++; fx(s.bub[0], y, `${f.name}煮烂了`, C.bad, 1.5); y -= 24; }
  if (!soupOk) { d -= .1; mult *= .6; G.stats.wrongSoup++; fx(s.bub[0], y, a.order.soup ? '好辣！要白汤的' : '没味，要红汤的', C.bad, 1.5); y -= 24; }
  if (st === 1 && soupOk) { d += a.wait < 12 ? .07 : .04; G.stats.good++; setMood(a, 'happy', 1.3); G.guideDone = true; }
  else setMood(a, 'frown', 1.8);
  a.sat = clamp(a.sat + d);
  const earn = Math.round(f.price * mult); G.coins += earn; G.stats.earned += earn; G.stats.served++;
  fx(s.bub[0], y, `+${earn}`, mult === 1 ? '#6f8a5f' : C.ink, 1.1);
  a.order = null; a.dishes++; a.state = 'eat'; Snd.clink(); if (mult === 1) Snd.coin();
  return 'ok';
}
// 丢进渣碟
function toss(p, from) {
  const i = G.pieces.indexOf(p); if (i < 0) return false;
  G.pieces.splice(i, 1); p.held = false; if (G.selPiece === p) G.selPiece = null;
  G.flies.push({ p, owner: -2, from, to: [SCRAP.x, SCRAP.y - 2], t: 0, dur: .25 });
  G.stats.tossed++; Snd.plop();
  return true;
}

function stepSeat(st, s, dt) {
  if (!st.a) {
    if (G.closing) return;
    st.respawn -= dt; if (st.respawn <= 0) st.a = newAnimal(s);
    return;
  }
  const a = st.a; a.t += dt; a.moodT -= dt; a.blinkT -= dt; a.chew = Math.max(0, a.chew - dt);
  if (a.moodT <= 0 && a.mood !== 'normal' && a.state !== 'leave') a.mood = 'normal';
  if (a.blinkT <= 0) { a.blinkT = 2 + rnd() * 3.5; if (a.mood === 'normal') setMood(a, 'blink', .14); }
  // 看手机：等菜时的样子，不影响判定
  if (a.distract > 0) a.distract -= dt;
  else if (a.state === 'order') { a.nextD -= dt; if (a.nextD <= 0) { a.distract = 3 + rnd() * 3; a.nextD = 8 + rnd() * 10; } }
  // 要的那边汤干了：着急
  if (a.state === 'order' && G.soup[a.order.soup] < .12) { a.sat = clamp(a.sat - .014 * dt); if (a.moodT <= 0) setMood(a, 'frown', .6); }
  const h = a.hand;
  if (h.ph !== 'rest') { h.t += dt; if (h.t >= h.dur) handArrive(s, a); }
  switch (a.state) {
    case 'arrive': if (a.t >= 1.1) { a.state = 'think'; a.think = .5 + rnd() * .8; } break;
    case 'think': a.think -= dt; if (a.think <= 0) { if (G.closing) { if (a.dishes) pay(s.i, false); else { a.state = 'leave'; a.t = 0; } } else newOrder(s, a); } break;
    case 'order':
      a.wait += dt;
      if (a.wait > patFrown()) { a.sat = clamp(a.sat - .016 * dt); if (a.moodT <= 0) setMood(a, 'frown', .5); }
      if (a.wait > patLeave()) pay(s.i, true);
      else if (G.closing) { a.order = null; if (a.dishes) pay(s.i, false); else { a.state = 'leave'; a.t = 0; } }
      break;
    case 'eat':
      if (h.ph === 'rest' && a.chew <= 0) {
        if (a.bowl.length) go(s, a, 'toBowl', .35, s.bowl);
        else if (!G.flies.some(f => f.owner === s.i)) {
          if (a.dishes < a.want && !G.closing) { a.state = 'think'; a.think = lerp(3, 1.2, ramp()) + rnd() * 1.5; }
          else pay(s.i, false);
        }
      }
      break;
    case 'leave': if (a.t >= 1.1) { st.a = null; st.respawn = lerp(7, 2.5, ramp()) + rnd() * 2; } break;
  }
}

/* ---------- 一晚 ---------- */
function startNight() {
  G.t = 0; G.closing = false; G.endT = 0; G.soup = [.86, .86]; G.fire = 1; G.pieces = []; G.flies = []; G.fx = []; G.sel = null; G.selPiece = null;
  G.scrapN = 0; G.guideDone = false; G.capFlash = [{ meat: 0, veg: 0 }, { meat: 0, veg: 0 }];
  G.seats = SEATS.map(s => ({ a: null, respawn: FIRST_ARRIVE[s.i] })); G.stats = newStats(); G.coins = 0;
  Object.assign(G.kettle, { mode: 'rest', x: KETTLE0.x, y: KETTLE0.y, ang: 0, pid: null, pour: false });
  ptrs.clear(); G.screen = 'play'; hidePanel();
}
function endNight() { G.screen = 'summary'; ptrs.clear(); G.kettle.mode = 'rest'; G.kettle.x = KETTLE0.x; G.kettle.y = KETTLE0.y; G.kettle.ang = 0; G.kettle.pour = false; Snd.pour(false); showSummary(); }

function update(dt) {
  G.clock += dt;
  for (const f of G.fx) f.t += dt; G.fx = G.fx.filter(f => f.t < f.life);
  G.knobFlash = Math.max(0, G.knobFlash - dt * 2.5);
  G.fireAng += (FIRE_ANG[G.fire] - G.fireAng) * Math.min(1, dt * 12);
  stepVisual(dt);
  if (G.screen !== 'play') return;
  G.t += dt;
  if (!G.closing && G.t >= G.dayLen) { G.closing = true; fx(W / 2, 266, '打烊了', C.ink, 2.4); }
  for (let s = 0; s < 2; s++) G.soup[s] = Math.max(0, G.soup[s] - FIRE_EVAP[G.fire] * dt);
  stepKettle(dt);
  for (const s of [0, 1]) for (const k of ['meat', 'veg']) G.capFlash[s][k] = Math.max(0, G.capFlash[s][k] - dt * 1.2);
  for (const p of G.pieces) {
    if (p.held) continue;   // 夹在手上的不煮
    p.t += dt * FIRE_COOK[G.fire] * (G.soup[p.side] <= .02 ? 2 : 1);
    const f = FOODS[p.kind];
    const floatTo = p.kind === 'shrimp' ? (p.t >= f.ok ? .15 : .7) : p.kind === 'potato' || p.kind === 'tofu' ? .45 : .25;
    p.sub += (floatTo - p.sub) * Math.min(1, dt * 1.6);
  }
  // 飞着的菜：owner ≥0 落进那位客人的碗，-1 弹回盘子，-2 进渣碟
  for (const f of G.flies) { f.t += dt; if (f.t >= f.dur) { if (f.owner >= 0) { const st = G.seats[f.owner]; if (st.a) st.a.bowl.push(f.p); } else if (f.owner === -2) G.scrapN++; f.done = true; } }
  G.flies = G.flies.filter(f => !f.done);
  G.seats.forEach((st, i) => stepSeat(st, SEATS[i], dt));
  if (G.closing) {
    const any = G.seats.some(st => st.a);
    if (!any) { G.endT += dt; if (G.endT > 1) endNight(); }
    else if (G.t > G.dayLen + 40) { G.seats.forEach((st, i) => { if (st.a && st.a.state !== 'leave') pay(i, false); }); }
  }
}

/* ---------- 水壶 ---------- */
function kettleSpoutNow() { const K = G.kettle; return kettleSpout(K.x, K.y, KETTLE0.k, K.ang); }
function pourTarget() {
  const [sx, sy] = kettleSpoutNow();
  const u = (sx - POT.cx) / (POT.rx * .9);
  if (Math.abs(u) > .9 || sy > POT.cy + POT.ry || sy < POT.cy - POT.ry - 120) return null;
  const v = .15, side = sideOf(u, v);
  const s = surf(side); return { side, x: sx, y: s.cy + v * s.ry };
}
function stepKettle(dt) {
  const K = G.kettle;
  K.t += dt;
  let wantAng = 0;
  if (K.mode === 'drag') { wantAng = pourTarget() ? .78 : .12; }
  else if (K.mode === 'auto') {
    const fly = .35, pourT = 1.5;
    if (K.t < fly) { const e = ease(K.t / fly); K.x = lerp(K.from[0], K.to[0], e); K.y = lerp(K.from[1], K.to[1], e); wantAng = .3; }
    else if (K.t < fly + pourT) { K.x = K.to[0]; K.y = K.to[1]; wantAng = .8; }
    else { K.mode = 'back'; K.t = 0; K.from = [K.x, K.y]; }
  } else if (K.mode === 'back') {
    const e = ease(clamp(K.t / .32)); K.x = lerp(K.from[0], KETTLE0.x, e); K.y = lerp(K.from[1], KETTLE0.y, e);
    if (K.t >= .32) { K.mode = 'rest'; K.x = KETTLE0.x; K.y = KETTLE0.y; }
  }
  K.ang += (wantAng - K.ang) * Math.min(1, dt * 10);
  const tgt = K.ang > .6 && (K.mode === 'drag' || K.mode === 'auto') ? pourTarget() : null;
  K.pour = !!tgt; K.fullFx -= dt;
  if (tgt) {
    if (G.soup[tgt.side] < 1) { const add = Math.min(1 - G.soup[tgt.side], .34 * dt); G.soup[tgt.side] += add; G.stats.poured += add; K.side = tgt.side; }
    else if (K.fullFx <= 0) { fx(tgt.x, POT.cy - POT.ry - 20, '满了', C.ink, 1); K.fullFx = 1.2; }
  }
  Snd.pour(K.pour && G.screen === 'play');
}
function autoPour() {
  const K = G.kettle, side = G.soup[0] <= G.soup[1] ? 0 : 1;
  // 让壶嘴落在那一半的中间
  const lx = POT.cx + (side ? .45 : -.45) * POT.rx * .9, ly = POT.cy - 70;
  const [sx, sy] = kettleSpout(0, 0, KETTLE0.k, .8);
  K.mode = 'auto'; K.t = 0; K.from = [K.x, K.y]; K.to = [lx - sx, ly - sy]; G.stats.pours++;
}

/* ---------- 看的：冒泡、热气、溅起的汤、干锅冒烟 ---------- */
let CONDS = null;
function makeConds() {
  const r = mulberry32(77), out = [];
  for (let i = 0; i < 18; i++) out.push({ side: 0, t: 'chili', p: randIn(0, r, .8), rot: r() * 6, len: 8 + r() * 6, ph: r() * 6 });
  for (let i = 0; i < 26; i++) out.push({ side: 0, t: 'pepper', p: randIn(0, r, .85), ph: r() * 6 });
  for (let i = 0; i < 12; i++) out.push({ side: 1, t: 'scallion', p: randIn(1, r, .8), ph: r() * 6, rad: 2 + r() * 1.4 });
  for (let i = 0; i < 4; i++) out.push({ side: 1, t: 'date', p: randIn(1, r, .7), rot: r() * 3, ph: r() * 6 });
  for (let i = 0; i < 9; i++) out.push({ side: 1, t: 'goji', p: randIn(1, r, .8), rot: r() * 3, ph: r() * 6 });
  for (let i = 0; i < 3; i++) out.push({ side: 1, t: 'ginger', p: randIn(1, r, .6), rot: r() * 3, ph: r() * 6 });
  // 第四版：汤面上漂的油：红汤一片片红油亮斑，白汤一颗颗金黄的油花（只是看的，用自己的随机数，不碰玩法）
  for (let i = 0; i < 11; i++) out.push({ side: 0, t: 'oil', p: randIn(0, r, .85), rad: 2.5 + r() * 5, ph: r() * 6, rot: r() * 3 });
  for (let i = 0; i < 26; i++) out.push({ side: 1, t: 'oil', p: randIn(1, r, .85), rad: 1 + r() * 2.6, ph: r() * 6, rot: r() * 3 });
  return out;
}
function stepVisual(dt) {
  const boil = [.6, 1, 1.8][G.fire];
  for (let s = 0; s < 2; s++) {
    const L = G.soup[s], rate = (L > .04 ? 1 : .15) * [5, 10, 22][G.fire] * dt;
    let n = Math.floor(rate) + (vr() < rate % 1 ? 1 : 0);
    while (n--) { const [u, v] = randIn(s, vr, .8); G.bubbles.push({ s, u, v, r: 1 + vr() * (1.5 + G.fire), t: 0, life: .35 + vr() * .8 }); }
    if (L < .12 && G.screen === 'play' && vr() < dt * 6) { const [u, v] = randIn(s, vr, .5); const [x, y] = uvToXY(u, v, s); G.smoke.push({ x, y, t: 0, life: 2.2, sd: vr() * 9 }); }
  }
  for (const b of G.bubbles) b.t += dt; G.bubbles = G.bubbles.filter(b => b.t < b.life + .15);
  const sr = (9 + G.fire * 7) * dt * (G.soup[0] + G.soup[1] > .1 ? 1 : .3);
  let n = Math.floor(sr) + (vr() < sr % 1 ? 1 : 0);
  while (n--) { const u = vr() * 2 - 1, v = (vr() * 2 - 1) * .6, s = u < 0 ? 0 : 1; const [x, y] = uvToXY(u * .8, v, s);
    G.steam.push({ x, y, t: 0, life: 2.4 + vr() * 1.8, sd: vr() * 9, dx: (vr() - .5) * 10, w: .7 + vr() * .6, boil }); }
  for (const w of G.steam) w.t += dt; G.steam = G.steam.filter(w => w.t < w.life);
  for (const p of G.splash) { p.t += dt; p.x += p.vx * dt; p.y += p.vy * dt; p.vy += 160 * dt; } G.splash = G.splash.filter(p => p.t < .32);
  for (const p of G.smoke) p.t += dt; G.smoke = G.smoke.filter(p => p.t < p.life);
}

/* ---------- 画面 ---------- */
const cv = document.getElementById('cv'), ctx = cv.getContext('2d');
let VW = 0, VH = 0, dpr = 1, S = 1, OX = 0, OY = 0, VX0 = 0, VY0 = 0, VX1 = W, VY1 = H;
let L_WALL = null, L_TABLE = null, L_COUNTER = null, L_VIG = null;
const BD_ON = new URLSearchParams(location.search).get('bd') !== '0';
const BD = {}; let BD_READY = false;
if (BD_ON) { let n = 0; for (const k of ['wall', 'table', 'counter']) { const im = new Image(); im.onload = () => { if (++n === 3) { BD_READY = true; if (TEX) resize(); } }; im.src = `backdrop/${k}.${k === 'wall' ? 'jpg' : 'webp'}?v=3`; BD[k] = im; } }
let TEX = null;
function resize() {
  VW = innerWidth; VH = innerHeight; dpr = Math.min(2, devicePixelRatio || 1);
  cv.width = Math.round(VW * dpr); cv.height = Math.round(VH * dpr);
  S = Math.min(VW / W, VH / H); OX = (VW - W * S) / 2; OY = VH - H * S;
  VX0 = -OX / S; VY0 = -OY / S; VX1 = (VW - OX) / S; VY1 = (VH - OY) / S;
  if (!TEX) TEX = { red: makeSoupTex('red'), white: makeSoupTex('white'), table: makeWoodTex(256, 160, '#c4874a', '#9c5f2e', 3), counter: makeWoodTex(256, 96, '#b67c48', '#8e5730', 8), wall: makeWoodTex(64, 256, '#c99258', '#a26a38', 5, false), floor: makeWoodTex(256, 64, '#a66c3c', '#83512a', 11) };
  // Blender 渲的底图（三张 1300×844 逻辑、中心对 x=195，所以从 x=-455 画起）；?bd=0 看回原来的
  if (BD_ON && BD_READY) {
    const put = k => c => c.drawImage(BD[k], -455, 0, 1300, 844);
    L_WALL = layer(put('wall')); L_TABLE = layer(put('table')); L_COUNTER = layer(put('counter')); L_VIG = layer(() => {});
  } else { L_WALL = layer(drawWall); L_TABLE = layer(drawTable); L_COUNTER = layer(drawCounter); L_VIG = layer(drawVignette); }
}
function layer(fn) {
  const l = document.createElement('canvas'); l.width = cv.width; l.height = cv.height;
  const c = l.getContext('2d'); c.setTransform(dpr * S, 0, 0, dpr * S, dpr * OX, dpr * OY); fn(c); return l;
}
const FONT = size => `${size}px -apple-system,"PingFang SC","Noto Sans CJK SC","Microsoft YaHei",sans-serif`;
function label(c, text, x, y, size = 12, col = C.cream, align = 'center') { c.font = FONT(size); c.fillStyle = col; c.textAlign = align; c.textBaseline = 'middle'; c.fillText(text, x, y); }

// 墙：蜂蜜色木板墙，顶上一道深一点的木梁，一排挂着的竖木牌菜名，正中一盏搪瓷吊灯，两边墙上各一盏壁灯。灯全开的馆子
function drawWall(c) {
  const g = c.createLinearGradient(0, VY0, 0, 500); g.addColorStop(0, '#9a6434'); g.addColorStop(.35, '#c08850'); g.addColorStop(1, '#a8703c');
  c.fillStyle = g; c.fillRect(VX0, VY0, VX1 - VX0, VY1 - VY0);
  // 木板：竖条，一块一块颜色略不同，缝是深线
  c.save(); c.globalAlpha = .6;
  for (let x = Math.floor(VX0 / 28) * 28; x < VX1; x += 28) { c.drawImage(TEX.wall, x, VY0, 28, 500 - VY0); }
  c.globalAlpha = 1;
  for (let x = Math.floor(VX0 / 28) * 28; x < VX1; x += 28) { const k = (Math.sin(x * .37) + 1) / 2;
    c.fillStyle = `rgba(${k > .5 ? '255,220,160' : '90,45,15'},${.05 + .04 * Math.abs(k - .5)})`; c.fillRect(x, VY0, 28, 500 - VY0);
    c.fillStyle = 'rgba(80,36,10,.5)'; c.fillRect(x, VY0, 1.2, 500 - VY0); c.fillStyle = 'rgba(255,230,180,.16)'; c.fillRect(x + 1.2, VY0, 1, 500 - VY0); }
  c.restore();
  // 墙下半截一道护墙板：横的深一点的木条压边
  c.fillStyle = 'rgba(110,55,20,.22)'; c.fillRect(VX0, 300, VX1 - VX0, 200); c.fillStyle = '#8a5228'; c.fillRect(VX0, 298, VX1 - VX0, 4); c.fillStyle = 'rgba(255,225,170,.35)'; c.fillRect(VX0, 298, VX1 - VX0, 1);
  // 灯照在墙上的暖光：吊灯一大片，两盏壁灯各一团
  const glow = (x, y, r0, r1, a) => { const lg = c.createRadialGradient(x, y, r0, x, y, r1); lg.addColorStop(0, `rgba(255,214,140,${a})`); lg.addColorStop(.45, `rgba(255,190,110,${a * .4})`); lg.addColorStop(1, 'rgba(255,180,100,0)');
    c.fillStyle = lg; c.fillRect(x - r1, y - r1, r1 * 2, r1 * 2); };
  c.save(); c.globalCompositeOperation = 'screen';
  glow(195, 160, 10, 240, .42); glow(VX0 + 24, 196, 4, 120, .5); glow(VX1 - 24, 196, 4, 120, .5);
  c.restore();
  drawShelf(c);
  // 顶上的木梁：菜牌挂在它底下的横杆上，顶栏的字也落在这上面
  const bg = c.createLinearGradient(0, VY0, 0, 62); bg.addColorStop(0, '#5c3416'); bg.addColorStop(1, '#7a4620');
  c.fillStyle = bg; c.fillRect(VX0, VY0, VX1 - VX0, 62 - VY0);
  c.fillStyle = '#4a2810'; c.fillRect(VX0, 60, VX1 - VX0, 3); c.fillStyle = 'rgba(255,215,160,.3)'; c.fillRect(VX0, 58, VX1 - VX0, 1);
  // 菜牌：横杆上挂一排木牌，长短不齐，左右各一组，灯那里空出来
  c.fillStyle = '#4a2810'; c.fillRect(VX0 + 6, 66, VX1 - VX0 - 12, 3); c.fillStyle = 'rgba(255,220,170,.3)'; c.fillRect(VX0 + 6, 66, VX1 - VX0 - 12, .8);
  // 只刻这十样：每块牌子一个菜名，挨着的两块不重样（第四版：毛肚→丸子，虾滑→鱼片）
  const names = ['丸子', '鸭肠', '黄喉', '肥牛', '鱼片', '宽粉', '藕片', '豆皮', '冻豆腐', '贡菜'];
  const xs = []; for (let x = 18; x < 140; x += 27) xs.push(x); for (let x = 262; x < 380; x += 27) xs.push(x);
  for (let x = 18 - 27; x > VX0 + 6; x -= 27) xs.push(x); for (let x = 262 + 27 * 5; x < VX1 - 10; x += 27) xs.push(x);
  xs.forEach((x, i) => {
    const nm = names[(i * 3 + 3) % names.length], ch = [...nm], red = i % 3 === 0, big = red && /[鸭肠黄喉藕腐鱼]/.test(nm);
    // 红牌上笔画密的字放大一号，牌子跟着加高
    const gs = big ? 20 : 17, w = 24, h = 14 + ch.length * (gs + 2), ang = Math.sin(i * 2.3) * .025;
    c.save(); c.translate(x, 69); c.rotate(ang);
    c.strokeStyle = 'rgba(90,50,20,.6)'; c.lineWidth = .8; c.beginPath(); c.moveTo(0, 0); c.lineTo(0, 8); c.stroke();
    c.fillStyle = 'rgba(80,35,10,.35)'; c.fillRect(-w / 2 + 2, 9, w, h);
    if (glyphReady) c.drawImage(carveTag(w, h, ch, red, i + 1, x, gs), -w / 2, 6, w, h);
    else { c.fillStyle = red ? '#6b2619' : '#7a5232'; c.fillRect(-w / 2, 6, w, h); }
    c.restore();
  });
  drawChiliString(c, 146, 69, 11); drawChiliString(c, 246, 69, 9);
  drawSconce(c, VX0 + 24, 196); drawSconce(c, VX1 - 24, 196);
  // 吊灯：暖白搪瓷罩，里面一颗亮灯泡
  c.strokeStyle = '#3a200c'; c.lineWidth = 1.4; c.beginPath(); c.moveTo(195, 62); c.lineTo(195, 96); c.stroke();
  c.fillStyle = '#3a2412'; rr(c, 190, 90, 10, 9, 2); c.fill();
  c.beginPath(); c.moveTo(178, 98); c.lineTo(212, 98); c.quadraticCurveTo(236, 110, 244, 128); c.lineTo(146, 128); c.quadraticCurveTo(154, 110, 178, 98); c.closePath();
  const sg = c.createLinearGradient(146, 0, 244, 0); sg.addColorStop(0, '#8a3a1c'); sg.addColorStop(.3, '#c8582a'); sg.addColorStop(.45, '#e27a40'); sg.addColorStop(1, '#7a3016'); c.fillStyle = sg; c.fill();
  c.strokeStyle = 'rgba(255,235,210,.5)'; c.lineWidth = 1; c.beginPath(); c.moveTo(170, 103); c.quadraticCurveTo(158, 112, 152, 125); c.stroke();
  c.fillStyle = '#f6e6c6'; c.beginPath(); c.ellipse(195, 128, 49, 5, 0, 0, Math.PI); c.fill();
  c.fillStyle = '#fffbea'; c.beginPath(); c.ellipse(195, 129.5, 17, 5, 0, 0, 7); c.fill();
  // 一束暖光往下落到锅上
  c.save(); c.globalCompositeOperation = 'screen';
  const cg = c.createLinearGradient(0, 130, 0, 380); cg.addColorStop(0, 'rgba(255,220,150,.32)'); cg.addColorStop(1, 'rgba(255,200,130,0)');
  c.fillStyle = cg; c.beginPath(); c.moveTo(150, 130); c.lineTo(240, 130); c.lineTo(320, 380); c.lineTo(70, 380); c.closePath(); c.fill(); c.restore();
  // 地板：桌子底下往外的一片暖色木地板，横着一块块错缝铺
  const fy = 496;
  c.save(); c.beginPath(); c.rect(VX0, fy, VX1 - VX0, VY1 - fy); c.clip();
  for (let y = fy, r = 0; y < VY1; y += 14, r++) for (let x = Math.floor(VX0 / 64) * 64 - (r % 2) * 32; x < VX1; x += 64) {
    c.drawImage(TEX.floor, ((x * 7 + r * 53) % 192 + 192) % 192, (r * 13) % 50, 64, 14, x, y, 64, 14);
    c.fillStyle = 'rgba(70,32,10,.32)'; c.fillRect(x, y, 1, 14); c.fillRect(x, y + 13, 64, 1); c.fillStyle = 'rgba(255,220,170,.08)'; c.fillRect(x, y, 64, 1); }
  const fg = c.createLinearGradient(0, fy, 0, fy + 60); fg.addColorStop(0, 'rgba(70,30,8,.45)'); fg.addColorStop(1, 'rgba(70,30,8,0)'); c.fillStyle = fg; c.fillRect(VX0, fy, VX1 - VX0, 60);
  c.restore();
  // 墙脚线
  c.fillStyle = '#6a3a18'; c.fillRect(VX0, fy - 4, VX1 - VX0, 4);
}
// 壁灯：黄铜托子加一只磨砂玻璃灯罩，灯罩自己发亮
function drawSconce(c, x, y) {
  c.fillStyle = '#7a4a1c'; rr(c, x - 4, y + 8, 8, 14, 2); c.fill();
  c.strokeStyle = '#a4702e'; c.lineWidth = 2; c.beginPath(); c.moveTo(x, y + 14); c.quadraticCurveTo(x, y + 4, x, y + 2); c.stroke();
  const g = c.createRadialGradient(x - 2, y - 4, 1, x, y - 2, 11); g.addColorStop(0, '#fffdf0'); g.addColorStop(.6, '#ffe7b0'); g.addColorStop(1, '#f2b866');
  c.fillStyle = g; c.beginPath(); c.moveTo(x - 6, y + 3); c.quadraticCurveTo(x - 10, y - 8, x - 7, y - 14); c.lineTo(x + 7, y - 14); c.quadraticCurveTo(x + 10, y - 8, x + 6, y + 3); c.closePath(); c.fill();
  c.strokeStyle = 'rgba(160,90,30,.6)'; c.lineWidth = .8; c.stroke();
  c.fillStyle = '#a4702e'; c.fillRect(x - 7.5, y - 15.5, 15, 2.2); c.fillRect(x - 6, y + 2.5, 12, 2);
}
// 后排客人身后一条矮搁板：辣椒油罐、啤酒瓶、摞起来的碗，被客人的脑袋挡住一些
function drawShelf(c) {
  const y = 258;
  c.fillStyle = 'rgba(90,40,10,.3)'; c.fillRect(VX0, y + 6, VX1 - VX0, 10);
  const items = [];
  for (let x = Math.floor(VX0 / 92) * 92; x < VX1; x += 92) items.push(['jar', x + 14], ['bottle', x + 34], ['bottle', x + 45], ['bowls', x + 66], ['jarS', x + 84]);
  for (const [t, x] of items) {
    if (t === 'bottle') { c.fillStyle = '#4a3a12'; rr(c, x - 5, y - 30, 10, 30, 3); c.fill(); rr(c, x - 2, y - 44, 4, 16, 1.5); c.fill();
      c.fillStyle = '#c9b48a'; c.fillRect(x - 5, y - 20, 10, 9); c.fillStyle = 'rgba(255,220,160,.25)'; c.fillRect(x - 3.5, y - 29, 1.4, 26); }
    else if (t === 'jar' || t === 'jarS') { const w = t === 'jar' ? 22 : 15, h = t === 'jar' ? 30 : 20;
      c.fillStyle = 'rgba(255,245,225,.35)'; rr(c, x - w / 2, y - h, w, h, 4); c.fill();
      c.fillStyle = t === 'jar' ? '#a8240e' : '#b06a22'; rr(c, x - w / 2 + 1.5, y - h * .68, w - 3, h * .68 - 1.5, 3); c.fill();
      c.fillStyle = 'rgba(220,90,40,.35)'; c.fillRect(x - w / 2 + 2, y - h * .68, w - 4, 2);
      c.fillStyle = '#8a7a64'; rr(c, x - w / 2 - 1, y - h - 4, w + 2, 5, 1.5); c.fill();
      c.fillStyle = 'rgba(255,240,220,.3)'; c.fillRect(x - w / 2 + 2.5, y - h + 2, 1.6, h - 5); }
    else { for (let k = 0; k < 4; k++) { const yy = y - 4 - k * 5; c.fillStyle = k % 2 ? '#d9d0c0' : '#ebe4d8';
      c.beginPath(); c.moveTo(x - 13, yy - 4); c.lineTo(x + 13, yy - 4); c.quadraticCurveTo(x + 11, yy + 2, x + 6, yy + 2); c.lineTo(x - 6, yy + 2); c.quadraticCurveTo(x - 11, yy + 2, x - 13, yy - 4); c.fill();
      c.strokeStyle = 'rgba(80,100,130,.45)'; c.lineWidth = .7; c.beginPath(); c.moveTo(x - 12, yy - 2.5); c.lineTo(x + 12, yy - 2.5); c.stroke(); } }
  }
  // 板子本身
  c.fillStyle = '#7a4520'; c.fillRect(VX0, y, VX1 - VX0, 7); c.fillStyle = 'rgba(255,225,170,.45)'; c.fillRect(VX0, y, VX1 - VX0, 1); c.fillStyle = '#4e2a10'; c.fillRect(VX0, y + 7, VX1 - VX0, 3);
}
// 灯两边各挂一串晒干的辣椒
function drawChiliString(c, x, y0, n) {
  c.strokeStyle = 'rgba(190,160,110,.5)'; c.lineWidth = .8; c.beginPath(); c.moveTo(x, y0); c.lineTo(x, y0 + n * 9 + 6); c.stroke();
  for (let i = 0; i < n; i++) { const y = y0 + 8 + i * 9, d = i % 2 ? 1 : -1, ang = d * (.5 + (i * .37) % .4);
    c.save(); c.translate(x, y); c.rotate(ang);
    c.beginPath(); c.moveTo(0, -2); c.quadraticCurveTo(d * 9, -3, d * 15, 3); c.quadraticCurveTo(d * 8, 3, 0, 2.5); c.closePath();
    c.fillStyle = i % 3 ? '#a8200f' : '#c42a14'; c.fill(); c.fillStyle = 'rgba(255,140,100,.2)'; c.fillRect(d > 0 ? 2 : -9, -1.6, 7, 1);
    c.fillStyle = '#5a5a2a'; c.fillRect(-1.5, -2.5, 3, 3); c.restore(); }
}
/* ---- 刻字木牌 ---- */
// 字模（白字透明底）只当一张「刻刀走过哪里」的图：槽比木面深、木纹从槽里透过来，槽的上沿背光一道暗、下沿受光一道亮，槽底留一点磨掉一半的漆
const GLYPH_IMG = new Image(); let glyphReady = false;
GLYPH_IMG.onload = () => { glyphReady = true; if (TEX) resize(); };
GLYPH_IMG.src = GLYPH_URL;
function carveTag(w, h, chars, red, seed, tagX, gs = 17) {
  const sc = Math.max(1, dpr * S), W2 = Math.ceil(w * sc), H2 = Math.ceil(h * sc);
  const mk = () => { const k = document.createElement('canvas'); k.width = W2; k.height = H2; return [k, k.getContext('2d')]; };
  const r = mulberry32(seed * 9973 + 17);
  const [T, t] = mk();
  // 板面：两侧倒角暗一点，中间稍亮
  const base = red ? '#5e221a' : '#7a5232';   // 红牌：沉一点的枣红
  const g = t.createLinearGradient(0, 0, W2, 0);
  g.addColorStop(0, mix(base, '#000000', .42)); g.addColorStop(.12, mix(base, '#000000', .12)); g.addColorStop(.4, mix(base, '#ffffff', .05)); g.addColorStop(.85, base); g.addColorStop(1, mix(base, '#000000', .5));
  t.fillStyle = g; t.fillRect(0, 0, W2, H2);
  // 竖木纹：顺着板长方向的细线，粗细深浅不一、轻轻弯
  for (let i = 0; i < 34; i++) {
    const x0 = r() * W2, a = .06 + r() * .13, wob = (.4 + r() * 1.4) * sc, ph = r() * 6, per = (10 + r() * 16) * sc;
    t.strokeStyle = r() < .72 ? `rgba(22,9,4,${a})` : `rgba(255,222,176,${a * .55})`; t.lineWidth = (.25 + r() * .8) * sc; t.beginPath();
    for (let y = 0; y <= H2 + 4; y += 3 * sc) { const x = x0 + Math.sin(y / per + ph) * wob; y ? t.lineTo(x, y) : t.moveTo(x, y); }
    t.stroke();
  }
  // 红牌掉漆露木：只在四个角和两侧边上，几小块，不落在字上
  if (red) for (let i = 0; i < 5; i++) { const ex = r() < .5 ? r() * 2.2 * sc : W2 - r() * 2.2 * sc, ey = r() < .5 ? r() * 7 * sc : H2 - r() * 7 * sc;
    t.fillStyle = `rgba(140,96,60,${.18 + r() * .14})`; t.beginPath(); t.ellipse(ex, ey, (.5 + r() * 1.1) * sc, (1.2 + r() * 2.5) * sc, 0, 0, 7); t.fill(); }
  // 刀走过的地方
  const [M, m] = mk();
  chars.forEach((ch, k) => {
    const gi = GLYPH_CHARS.indexOf(ch); if (gi < 0) return;
    const cx = w / 2 + (r() - .5) * .6, cy = 8 + gs / 2 + k * (gs + 2), s = gs * sc * (.97 + r() * .05);
    m.save(); m.translate(cx * sc, cy * sc); m.rotate((r() - .5) * .045);
    m.drawImage(GLYPH_IMG, gi * GLYPH_CELL, 0, GLYPH_CELL, GLYPH_CELL, -s / 2, -s / 2, s, s); m.restore();
  });
  const d = Math.max(1, Math.round(sc * .5));
  // 边：M 减去挪过 (dx,dy) 的 M，剩下的是朝 -(dx,dy) 那一侧的内沿
  const edge = (dx, dy) => { const [B, b] = mk(); b.drawImage(M, 0, 0); b.globalCompositeOperation = 'destination-out'; b.drawImage(M, dx, dy); return B; };
  const paint = (src, col, op, alpha) => { const [X, x] = mk(); x.drawImage(src, 0, 0); x.globalCompositeOperation = 'source-in'; x.fillStyle = col; x.fillRect(0, 0, W2, H2);
    t.save(); t.globalAlpha = alpha; t.globalCompositeOperation = op; t.drawImage(X, 0, 0); t.restore(); };
  // 槽：乘一层深色，木纹还在
  paint(M, red ? '#5e3b2c' : '#5a4434', 'multiply', 1);
  paint(M, '#120603', 'source-over', .2);
  // 槽底残漆：往里收一圈，再磨掉一些
  const [P, pp] = mk(); pp.drawImage(M, 0, 0); pp.globalCompositeOperation = 'destination-in';
  for (const [ox, oy] of [[d, 0], [-d, 0], [0, d], [0, -d]]) pp.drawImage(M, ox, oy);
  pp.globalCompositeOperation = 'destination-out'; pp.fillStyle = '#000';
  if (red) { // 红牌的金漆基本是完整一层，只零星磨掉几个小点
    for (let i = 0; i < 4; i++) { pp.beginPath(); pp.arc(r() * W2, r() * H2, (.35 + r() * .45) * sc, 0, 7); pp.fill(); }
  } else {
    for (let i = 0; i < 26; i++) { pp.beginPath(); pp.ellipse(r() * W2, r() * H2, (.6 + r() * 2.2) * sc, (.5 + r() * 1.6) * sc, r() * 3, 0, 7); pp.fill(); }
    pp.lineWidth = .6 * sc; pp.strokeStyle = '#000'; for (let i = 0; i < 6; i++) { const y = r() * H2; pp.beginPath(); pp.moveTo(0, y); pp.lineTo(W2, y + (r() - .5) * 6 * sc); pp.stroke(); }
  }
  const pc = red ? '#a08347' : (seed % 2 ? '#3a1f12' : '#7a2a1a');   // 红牌：偏暗的哑金
  paint(P, pc, 'source-over', red ? .92 : .7);
  // 灯在上方偏中间：槽的上壁背光、下壁受光；靠灯那侧的竖壁也背光一点
  const lx = tagX < 195 ? -1 : 1;
  paint(edge(0, d), '#000000', 'source-over', .62);
  paint(edge(-lx * d, 0), '#000000', 'source-over', .28);
  paint(edge(0, -d), '#ffd9a6', 'screen', .55);
  paint(edge(lx * d, 0), '#ffd9a6', 'screen', .2);
  // 牌子上下的切口、挂绳的小孔
  t.fillStyle = 'rgba(0,0,0,.45)'; t.fillRect(0, 0, W2, Math.max(1, sc * .6)); t.fillRect(0, H2 - Math.max(1, sc * .8), W2, sc * .8);
  t.fillStyle = 'rgba(255,220,170,.14)'; t.fillRect(0, Math.max(1, sc * .6), W2, Math.max(1, sc * .4));
  t.fillStyle = '#1a0f0a'; t.beginPath(); t.arc(W2 / 2, 3 * sc, 1.1 * sc, 0, 7); t.fill();
  return T;
}
function drawTable(c) {
  const T = TABLE;
  c.fillStyle = 'rgba(70,30,8,.45)'; c.beginPath(); c.ellipse(T.cx, T.cy + T.th + 24, T.rx * .9, T.ry * .55, 0, 0, 7); c.fill();
  // 桌沿厚度
  c.beginPath(); c.ellipse(T.cx, T.cy, T.rx, T.ry, 0, 0, Math.PI); c.lineTo(T.cx - T.rx, T.cy + T.th); c.ellipse(T.cx, T.cy + T.th, T.rx, T.ry, 0, Math.PI, 0, true); c.closePath();
  const eg = c.createLinearGradient(T.cx - T.rx, 0, T.cx + T.rx, 0); eg.addColorStop(0, '#5a2e12'); eg.addColorStop(.45, '#94562a'); eg.addColorStop(.6, '#9e5e2e'); eg.addColorStop(1, '#4e280e'); c.fillStyle = eg; c.fill();
  // 桌面木纹
  c.save(); c.beginPath(); c.ellipse(T.cx, T.cy, T.rx, T.ry, 0, 0, 7); c.clip();
  c.drawImage(TEX.table, T.cx - T.rx, T.cy - T.ry, T.rx * 2, T.ry * 2);
  // 板缝：两道
  c.strokeStyle = 'rgba(90,40,12,.55)'; c.lineWidth = 1.1; for (const dy of [-38, 34]) { c.beginPath(); c.moveTo(T.cx - T.rx, T.cy + dy); c.lineTo(T.cx + T.rx, T.cy + dy); c.stroke(); }
  // 前沿亮、后沿暗
  const lg = c.createLinearGradient(0, T.cy - T.ry, 0, T.cy + T.ry); lg.addColorStop(0, 'rgba(90,40,10,.28)'); lg.addColorStop(.45, 'rgba(90,40,10,0)'); lg.addColorStop(1, 'rgba(255,220,160,.12)'); c.fillStyle = lg; c.fillRect(T.cx - T.rx, T.cy - T.ry, T.rx * 2, T.ry * 2);
  // 炉口一圈
  c.fillStyle = '#120c0a'; c.beginPath(); c.ellipse(POT.cx, POT.cy + POT.wall + 2, POT.rx + 6, POT.ry + 4, 0, 0, 7); c.fill();
  c.restore();
  c.strokeStyle = 'rgba(255,230,180,.5)'; c.lineWidth = 1.2; c.beginPath(); c.ellipse(T.cx, T.cy, T.rx - .6, T.ry - .6, 0, Math.PI * .05, Math.PI * .95); c.stroke();
}
function drawCounter(c) {
  const y0 = COUNTER_Y;
  c.fillStyle = '#7a4520'; c.fillRect(VX0, y0 - 6, VX1 - VX0, 8); c.fillStyle = 'rgba(255,225,170,.4)'; c.fillRect(VX0, y0 - 6, VX1 - VX0, 1);
  c.save(); c.beginPath(); c.rect(VX0, y0, VX1 - VX0, 186); c.clip();
  for (let x = Math.floor(VX0 / 256) * 256; x < VX1; x += 256) for (let y = y0; y < y0 + 186; y += 96) c.drawImage(TEX.counter, x, y, 256, 96);
  const g = c.createLinearGradient(0, y0, 0, y0 + 186); g.addColorStop(0, 'rgba(80,35,8,.3)'); g.addColorStop(.18, 'rgba(80,35,8,0)'); g.addColorStop(1, 'rgba(80,35,8,.15)'); c.fillStyle = g; c.fillRect(VX0, y0, VX1 - VX0, 186);
  c.restore();
  // 竹帘垫：一道道横竹条，两边包深色布边
  const mx = 10, my = COUNTER_Y + 14, mw = 302, mh = 134;
  c.fillStyle = 'rgba(0,0,0,.35)'; rr(c, mx + 3, my + 4, mw, mh, 4); c.fill();
  c.save(); rr(c, mx, my, mw, mh, 4); c.clip();
  for (let y = my; y < my + mh; y += 4.2) { const k = ((y * 7) % 5) / 5; c.fillStyle = mix('#d2ae6c', '#e6c788', k); c.fillRect(mx, y, mw, 3.4); c.fillStyle = 'rgba(120,75,30,.45)'; c.fillRect(mx, y + 3.4, mw, .8); }
  for (const x of [mx + mw * .33, mx + mw * .66]) { c.fillStyle = 'rgba(70,45,25,.45)'; c.fillRect(x, my, 1, mh); }
  const sh = c.createLinearGradient(0, my, 0, my + mh); sh.addColorStop(0, 'rgba(90,45,10,.25)'); sh.addColorStop(.3, 'rgba(90,45,10,0)'); c.fillStyle = sh; c.fillRect(mx, my, mw, mh);
  c.restore();
  c.strokeStyle = '#6e3c1c'; c.lineWidth = 4; rr(c, mx, my, mw, mh, 4); c.stroke();
  c.strokeStyle = 'rgba(255,235,200,.12)'; c.lineWidth = 1; rr(c, mx + 2.5, my + 2.5, mw - 5, mh - 5, 3); c.stroke();
  // 台子前沿
  c.fillStyle = '#8a5229'; c.fillRect(VX0, 820, VX1 - VX0, VY1 - 820);
  c.fillStyle = 'rgba(255,215,170,.18)'; c.fillRect(VX0, 820, VX1 - VX0, 1.2);
  c.fillStyle = '#6a3a1a'; c.fillRect(VX0, 838, VX1 - VX0, VY1 - 838);
}
function drawVignette(c) {
  const g = c.createRadialGradient(195, 386, 200, 195, 386, Math.max(560, (VX1 - VX0) * .75));
  g.addColorStop(0, 'rgba(90,40,10,0)'); g.addColorStop(1, 'rgba(90,40,10,.28)'); c.fillStyle = g; c.fillRect(VX0, VY0, VX1 - VX0, VY1 - VY0);
}

/* ---- 锅 ---- */
function drawFlames(c) {
  const by = POT.cy + POT.wall, n = 14, len = [5, 9, 15][G.fire];
  c.save();
  const gl = c.createRadialGradient(POT.cx, by + 6, 10, POT.cx, by + 6, POT.rx * 1.3); gl.addColorStop(0, `rgba(255,150,60,${.14 + .08 * G.fire})`); gl.addColorStop(1, 'rgba(255,150,60,0)');
  c.fillStyle = gl; c.beginPath(); c.ellipse(POT.cx, by + 6, POT.rx * 1.3, POT.ry * 1.1, 0, 0, 7); c.fill();
  for (let i = 0; i < n; i++) {
    const a = Math.PI * (.08 + .84 * i / (n - 1)), fl = 1 + .3 * Math.sin(G.clock * 17 + i * 2.1) + .2 * Math.sin(G.clock * 29 + i);
    const bx = POT.cx + Math.cos(a) * (POT.rx - 4), byy = by + Math.sin(a) * (POT.ry - 6);
    const dx = Math.cos(a) * .4, dy = Math.sin(a) * .25 + .2;
    const L = len * fl, tx = bx + dx * L, ty = byy + dy * L;
    c.beginPath(); c.moveTo(bx - 3, byy); c.quadraticCurveTo(tx - 1, ty - 1, tx, ty); c.quadraticCurveTo(tx + 1, ty - 1, bx + 3, byy); c.closePath();
    const fg = c.createLinearGradient(bx, byy, tx, ty); fg.addColorStop(0, 'rgba(90,140,255,.9)'); fg.addColorStop(.5, 'rgba(150,180,255,.6)'); fg.addColorStop(1, 'rgba(255,170,80,.55)');
    c.fillStyle = fg; c.fill();
  }
  c.restore();
}
function drawSoupHalf(c, side) {
  const s = surf(side), L = G.soup[side], tex = side ? TEX.white : TEX.red;
  c.save(); halfPath(c, side, s.cx, s.cy, s.rx, s.ry); c.clip();
  if (L <= .02) { // 干了：锅底焦黑
    c.fillStyle = side ? '#4a3a2c' : '#2b120a'; c.fillRect(s.cx - s.rx, s.cy - s.ry, s.rx * 2, s.ry * 2);
  } else {
    const tw = s.rx * 1.3, th = s.ry * 1.3, sp = [5, 8, 14][G.fire];
    const lay = (ox, oy, a) => { c.globalAlpha = a; const x0 = s.cx - s.rx - ((ox % tw) + tw) % tw, y0 = s.cy - s.ry - ((oy % th) + th) % th;
      for (let x = x0; x < s.cx + s.rx; x += tw) for (let y = y0; y < s.cy + s.ry; y += th) c.drawImage(tex, x, y, tw + .5, th + .5); };
    lay(G.clock * sp * (side ? -1 : 1), G.clock * sp * .3, 1);
    lay(-G.clock * sp * .7 + 37, -G.clock * sp * .5 + 11, .45);
    c.globalAlpha = 1;
  }
  // 配料：红汤里辣椒段、花椒，白汤里葱段、枣、枸杞、姜片；油花先画，压在最底下
  const k = [.5, 1, 1.8][G.fire];
  for (const o of CONDS) if (o.side === side && o.t === 'oil' && L > .02) {
    const u = o.p[0] + Math.sin(G.clock * .3 * k + o.ph) * .05, v = o.p[1] + Math.cos(G.clock * .27 * k + o.ph) * .06;
    const x = s.cx + u * s.rx, y = s.cy + v * s.ry, r = o.rad * (1 + .12 * Math.sin(G.clock * 1.3 + o.ph));
    c.save(); c.translate(x, y); c.rotate(o.rot); c.scale(1, .62);
    if (side === 0) { c.fillStyle = 'rgba(255,96,24,.42)'; c.beginPath(); c.arc(0, 0, r, 0, 7); c.fill();
      c.strokeStyle = 'rgba(255,190,110,.75)'; c.lineWidth = 1; c.beginPath(); c.arc(0, 0, r, Math.PI * 1.05, Math.PI * 1.6); c.stroke();
      c.fillStyle = 'rgba(255,240,200,.85)'; c.beginPath(); c.arc(-r * .35, -r * .35, Math.max(.6, r * .16), 0, 7); c.fill(); }
    else { c.fillStyle = 'rgba(245,196,80,.55)'; c.beginPath(); c.arc(0, 0, r, 0, 7); c.fill();
      c.strokeStyle = 'rgba(210,150,40,.55)'; c.lineWidth = .6; c.stroke();
      c.fillStyle = 'rgba(255,255,245,.9)'; c.beginPath(); c.arc(-r * .3, -r * .3, Math.max(.5, r * .22), 0, 7); c.fill(); }
    c.restore();
  }
  for (const o of CONDS) if (o.side === side && o.t !== 'oil') {
    const u = o.p[0] + Math.sin(G.clock * .4 * k + o.ph) * .035, v = o.p[1] + Math.cos(G.clock * .33 * k + o.ph) * .05;
    const x = s.cx + u * s.rx, y = s.cy + v * s.ry, bob = Math.sin(G.clock * 2.4 * k + o.ph);
    c.save(); c.translate(x, y); c.globalAlpha = L <= .02 ? .5 : .7 + .3 * bob;
    if (o.t === 'chili') { c.rotate(o.rot + Math.sin(G.clock * .5 + o.ph) * .2); rr(c, -o.len / 2, -1.9, o.len, 3.8, 1.9); c.fillStyle = L <= .02 ? '#2a0d08' : '#b0180a'; c.fill(); c.fillStyle = 'rgba(255,130,80,.8)'; c.fillRect(-o.len / 2 + 1.5, -1.2, o.len - 3, .9); c.fillStyle = '#c9a36a'; c.fillRect(o.len / 2 - 1.6, -1.2, 1.4, 2.4); }
    else if (o.t === 'pepper') { c.fillStyle = '#5a1e0c'; c.beginPath(); c.arc(0, 0, 1.4, 0, 7); c.fill(); c.fillStyle = 'rgba(255,170,120,.6)'; c.fillRect(-.7, -.8, .7, .6); }
    else if (o.t === 'scallion') { c.strokeStyle = '#3f9a2c'; c.lineWidth = 1.4; c.beginPath(); c.ellipse(0, 0, o.rad, o.rad * .75, 0, 0, 7); c.stroke(); c.fillStyle = 'rgba(200,230,150,.5)'; c.beginPath(); c.ellipse(0, 0, o.rad * .45, o.rad * .3, 0, 0, 7); c.fill(); }
    else if (o.t === 'date') { c.rotate(o.rot); c.fillStyle = '#6e1d16'; c.beginPath(); c.ellipse(0, 0, 4.6, 3, 0, 0, 7); c.fill(); c.strokeStyle = 'rgba(40,10,8,.6)'; c.lineWidth = .6; c.beginPath(); c.moveTo(-3, -.5); c.quadraticCurveTo(0, 1, 3, -.6); c.stroke(); c.fillStyle = 'rgba(255,200,170,.45)'; c.beginPath(); c.ellipse(-1.4, -1.2, 1.4, .6, 0, 0, 7); c.fill(); }
    else if (o.t === 'goji') { c.rotate(o.rot); c.fillStyle = '#e2381a'; c.beginPath(); c.ellipse(0, 0, 2.3, 1.3, 0, 0, 7); c.fill(); }
    else if (o.t === 'ginger') { c.rotate(o.rot); c.fillStyle = '#e6d39c'; c.beginPath(); c.ellipse(0, 0, 5, 3.4, 0, 0, 7); c.fill(); c.strokeStyle = '#c7aa66'; c.lineWidth = .7; c.stroke(); }
    c.restore();
  }
  // 锅边一圈压暗，汤面有深浅
  const eg = c.createRadialGradient(s.cx, s.cy, s.rx * .4, s.cx, s.cy, s.rx * 1.05);
  // 第四版：边上一圈是油，红汤一圈亮红油、白汤一圈金黄，不再压黑
  eg.addColorStop(0, 'rgba(0,0,0,0)'); eg.addColorStop(.78, side ? 'rgba(240,190,90,0)' : 'rgba(255,80,20,0)'); eg.addColorStop(.92, side ? 'rgba(240,190,90,.35)' : 'rgba(255,80,20,.45)'); eg.addColorStop(1, side ? 'rgba(150,110,60,.4)' : 'rgba(110,15,4,.55)');
  c.save(); c.translate(s.cx, s.cy); c.scale(1, s.ry / s.rx); c.translate(-s.cx, -s.cy); c.fillStyle = eg; c.fillRect(s.cx - s.rx, s.cy - s.rx, s.rx * 2, s.rx * 2); c.restore();
  // 灯的倒影：一条弯弯的亮
  c.strokeStyle = side ? 'rgba(255,255,250,.6)' : 'rgba(255,225,170,.6)'; c.lineWidth = 2.4; c.beginPath(); c.ellipse(s.cx, s.cy, s.rx * .8, s.ry * .66, 0, Math.PI * 1.18, Math.PI * 1.42); c.stroke();
  c.strokeStyle = side ? 'rgba(255,255,250,.35)' : 'rgba(255,225,170,.35)'; c.lineWidth = 1.2; c.beginPath(); c.ellipse(s.cx, s.cy, s.rx * .9, s.ry * .84, 0, Math.PI * 1.25, Math.PI * 1.7); c.stroke();
  c.restore();
}
function drawPot(c) {
  const P = POT;
  drawFlames(c);
  // 锅身前面那截
  c.beginPath(); c.ellipse(P.cx, P.cy, P.rx + 5, P.ry + 3, 0, 0, Math.PI); c.lineTo(P.cx - P.rx - 1, P.cy + P.wall); c.ellipse(P.cx, P.cy + P.wall, P.rx - 1, P.ry - 2, 0, Math.PI, 0, true); c.closePath();
  const bg = c.createLinearGradient(P.cx - P.rx, 0, P.cx + P.rx, 0);
  bg.addColorStop(0, '#2c2826'); bg.addColorStop(.12, '#8d8781'); bg.addColorStop(.24, '#d9d3ca'); bg.addColorStop(.34, '#8a847e'); bg.addColorStop(.7, '#5a5450'); bg.addColorStop(.86, '#b19579'); bg.addColorStop(1, '#2a2523');
  c.fillStyle = bg; c.fill();
  const vg = c.createLinearGradient(0, P.cy, 0, P.cy + P.ry + P.wall); vg.addColorStop(0, 'rgba(0,0,0,0)'); vg.addColorStop(1, 'rgba(255,140,60,.22)'); c.fillStyle = vg; c.fill();
  // 两只锅耳
  for (const d of [-1, 1]) { const hx0 = P.cx + d * (P.rx + 2);
    c.strokeStyle = '#2a2523'; c.lineWidth = 4; c.lineCap = 'round'; c.beginPath(); c.moveTo(hx0, P.cy - 4); c.quadraticCurveTo(hx0 + d * 16, P.cy - 2, hx0 + d * 1, P.cy + 9); c.stroke();
    c.strokeStyle = 'rgba(255,230,200,.3)'; c.lineWidth = 1; c.beginPath(); c.moveTo(hx0 + d * 2, P.cy - 4.5); c.quadraticCurveTo(hx0 + d * 14, P.cy - 3, hx0 + d * 9, P.cy + 3); c.stroke(); }
  // 锅沿
  c.beginPath(); c.ellipse(P.cx, P.cy, P.rx + 5, P.ry + 3, 0, 0, 7); c.ellipse(P.cx, P.cy, P.rx - 2, P.ry - 2, 0, 0, 7, true);
  const rg = c.createLinearGradient(P.cx - P.rx, P.cy - P.ry, P.cx + P.rx, P.cy + P.ry); rg.addColorStop(0, '#e6e0d6'); rg.addColorStop(.4, '#8d8780'); rg.addColorStop(.6, '#c7c0b6'); rg.addColorStop(1, '#4b4542');
  c.fillStyle = rg; c.fill('evenodd');
  // 锅里
  c.save(); c.beginPath(); c.ellipse(P.cx, P.cy, P.rx - 2, P.ry - 2, 0, 0, 7); c.clip();
  const ig = c.createLinearGradient(0, P.cy - P.ry, 0, P.cy + P.ry); ig.addColorStop(0, '#a29b93'); ig.addColorStop(.5, '#58524e'); ig.addColorStop(1, '#2f2b29'); c.fillStyle = ig; c.fillRect(P.cx - P.rx, P.cy - P.ry, P.rx * 2, P.ry * 2);
  // 内壁被汤熏出的一圈痕
  for (let side = 0; side < 2; side++) { const s = surf(side); c.save(); halfPath(c, side, P.cx, P.cy + 3, P.rx, P.ry); c.clip(); c.strokeStyle = side ? 'rgba(220,200,160,.35)' : 'rgba(150,40,15,.5)'; c.lineWidth = 3; c.beginPath(); c.ellipse(s.cx, POT.cy + 5, s.rx * 1.02, s.ry * 1.02, 0, Math.PI, Math.PI * 2); c.stroke(); c.restore(); }
  drawSoupHalf(c, 0); drawSoupHalf(c, 1);
  // 拖着生菜对着哪半边，那半边亮、另一半压暗（手指引导时亮要下的那半边）
  if (glowSide >= 0) for (const sd of [0, 1]) { const s = surf(sd); c.save(); halfPath(c, sd, s.cx, s.cy, s.rx, s.ry);
    if (sd === glowSide) { c.fillStyle = 'rgba(255,240,205,.26)'; c.fill(); c.strokeStyle = 'rgba(255,225,160,.95)'; c.lineWidth = 3; c.stroke(); }
    else { c.fillStyle = 'rgba(10,5,3,.45)'; c.fill(); } c.restore(); }
  // 菜和冒泡，按前后排
  const items = potOrder();
  for (const p of items) {
    const [x, y] = piecePos(p), v = cookV(p.kind, p.t), f = FOODS[p.kind];
    c.save(); halfPath(c, p.side, surf(p.side).cx, surf(p.side).cy, surf(p.side).rx, surf(p.side).ry); c.clip();
    c.globalAlpha = 1 - p.sub * .3;
    drawPiece(c, p.kind, x, y, PIECE_K, v, p.rot, p.seed, p.side);
    c.globalAlpha = 1;
    // 漂着的一圈小涟漪
    c.strokeStyle = p.side ? 'rgba(255,255,245,.5)' : 'rgba(255,190,120,.45)'; c.lineWidth = .9; c.beginPath(); c.ellipse(x, y + 7, 21, 6, 0, 0, Math.PI); c.stroke();
    c.restore();
    // 快老了：底下一圈慢慢变红的环（只在刚好那段的后半截到老了之后亮）
    if (G.selPiece === p) { c.strokeStyle = `rgba(255,215,140,${.7 + .3 * Math.sin(G.clock * 8)})`; c.lineWidth = 2; c.beginPath(); c.ellipse(x, y + 1, 20, 11, 0, 0, 7); c.stroke(); }
    const warn = clamp((p.t - (f.ok + (f.old - f.ok) * .55)) / ((f.old - f.ok) * .45));
    if (warn > 0 && p.target < 0) {
      const pulse = .55 + .45 * Math.sin(G.clock * (6 + warn * 6));
      c.strokeStyle = p.t >= f.old ? `rgba(240,90,60,${.65 + .3 * pulse})` : `rgba(255,190,90,${.35 + .4 * warn * pulse})`; c.lineWidth = 1.6;
      c.beginPath(); c.ellipse(x, y + 1, 18, 9, 0, 0, 7); c.stroke();
    }
  }
  for (const b of G.bubbles) {
    const [x, y] = uvToXY(b.u, b.v, b.s);
    // 泡：从汤里慢慢鼓起来一个半球，底下一圈暗，顶上一点亮，鼓到头破掉成一圈往外散的环和几滴
    if (b.t < b.life) { const g0 = Math.min(1, b.t / (b.life * .8)), r = b.r * 1.25 * (.3 + .7 * g0);
      c.fillStyle = b.s ? 'rgba(190,160,110,.35)' : 'rgba(110,15,4,.45)'; c.beginPath(); c.ellipse(x, y + r * .25, r * 1.1, r * .55, 0, 0, 7); c.fill();
      c.fillStyle = b.s ? 'rgba(255,252,240,.85)' : 'rgba(232,74,26,.85)'; c.beginPath(); c.ellipse(x, y, r, r * .78, 0, Math.PI, 0); c.ellipse(x, y, r, r * .3, 0, 0, Math.PI); c.fill();
      c.strokeStyle = b.s ? 'rgba(200,170,120,.6)' : 'rgba(255,170,100,.7)'; c.lineWidth = .6; c.stroke();
      c.fillStyle = 'rgba(255,255,255,.85)'; c.beginPath(); c.ellipse(x - r * .35, y - r * .4, Math.max(.6, r * .25), Math.max(.4, r * .14), -.4, 0, 7); c.fill(); }
    else { const k = (b.t - b.life) / .15, R = b.r * 1.25 * (1 + k * 1.6);
      c.strokeStyle = b.s ? `rgba(255,255,250,${.7 * (1 - k)})` : `rgba(255,170,100,${.7 * (1 - k)})`; c.lineWidth = .9; c.beginPath(); c.ellipse(x, y, R, R * .45, 0, 0, 7); c.stroke();
      c.fillStyle = b.s ? `rgba(255,255,250,${.8 * (1 - k)})` : `rgba(240,90,40,${.8 * (1 - k)})`;
      for (let j = 0; j < 3; j++) { const a = j * 2.1 + b.u * 9; c.beginPath(); c.arc(x + Math.cos(a) * R * .8, y + Math.sin(a) * R * .35 - k * 4, .7, 0, 7); c.fill(); } }
  }
  for (const p of G.splash) { c.fillStyle = p.side ? `rgba(250,245,230,${.8 - p.t * 2})` : `rgba(200,70,30,${.8 - p.t * 2})`; c.beginPath(); c.arc(p.x, p.y, 1.3, 0, 7); c.fill(); }
  // 隔板：一张立着的薄钢片，从汤面一直到锅沿
  const dmax = Math.max(surfD(G.soup[0]), surfD(G.soup[1]));
  for (let d = dmax; d >= 0; d -= 1) { const k = d / dmax; c.strokeStyle = mix('#9a948c', '#3e3936', k); c.lineWidth = 2.2; sPath(c, P.cx, P.cy + d, P.rx - 2, P.ry - 2); c.stroke(); }
  c.strokeStyle = '#ece6dc'; c.lineWidth = 1; sPath(c, P.cx - .5, P.cy - .6, P.rx - 2, P.ry - 2); c.stroke();
  c.restore();
  // 锅沿高光
  c.strokeStyle = 'rgba(255,250,240,.75)'; c.lineWidth = 1.2; c.beginPath(); c.ellipse(P.cx, P.cy, P.rx + 3, P.ry + 1.8, 0, Math.PI * .58, Math.PI * .86); c.stroke();
  c.strokeStyle = 'rgba(30,25,22,.6)'; c.lineWidth = 1; c.beginPath(); c.ellipse(P.cx, P.cy, P.rx - 2, P.ry - 2, 0, 0, 7); c.stroke();
  // 干锅冒的烟
  for (const p of G.smoke) { const k = p.t / p.life; c.strokeStyle = `rgba(120,110,105,${.35 * (1 - k)})`; c.lineWidth = 3 + k * 8; c.lineCap = 'round';
    c.beginPath(); for (let i = 0; i <= 5; i++) { const a = Math.max(0, p.t - i * .1), xx = p.x + Math.sin(a * 2 + p.sd) * 6 * a, yy = p.y - a * 30; c[i ? 'lineTo' : 'moveTo'](xx, yy); } c.stroke(); }
}
function drawSteam(c) {
  c.save(); c.lineCap = 'round'; c.lineJoin = 'round';
  for (const w of G.steam) {
    const k = w.t / w.life, a = .1 * Math.sin(Math.PI * k) * w.w * clamp((w.t - .25) / .8);
    if (a <= .003) continue;
    c.beginPath();
    for (let i = 0; i <= 9; i++) { const t = Math.max(0, w.t - i * .12), xx = w.x + Math.sin(t * 1.7 + w.sd) * 6 * t + w.dx * t, yy = w.y - t * (26 + 6 * w.boil);
      c[i ? 'lineTo' : 'moveTo'](xx, yy); }
    c.strokeStyle = `rgba(255,240,224,${a * .2})`; c.lineWidth = (5 + w.t * 7) * w.w; c.stroke();
    c.strokeStyle = `rgba(255,244,230,${a * .65})`; c.lineWidth = (1.4 + w.t * 2) * w.w; c.stroke();
  }
  c.restore();
}
// 桌面被锅气熏出的一圈暖光
function drawTableGlow(c) {
  c.save(); c.beginPath(); c.ellipse(TABLE.cx, TABLE.cy, TABLE.rx, TABLE.ry, 0, 0, 7); c.clip();
  const fl = .9 + .1 * Math.sin(G.clock * 7) * Math.sin(G.clock * 3.1);
  c.translate(POT.cx, POT.cy + 10); c.scale(1, .52);
  const g = c.createRadialGradient(0, 0, POT.rx * .9, 0, 0, TABLE.rx * 1.05);
  g.addColorStop(0, `rgba(255,170,90,${(.2 + .05 * G.fire) * fl})`); g.addColorStop(1, 'rgba(255,170,90,0)');
  c.fillStyle = g; c.fillRect(-TABLE.rx * 1.2, -TABLE.rx * 1.2, TABLE.rx * 2.4, TABLE.rx * 2.4);
  c.restore();
}

/* ---- 小动物 ---- */
const backCache = new Map();
function backSprite(kind, pal) {
  // 背影：同一张格子、同一圈描边，脸上的东西（眼睛、鼻子、嘴边、肚皮）都换成毛色；身子那截稍暗一点
  const key = kind + pal.b; if (backCache.has(key)) return backCache.get(key);
  const src = animalSprite(kind, pal, 'normal'), cv2 = document.createElement('canvas'); cv2.width = ANIMAL.w; cv2.height = ANIMAL.h;
  const c = cv2.getContext('2d'); c.drawImage(src, 0, 0);
  const im = c.getImageData(0, 0, ANIMAL.w, ANIMAL.h), d = im.data;
  const n = parseInt(pal.b.slice(1), 16), B = [n >> 16 & 255, n >> 8 & 255, n & 255];
  for (let y = 0; y < ANIMAL.h; y++) for (let x = 0; x < ANIMAL.w; x++) {
    const k = (y * ANIMAL.w + x) * 4; if (!d[k + 3]) continue;
    if (d[k] === 0x3b && d[k + 1] === 0x31 && d[k + 2] === 0x34) continue;
    // 灯在头顶偏前：头顶亮一点，往下渐暗，身子那截再暗一档，左右两边各压一点
    let dk = 1.1 - y * .012 - Math.abs(x - 6.5) * .008; if (y >= 11) dk -= .1; if (y === 11 || y === 12) dk -= .12;
    d[k] = Math.min(255, B[0] * dk); d[k + 1] = Math.min(255, B[1] * dk); d[k + 2] = Math.min(255, B[2] * dk);
  }
  c.putImageData(im, 0, 0); backCache.set(key, cv2); return cv2;
}
function animalX(s, a) {
  if (a.state === 'arrive') return lerp(s.from, s.x, ease(clamp(a.t / 1.1)));
  if (a.state === 'leave') return lerp(s.x, s.from, ease(clamp(a.t / 1.1)));
  return s.x;
}
function drawAnimal(c, s, a) {
  const x = animalX(s, a), moving = a.state === 'arrive' || a.state === 'leave';
  const bob = moving ? Math.abs(Math.sin(a.t * 9)) * -3 : a.chew > 0 ? Math.round(Math.sin(a.chew * 18)) : 0;
  const lean = a.hand.ph !== 'rest' && a.hand.ph !== 'back' ? 2 : 0;
  const top = s.top + bob + (s.view === 'back' ? -lean : lean * .5);
  let mood = a.mood; if (a.distract > 0 && s.view === 'front') mood = s.dir > 0 ? 'shiftyL' : 'shiftyR';
  const im = s.view === 'front' ? animalSprite(a.look.kind, a.look.pal, mood) : backSprite(a.look.kind, a.look.pal);
  c.imageSmoothingEnabled = false;
  if (s.view === 'back') { const ang = s.dir * (.05 + (lean ? .03 : 0)); c.save(); c.translate(x, top + ANIMAL.h * s.ap); c.rotate(ang); c.drawImage(im, -Math.round(ANIMAL.w * s.ap / 2), -ANIMAL.h * s.ap, ANIMAL.w * s.ap, ANIMAL.h * s.ap); c.restore(); }
  else c.drawImage(im, Math.round(x - ANIMAL.w * s.ap / 2), Math.round(top), ANIMAL.w * s.ap, ANIMAL.h * s.ap);
  c.imageSmoothingEnabled = true;
  // 走神：在看手机（后排正对的：手机举在胸前，屏幕的冷光打在下巴上；前排背对的：头侧露出一角手机和一点冷光）
  if (a.distract > 0) {
    const A = s.ap;
    if (s.view === 'front') { const px = x - s.dir * 2.5 * A, py = top + 12.5 * A;
      c.fillStyle = 'rgba(160,200,255,.16)'; c.fillRect(x - 4 * A, top + 9 * A, 8 * A, 2 * A);
      c.fillStyle = '#1d1b22'; c.fillRect(px - 1.5 * A, py - 1.5 * A, 3 * A, 4.5 * A); c.fillStyle = '#9cc4f0'; c.fillRect(px - A, py - A, 2 * A, 3.2 * A); }
    else { const ang = s.dir * (.05 + (lean ? .03 : 0)); c.save(); c.translate(x, top + ANIMAL.h * A); c.rotate(ang);
      const px = s.dir * 5.2 * A, py = -ANIMAL.h * A + 10.5 * A;
      c.fillStyle = '#1d1b22'; c.fillRect(px - .2 * A, py - 1.8 * A, 1.6 * A * s.dir, 3.6 * A); c.fillStyle = 'rgba(156,196,240,.9)'; c.fillRect(px + (s.dir > 0 ? .9 : -1.3) * A, py - 1.4 * A, .4 * A, 2.8 * A);
      c.restore(); }
  }
}
function drawStool(c, s, a) {
  const x = a ? animalX(s, a) : s.x, y = 548;
  c.fillStyle = 'rgba(70,30,8,.35)'; c.beginPath(); c.ellipse(s.x + 2, y + 20, 34, 7, 0, 0, 7); c.fill();
  c.fillStyle = '#6a3a18'; c.fillRect(s.x - 26, y, 5, 22); c.fillRect(s.x + 21, y, 5, 22);
  c.fillStyle = '#9a5e30'; c.beginPath(); c.ellipse(s.x, y, 32, 9, 0, 0, 7); c.fill();
  c.fillStyle = 'rgba(255,220,170,.25)'; c.beginPath(); c.ellipse(s.x, y - 1, 30, 7, 0, Math.PI, Math.PI * 2); c.fill();
}
function drawChopsticks(c, s, a) {
  const [tx, ty] = tipNow(s, a), rest = s.rest;
  const hx = s.hand[0] + (tx - rest[0]) * .28, hy = s.hand[1] + (ty - rest[1]) * .22;
  const dx = tx - hx, dy = ty - hy, L = Math.hypot(dx, dy) || 1, nx = -dy / L, ny = dx / L;
  const open = a.hand.carry ? 1.2 : a.hand.ph === 'toPiece' || a.hand.ph === 'toPlate' ? 3 : 1.6;
  const ext = 12;   // 筷子尾巴从手里再往后伸出去一截
  const bx = hx - dx / L * ext, by = hy - dy / L * ext;
  c.save(); c.lineCap = 'round';
  for (const [o0, o1] of [[-2.2, -open / 2], [2.2, open / 2]]) {
    c.strokeStyle = '#3c2816'; c.lineWidth = 2.6; c.beginPath(); c.moveTo(bx + nx * o0, by + ny * o0); c.lineTo(tx + nx * o1, ty + ny * o1); c.stroke();
    c.strokeStyle = '#d6b47c'; c.lineWidth = 1.3; c.beginPath(); c.moveTo(bx + nx * o0, by + ny * o0); c.lineTo(tx + nx * o1, ty + ny * o1); c.stroke();
  }
  c.restore();
  if (a.hand.carry) { const p = a.hand.carry; drawPiece(c, p.kind, tx, ty + 2, .78, p.raw ? 0 : cookV(p.kind, p.t), p.rot || 0, p.seed, p.side); }
  if (s.view === 'front') { // 后排的爪子露在桌沿上
    const A = s.ap * .8; c.fillStyle = '#3b3134'; c.fillRect(hx - A - 1, hy - A * .8 - 1, A * 2 + 2, A * 1.6 + 2);
    c.fillStyle = a.look.pal.b; c.fillRect(hx - A, hy - A * .8, A * 2, A * 1.6); c.fillStyle = 'rgba(255,255,255,.18)'; c.fillRect(hx - A, hy - A * .8, A * 2, A * .5); }
}
function drawBowlWith(c, s, a) {
  drawBowl(c, s.bowl[0], s.bowl[1], s.view === 'front' ? .92 : 1.04, a ? a.sauce : 'ma');
  if (a) a.bowl.slice(0, 2).forEach((p, k) => drawPiece(c, p.kind, s.bowl[0] - 3 + k * 6, s.bowl[1] - 1 - k, .55, cookV(p.kind, p.t), p.rot, p.seed, p.side));
}
function drawServedPlate(c, s, a) {
  if (!a || !a.plate) { drawPlate(c, s.plate[0], s.plate[1], 22, 10.5); return; }
  if (a.plate.n > 0) drawDish(c, a.plate.kind, s.plate[0], s.plate[1], .6, a.plate.n);
  else drawPlate(c, s.plate[0], s.plate[1], 24, 11.4);
}

/* ---- 点菜的泡泡：底色和边框是要的那种汤，右上角一个小鸳鸯锅，亮着的那半边就是要的汤 ---- */
const SOUP_UI = [{ bg: '#f8dacb', edge: '#b8401c', lit: '#c7471b' }, { bg: '#fbf7ee', edge: '#a99a80', lit: '#f6efdf' }];
function bubbleBox(s) { const w = 72, h = 58; return { x: clamp(s.bub[0] - w / 2, 4, W - w - 4), y: s.bub[1] - h / 2, w, h }; }
function drawMiniPot(c, x, y, side, k = 1) {
  const rx = 10 * k, ry = 6 * k;
  c.save();
  c.fillStyle = '#6b6560'; c.beginPath(); c.ellipse(x, y + 1.3 * k, rx + 1.8 * k, ry + 1.8 * k, 0, 0, 7); c.fill();
  for (const sd of [0, 1]) { halfPath(c, sd, x, y, rx, ry); c.fillStyle = sd === side ? SOUP_UI[sd].lit : 'rgba(62,57,54,.9)'; c.fill(); }
  c.strokeStyle = '#d9d3ca'; c.lineWidth = 1 * k; sPath(c, x, y, rx, ry); c.stroke();
  c.strokeStyle = '#3e3936'; c.lineWidth = .8; c.beginPath(); c.ellipse(x, y, rx, ry, 0, 0, 7); c.stroke();
  c.restore();
}
function drawBubbles(c) {
  G.seats.forEach((st, i) => {
    const a = st.a, s = SEATS[i]; if (!a) return;
    if (a.state === 'order') {
      const o = a.order, U = SOUP_UI[o.soup], b = bubbleBox(s), sh = a.wait > patFrown() ? Math.sin(G.clock * 30) * 1.2 : 0;
      const lit = (G.selPiece && G.selPiece.kind === o.kind) || hover.seat === i;
      c.save(); c.translate(sh, 0);
      c.shadowColor = 'rgba(0,0,0,.45)'; c.shadowBlur = 8; c.shadowOffsetY = 2;
      c.fillStyle = U.bg; rr(c, b.x, b.y, b.w, b.h, 9); c.fill(); c.shadowColor = 'transparent';
      const tx = clamp(s.x, b.x + 12, b.x + b.w - 12);
      c.beginPath(); c.moveTo(tx - 6, b.y + b.h - 1); c.lineTo(tx, b.y + b.h + 7); c.lineTo(tx + 6, b.y + b.h - 1); c.closePath(); c.fill();
      c.strokeStyle = U.edge; c.lineWidth = 2.4; rr(c, b.x, b.y, b.w, b.h, 9); c.stroke();
      if (lit) { c.strokeStyle = `rgba(255,205,120,${.6 + .4 * Math.sin(G.clock * 8)})`; c.lineWidth = 2.4; rr(c, b.x - 4, b.y - 4, b.w + 8, b.h + 8, 12); c.stroke(); }
      drawDish(c, o.kind, b.x + 27, b.y + 22, .52, 99);
      drawMiniPot(c, b.x + b.w - 17, b.y + 15, o.soup, 1.3);
      label(c, FOODS[o.kind].name, b.x + b.w / 2, b.y + 41, 11, C.ink);
      const f = clamp(1 - a.wait / patLeave());
      c.fillStyle = 'rgba(75,66,72,.12)'; c.fillRect(b.x + 8, b.y + b.h - 6, b.w - 16, 2);
      c.fillStyle = f > .6 ? C.ok : f > .3 ? C.warn : C.bad; c.fillRect(b.x + 8, b.y + b.h - 6, (b.w - 16) * f, 2);
      c.restore();
      if (G.soup[o.soup] < .12) {
        const x = s.bub[0], y = s.view === 'back' ? s.bub[1] - 44 : s.bub[1] + 44;
        c.fillStyle = 'rgba(191,123,112,.95)'; rr(c, x - 22, y - 9, 44, 18, 9); c.fill(); label(c, '汤干了', x, y, 11, '#fff7ee');
      }
    }
  });
}

/* ---- 备菜台 ---- */
function drawPrep(c) {
  // 后排先画，前排压在后排的盘边上
  for (const d of DISHES) {
    const sel = G.sel === d.key, held = [...ptrs.values()].some(p => p.type === 'dish' && p.key === d.key && p.moved);
    const hint = G.hint && G.hint.key === d.key ? G.hint.t : 0;
    const lift = sel ? 7 : 0;
    if (sel || hint > 0) { c.save(); c.strokeStyle = `rgba(255,200,120,${sel ? .55 + .3 * Math.sin(G.clock * 7) : hint})`; c.lineWidth = 2.4; c.beginPath(); c.ellipse(d.x, d.y + 2, 46 * DISH_K, 23 * DISH_K, 0, 0, 7); c.stroke(); c.restore(); }
    c.save();
    drawDish(c, d.key, d.x, d.y - lift, DISH_K, 99);
    c.restore();
    // 菜名小牌：后排的挂在盘子后沿上头，前排的在盘子底下，两排盘子可以叠着摆
    const nm = FOODS[d.key].name; c.font = FONT(11); const tw = c.measureText(nm).width, ly = d.row ? d.y + 27 : d.y - lift - 33;
    c.fillStyle = 'rgba(40,26,18,.82)'; rr(c, d.x - tw / 2 - 6, ly - 8, tw + 12, 16, 8); c.fill();
    label(c, nm, d.x, ly + .5, 11, '#f2e2c8');
  }
}
function drawKettleAll(c) {
  const K = G.kettle;
  if (K.pour) { const [sx, sy] = kettleSpoutNow(), t = pourTarget();
    if (t) { c.save(); c.lineCap = 'round';
      const g = c.createLinearGradient(0, sy, 0, t.y); g.addColorStop(0, 'rgba(245,232,205,.85)'); g.addColorStop(1, 'rgba(245,232,205,.55)');
      c.strokeStyle = g; c.lineWidth = 3.4 + Math.sin(G.clock * 30) * .4; c.beginPath(); c.moveTo(sx, sy); c.quadraticCurveTo(sx - 4, (sy + t.y) / 2, t.x - 3, t.y); c.stroke();
      c.strokeStyle = 'rgba(255,255,255,.5)'; c.lineWidth = 1; c.stroke();
      c.fillStyle = 'rgba(250,240,220,.5)'; c.beginPath(); c.ellipse(t.x - 3, t.y, 7 + Math.sin(G.clock * 20) * 1.5, 3, 0, 0, 7); c.fill(); c.restore(); } }
  drawKettle(c, K.x, K.y, KETTLE0.k, K.ang, K.mode === 'rest' ? 0 : 1);
  if (K.mode === 'rest') { c.font = FONT(11); const nm = '加汤', tw = c.measureText(nm).width; c.fillStyle = 'rgba(40,26,18,.82)'; rr(c, K.x - tw / 2 - 6, K.y + 8, tw + 12, 16, 8); c.fill(); label(c, nm, K.x, K.y + 16.5, 11, '#f2e2c8'); }
}
function drawDragged(c) {
  for (const p of ptrs.values()) {
    if (p.type === 'piece' && p.moved && p.p.held) {
      const q = p.p, y = p.y - 26;
      c.fillStyle = 'rgba(0,0,0,.3)'; c.beginPath(); c.ellipse(p.x + 3, y + 14, 16, 5, 0, 0, 7); c.fill();
      drawPiece(c, q.kind, p.x, y, 1.35, cookV(q.kind, q.t), q.rot, q.seed, q.side);
    }
    if (p.type === 'dish' && p.moved) {   // 一次拿一块生的
      const y = p.y - 22;
      c.fillStyle = 'rgba(0,0,0,.3)'; c.beginPath(); c.ellipse(p.x + 3, y + 14, 16, 5, 0, 0, 7); c.fill();
      drawPiece(c, p.key, p.x, y, 1.35, 0, 0, 3, -1);
    }
  }
}
// 手指正拖着东西时，底下对着的是哪：锅的哪半边 / 哪位客人 / 渣碟
let hover = { seat: -1, side: -1, scrap: false };
function computeHover() {
  hover = { seat: -1, side: -1, scrap: false };
  for (const p of ptrs.values()) {
    if (p.type === 'dish' && p.moved) { const h = potHit(p.x, p.y - 22); if (h) hover.side = h.side; }
    if (p.type === 'piece' && p.moved && p.p.held) {
      const yy = p.y - 26;
      if (scrapHit(p.x, yy) || scrapHit(p.x, p.y)) hover.scrap = true;
      else { let si = seatHit(p.x, yy); if (si < 0) si = seatHit(p.x, p.y); hover.seat = si; }
    }
  }
}
// 渣碟：煮烂没人要的拖进来
function drawScrap(c) {
  const { x, y } = SCRAP;
  label(c, '渣碟', x, y - 32, 11, C.wood);
  drawPlate(c, x, y, 22, 10.5, '#e6ddcf', '#b8ab96');
  for (let k = 0; k < Math.min(G.scrapN, 6); k++) { c.fillStyle = ['#7a6250', '#9c7f5f', '#5d4a3e'][k % 3]; c.beginPath(); c.ellipse(x - 9 + (k * 7) % 18, y - 2 + (k % 2) * 3, 3.2, 2, k, 0, 7); c.fill(); }
  const sel = G.selPiece && stageOf(G.selPiece) === 2;
  if (hover.scrap || sel) { c.strokeStyle = `rgba(255,205,120,${hover.scrap ? .95 : .5 + .4 * Math.sin(G.clock * 8)})`; c.lineWidth = 2.2; c.beginPath(); c.ellipse(x, y + 1, 28, 15, 0, 0, 7); c.stroke(); }
}
/* ---- 头一位客人的手指引导：拖菜进对的那半边 → 等卡到绿段 → 拖给它。送对一样就不再出现 ---- */
function guideInfo() {
  if (G.guideDone || G.screen !== 'play' || G.t > 90) return null;
  let si = -1; for (const i of [0, 1, 2, 3]) { const a = G.seats[i].a; if (a && a.state === 'order') { si = i; break; } }
  if (si < 0) return null;
  const o = G.seats[si].a.order;
  const ps = G.pieces.filter(p => p.kind === o.kind && p.side === o.soup && !p.held && stageOf(p) < 2).sort((a, b) => b.t - a.t);
  if (!ps.length) return { step: 1, si, o };
  return { step: stageOf(ps[0]) === 0 ? 2 : 3, si, o, p: ps[0] };
}
function drawGuide(c, g) {
  if (!g || ptrs.size) return;   // 手指正按着屏幕时不演示
  const ph = (G.clock % 1.8) / 1.8;
  let a, b, text;
  if (g.step === 1) { const d = DISHES.find(d => d.key === g.o.kind); a = [d.x, d.y - 6]; b = uvToXY(g.o.soup ? .45 : -.45, 0, g.o.soup); text = g.o.soup ? '拖进白汤' : '拖进红汤'; }
  else { const r = cardRect(g.p.side, g.p.cat, g.p.slot); a = [r.x + r.w / 2, r.y + r.h / 2];
    if (g.step === 2) { b = a; text = '等到绿段'; } else { const bb = bubbleBox(SEATS[g.si]); b = [bb.x + bb.w / 2, bb.y + bb.h / 2]; text = '拖给它'; } }
  if (g.step !== 2) { c.save(); c.setLineDash([4, 5]); c.strokeStyle = 'rgba(255,240,215,.6)'; c.lineWidth = 1.6; c.beginPath(); c.moveTo(a[0], a[1]); c.lineTo(b[0], b[1]); c.stroke(); c.restore(); }
  const e = g.step === 2 ? 0 : ease(clamp((ph - .15) / .6)), x = lerp(a[0], b[0], e), y = lerp(a[1], b[1], e);
  const press = g.step === 2 ? .5 + .5 * Math.sin(G.clock * 6) : (ph > .12 && ph < .8 ? 1 : 0);
  c.save(); c.globalAlpha = ph > .9 && g.step !== 2 ? (1 - ph) * 10 : 1;
  c.fillStyle = 'rgba(255,250,240,.9)'; c.beginPath(); c.arc(x, y, 9 - press * 2, 0, 7); c.fill();
  c.strokeStyle = 'rgba(75,66,72,.75)'; c.lineWidth = 1.5; c.stroke();
  c.strokeStyle = 'rgba(255,250,240,.65)'; c.beginPath(); c.arc(x, y, 13 + press * 3, 0, 7); c.stroke();
  c.restore();
  const lx = b[0], ly = g.step === 3 ? b[1] + 44 : b[1] - 30;
  c.font = FONT(12); const tw = c.measureText(text).width;
  c.fillStyle = 'rgba(253,248,238,.95)'; rr(c, clamp(lx - tw / 2 - 8, 4, W - tw - 20), ly - 11, tw + 16, 22, 11); c.fill();
  label(c, text, clamp(lx, tw / 2 + 12, W - tw / 2 - 12), ly, 12, C.ink);
}

/* ---- 状态卡：锅下沿两排，上红汤下白汤，每排先荤后素 ---- */
const rowTop = side => CARD.y0 + side * (CARD.h + CARD.rowGap);
function cardRect(side, cat, slot) {
  const step = CARD.w + CARD.gap, vegX = CARD.x0 + CAP.meat * step - CARD.gap + CARD.groupGap;
  return { x: (cat === 'meat' ? CARD.x0 : vegX) + slot * step, y: rowTop(side), w: CARD.w, h: CARD.h };
}
function groupBox(side, cat) { const a = cardRect(side, cat, 0), b = cardRect(side, cat, CAP[cat] - 1); return { x: a.x, y: a.y, w: b.x + b.w - a.x, h: a.h }; }
function groupTop(side, cat) { const g = groupBox(side, cat); return [g.x + g.w / 2, g.y - 4]; }
// 一块菜现在在哪一段：0 生的 1 正好 2 煮烂了
const stageOf = p => { const f = FOODS[p.kind]; return p.t < f.ok ? 0 : p.t < f.old ? 1 : 2; };
const STAGE = [{ name: '生的', bar: '#a7b3bb', ink: '#5d6870' }, { name: '正好', bar: '#8fa585', ink: '#4f6b45' }, { name: '煮烂了', bar: '#bf7b70', ink: '#a2483b' }];
function drawCards(c) {
  for (const side of [0, 1]) {
    const y = rowTop(side);
    // 这一排的底：红汤那排底子带点红
    c.fillStyle = side ? 'rgba(255,240,215,.2)' : 'rgba(170,40,15,.22)'; rr(c, 6, y - 2, 326, CARD.h + 4, 8); c.fill();
    // 汤量条
    const L = G.soup[side], gx = 11, gy = y + 3, gh = CARD.h - 6, low = L < .25;
    c.fillStyle = 'rgba(0,0,0,.4)'; rr(c, gx, gy, 11, gh, 4); c.fill();
    const fh = Math.max(0, (gh - 2) * clamp(L));
    c.fillStyle = low && Math.sin(G.clock * 8) > 0 ? C.bad : side ? '#eee5d2' : '#b8401c';
    if (fh > 0) { rr(c, gx + 1, gy + 1 + (gh - 2 - fh), 9, fh, 3); c.fill(); }
    c.strokeStyle = 'rgba(255,236,205,.55)'; c.lineWidth = 1; rr(c, gx, gy, 11, gh, 4); c.stroke();
    for (const cat of ['meat', 'veg']) {
      const mine = G.pieces.filter(p => p.side === side && p.cat === cat);
      for (let k = 0; k < CAP[cat]; k++) {
        const r = cardRect(side, cat, k), p = mine.find(q => q.slot === k);
        if (!p) { // 空卡位
          c.save(); c.setLineDash([3, 3]); c.strokeStyle = 'rgba(80,38,12,.45)'; c.lineWidth = 1; rr(c, r.x + .5, r.y + .5, r.w - 1, r.h - 1, 6); c.stroke(); c.restore();
          label(c, cat === 'meat' ? '荤' : '素', r.x + r.w / 2, r.y + r.h / 2, 12, 'rgba(80,38,12,.45)');
          continue;
        }
        drawCard(c, p, r);
      }
      // 满了：组右上角挂一个「满」；刚弹回过菜就整组描一圈红
      const g = groupBox(side, cat), fl = G.capFlash[side][cat];
      if (fl > 0) { c.strokeStyle = `rgba(230,95,75,${Math.min(1, fl * 1.4)})`; c.lineWidth = 2.4; rr(c, g.x - 2, g.y - 2, g.w + 4, g.h + 4, 8); c.stroke(); }
      if (mine.length >= CAP[cat]) { const bx = g.x + g.w - 13, by = g.y - 3;
        c.fillStyle = fl > 0 ? '#d9614c' : C.bad; rr(c, bx - 11, by - 7, 22, 14, 7); c.fill(); label(c, '满', bx, by + .5, 10, '#fff7ee'); }
    }
  }
}
function drawCard(c, p, r) {
  const f = FOODS[p.kind], st = stageOf(p), held = p.held;
  const warn = st === 1 && p.t > f.ok + f.win * .55;
  c.save(); if (held) c.globalAlpha = .35;
  c.fillStyle = '#f7f1e7'; rr(c, r.x, r.y, r.w, r.h, 6); c.fill();
  const bc = st === 2 ? C.bad : warn ? `rgba(225,150,60,${.6 + .4 * Math.sin(G.clock * 10)})` : st === 1 ? C.ok : '#c9b49c';
  c.strokeStyle = bc; c.lineWidth = st === 0 ? 1 : 2; rr(c, r.x + .5, r.y + .5, r.w - 1, r.h - 1, 6); c.stroke();
  // 小图：跟锅里那块一样的颜色
  c.save(); rr(c, r.x + 2, r.y + 2, r.w - 4, 26, 4); c.clip();
  drawPiece(c, p.kind, r.x + r.w / 2, r.y + 15, .95, cookV(p.kind, p.t), 0, p.seed, p.side);
  c.restore();
  // 进度条：三段按秒数比例分，丸子中间那段很窄，土豆片很宽
  const bx = r.x + 5, bw = r.w - 10, by = r.y + 29, bh = 5, tot = f.old + MUSH_TAIL;
  const segs = [[0, f.ok], [f.ok, f.old], [f.old, tot]];
  segs.forEach(([a, b], k) => { c.fillStyle = STAGE[k].bar; c.fillRect(bx + bw * a / tot, by, bw * (b - a) / tot, bh); });
  c.fillStyle = 'rgba(255,255,255,.6)'; for (const t of [f.ok, f.old]) c.fillRect(bx + bw * t / tot - .5, by, 1, bh);
  const mx = bx + bw * clamp(p.t / tot);
  c.fillStyle = C.ink; c.fillRect(mx - 1, by - 2, 2, bh + 4);
  c.beginPath(); c.moveTo(mx - 3, by - 4); c.lineTo(mx + 3, by - 4); c.lineTo(mx, by - 1); c.closePath(); c.fill();
  label(c, STAGE[st].name, r.x + r.w / 2, r.y + 39.5, 10, STAGE[st].ink);
  c.restore();
  if (G.selPiece === p) { c.strokeStyle = `rgba(255,205,120,${.65 + .35 * Math.sin(G.clock * 8)})`; c.lineWidth = 2.4; rr(c, r.x - 3, r.y - 3, r.w + 6, r.h + 6, 8); c.stroke(); }
}

/* ---- 顶栏、飘字 ---- */
function drawHud(c) {
  const y = VY0 + 26;
  const mins = 18 * 60 + Math.floor(Math.min(1, G.t / G.dayLen) * 180), hh = Math.floor(mins / 60), mm = mins % 60;
  label(c, `第一晚 · ${hh - 12}:${String(mm).padStart(2, '0')}`, 16, y, 14, C.cream, 'left');
  const x0 = 136, x1 = 262, k = Math.min(1, G.t / G.dayLen);
  c.fillStyle = 'rgba(244,230,207,.18)'; c.fillRect(x0, y - 1, x1 - x0, 2);
  c.fillStyle = G.closing ? C.bad : C.cream; c.fillRect(x0, y - 1, (x1 - x0) * k, 2); c.beginPath(); c.arc(x0 + (x1 - x0) * k, y, 3.5, 0, 7); c.fill();
  c.fillStyle = C.gold; c.beginPath(); c.arc(W - 66, y, 6, 0, 7); c.fill(); c.fillStyle = '#b98a34'; c.fillRect(W - 68, y - 1, 4, 2);
  label(c, `${G.coins}`, W - 54, y, 14, C.cream, 'left');
  // 满意：五颗小点，按在座的和走了的平均
  const live = G.seats.filter(s => s.a && s.a.state !== 'arrive').map(s => s.a.sat);
  const all = live.concat(G.stats.satN ? [G.stats.satSum / G.stats.satN] : []);
  const sat = all.length ? all.reduce((a, b) => a + b, 0) / all.length : .75;
  label(c, '满意', 16, y + 22, 11, C.mute, 'left');
  for (let i = 0; i < 5; i++) { const on = sat * 5 > i + .5; c.fillStyle = on ? '#e7b36a' : 'rgba(244,230,207,.18)'; c.beginPath(); c.arc(48 + i * 10, y + 22, 3, 0, 7); c.fill(); }
  label(c, FIRE_NAME[G.fire], W - 16, y + 22, 11, G.fire === 2 ? '#f0a46a' : C.mute, 'right');
}
function fx(x, y, text, col = C.ink, life = 1.3) { const hw = Math.max(30, text.length * 6.5 + 8); G.fx.push({ x: clamp(x, hw, W - hw), y, text, col, t: 0, life }); }
function drawFx(c) {
  for (const f of G.fx) { const k = f.t / f.life, y = f.y - 16 * ease(Math.min(1, k * 1.4)); c.globalAlpha = 1 - clamp((k - .7) / .3);
    c.font = FONT(12); const tw = c.measureText(f.text).width;
    c.fillStyle = 'rgba(253,248,238,.95)'; rr(c, f.x - tw / 2 - 7, y - 10, tw + 14, 20, 10); c.fill();
    label(c, f.text, f.x, y, 12, f.col); }
  c.globalAlpha = 1;
}

let glowSide = -1;
function draw() {
  const c = ctx;
  c.setTransform(1, 0, 0, 1, 0, 0);
  if (!L_WALL) return;
  computeHover();
  const guide = guideInfo();
  glowSide = hover.side >= 0 ? hover.side : guide && guide.step === 1 && !ptrs.size ? guide.o.soup : -1;
  c.drawImage(L_WALL, 0, 0);
  c.setTransform(dpr * S, 0, 0, dpr * S, dpr * OX, dpr * OY);
  // 后排客人 → 桌子 → 后排碗盘 → 锅 → 后排筷子 → 前排碗盘 → 前排筷子、凳子、客人 → 热气 → 旋钮 → 备菜台
  for (const i of [0, 1]) { const a = G.seats[i].a; if (a) drawAnimal(c, SEATS[i], a); }
  c.setTransform(1, 0, 0, 1, 0, 0); c.drawImage(L_TABLE, 0, 0); c.setTransform(dpr * S, 0, 0, dpr * S, dpr * OX, dpr * OY);
  drawTableGlow(c);
  for (const i of [0, 1]) { const a = G.seats[i].a; drawServedPlate(c, SEATS[i], a); drawBowlWith(c, SEATS[i], a); }
  drawPot(c);
  for (const i of [0, 1]) { const a = G.seats[i].a; if (a && a.state !== 'arrive' && a.state !== 'leave') drawChopsticks(c, SEATS[i], a); }
  for (const i of [2, 3]) { const a = G.seats[i].a; drawServedPlate(c, SEATS[i], a); drawBowlWith(c, SEATS[i], a); }
  drawSteam(c);
  for (const i of [2, 3]) { const a = G.seats[i].a; drawStool(c, SEATS[i], a);
    if (a && a.state !== 'arrive' && a.state !== 'leave') drawChopsticks(c, SEATS[i], a);
    if (a) drawAnimal(c, SEATS[i], a); }
  drawKnob(c, KNOB_P.x, KNOB_P.y, G.fireAng, G.fire, G.knobFlash);
  c.setTransform(1, 0, 0, 1, 0, 0); c.drawImage(L_COUNTER, 0, 0); c.drawImage(L_VIG, 0, 0); c.setTransform(dpr * S, 0, 0, dpr * S, dpr * OX, dpr * OY);
  drawCards(c);
  drawScrap(c);
  drawPrep(c);
  drawKettleAll(c);
  for (const f of G.flies) { const e = ease(clamp(f.t / f.dur)), x = lerp(f.from[0], f.to[0], e), y = lerp(f.from[1], f.to[1], e) - Math.sin(Math.PI * e) * 30;
    drawPiece(c, f.p.kind, x, y, .8, cookV(f.p.kind, f.p.t), f.p.rot, f.p.seed, f.p.side); }
  if (G.screen === 'play') { drawBubbles(c); drawGuide(c, guide); }
  drawDragged(c);
  drawFx(c);
  if (G.screen !== 'title') drawHud(c);
  drawAuto(c);
}

/* ---------- 输入：每根手指各管各的 ---------- */
const ptrs = new Map();
const toLogical = ev => [(ev.clientX - OX) / S, (ev.clientY - OY) / S];
function kettleHit(x, y) { const K = G.kettle; return K.mode === 'rest' && x > K.x - 34 && x < K.x + 40 && y > K.y - 76 && y < K.y + 24; }
function knobHit(x, y) {
  if (Math.abs(y - KNOB_P.y) > 26) return -1;
  for (let i = 0; i < 3; i++) if (Math.abs(x - (KNOB_P.x + KNOB.labDx[i])) < 16) return i;
  if (Math.abs(x - (KNOB_P.x + KNOB.knobDx)) < 24) return 9;
  return -1;
}
// 锅里的菜按画的先后排（后画的在上面）
const potOrder = () => G.pieces.filter(p => !p.held).sort((a, b) => a.v - b.v);
// 点锅里的菜：手指落在哪几块的范围里，取画在最上面的那块；一块都没压到，再取离得最近的（26 以内）
function pieceHit(x, y) {
  const list = potOrder();
  for (let k = list.length - 1; k >= 0; k--) { const p = list[k], [px, py] = piecePos(p);
    if (((x - px) / 19) ** 2 + ((y - py) / 14) ** 2 <= 1) return p; }
  let best = null, bd = 26;
  for (const p of list) { const [px, py] = piecePos(p), d = Math.hypot(x - px, (y - py) * 1.3); if (d < bd) { bd = d; best = p; } }
  return best;
}
function dishHit(x, y) {
  let best = null, bd = 1e9;
  for (const d of DISHES) { const q = ((x - d.x) / (48 * DISH_K)) ** 2 + ((y - d.y) / (34 * DISH_K)) ** 2; if (q < 1 && q < bd) { bd = q; best = d; } }
  return best;
}
function seatHit(x, y) {
  for (const s of SEATS) {
    const b = bubbleBox(s);
    if (x >= b.x - 4 && x <= b.x + b.w + 4 && y >= b.y - 4 && y <= b.y + b.h + 8) return s.i;
    const w = s.ap * ANIMAL.w * .6, top = s.top, bot = s.view === 'front' ? 296 : 551;
    if (Math.abs(x - s.x) < w + 4 && y >= top - 4 && y <= bot) return s.i;
  }
  return -1;
}
function cardHit(x, y) {
  for (const p of G.pieces) { if (p.held) continue; const r = cardRect(p.side, p.cat, p.slot);
    if (x >= r.x - 2 && x <= r.x + r.w + 2 && y >= r.y - 2 && y <= r.y + r.h + 2) return p; }
  return null;
}
function scrapHit(x, y) { return Math.abs(x - SCRAP.x) < 30 && Math.abs(y - SCRAP.y) < 40; }
function setFire(n) { if (n === G.fire) return; G.fire = n; G.knobFlash = 1; G.stats.fireChanges++; Snd.tick(); }
function needPotFirst(si) { const s = SEATS[si]; fx(s.bub[0], s.bub[1] - 36, '先下锅煮', C.ink, 1); Snd.nope(); }
function down(pid, x, y) {
  if (kettleHit(x, y)) { const K = G.kettle; K.mode = 'drag'; K.pid = pid; K.t = 0; ptrs.set(pid, { type: 'kettle', x0: x, y0: y, x, y, dx: K.x - x, dy: K.y - y, moved: false }); return; }
  const kh = knobHit(x, y);
  if (kh >= 0) { setFire(kh === 9 ? (G.fire + 1) % 3 : kh); ptrs.set(pid, { type: 'none' }); return; }
  // 按住状态卡或锅里的菜：不挪是选中它（再点客人/渣碟），挪开了就是夹起来拖
  const pc = cardHit(x, y);
  if (pc) { ptrs.set(pid, { type: 'piece', p: pc, x0: x, y0: y, x, y, moved: false }); return; }
  // 先点了盘子再点锅的某半边：下一块（盘子保持选中，可以连着点；这时点在锅里的菜上也算下锅）
  if (G.sel && potHit(x, y)) { putIn(G.sel, x, y); ptrs.set(pid, { type: 'none' }); return; }
  const p = pieceHit(x, y);
  if (p) { ptrs.set(pid, { type: 'piece', p, x0: x, y0: y, x, y, moved: false }); return; }
  const d = dishHit(x, y);
  if (d) { Snd.pick(); ptrs.set(pid, { type: 'dish', key: d.key, x0: x, y0: y, x, y, moved: false }); return; }
  const si = seatHit(x, y);
  if (si >= 0) {
    const a = G.seats[si].a;
    if (G.selPiece) give(G.selPiece, si, piecePos(G.selPiece));
    else if (G.sel && a && a.state === 'order') needPotFirst(si);
    else if (a && a.state === 'order') G.hint = { key: a.order.kind, t: 1 };
    ptrs.set(pid, { type: 'none' }); return;
  }
  if (G.selPiece && scrapHit(x, y)) { toss(G.selPiece, piecePos(G.selPiece)); ptrs.set(pid, { type: 'none' }); return; }
  G.sel = null; G.selPiece = null; ptrs.set(pid, { type: 'none' });
}
function move(pid, x, y) {
  const p = ptrs.get(pid); if (!p) return;
  p.x = x; p.y = y;
  if (p.type !== 'none' && !p.moved && Math.hypot(x - p.x0, y - p.y0) > 8) p.moved = true;
  if (p.type === 'kettle') { const K = G.kettle; K.x = x + p.dx; K.y = y + p.dy; }
  if (p.type === 'piece' && p.moved && !p.p.held) {
    if (G.pieces.includes(p.p)) { p.p.held = true; Snd.pick(); } else p.type = 'none';
  }
}
function up(pid, x, y, cancel) {
  const p = ptrs.get(pid); ptrs.delete(pid); if (!p) return;
  if (p.type === 'kettle') {
    const K = G.kettle;
    if (!p.moved && !cancel) { K.x = KETTLE0.x; K.y = KETTLE0.y; autoPour(); }
    else { if (K.pour) G.stats.pours++; K.mode = 'back'; K.t = 0; K.from = [K.x, K.y]; }
  } else if (p.type === 'piece') {
    const q = p.p;
    if (!G.pieces.includes(q)) return;
    if (cancel) { q.held = false; return; }
    if (!p.moved) { G.selPiece = G.selPiece === q ? null : q; G.sel = null; Snd.pick(); return; }
    const yy = y - 26;
    if (scrapHit(x, yy) || scrapHit(x, y)) { toss(q, [x, yy]); return; }
    let si = seatHit(x, yy); if (si < 0) si = seatHit(x, y);
    if (si >= 0 && G.seats[si].a) give(q, si, [x, yy]);   // 给错人、生的：give 里放回锅
    else { q.held = false; Snd.plop(); }                  // 松在空地：放回锅里
  } else if (p.type === 'dish') {
    if (cancel) return;
    if (p.moved) { const r = putIn(p.key, x, y - 22); if (!r) { let si = seatHit(x, y - 22); if (si < 0) si = seatHit(x, y); if (si >= 0) needPotFirst(si); } }
    else { G.sel = G.sel === p.key ? null : p.key; G.selPiece = null; }
  }
}
cv.addEventListener('pointerdown', ev => {
  ev.preventDefault(); Snd.init(); Snd.resume();
  if (G.screen !== 'play' || ptrs.has(ev.pointerId) || ptrs.size >= 3) return;
  const [x, y] = toLogical(ev);
  if (autoBtnHit(x, y)) { setAuto(!AUTO.on); return; }
  if (AUTO.on) setAuto(false);          // 一碰屏幕就把手交回来
  try { cv.setPointerCapture(ev.pointerId); } catch (e) {}
  down(ev.pointerId, x, y);
});
cv.addEventListener('pointermove', ev => { const [x, y] = toLogical(ev); move(ev.pointerId, x, y); });
const endPtr = ev => { const [x, y] = toLogical(ev); up(ev.pointerId, x, y, ev.type === 'pointercancel'); };
cv.addEventListener('pointerup', endPtr);
cv.addEventListener('pointercancel', endPtr);

/* ---------- 托管：一根半透明的手指自己玩 ---------- */
// 和真人走同一套 down/move/up：先挪过去、按下、拖到地方、松手，所以拖菜、夹给客人、丢渣碟、点水壶都和手玩一样
const AUTO = { on: qs.get('auto') === '1', x: 195, y: 700, task: null, ph: '', t: 0, dur: 0, from: null, cool: .6, press: 0, wait: 0 };
const AUTO_PID = 'auto';
function setAuto(on) {
  AUTO.on = on; Snd.tick();
  if (!on && ptrs.has(AUTO_PID)) up(AUTO_PID, AUTO.x, AUTO.y, true);
  if (!on) { AUTO.task = null; AUTO.press = 0; }
  else { G.guideDone = true; AUTO.cool = .4; }
}
const AUTO_BTN = { x: 195, y: 96, w: 64, h: 22 };
function autoBtnHit(x, y) { return Math.abs(x - AUTO_BTN.x) < AUTO_BTN.w / 2 + 6 && Math.abs(y - AUTO_BTN.y) < AUTO_BTN.h / 2 + 6; }
const seatDrop = i => { const s = SEATS[i]; return [s.x, (s.view === 'front' ? s.top + 30 : s.top + 40) + 26]; };
// 锅里那块从哪下手：手指点下去能拿到它就从锅里拿，不然从它的状态卡拿（卡和菜一一对应，不会拿错）
function pieceGrab(p) {
  const pos = piecePos(p); if (pieceHit(pos[0], pos[1]) === p) return pos;
  const r = cardRect(p.side, p.cat, p.slot); return [r.x + r.w / 2, r.y + r.h / 2];
}
function autoPlan() {
  const live = G.pieces.filter(p => !p.held);
  const orders = G.seats.map((st, i) => st.a && st.a.state === 'order' && st.a.order ? { i, ...st.a.order, wait: st.a.wait } : null).filter(Boolean);
  // 1. 有熟好的、汤也对的：先夹给等得最久的那位
  for (const o of orders.sort((a, b) => b.wait - a.wait)) {
    let p = live.find(p => p.kind === o.kind && p.side === o.soup && stageOf(p) === 1);
    // 等太久了又没有对的汤在煮，就拿另半边熟了的将就
    if (!p && o.wait > patFrown() && !live.some(q => q.kind === o.kind && q.side === o.soup && stageOf(q) < 2)) p = live.find(q => q.kind === o.kind && stageOf(q) === 1);
    if (p) return { type: 'drag', from: () => pieceGrab(p), to: seatDrop(o.i), ok: () => G.pieces.includes(p) && !p.held };
  }
  // 2. 煮烂的丢渣碟
  const mush = live.find(p => stageOf(p) === 2);
  if (mush) return { type: 'drag', from: () => pieceGrab(mush), to: [SCRAP.x, SCRAP.y], ok: () => G.pieces.includes(mush) && !mush.held };
  // 3. 汤少了：点一下水壶，它自己去加少的那半边
  if (G.kettle.mode === 'rest' && Math.min(G.soup[0], G.soup[1]) < .42) return { type: 'tap', from: () => [G.kettle.x, G.kettle.y - 30], ok: () => G.kettle.mode === 'rest' };
  // 4. 点了的菜锅里还没有：下锅（同一样同一边点了几份就下几份）
  const need = {};
  for (const o of orders) { const k = o.kind + o.soup; need[k] = (need[k] || 0) + 1; }
  for (const o of orders) {
    const k = o.kind + o.soup, have = live.filter(p => p.kind === o.kind && p.side === o.soup && stageOf(p) < 2).length + G.flies.filter(f => f.owner === -1 && f.p.kind === o.kind).length;
    if (have >= need[k]) continue;
    if (freeSlot(o.soup, FOODS[o.kind].cat) < 0) continue;
    const d = DISHES.find(d => d.key === o.kind), [u, v] = randIn(o.soup, Math.random, .5), [x, y] = uvToXY(u, v, o.soup);
    need[k]--;   // 这一份交给这一趟
    return { type: 'drag', from: () => [d.x, d.y], to: [x, y + 22], ok: () => true };
  }
  // 5. 火：锅里有生的在等就开大一点，没事做就中火
  const waiting = live.some(p => stageOf(p) === 0) && orders.length >= 2 && Math.min(G.soup[0], G.soup[1]) > .5;
  const want = waiting ? 2 : 1;
  if (G.fire !== want && G.clock - (AUTO.fireT || 0) > 4) { AUTO.fireT = G.clock; return { type: 'tap', from: () => [KNOB_P.x + KNOB.labDx[want], KNOB_P.y], ok: () => true }; }
  return null;
}
function autoStep(dt) {
  if (AUTO.press > 0) AUTO.press = Math.max(0, AUTO.press - dt * 4);
  if (!AUTO.on) return;
  if (G.screen === 'summary') { AUTO.wait += dt; if (AUTO.wait > 5) { AUTO.wait = 0; startNight(); } return; }
  if (G.screen !== 'play') return;
  AUTO.wait = 0; G.guideDone = true;
  if (!AUTO.task) {
    AUTO.cool -= dt; if (AUTO.cool > 0) return;
    const t = autoPlan(); if (!t) { AUTO.cool = .2; return; }
    AUTO.task = t; AUTO.ph = 'go'; AUTO.t = 0; AUTO.from = [AUTO.x, AUTO.y];
    const [fx0, fy0] = t.from(); AUTO.dur = clamp(Math.hypot(fx0 - AUTO.x, fy0 - AUTO.y) / 700, .18, .55);
  }
  const T = AUTO.task; AUTO.t += dt;
  if (AUTO.ph === 'go') {
    const [tx, ty] = T.from(), e = ease(clamp(AUTO.t / AUTO.dur));
    AUTO.x = lerp(AUTO.from[0], tx, e); AUTO.y = lerp(AUTO.from[1], ty, e);
    if (AUTO.t >= AUTO.dur) {
      if (!T.ok()) { AUTO.task = null; AUTO.cool = .1; return; }
      down(AUTO_PID, tx, ty); AUTO.press = 1; AUTO.ph = 'hold'; AUTO.t = 0;
    }
  } else if (AUTO.ph === 'hold') {
    if (AUTO.t >= .12) {
      if (T.type === 'tap') { up(AUTO_PID, AUTO.x, AUTO.y, false); AUTO.task = null; AUTO.cool = .35; return; }
      AUTO.ph = 'drag'; AUTO.t = 0; AUTO.from = [AUTO.x, AUTO.y]; AUTO.dur = clamp(Math.hypot(T.to[0] - AUTO.x, T.to[1] - AUTO.y) / 520, .3, .7);
    }
  } else if (AUTO.ph === 'drag') {
    const e = ease(clamp(AUTO.t / AUTO.dur)), lift = Math.sin(Math.PI * clamp(AUTO.t / AUTO.dur)) * 18;
    AUTO.x = lerp(AUTO.from[0], T.to[0], e); AUTO.y = lerp(AUTO.from[1], T.to[1], e) - lift;
    move(AUTO_PID, AUTO.x, AUTO.y);
    if (AUTO.t >= AUTO.dur) { up(AUTO_PID, T.to[0], T.to[1], false); AUTO.press = 1; AUTO.task = null; AUTO.cool = .3; }
  }
}
// 那根手指：一圈软白光，按下去时缩一点、亮一点
function drawAuto(c) {
  if (G.screen === 'play') {
    const b = AUTO_BTN; c.save();
    c.fillStyle = AUTO.on ? 'rgba(244,230,207,.92)' : 'rgba(60,24,10,.38)'; rr(c, b.x - b.w / 2, b.y - b.h / 2, b.w, b.h, b.h / 2); c.fill();
    c.strokeStyle = 'rgba(244,230,207,.7)'; c.lineWidth = 1; c.stroke();
    label(c, AUTO.on ? '托管中' : '托管', b.x, b.y + .5, 11.5, AUTO.on ? '#7a2a1a' : C.cream);
    c.restore();
  }
  if (!AUTO.on || G.screen !== 'play') return;
  const pr = AUTO.press, held = ptrs.has(AUTO_PID), r = held ? 11 : 14 - pr * 3;
  c.save();
  const g = c.createRadialGradient(AUTO.x, AUTO.y, 0, AUTO.x, AUTO.y, r * 2.2);
  g.addColorStop(0, `rgba(255,250,240,${held ? .55 : .35 + pr * .3})`); g.addColorStop(.5, 'rgba(255,240,220,.18)'); g.addColorStop(1, 'rgba(255,240,220,0)');
  c.fillStyle = g; c.beginPath(); c.arc(AUTO.x, AUTO.y, r * 2.2, 0, 7); c.fill();
  c.strokeStyle = `rgba(255,250,240,${.75 + pr * .25})`; c.lineWidth = 1.6; c.beginPath(); c.arc(AUTO.x, AUTO.y, r, 0, 7); c.stroke();
  c.restore();
}

/* ---------- 面板 ---------- */
const panel = document.getElementById('panel'), card = document.getElementById('card');
function hidePanel() { panel.hidden = true; }
function showTitle() {
  card.innerHTML = `<h1>火锅店</h1><p class="sub">客人头上的泡泡：要什么菜，要红汤还是白汤（小锅亮的那半边）。</p>
    <ol class="steps"><li>把菜从下面拖进对的那半边汤</li><li>等小卡走到绿的那段</li><li>把菜拖给点它的客人</li></ol>
    <p class="sub">煮烂的拖进渣碟。火大熟得快，汤也干得快。</p><div class="btns"><button id="go">开门</button><button id="auto" class="ghost">托管看看</button></div>`;
  panel.hidden = false; card.querySelector('#go').onclick = () => { Snd.init(); Snd.resume(); setAuto(false); startNight(); };
  card.querySelector('#auto').onclick = () => { Snd.init(); Snd.resume(); startNight(); setAuto(true); };
}
function showSummary() {
  const st = G.stats, sat = st.satN ? Math.round(st.satSum / st.satN * 100) : 0;
  card.innerHTML = `<h2>打烊了</h2><ul class="rows">
    <li class="big"><span>今晚收入</span><b>${st.earned}</b></li>
    <li><span>满意度</span><b>${sat}%</b></li>
    <li><span>客人 吃饱走 / 生气走</span><b>${st.full} / ${st.angry}</b></li>
    <li><span>送对了几样</span><b>${st.good}</b></li>
    <li><span>下错汤</span><b>${st.wrongSoup}</b></li>
    <li><span>给了生的</span><b>${st.raw}</b></li>
    <li><span>给了煮烂的</span><b>${st.mush}</b></li>
    <li><span>给错人</span><b>${st.wrongPerson}</b></li>
    <li><span>丢掉几块</span><b>${st.tossed}</b></li></ul>
    <div class="btns"><button id="again">再开一晚</button></div>`;
  panel.hidden = false; card.querySelector('#again').onclick = () => startNight();
}

/* ---------- 主循环 ---------- */
let last = performance.now();
function frame(now) {
  let dt = Math.min(.05, (now - last) / 1000) * SPEED; last = now;
  while (dt > 0) { const step = Math.min(.05, dt); update(step); autoStep(step); dt -= step; }
  if (G.hint) { G.hint.t -= .02; if (G.hint.t <= 0) G.hint = null; }
  Snd.simmer(G.screen === 'play' ? [.05, .09, .16][G.fire] * (G.soup[0] + G.soup[1] > .1 ? 1 : .3) : 0);
  draw();
  requestAnimationFrame(frame);
}
CONDS = makeConds();
resize();
addEventListener('resize', resize);
// 字体晚到（菜牌上的字画在缓存里）：字到了重画一遍
if (document.fonts) { document.fonts.ready.then(resize); document.fonts.addEventListener && document.fonts.addEventListener('loadingdone', resize); }
document.addEventListener('visibilitychange', () => { last = performance.now(); });
showTitle();
if (AUTO.on) { startNight(); setAuto(true); }
requestAnimationFrame(frame);

/* ---------- 测试接口 ?test=1 ---------- */
if (TEST) window.__hotpot = {
  G, SEED, start: startNight, CAP, FOODS, PATIENCE,
  toScreen: (x, y) => [OX + x * S, OY + y * S],
  dishPos: key => { const d = DISHES.find(d => d.key === key); return [d.x, d.y]; },
  seatPos: i => [SEATS[i].x, SEATS[i].view === 'front' ? SEATS[i].top + 30 : SEATS[i].top + 40],
  bubblePos: i => { const b = bubbleBox(SEATS[i]); return [b.x + b.w / 2, b.y + b.h / 2]; },
  knobPos: n => [KNOB_P.x + KNOB.labDx[n], KNOB_P.y],
  kettlePos: () => [G.kettle.x, G.kettle.y - 30],
  potPos: side => uvToXY(side ? .45 : -.45, 0, side),
  scrapPos: () => [SCRAP.x, SCRAP.y],
  potHit, ramp,
  pieces: () => G.pieces.map(p => ({ id: p.id, kind: p.kind, cat: p.cat, side: p.side, slot: p.slot, held: p.held, t: p.t, ok: FOODS[p.kind].ok, old: FOODS[p.kind].old, stage: stageOf(p), pos: piecePos(p) })),
  cardPos: id => { const p = G.pieces.find(p => p.id === id); if (!p) return null; const r = cardRect(p.side, p.cat, p.slot); return [r.x + r.w / 2, r.y + r.h / 2]; },
  groupBox,
  seats: () => G.seats.map(st => st.a ? { state: st.a.state, order: st.a.order && { ...st.a.order }, sat: st.a.sat, wait: st.a.wait, dishes: st.a.dishes, want: st.a.want, bowl: st.a.bowl.length } : null),
  put: (kind, side) => { const [x, y] = uvToXY(side ? .45 : -.45, 0, side); return putIn(kind, x, y); },
  putAt: (kind, x, y) => putIn(kind, x, y),
  give: (id, si) => { const p = G.pieces.find(p => p.id === id); return p ? give(p, si, piecePos(p)) : null; },
  toss: id => { const p = G.pieces.find(p => p.id === id); return p ? toss(p, piecePos(p)) : false; },
  setT: (id, t) => { const p = G.pieces.find(p => p.id === id); if (p) p.t = t; },
  setFire, autoPour: () => { if (G.kettle.mode !== 'rest') return false; autoPour(); return true; },
  distract: (i, secs = 6) => { const a = G.seats[i].a; if (a) a.distract = secs; },
  setSoup: (side, v) => { G.soup[side] = v; },
  step: secs => { for (let t = 0; t < secs - 1e-9; t += .05) update(.05); },
};
