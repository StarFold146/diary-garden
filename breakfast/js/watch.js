// 看店模式（?watch=1，或者 ?test=all&mischief=1）：三只猫猫员工把店里的活全干了，人只管看。
// 猫干活和手指走的是同一套函数：点料盒、点碟子、按住捏寿司、拖着东西松手，都用 main.js 的 down()/up()，
// 只是「手指」换成每只猫自己的编号，东西在半空的那一段由这里推着走。
// 三只猫按站位分工：0 号（灶台前）管锅，1 号（中间）管饮料、冰淇淋、寿司，2 号（下面木沿）管汉堡；
// 哪只猫不在岗（卷成寿司了、被买走了、刚补来还在路上），它的活别的猫顺手接。
'use strict';
export function createWatch(D) {
  const { G, has, fx, C, W, sstep, rnd, pick } = D;
  const SP = () => D.SP(), AN = () => D.AN();
  const REACH = 0.22, FLY = 0.55, BACK = 0.2;          // 和原来猫端盘子一样：伸爪、飞过去、收爪
  const GAP = 0.35;                                    // 两只猫起手至少隔这么久，别一起闪
  const S = { t: 0, lastStart: -9, burgerFor: null, iceFor: null, refill: null, note: null, noteT: 0, nextT: 0,
    served: {}, jobs: [0, 0, 0], log: [], catches: 0, misSeen: 0, taken: 0, refilled: 0 };
  G.watchLog = S.log;

  /* ---------- 小工具 ---------- */
  const ctr = r => [r.x + r.w / 2, r.y + r.h / 2];
  const roleOf = k => D.CAT_POSTS.indexOf(k.post);
  const pidOf = k => 'cat' + roleOf(k);
  const rolled = k => G.roll && G.roll.k === k;
  const live = () => G.customers.filter(c => (c.state === 'wait' || c.state === 'enter') && c.spot != null && !c.grab);
  const valid = o => live().some(c => c.order.includes(o));
  const ownerOf = o => live().find(c => c.order.includes(o)) || null;
  const ready = c => c && c.state === 'wait';   // 还在走过来的客人先不递，等站定了
  // 正在路上的活占着的东西：哪份单子、哪样锅里的东西
  function reserved() {
    const orders = new Set(), items = new Set(), plates = new Set(), fly = [];
    for (const k of G.cats) { const j = k.job; if (!j || !j.w) continue;
      if (j.order) orders.add(j.order); if (j.item) items.add(j.item); if (j.wplate != null) plates.add(j.wplate); if (j.type === 'fly') fly.push(j); }
    return { orders, items, plates, fly };
  }
  // 还没人管的单子，最急的在前
  function needs(R, pred = () => true) {
    const out = [];
    for (const c of live().sort((a, b) => a.pat - b.pat)) for (const o of c.order) if (!R.orders.has(o) && pred(o)) out.push({ c, o });
    return out;
  }
  const panItems = () => { const out = []; G.pans.forEach((p, pi) => { if (!D.panOn(pi)) return; p.slots.forEach((it, si) => { if (it && !it.held) out.push({ it, pi, si }); }); }); return out; };
  const warmItems = () => G.warm.slice(0, D.warmN()).map((it, i) => it && !it.held ? { it, i } : null).filter(Boolean);
  const absent = role => { const k = G.cats.find(o => roleOf(o) === role); return !k || rolled(k) || !!k.arrive; };

  /* ---------- 一件活 ---------- */
  // type：drag 拿起来拖过去松手 / fly 从料盒碟子飞过去、落下时点那个料盒 / press 按住捏寿司 / tap 伸爪点一下（逮逃单）
  function job(k, o) {
    const j = Object.assign({ w: true, t: 0, R: REACH, F: FLY, B: BACK, landed: false }, o);
    if (j.p0 && j.p1) j.F = FLY * Math.max(.9, Math.min(1.6, Math.hypot(j.p1[0] - j.p0[0], j.p1[1] - j.p0[1]) / 170));
    const tx = j.dirX != null ? j.dirX : j.p0 ? j.p0[0] : k.post.x;
    j.dir = tx < k.post.x ? 'L' : 'R';
    if (j.type === 'drag') {
      // 和手指一样先按下去：同一样东西别的手指（猫）拿着就拿不起来
      const d = D.finger(pidOf(k), () => D.down(j.pickAt[0], j.pickAt[1]));
      if (!d || d.src.type !== j.src || (j.srcCheck && !j.srcCheck(d.src))) { if (d) D.release(pidOf(k)); return null; }
      j.d = d; d.x = j.p0[0]; d.y = j.p0[1];
    }
    k.job = j; S.lastStart = S.t; S.jobs[roleOf(k)]++;
    return j;
  }
  const arcY = (u, h) => h * Math.sin(Math.PI * u);
  function stepJob(k, dt) {
    const j = k.job, pid = pidOf(k);
    j.t += dt;
    if (j.type === 'press') {
      if (!j.d && !j.done && j.t >= j.R) {
        const d = D.finger(pid, () => D.down(...j.pickAt));
        if (d && d.pressing) j.d = d; else { if (d) D.release(pid); j.done = j.t; }
      }
      if (j.d && !j.done && (!G.sushi || G.sushi.done || j.t > j.R + 3)) { D.finger(pid, () => D.up(pid, ...j.pickAt, false)); j.done = j.t; }
      if (j.done != null && j.t >= j.done + j.B) end(k);
      return;
    }
    if (j.type === 'tap') {
      if (!j.landed && j.t >= j.R) { j.landed = true; j.act(); }
      if (j.t >= j.R + j.B + .15) end(k);
      return;
    }
    const u = Math.min(1, Math.max(0, (j.t - j.R) / j.F));
    if (j.type === 'drag' && !j.landed) {
      const d = j.d;
      if (j.t >= j.R && !d.moved) { d.moved = true; d.pressing = false; if (d.item) d.item.held = true; }
      if (d.moved) { const e = sstep(0, 1, u); d.x = j.p0[0] + (j.p1[0] - j.p0[0]) * e; d.y = j.p0[1] + (j.p1[1] - j.p0[1]) * e - arcY(u, j.h || 26); }
    }
    if (!j.landed && j.t >= j.R + j.F) {
      j.landed = true;
      if (j.type === 'drag') {
        if (j.ok && !j.ok()) D.release(pid);   // 落下前那份单子没了（客人走了）：松手不算，东西回原处
        else { const c = j.order ? ownerOf(j.order) : null, n0 = c ? c.order.length : 0;
          D.finger(pid, () => D.up(pid, j.p1[0], j.p1[1], false));
          if (c && (c.order.length < n0 || c.state !== 'wait' && c.state !== 'enter')) S.served[j.food] = (S.served[j.food] || 0) + 1; }
      } else if (j.type === 'fly') D.finger(pid, () => D.down(...j.tapAt));
    }
    if (j.t >= j.R + j.F + j.B) end(k);
  }
  function end(k) {
    k.job = null;
    const hurry = live().some(c => c.pat / c.patMax < .4);
    k.cd = hurry ? .35 + rnd() * .35 : .7 + rnd() * .8;
  }

  /* ---------- 东西在哪儿（拖：手指按在 pickAt，画在手指上方 24；所以起点终点都往下挪 24） ---------- */
  const lift24 = ([x, y]) => [x, y + 24];
  const custDrop = c => [D.SPOTS[c.spot], AN().backEdgeY - 4];
  const trashDrop = () => lift24(ctr(D.trashBody()));
  const bbC = ps => ctr(D.bboxOf(ps.filter(Boolean)));
  function dragPan(k, x, extra) {      // x：{ it, pi, si } 锅里 或 { it, i } 保温盘
    const inPan = x.pi != null, at = inPan ? D.itemXY(x.pi, x.si) : D.warmA()[x.i].p;
    return job(k, Object.assign({ type: 'drag', src: inPan ? 'pan' : 'warm', srcCheck: s => inPan ? s.pi === x.pi && s.si === x.si : s.i === x.i,
      pickAt: at, p0: [at[0], at[1] + 20], item: x.it, food: x.it.kind }, extra));
  }
  const toCust = (c, o) => ({ p1: custDrop(c), order: o, ok: () => valid(o), h: 34 });

  /* ---------- 0 号：锅 ---------- */
  function planPan(k, R) {
    const pans = panItems().filter(x => !R.items.has(x.it)), warms = warmItems().filter(x => !R.items.has(x.it));
    // 糊了的扔掉
    const burnt = pans.find(x => D.statusOf(x.it) === 'burnt');
    if (burnt) return dragPan(k, burnt, { p1: trashDrop(), h: 40 });
    // 熟了、有人要的：直接端给客人（肉饼不给客人，留给汉堡）
    const ok = pans.filter(x => D.statusOf(x.it) === 'ok').sort((a, b) => Math.max(b.it.tA, b.it.tB) - Math.max(a.it.tA, a.it.tB));
    for (const x of ok.concat(warms)) { if (x.it.kind === 'patty') continue;
      const n = needs(R, o => o.t === x.it.kind).find(n => ready(n.c)); if (n) return dragPan(k, x, toCust(n.c, n.o)); }
    // 熟了没人要的：端进空盘
    const free = []; for (let i = 0; i < D.warmN(); i++) if (!G.warm[i] && !R.plates.has(i)) free.push(i);
    if (ok.length && free.length) { const i = free[0], a = D.warmA()[i].p; return dragPan(k, ok[0], { p1: [a[0], a[1] + 24], wplate: i }); }
    // 盘子满了、锅里有熟的等着上盘：盘上没人要的那样扔了腾地方
    if (ok.length && !free.length) { const spare = warms.find(x => !wanted(x.it.kind, R)); if (spare) return dragPan(k, spare, { p1: trashDrop(), h: 40 }); }
    // 下料：哪样东西单子上要的比锅里、盘上、半路上的多，就从料盒里拿一份扔进锅
    return planDrop(k, R);
  }
  // 这一样东西还有没有人要（汉堡要的肉饼也算）
  function wanted(kind, R) { return kind === 'patty' ? pattyNeed(R) > 0 : needs(R, o => o.t === kind).length > 0; }
  function pattyNeed(R) {
    let n = needs(R, o => o.t === 'burger').length;
    const cur = S.burgerFor && valid(S.burgerFor);
    if (cur && !R.orders.has(S.burgerFor) && (G.burger.includes('patty') || G.cats.some(k => k.job && k.job.w && k.job.toBoard))) n--;
    return n;
  }
  function freeSlots() {
    const out = [];
    for (let pi = 0; pi < 2; pi++) { if (!D.panOn(pi)) continue; G.pans[pi].slots.forEach((it, si) => { if (!it) out.push({ pi, si }); }); }
    return out;
  }
  function planDrop(k, R) {
    const slots = freeSlots().slice(R.fly.filter(j => j.toPan).length);
    if (!slots.length) return null;
    const have = kind => panItems().filter(x => x.it.kind === kind && D.statusOf(x.it) !== 'burnt' && !R.items.has(x.it)).length
      + warmItems().filter(x => x.it.kind === kind && !R.items.has(x.it)).length + R.fly.filter(j => j.toPan === kind).length;
    let kind = null;
    for (const n of needs(R)) {
      const kk = n.o.t === 'burger' ? 'patty' : n.o.t;
      if (!['egg', 'bacon', 'sausage', 'patty'].includes(kk)) continue;
      const want = kk === 'patty' ? pattyNeed(R) : needs(R, o => o.t === kk).length;
      if (want > have(kk)) { kind = kk; break; }
    }
    if (!kind) return null;
    const { pi, si } = slots[0], a = D.slotA(pi, si), s1 = a.sx / AN().panRef.sx * (D.panA(pi).k || 1);
    const id = kind === 'egg' ? 'egg_icon' : kind + '_0', bin = D.solidR('bin_' + kind);
    const r1 = D.part(id, a.p[0], a.p[1], s1);
    return job(k, { type: 'fly', spr: id, r0: around(r1, bin.x + bin.w / 2, bin.y + bin.h * .3, .85), r1, tapAt: ctr(bin), toPan: kind,
      p0: [bin.x + bin.w / 2, bin.y], p1: a.p, h: 46 });
  }
  // 同一张图缩到 k 倍、中心挪到 (x, y)
  const around = (r, x, y, k) => ({ x: x - r.w * k / 2, y: y - r.h * k / 2, w: r.w * k, h: r.h * k });
  const flyTo = (k, spr, r1, from, tapAt, extra, k0 = .7) => job(k, Object.assign({ type: 'fly', spr, r0: around(r1, from[0], from[1], k0), r1, tapAt, p0: from, p1: ctr(r1) }, extra));

  /* ---------- 1 号：饮料、冰淇淋、寿司 ---------- */
  const KINDS = ['lemon', 'tea', 'soda'];
  const misDue = () => G.mis && G.t >= G.mis.at - 2;
  function planBar(k, R) {
    // 做好的先端出去
    for (let i = 0; i < 3; i++) { const d = G.drinks[i]; if (!d || d.fill < 1 || D.isDragged('drink', i)) continue;
      const n = needs(R, o => o.t === 'drink' && o.kind === d.kind).find(n => ready(n.c));
      if (n) { const r = D.part('cup_' + d.kind, ...AN().cups[i].p);
        return job(k, Object.assign({ type: 'drag', src: 'drink', srcCheck: s => s.i === i, pickAt: ctr(D.tapRect(i)), p0: lift24(ctr(r)), food: 'drink' }, toCust(n.c, n.o))); } }
    const ice = G.ice;
    if (ice && !D.isDragged('ice')) {
      const fits = o => o.t === 'ice' && o.cont === ice.cont && o.scoops.length >= ice.scoops.length && ice.scoops.every((f, i) => o.scoops[i] === f);
      if (!(S.iceFor && valid(S.iceFor) && !R.orders.has(S.iceFor) && fits(S.iceFor))) { const n = needs(R, fits)[0]; S.iceFor = n ? n.o : null; }
      const o = S.iceFor, p0 = lift24(bbC(D.iceParts(ice.cont, ice.scoops)));
      if (!o) { if (!R.fly.some(j => j.ice)) return job(k, { type: 'drag', src: 'ice', pickAt: ctr(D.iceRect()), p0, p1: trashDrop(), h: 40 }); }
      else if (ice.scoops.length === o.scoops.length) { if (ready(ownerOf(o))) return job(k, Object.assign({ type: 'drag', src: 'ice', pickAt: ctr(D.iceRect()), p0, food: 'ice' }, toCust(ownerOf(o), o))); }
      else if (!R.fly.some(j => j.ice)) { const f = o.scoops[ice.scoops.length], parts = D.iceParts(ice.cont, ice.scoops.concat(f)), tub = D.solidR('tub_' + f);
        return flyTo(k, 'scoop_' + f, parts[parts.length - 1], ctr(tub), ctr(tub), { ice: true }, .8); }
    }
    const sushi = G.sushi;
    if (sushi && !D.isDragged('sushi') && !D.boardCat()) {
      const board = ctr(D.solidR('sushiBoard')), r = D.part(D.sushiId(sushi), ...AN().sushi.p);
      if (sushi.done) { const L = needs(R, o => o.t === 'sushi' && o.top === sushi.top), n = L.find(n => ready(n.c));
        if (n) return job(k, Object.assign({ type: 'drag', src: 'sushi', pickAt: board, p0: lift24(ctr(r)), food: 'sushi' }, toCust(n.c, n.o)));
        if (!L.length) return job(k, { type: 'drag', src: 'sushi', pickAt: board, p0: lift24(ctr(r)), p1: trashDrop(), h: 30 }); }
      else if (sushi.top) return job(k, { type: 'press', pickAt: board, dirX: board[0] });
      else if (!R.fly.some(j => j.sushi)) { const n = needs(R, o => o.t === 'sushi')[0];
        if (n) { const dish = D.solidR('dish_' + n.o.top), r1 = D.part(`sushi_${n.o.top}_0`, ...AN().sushi.p);
          return flyTo(k, `sushi_${n.o.top}_0`, r1, ctr(dish), ctr(dish), { sushi: true }, .55); }
        if (misDue()) return job(k, { type: 'drag', src: 'sushi', pickAt: board, p0: lift24(ctr(r)), p1: trashDrop(), h: 30 }); }
    }
    // 要饮料的：对应那个出水口空着就拿只杯子放上去接
    for (const n of needs(R, o => o.t === 'drink')) { const i = KINDS.indexOf(n.o.kind);
      if (G.drinks[i] || R.fly.some(j => j.cup === i)) continue;
      const r1 = D.part('cup_empty', ...AN().cups[i].p), paw = [k.post.x + (r1.x < k.post.x ? -12 : 12), k.post.foot - 30];
      return flyTo(k, 'cup_empty', r1, paw, ctr(D.tapRect(i)), { cup: i, dirX: r1.x }, .8); }
    // 要冰淇淋的：架子上拿杯子或甜筒
    if (!G.ice && !R.fly.some(j => j.ice)) { const n = needs(R, o => o.t === 'ice')[0];
      if (n) { S.iceFor = n.o; const h = D.solidR('holder_' + n.o.cont), r1 = D.iceParts(n.o.cont, [])[0];
        return flyTo(k, 'ice_' + n.o.cont, r1, ctr(h), ctr(h), { ice: true }, .85); } }
    // 要寿司的：先抓一团饭。捣乱咪快来了就先别开新的
    if (!G.sushi && !D.boardCat() && !misDue() && !R.fly.some(j => j.sushi)) { const n = needs(R, o => o.t === 'sushi')[0];
      if (n) { const dish = D.solidR('dish_rice'), r1 = D.part('sushi_loose', ...AN().sushi.p);
        return flyTo(k, 'sushi_loose', r1, ctr(dish), ctr(dish), { sushi: true }, .6); } }
    return null;
  }

  /* ---------- 2 号：汉堡 ---------- */
  function planBurger(k, R) {
    if (D.isDragged('burger') || R.fly.some(j => j.burger) || G.cats.some(c => c.job && c.job.w && c.job.toBoard)) return null;
    const b = G.burger;
    const fits = o => o.t === 'burger' && o.layers.length >= b.length && b.every((x, i) => o.layers[i] === x);
    if (!(S.burgerFor && valid(S.burgerFor) && !R.orders.has(S.burgerFor) && fits(S.burgerFor))) { const n = needs(R, fits)[0]; S.burgerFor = n ? n.o : null; }
    const o = S.burgerFor;
    if (!b.length && !o) return null;
    const p0 = () => lift24(bbC(D.burgerParts(b, undefined, undefined, 0.12, 3)));
    if (!o) return job(k, { type: 'drag', src: 'burger', pickAt: ctr(D.burgerRect()), p0: p0(), p1: trashDrop(), h: 50 });
    if (b.length === o.layers.length) return !ready(ownerOf(o)) ? null : job(k, Object.assign({ type: 'drag', src: 'burger', pickAt: ctr(D.burgerRect()), p0: p0(), food: 'burger' }, toCust(ownerOf(o), o)));
    const nx = o.layers[b.length], board = D.SP().burgerBoard;
    if (nx === 'patty') {
      // 熟了的肉饼：先拿盘上的，再拿锅里的
      const src = warmItems().concat(panItems()).find(x => x.it.kind === 'patty' && !R.items.has(x.it) && D.statusOf(x.it) === 'ok');
      return src ? dragPan(k, src, { p1: lift24(ctr(board)), toBoard: true, h: 50 }) : null;
    }
    const parts = D.burgerParts(b.concat(nx), undefined, undefined, 0.12, 3), dish = D.solidR('dish_' + nx);
    const id = 'L_' + (nx === 'bun' ? (b.length ? 'bunT' : 'bunB') : nx);
    return flyTo(k, id, parts[parts.length - 1], ctr(dish), ctr(dish), { burger: true }, .55);
  }

  const PLANS = [planPan, planBar, planBurger];

  /* ---------- 每帧 ---------- */
  function step(dt) {
    S.t += dt;
    if (S.noteT > 0) S.noteT -= dt;
    // 卷成寿司的那一回
    if (G.roll && !S.rollSeen) { S.rollSeen = G.roll; S.misSeen++; }
    if (G.roll && G.roll.ph === 'taken' && S.takenRoll !== G.roll) { S.takenRoll = G.roll; S.taken++; }
    // 少了猫：隔三到五秒补一只，跳回空出来的站位
    if (G.cats.length < 3 && !S.refill) { S.refill = { t: 3 + 2 * rnd() }; G.catCoats = S.coats.slice(); }   // 花色按站位记着，别让剩下的猫第二天换了位置
    if (S.refill && (S.refill.t -= dt) <= 0) { S.refill = null; refill(); }
    for (const k of G.cats) {
      k.t += dt;
      if (k.arrive) { k.arrive.t += dt; if (k.arrive.t >= k.arrive.dur) { k.arrive = null; k.cd = .6; fx(k.post.x, k.post.foot - 60, '补来一只猫助理', '#7d8f6f', 1.8); } continue; }
      if (rolled(k)) continue;
      if (k.job && k.job.w) { stepJob(k, dt); continue; }
      k.cd = Math.max(0, (k.cd || 0) - dt);
    }
    // 逮逃单：想溜的人起身一会儿以后，离得最近的闲猫伸爪按住
    for (const c of G.customers) if (c.state === 'sneak' && !c._cat && c.t > .9 + rnd() * .6) {
      const k = idle().sort((a, b) => Math.abs(a.post.x - c.x) - Math.abs(b.post.x - c.x))[0];
      if (!k) continue; c._cat = true;
      job(k, { type: 'tap', R: .3, dirX: c.x, act: () => { if (c.state === 'sneak') { const [x, y] = D.sneakAt(c); D.finger(pidOf(k), () => D.down(x, y)); if (c.state === 'caught') S.catches++; } } });
    }
    if (S.t - S.lastStart < GAP) return;
    const R = reserved();
    for (const k of idle().sort(() => rnd() - .5)) {
      const role = roleOf(k);
      let j = PLANS[role](k, R);
      // 别的岗位没猫：顺手把那边的活也干了
      for (let r = 0; !j && r < 3; r++) if (r !== role && absent(r)) j = PLANS[r](k, R);
      if (j) return;   // 一帧只起一件活
    }
  }
  const idle = () => G.cats.filter(k => !k.job && !k.arrive && !rolled(k) && !(k.cd > 0));

  function refill() {
    const used = new Set(G.cats.map(roleOf)), role = [0, 1, 2].find(i => !used.has(i));
    if (role == null) return;
    const inUse = G.cats.map(k => k.coat), coat = pick(D.COAT_KEYS.filter(x => !inUse.includes(x)));
    const k = { job: null, cd: 0, t: 0, post: D.CAT_POSTS[role], coat, arrive: { t: 0, dur: 1.3 } };
    G.cats.push(k); G.cats.sort((a, b) => roleOf(a) - roleOf(b)); G.cat = G.cats[0];
    G.owned.cat = G.owned.cat2 = G.owned.cat3 = true;
    G.catCoats = [0, 1, 2].map(i => { const o = G.cats.find(x => roleOf(x) === i); return o ? o.coat : G.catCoats.find(x => !G.cats.some(c => c.coat === x)); });
    S.coats = G.catCoats.slice(); S.refilled++;
  }

  return {
    step,
    // 开摊前：猫的那几档补齐，昨天的半截活清掉
    reset() { G.owned.cat = G.owned.cat2 = G.owned.cat3 = true; S.burgerFor = S.iceFor = null; S.refill = null; S.rollSeen = null; S.coats = G.catCoats.slice(); },
    // 收摊：记下今天的数，过一小会儿自己开下一天；结算不弹面板，只在顶上留一行小字
    dayEnded() { const s = G.stats; S.log.push({ day: G.day - 1, served: s.served, ran: s.ran, earned: s.earned, tips: s.tips, trashed: s.trashed, caught: s.caught, catLost: s.catLost });
      S.note = `第 ${G.day - 1} 天收摊 · 挣了 ${s.earned}`; S.noteT = 5; S.nextT = 2.2; },
    idle(dt) { if (S.noteT > 0) S.noteT -= dt; if (G.screen === 'summary' && (S.nextT -= dt) <= 0) D.startDay(); },
    drawNote(c, y) { if (!(S.noteT > 0) || !S.note) return; c.globalAlpha = Math.min(1, S.noteT / .6); D.label(c, S.note, W / 2, y + 20, 11, C.mute); c.globalAlpha = 1; },
    // 猫的姿势：伸爪到东西飞到那头为止，然后收回来
    pose(k) {
      const j = k.job; if (!j || !j.w) return null;
      const reachL = j.dir === 'L', on = j.type === 'press' ? j.done == null : j.type === 'tap' ? j.t < j.R + .1 : j.t < j.R + j.F;
      if (!on) return { pose: 'idle', dx: 0, dy: 0 };
      return { pose: reachL ? 'reachL' : 'reachR', dx: reachL ? -1 : 1, dy: j.t < j.R ? -2 : -1 };
    },
    // 补来的猫：从右边台面外面两跳回到站位
    arrivePos(k) { const a = k.arrive, u = Math.min(1, a.t / a.dur), x0 = W + 26, e = sstep(0, 1, u);
      return [x0 + (k.post.x - x0) * e, k.post.foot - 34 * Math.abs(Math.sin(Math.PI * 2 * u))]; },
    // 从料盒、碟子、桶里飞过去的那一样（拖着走的那些由 drawHeld 画）
    draw(c) {
      for (const k of G.cats) { const j = k.job; if (!j || !j.w || j.type !== 'fly' || j.landed) continue;
        const lift = 4; let r = j.r0, ground = ctr(r)[1], dy = -lift * sstep(0, j.R, j.t);
        if (j.t >= j.R) { const u = Math.min(1, (j.t - j.R) / j.F), e = sstep(0, 1, u);
          r = { x: j.r0.x + (j.r1.x - j.r0.x) * e, y: j.r0.y + (j.r1.y - j.r0.y) * e, w: j.r0.w + (j.r1.w - j.r0.w) * e, h: j.r0.h + (j.r1.h - j.r0.h) * e };
          ground = r.y + r.h / 2; dy = -lift * (1 - e) - arcY(u, j.h || 30); }
        c.fillStyle = 'rgba(60,45,35,.12)'; c.beginPath(); c.ellipse(r.x + r.w / 2 + 2, ground + r.h * .35, r.w * .3, r.h * .1 + 1, 0, 0, 7); c.fill();
        D.drawParts(c, [{ id: j.spr, x: r.x, y: r.y + dy, w: r.w, h: r.h }]); }
    },
    state: () => ({ t: S.t, served: S.served, jobs: S.jobs, log: S.log, catches: S.catches, misSeen: S.misSeen, taken: S.taken, refilled: S.refilled,
      cats: G.cats.map(k => ({ role: roleOf(k), coat: k.coat, busy: !!(k.job && k.job.w), arrive: !!k.arrive, rolled: rolled(k), type: k.job && k.job.type, airborne: !!(k.job && k.job.w && k.job.t >= k.job.R && !k.job.landed && k.job.type !== 'press' && k.job.type !== 'tap') })) }),
  };
}
