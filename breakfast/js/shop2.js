// 第二家店：中式早餐店。客人、钱包、结算、拖拽这些和第一家共用（main.js），这里只管四个台子。
'use strict';

export const SHOP2_NAME = '中式早餐店';
export const SHOP2_LIST = [
  { k: 'fryerM', name: '炸锅加大', desc: '一次能炸三份', price: 120 },
  { k: 'fryerL', name: '炸锅再加大', desc: '一次能炸四份', price: 260, need: 'fryerM', needName: '大一号的炸锅' },
  { k: 'tray3', name: '竹托加个位置', desc: '装好袋的煎饼能多放一个', price: 80 },
  { k: 'straw4', name: '草靶多插两串', desc: '做好的糖葫芦能先插四串', price: 90 },
  { k: 'fastUrn', name: '保温桶出得快', desc: '接一杯豆浆牛奶只要一半时间', price: 70 },
  { k: 'auto', name: '自动化', desc: '摊面糊点一下自己转开，煎饼到点翻面，油条糖球炸好自己捞起，糖葫芦放上糖锅自己裹好', price: 480, needAll: true },
];
const TOPS = ['crisp', 'ham', 'loin', 'chicken', 'lettuce', 'floss', 'potato', 'scallion', 'cilantro'];
let FRY_ID = 0;
const ADDS = ['ham', 'loin', 'chicken', 'lettuce', 'floss', 'potato'];
const TOP_NAME = { crisp: '薄脆', youtiao: '油条', ham: '火腿肠', loin: '里脊', chicken: '鸡柳', lettuce: '生菜', floss: '肉松', potato: '土豆丝', scallion: '葱花', cilantro: '香菜' };
// 火候（秒）：煎饼两面、炸锅
const JB = { A_OK: 5, A_BURN: 16, B_OK: 4, B_BURN: 15 };
const FRY = { OK: 5, DARK: 12, BURN: 14 };
const THL = { DIP_OK: 0.6, DIP_BURN: 3.2, MAX: 5, AUTO: 1.3 };   // 蘸糖：少于 0.6 秒挂不上，超过 3.2 秒熬糊；自动化泡到 1.3 秒出锅（绿段中间偏前，离糊远）
const FILL = 2.4;
const FRUITS = ['strawberry', 'grape', 'hawthorn', 'blueberry'];
const FRUIT_NAME = { strawberry: '草莓', grape: '青提', hawthorn: '山楂', blueberry: '蓝莓' };
const SCRAPE_TURNS = 2, EGG_TURNS = 1;          // 摊开转满两圈、抹蛋转满一圈

export function createShop2(K) {
  const { G, fx, C } = K;
  const has = k => !!G.owned[k];
  let S = null;
  const reset = () => { S = { jb: null, tray: [null, null, null], fry: [], basket: [null, null, null, null], sugar: null, thl: null, straw: [null, null, null, null], cups: { a: null, b: null, c: null } }; };
  reset();
  const fryCap = () => 2 + (has('fryerM') ? 1 : 0) + (has('fryerL') ? 1 : 0);
  const trayCap = () => 2 + (has('tray3') ? 1 : 0);
  const strawCap = () => 2 + (has('straw4') ? 2 : 0);
  const SP = () => K.SP(), AN = () => K.AN();
  const midOf = id => { const m = SP()[id]; return [m.x + m.w / 2, m.y + m.h / 2]; };

  /* ---------- 单子 ---------- */
  function genItem(day) {
    const t = K.pick(['jb', 'jb', 'yt', 'balls', 'thl', 'thl', 'soy', 'milk']);
    if (t === 'thl') {
      if (day >= 4 && Math.random() < 0.25) return { t, premium: true, topper: K.pick(['strawberry', 'blueberry']), coat: 'rock', deco: K.pick(['cream', 'matcha']) };
      const n = day <= 1 ? 3 : day === 2 ? K.rint(3, 4) : K.rint(3, 5);
      const fruits = day <= 2 ? Array(n).fill(K.pick(FRUITS)) : Array.from({ length: n }, () => K.pick(FRUITS));
      const coat = day <= 1 ? 'rock' : day === 2 ? K.pick(['rock', 'white']) : K.pick(['rock', 'white', 'dark']);
      return { t, fruits, coat, deco: day >= 3 && Math.random() < 0.5 ? K.pick(['nuts', 'cream', 'matcha']) : null };
    }
    if (t === 'jb') {
      const n = day <= 1 ? 0 : day === 2 ? K.rint(0, 1) : day === 3 ? K.rint(1, 2) : K.rint(1, 3);
      return { t, crisp: K.pick(['crisp', 'youtiao']), adds: K.shuffle(ADDS).slice(0, n).sort(), sauce: K.pick(['sweet', 'spicy']),
        scallion: day >= 2 && Math.random() < 0.5, cilantro: day >= 2 && Math.random() < 0.4 };
    }
    return { t };
  }
  function genOrder(day, crab) {
    if (crab) return [{ t: 'balls' }];                       // 螃蟹只要糖球
    const maxN = day <= 1 ? 1 : day === 2 ? 2 : 3;
    let n = 1; if (maxN >= 2 && Math.random() < 0.5) n = 2; if (maxN >= 3 && n === 2 && Math.random() < 0.4) n = 3;
    return Array.from({ length: n }, () => genItem(day));
  }
  const priceOf = f => f.t === 'jb' ? 6 + f.adds.length + (f.crisp === 'youtiao' ? 1 : 0) : f.t === 'yt' ? 3 : f.t === 'balls' ? 4
    : f.t === 'thl' ? (f.premium ? 12 : 4 + Math.round(f.fruits.length / 2) + (f.coat !== 'rock' ? 1 : 0) + (f.deco ? 1 : 0)) : f.t === 'milk' ? 3 : 2;
  const timeOf = f => f.t === 'jb' ? 32 + f.adds.length * 4 + (f.crisp === 'youtiao' ? 6 : 0) : f.t === 'yt' ? 13 : f.t === 'balls' ? 16
    : f.t === 'thl' ? (f.premium ? 36 : 14 + f.fruits.length * 3 + (f.deco ? 4 : 0)) : 8;
  const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
  function matches(o, f) {
    if (o.t !== f.t) return false;
    if (o.t === 'jb') return o.crisp === f.crisp && o.sauce === f.sauce && !!o.scallion === !!f.scallion && !!o.cilantro === !!f.cilantro && same(o.adds, f.adds);
    if (o.t === 'thl') return !!o.premium === !!f.premium && o.coat === f.coat && (o.deco || null) === (f.deco || null) && (o.premium ? o.topper === f.topper : same(o.fruits, f.fruits));
    return true;
  }
  // 炸锅忙不过来时少来几单要炸的
  const fryNeed = f => f.t === 'yt' || f.t === 'balls' || (f.t === 'jb' && f.crisp === 'youtiao');
  const busyCap = () => fryCap() + 1;
  const busyNow = () => G.customers.filter(c => c.state === 'wait' || c.state === 'enter').reduce((n, c) => n + c.order.filter(fryNeed).length, 0);
  const spawnGap = () => G.day <= 1 ? 9.5 : G.day === 2 ? 7.5 : Math.max(5, 7.5 - 0.4 * (G.day - 2));

  /* ---------- 火候 ---------- */
  const jbSide = (t, ok, burn) => t < ok ? 'raw' : t < burn ? 'ok' : 'burnt';
  const fryQ = t => t < FRY.OK ? 'raw' : t < FRY.BURN ? 'ok' : 'burnt';
  const fryState = t => t < FRY.OK ? 0 : t < FRY.DARK ? 1 : 2;

  function update(dt) {
    const j = S.jb;
    if (j && j.stage !== 'blob' && j.stage !== 'spread') { if (!j.flipped) j.tA += dt; else j.tB += dt; }
    if (j && j.flipAnim) j.flipAnim = Math.max(0, j.flipAnim - dt);
    if (j && j.auto > 0) { const st = Math.min(j.auto, dt * 6.2832 / 0.55); j.auto -= st; sweep(j, st); }
    for (const it of S.fry) if (!it.held) it.t += dt;
    autoStep(dt);
    if (S.thl && S.thl.dipping && !K.movedDrags().some(d => d.src.type === 'thl')) S.thl.dipping = null;
    if (S.thl && S.thl.dipping) S.thl.dipT += dt;
    const ft = has('fastUrn') ? FILL / 2 : FILL;
    for (const k in S.cups) { const cu = S.cups[k]; if (cu && cu.fill < 1) cu.fill = Math.min(1, cu.fill + dt / ft); }
  }

  /* ---------- 自动化 ---------- */
  // 饼铛边的翻铲臂、炸锅后面的捞篱：动作发生时各自转一下（秒）
  const ARM_T = 0.45, LIFT_T = 0.6;
  S.armT = 0; S.netT = 0;
  function autoStep(dt) {
    S.armT = Math.max(0, (S.armT || 0) - dt); S.netT = Math.max(0, (S.netT || 0) - dt);
    for (const it of S.fry.slice()) if (it.lift != null) { it.lift += dt; if (it.lift >= LIFT_T) { it.lift = null; fryOut(it, null, null); } }
    // 糖锅：放下的那串自己泡，到绿段就出锅回串板，等着点缀或插草靶（和手蘸好的一样）
    const t = S.thl;
    if (t && t.autoDip) { t.dipT += dt; if (t.dipT >= THL.AUTO) { t.coat = t.autoDip; t.coatQ = 'ok'; t.autoDip = null; t.dipT = 0; t.buzzed = false; } }
    if (!has('auto')) return;
    const j = S.jb;
    // 煎饼：蛋抹开了、贴锅那面熟了，铲子过来翻
    if (j && !j.flipped && j.eggDrop && j.egg >= 1 && j.tA >= JB.A_OK && !K.allDrags().some(d => d.src.type === 'jb')) { j.flipped = true; j.flipAnim = 0.3; S.armT = ARM_T; }
    // 炸锅：金黄了就捞；油条去竹筐，糖球去白糖盘，没地方就先不捞
    if (S.netT === 0) for (const it of S.fry) {
      if (it.held || it.lift != null || fryQ(it.t) !== 'ok') continue;
      const lifting = k => S.fry.filter(o => o.lift != null && o.kind === k).length;
      if (it.kind === 'stick' ? S.basket.filter(b => !b).length > lifting('stick') : !S.sugar && !lifting('ball')) { it.lift = 0; S.netT = LIFT_T; break; }
    }
  }
  // 从油锅捞出来：点它和捞篱都走这里；x 为空就是捞篱捞的，不弹字
  function fryOut(it, x, y) {
    const say = t => x != null && fx(x, y - 30, t, C.bad);
    if (it.kind === 'stick') { const i = S.basket.indexOf(null); if (i < 0) return say('竹筐满了'); S.basket[i] = { t: it.t }; }
    else { if (S.sugar) return say('糖盘上还有一份'); S.sugar = { stage: 'plain' }; }
    S.fry.splice(S.fry.indexOf(it), 1);
  }
  function drawNet(c) {
    if (!has('auto') || !SP().d_auto_fryBasket) return;
    // 捞篱：先往锅里探下去，再抬起来回到立着的位置
    const p = S.netT > 0 ? 1 - S.netT / LIFT_T : 0, m = SP().d_auto_fryBasket, dir = AN().fryer.cx < m.x + m.ax ? -1 : 1;
    K.spRot(c, 'd_auto_fryBasket', p > 0 ? dir * Math.sin(Math.PI * p) * 1.5 : 0);
  }
  // 自动裹糖：签子立在锅里左右晃着转、上下点一点，旁边一只小圈走进度（和杯子接豆浆那只一样）
  function drawAutoDip(c) {
    const t = S.thl, a = AN().syrup[t.autoDip].p, ang = Math.sin(G.clock * 7) * 0.22, bob = Math.sin(G.clock * 11) * 2;
    paintSkewer(c, thlLook(t), a[0], a[1] + 2 + bob, Math.sin(ang) * 96, -Math.cos(ang) * 96, 8);
    ring(c, a[0] + 24, a[1] - 34, Math.min(1, t.dipT / THL.AUTO), '#7cc45a');
  }
  function drawJbArm(c) {
    if (!has('auto') || !SP().d_auto_armJb) return;
    const p = S.armT > 0 ? 1 - S.armT / ARM_T : 0, g = AN().griddle, m = SP().d_auto_armJb, dir = g.cx > m.x + m.ax ? 1 : -1;
    K.spRot(c, 'd_auto_armJb', p > 0 ? dir * Math.sin(Math.PI * p) * 1.0 : 0);
  }

  /* ---------- 画 ---------- */
  const BACK = ['griddle', 'sauce_sweet', 'sauce_spicy', 'bambooTray', 'bags', 'fryer', 'basket', 'sugarTray', 'ballBags'];
  function staticIds() { return Object.keys(SP()).filter(id => id !== 'counter' && !id.startsWith('d_')); }
  function drawStatic(c, which) {
    const ids = staticIds(), back = ids.filter(id => BACK.includes(id)), front = ids.filter(id => !BACK.includes(id));
    const hi = hintTargets(), br = 0.5 + 0.5 * Math.sin(G.clock * 2.1), glow = 0.5 + 0.4 * br;
    const draw = id => { if (!hi.ids.has(id)) return K.sp(c, id); K.spGlow(c, id, glow, BIG.includes(id) ? 0 : 0.035 * Math.sin(G.clock * 2.1 + 0.9)); };
    if (which === 'back') { K.sp(c, 'counter'); back.forEach(draw); }
    else front.forEach(id => { if (id === 'syrupWarmer') potGlow(c, hi.pots, glow); draw(id); if (id === 'trash2' && K.movedDrags().some(d => K.overTrash(d.x, d.y))) { c.fillStyle = 'rgba(255,255,255,.18)'; const m = SP().trash2; c.fillRect(m.x, m.y, m.w, m.h * .4); } });
  }
  // 大件只亮不晃
  const BIG = ['griddle', 'skewerBoard', 'syrupWarmer', 'fryer', 'trash2'];
  // 下一步该碰的东西：和原来的逐步提示一一对上
  function hintTargets() {
    const ids = new Set(), pots = [];
    const j = S.jb;
    if (j) {
      if (j.stage === 'blob' || j.stage === 'spread') ids.add('griddle');          // 在饼铛上划圈摊开
      else if (!j.eggDrop) ids.add('bin2_egg');                                     // 打个蛋
      else if (j.egg < 1) ids.add('griddle');                                       // 划圈把蛋抹开
      else if (!j.flipped) ids.add('griddle');                                      // 点一下翻面
      else if (!j.sauce) { ids.add('sauce_sweet'); ids.add('sauce_spicy'); }       // 刷酱
      else if (!j.crisp) { ids.add('top_crisp'); if (S.basket.some(Boolean)) ids.add('basket'); }   // 放薄脆或油条
      else { ids.add('bags'); ids.add('griddle'); }                                 // 加料，好了点纸袋或再点一下饼
    }
    const t = S.thl;
    if (t && !K.dragged('thl') && !t.autoDip) {   // 锅里自己裹着的时候不催
      if (!t.coat) {
        if (canFlat(t)) ids.add('skewerBoard');                                     // 点签子压扁
        else if (t.flat && !t.topper) { ids.add('fruit_strawberry'); ids.add('fruit_blueberry'); }   // 点草莓或蓝莓铺上
        else pots.push(...coatsOpen());                                             // 拖进糖锅按住蘸糖
      } else if (t.coatQ === 'burnt') ids.add('trash2');                            // 熬糊了，扔掉吧
      else ids.add('skewerBoard');                                                  // 点签子插好
    }
    if (S.sugar && !K.dragged('sugar')) {
      if (S.sugar.stage === 'plain') ids.add('sugarTray');                         // 点一下滚糖
      else if (S.sugar.stage === 'sugared') ids.add('ballBags');                   // 点纸袋装袋
    }
    return { ids, pots };
  }
  // 糖锅是保温座那张图的一部分：在座子底下垫一圈椭圆的光
  function potGlow(c, pots, glow) {
    if (!pots.length) return;
    const k = c.getTransform().a, far = 4000, sy = AN().syrup;
    c.save(); c.shadowColor = `rgba(255,176,82,${glow})`; c.shadowBlur = (8 + 8 * glow) * k; c.shadowOffsetX = far * k; c.fillStyle = '#000';
    for (const p of pots) { const a = sy[p].p; for (let i = 0; i < 2; i++) { c.beginPath(); c.ellipse(a[0] - far, a[1] + 6, 17, 15, 0, 0, 7); c.fill(); } }
    c.restore();
  }
  // 煎饼：在饼铛的椭圆里画。半径按「摊开」长大；颜色按步骤和火候
  const rnd01 = s => { const x = Math.sin(s * 127.1) * 43758.5; return x - Math.floor(x); };
  function drawCrepe(c, j, cx, cy, rx, ry, small = false) {
    const R = rx * 0.86, kr = ry / rx;
    c.save(); c.translate(cx, cy); c.scale(1, kr);
    if (j.stage === 'blob' || j.stage === 'spread') {
      // 面糊：刮板扫到哪儿，哪儿的边就推到当前半径；没扫到的地方还停在原处，所以中途是一条螺旋边
      const bins = j.bins || new Array(NB).fill(0.16), rmax = R * Math.max(...bins);
      const g = c.createRadialGradient(0, 0, rmax * 0.2, 0, 0, rmax); g.addColorStop(0, 'rgba(250,246,236,.98)'); g.addColorStop(0.85, 'rgba(243,236,220,.95)'); g.addColorStop(1, 'rgba(236,226,206,.8)');
      c.fillStyle = g; binPath(c, bins, R); c.fill();
      c.strokeStyle = 'rgba(214,200,172,.8)'; c.lineWidth = small ? 0.5 : 1; binPath(c, bins, R); c.stroke();
      spiral(c, j.path, R, 'rgba(200,184,152,.6)', small ? 0.6 : 1.1);
    } else {
      const flipped = j.flipped;
      // 一张正圆的饼：未翻面看见面糊和蛋；翻面看见烙出的那面
      if (!flipped) {
        c.fillStyle = 'rgba(244,238,224,.97)'; c.beginPath(); c.arc(0, 0, R, 0, 7); c.fill();
        if (j.path) spiral(c, j.path, R, 'rgba(200,184,152,.55)', small ? 0.6 : 1.1);
        else { c.strokeStyle = 'rgba(205,190,160,.4)'; c.lineWidth = small ? 0.6 : 1; for (let q = R * 0.25; q < R; q += R * 0.11) { c.beginPath(); c.arc(0, 0, q, j.seed, j.seed + 5.6); c.stroke(); } }
        if (j.eggDrop) {
          const er = R * (0.18 + 0.78 * Math.min(1, j.egg));
          if (j.egg < 0.05) { c.fillStyle = '#fbf4e6'; c.beginPath(); c.arc(0, 0, R * 0.2, 0, 7); c.fill(); c.fillStyle = '#f4a52a'; c.beginPath(); c.arc(0, 0, R * 0.09, 0, 7); c.fill(); }
          else if (j.eggBins) {   // 蛋液跟着刮板走：抹到哪儿黄到哪儿，上面是刮出的黄白螺旋纹
            c.save(); c.beginPath(); c.arc(0, 0, R * 0.97, 0, 7); c.clip();
            c.fillStyle = 'rgba(246,190,70,.5)'; binPath(c, j.eggBins, R); c.fill();
            spiral(c, j.eggPath, R, 'rgba(240,160,30,.75)', R * 0.05, 0.9); spiral(c, j.eggPath, R, 'rgba(255,244,210,.8)', R * 0.025, 0.7);
            c.restore(); }
          else { c.save(); c.beginPath(); c.arc(0, 0, R * 0.97, 0, 7); c.clip(); for (let i = 0; i < 22; i++) {   // 抹开的蛋液：黄白相间的纹
            const a = rnd01(j.seed + i) * 6.28, d = er * Math.sqrt(rnd01(j.seed * 3 + i)), br = R * (0.08 + 0.1 * rnd01(i + j.seed * 7));
            c.fillStyle = i % 3 ? 'rgba(244,182,52,.55)' : 'rgba(255,240,200,.6)'; c.beginPath(); c.ellipse(Math.cos(a) * d, Math.sin(a) * d, br * 1.4, br, a, 0, 7); c.fill();
          } c.restore(); }
        }
      } else {
        const q = j.tA < JB.A_OK ? j.tA / JB.A_OK : j.tA < JB.A_BURN ? 1 : 2;
        c.fillStyle = q < 1 ? '#f2ead6' : q < 2 ? '#efdcae' : '#a86a34'; c.beginPath(); c.arc(0, 0, R, 0, 7); c.fill();
        // 烙出来的浅金斑点；过火发褐
        for (let i = 0; i < 30; i++) { const a = rnd01(j.seed + i * 2) * 6.28, d = R * 0.9 * Math.sqrt(rnd01(j.seed + i * 5)), br = R * (0.04 + 0.06 * rnd01(i));
          c.fillStyle = q >= 2 ? 'rgba(80,40,15,.55)' : `rgba(214,150,60,${0.15 + 0.45 * Math.min(1, q)})`; c.beginPath(); c.ellipse(Math.cos(a) * d, Math.sin(a) * d, br * 1.3, br, a, 0, 7); c.fill(); }
        // 刷的酱：一圈宽笔触
        if (j.sauce) { c.strokeStyle = j.sauce === 'sweet' ? 'rgba(92,44,22,.85)' : 'rgba(200,52,32,.85)'; c.lineWidth = R * 0.12; c.lineCap = 'round';
          c.beginPath(); c.arc(0, 0, R * 0.45, 0.3, 5.6); c.stroke(); c.beginPath(); c.arc(0, 0, R * 0.2, 2, 6); c.stroke(); }
        if (!small) paintToppings(c, j, R);
      }
    }
    c.restore();
  }
  const NB = 72;
  function binPath(c, bins, R) {
    c.beginPath();
    for (let i = 0; i <= NB; i++) { const a = i / NB * 6.2832, b = bins[i % NB], b0 = bins[(i + NB - 1) % NB], b1 = bins[(i + 1) % NB], r = R * (b * 0.5 + (b0 + b1) * 0.25); c[i ? 'lineTo' : 'moveTo'](Math.cos(a) * r, Math.sin(a) * r); }
    c.closePath();
  }
  // 刮痕：刮板走过的路线，每一点是（角度，当时推到的半径）
  function spiral(c, path, R, col, w, k = 0.93) {
    if (!path || path.length < 2) return;
    c.strokeStyle = col; c.lineWidth = w; c.lineCap = 'round'; c.beginPath();
    path.forEach(([a, l], i) => c[i ? 'lineTo' : 'moveTo'](Math.cos(a) * R * l * k, Math.sin(a) * R * l * k)); c.stroke();
  }
  // 刮板扫过 da 弧度：一小步一小步走，每一步把扫到的那一格推到当前半径
  function sweep(j, da) {
    const egg = !(j.stage === 'blob' || j.stage === 'spread');
    if (egg && !(j.eggDrop && j.egg < 1)) return;
    if (!egg && !j.bins) { j.bins = new Array(NB).fill(0.16); j.path = []; }
    if (egg && !j.eggBins) { j.eggBins = new Array(NB).fill(0); j.eggPath = []; }
    const n = Math.max(1, Math.ceil(Math.abs(da) / 0.04)), st = da / n;
    for (let i = 0; i < n; i++) {
      j.scrA += st; const b = (((Math.round(j.scrA / 6.2832 * NB)) % NB) + NB) % NB;
      if (!egg) { j.stage = 'spread'; j.spread = Math.min(1, j.spread + Math.abs(st) / (6.2832 * SCRAPE_TURNS)); const l = 0.16 + 0.84 * j.spread;
        for (const q of [b - 1, b, b + 1]) { const k = (q + NB) % NB; j.bins[k] = Math.max(j.bins[k], l); }
        j.path.push([j.scrA, l]); if (j.path.length > 600) j.path.shift();
        if (j.spread >= 1) { j.bins.fill(1); j.stage = 'sheet'; j.auto = 0; return; } }
      else { j.egg = Math.min(1, j.egg + Math.abs(st) / (6.2832 * EGG_TURNS)); const l = 0.18 + 0.78 * j.egg;
        for (const q of [b - 1, b, b + 1]) { const k = (q + NB) % NB; j.eggBins[k] = Math.max(j.eggBins[k], l); }
        j.eggPath.push([j.scrA, l]); if (j.eggPath.length > 400) j.eggPath.shift();
        if (j.egg >= 1) { j.eggBins.fill(0.96); j.stage = 'egged'; j.auto = 0; return; } }
    }
  }
  const scraping = j => !!j && (j.auto > 0 || K.allDrags().some(d => d.scrape));
  // 竹蜻蜓：在用的时候一端抵着圆心，横板搭在面糊上像指针一样转；不用的时候斜靠在饼铛右下沿
  function drawScraper(c, g, j) {
    const kr = g.ry / g.rx, R = g.rx * 0.86;
    let a = 0, x0, y0, x1, y1;
    if (scraping(j)) { a = j.scrA; x0 = g.cx; y0 = g.cy; x1 = g.cx + Math.cos(a) * R * 1.04; y1 = g.cy + Math.sin(a) * R * 1.04 * kr; }
    else {   // 放回原位：横搭在饼铛右下沿，和饼不打架
      const t = 0.62, cx = g.cx + Math.cos(t) * g.rx * 0.98, cy = g.cy + Math.sin(t) * g.ry * 0.98, tx = -Math.sin(t) * g.rx, ty = Math.cos(t) * g.ry, tl = Math.hypot(tx, ty), L = g.rx * 0.3;
      x0 = cx - tx / tl * L; y0 = cy - ty / tl * L; x1 = cx + tx / tl * L; y1 = cy + ty / tl * L; a = Math.atan2(ty, tx);
    }
    const mx = (x0 + x1) / 2, my = (y0 + y1) / 2;
    c.save(); c.lineCap = 'round';
    c.strokeStyle = 'rgba(40,30,25,.25)'; c.lineWidth = 6; c.beginPath(); c.moveTo(x0 + 2, y0 + 3); c.lineTo(x1 + 2, y1 + 3); c.stroke();
    c.strokeStyle = '#a8773e'; c.lineWidth = 5; c.beginPath(); c.moveTo(x0, y0); c.lineTo(x1, y1); c.stroke();
    c.strokeStyle = '#d9a866'; c.lineWidth = 2.6; c.beginPath(); c.moveTo(x0, y0 - 1); c.lineTo(x1, y1 - 1); c.stroke();
    // 竖着的把手：从横板中间立起来
    const hx = mx + Math.cos(a + 1.57) * 3, hy = my - 15;
    c.strokeStyle = '#a8773e'; c.lineWidth = 4; c.beginPath(); c.moveTo(mx, my); c.lineTo(hx, hy); c.stroke();
    c.strokeStyle = '#e0b476'; c.lineWidth = 1.8; c.beginPath(); c.moveTo(mx - 0.8, my); c.lineTo(hx - 0.8, hy); c.stroke();
    c.restore();
  }

  // 料真的铺在饼上：生菜盖下半边，薄脆或油条横在中间，肉一段段排开，最后葱花香菜各撒一小片
  const TOP_ORDER = ['lettuce', 'crisp', 'youtiao', 'potato', 'floss', 'chicken', 'loin', 'ham', 'scallion', 'cilantro'];
  function paintToppings(c, j, R) {
    const have = new Set([j.crisp, ...j.adds, j.scallion ? 'scallion' : null, j.cilantro ? 'cilantro' : null].filter(Boolean));
    for (const k of TOP_ORDER) if (have.has(k)) paintTop(c, k, R, j.seed);
  }
  const edge = (c, col, w) => { c.strokeStyle = col; c.lineWidth = w; c.stroke(); };
  function paintTop(c, k, R, seed) {
    const r = i => rnd01(seed * 13 + i * 7.1 + k.length);
    c.save(); c.lineJoin = 'round'; c.lineCap = 'round';
    if (k === 'lettuce') {   // 一整片生菜，盖住下半张饼，边缘一圈波浪
      c.beginPath();
      for (let i = 0; i <= 60; i++) { const a = -0.15 + i / 60 * (Math.PI + 0.3), w = R * (0.8 + 0.06 * Math.sin(i * 1.3) + 0.03 * Math.sin(i * 4.1)); c.lineTo(Math.cos(a) * w, Math.sin(a) * w + R * 0.04); }
      c.closePath(); c.fillStyle = '#8fcd5c'; c.fill(); edge(c, '#5d9e36', R * 0.025);
      c.strokeStyle = 'rgba(225,245,200,.9)'; c.lineWidth = R * 0.03; c.beginPath(); c.moveTo(-R * 0.62, R * 0.12); c.quadraticCurveTo(0, R * 0.5, R * 0.62, R * 0.12); c.stroke();
      for (let i = 0; i < 5; i++) { const x = -R * 0.45 + i * R * 0.22; c.beginPath(); c.moveTo(x, R * 0.3); c.lineTo(x + R * 0.06, R * 0.6); c.stroke(); }
    }
    if (k === 'crisp') {     // 一大片金黄薄脆斜横在中间，带鼓起的小泡
      c.rotate(-0.12); c.beginPath(); c.moveTo(-R * 0.72, -R * 0.2); c.lineTo(R * 0.7, -R * 0.24); c.lineTo(R * 0.74, R * 0.2); c.lineTo(-R * 0.7, R * 0.24); c.closePath();
      c.fillStyle = '#eab456'; c.fill(); edge(c, '#b87a2a', R * 0.025);
      for (let i = 0; i < 18; i++) { c.fillStyle = i % 2 ? 'rgba(255,232,170,.85)' : 'rgba(196,130,50,.5)'; c.beginPath(); c.ellipse((r(i) - 0.5) * R * 1.3, (r(i + 20) - 0.5) * R * 0.34, R * 0.05, R * 0.035, 0, 0, 7); c.fill(); }
    }
    if (k === 'youtiao') {   // 一根油条，两股并排，横穿整张饼
      c.rotate(-0.1);
      for (const dy of [-0.1, 0.1]) { c.beginPath(); c.ellipse(0, dy * R, R * 0.82, R * 0.12, 0, 0, 7); c.fillStyle = '#e0a14a'; c.fill(); edge(c, '#a8682a', R * 0.025);
        c.fillStyle = 'rgba(255,225,150,.75)'; for (let i = 0; i < 9; i++) { c.beginPath(); c.ellipse(-R * 0.64 + i * R * 0.16, dy * R - R * 0.03, R * 0.04, R * 0.025, 0, 0, 7); c.fill(); } }
    }
    if (k === 'potato') {    // 土豆丝：左上一小堆细条
      c.strokeStyle = '#f2d36e'; c.lineWidth = R * 0.035;
      for (let i = 0; i < 22; i++) { const x = -R * 0.55 + r(i) * R * 0.35, y = -R * 0.55 + r(i + 30) * R * 0.3, a = r(i + 60) * 3; c.beginPath(); c.moveTo(x, y); c.lineTo(x + Math.cos(a) * R * 0.26, y + Math.sin(a) * R * 0.26); c.stroke(); }
    }
    if (k === 'floss') {     // 肉松：右上一团蓬松的
      for (let i = 0; i < 70; i++) { c.fillStyle = i % 3 ? '#d29a4c' : '#f0c878'; c.beginPath(); const a = r(i) * 6.28, d = Math.sqrt(r(i + 70)) * R * 0.24; c.ellipse(R * 0.3 + Math.cos(a) * d, -R * 0.5 + Math.sin(a) * d * 0.8, R * 0.05, R * 0.03, a, 0, 7); c.fill(); }
    }
    if (k === 'chicken') {   // 三根鸡柳，裹着粉炸成金棕色
      for (let i = 0; i < 3; i++) { c.save(); c.translate(-R * 0.5 + i * R * 0.2, R * 0.48); c.rotate(-0.35 + i * 0.25);
        c.beginPath(); c.ellipse(0, 0, R * 0.09, R * 0.27, 0, 0, 7); c.fillStyle = '#cf8630'; c.fill(); edge(c, '#8e5418', R * 0.02);
        c.fillStyle = 'rgba(250,205,120,.8)'; for (let q = 0; q < 4; q++) { c.beginPath(); c.arc((r(i * 5 + q) - 0.5) * R * 0.09, (q - 1.5) * R * 0.11, R * 0.025, 0, 7); c.fill(); } c.restore(); }
    }
    if (k === 'loin') {      // 两片里脊：深褐色的大薄片，烤出的纹
      for (let i = 0; i < 2; i++) { c.save(); c.translate(R * 0.42 + i * R * 0.05, R * 0.02 + i * R * 0.34); c.rotate(0.35 - i * 0.2);
        c.beginPath(); c.moveTo(-R * 0.26, -R * 0.12); c.quadraticCurveTo(0, -R * 0.2, R * 0.26, -R * 0.1); c.quadraticCurveTo(R * 0.3, R * 0.06, R * 0.22, R * 0.13); c.quadraticCurveTo(0, R * 0.18, -R * 0.24, R * 0.12); c.closePath();
        c.fillStyle = '#74391a'; c.fill(); edge(c, '#4a2210', R * 0.02);
        c.strokeStyle = 'rgba(176,104,58,.8)'; c.lineWidth = R * 0.022; for (let q = -1; q <= 1; q++) { c.beginPath(); c.moveTo(-R * 0.18, q * R * 0.06 - R * 0.02); c.lineTo(R * 0.18, q * R * 0.06 + R * 0.02); c.stroke(); } c.restore(); }
    }
    if (k === 'ham') {       // 一根火腿肠切成段，一排斜着摆开，切面朝上看得到
      for (let i = 0; i < 5; i++) { const x = -R * 0.6 + i * R * 0.2, y = -R * 0.28 + i * R * 0.02;
        c.save(); c.translate(x, y); c.rotate(0.3);
        c.beginPath(); K.rr(c, -R * 0.08, -R * 0.1, R * 0.16, R * 0.2, R * 0.05); c.fillStyle = '#d9445e'; c.fill(); edge(c, '#9e2438', R * 0.018);
        c.beginPath(); c.ellipse(R * 0.04, 0, R * 0.045, R * 0.09, 0, 0, 7); c.fillStyle = '#f7a0b0'; c.fill(); c.restore(); }
    }
    if (k === 'scallion') {  // 葱花：右边撒一小片，绿的白的小圈
      for (let i = 0; i < 30; i++) { const a = r(i) * 6.28, d = Math.sqrt(r(i + 90)) * R * 0.3; c.strokeStyle = i % 4 ? '#3f9a28' : '#d7eab0'; c.lineWidth = R * 0.025;
        c.beginPath(); c.arc(R * 0.45 + Math.cos(a) * d, -R * 0.15 + Math.sin(a) * d, R * 0.04, 0, 7); c.stroke(); }
    }
    if (k === 'cilantro') {  // 香菜：左边撒一小片，带茎的小叶子
      for (let i = 0; i < 16; i++) { const a = r(i + 3) * 6.28, d = Math.sqrt(r(i + 50)) * R * 0.28; c.save(); c.translate(-R * 0.45 + Math.cos(a) * d, R * 0.05 + Math.sin(a) * d); c.rotate(r(i) * 6);
        c.strokeStyle = '#6aa84a'; c.lineWidth = R * 0.015; c.beginPath(); c.moveTo(0, 0); c.lineTo(-R * 0.08, 0); c.stroke();
        c.fillStyle = i % 3 ? '#2f7a22' : '#3f9a2c'; for (const [dx, dy] of [[0, 0], [R * 0.05, -R * 0.03], [R * 0.05, R * 0.03]]) { c.beginPath(); c.ellipse(dx, dy, R * 0.04, R * 0.032, 0, 0, 7); c.fill(); } c.restore(); }
    }
    c.restore();
  }
  // 单子卡上的料：小图放大一档，形状互相分得开（火腿肠是粉红圆段，里脊是深褐色片）
  function paintIcon(c, k, x, y, s) {
    c.save(); c.translate(x, y);
    if (k.startsWith('sauce_')) { c.fillStyle = k === 'sauce_sweet' ? '#5a2c18' : '#c8341e'; c.beginPath(); c.ellipse(0, 0, s * 0.44, s * 0.22, -0.2, 0, 7); c.fill(); c.fillStyle = 'rgba(255,255,255,.35)'; c.beginPath(); c.ellipse(-s * 0.15, -s * 0.06, s * 0.12, s * 0.05, -0.2, 0, 7); c.fill(); }
    else if (k === 'crisp') { c.fillStyle = '#e3a84a'; K.rr(c, -s * 0.4, -s * 0.26, s * 0.8, s * 0.52, s * 0.06); c.fill(); c.fillStyle = 'rgba(255,230,160,.8)'; for (const [dx, dy] of [[-0.2, -0.1], [0.15, 0.05], [-0.05, 0.12], [0.22, -0.12]]) { c.beginPath(); c.arc(dx * s, dy * s, s * 0.05, 0, 7); c.fill(); } }
    else if (k === 'youtiao') { for (const dy of [-0.1, 0.1]) { c.fillStyle = '#dc9a3c'; K.rr(c, -s * 0.46, dy * s - s * 0.1, s * 0.92, s * 0.2, s * 0.1); c.fill(); } }
    else if (k === 'ham') { for (const dx of [-0.28, 0, 0.28]) { c.fillStyle = '#e8607a'; c.beginPath(); c.arc(dx * s, 0, s * 0.16, 0, 7); c.fill(); c.fillStyle = '#f7a4b2'; c.beginPath(); c.arc(dx * s, 0, s * 0.09, 0, 7); c.fill(); } }
    else if (k === 'loin') { c.rotate(-0.3); c.fillStyle = '#6e3416'; K.rr(c, -s * 0.42, -s * 0.2, s * 0.84, s * 0.4, s * 0.1); c.fill(); c.strokeStyle = 'rgba(170,100,60,.8)'; c.lineWidth = s * 0.05; for (const q of [-0.07, 0.07]) { c.beginPath(); c.moveTo(-s * 0.3, q * s); c.lineTo(s * 0.3, q * s + s * 0.03); c.stroke(); } }
    else if (k === 'chicken') { for (const dx of [-0.24, 0, 0.24]) { c.save(); c.translate(dx * s, 0); c.rotate(0.3); c.fillStyle = '#d4892c'; K.rr(c, -s * 0.08, -s * 0.3, s * 0.16, s * 0.6, s * 0.08); c.fill(); c.restore(); } }
    else if (k === 'lettuce') { c.fillStyle = '#70b84a'; c.beginPath(); for (let i = 0; i <= 24; i++) { const a = i / 24 * 6.28, rr2 = s * (0.36 + 0.06 * Math.sin(i * 2.6)); c.lineTo(Math.cos(a) * rr2, Math.sin(a) * rr2 * 0.8); } c.fill(); c.strokeStyle = '#c8eba0'; c.lineWidth = s * 0.04; c.beginPath(); c.moveTo(-s * 0.25, s * 0.15); c.lineTo(s * 0.25, -s * 0.15); c.stroke(); }
    else if (k === 'floss') { for (let i = 0; i < 26; i++) { c.fillStyle = i % 3 ? '#d6a050' : '#f0c878'; c.beginPath(); c.arc((rnd01(i) - 0.5) * s * 0.7, (rnd01(i + 9) - 0.5) * s * 0.45, s * 0.07, 0, 7); c.fill(); } }
    else if (k === 'potato') { c.strokeStyle = '#efcf6c'; c.lineWidth = s * 0.05; c.lineCap = 'round'; for (let i = 0; i < 9; i++) { const y0 = (rnd01(i) - 0.5) * s * 0.4; c.beginPath(); c.moveTo(-s * 0.38, y0); c.lineTo(s * 0.38, y0 + (rnd01(i + 4) - 0.5) * s * 0.2); c.stroke(); } }
    else if (k === 'scallion') { for (let i = 0; i < 9; i++) { c.strokeStyle = i % 3 ? '#4aa52c' : '#b8dc8a'; c.lineWidth = s * 0.05; c.beginPath(); c.arc((rnd01(i) - 0.5) * s * 0.7, (rnd01(i + 3) - 0.5) * s * 0.5, s * 0.08, 0, 7); c.stroke(); } }
    else if (k === 'cilantro') { for (let i = 0; i < 7; i++) { c.save(); c.translate((rnd01(i) - 0.5) * s * 0.6, (rnd01(i + 5) - 0.5) * s * 0.45); c.rotate(i); c.fillStyle = i % 2 ? '#2f7a22' : '#3f9a2c'; c.beginPath(); c.ellipse(0, 0, s * 0.13, s * 0.08, 0, 0, 7); c.fill(); c.restore(); } }
    c.restore();
  }

  function cardTag(c, t, dot, x, y, k) {
    const fs = 9 * k; c.font = `${fs}px -apple-system,"PingFang SC","Noto Sans CJK SC",sans-serif`; const tw = c.measureText(t).width;
    c.fillStyle = dot; c.beginPath(); c.arc(x - tw / 2 - 2, y, 3.2 * k, 0, 7); c.fill(); c.strokeStyle = 'rgba(75,66,72,.45)'; c.lineWidth = 0.7; c.stroke();
    K.label(c, t, x + 3 * k, y, fs, C.ink);
  }
  // 单子卡上的一杯：豆浆杯身黄色带豆子，牛奶杯身蓝色带奶滴
  function paintCup(c, k, x, y, s) {
    c.save(); c.translate(x, y);
    c.fillStyle = '#fbf7f0'; c.strokeStyle = '#c9b49c'; c.lineWidth = 1; c.beginPath(); c.moveTo(-s * 0.32, -s * 0.42); c.lineTo(s * 0.32, -s * 0.42); c.lineTo(s * 0.24, s * 0.45); c.lineTo(-s * 0.24, s * 0.45); c.closePath(); c.fill(); c.stroke();
    c.fillStyle = k === 'soy' ? '#ead39c' : '#ffffff'; c.beginPath(); c.ellipse(0, -s * 0.4, s * 0.3, s * 0.07, 0, 0, 7); c.fill();
    c.fillStyle = k === 'soy' ? '#d9a441' : '#7fa6d6'; c.fillRect(-s * 0.28, -s * 0.05, s * 0.56, s * 0.22);
    c.fillStyle = '#fffdf9';
    if (k === 'soy') { c.beginPath(); c.ellipse(-s * 0.08, s * 0.06, s * 0.06, s * 0.045, 0.4, 0, 7); c.ellipse(s * 0.09, s * 0.06, s * 0.06, s * 0.045, -0.4, 0, 7); c.fill(); }
    else { c.beginPath(); c.moveTo(0, -s * 0.03); c.quadraticCurveTo(s * 0.08, s * 0.08, 0, s * 0.13); c.quadraticCurveTo(-s * 0.08, s * 0.08, 0, -s * 0.03); c.fill(); }
    c.restore();
  }

  /* ---------- 糖葫芦：2D 画一串 ---------- */
  // 一颗果子（r 为半径）；coat 糖衣、burnt 熬糊
  function paintFruit(c, k, x, y, r, coat) {
    c.save(); c.translate(x, y);
    if (k === 'strawberry') { c.fillStyle = '#ff3244'; c.beginPath(); c.moveTo(0, r * 1.15); c.bezierCurveTo(r * 1.25, r * 0.2, r * 0.9, -r, 0, -r * 0.85); c.bezierCurveTo(-r * 0.9, -r, -r * 1.25, r * 0.2, 0, r * 1.15); c.fill();
      c.fillStyle = '#ffd75a'; for (let i = 0; i < 6; i++) { c.beginPath(); c.arc((rnd01(i) - 0.5) * r, (rnd01(i + 2) - 0.3) * r, r * 0.07, 0, 7); c.fill(); }
      c.fillStyle = '#3c9a2c'; c.beginPath(); for (let i = 0; i < 5; i++) { const a = -Math.PI / 2 + (i - 2) * 0.5; c.moveTo(0, -r * 0.8); c.lineTo(Math.cos(a) * r * 0.6, -r * 0.8 + Math.sin(a) * r * 0.25 + r * 0.15); } c.lineTo(0, -r * 0.8); c.fill(); }
    else { c.fillStyle = { grape: '#a9d34a', hawthorn: '#a3121a', blueberry: '#3a3f8a' }[k]; c.beginPath(); c.arc(0, 0, r, 0, 7); c.fill();
      if (k === 'hawthorn') { c.fillStyle = 'rgba(240,190,150,.7)'; for (let i = 0; i < 5; i++) { c.beginPath(); c.arc((rnd01(i + 7) - 0.5) * r * 1.3, (rnd01(i + 1) - 0.5) * r * 1.3, r * 0.08, 0, 7); c.fill(); } }
      if (k === 'grape') { c.fillStyle = 'rgba(255,255,230,.55)'; c.beginPath(); c.ellipse(-r * 0.3, -r * 0.3, r * 0.3, r * 0.18, -0.6, 0, 7); c.fill(); } }
    if (coat === 'white' || coat === 'dark') {   // 白巧、黑巧只裹下面大半，上头露出果子
      c.save(); c.beginPath(); c.arc(0, 0, r * 1.06, 0, 7); c.clip(); c.fillStyle = coat === 'white' ? '#f8f0de' : '#4e2816';
      c.beginPath(); c.moveTo(-r * 1.2, r * 1.2); c.lineTo(-r * 1.2, -r * 0.05); for (let q = 0; q <= 6; q++) c.lineTo(-r * 1.2 + q * r * 0.4, -r * 0.05 + (q % 2 ? r * 0.22 : -r * 0.08)); c.lineTo(r * 1.2, r * 1.2); c.fill(); c.restore(); }
    if (coat === 'burnt') { c.fillStyle = 'rgba(60,30,12,.85)'; c.beginPath(); c.arc(0, 0, r * 1.08, 0, 7); c.fill(); }
    if (coat === 'rock') {   // 冰糖：果子本色外面一层透亮的糖壳，边上一圈亮、顶上一道大高光
      c.fillStyle = 'rgba(255,214,120,.22)'; c.beginPath(); c.arc(0, 0, r * 1.14, 0, 7); c.fill();
      c.strokeStyle = 'rgba(255,236,180,.95)'; c.lineWidth = Math.max(0.8, r * 0.12); c.beginPath(); c.arc(0, 0, r * 1.1, 0, 7); c.stroke();
      c.fillStyle = 'rgba(255,255,255,.9)'; c.beginPath(); c.ellipse(-r * 0.38, -r * 0.42, r * 0.36, r * 0.15, -0.7, 0, 7); c.fill();
      c.beginPath(); c.arc(r * 0.5, r * 0.45, r * 0.1, 0, 7); c.fill();
    } else if (coat) { c.fillStyle = 'rgba(255,255,255,.7)'; c.beginPath(); c.ellipse(-r * 0.35, -r * 0.4, r * 0.28, r * 0.12, -0.7, 0, 7); c.fill(); }
    c.restore();
  }
  // 点缀：酱线三层（深边、浅边、本色），落在什么颜色上都看得清；碎果仁带深色描边
  const DECO_COL = { cream: '#f2a81d', matcha: '#2d6a1e' };
  function decoLine(c, k, pts, w) {
    c.lineCap = 'round'; c.lineJoin = 'round';
    const path = () => { c.beginPath(); pts.forEach(([x, y], i) => c[i ? 'lineTo' : 'moveTo'](x, y)); };
    path(); c.strokeStyle = 'rgba(60,32,14,.75)'; c.lineWidth = w + 2.6; c.stroke();
    path(); c.strokeStyle = '#fff8e8'; c.lineWidth = w + 1.3; c.stroke();
    path(); c.strokeStyle = DECO_COL[k]; c.lineWidth = w; c.stroke();
  }
  function nutChip(c, x, y, s, a) {
    c.save(); c.translate(x, y); c.rotate(a); c.fillStyle = '#e2b26c'; c.strokeStyle = '#5a3414'; c.lineWidth = Math.max(0.6, s * 0.22);
    c.beginPath(); c.moveTo(-s, -s * 0.6); c.lineTo(s * 0.9, -s * 0.8); c.lineTo(s * 0.7, s * 0.7); c.lineTo(-s * 0.8, s * 0.6); c.closePath(); c.fill(); c.stroke(); c.restore();
  }
  // 一整串：tip 是签尖那头，dir 是从签尖指向把手的方向；fruit[0] 在签尖
  function paintSkewer(c, f, tx, ty, dx, dy, r) {
    const L = Math.hypot(dx, dy), ux = dx / L, uy = dy / L;
    c.strokeStyle = '#d8b878'; c.lineWidth = Math.max(1.2, r * 0.22); c.lineCap = 'round';
    c.beginPath(); c.moveTo(tx - ux * r * 0.6, ty - uy * r * 0.6); c.lineTo(tx + dx, ty + dy); c.stroke();
    const coat = f.coatQ === 'burnt' ? 'burnt' : f.coat || null;
    if (f.premium || f.flat) {
      // 高级款：四块压扁的山楂饼横穿在签子上，每块上面趴着半颗草莓或三颗蓝莓，再挤一道酱
      for (let i = 0; i < 4; i++) {
        const d = r * 1.3 + i * r * 2.3, x = tx + ux * d, y = ty + uy * d;
        c.save(); c.translate(x, y); c.rotate(Math.atan2(uy, ux));
        c.fillStyle = coat === 'burnt' ? '#3c1e0c' : '#a3121a'; c.beginPath(); c.ellipse(0, 0, r * 1.05, r * 1.6, 0, 0, 7); c.fill();
        c.fillStyle = 'rgba(240,190,150,.6)'; for (let q = 0; q < 4; q++) { c.beginPath(); c.arc((rnd01(i * 7 + q) - 0.5) * r * 1.2, (rnd01(i * 3 + q + 2) - 0.5) * r * 2.2, r * 0.1, 0, 7); c.fill(); }
        c.restore();
        if (f.topper === 'strawberry') paintFruit(c, 'strawberry', x, y, r * 0.72, null);
        else if (f.topper === 'blueberry') for (const o of [-0.7, 0, 0.7]) paintFruit(c, 'blueberry', x - uy * o * r, y + ux * o * r, r * 0.42, null);
        if (coat === 'rock' || coat === 'white' || coat === 'dark') { c.fillStyle = coat === 'white' ? 'rgba(250,243,228,.35)' : coat === 'dark' ? 'rgba(78,40,22,.4)' : 'rgba(242,184,74,.3)'; c.beginPath(); c.ellipse(x, y, r * 1.6, r * 1.15, Math.atan2(uy, ux) + Math.PI / 2, 0, 7); c.fill();
          c.fillStyle = 'rgba(255,255,255,.7)'; c.beginPath(); c.ellipse(x - r * 0.6, y - r * 0.5, r * 0.35, r * 0.12, -0.5, 0, 7); c.fill(); }
      }
      if (f.deco === 'cream' || f.deco === 'matcha' || f.deco === 'nuts') {
        const L = r * 1.3 + 3 * r * 2.3;
        if (f.deco === 'nuts') { for (let q = 0; q < 14; q++) { const d = rnd01(q) * L, o = (rnd01(q + 30) - 0.5) * r * 2.2; nutChip(c, tx + ux * d - uy * o, ty + uy * d + ux * o, r * 0.24, q); } }
        else { const pts = []; for (let q = 0; q <= 20; q++) { const d = r * 0.4 + q / 20 * L, o = Math.sin(q * 1.7) * r * 1.1; pts.push([tx + ux * d - uy * o, ty + uy * d + ux * o]); } decoLine(c, f.deco, pts, Math.max(1.4, r * 0.34)); }
      }
      return;
    }
    f.fruits.forEach((k, i) => {
      const step = r * 2.05, x = tx + ux * (r + i * step), y = ty + uy * (r + i * step);
      paintFruit(c, k, x, y, k === 'blueberry' ? r * 0.8 : k === 'hawthorn' ? r * 0.9 : r, coat);
      if (f.deco === 'nuts') for (let q = 0; q < 5; q++) nutChip(c, x + (rnd01(i * 9 + q) - 0.5) * r * 1.4, y + (rnd01(i * 5 + q + 1) - 0.5) * r * 1.4, r * 0.2, q);
      if (f.deco === 'cream' || f.deco === 'matcha') { const pts = []; for (let q = 0; q <= 8; q++) { const t = q / 8; pts.push([x - r * 0.85 + t * r * 1.7, y - r * 0.25 + Math.sin(t * Math.PI) * r * 0.75]); } decoLine(c, f.deco, pts, Math.max(1.3, r * 0.32)); }
    });
  }
  function drawTopIcon(c, k, x, y, w, h) {
    const id = k === 'youtiao' ? 'd_stick_1' : 'd_icon_' + k, m = SP()[id]; if (!m) return;
    K.drawFit(c, [K.part(id, m.ax, m.ay)], x, y, w, h);
  }
  function drawDynamic(c, which) {
    if (which === 'front') return drawFront(c);
    const an = AN();
    // 饼铛
    const jbHeld = K.movedDrags().some(d => d.src.type === 'jb' && !d.scrape);
    if (!S.jb || jbHeld) { drawScraper(c, an.griddle, null); drawJbArm(c); }
    if (S.jb && !jbHeld) {
      const g = an.griddle, j = S.jb;
      // 翻面：前半程掀起原来那面、压扁，后半程翻过来的那面落下
      const ph = j.flipAnim ? 1 - j.flipAnim / 0.3 : 1, lift = j.flipAnim ? Math.sin(ph * Math.PI) * 16 : 0, sy = j.flipAnim ? Math.max(0.06, Math.abs(Math.cos(ph * Math.PI))) : 1;
      c.save(); c.translate(g.cx, g.cy - lift); c.scale(1, sy); c.translate(-g.cx, -g.cy);
      drawCrepe(c, j.flipAnim && ph < 0.5 ? Object.assign({}, j, { flipped: false }) : j, g.cx, g.cy, g.rx, g.ry); c.restore();
      drawScraper(c, g, j);
      drawJbArm(c);
      const a = jbSide(j.tA, JB.A_OK, JB.A_BURN), b = jbSide(j.tB, JB.B_OK, JB.B_BURN);
      if (j.stage !== 'blob' && j.stage !== 'spread') {   // 两面熟没熟，和第一家锅里那根小条一样
        const seg = (dx, q) => { c.fillStyle = q === 'raw' ? '#b9aea4' : q === 'ok' ? '#9db68c' : '#3b302b'; K.rr(c, g.cx + dx, g.cy + g.ry + 4, 14, 4, 2); c.fill(); };
        seg(-16, a); seg(2, j.flipped ? b : 'raw');
      }
      if (a === 'burnt' || b === 'burnt' || j.tA > JB.A_BURN - 2 || j.tB > JB.B_BURN - 2) K.drawSmoke(c, g.cx, g.cy - 6, 34, G.clock, 1);
      // 划圈时手盖在饼上、手掌在饼下面：进度条放在饼铛上沿
      if (scraping(j) && (j.stage === 'blob' || j.stage === 'spread' || (j.eggDrop && j.egg < 1))) {
        const sp = j.stage === 'blob' || j.stage === 'spread', v = sp ? j.spread : j.egg, bw = 110, bx = g.cx - bw / 2, by = g.cy - g.ry - 16;
        c.fillStyle = 'rgba(255,253,249,.95)'; K.rr(c, bx - 8, by - 17, bw + 16, 30, 9); c.fill();
        K.label(c, sp ? '摊开面糊' : '抹开蛋液', g.cx, by - 7, 10, C.ink);
        c.fillStyle = '#e8e0d6'; K.rr(c, bx, by, bw, 6, 3); c.fill(); c.fillStyle = '#7cc45a'; K.rr(c, bx, by, Math.max(6, bw * v), 6, 3); c.fill();
      }

    }
    // 竹托上装好袋的
    [2, 0, 1].forEach(i => { const it = S.tray[i]; if (i >= trayCap() || !it || K.dragged('tray', s => s.i === i)) return;   // 后排那份先画
      const a = trayPos(i); K.drawParts(c, [K.part('d_jbbag', a[0], a[1], 0.95)]); });
    // 油锅里的
    S.fry.forEach((it, i) => { if (it.held) return; const a = an.fryer.slots[i % 4], s = a.sx / an.fryer.ref.sx, up = it.lift != null ? Math.sin(Math.min(1, it.lift / LIFT_T) * Math.PI / 2) * 22 : 0;
      K.drawParts(c, [K.part(`d_${it.kind === 'stick' ? 'stick' : 'balls'}_${fryState(it.t)}`, a.p[0], a.p[1] - up, s * (it.kind === 'stick' ? 0.85 : 1))]);
      if (it.t > FRY.DARK - 1) K.drawSmoke(c, a.p[0], a.p[1] - 6, 18, G.clock, Math.min(1, (it.t - FRY.DARK + 1) / 2)); });
    drawNet(c);
    // 竹筐里的油条
    S.basket.forEach((it, i) => { if (!it || K.dragged('basket', s => s.i === i)) return;
      const a = an.basket[i]; K.drawParts(c, [K.part('d_stick_1', a.p[0], a.p[1], 0.8)]); });
    // 白糖盘上的那份糖球
    if (S.sugar && !K.dragged('sugar')) {
      const a = an.sugar, id = S.sugar.stage === 'bagged' ? 'd_ballbag' : S.sugar.stage === 'sugared' ? 'd_balls_sugar' : 'd_balls_1';
      K.drawParts(c, [K.part(id, a.p[0], a.p[1], id === 'd_balls_1' ? a.sx / an.fryer.ref.sx : 1)]);
    }
  }
  // 糖葫芦和饮料在前排，等前排的盆碗画完再画
  function drawFront(c) {
    const an = AN();
    // 串签板上正在做的那串
    if (S.thl && !K.dragged('thl') && !S.thl.autoDip) { const m = SP().skewerBoard, y = m.y + m.h * 0.4; paintSkewer(c, thlLook(S.thl), m.x + 44, y, m.w - 54, -5, 10.5); }
    // 草靶上插着的：签子往下扎进草里，果子在上头
    strawSlots().map(i => [i, an.straw[i]]).sort((u, v) => u[1].base[1] - v[1].base[1]).forEach(([i, a]) => {
      const f = S.straw[i]; if (!f || K.dragged('straw', s => s.i === i)) return;
      const q = strawGeom(i, f); paintSkewer(c, f, q.tip[0], q.tip[1], q.dx, q.dy, q.r);
    });
    potDecor(c);
    if (S.thl && S.thl.autoDip) drawAutoDip(c);
    if (has('auto')) for (const k of ['soy', 'milk']) { const on = Object.values(S.cups).some(cu => cu && cu.kind === k && cu.fill < 1); K.sp(c, `d_auto_lamp_${k}_${on ? 'on' : 'off'}`); }
    // 杯垫上的杯子
    for (const k in S.cups) { const cu = S.cups[k]; if (!cu || K.dragged('cup', s => s.k === k)) continue;
      const a = an.cups[k].p; K.drawParts(c, [K.part(cu.fill >= 1 ? 'd_cup_' + cu.kind : 'd_cup_empty', a[0], a[1])]);
      if (cu.fill < 1) ring(c, a[0], a[1] - 40, cu.fill, cu.kind === 'soy' ? '#c9963e' : '#7fa6d6'); }
  }
  function ring(c, x, y, f, col) {
    c.lineWidth = 3; c.strokeStyle = 'rgba(75,66,72,.18)'; c.beginPath(); c.arc(x, y, 7, 0, 7); c.stroke();
    c.strokeStyle = col; c.beginPath(); c.arc(x, y, 7, -Math.PI / 2, -Math.PI / 2 + f * 6.283); c.stroke();
  }
  // 草靶上的串：签子长度按「果子最高不碰后面的糖锅」来定
  // 签尖往外撇开成一把扇子：四串时签尖横向间隔 30，两串时 36，每串都能单独点到
  // 签根也在草把顶上摊开：四串时根间隔 18
  const STRAW_FAN = { 4: { 0: -45, 1: -15, 3: 15, 2: 45 }, 2: { 0: -18, 2: 18 } }, STRAW_ROOT = { 4: { 0: -27, 1: -9, 3: 9, 2: 27 }, 2: { 0: -12, 2: 12 } };
  function strawGeom(i, f) {
    const a0 = AN().straw[i], ul = Math.hypot(a0.up[0] - a0.base[0], a0.up[1] - a0.base[1]);
    const cx = AN().straw.reduce((s, q) => s + q.base[0], 0) / AN().straw.length - 4, a = { base: [cx + STRAW_ROOT[strawCap()][i], a0.base[1]] };
    const potY = AN().syrup.rock.p[1] + 18, tipY = Math.max(potY, a.base[1] - ul * 1.5), tipX = cx + STRAW_FAN[strawCap()][i];
    const L = Math.hypot(tipX - a.base[0], tipY - a.base[1]), ux = (a.base[0] - tipX) / L, uy = (a.base[1] - tipY) / L;
    const n = f.premium ? 9.3 : f.fruits.length * 2.05 + 0.8, r = Math.min(f.premium ? 7.2 : 8, L / n);
    return { tip: [tipX, tipY], dx: a.base[0] - tipX + ux * 4, dy: a.base[1] - tipY + uy * 4, r };
  }
  // 糖锅：当天没人点的那口盖上盖子（木牌照挂）；蘸着的那口锅沿亮一圈
  const coatsOpen = () => G.day <= 1 ? ['rock'] : G.day === 2 ? ['rock', 'white'] : ['rock', 'white', 'dark'];
  const COAT_NAME = { rock: '冰糖', white: '白巧', dark: '黑巧' };
  const COAT_DOT = { rock: '#f2b84a', white: '#efe6d2', dark: '#4e2816' };
  function potDecor(c) {
    const sy = AN().syrup, open = coatsOpen();
    for (const k in sy) { const a = sy[k].p;
      if (!open.includes(k)) {   // 盖子：一只浅灰的圆盖，中间一个小钮
        c.fillStyle = 'rgba(60,50,45,.25)'; c.beginPath(); c.ellipse(a[0], a[1] + 2, 16, 7, 0, 0, 7); c.fill();
        const gr = c.createLinearGradient(0, a[1] - 9, 0, a[1] + 4); gr.addColorStop(0, '#e9e6e1'); gr.addColorStop(1, '#a9a39c');
        c.fillStyle = gr; c.beginPath(); c.ellipse(a[0], a[1] - 1, 15.5, 7.5, 0, Math.PI, 0); c.ellipse(a[0], a[1] - 1, 15.5, 3.5, 0, 0, Math.PI); c.fill();
        c.fillStyle = '#6d655e'; c.beginPath(); c.ellipse(a[0], a[1] - 8, 3.5, 2, 0, 0, 7); c.fill();
      }
    }
    const t = S.thl, pk = t && (t.dipping || t.autoDip); if (pk) { const a = sy[pk].p, z = t.autoDip ? 'ok' : dipZone(t.dipT), pulse = 0.5 + 0.5 * Math.sin(G.clock * 12);
      if (z !== 'short') { c.strokeStyle = z === 'ok' ? `rgba(110,200,90,${0.6 + 0.4 * pulse})` : z === 'warn' ? '#f08a24' : '#d8342a'; c.lineWidth = z === 'ok' ? 2.5 + pulse * 1.5 : 3; c.beginPath(); c.ellipse(a[0], a[1], 17 + (z === 'ok' ? pulse : 0), 8, 0, 0, 7); c.stroke(); } }
  }
  const dipZone = t => t < THL.DIP_OK ? 'short' : t < THL.DIP_BURN - 0.8 ? 'ok' : t < THL.DIP_BURN ? 'warn' : 'burnt';
  const strawSlots = () => strawCap() >= 4 ? [0, 1, 2, 3] : [0, 2];
  // 正在做的串画成什么样（裹过糖的带糖衣）
  const thlLook = t => ({ fruits: t.fruits, flat: t.flat, premium: t.flat, topper: t.topper, coat: t.coat, coatQ: t.coatQ, deco: t.deco });
  const canFlat = t => G.day >= 4 && !t.flat && !t.coat && t.fruits.length === 4 && t.fruits.every(k => k === 'hawthorn');

  /* ---------- 单子卡上的小图 ---------- */
  function cellH(f) { return f.t === 'jb' ? 24 + 18 * Math.ceil(jbIcons(f).length / 2) : f.t === 'balls' ? 28 : f.t === 'thl' ? (f.premium ? 70 : 30 + 12 * f.fruits.length) : f.t === 'soy' || f.t === 'milk' ? 32 : 26; }
  const cardW = (w, stack) => stack ? 54 : 42;
  const jbIcons = f => [f.crisp === 'youtiao' ? 'youtiao' : 'crisp', ...f.adds, f.scallion ? 'scallion' : null, f.cilantro ? 'cilantro' : null, 'sauce_' + f.sauce].filter(Boolean);
  function drawIcon(c, f, cx, cy, w, h) {
    if (f.t === 'yt') return drawTopIcon(c, 'youtiao', cx, cy, w, h);
    if (f.t === 'balls') { const m = SP().d_ballbag; return K.drawFit(c, [K.part('d_ballbag', m.ax, m.ay)], cx, cy, w, h); }
    if (f.t === 'jb') {
      // 上面一张小煎饼，下面一列料：从上往下就是要放的东西
      // 两列：从左到右、从上到下就是要放的东西
      const icons = jbIcons(f), top = cy - h / 2, rows = Math.ceil(icons.length / 2), ih = (h - 22) / rows, iw = w / 2;
      drawCrepe(c, { stage: 'done', flipped: true, tA: 8, seed: 1, adds: [] }, cx, top + 10, w * 0.36, h * 0.07 + 5, true);
      icons.forEach((k, i) => { const col = i % 2, row = (i / 2) | 0, last = i === icons.length - 1 && col === 0;
        paintIcon(c, k, last ? cx : cx + (col ? iw / 2 : -iw / 2), top + 22 + ih * (row + 0.5), Math.min(iw, ih * 1.25) * 0.95); });
    }
    if (f.t === 'thl') {   // 一串竖着画，底下一个小牌写糖衣（带色点）
      const k = h / cellH(f), sh = h - 13 * k, r = Math.min(w * 0.17, f.premium ? 7 : 6.2) * (k > 1.1 ? 1.15 : 1);
      if (f.premium) paintSkewer(c, f, cx, cy - h / 2 + r * 1.2 + 1, 0, sh - r * 1.2 - 3, Math.min(r, (sh - 6) / 10.5));
      else paintSkewer(c, f, cx, cy - h / 2 + r + 2, 0, sh - r - 4, r);
      cardTag(c, COAT_NAME[f.coat], COAT_DOT[f.coat], cx, cy + h / 2 - 6 * k, Math.min(1.15, k)); }
    if (f.t === 'soy' || f.t === 'milk') paintCup(c, f.t, cx, cy, Math.min(w, h) * 0.9);
  }

  /* ---------- 点按 ---------- */
  const gEll = () => AN().griddle;
  const onGriddle = (x, y) => { const g = gEll(); return ((x - g.cx) / g.rx) ** 2 + ((y - g.cy) / g.ry) ** 2 < 1.1; };
  const angAt = (x, y) => { const g = gEll(); return Math.atan2((y - g.cy) / g.ry, (x - g.cx) / g.rx); };
  // 此刻能点的东西：形状 + 按下去做什么；main.js 在手指落点挑离中心最近的那个
  // 料盒、酱罐、果碗、点缀、箱子都按图里的实心框；两个小纸袋放大成 44 见方
  const trayPos = i => { const b = AN().bamboo, cx = (b[0].p[0] + b[1].p[0]) / 2, cy = b[0].p[1];
    return [[cx - 16, cy + 4], [cx + 16, cy + 4], [cx, cy - 14]][i]; };   // 竹托三个位置：前排左右，后排中间，三份互不压
  function targets() {
    const sp = SP(), L = [], T = (n, k, shape, act) => { if (shape) L.push(K.TGT(n, k, shape, act)); }, solid = K.solidR, start = d => K.startDrag(d);
    const urnTop = Math.min(sp.urn_soy.sy, sp.urn_milk.sy), urnL = Math.min(sp.urn_soy.sx, sp.urn_milk.sx);
    if (S.jb) { const g = AN().griddle, q = Math.sqrt(1.1); T('饼铛', 'drag', { c: [g.cx, g.cy], rx: g.rx * q, ry: g.ry * q }, (x, y) => {
      const j = S.jb;
      if (j.stage === 'blob' || j.stage === 'spread' || (j.eggDrop && j.egg < 1)) start({ food: { t: 'jbraw' }, src: { type: 'jb' }, x, y, scrape: true, sc: { started: false } });
      else start({ food: { t: 'jbraw' }, src: { type: 'jb' }, x, y, jbTap: true }); }); }
    T('箱:面糊', 'tap', { r: solid('bin2_batter') }, (x, y) => { if (S.jb) fx(x, y - 30, '饼铛上已经有一张了', C.bad); else S.jb = { stage: 'blob', scrA: -1.57, auto: 0, spread: 0, egg: 0, eggDrop: false, tA: 0, tB: 0, flipped: false, sauce: null, crisp: null, adds: [], scallion: false, cilantro: false, seed: Math.random() * 6 }; });
    T('箱:蛋', 'tap', { r: solid('bin2_egg') }, (x, y) => {
      if (!S.jb) fx(x, y - 30, '先倒面糊', C.bad); else if (S.jb.stage === 'blob' || S.jb.stage === 'spread') fx(x, y - 30, '先把面糊摊开', C.bad);
      else if (S.jb.eggDrop) fx(x, y - 30, '蛋已经打了', C.bad); else S.jb.eggDrop = true; });
    for (const k of ['sweet', 'spicy']) T('酱:' + k, 'tap', { r: solid('sauce_' + k) }, (x, y) => jbAdd('sauce', k, x, y));
    for (const k of TOPS) { const r = solid('top_' + k);   // 料盒下沿碰到保温桶的，截到保温桶顶为止
      if (r.x + r.w > urnL && r.y + r.h > urnTop) r.h = urnTop - 1 - r.y;
      T('料:' + TOP_NAME[k], 'tap', { r }, (x, y) => jbAdd(k, null, x, y)); }
    T('纸袋', 'tap', { r: K.sq44('bags') }, (x, y) => bagIt(x, y));
    for (let i = 0; i < trayCap(); i++) if (S.tray[i]) { const a = trayPos(i); T('竹托' + i, 'drag', { c: [a[0], a[1] - 5], rx: 15, ry: i === 2 ? 10 : 12 }, (x, y) => start({ food: S.tray[i], src: { type: 'tray', i }, x, y })); }
    for (const k of ['stick', 'ball']) T('箱:' + k, 'tap', { r: solid('bin2_' + k) }, (x, y) => { if (S.fry.length >= fryCap()) fx(x, y - 30, '锅满了', C.bad); else S.fry.push({ kind: k, t: 0, id: ++FRY_ID }); });
    S.fry.forEach((it, i) => { if (it.lift != null) return; const a = AN().fryer.slots[i % 4];
      T(`锅${i}(点=捞)`, 'drag', { c: a.p, rx: 20, ry: 20 / 1.3 }, (x, y) => start({ food: { t: 'fry', item: it }, item: it, src: { type: 'fry', i: it.id, item: it }, x, y, fryTap: true })); });
    S.basket.forEach((it, i) => { if (!it) return; const a = AN().basket[i]; T('竹筐' + i, 'drag', { c: a.p, rx: 24, ry: 24 / 1.6 }, (x, y) => start({ food: { t: 'yt' }, src: { type: 'basket', i }, x, y })); });
    if (S.sugar) T('白糖盘', S.sugar.stage === 'plain' ? 'tap' : 'drag', { r: solid('sugarTray', 2) }, (x, y) => {
      if (S.sugar.stage === 'plain') S.sugar.stage = 'sugared';
      else start({ food: { t: S.sugar.stage === 'bagged' ? 'balls' : 'ballsRaw' }, src: { type: 'sugar' }, x, y }); });
    T('糖球纸袋', 'tap', { r: K.sq44('ballBags') }, (x, y) => {
      if (!S.sugar) fx(x, y - 30, '先炸一份糖球', C.bad); else if (S.sugar.stage === 'plain') fx(x, y - 30, '先在白糖里滚一圈', C.bad); else if (S.sugar.stage === 'bagged') fx(x, y - 30, '已经装好了', C.bad); else S.sugar.stage = 'bagged'; });
    for (const k of FRUITS) T('果:' + FRUIT_NAME[k], 'tap', { r: solid('fruit_' + k) }, (x, y) => thlFruit(k, x, y));
    for (const k of ['nuts', 'cream', 'matcha']) T('点缀:' + k, 'tap', { r: solid('deco_' + k) }, (x, y) => thlDeco(k, x, y));
    // 草靶：每串认上头那一段（从签尖往下六成），四串签尖横向间隔 30
    for (const i of strawSlots()) { const f = S.straw[i]; if (!f) continue; const q = strawGeom(i, f), b = [q.tip[0] + q.dx, q.tip[1] + q.dy];
      T('草靶' + i, 'drag', { seg: [q.tip[0], q.tip[1], q.tip[0] + (b[0] - q.tip[0]) * 0.6, q.tip[1] + (b[1] - q.tip[1]) * 0.6], w: 11 }, (x, y) => start({ food: f, src: { type: 'straw', i }, x, y })); }
    T('串板', S.thl && !S.thl.autoDip ? 'drag' : 'info', { r: solid('skewerBoard') }, (x, y) => {
      if (!S.thl) fx(x, y - 30, '点果碗，往签子上串', C.mute);
      else if (S.thl.autoDip) fx(x, y - 30, '糖锅里正裹着，等它出锅', C.mute);
      else start({ food: { t: 'thlRaw' }, src: { type: 'thl' }, x, y, thlTap: true }); });
    T('糖锅座(只弹字)', 'info', { r: solid('syrupWarmer') }, (x, y) => { const k = potAt(x, y), open = coatsOpen();
      fx(x, y - 30, k && !open.includes(k) ? `${COAT_NAME[k]}第 ${k === 'white' ? 2 : 3} 天才有人点` : !S.thl ? '先串一串' : S.thl.autoDip ? '正自己裹着，等它出锅' : has('auto') ? '把签子拖进糖锅里放下' : '把签子拖进糖锅里按住', C.mute); });
    T('草靶(只弹字)', 'info', { r: solid('straw') }, (x, y) => fx(x, y - 30, '做好的糖葫芦插在这里', C.mute));
    // 杯子：按杯心，左右各 13，三只之间留出缝
    for (const k of ['a', 'b', 'c']) { const cu = S.cups[k], a = AN().cups[k].p; if (cu) T('杯' + k, 'drag', { r: { x: a[0] - 13, y: a[1] - 38, w: 26, h: 48 } }, (x, y) => start({ food: { t: 'cup', cup: cu }, src: { type: 'cup', k }, x, y })); }
    for (const k of ['soy', 'milk']) T('桶:' + k, 'tap', { r: solid('urn_' + k) }, (x, y) => {
      const i = ['a', 'b', 'c'].find(q => !S.cups[q]);
      if (!i) fx(x, y - 30, '杯垫都占着，先送出去', C.bad); else S.cups[i] = { kind: k, fill: 0 }; });
    T('杯摞(只弹字)', 'info', { r: solid('cupStack2') }, (x, y) => fx(x, y - 30, '点保温桶接一杯', C.mute));
    return L;
  }
  // 拖着东西松手：先判垃圾桶（main.js），再判这几样，最后才判客人
  function dropRegions() {
    const L = [], sy = AN().syrup;
    for (const k of coatsOpen()) { const a = sy[k].p; L.push({ n: '蘸:' + COAT_NAME[k] + '(串)', k: 'drop', c: [a[0], a[1] + 10], rx: 26, ry: 26 / 1.4 }); }
    const m = SP().straw; L.push({ n: '插草靶(串)', k: 'drop', r: { x: m.x - 4, y: m.y - 4 + 24, w: m.w + 8, h: m.h + 8 } });
    const g = AN().griddle, q = Math.sqrt(1.1); L.push({ n: '油条进煎饼', k: 'drop', c: [g.cx, g.cy + 24], rx: g.rx * q, ry: g.ry * q });
    return L;
  }
  function thlFruit(k, x, y) {
    const say = t => fx(x, y - 30, t, C.bad);
    if (!S.thl) { S.thl = { fruits: [k], flat: false, topper: null, coat: null, coatQ: null, deco: null, dipping: null, dipT: 0 }; return; }
    const t = S.thl;
    if (t.autoDip) return say('这串还在糖锅里');
    if (t.coat) return say('这串已经裹好糖了');
    if (t.flat) { if (t.topper) return say('上面已经铺好了'); if (k !== 'strawberry' && k !== 'blueberry') return say('高级款上面铺草莓或蓝莓'); t.topper = k; return; }
    if (t.fruits.length >= THL.MAX) return say('一串最多五颗');
    t.fruits.push(k);
  }
  function thlDeco(k, x, y) {
    const t = S.thl, say = s => fx(x, y - 30, s, C.bad);
    if (!t) return say('先串一串');
    if (!t.coat) return say('先裹糖再点缀');
    if (t.coatQ === 'burnt') return say('熬糊了，只能扔');
    if (t.deco) return say('已经点缀过了');
    t.deco = k;
  }
  // 糖锅：拿着的签子尖在手指上方，按签子尖算在不在锅里
  function potAt(x, y) {
    const sy = AN().syrup;
    let best = null, bd = 1e9;
    for (const k in sy) { const a = sy[k].p, d = Math.hypot(x - a[0], (y - a[1]) * 1.4); if (d < 26 && d < bd) { bd = d; best = k; } }
    return best;
  }
  const tipXY = (x, y) => [x, y - 10];
  function thlToStraw(x, y) {
    const t = S.thl, i = strawSlots().find(q => !S.straw[q]);
    if (i == null) { fx(x, y - 30, '草靶插满了，先送出去', C.bad); return false; }
    S.straw[i] = thlFood(t); S.thl = null; return true;
  }
  const thlFood = t => t.flat ? { t: 'thl', premium: true, topper: t.topper, coat: t.coat, coatQ: t.coatQ, deco: t.deco } : { t: 'thl', fruits: t.fruits.slice(), coat: t.coat, coatQ: t.coatQ, deco: t.deco };
  function move(d, x, y) {
    if (d.src.type === 'thl' && S.thl && !S.thl.coat && (d.moved || Math.hypot(x - d.x, y - d.y) > 7)) {
      const t = S.thl, [tx, ty] = tipXY(x, y);
      // 按住蘸糖：锁住第一口锅，签子尖离它超过 20 才算换锅
      if (t.dipping) { const a = AN().syrup[t.dipping].p; if (Math.hypot(tx - a[0], ty - a[1]) <= 20) return; }
      let k = potAt(tx, ty);
      if (k && !coatsOpen().includes(k)) k = null;
      if (k !== t.dipping) { if (k && k !== t.lastPot) { t.dipT = 0; t.buzzed = false; } if (k) t.lastPot = k; t.dipping = k; }
      return;
    }
    if (!d.scrape || !S.jb) return;
    const j = S.jb, a = angAt(x, y);
    if (!d.sc.started) { d.sc.started = true; j.scrA = a; j.auto = 0; }   // 手指一动，刮板先转到手指那个方向
    let da = a - j.scrA; da = ((da + Math.PI) % 6.2832 + 6.2832) % 6.2832 - Math.PI;
    if (Math.abs(da) > 0.002) sweep(j, da * 0.7);
    d.keepScrape = true;
  }
  // 没拖动就松手 = 点了一下
  function tap(d, x, y) {
    if (d.scrape && !d.keepScrape) {
      const j = S.jb; if (!j) return true;
      if ((j.stage === 'blob' || j.stage === 'spread') && has('auto')) { j.auto = (1 - j.spread) * SCRAPE_TURNS * 6.2832 + 0.05; S.armT = Math.max(S.armT, 0.2); }   // 自动化：点一下机器转到摊满
      else if (j.stage === 'blob' || j.stage === 'spread' || (j.eggDrop && j.egg < 1)) j.auto = Math.min(6.2832 * 2, (j.auto || 0) + 6.2832);   // 点一下：刮板自己转一整圈
      return true;
    }
    if (d.jbTap) {
      const j = S.jb; if (!j) return true;
      if (!j.eggDrop) fx(x, y - 30, '先打个蛋', C.bad);
      else if (!j.flipped) { j.flipped = true; j.flipAnim = 0.3; }
      else bagIt(x, y);   // 翻过面以后再点饼：齐了就折起来装袋，和点纸袋一样；没齐就说还差什么
      return true;
    }
    if (d.thlTap) {
      const t = S.thl; if (!t) return true;
      if (canFlat(t)) { t.flat = true; return true; }
      if (!t.coat) fx(x, y - 30, t.flat && !t.topper ? '点草莓或蓝莓铺在上面' : has('auto') ? '拖进糖锅里放下，自己裹' : '拖进糖锅里按住蘸一下', C.mute);
      else if (t.coatQ === 'burnt') fx(x, y - 30, '熬糊了，拖进垃圾桶', C.bad);
      else thlToStraw(x, y);
      return true;
    }
    if (d.fryTap) {
      const it = d.item, q = fryQ(it.t);
      if (q === 'raw') fx(x, y - 30, '还没炸好', C.bad);
      else if (q === 'burnt') fx(x, y - 30, '炸焦了，拖进垃圾桶', C.bad);
      else if (it.lift == null) fryOut(it, x, y);
      return true;
    }
    return false;
  }
  function jbAdd(k, v, x, y) {
    const j = S.jb, say = t => fx(x, y - 30, t, C.bad);
    if (!j) return say('先倒面糊');
    if (!j.flipped) return say(j.egg >= 1 ? '先翻面' : '还没到加料这步');
    if (k === 'sauce') { if (j.sauce) return say('酱已经刷了'); j.sauce = v; return; }
    if (k === 'crisp') { if (j.crisp) return say('脆的已经放了'); j.crisp = 'crisp'; return; }
    if (k === 'scallion' || k === 'cilantro') { if (j[k]) return say('已经撒了'); j[k] = true; return; }
    if (j.adds.includes(k)) return say(TOP_NAME[k] + '已经放了');
    j.adds.push(k);
  }
  function bagIt(x, y) {
    const j = S.jb, say = t => fx(x, y - 30, t, C.bad);
    if (!j) return say('饼铛上还没有煎饼');
    if (!j.flipped) return say('还没翻面');
    const a = jbSide(j.tA, JB.A_OK, JB.A_BURN), b = jbSide(j.tB, JB.B_OK, JB.B_BURN);
    if (a === 'burnt' || b === 'burnt') return say('煎焦了，只能扔');
    if (a === 'raw' || b === 'raw') return say('还没熟，再烙一会儿');
    if (!j.sauce) return say('还没刷酱');
    if (!j.crisp) return say('还没放薄脆或油条');
    const i = S.tray.slice(0, trayCap()).indexOf(null);
    if (i < 0) return say('竹托满了，先送出去');
    S.tray[i] = { t: 'jb', crisp: j.crisp, adds: j.adds.slice().sort(), sauce: j.sauce, scallion: j.scallion, cilantro: j.cilantro };
    S.jb = null;
  }

  /* ---------- 拿着走 ---------- */
  function consume(src) {
    if (src.type === 'jb') S.jb = null;
    else if (src.type === 'tray') S.tray[src.i] = null;
    else if (src.type === 'fry') { const i = S.fry.indexOf(src.item); if (i >= 0) S.fry.splice(i, 1); }
    else if (src.type === 'basket') S.basket[src.i] = null;
    else if (src.type === 'sugar') S.sugar = null;
    else if (src.type === 'thl') S.thl = null;
    else if (src.type === 'straw') S.straw[src.i] = null;
    else if (src.type === 'cup') S.cups[src.k] = null;
  }
  function foodReady(d) {
    const f = d.food;
    if (f.t === 'jbraw') return '还没做好装袋';
    if (f.t === 'fry') { const q = fryQ(f.item.t); return q === 'raw' ? '还没炸好' : q === 'burnt' ? '炸焦了，只能扔' : '先捞到竹筐或糖盘上'; }
    if (f.t === 'ballsRaw') return S.sugar && S.sugar.stage === 'plain' ? '先在白糖里滚一圈' : '还没装袋';
    if (f.t === 'thlRaw') { const t = S.thl; return !t ? '没有' : !t.coat ? '还没裹糖' : t.coatQ === 'burnt' ? '熬糊了，只能扔' : t.flat && !t.topper ? '上面还没铺果子' : null; }
    if (f.t === 'cup') return f.cup.fill < 1 ? '还没接满' : null;
    return null;
  }
  const servedFood = d => d.food.t === 'thlRaw' ? thlFood(S.thl) : d.food.t === 'cup' ? { t: d.food.cup.kind } : d.food;
  // 拖到别的台子上：油条放进煎饼当「脆的」
  function dropExtra(d, x, y) {
    if (d.src.type === 'thl' && S.thl) {
      const t = S.thl, k = t.dipping || potAt(...tipXY(x, y));
      if (k && !coatsOpen().includes(k)) { t.dipping = null; return fx(x, y - 40, `这锅${COAT_NAME[k]}今天还没人点`, C.mute), true; }
      if (k) {
        t.dipping = null;
        if (t.coat) return fx(x, y - 40, '已经裹过糖了', C.bad), true;
        if (t.flat && !t.topper) return fx(x, y - 40, '先铺草莓或蓝莓', C.bad), true;
        if (t.dipT < THL.DIP_OK && has('auto')) { t.autoDip = k; return true; }   // 自动化：放下就留在锅里自己泡，泡够了自己出锅
        if (t.dipT < THL.DIP_OK) { t.dipT = 0; t.buzzed = false; return fx(x, y - 40, '没挂上糖，按住多泡一会儿', C.bad), true; }
        t.coat = k; t.coatQ = t.dipT > THL.DIP_BURN ? 'burnt' : 'ok'; t.dipT = 0; t.buzzed = false;
        if (t.coatQ === 'burnt') fx(x, y - 40, '泡太久，熬糊了', C.bad);
        return true;
      }
      if (K.inRect(x, y - 24, K.padR(SP().straw, 4))) { if (!t.coat) fx(x, y - 40, '还没裹糖', C.bad); else if (t.coatQ === 'burnt') fx(x, y - 40, '熬糊了，只能扔', C.bad); else thlToStraw(x, y); return true; }
    }
    if (d.src.type === 'basket' && S.jb && onGriddle(x, y - 24)) {
      const j = S.jb;
      if (!j.flipped) return fx(x, y - 40, '先把煎饼翻面', C.bad), true;
      if (j.crisp) return fx(x, y - 40, '脆的已经放了', C.bad), true;
      j.crisp = 'youtiao'; consume(d.src); return true;
    }
    return false;
  }
  function drawHeld(c, d) {
    if (d.scrape) return true;
    const x = d.x, y = d.y - 24, f = d.food;
    if (f.t === 'jbraw' && S.jb) { drawCrepe(c, S.jb, x, y, 34, 24); return true; }
    if (f.t === 'jb') { const m = SP().d_jbbag; K.drawFit(c, [K.part('d_jbbag', m.ax, m.ay)], x, y, 60, 60); return true; }
    if (f.t === 'yt') { drawTopIcon(c, 'youtiao', x, y, 60, 30); return true; }
    if (f.t === 'fry') { K.drawParts(c, [K.part(`d_${f.item.kind === 'stick' ? 'stick' : 'balls'}_${fryState(f.item.t)}`, x, y)]); return true; }
    if (f.t === 'thlRaw' && S.thl) {
      const t = S.thl, [tx, ty] = tipXY(x, d.y);
      paintSkewer(c, thlLook(t), tx, ty, 0, -96, 8);
      if (t.dipping) {   // 蘸糖的时候：三口锅正上方一条大计时条（离手指九十来像素，拇指挡不住），绿的那段松手正好
        const a = AN().syrup[t.dipping].p, mid = AN().syrup.white.p, bw = 150, bx = mid[0] - bw / 2, by = a[1] - 92, f = Math.min(1, t.dipT / THL.MAX), z = dipZone(t.dipT);
        c.save(); c.shadowColor = 'rgba(60,40,30,.25)'; c.shadowBlur = 6; c.fillStyle = 'rgba(255,253,249,.96)'; K.rr(c, bx - 8, by - 20, bw + 16, 36, 10); c.fill(); c.restore();
        K.label(c, z === 'short' ? `${COAT_NAME[t.dipping]}：再泡一会儿` : z === 'ok' ? '松手正好' : z === 'warn' ? '快松手' : '熬糊了', mid[0], by - 9, 11, z === 'ok' ? '#3f8a2c' : z === 'short' ? C.ink : '#c8402a');
        c.fillStyle = '#e8e0d6'; K.rr(c, bx, by, bw, 8, 4); c.fill();
        const zx = v => bx + bw * v / THL.MAX;
        c.fillStyle = '#7cc45a'; c.fillRect(zx(THL.DIP_OK), by, zx(THL.DIP_BURN - 0.8) - zx(THL.DIP_OK), 8);
        c.fillStyle = '#f0a040'; c.fillRect(zx(THL.DIP_BURN - 0.8), by, zx(THL.DIP_BURN) - zx(THL.DIP_BURN - 0.8), 8);
        c.fillStyle = '#d8524a'; c.fillRect(zx(THL.DIP_BURN), by, bx + bw - zx(THL.DIP_BURN), 8);
        c.fillStyle = C.ink; K.rr(c, bx + bw * f - 2, by - 4, 4, 16, 2); c.fill();
        if (t.dipT > THL.DIP_BURN) K.drawSmoke(c, a[0], a[1] - 4, 20, G.clock, 1);
        if (z === 'ok' && !t.buzzed) { t.buzzed = true; try { navigator.vibrate && navigator.vibrate(15); } catch (e) {} }
      }
      return true;
    }
    if (f.t === 'thl') { paintSkewer(c, f, x, d.y - 10, 0, -(f.premium ? 70 : 96), f.premium ? 8 : 7.5); return true; }
    if (f.t === 'cup') { K.drawParts(c, [K.part(f.cup.fill >= 1 ? 'd_cup_' + f.cup.kind : 'd_cup_empty', x, y + 14)]); return true; }
    if (f.t === 'balls' || f.t === 'ballsRaw') { const id = f.t === 'balls' ? 'd_ballbag' : 'd_balls_sugar', m = SP()[id]; K.drawFit(c, [K.part(id, m.ax, m.ay)], x, y, 50, 50); return true; }
    return false;
  }
  const occIds = ['griddle', 'fryer', 'sauce_sweet', 'sauce_spicy'];
  return { reset, update, genOrder, priceOf, timeOf, matches, fryNeed, busyCap, busyNow, spawnGap, drawStatic, drawDynamic, cellH, cardW, drawIcon,
    targets, move, tap, consume, dropRegions, foodReady, servedFood, dropExtra, drawHeld, occIds, state: () => S, list: SHOP2_LIST, consts: { JB, FRY, THL, FILL }, paintSkewer };
}
