// 小摊第二版：规则照第一版，画面换成固定机位拍好的透明图（sprites/），客人换成像素小动物。
'use strict';
import { PanGL, newEgg, labelOf, drawEggIcon, sstep } from './egg.js';
import { rr, drawCrab, drawSmoke } from './art.js';
import { animalSprite, KINDS, ANIMAL, staffCatSprite, staffCatHead, STAFF, CAT_COATS, COAT_KEYS, catRollSprite, ROLL } from './animals.js';
import { createShop2, SHOP2_NAME, SHOP2_LIST } from './shop2.js';
import { createWatch } from './watch.js?v=17';

/* ---------- 可调的数（规则和第一版一样） ---------- */
const DAY_LEN = 150, COOK_SPEED = 1.6, SIDE_OK = 6.5, SIDE_BURN = 20;
const PRESS_TIME = 0.6, FILL_TIME = 2.4;
// 客人那一截的排法：屏幕矮（iPhone Safari 带地址栏）时单子卡竖在动物右边；屏幕高时卡片挪到头顶，动物放大，占掉上面那截墙
let CL = { stack: false, ap: 5, cardW: 33, cardMax: 110, dx: 0, top: 38 };
// 挡线：后排炉子和锅在屏幕上最高到哪儿，动物胸口和单子卡底都放在这条线上面，不被锅挡、不压锅
let OCC = 0;
function custLayout() {
  if (!OCC) OCC = Math.min(...(isS2() ? S2.occIds : ['stove_l', 'pan1_l', 'pan2', 'warm']).map(id => SP[id] ? SP[id].sy : 1e9), AN.backEdgeY);
  const top = (SAFE_T - OY) / S + 38, avail = OCC - top;
  if (avail >= 200) { const ap = Math.max(5, Math.min(6, (avail - 110) / 14)); CL = { stack: true, ap, cardW: 44, cardMax: Math.min(150, avail - 14 * ap - 10), dx: 22, top }; }
  else CL = { stack: false, ap: 5, cardW: 33, cardMax: Math.min(110, avail - 4), dx: 0, top };
}
const SNEAK_TIME = 3.8;       // 逃单的从起身到走出屏幕至少这么久
const SAVE_KEY = 'stall.save.v2';
const W = 390, H = 740;   // 第六版设计尺寸：iPhone Safari 底部有地址栏时也能铺满
const SPOTS = [50, 145, 240, 335];          // 四个客人的位置（中线）；动物在左、单子卡在右
const C = { wall: '#f3ebdd', side: '#7a4a2c', below: '#6a3d24', hud: '#4b4248', ink: '#4b4248', mute: '#8a7e75', ok: '#8fa585', warn: '#cfa65f', bad: '#bf7b70', card: '#fbf8f3', cardLine: '#e4dacd' };

// 锅从小锅起步：中锅两个位置，大锅四个位置；第二口锅排在大锅后面、最贵
const SHOP = [
  { k: 'panM', name: '换中锅', desc: '锅里能放两样', price: 80 },
  { k: 'panL', name: '换大锅', desc: '锅里能放四样', price: 200, need: 'panM', needName: '中锅' },
  { k: 'warm', name: '保温位', desc: '锅边那两个盘子能放煎好的东西，不会糊', price: 100 },
  { k: 'warm2', name: '加两个盘子', desc: '保温盘从两个变四个', price: 150, need: 'warm', needText: '先买保温位' },
  { k: 'choco', name: '巧克力口味', desc: '冰淇淋多一种，客人多给点', price: 90 },
  { k: 'fastdrink', name: '快一点的饮料机', desc: '接一杯只要一半时间', price: 70 },
  { k: 'pan2', name: '第二口锅', desc: '旁边再开一口小锅，多两个位置', price: 320, need: 'panL', needName: '大锅' },
  { k: 'cat', name: '聘请猫猫员工', desc: '锅里两面煎好的东西，猫猫帮你端到空着的保温盘上。翻面和递给客人还是你来', price: 400, need: 'warm', needText: '先买保温位' },
  // 第二、三只猫：只多一双手，干的活一样；extra 的不算进「自动化要先买齐别的」
  { k: 'cat2', name: '再聘一只猫猫', desc: '第二只猫猫员工，两只一起端，锅里熟的走得更快', price: 650, need: 'cat', needText: '先聘第一只', extra: true },
  { k: 'cat3', name: '第三只猫猫', desc: '三只猫猫一起上班。猫多了，偶尔会有一只想自己做饭', price: 900, need: 'cat2', needText: '先聘第二只', extra: true },
  { k: 'auto', name: '自动化', desc: '煎蛋、肉饼、培根、香肠到点自己翻面', price: 520, needAll: true },
];
const PRICE = { egg: 3, bacon: 4, sausage: 4, drink: 3, sushi: 5 };
const SLOTS1_BY = { s: [[0, 0]], m: [[-0.5, 0.05], [0.5, -0.05]], l: [[-0.45, 0.42], [0.45, 0.42], [-0.45, -0.42], [0.45, -0.42]] }, SLOTS2 = [[-0.5, 0.26], [0.5, -0.26]];
const panSize = () => has('panL') ? 'l' : has('panM') ? 'm' : 's';

/* ---------- 读图 ---------- */
const qs = new URLSearchParams(location.search);
// 看店模式：?watch=1，或者 ?test=all&mischief=1。只在西式店；全升级、三只猫、不读不写存档，猫把活全干了，人只看
const WATCH = qs.get('shop') !== '2' && (qs.get('watch') === '1' || (qs.get('test') === 'all' && qs.get('mischief') === '1'));
const SPEED = WATCH ? Math.max(.25, Math.min(4, +qs.get('speed') || 1)) : 1;
// 两家店各一套拍好的图；当前开哪家，SP/AN/IMG 就指向哪家的
let SP = null, AN = null, IMG = {};
const SETS = {};
async function loadSet(n, json, dir) {
  const meta = await (await fetch(json)).json(), img = {};
  await Promise.all(Object.keys(meta.sprites).map(id => new Promise(res => { const im = new Image(); im.onload = res; im.onerror = res; im.src = `${dir}/${id}.png`; img[id] = im; })));
  SETS[n] = { sp: meta.sprites, an: meta.anchors, img };
}
async function loadSprites() { await loadSet(1, 'sprites.json', 'sprites'); await loadSet(2, 'sprites2.json', 'sprites2'); useSet(G.shop); }
function useSet(n) { const st = SETS[n] || SETS[1]; SP = st.sp; AN = st.an; IMG = st.img; OCC = 0; }

/* ---------- 存档 ---------- */
// 存档：钱包共用；两家店各记自己的天数和升级。老存档（只有 day/owned）算作第一家的
const SHOP_NAME = { 1: '西式早餐店', 2: SHOP2_NAME };
const UNLOCK2_PRICE = 400;
function load() {
  let s = null;
  try { if (!WATCH) { if (qs.get('reset') === '1') localStorage.removeItem(SAVE_KEY); s = JSON.parse(localStorage.getItem(SAVE_KEY) || 'null'); } } catch (e) { s = null; }
  if (!s || typeof s !== 'object') s = {};
  const shopData = d => ({ day: (d && d.day | 0) || 1, owned: d && d.owned && typeof d.owned === 'object' ? d.owned : {} });
  const s1 = s.s1 ? shopData(s.s1) : shopData(s), s2 = shopData(s.s2);
  const shop = s.shop === 2 && s.unlocked2 ? 2 : 1, cur = shop === 2 ? s2 : s1;
  // catCoat：猫猫员工的花色，存在 owned 外面；老存档没有就是深灰。catCoats 是三只猫各自的花色，第一只就是 catCoat
  return { coins: s.coins | 0, unlocked2: !!s.unlocked2, shop, s1, s2, day: cur.day, owned: cur.owned, catCoats: fixCoats(COAT_KEYS.includes(s.catCoat) ? s.catCoat : 'gray', s.catCoats) };
}
// 三只猫的花色各不相同：存档里有的照用（重复、认不得的丢掉），不够的按这个顺序补
const COAT_PREF = ['gray', 'orange', 'calico', 'tabby', 'black', 'white', 'cow'];
function fixCoats(first, arr) {
  const out = [first];
  for (const k of (Array.isArray(arr) ? arr.slice(1) : []).concat(COAT_PREF)) if (out.length < 3 && COAT_KEYS.includes(k) && !out.includes(k)) out.push(k);
  return out;
}
function save() {
  if (qs.get('test') === 'all' || WATCH) return;   // 试玩、看店不动真存档
  const cur = G.shop === 2 ? G.s2 : G.s1; cur.day = G.day; cur.owned = G.owned;
  try { localStorage.setItem(SAVE_KEY, JSON.stringify({ coins: G.coins, unlocked2: G.unlocked2, shop: G.shop, s1: G.s1, s2: G.s2, catCoat: G.catCoats[0], catCoats: G.catCoats })); } catch (e) {}
}
function switchShop(n) {
  if (n === 2 && !G.unlocked2) return;
  const cur = G.shop === 2 ? G.s2 : G.s1; cur.day = G.day; cur.owned = G.owned;
  G.shop = n; const nx = n === 2 ? G.s2 : G.s1; G.day = nx.day; G.owned = nx.owned;
  if (SETS[1]) useSet(n);
  save();
}
const G = Object.assign(load(), {
  screen: 'loading', t: 0, dayLen: +qs.get('dayLen') || DAY_LEN, closing: false, endT: 0,
  customers: [], spawnT: 1.2, nextId: 1,
  pans: [{ slots: [null, null, null, null], toss: 0 }, { slots: [null, null], toss: 0 }], autoArm: [0, 0],
  warm: [null, null], cat: null, cats: [], roll: null, mis: null, burger: [], sushi: null, ice: null, drinks: [null, null, null],
  stats: null, fx: [], clock: 0,
});
// 老代码和测试都认 G.catCoat：就是第一只猫的花色
Object.defineProperty(G, 'catCoat', { get: () => G.catCoats[0], set: v => { G.catCoats = fixCoats(v, G.catCoats.map(k => k === v ? G.catCoats[0] : k)); } });
if (qs.get('shop') === '2') { G.unlocked2 = true; G.shop = 2; G.day = G.s2.day; G.owned = G.s2.owned; }
if (qs.get('day')) G.day = Math.max(1, +qs.get('day') | 0);
// ?test=all：试玩用，把第一家店的升级全开（猫猫、自动化都在），不写存档，关掉页面就当没来过
// 带上 ?shop=2 就是第二家的升级全开（试中式店的自动化）
const TEST_ALL = qs.get('test') === 'all' || WATCH;
if (TEST_ALL && qs.get('shop') === '2') { G.owned = Object.fromEntries(SHOP2_LIST.map(u => [u.k, true])); G.s2 = { day: G.day, owned: G.owned }; }
else if (TEST_ALL) { G.shop = 1; G.owned = Object.fromEntries(SHOP.map(u => [u.k, true])); G.s1 = { day: G.day, owned: G.owned }; }
const has = k => !!G.owned[k];
// 看店：&coat=tabby,black,cow 指定三只猫的花色（可以只给一两种，不够的按默认顺序补）
if (WATCH && qs.get('coat')) { const want = qs.get('coat').split(',').map(x => x.trim()).filter(x => COAT_KEYS.includes(x)).slice(0, 3);
  if (want.length) { const rest = fixCoats(want[0]).filter(x => !want.includes(x)); G.catCoats = want.concat(rest).slice(0, 3); } }
// 保温盘：买了「加两个盘子」是四只（换一张四只盘的图和四个落点），不然还是原来那两只
const warmN = () => has('warm2') ? 4 : 2;
const warmA = () => has('warm2') && AN.warm4 ? AN.warm4 : AN.warm;
const isS2 = () => G.shop === 2;
let S2 = null;   // 第二家店的台子，等画图的小工具都定义好了再建（见文件末尾）

/* ---------- 随机、单子（第一版原样） ---------- */
const rnd = Math.random, pick = a => a[Math.floor(rnd() * a.length)], rint = (a, b) => a + Math.floor(rnd() * (b - a + 1));
function shuffle(a) { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; }
function flavors() { return ['vanilla', 'strawberry', 'matcha'].concat(has('choco') ? ['choco'] : []); }
function genItem(day) {
  const pool = ['egg', 'bacon', 'drink', 'ice', 'sushi', 'burger'];
  if (day >= 2) pool.push('sausage', 'burger');
  const t = pick(pool);
  if (t === 'burger') { const k = day <= 1 ? 0 : day === 2 ? rint(0, 1) : rint(1, 3);
    return { t, layers: ['bun', ...shuffle(['patty'].concat(shuffle(['cheese', 'lettuce', 'tomato']).slice(0, k))), 'bun'] }; }
  if (t === 'ice') { const n = day <= 1 ? 1 : day === 2 ? rint(1, 2) : rint(1, 3); const fl = flavors(), sc = [];
    for (let i = 0; i < n; i++) sc.push(pick(fl)); if (has('choco') && rnd() < .3) sc[rint(0, n - 1)] = 'choco';
    return { t, cont: pick(['cup', 'cone']), scoops: sc }; }
  if (t === 'sushi') return { t, top: pick(['salmon', 'tamago', 'shrimp']) };
  if (t === 'drink') return { t, kind: pick(['lemon', 'tea', 'soda']) };
  return { t };
}
function genOrder(day, crab) {
  if (isS2()) return S2.genOrder(day, crab);
  if (crab) return Array.from({ length: day >= 2 && rnd() < .4 ? 2 : 1 }, () => ({ t: 'egg' }));
  const maxN = day <= 1 ? 1 : day === 2 ? 2 : 3;
  let n = 1; if (maxN >= 2 && rnd() < .5) n = 2; if (maxN >= 3 && n === 2 && rnd() < .45) n = 3;
  return Array.from({ length: n }, () => genItem(day));
}
function priceOf(f) {
  if (isS2()) return S2.priceOf(f);
  if (f.t === 'burger') return 3 + (f.layers.length - 2) * 2;
  if (f.t === 'ice') return 2 + f.scoops.length * 2 + f.scoops.filter(s => s === 'choco').length;
  return PRICE[f.t] || 3;
}
function timeOf(f) {
  if (isS2()) return S2.timeOf(f);
  if (f.t === 'burger') return 12 + (f.layers.length - 2) * 4;
  if (f.t === 'ice') return 5 + f.scoops.length * 3;
  return { egg: 13, bacon: 15, sausage: 15, drink: 7, sushi: 10 }[f.t] || 10;
}
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
function matches(o, f) {
  if (isS2()) return S2.matches(o, f);
  if (o.t !== f.t) return false;
  if (o.t === 'burger') return same(o.layers, f.layers);
  if (o.t === 'ice') return o.cont === f.cont && same(o.scoops, f.scoops);
  if (o.t === 'sushi') return o.top === f.top;
  if (o.t === 'drink') return o.kind === f.kind;
  return true;
}

/* ---------- 锅 ---------- */
const sideQ = t => t < SIDE_OK ? 'raw' : t < SIDE_BURN ? 'ok' : 'burnt';
function statusOf(it) {
  if (it.kind === 'egg') { const l = labelOf(it); return l === '没熟' ? 'raw' : l === '糊了' ? 'burnt' : 'ok'; }
  const a = sideQ(it.tA), b = sideQ(it.tB);
  if (a === 'burnt' || b === 'burnt') return 'burnt';
  if (a === 'raw' || b === 'raw') return 'raw';
  return 'ok';
}
function rawWhy(it) {
  if (it.kind === 'egg') return '蛋还没熟';
  const a = sideQ(it.tA), b = sideQ(it.tB);
  if (a === 'raw' && b === 'raw') return '还生着';
  return '另一面还生，点它翻个面';
}
const faceV = t => t < SIDE_OK ? t / SIDE_OK : t < SIDE_BURN * .7 ? 1 : 1 + sstep(SIDE_BURN * .7, SIDE_BURN, t);
function nearBurn(it) { const hi = Math.max(it.tA, it.tB); return it.kind === 'egg' ? sstep(19, 24, hi) : sstep(SIDE_BURN * .72, SIDE_BURN, hi); }
const panOn = i => i === 0 || has('pan2');
const needsPan = f => isS2() ? S2.fryNeed(f) : f.t === 'egg' || f.t === 'bacon' || f.t === 'sausage' || f.t === 'burger';
const panCap = () => isS2() ? S2.busyCap() : SLOTS1_BY[panSize()].length + (has('pan2') ? 2 : 0);
const panBusy = () => G.customers.filter(c => c.state === 'wait' || c.state === 'enter').reduce((n, c) => n + c.order.filter(needsPan).length, 0);
const panA = i => i === 0 ? AN.pan1By[panSize()] : AN.pan2;
const slotA = (pi, si) => (pi === 0 ? AN.pan1By[panSize()].slots : AN.slots2)[si];
function itemXY(pi, si) {
  const it = G.pans[pi].slots[si];
  if (it && it.kind === 'egg') { const p = panA(pi); return [p.cx + it.x * p.rx, p.cy - it.y * p.ry]; }
  return slotA(pi, si).p;
}
function addToPan(kind) {
  for (let pi = 0; pi < 2; pi++) {
    if (!panOn(pi)) continue;
    const sl = G.pans[pi].slots, S = pi === 0 ? SLOTS1_BY[panSize()] : SLOTS2;
    for (let si = 0; si < sl.length; si++) if (!sl[si]) {
      sl[si] = kind === 'egg' ? Object.assign(newEgg(S[si][0], S[si][1], panA(pi).es), { kind }) : { kind, tA: 0, tB: 0, down: 'A' };
      sl[si].flip = 0; return true;
    }
  }
  return false;
}
function flipItem(it) { it.down = it.down === 'A' ? 'B' : 'A'; it.flip = .22; }

/* ---------- 客人 ---------- */
function freeSpot() {
  const used = new Set(G.customers.filter(c => c.spot != null).map(c => c.spot));
  const free = SPOTS.map((_, i) => i).filter(i => !used.has(i));
  return free.length ? pick(free) : null;
}
function newLook() { const kind = pick(Object.keys(KINDS)); return { kind, pal: pick(KINDS[kind]) }; }
function spawn(opt = {}) {
  const spot = opt.spot != null ? opt.spot : freeSpot();
  if (spot == null) return null;
  // 锅小的时候别一下来太多要用锅的单：在等的要锅的东西已经塞满锅了，新客人就点别的
  const busy = panBusy() >= panCap();
  const crab = opt.crab != null ? opt.crab : !busy && rnd() < .09;
  const thief = !crab && (opt.thief != null ? opt.thief : G.day >= 2 && rnd() < .18);
  let order = opt.order || genOrder(G.day, crab);
  if (!opt.order && !crab) for (let k = 0; k < 12 && panBusy() + order.filter(needsPan).length > panCap() + (panCap() > 1 ? 1 : 0); k++) order = genOrder(G.day, false);
  const dayK = Math.max(.72, 1 - .04 * (G.day - 1));
  const pat = (18 + order.reduce((s, f) => s + timeOf(f), 0)) * dayK * (crab ? 1.15 : 1);
  const c = { id: G.nextId++, crab, thief, look: crab ? null : newLook(), spot, x: W + 40, tx: SPOTS[spot] - 22,
    state: 'enter', order: order.slice(), full: order.slice(), pat, patMax: pat, mood: 'normal', t: 0, moodT: 0, walk: 0, vx: 0 };
  G.customers.push(c); return c;
}
// 动物只露头和肩：胸口以下藏在柜台后沿后面
// 动物露到胸口（格子第 15 行以上在柜台后沿上面）
const headTop = c => c.crab ? OCC - 11 * CL.ap * 0.85 : OCC + 2 - 14 * CL.ap;
function leave(c, how) {
  c.spot = null;
  if (how === 'angry') { c.mood = 'frown'; G.stats.ran++; fx(c.x, headTop(c) - 8, '走了', C.bad); }
  c.state = 'leave'; c.vx = how === 'happy' ? -120 : 130; c.t = 0;
}
function complete(c) {
  const base = c.full.reduce((s, f) => s + priceOf(f), 0) * (c.crab ? 1.5 : 1);
  if (c.thief) { c.state = 'eat'; c.t = 0; c.base = Math.round(base); c.mood = 'happy'; return; }
  const tip = Math.round(base * .6 * Math.max(0, c.pat / c.patMax));
  pay(c, Math.round(base), tip); c.mood = 'happy'; leave(c, 'happy');
}
function pay(c, base, tip) {
  G.coins += base + tip; G.stats.earned += base + tip; G.stats.tips += tip; G.stats.served++;
  fx(c.x, headTop(c) - 14, tip ? `+${base}  小费 ${tip}` : `+${base}`, '#7d8f6f');
}
// 拖东西给客人时认的范围：只认自己那一格，两格之间留缝
// 客人那一格：从单子卡顶到台面后沿为止，不伸进台面
function spotRect(spot) { const cx = SPOTS[spot]; return { x: cx - 46, y: CL.top - 4, w: 92, h: AN.backEdgeY - CL.top + 4 }; }
// life：飘多久（长句子给久一点才读得完）；长句子按字数往里收，别出屏幕
function fx(x, y, text, col = C.ink, life = 1.3) { const hw = Math.max(44, text.length * 6.5 + 8); G.fx.push({ x: Math.max(hw, Math.min(W - hw, x)), y, text, col, t: 0, life }); }

/* ---------- 一天 ---------- */
function startDay() {
  if (WATCHER) WATCHER.reset();
  G.t = 0; G.closing = false; G.endT = 0; G.customers = []; G.spawnT = 1.2; G.fx = []; clearPointers();
  G.pans[0].slots = SLOTS1_BY[panSize()].map(() => null); G.pans[1].slots = [null, null];
  G.pans.forEach(p => { p.toss = 0; }); G.warm = Array(warmN()).fill(null); G.autoArm = [0, 0];
  // 每只猫各占一个站位、各自的花色；G.cat 是第一只（老代码和测试认它）
  G.cats = Array.from({ length: catN() }, (_, i) => ({ job: null, cd: 0, t: i * 1.1, post: CAT_POSTS[i], coat: G.catCoats[i] }));
  G.cat = G.cats[0] || { job: null, cd: 0, t: 0, post: CAT_POSTS[0], coat: G.catCoats[0] }; G.roll = null; planMischief();
  G.burger = []; G.sushi = null; G.ice = null; G.drinks = [null, null, null];
  G.stats = { earned: 0, tips: 0, ran: 0, trashed: 0, served: 0, caught: 0, catLost: 0 };
  if (S2) S2.reset();
  G.screen = 'play'; hidePanel();
}
function endDay() { clearPointers(); G.screen = 'summary'; G.day += 1; save(); if (WATCHER) return WATCHER.dayEnded(); showSummary(); }
const spawnGap = () => isS2() ? S2.spawnGap() : G.day <= 1 ? (panSize() === 's' ? 9.5 : 8.5) : G.day === 2 ? 7 : Math.max(4.6, 7 - .4 * (G.day - 2));

function update(dt) {
  G.clock += dt;
  for (const f of G.fx) f.t += dt;
  G.fx = G.fx.filter(f => f.t < f.life);
  if (G.screen !== 'play') { if (G.drags.size) clearPointers(); if (WATCHER) WATCHER.idle(dt); return; }
  G.t += dt;
  if (!G.closing && G.t >= G.dayLen) { G.closing = true; fx(W / 2, 90, '收摊了，做完这几单', C.mute); }
  if (!G.closing) { G.spawnT -= dt; if (G.spawnT <= 0) G.spawnT = spawn() ? spawnGap() * (.75 + rnd() * .5) : 1; }
  if (G.closing && !G.customers.length) { G.endT += dt; if (G.endT > 1.2) endDay(); }
  if (isS2()) S2.update(dt);
  else { autoFlip(dt); if (WATCHER) WATCHER.step(dt); else catStep(dt); rollStep(dt); }
  if (!isS2()) G.pans.forEach((p, pi) => {
    if (!panOn(pi)) return;
    p.toss = Math.max(0, p.toss - dt);
    for (const it of p.slots) if (it && !it.held) { if (it.down === 'A') it.tA += dt * COOK_SPEED; else it.tB += dt * COOK_SPEED; it.flip = Math.max(0, it.flip - dt); }
  });
  const ft = has('fastdrink') ? FILL_TIME / 2 : FILL_TIME;
  for (const d of G.drinks) if (d && d.fill < 1) d.fill = Math.min(1, d.fill + dt / ft);
  const presser = [...G.drags.values()].find(d => d.pressing);
  if (presser && G.sushi && !G.sushi.done) { G.sushi.press += dt / PRESS_TIME; if (G.sushi.press >= 1) { G.sushi.done = true; G.sushi.squish = .18; presser.pressing = false; } }
  if (G.sushi && G.sushi.squish) G.sushi.squish = Math.max(0, G.sushi.squish - dt);
  for (const c of G.customers) {
    c.t += dt; c.moodT -= dt;
    if (c.state === 'enter') {
      const d = c.tx - c.x, sp = c.crab ? 110 : 140;
      if (Math.abs(d) < sp * dt) { c.x = c.tx; c.state = 'wait'; c.t = 0; } else { c.x += Math.sign(d) * sp * dt; c.walk += dt; }
    } else if (c.state === 'wait') {
      c.pat -= dt;
      const f = c.pat / c.patMax;
      if (c.moodT <= 0) {
        if (f < .3) c.mood = 'frown';
        else if (c.thief && rnd() < .35) { c.mood = rnd() < .5 ? 'shiftyL' : 'shiftyR'; c.moodT = .9; continue; }
        else if (rnd() < .25) { c.mood = 'blink'; c.moodT = .14; continue; }
        else c.mood = 'normal';
        c.moodT = 1 + rnd() * 2;
      }
      if (c.pat <= 0 && !c.grab) leave(c, 'angry');
    } else if (c.state === 'eat') {
      if (c.t > .9) {
        c.state = 'sneak'; c.spot = null; c.t = 0;
        // 往远的那头溜：从哪个位置起身都要穿过大半个柜台，来得及点
        const toRight = c.x < W / 2; c.mood = toRight ? 'shiftyR' : 'shiftyL';
        const edge = toRight ? W + 36 : -36; c.vx = (edge - c.x) / SNEAK_TIME;
      }
    } else if (c.state === 'sneak' || c.state === 'leave') {
      c.x += c.vx * dt; c.walk += dt;
      if (c.x < -44 || c.x > W + 44) {
        if (c.state === 'sneak') { G.stats.ran++; fx(c.vx < 0 ? 50 : W - 50, 150, '溜了', C.bad); }
        c.gone = true;
      }
    } else if (c.state === 'caught') { if (c.t > .6) leave(c, 'quiet'); }
  }
  G.customers = G.customers.filter(c => !c.gone);
}

/* ---------- 画：拼图块 ---------- */
// 一样东西 = 若干张图，每张给出设计坐标里左上角和缩放
function part(id, ax, ay, s = 1) { const m = SP[id]; return m ? { id, x: ax - m.ax * s, y: ay - m.ay * s, w: m.w * s, h: m.h * s } : null; }
// spread 给单子卡用：每层之间拉开一点，从上往下看也分得清是哪几层、什么顺序
function burgerParts(layers, px = AN.burger.p[0], py = AN.burger.p[1], spread = 0, stagger = 0) {
  const out = []; let cum = 0;
  layers.forEach((k, i) => {
    const key = k === 'bun' ? (i === 0 ? 'bunB' : 'bunT') : k;
    out.push(part('L_' + key, px + (i ? (i % 2 ? -stagger : stagger) : 0), py - cum * AN.burger.sy));
    cum += AN.layerH[key] * .95 + spread;
  });
  return out;
}
function iceParts(cont, scoops, px = AN.ice.p[0], py = AN.ice.p[1]) {
  const out = [part('ice_' + cont, px, py)];
  const top = AN.ice.contTop[cont];
  scoops.forEach((f, i) => out.push(part('scoop_' + f, px, py - (top - 0.06 + i * 0.36) * AN.ice.sy)));
  return out;
}
function sushiId(s) { return s.top ? `sushi_${s.top}_${s.done ? 1 : 0}` : 'sushi_loose'; }
function foodParts(f) {
  if (f.t === 'burger') return burgerParts(f.layers, undefined, undefined, 0.32);
  if (f.t === 'ice') return iceParts(f.cont, f.scoops);
  if (f.t === 'sushi') return [part(f.s ? sushiId(f.s) : `sushi_${f.top}_1`, ...AN.sushi.p)];
  if (f.t === 'drink') return [part('cup_' + f.kind, ...AN.cups[0].p)];
  if (f.t === 'egg') return [part('egg_icon', ...AN.pan1By.l.ctr)];
  return [part(f.t + '_1', ...AN.pan1By.l.ctr)];
}
const bboxOf = ps => { let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9; for (const p of ps) { x0 = Math.min(x0, p.x); y0 = Math.min(y0, p.y); x1 = Math.max(x1, p.x + p.w); y1 = Math.max(y1, p.y + p.h); } return { x: x0, y: y0, w: x1 - x0, h: y1 - y0 }; };
function drawParts(c, ps, alpha = 1) { if (alpha <= 0) return; c.globalAlpha = alpha; for (const p of ps) if (p && IMG[p.id]) c.drawImage(IMG[p.id], p.x, p.y, p.w, p.h); c.globalAlpha = 1; }
// 把一组图块缩放后画到以 (cx,cy) 为中心、最多 mw×mh 的格子里
function drawFit(c, ps, cx, cy, mw, mh) {
  ps = ps.filter(Boolean); const b = bboxOf(ps), k = Math.min(mw / b.w, mh / b.h, 1.4);
  c.save(); c.translate(cx - b.w * k / 2, cy - b.h * k / 2); c.scale(k, k); c.translate(-b.x, -b.y); drawParts(c, ps); c.restore();
  return b.h * k;
}

/* ---------- 画 ---------- */
const cv = document.getElementById('cv'), ctx = cv.getContext('2d');
let VW = 0, VH = 0, dpr = 1, S = 1, OX = 0, OY = 0;
// 量一下刘海和底部横条（safe-area），整张台面贴着底部放，宽度尽量占满；多出来的高度在最上面，是墙
const safeProbe = document.createElement('div');
safeProbe.style.cssText = 'position:fixed;left:0;top:0;width:0;height:0;visibility:hidden;pointer-events:none;padding:env(safe-area-inset-top) 0 env(safe-area-inset-bottom) 0';
document.body.appendChild(safeProbe);
let SAFE_T = 0, SAFE_B = 0;
function resize() {
  VW = innerWidth; VH = innerHeight; dpr = Math.min(2, devicePixelRatio || 1);
  cv.width = Math.round(VW * dpr); cv.height = Math.round(VH * dpr);
  const cs = getComputedStyle(safeProbe); SAFE_T = parseFloat(cs.paddingTop) || 0; SAFE_B = parseFloat(cs.paddingBottom) || 0;
  S = Math.min(VW / W, (VH - SAFE_T - SAFE_B) / H); OX = (VW - W * S) / 2; OY = VH - SAFE_B - H * S;
}
// 每种蛋的大小一个渲染器（锅越小，蛋相对锅越大）
const panGLs = new Map(); const panGL = es => { if (!panGLs.has(es)) panGLs.set(es, new PanGL(es)); return panGLs.get(es); };
function draw() {
  const c = ctx;
  c.setTransform(dpr, 0, 0, dpr, 0, 0);
  c.fillStyle = C.wall; c.fillRect(0, 0, VW, VH);
  if (!SP) return;
  // 台面以下整宽铺木色（窄屏左右多出来的边也铺上），最底下 safe-area 那条接着搁板的颜色
  c.fillStyle = C.side; c.fillRect(0, OY + (SP.counter.y + 2) * S, VW, VH);
  c.fillStyle = C.below; c.fillRect(0, OY + (SP.counter.y + SP.counter.h - 2) * S, VW, VH);
  c.setTransform(dpr * S, 0, 0, dpr * S, dpr * OX, dpr * OY);
  c.imageSmoothingEnabled = true; c.textBaseline = 'middle';
  custLayout();
  drawCustomers(c);
  // 后排（炉子、锅、锅边浅盘）连同锅里的东西先画，再画前面的台子
  if (isS2()) { S2.drawStatic(c, 'back'); S2.drawDynamic(c, 'back'); S2.drawStatic(c, 'front'); S2.drawDynamic(c, 'front'); }
  else { drawStatic(c, 0, BACK_N); drawDynamic(c, 'back');
    drawStatic(c, BACK_N); drawCat(c); drawDynamic(c, 'front'); drawCatFood(c); if (WATCHER) WATCHER.draw(c); drawRoll(c); }
  drawCards(c);
  if (G.screen === 'play' || G.screen === 'title' || (WATCHER && G.screen === 'summary')) drawHud(c);
  if (WATCHER) WATCHER.drawNote(c, (SAFE_T - OY) / S + 22);
  drawFx(c);
  for (const d of movedDrags()) drawHeld(c, d);
  if (HIT_DEBUG) drawHits(c, hitRegions());
}
/* ---------- 调试：?hit=1 把每个能点、能拖、能放的范围画出来（默认关） ---------- */
// 每一项：n 名字，k 种类（tap 按下就生效 / drag 按住能拖起来 / info 只弹字 / drop 拖着东西松手的落点，按手指位置画），
// 形状 r 矩形 或 c 中心 + rx ry 椭圆；o 是判定先后（小的先判，重叠时它赢）
const HIT_DEBUG = qs.get('hit') === '1';
const HIT_COL = { tap: '40,110,230', drag: '30,160,80', info: '150,150,150', drop: '220,60,50' };
function drawHits(c, list) {
  c.save(); c.lineWidth = 1; c.font = '7px "PingFang SC","Noto Sans CJK SC",sans-serif'; c.textAlign = 'left'; c.textBaseline = 'top';
  list.forEach((h, i) => { const col = HIT_COL[h.k]; c.fillStyle = `rgba(${col},${h.k === 'drop' ? .08 : .16})`; c.strokeStyle = `rgba(${col},.85)`;
    c.setLineDash(h.k === 'drop' ? [3, 2] : []); c.beginPath();
    if (h.seg) { const [x0, y0, x1, y1] = h.seg, a = Math.atan2(y1 - y0, x1 - x0); c.arc(x0, y0, h.w, a + Math.PI / 2, a + Math.PI * 1.5); c.arc(x1, y1, h.w, a - Math.PI / 2, a + Math.PI / 2); c.closePath(); }
    else if (h.r) c.rect(h.r.x, h.r.y, h.r.w, h.r.h); else c.ellipse(h.c[0], h.c[1], h.rx, h.ry, 0, 0, 7);
    c.fill(); c.stroke();
    const lx = h.seg ? Math.min(h.seg[0], h.seg[2]) : h.r ? h.r.x + 1 : h.c[0] - h.rx + 1, ly = h.seg ? Math.min(h.seg[1], h.seg[3]) - 4 : h.r ? h.r.y + 1 : h.c[1] - 4;
    const t = `${h.o ?? i}${h.n}`; c.fillStyle = 'rgba(255,255,255,.75)'; c.fillRect(lx, ly, c.measureText(t).width + 2, 8); c.fillStyle = `rgb(${col})`; c.fillText(t, lx + 1, ly);
  });
  c.restore();
}
const R_ = (n, k, r) => ({ n, k, r }), E_ = (n, k, cx, cy, rx, ry) => ({ n, k, c: [cx, cy], rx, ry: ry ?? rx });
const sh24 = r => r && ({ x: r.x, y: r.y + 24, w: r.w, h: r.h });   // 落点按「东西画在手指上方 24」算，换成手指位置
function dropRegions() {
  const out = [], T = trashBody();
  out.push(R_('扔:垃圾桶', 'drop', T), R_('扔:垃圾桶', 'drop', sh24(T)));
  if (isS2()) out.push(...S2.dropRegions());
  for (const c of G.customers) if ((c.state === 'wait' || c.state === 'enter') && c.spot != null) { const r = sh24(spotRect(c.spot)); r.h = Math.min(r.h, AN.backEdgeY - r.y); out.push(R_('递:客人' + c.spot, 'drop', r)); }
  if (!isS2()) { out.push(R_('放:肉饼进汉堡', 'drop', SP.burgerBoard), R_('放:肉饼进汉堡', 'drop', sh24(SP.burgerBoard)));
    if (has('warm')) warmA().forEach((w, i) => { const a = w.p, R = WARM_DROP(); out.push(E_('放:保温位' + i, 'drop', a[0], a[1], R), E_('放:保温位' + i, 'drop', a[0], a[1] + 24, R)); }); }
  return out;
}
// 范围图：和 down() 用的是同一张单子
function hitRegions() {
  const L = catchTargets().concat(curTargets()).map((t, o) => Object.assign({}, t, { o }));
  return L.concat(dropRegions());
}
// 从远到近画：后排的炉子和锅先画，中排的饮料机、冰淇淋柜压在它们前面
const STATIC = ['STOVE', 'PAN1', 'PAN2', 'ARMS', 'WARM', 'drinkMachine', 'iceCase', 'tub_vanilla', 'tub_strawberry', 'tub_matcha', 'TUB4', 'holder_cup', 'holder_cone', 'iceStand',
  'burgerBoard', 'sushiBoard', 'dish_bun', 'dish_cheese', 'dish_lettuce', 'dish_tomato',
  'dish_rice', 'dish_salmon', 'dish_tamago', 'dish_shrimp', 'bin_egg', 'bin_bacon', 'bin_sausage', 'bin_patty', 'trash'];
// 画一张台面上的图，带一圈柔的暖色光（画在图底下，不挡东西本身）、绕底边中点轻轻晃 ang
function spGlow(c, id, glow = 0, ang = 0) {
  const m = SP[id], im = IMG[id]; if (!m || !im) return;
  if (glow > 0) { const k = c.getTransform().a, far = 4000; c.save(); c.shadowColor = `rgba(255,176,82,${glow})`; c.shadowBlur = (8 + 8 * glow) * k; c.shadowOffsetX = far * k;
    for (let i = 0; i < 2; i++) c.drawImage(im, m.x - far, m.y, m.w, m.h); c.restore(); }
  if (!ang) return c.drawImage(im, m.x, m.y, m.w, m.h);
  c.save(); c.translate(m.x + m.w / 2, m.y + m.h); c.rotate(ang); c.drawImage(im, -m.w / 2, -m.h, m.w, m.h); c.restore();
}
// 画一张带铰链（ax, ay）的图，绕铰链转 ang
function spRot(c, id, ang = 0, dy = 0) { const m = SP[id]; if (!m || !IMG[id]) return; c.save(); c.translate(m.x + m.ax, m.y + m.ay + dy); c.rotate(ang); c.drawImage(IMG[id], -m.ax, -m.ay, m.w, m.h); c.restore(); }
// 自动化：锅沿上的翻铲臂，翻面时朝锅心压下去再抬起来
const ARM_T = 0.45;
function drawArms(c) {
  if (!has('auto')) return;
  [['auto_arm1', 0], ['auto_arm2', 1]].forEach(([id, pi]) => {
    if (!panOn(pi) || !SP[id]) return;
    const m = SP[id], p = panA(pi), dir = p.cx < m.x + m.ax ? -1 : 1, t = G.autoArm[pi];
    spRot(c, id, t > 0 ? dir * Math.sin(Math.PI * (1 - t / ARM_T)) * 1.0 : 0);
  });
}
// 到点自己翻：煎蛋、肉饼、培根、香肠，只翻一次（贴锅那面熟了、另一面还没碰过锅）
const AUTO_FLIP = { egg: 5, patty: SIDE_OK, bacon: SIDE_OK, sausage: SIDE_OK };   // 培根、香肠也到点翻（玩的人问的：自动化了为什么它俩还得手翻）
function autoFlip(dt) {
  G.autoArm = G.autoArm.map(t => Math.max(0, t - dt));
  if (!has('auto')) return;
  G.pans.forEach((p, pi) => { if (!panOn(pi)) return;
    for (const it of p.slots) if (it && !it.held && AUTO_FLIP[it.kind] && it.down === 'A' && it.tB === 0 && it.tA >= AUTO_FLIP[it.kind] && G.autoArm[pi] === 0) { flipItem(it); G.autoArm[pi] = ARM_T; } });
}
function sp(c, id) { const m = SP[id]; if (m && IMG[id]) c.drawImage(IMG[id], m.x, m.y, m.w, m.h); }

/* ---------- 猫猫员工（cat）：只干一件事，锅里两面都熟了的东西端到空的保温盘上 ---------- */
// 站在饮料机和冰淇淋柜中间那条缝里、灶台正前方；x 是身子中线，foot 是脚底，ap 是一格多大
const CAT = { x: 173, foot: 399, ap: 2.25 };
// 三只猫各站一处，都是没有能点的东西的空地：第一只原位；第二只在同一条缝的下半截；第三只蹲在前排台子和底下料盒之间那条木沿上
const CAT_POSTS = [{ x: CAT.x, foot: CAT.foot }, { x: 177, foot: 462 }, { x: 196, foot: 611 }];
const catN = () => has('cat') ? has('cat2') ? has('cat3') ? 3 : 2 : 1 : 0;
const CAT_REACH = 0.22, CAT_FLY = 0.55, CAT_BACK = 0.2, CAT_REST = 0.6;   // 伸爪、飞过去、收回来，端完歇一下
const WARM_DROP = () => has('warm2') ? 22 : 30;
// 猫正往哪几只盘里端（还没落下）：那几只盘先给它们留着
const catPlates = () => new Set(G.cats.filter(k => k.job && !k.job.landed).map(k => k.job.plate));
function catStep(dt) {
  for (const k of G.cats) catStep1(k, dt);
}
function catStep1(k, dt) {
  k.t += dt;
  if (!has('cat') || !has('warm') || (G.roll && G.roll.k === k)) return;   // 卷成寿司的那只不干活
  const j = k.job;
  if (j) {
    j.t += dt;
    if (!j.landed && j.t >= CAT_REACH + CAT_FLY) { G.warm[j.plate] = j.it; j.it.flip = 0; j.landed = true; }
    if (j.t >= CAT_REACH + CAT_FLY + CAT_BACK) { k.job = null; k.cd = CAT_REST; }
    return;
  }
  k.cd = Math.max(0, k.cd - dt); if (k.cd > 0) return;
  const res = catPlates();
  let plate = -1; for (let i = 0; i < warmN(); i++) if (!G.warm[i] && !res.has(i)) { plate = i; break; }
  if (plate < 0) return;
  // 手指按着的（哪怕还没拖动）不碰；糊了、没熟的不碰；挑熟得最久的那样先端
  const touched = new Set([...G.drags.values()].filter(d => d.src.type === 'pan').map(d => d.src.pi + '/' + d.src.si));
  let best = null;
  G.pans.forEach((p, pi) => { if (!panOn(pi)) return;
    p.slots.forEach((it, si) => { if (!it || it.held || touched.has(pi + '/' + si) || statusOf(it) !== 'ok') return;
      const heat = it.tA + it.tB; if (!best || heat > best.heat) best = { it, pi, si, heat }; }); });
  if (!best) return;
  const { it, pi, si } = best, [x, y] = itemXY(pi, si), a = slotA(pi, si), s0 = a.sx / AN.panRef.sx * (panA(pi).k || 1);
  G.pans[pi].slots[si] = null;   // 从这一刻起它在猫手里：锅里没了，点不到，也不再煎
  k.job = { it, plate, t: 0, from: [x, y, s0], dir: x < k.post.x ? 'L' : 'R', landed: false };
}
// 一只员工猫：脚底中点在 (x, foot)，ang 绕脚底转
function drawStaffCat(c, coat, x, foot, pose = 'idle', blink = false, ang = 0, shadow = true) {
  const ap = CAT.ap, w = STAFF.w * ap, h = STAFF.h * ap;
  if (shadow) { c.fillStyle = 'rgba(40,28,20,.18)'; c.beginPath(); c.ellipse(x, foot - 1, w * .32, 3, 0, 0, 7); c.fill(); }
  c.save(); c.translate(Math.round(x), Math.round(foot)); if (ang) c.rotate(ang);
  c.imageSmoothingEnabled = false; c.drawImage(staffCatSprite(pose, blink, coat), -Math.round(w / 2), -h, w, h); c.restore();
  c.imageSmoothingEnabled = true;
}
function drawCat(c) {
  if (!has('cat')) return;
  const full = G.warm.slice(0, warmN()).every(Boolean);
  for (const k of G.cats) {
    if (G.roll && G.roll.k === k) continue;   // 跑去寿司板上了，画在 drawRoll 里
    if (k.arrive) { const [ax, af] = WATCHER.arrivePos(k); drawStaffCat(c, k.coat, ax, af); continue; }   // 看店：补来的猫还在跳回站位的路上
    const j = k.job;
    let pose = 'idle', dx = 0, dy = 0;
    if (j && j.w) ({ pose, dx, dy } = WATCHER.pose(k));
    else if (j && j.t < CAT_REACH) { pose = j.dir === 'L' ? 'reachL' : 'reachR'; dy = -2; dx = j.dir === 'L' ? -1 : 1; }
    else if (j && j.t < CAT_REACH + CAT_FLY) { pose = 'reachR'; dy = -1; dx = 1; }
    else if (!j && full) pose = 'shrug';
    const blink = !j && k.t % 3.4 > 3.25;
    c.fillStyle = 'rgba(40,28,20,.18)'; c.beginPath(); c.ellipse(k.post.x, k.post.foot - 1, STAFF.w * CAT.ap * .32, 3, 0, 0, 7); c.fill();
    drawStaffCat(c, k.coat, k.post.x + dx, k.post.foot + dy, pose, blink, 0, false);
  }
}
// 端着的那一样：先在锅里被拎起来一点，再沿一道小弧线落到盘上，边飞边从锅里的大小变成盘上的大小
function drawCatFood(c) {
  if (!has('cat')) return;
  for (const k of G.cats) {
    const j = k.job; if (!j || j.landed || j.w) continue;
    const a = warmA()[j.plate], [x0, y0, s0] = j.from, s1 = a.sx / AN.panRef.sx, lift = 5;
    // ground：不算弧线时它在台面上的位置，影子落在这儿
    let x = x0, ground = y0, y = y0 - lift * sstep(0, CAT_REACH, j.t), s = s0;
    if (j.t >= CAT_REACH) {
      const u = Math.min(1, (j.t - CAT_REACH) / CAT_FLY), e = sstep(0, 1, u);
      x = x0 + (a.p[0] - x0) * e; ground = y0 + (a.p[1] - y0) * e; y = ground - lift * (1 - e) - 24 * Math.sin(Math.PI * u); s = s0 + (s1 - s0) * e;
    }
    c.fillStyle = 'rgba(60,45,35,.12)'; c.beginPath(); c.ellipse(x + 2, ground + 8 * s, 16 * s, 4 * s, 0, 0, 7); c.fill();
    drawPanLoose(c, j.it, x, y, s);
  }
}

/* ---------- 捣乱咪：一只猫跳上寿司板，把自己卷成寿司。连点救它；没救回来，客人当寿司买走了 ---------- */
// 一天最多一回、三成的天会有；带 ?test=（测试、试玩）不来，除非 &mischief=1：每天开摊 1.5 秒就来（演示和测试用）
const MIS_CHANCE = 0.3, MIS_FORCE = qs.get('mischief') === '1';
const ROLL_TIME = 9, ROLL_TAPS = 5;   // 卷好以后九秒内连点五下
const HOP_T = 0.55, WRAP_T = 0.6, POP_T = 0.8, HOME_T = 0.5, TAKE_T = 0.7;   // 跳上去、卷起来、蹦出来抖毛、跳回去、被拿走飞过去
const ROLL_AT = () => [AN.sushi.p[0], AN.sushi.p[1] - 10];   // 卷的切口圆心
const ROLL_FOOT = () => AN.sushi.p[1] + 8;                   // 猫站在板上时脚底
function planMischief() {
  G.mis = null;
  if (isS2() || !G.cats.length) return;
  if (MIS_FORCE) G.mis = { at: 1.5 };
  else if (WATCH) G.mis = { at: G.dayLen * (.25 + .4 * rnd()) };   // 看店：每天来一回，在一天的 25%–65% 之间
  else if (!qs.has('test') && rnd() < MIS_CHANCE) G.mis = { at: G.dayLen * (.2 + .5 * rnd()) };
}
// 板子被猫占着（跳过去的路上也算），饭和料都放不上去
const boardCat = () => !!G.roll && G.roll.ph !== 'home';
function rollStep(dt) {
  const m = G.mis;
  if (m && !G.roll) {
    if (G.closing) G.mis = null;
    // 板上正在做寿司就等它做完；手上端着东西的猫不走，挑一只闲着的
    else if (G.t >= m.at && !G.sushi) { const idle = G.cats.filter(k => !k.job && !k.arrive);
      if (idle.length) { G.mis = null; G.roll = { k: pick(idle), ph: 'hop', t: 0, taps: 0, wig: 0, left: ROLL_TIME }; } }
  }
  const r = G.roll; if (!r) return;
  const next = ph => { r.ph = ph; r.t = 0; };
  r.t += dt; r.wig = Math.max(0, r.wig - dt);
  if (r.ph === 'hop' && r.t >= HOP_T) next('wrap');
  else if (r.ph === 'wrap' && r.t >= WRAP_T) { next('rolled'); fx(ROLL_AT()[0], ROLL_AT()[1] - 46, '有只猫想做饭，把自己卷进去了', C.ink, 2.2); }
  else if (r.ph === 'rolled') {
    r.left = Math.max(0, r.left - dt);
    // 时间到了还得有客人在等才拿得走；一个客人都没有就先卷着，收摊时它自己回去
    if (!r.left) { const c = pickTaker(); if (c) { c.grab = true; c.pat = Math.max(c.pat, 2); r.c = c; next('taken'); } }
  }
  else if (r.ph === 'pop' && r.t >= POP_T) next('home');
  else if (r.ph === 'home' && r.t >= HOME_T) { r.k.cd = CAT_REST; G.roll = null; }
  else if (r.ph === 'taken' && r.t >= TAKE_T) catTaken(r);
}
function rollTap() {
  const r = G.roll; if (!r || (r.ph !== 'wrap' && r.ph !== 'rolled')) return;
  r.taps++; r.wig = .24;
  if (r.taps >= ROLL_TAPS) { r.ph = 'pop'; r.t = 0; fx(ROLL_AT()[0], ROLL_AT()[1] - 46, '救出来了', '#7d8f6f'); }
}
// 谁来拿：点了寿司的先，再是老实客人，螃蟹和想逃单的排后面
function pickTaker() {
  const L = G.customers.filter(c => c.state === 'wait' && c.spot != null && !c.grab);
  const score = c => (c.order.some(o => o.t === 'sushi') ? 4 : 0) + (c.thief ? 0 : 2) + (c.crab ? 0 : 1);
  return L.sort((a, b) => score(b) - score(a))[0] || null;
}
// 客人高高兴兴付了一份寿司钱，抱着猫走了；店里少一只猫（存档在收摊时一起存，和当天挣的钱一样）
function catTaken(r) {
  const c = r.c, k = r.k; G.roll = null; c.grab = false;
  const i = c.order.findIndex(o => o.t === 'sushi'); if (i >= 0) c.order.splice(i, 1);
  pay(c, PRICE.sushi, 0);
  fx(c.x, headTop(c) - 40, '拿寿司的价钱买到一只猫🤤', '#7d8f6f', 2.8);
  fx(c.x, headTop(c) - 64, '我也有小猫咪养了', '#7d8f6f', 2.8);
  c.mood = 'happy'; c.carry = k.coat; leave(c, 'happy');
  fx(ROLL_AT()[0], ROLL_AT()[1] - 30, '少了一只猫助理', C.bad, 2.4);
  G.stats.catLost++;
  G.cats = G.cats.filter(o => o !== k);
  G.cat = G.cats[0] || { job: null, cd: 0, t: 0, post: CAT_POSTS[0], coat: G.catCoats[0] };
  delete G.owned[has('cat3') ? 'cat3' : has('cat2') ? 'cat2' : 'cat'];   // 少的是最后聘的那一档，小店里那一档又能买了
  // 留下的猫花色不变；被带走的那只的花色排到后面，再聘回来还是它
  const rest = G.cats.map(o => o.coat), order = rest.concat(G.catCoats.filter(x => !rest.includes(x)));
  G.catCoats = fixCoats(order[0], order);
}
// 猫卷：切口圆心在 (x, y)；绕卷底转 ang
function drawRollAt(c, coat, x, y, ap, open, ang = 0, blink = false) {
  const im = catRollSprite(coat, open, blink), by = y + 8.6 * ap;
  c.fillStyle = 'rgba(40,28,20,.18)'; c.beginPath(); c.ellipse(x, by, 9 * ap, 2.2 * ap, 0, 0, 7); c.fill();
  c.save(); c.translate(x, by); if (ang) c.rotate(ang); c.imageSmoothingEnabled = false;
  c.drawImage(im, Math.round(-ROLL.cx * ap), Math.round(-ROLL.cy * ap - 8.6 * ap), ROLL.w * ap, ROLL.h * ap);
  c.restore(); c.imageSmoothingEnabled = true;
}
function drawRoll(c) {
  const r = G.roll; if (!r) return;
  const [rx, ry] = ROLL_AT(), land = ROLL_FOOT(), post = r.k.post, coat = r.k.coat, ap = CAT.ap;
  const arc = (u, x0, f0, x1, f1, hgt) => { const e = sstep(0, 1, u); return [x0 + (x1 - x0) * e, f0 + (f1 - f0) * e - hgt * Math.sin(Math.PI * u)]; };
  if (r.ph === 'hop' || r.ph === 'home') {
    const u = Math.min(1, r.t / (r.ph === 'hop' ? HOP_T : HOME_T));
    const [x, f] = r.ph === 'hop' ? arc(u, post.x, post.foot, rx, land, 46) : arc(u, rx, land, post.x, post.foot, 46);
    if (r.ph === 'home') drawNori(c, rx, land, 1 - u);
    drawStaffCat(c, coat, x, f, 'idle', false, 0, false);
    return;
  }
  if (r.ph === 'pop') {
    // 蹦出来，落回板上抖一抖毛，揭开的海苔还平铺在板上
    const u = r.t / POP_T, jump = u < .45 ? 26 * Math.sin(Math.PI * u / .45) : 0, shake = u >= .45 ? Math.sin(u * 40) * .22 * (1 - u) : 0;
    drawNori(c, rx, land, 1);
    drawStaffCat(c, coat, rx, land - jump, u < .45 ? 'shrug' : 'idle', u >= .45, shake);
    return;
  }
  if (r.ph === 'taken') {
    const c0 = r.c, u = Math.min(1, r.t / TAKE_T), tx = c0.x + CL.dx, ty = OCC - 16, e = sstep(0, 1, u);
    drawRollAt(c, coat, rx + (tx - rx) * e, ry + (ty - ry) * e - 60 * Math.sin(Math.PI * u), ap + (1.5 - ap) * e, r.taps / ROLL_TAPS, Math.sin(u * 9) * .15);
    return;
  }
  // wrap：边卷边合上；rolled：点一下揭开一截、晃一下，平时自己也扭两下
  const open = r.ph === 'wrap' ? Math.max(1 - r.t / WRAP_T, r.taps / ROLL_TAPS) : r.taps / ROLL_TAPS;
  const wig = r.wig > 0 ? Math.sin((1 - r.wig / .24) * Math.PI * 2) * .2 : (G.clock % 1.7 < .3 ? Math.sin(G.clock % 1.7 / .3 * Math.PI * 2) * .06 : 0);
  drawRollAt(c, coat, rx, ry, ap, open, wig, G.clock % 2.6 > 2.45);
  if (r.ph === 'rolled') {
    // 倒计时：卷外面一圈细弧，和捏寿司那圈一样的位置，剩得越少越短、快没了变红；没了还没客人就一闪一闪
    const f = r.left / ROLL_TIME, rxE = AN.sushi.sx * .72, ryE = AN.sushi.sx * .5;
    c.lineWidth = 2.5; c.lineCap = 'round';
    c.strokeStyle = 'rgba(75,66,72,.15)'; c.beginPath(); c.ellipse(rx, ry, rxE, ryE, 0, 0, 7); c.stroke();
    if (f > 0) { c.strokeStyle = f > .4 ? C.warn : C.bad; c.beginPath(); c.ellipse(rx, ry, rxE, ryE, 0, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * f); c.stroke(); }
    else { c.globalAlpha = .4 + .4 * Math.sin(G.clock * 8); c.strokeStyle = C.bad; c.beginPath(); c.ellipse(rx, ry, rxE, ryE, 0, 0, 7); c.stroke(); c.globalAlpha = 1; }
  }
  // 字垫一块浅底（深色板子上看得清），和飘字一个样子
  const tx = `连点救猫 ${r.taps}/${ROLL_TAPS}`, ty = ry + 8.6 * ap + 14;
  c.font = '12px -apple-system,"PingFang SC","Noto Sans CJK SC","Microsoft YaHei",sans-serif'; const tw = c.measureText(tx).width;
  c.fillStyle = 'rgba(255,253,249,.92)'; rr(c, rx - tw / 2 - 6, ty - 9, tw + 12, 18, 9); c.fill();
  label(c, tx, rx, ty, 12, C.ink);
}
// 揭开的那张海苔平铺在板上，上面沾着饭；k 是不透明度（猫跳回去时慢慢收走）
function drawNori(c, x, y, k) {
  if (k <= 0) return; c.globalAlpha = k;
  c.fillStyle = '#2e3a2c'; rr(c, x - 28, y - 7, 56, 10, 3); c.fill();
  c.fillStyle = '#fbf8ef'; rr(c, x - 22, y - 9, 40, 6, 3); c.fill();
  c.globalAlpha = 1;
}
const BACK_N = 5;   // STATIC 里前五个是后排
function drawStatic(c, from = 0, to = STATIC.length) {
  if (from === 0) sp(c, 'counter');
  for (let id of STATIC.slice(from, to)) {
    if (id === 'TUB4') id = has('choco') ? 'tub_choco' : 'tub_empty';
    if (id === 'PAN1') id = 'pan1_' + panSize();
    if (id === 'STOVE') id = 'stove_' + panSize();
    if (id === 'PAN2') { if (!has('pan2')) continue; id = 'pan2'; }
    if (id === 'ARMS') { drawArms(c); continue; }
    if (id === 'WARM') id = has('warm2') && SP.warm4 ? 'warm4' : 'warm';   // 锅边那列浅盘一直摆着；买了保温位以后才能往上放东西；加了盘子换四只的那张
    sp(c, id);
    if (id === 'trash' && movedDrags().some(d => overTrash(d.x, d.y))) { c.fillStyle = 'rgba(255,255,255,.18)'; const m = SP.trash; c.fillRect(m.x, m.y, m.w, m.h * .4); }
  }
}
function label(c, text, x, y, size = 10, col = C.mute, align = 'center') {
  c.font = `${size}px -apple-system,"PingFang SC","Noto Sans CJK SC","Microsoft YaHei",sans-serif`;
  c.fillStyle = col; c.textAlign = align; c.fillText(text, x, y);
}
// 顶栏贴着屏幕顶（让开刘海），不跟着台面往下走
function drawHud(c) {
  const y = (SAFE_T - OY) / S + 22;
  label(c, G.unlocked2 ? `${SHOP_NAME[G.shop]} · 第 ${G.day} 天` : `第 ${G.day} 天`, 16, y, 14, C.hud, 'left');
  const x0 = G.unlocked2 ? 178 : 120, x1 = 270, k = Math.min(1, G.t / G.dayLen);
  c.fillStyle = 'rgba(75,66,72,.15)'; c.fillRect(x0, y - 1, x1 - x0, 2);
  c.fillStyle = G.closing ? C.bad : C.hud; c.fillRect(x0, y - 1, (x1 - x0) * k, 2);
  c.beginPath(); c.arc(x0 + (x1 - x0) * k, y, 3.5, 0, 7); c.fill();
  c.fillStyle = '#e9c46a'; c.beginPath(); c.arc(W - 66, y, 6, 0, 7); c.fill();
  c.fillStyle = '#c99a3c'; c.fillRect(W - 68, y - 1, 4, 2);
  label(c, `${G.coins}`, W - 54, y, 14, C.hud, 'left');
}
function drawFx(c) {
  // 飘字垫一块浅色底，落在深墙上、彩色垫子上都看得清
  for (const f of G.fx) { const k = f.t / 1.3, y = f.y - 18 * sstep(0, 1, k); c.globalAlpha = 1 - sstep(.6, 1, k);
    c.font = '13px -apple-system,"PingFang SC","Noto Sans CJK SC","Microsoft YaHei",sans-serif'; const tw = c.measureText(f.text).width;
    c.save(); c.shadowColor = 'rgba(90,60,40,.25)'; c.shadowBlur = 6; c.fillStyle = 'rgba(255,253,249,.96)'; rr(c, f.x - tw / 2 - 7, y - 10, tw + 14, 20, 10); c.fill(); c.restore();
    c.strokeStyle = 'rgba(160,135,110,.6)'; c.lineWidth = 1; rr(c, f.x - tw / 2 - 7, y - 10, tw + 14, 20, 10); c.stroke();
    label(c, f.text, f.x, y, 13, f.col); }
  c.globalAlpha = 1;
}

// 客人：像素动物站在柜台后面；螃蟹在第二遍画
function drawCustomers(c) {
  for (const cu of G.customers) {
    const moving = cu.state === 'enter' || cu.state === 'leave' || cu.state === 'sneak';
    const step = moving ? Math.floor(cu.walk * (cu.state === 'sneak' ? 5 : 7)) % 2 : 0;
    c.imageSmoothingEnabled = false;
    if (cu.crab) {
      drawCrab(c, Math.round(cu.x + CL.dx), Math.round(OCC - step), CL.ap * 0.85, cu.mood === 'happy' || cu.mood === 'blink', step);
    } else {
      let mood = cu.mood; if (cu.state === 'leave' && mood === 'normal') mood = 'happy';
      const im = animalSprite(cu.look.kind, cu.look.pal, mood);
      const top = headTop(cu) + step * 2 + (cu.state === 'sneak' ? 8 : 0);
      const ap = CL.ap; c.drawImage(im, Math.round(cu.x + CL.dx - ANIMAL.w * ap / 2), Math.round(top), ANIMAL.w * ap, ANIMAL.h * ap);
    }
    c.imageSmoothingEnabled = true;
    // 抱着买到的猫卷走
    if (cu.carry) drawRollAt(c, cu.carry, cu.x + CL.dx, OCC - 16, 1.5, 0);
    if (cu.state === 'sneak') label(c, '想溜', cu.x + CL.dx, headTop(cu) - 6, 12, '#b8402c');
  }
}
// 单子卡：竖在客人右边，耐心是卡片底下一根细条
function cardCells(cu) {
  const cells = cu.order.map(f => ({ f, h: isS2() ? S2.cellH(f) : f.t === 'burger' ? 36 + (f.layers.length - 2) * 9 : f.t === 'ice' ? 32 + f.scoops.length * 11 : f.t === 'drink' ? 36 : 28 }));
  const raw = cells.reduce((s, x) => s + x.h, 0), k = Math.min(CL.stack ? 1.25 : 1, (CL.cardMax - 12) / raw);
  cells.forEach(x => x.h *= k); return cells;
}
function drawCards(c) {
  for (const cu of G.customers) {
    if (!(cu.state === 'wait' || cu.state === 'enter') || !cu.order.length) continue;
    const cells = cardCells(cu), h = cells.reduce((s, x) => s + x.h, 0) + 12, w = isS2() ? S2.cardW(CL.cardW, CL.stack) : CL.cardW;
    // 矮屏：卡片整张在动物右边，不压脸；高屏：卡片在头顶正上方
    const x = CL.stack ? cu.x + CL.dx - w / 2 : cu.x + 32, y = CL.stack ? headTop(cu) - 6 - h : OCC - 3 - h;
    // 浅墙上的卡片：柔和投影加一圈细边，免得白卡糊进墙里
    c.save(); c.shadowColor = 'rgba(90,60,40,.28)'; c.shadowBlur = 8; c.shadowOffsetY = 2;
    c.fillStyle = '#fffdf9'; rr(c, x, y, w, h, 6); c.fill(); c.restore();
    c.strokeStyle = '#c9b49c'; c.lineWidth = 1.2; rr(c, x, y, w, h, 6); c.stroke();
    let yy = y + 5;
    for (const cell of cells) { if (isS2()) S2.drawIcon(c, cell.f, x + w / 2, yy + cell.h / 2, w - 5, cell.h - 2); else drawFit(c, foodParts(cell.f), x + w / 2, yy + cell.h / 2, w - 5, cell.h - 2); yy += cell.h; }
    const f = Math.max(0, cu.pat / cu.patMax);
    c.fillStyle = 'rgba(75,66,72,.12)'; c.fillRect(x + 5, y + h - 4, w - 10, 2);
    c.fillStyle = f > .5 ? C.ok : f > .25 ? C.warn : C.bad; c.fillRect(x + 5, y + h - 4, (w - 10) * f, 2);
  }
}

function drawPanDyn(c) {
  // 锅
  for (let pi = 0; pi < 2; pi++) {
    if (!panOn(pi)) continue;
    const st = G.pans[pi], p = panA(pi);
    const tk = st.toss > 0 ? Math.sin((1 - st.toss / .2) * Math.PI) : 0;
    c.save(); c.translate(0, -4 * tk);
    const eggs = st.slots.filter(it => it && it.kind === 'egg' && !it.held);
    if (eggs.length) {
      const img = panGL(p.es).render(Math.round(p.rx * 2.2 * S * dpr), eggs);
      c.drawImage(img, p.cx - p.rx * 1.1, p.cy - p.ry * 1.1, p.rx * 2.2, p.ry * 2.2);
    }
    st.slots.forEach((it, si) => {
      if (!it || it.held) return;
      const [x, y] = itemXY(pi, si), a = slotA(pi, si), s = a.sx / AN.panRef.sx * (p.k || 1);
      if (it.kind !== 'egg') {
        const up = it.down === 'A' ? it.tB : it.tA, down = it.down === 'A' ? it.tA : it.tB;
        const v = faceV(up), lo = Math.min(1, Math.floor(v)), hi = Math.min(2, lo + 1), t = Math.min(1, v - lo);
        const sq = it.flip > 0 ? Math.sin((1 - it.flip / .22) * Math.PI) : 0;
        c.save(); c.translate(x, y); c.scale(1, 1 - sq * .7); c.translate(-x, -y - sq * 6);
        drawParts(c, [part(`${it.kind}_${lo}`, x, y, s)]); drawParts(c, [part(`${it.kind}_${hi}`, x, y, s)], t);
        c.restore();
        // 两面的熟度：两个小点，左边朝上那面，右边贴锅那面
        // 两面熟没熟：底下一根分成两截的小条，左截是朝上那面，右截是贴锅那面；生是灰，熟是绿，糊是黑
        const seg = (dx, tt) => { const q = sideQ(tt); c.fillStyle = q === 'raw' ? '#b9aea4' : q === 'ok' ? '#9db68c' : '#3b302b'; rr(c, x + dx, y + a.sy * .38, 11, 4, 2); c.fill(); };
        seg(-12, up); seg(1, down);
      }
      const nb = nearBurn(it); if (nb > 0) drawSmoke(c, x, y - 8, a.sx * .45, G.clock, nb);
    });
    c.restore();
  }
  // 保温位
  if (has('warm')) warmA().forEach((a, i) => { const it = G.warm[i]; if (it && !it.held) drawPanLoose(c, it, a.p[0], a.p[1], a.sx / AN.panRef.sx); });
}
function drawDynamic(c, which) {
  if (which === 'back') return drawPanDyn(c);
  // 自动化：饮料机上的灯，有杯子在接就亮
  if (has('auto')) sp(c, G.drinks.some(d => d && d.fill < 1) ? 'auto_lamp_on' : 'auto_lamp_off');
  // 饮料
  AN.cups.forEach((a, i) => {
    const d = G.drinks[i]; if (!d || dragged('drink', s => s.i === i)) return;
    const [px, py] = a.p;
    if (d.fill < 1) { c.strokeStyle = (DRINKC[d.kind]); c.lineWidth = 3; c.beginPath(); c.moveTo(a.nozzle[0], a.nozzle[1] + 2); c.lineTo(px, py - 10); c.stroke(); }
    drawParts(c, [part('cup_empty', px, py)]);
    if (d.fill > 0) {
      if (d.fill >= 1) drawParts(c, [part('cup_' + d.kind, px, py)]);
      else {
        const m = SP['cup_' + d.kind], bottom = py - m.ay + m.h, cupTop = py - SP.cup_empty.ay;
        const level = bottom - (bottom - cupTop) * d.fill * 0.9;
        c.save(); c.beginPath(); c.rect(px - 40, level, 80, bottom - level + 2); c.clip();
        drawParts(c, [part('cup_' + d.kind, px, py)]); c.restore();
      }
    }
  });
  // 冰淇淋
  if (G.ice && !dragged('ice')) drawParts(c, iceParts(G.ice.cont, G.ice.scoops));
  // 汉堡
  // 板上的汉堡每层拉开一点、左右错开一点，看得出叠了哪几层
  if (G.burger.length && !dragged('burger')) {
    drawParts(c, burgerParts(G.burger, undefined, undefined, 0.12, 3));
    // 板子前沿摆一排小图：从左到右是从下往上已经放了的料
    const b = SP.burgerBoard, n = G.burger.length, cw = 15, y0 = b.y + b.h + 3;
    c.fillStyle = 'rgba(251,248,243,.85)'; rr(c, b.x + 4, y0, n * cw + 6, 16, 6); c.fill();
    G.burger.forEach((k, i) => drawFit(c, [part('L_' + (k === 'bun' ? (i === 0 ? 'bunB' : 'bunT') : k), 0, 0)], b.x + 7 + cw / 2 + i * cw, y0 + 8, cw - 2, 12));
  }
  // 寿司
  const s = G.sushi;
  if (s && !dragged('sushi')) {
    const [x, y] = AN.sushi.p, sq = s.squish ? Math.sin(s.squish / .18 * Math.PI) * .12 : 0;
    c.save(); c.translate(x, y); c.scale(1 + sq, 1 - sq); c.translate(-x, -y); drawParts(c, [part(sushiId(s), x, y)]); c.restore();
    if (s.top && !s.done) {
      if (s.press > .02) { c.strokeStyle = C.ink; c.globalAlpha = .55; c.lineWidth = 2; c.lineCap = 'round';
        c.beginPath(); c.ellipse(x, y - 8, AN.sushi.sx * .72, AN.sushi.sx * .46, 0, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * Math.min(1, s.press)); c.stroke(); c.globalAlpha = 1; }
      else label(c, '按住捏', x, y + AN.sushi.sx * .42, 12, C.ink);
    }
  }
}
const DRINKC = { lemon: '#e3d48a', tea: '#b98d5f', soda: '#b0cfc5' };
function drawPanLoose(c, it, x, y, s = 1) {
  if (it.kind === 'egg') {   // 拿在手上、放在保温盘上的蛋：2D 小图，按锅的透视压扁
    c.save(); c.translate(x, y); c.scale(1, AN.pan1By.l.ry / AN.pan1By.l.rx); drawEggIcon(c, 0, 0, AN.panRef.sx * .9 * s, it); c.restore(); return;
  }
  const up = it.down === 'A' ? it.tB : it.tA, v = faceV(up), lo = Math.min(1, Math.floor(v)), t = Math.min(1, v - lo);
  drawParts(c, [part(`${it.kind}_${lo}`, x, y, s)]); drawParts(c, [part(`${it.kind}_${Math.min(2, lo + 1)}`, x, y, s)], t);
}
function drawHeld(c, d) {
  if (isS2()) { if (d.scrape) return; c.fillStyle = 'rgba(60,45,35,.12)'; c.beginPath(); c.ellipse(d.x + 3, d.y - 2, 24, 6, 0, 0, 7); c.fill(); S2.drawHeld(c, d); return; }
  const x = d.x, y = d.y - 24, f = d.food;
  c.fillStyle = 'rgba(60,45,35,.12)'; c.beginPath(); c.ellipse(x + 3, y + 22, 24, 6, 0, 0, 7); c.fill();
  if (f.item) return drawPanLoose(c, f.item, x, y + 4, 1.1);
  let ps;
  if (f.t === 'burger') ps = burgerParts(f.layers);
  else if (f.t === 'ice') ps = iceParts(f.cont, f.scoops);
  else if (f.t === 'sushi') ps = [part(sushiId(f.s), ...AN.sushi.p)];
  else if (f.t === 'drink') {
    if (f.fill >= 1) ps = [part('cup_' + f.kind, ...AN.cups[0].p)]; else ps = [part('cup_empty', ...AN.cups[0].p)];
  }
  if (ps) { const b = bboxOf(ps.filter(Boolean)); drawFit(c, ps, x, y, b.w, b.h); }
}

/* ---------- 输入 ---------- */
const inRect = (x, y, r) => r && x >= r.x && x <= r.x + r.w && y >= r.y && y <= r.y + r.h;
const padR = (r, p) => r && ({ x: r.x - p, y: r.y - p, w: r.w + 2 * p, h: r.h + 2 * p });
const toLogical = ev => [(ev.clientX - OX) / S, (ev.clientY - OY) / S];
function burgerRect() { const ps = burgerParts(G.burger.length ? G.burger : ['bun'], undefined, undefined, 0.12, 3); return padR(bboxOf(ps), 8); }
// 只认杯子/甜筒加第一个球那一截：球叠高了会伸到后面的冰淇淋桶上，别把点桶算成拿冰淇淋
function iceRect() { return padR(bboxOf(iceParts(G.ice ? G.ice.cont : 'cup', G.ice ? G.ice.scoops.slice(0, 1) : [])), 8); }
function tapRect(i) { const a = AN.cups[i]; return { x: a.p[0] - 21, y: SP.drinkMachine.y + 8, w: 42, h: a.p[1] + 8 - SP.drinkMachine.y - 8 }; }
const TUBS = ['vanilla', 'strawberry', 'matcha', 'choco'];

/* ---------- 手指：每根手指各一份状态，按 pointerId 分开（最多认两根，第三根起不理） ---------- */
// ptrs：按下点；G.drags：这根手指拖着的东西。处理某根手指的事件时 CUR 是它的 id
const ptrs = new Map(); let CUR = null;
G.drags = new Map();
const srcKey = s => [s.type, s.i, s.k, s.pi, s.si].join('/');
// 拿起一样东西：同一样东西已经被别的手指拿着，就当没点到
function startDrag(d) {
  for (const o of G.drags.values()) if (srcKey(o.src) === srcKey(d.src)) return null;
  d.moved = false; d.pid = CUR; G.drags.set(CUR, d); return d;
}
const movedDrags = () => [...G.drags.values()].filter(d => d.moved);
// 有没有哪根手指正拖着某样东西（画图时把原处那份藏起来用）
const dragged = (type, pred = () => true) => movedDrags().some(d => d.src.type === type && pred(d.src));
function clearPointers() {
  for (const d of G.drags.values()) if (d.item) d.item.held = false;
  G.drags.clear(); ptrs.clear(); CUR = null;
}
cv.addEventListener('pointerdown', ev => {
  ev.preventDefault();
  // 看店：别的地方点了都不算（免得录屏误触），只留救猫：卷在寿司板上时点板子（给宽一点）算连点一下，几根手指各算各的
  if (WATCHER) { if (G.screen === 'play' && G.roll && (G.roll.ph === 'wrap' || G.roll.ph === 'rolled')) { const [x, y] = toLogical(ev); if (inRect(x, y, padR(SP.sushiBoard, 12))) rollTap(); } return; }
  if (G.screen !== 'play' || ptrs.has(ev.pointerId) || ptrs.size >= 2) return;
  const [x, y] = toLogical(ev);
  ptrs.set(ev.pointerId, { x0: x, y0: y }); CUR = ev.pointerId;
  try { cv.setPointerCapture(ev.pointerId); } catch (e) {}
  down(x, y);
});
cv.addEventListener('pointermove', ev => {
  const pt = ptrs.get(ev.pointerId); if (!pt) return;
  const [x, y] = toLogical(ev), d = G.drags.get(ev.pointerId); CUR = ev.pointerId;
  if (d && isS2()) S2.move(d, x, y);
  if (d) { d.x = x; d.y = y; if (!d.moved && Math.hypot(x - pt.x0, y - pt.y0) > 7) { d.moved = true; d.pressing = false; if (d.item) d.item.held = true; } }
});
const endPtr = ev => { if (!ptrs.has(ev.pointerId)) return; const [x, y] = toLogical(ev); CUR = ev.pointerId; up(ev.pointerId, x, y, ev.type === 'pointercancel'); ptrs.delete(ev.pointerId); };
cv.addEventListener('pointerup', endPtr);
cv.addEventListener('pointercancel', endPtr);

// 命中：先把此刻能点的东西都列出来（形状 + 按下去做什么），手指落在好几个里面时挑离中心最近的那个，不再靠先后顺序
// 形状：r 矩形 / c+rx+ry 椭圆 / seg+w 一段胶囊（离线段 w 以内）
const solidR = (id, p = 0) => { const m = SP[id]; return m && { x: m.sx - p, y: m.sy - p, w: m.sw + 2 * p, h: m.sh + 2 * p }; };
const sq44 = id => { const m = SP[id]; return m && { x: m.sx + m.sw / 2 - 22, y: m.sy + m.sh / 2 - 22, w: 44, h: 44 }; };
function segDist(x, y, s) { const [x0, y0, x1, y1] = s, dx = x1 - x0, dy = y1 - y0, t = Math.max(0, Math.min(1, ((x - x0) * dx + (y - y0) * dy) / (dx * dx + dy * dy || 1))); return Math.hypot(x - x0 - dx * t, y - y0 - dy * t); }
function hitIn(t, x, y) {
  if (t.not && t.not.some(o => hitIn(o, x, y))) return false;   // 挖掉的部分（锅柄让开饮料机出水口、保温位）
  if (t.r) return inRect(x, y, t.r);
  if (t.seg) return segDist(x, y, t.seg) <= t.w;
  return ((x - t.c[0]) / t.rx) ** 2 + ((y - t.c[1]) / t.ry) ** 2 <= 1;
}
function hitD(t, x, y) {
  const d = t.r ? Math.hypot(x - t.r.x - t.r.w / 2, y - t.r.y - t.r.h / 2) : t.seg ? segDist(x, y, t.seg) : Math.hypot(x - t.c[0], y - t.c[1]);
  return d + (t.k === 'info' ? 1000 : 0);   // 只弹字的那几样：别的都没点到时才轮到它
}
// 两个矩形还叠着的：在叠住那段的中线切开，各让一半，中间留 2 的缝（只弹字的不管，它本来就排最后）
function separateRects(L) {
  const R = L.filter(t => t && t.r && t.k !== 'info');
  R.forEach(t => { t.r = Object.assign({}, t.r); });
  for (let i = 0; i < R.length; i++) for (let j = i + 1; j < R.length; j++) {
    const a = R[i].r, b = R[j].r, ow = Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x), oh = Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y);
    if (ow <= 0 || oh <= 0) continue;
    const [lo, hi] = ow < oh ? (a.x < b.x ? [a, b] : [b, a]) : (a.y < b.y ? [a, b] : [b, a]), X = ow < oh;
    const mid = X ? Math.max(lo.x, hi.x) + ow / 2 : Math.max(lo.y, hi.y) + oh / 2;
    if (X) { lo.w = mid - 1 - lo.x; const e = hi.x + hi.w; hi.x = mid + 1; hi.w = e - hi.x; }
    else { lo.h = mid - 1 - lo.y; const e = hi.y + hi.h; hi.y = mid + 1; hi.h = e - hi.y; }
  }
  return L;
}
const curTargets = () => separateRects(isS2() ? S2.targets() : targets1());
function pickTarget(list, x, y) { let best = null, bd = 1e9; for (const t of list) if (t && hitIn(t, x, y)) { const d = hitD(t, x, y); if (d < bd) { bd = d; best = t; } } return best; }
const TGT = (n, k, shape, act) => shape && Object.assign({ n, k, act }, shape);
// 锅柄：只认木柄那一段
const handleSeg = pi => pi === 0 ? AN.pan1By[panSize()].handleSeg : AN.handleSeg2;
function catchTargets() {
  return G.customers.filter(c => c.state === 'sneak').map(c => TGT('逮逃单', 'tap', { r: { x: Math.max(0, Math.min(W - 80, c.x + CL.dx - 40)), y: headTop(c) - 26, w: 80, h: AN.backEdgeY + 14 - headTop(c) + 26 } },
    () => { c.state = 'caught'; c.t = 0; c.mood = 'frown'; c.vx = 0; G.stats.caught++; pay(c, c.base, 0); fx(c.x, headTop(c) - 30, '逮到了', C.ink); }));
}
function targets1() {
  const L = [];
  for (let pi = 0; pi < 2; pi++) { if (!panOn(pi)) continue;
    G.pans[pi].slots.forEach((it, si) => { if (!it) return; const [sx, sy] = itemXY(pi, si), r = slotA(pi, si).sx * .42;
      L.push(TGT(`锅${pi + 1}·${it.kind}(点=翻面)`, 'drag', { c: [sx, sy], rx: r, ry: r / 1.3 }, (x, y) => startDrag({ food: { t: it.kind, item: it }, item: it, src: { type: 'pan', pi, si }, x, y, tapFlip: true }))); }); }
  const keepOut = [0, 1, 2].map(i => ({ r: tapRect(i) })).concat(has('warm') ? warmA().map(a => ({ c: a.p, rx: WARM_DROP(), ry: WARM_DROP() })) : []);
  for (let pi = 0; pi < 2; pi++) if (panOn(pi) && handleSeg(pi)) L.push(TGT(`锅柄${pi + 1}(全翻)`, 'tap', { seg: handleSeg(pi), w: 12, not: keepOut }, () => { G.pans[pi].toss = .2; G.pans[pi].slots.forEach(it => it && flipItem(it)); }));
  for (const k of ['egg', 'bacon', 'sausage', 'patty']) L.push(TGT('盒:' + k, 'tap', { r: solidR('bin_' + k) }, x => { if (!addToPan(k)) fx(x, SP['bin_' + k].y - 6, '锅满了', C.bad); }));
  if (has('warm')) warmA().forEach((w, i) => { const a = w.p, it = G.warm[i], r = has('warm2') ? 19 : 26; if (it) L.push(TGT('保温位' + i, 'drag', { c: a, rx: r, ry: r }, (x, y) => startDrag({ food: { t: it.kind, item: it }, item: it, src: { type: 'warm', i }, x, y }))); });
  for (const k of ['bun', 'cheese', 'lettuce', 'tomato']) L.push(TGT('碟:' + k, 'tap', { r: solidR('dish_' + k, 1) }, () => burgerAdd(k, SP['dish_' + k])));
  if (G.burger.length) L.push(TGT('汉堡', 'drag', { r: burgerRect() }, (x, y) => startDrag({ food: { t: 'burger', layers: G.burger.slice(), done: burgerDone() }, src: { type: 'burger' }, x, y })));
  if (G.roll && (G.roll.ph === 'wrap' || G.roll.ph === 'rolled')) L.push(TGT('猫卷(连点救)', 'tap', { r: padR(SP.sushiBoard, 4) }, () => rollTap()));
  L.push(TGT('碟:饭', 'tap', { r: solidR('dish_rice', 1) }, (x, y) => { if (boardCat()) fx(x, y - 30, '板上有只猫', C.bad); else if (G.sushi) fx(x, y - 30, '板上已经有一个了', C.bad); else G.sushi = { top: null, press: 0, done: false }; }));
  for (const k of ['salmon', 'tamago', 'shrimp']) L.push(TGT('碟:' + k, 'tap', { r: solidR('dish_' + k, 1) }, (x, y) => {
    if (boardCat()) fx(x, y - 30, '板上有只猫', C.bad); else if (!G.sushi) fx(x, y - 30, '先抓饭', C.bad); else if (G.sushi.top) fx(x, y - 30, '已经放了料', C.bad); else G.sushi.top = k; }));
  if (G.sushi) L.push(TGT('寿司板(按住捏/拖)', 'drag', { r: padR(SP.sushiBoard, 4) }, (x, y) => {
    const s = G.sushi, d = startDrag({ food: { t: 'sushi', top: s.top, s: Object.assign({}, s) }, src: { type: 'sushi' }, x, y });
    if (!d) return;
    if (s.top && !s.done) { d.pressing = true; d.pressAt = s.press; } else if (!s.top) fx(x, y - 30, '先放料', C.mute); }));
  for (const k of ['cup', 'cone']) L.push(TGT('架:' + k, 'tap', { r: solidR('holder_' + k, 1) }, (x, y) => { if (G.ice) fx(x, y - 26, '先把这个送出去', C.bad); else G.ice = { cont: k, scoops: [] }; }));
  for (const k of TUBS) if (k !== 'choco' || has('choco')) L.push(TGT('桶:' + k, 'tap', { r: solidR('tub_' + k, 1) }, (x, y) => {
    if (!G.ice) fx(x, y - 26, '先拿杯子或甜筒', C.bad); else if (G.ice.scoops.length >= 3) fx(x, y - 26, '最多三个球', C.bad); else G.ice.scoops.push(k); }));
  if (G.ice) L.push(TGT('冰淇淋', 'drag', { r: iceRect() }, (x, y) => startDrag({ food: { t: 'ice', cont: G.ice.cont, scoops: G.ice.scoops.slice() }, src: { type: 'ice' }, x, y })));
  for (let i = 0; i < 3; i++) L.push(TGT(`饮料${i}(空=接/满=拖)`, G.drinks[i] ? 'drag' : 'tap', { r: tapRect(i) }, (x, y) => {
    const d = G.drinks[i];
    if (!d) G.drinks[i] = { kind: ['lemon', 'tea', 'soda'][i], fill: 0 };
    else startDrag({ food: { t: 'drink', kind: d.kind, fill: d.fill }, src: { type: 'drink', i }, x, y }); }));
  return L.filter(Boolean);
}
function down(x, y) {
  const c0 = pickTarget(catchTargets(), x, y); if (c0) return c0.act(x, y);   // 逮逃单最先
  const t = pickTarget(curTargets(), x, y);
  if (t) t.act(x, y);
}
const burgerDone = () => G.burger.length >= 2 && G.burger[G.burger.length - 1] === 'bun';
function burgerAdd(k, r) {
  const at = [r.x + r.w / 2, r.y - 8];
  if (burgerDone()) return fx(...at, '这个已经叠好了', C.bad);
  if (!G.burger.length && k !== 'bun') return fx(...at, '先放面包', C.bad);
  if (G.burger.length >= 8) return fx(...at, '太高了', C.bad);
  G.burger.push(k);
}
function consume(src) {
  if (isS2()) return S2.consume(src);
  if (src.type === 'pan') G.pans[src.pi].slots[src.si] = null;
  else if (src.type === 'warm') G.warm[src.i] = null;
  else if (src.type === 'burger') G.burger = [];
  else if (src.type === 'sushi') G.sushi = null;
  else if (src.type === 'ice') G.ice = null;
  else if (src.type === 'drink') G.drinks[src.i] = null;
}
function up(id, x, y, cancel) {
  const d = G.drags.get(id); G.drags.delete(id);
  if (!d) return;
  if (d.item) d.item.held = false;
  if (isS2() && (!d.moved || d.keepScrape)) { if (!cancel) S2.tap(d, x, y); return; }
  if (!d.moved) {
    if (d.tapFlip && d.item && !cancel) flipItem(d.item);
    if (d.src.type === 'sushi' && G.sushi && G.sushi.top && !G.sushi.done) {
      G.sushi.press = Math.max(G.sushi.press, (d.pressAt || 0) + .3);
      if (G.sushi.press >= 1) { G.sushi.done = true; G.sushi.squish = .18; }
    }
    return;
  }
  if (!cancel) drop(d, x, y);
}
function foodReady(d) {
  if (isS2()) return S2.foodReady(d);
  const f = d.food;
  if (f.item) { const s = statusOf(f.item); return s === 'raw' ? rawWhy(f.item) : s === 'burnt' ? '糊了，只能扔' : null; }
  if (f.t === 'burger' && !f.done) return '还没盖上面包';
  if (f.t === 'sushi' && !(G.sushi && G.sushi.done)) return G.sushi && G.sushi.top ? '还没捏' : '还没放料';
  if (f.t === 'ice' && !f.scoops.length) return '还没有球';
  if (f.t === 'drink' && f.fill < 1) return '还没接满';
  return null;
}
function servedFood(d) {
  if (isS2()) return S2.servedFood(d);
  const f = d.food;
  if (f.item) return { t: f.item.kind };
  if (f.t === 'burger') return { t: 'burger', layers: f.layers };
  if (f.t === 'sushi') return { t: 'sushi', top: G.sushi.top };
  if (f.t === 'ice') return { t: 'ice', cont: f.cont, scoops: f.scoops };
  if (f.t === 'drink') return { t: 'drink', kind: f.kind };
}
// 垃圾桶：只认桶身（拿着的东西或手指落在桶身上）
const trashBody = () => solidR(SP.trash ? 'trash' : 'trash2');
const overTrash = (x, y) => inRect(x, y - 24, trashBody()) || inRect(x, y, trashBody());
function drop(d, x, y) {
  const yy = y - 24;   // 拿着的东西画在手指上方，按东西的位置算
  if (overTrash(x, y)) { consume(d.src); G.stats.trashed++; return; }
  if (isS2() && S2.dropExtra(d, x, y)) return;
  for (const c of G.customers) {
    if ((c.state !== 'wait' && c.state !== 'enter') || c.spot == null || c.grab) continue;   // 正伸手接猫卷的客人不收别的
    if (!inRect(x, yy, spotRect(c.spot)) || y > AN.backEdgeY) continue;   // 手指也得在台面后沿以上
    const why = foodReady(d);
    if (why) { fx(x, y - 40, why, C.bad); return; }
    const f = servedFood(d);
    if (f.t === 'patty') { fx(x, y - 40, '肉饼要夹进汉堡', C.bad); return; }
    const i = c.order.findIndex(o => matches(o, f));
    if (i < 0) { c.mood = 'frown'; fx(c.x, headTop(c) - 24, '不是这个', C.bad); leave(c, 'angry'); return; }
    c.order.splice(i, 1); consume(d.src);
    if (!c.order.length) complete(c);
    return;
  }
  if (d.item && d.item.kind === 'patty' && (inRect(x, yy, SP.burgerBoard) || inRect(x, y, SP.burgerBoard))) {
    const why = foodReady(d);
    if (why) return fx(x, y - 40, why, C.bad);
    if (!G.burger.length) return fx(x, y - 40, '先放面包', C.bad);
    if (burgerDone()) return fx(x, y - 40, '这个已经叠好了', C.bad);
    G.burger.push('patty'); consume(d.src); return;
  }
  // 保温盘：两只的时候和原来一样按顺序认（半径 30）；四只的时候挑离手指最近的那只空盘（半径 22）。猫正往哪只盘里端，那只先空着也不收
  if (d.item && has('warm')) { const R = WARM_DROP(), res = catPlates(); let hit = -1, bd = 1e9;
    warmA().forEach((w, i) => { const a = w.p; if (G.warm[i] || res.has(i)) return;
      const dd = Math.min(Math.hypot(x - a[0], yy - a[1]), Math.hypot(x - a[0], y - a[1]));
      if (dd < R && (has('warm2') ? dd < bd : hit < 0)) { hit = i; bd = dd; } });
    if (hit >= 0) { consume(d.src); G.warm[hit] = d.item; d.item.flip = 0; return; } }
}

/* ---------- 界面 ---------- */
const panel = document.getElementById('panel'), card = document.getElementById('card');
function hidePanel() { panel.hidden = true; }
function showPanel(html) { card.innerHTML = html; panel.hidden = false; card.style.animation = 'none'; void card.offsetWidth; card.style.animation = ''; }
// 解锁第二家以后，开张前和结算页都能选今天开哪家
function pickerHtml() {
  if (!G.unlocked2) return '';
  return `<div class="pick">${[1, 2].map(n => `<button data-shop="${n}" class="${G.shop === n ? 'on' : ''}">${SHOP_NAME[n]}<small>第 ${n === G.shop ? G.day : (n === 2 ? G.s2 : G.s1).day} 天</small></button>`).join('')}</div>`;
}
function wirePicker(again) { card.querySelectorAll('button[data-shop]').forEach(b => b.onclick = () => { switchShop(+b.dataset.shop); again(); }); }
function showTitle() {
  G.screen = 'title';
  const hint = isS2() ? '点下面的箱子倒面糊、下锅，<br>做好了拖给客人。' : '点下面的盒子往锅里放，<br>做好了拖给客人。';
  showPanel(`<h1>小摊</h1>${pickerHtml()}<p class="sub">${G.unlocked2 ? SHOP_NAME[G.shop] + '，' : ''}第 ${G.day} 天${G.coins ? `，口袋里 ${G.coins}` : ''}。<br>${hint}</p>
    <div class="btns"><button id="go">开摊</button>${G.day > 1 || G.unlocked2 ? '<button class="ghost" id="shop">小店</button>' : ''}</div>
    ${G.day > 1 ? '<button class="reset" id="reset">从头来</button>' : ''}`);
  wirePicker(showTitle);
  card.querySelector('#go').onclick = startDay;
  const s = card.querySelector('#shop'); if (s) s.onclick = () => showShop(showTitle);
  const r = card.querySelector('#reset'); if (r) r.onclick = () => { if (confirm('存档清掉，从第一天开始？')) { G.coins = 0; G.unlocked2 = false; G.s1 = { day: 1, owned: {} }; G.s2 = { day: 1, owned: {} }; G.catCoats = fixCoats('gray'); G.shop = 1; G.day = 1; G.owned = G.s1.owned; useSet(1); save(); showTitle(); } };
}
function showSummary() {
  const s = G.stats;
  showPanel(`<h2>收摊了</h2><ul class="rows">
      <li class="big"><span>今天挣了</span><b>${s.earned}</b></li><li><span>其中小费</span><b>${s.tips}</b></li>
      <li><span>跑掉的客人</span><b>${s.ran}</b></li><li><span>扔掉的东西</span><b>${s.trashed}</b></li>
      ${s.catLost ? `<li><span>被客人带走的猫猫</span><b>${s.catLost}</b></li>` : ''}<li><span>口袋里一共</span><b>${G.coins}</b></li></ul>${pickerHtml()}
    <div class="btns"><button class="ghost" id="shop">小店</button><button id="next">${G.unlocked2 ? SHOP_NAME[G.shop] + ' ' : ''}第 ${G.day} 天</button></div>`);
  wirePicker(showSummary);
  card.querySelector('#shop').onclick = () => showShop(showSummary);
  card.querySelector('#next').onclick = startDay;
}
function showShop(back) {
  G.screen = 'shop';
  // 两家各有自己的升级；第一家的单子末尾多一项：开第二家
  const list = isS2() ? S2.list : SHOP.concat(G.unlocked2 ? [] : [{ k: 'unlock2', name: '开第二家：' + SHOP2_NAME, desc: '煎饼果子、糖葫芦、油条糖球、豆浆牛奶', price: UNLOCK2_PRICE }]);
  // 最贵那档要先把这家别的升级都买齐
  const lockedOf = it => (it.need && !has(it.need)) || (it.needAll && list.some(o => o.k !== it.k && o.k !== 'unlock2' && !o.extra && !has(o.k)));
  const rows = list.map(it => { const own = has(it.k), locked = lockedOf(it), can = G.coins >= it.price && !locked;
    const btn = own ? '<button class="ghost" disabled>有了</button>' : locked ? `<button class="ghost" disabled>${it.needAll ? '先买齐别的' : it.needText || '先换' + it.needName}</button>` : `<button data-k="${it.k}" ${can ? '' : 'disabled'}>${it.price}</button>`;
    // 买了猫以后，那一行下面排一排小猫头选花色；第二、三只猫那两行各有自己的一排
    const slot = { cat: 0, cat2: 1, cat3: 2 }[it.k];
    const coats = slot != null && own && !isS2() ? `<div class="coats">${COAT_KEYS.map(k => `<button data-coat="${k}" data-slot="${slot}" class="${G.catCoats[slot] === k ? 'on' : ''}" title="${CAT_COATS[k].name}" aria-label="${CAT_COATS[k].name}"></button>`).join('')}</div>` : '';
    return `<li${coats ? ' class="wrap"' : ''}><div class="t"><div class="n">${it.name}</div><div class="d">${it.desc}</div></div>${btn}${coats}</li>`; }).join('');
  showPanel(`<h2>小店 · ${SHOP_NAME[G.shop]}</h2><p class="purse">口袋里 ${G.coins}</p><ul class="shop">${rows}</ul>
    <div class="btns"><button class="ghost" id="back">回去</button><button id="next">开摊</button></div>`);
  card.querySelectorAll('button[data-k]').forEach(b => b.onclick = () => {
    const it = list.find(s => s.k === b.dataset.k);
    if (!it || G.coins < it.price || has(it.k) || lockedOf(it)) return;
    G.coins -= it.price;
    if (it.k === 'unlock2') G.unlocked2 = true; else G.owned[it.k] = true;
    save(); showShop(back);
  });
  // 选花色：点了当场换、存档，不重画面板（免得滚动位置跳回顶上）。三只猫不撞色：选了别的猫正穿着的，两只对调
  card.querySelectorAll('button[data-coat]').forEach(b => {
    const im = staffCatHead(b.dataset.coat); im.className = 'head'; b.appendChild(im);
    b.onclick = () => { const i = +b.dataset.slot, v = b.dataset.coat, j = G.catCoats.indexOf(v);
      if (j >= 0 && j !== i) G.catCoats[j] = G.catCoats[i]; G.catCoats[i] = v; save();
      card.querySelectorAll('button[data-coat]').forEach(o => o.classList.toggle('on', G.catCoats[+o.dataset.slot] === o.dataset.coat)); };
  });
  card.querySelector('#back').onclick = () => back();
  card.querySelector('#next').onclick = startDay;
}

/* ---------- 循环 ---------- */
let last = performance.now();
function frame(now) {
  const dt = Math.min(0.1, (now - last) / 1000); last = now;
  if (!document.hidden && SP) update(dt * SPEED);
  draw();
  requestAnimationFrame(frame);
}
document.addEventListener('visibilitychange', () => { last = performance.now(); });
addEventListener('resize', resize);
resize();
requestAnimationFrame(frame);
S2 = createShop2({ G, fx, C, W, startDrag: d => startDrag(d), dragged: (t, p) => dragged(t, p), movedDrags: () => movedDrags(), allDrags: () => [...G.drags.values()], overTrash: (x, y) => overTrash(x, y), solidR: (id, p) => solidR(id, p), sq44: id => sq44(id), TGT, spRot: (c, id, a, dy) => spRot(c, id, a, dy), spGlow: (c, id, g, a) => spGlow(c, id, g, a), SP: () => SP, AN: () => AN, sp: (c, id) => sp(c, id), part, drawParts, drawFit, label, rr, drawSmoke, inRect, padR, pick, rint, shuffle });
// 看店：调度器借的都是手指用的那套函数；finger(pid, fn) 把「当前手指」换成某只猫再去按
const WATCHER = WATCH ? createWatch({ G, has, fx, C, W, sstep, rnd, pick, SP: () => SP, AN: () => AN, CAT_POSTS, COAT_KEYS, SPOTS, startDay, label,
  down, up, finger: (pid, fn) => { const o = CUR; CUR = pid; try { fn(); } finally { CUR = o; } return G.drags.get(pid); },
  release: pid => { const d = G.drags.get(pid); if (d && d.item) d.item.held = false; G.drags.delete(pid); },
  isDragged: (type, i) => [...G.drags.values()].some(d => d.src.type === type && (i == null || d.src.i === i)),
  sneakAt: c => [Math.max(40, Math.min(W - 40, c.x + CL.dx)), AN.backEdgeY - 10], boardCat,
  panOn, warmN, warmA, itemXY, slotA, panA, statusOf, solidR, tapRect, iceRect, burgerRect, trashBody, bboxOf, part, drawParts, iceParts, burgerParts, sushiId }) : null;
if (WATCH) {
  // 角上一个小标：点了回到普通的 ?test=all 试玩
  const u = new URLSearchParams(location.search); ['watch', 'mischief', 'speed', 'coat'].forEach(k => u.delete(k)); u.set('test', 'all');
  const a = document.createElement('a'); a.id = 'watchTag'; a.textContent = '看店中 · 点这里自己玩'; a.href = location.pathname + '?' + u.toString();
  a.style.cssText = 'position:fixed;right:8px;bottom:calc(env(safe-area-inset-bottom) + 6px);z-index:5;font:11px -apple-system,"PingFang SC","Noto Sans CJK SC",sans-serif;color:rgba(75,66,72,.7);background:rgba(251,248,243,.6);padding:3px 8px;border-radius:10px;text-decoration:none';
  document.body.appendChild(a);
}
loadSprites().then(() => {
  if (WATCHER) startDay(); else showTitle();
  // 本机测试用的口子：只有带 ?test=1 才挂
  if (qs.get('test') === '1') window.__stall = { G, spawn, startDay, endDay, addToPan, tick: sec => { for (let i = 0; i < sec * 30; i++) update(1 / 30); },
    toScreen: (x, y) => [OX + x * S, OY + y * S], SP: () => SP, AN: () => AN, itemXY, S2: () => S2.state(), S2mod: () => S2, hits: () => hitRegions().map(h => { const o = Object.assign({}, h); delete o.act; return o; }), drags: () => G.drags.size, ptrIds: () => [...ptrs.keys()], S: () => S, switchShop, showShop: () => showShop(showTitle), panMode: () => panGL(AN.pan1By.l.es).mode, watch: () => WATCHER && WATCHER.state() };
});
