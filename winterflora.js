/* 冬天三样花在园子里的样子：凌波盏（水仙）、寒梅点（梅）、雪里团（山茶）。
   以前按基因套通用的雏菊/攒球/包心，水仙撞了秋天那批白花、梅像绿球上撒碎红纸、山茶像糖葫芦，这里一样样单画。
   只管种花模式里一丛丛长在地里的样子（garden.js 的 makeClump 调 clump）；插花台、明信片、杂交还是按 hybrid.js 的基因走，不动。
   笔法照花境：低面数、平色、不描边，同一颗种子（bed.seed）每次长得一样，随机数全从 makeClump 传进来的 r() 拿。
   颜色比 hybrid.js 里的底色收一点：梅和山茶两样红往暗、往灰里压，夜里跟白水仙、蓝灰地面分得开 */
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { mat } from './shop/look.js';

export const KINDS = ['narcissus', 'meihua', 'camellia'];
export const has = (k) => KINDS.includes(k);
/* 种花面板上那颗小圆点也用收过的颜色 */
export const CHIP = { narcissus: '#f3efe2', meihua: '#bb5560', camellia: '#a8434b' };

const PAL = {
  mei: { bark: '#3a2b26', bark2: '#47352d', petal: '#bb5560', petal2: '#c66870', bud: '#8a2f3b', heart: '#6e2a31', stamen: '#e9cf7e' },
  narc: { tepal: '#f4f0e4', tepal2: '#e9e4d3', cup: '#f0c84c', cupIn: '#d6a238', ovary: '#88a466', leaf: '#4c7d5d', leaf2: '#578a67', scape: '#6c976c', spathe: '#cbbd96' },
  cam: { petal: '#a8434b', petal2: '#ae484f', petal3: '#a34048', leaf: '#3d7543', leaf2: '#427b47', leafIn: '#386e3e', sheen: '#5f965c', rib: '#6c9a5c', stem: '#4b3a2e', stamen: '#e3bf4c', bud: '#4d7a4a' },
};

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const UP = V(0, 1, 0);
const nonIdx = (g) => { const n = g.index ? g.toNonIndexed() : g; for (const k of Object.keys(n.attributes)) if (!['position', 'normal', 'uv'].includes(k)) n.deleteAttribute(k); if (!n.attributes.normal) n.computeVertexNormals(); return n; };

/* 一株画完是一把 [颜色, 几何]，最后按颜色并成几个网格 */
function Bag() {
  const m = new Map();
  return {
    put(c, g) { if (!m.has(c)) m.set(c, []); m.get(c).push(nonIdx(g)); },
    meshes() { const out = []; for (const [c, list] of m) { const g = mergeGeometries(list); if (g) out.push(new THREE.Mesh(g, mat(c, { side: THREE.DoubleSide }))); } return out; },
  };
}
/* Y 轴对准 y、Z 轴尽量贴着 zHint 的一个朝向矩阵 */
function frame(y, zHint, pos, s = 1) {
  const Y = y.clone().normalize(); let Z = zHint.clone().addScaledVector(Y, -zHint.dot(Y));
  if (Z.lengthSq() < 1e-6) Z = Math.abs(Y.x) < .9 ? V(1, 0, 0).addScaledVector(Y, -Y.x) : V(0, 0, 1).addScaledVector(Y, -Y.z);
  Z.normalize(); const X = new THREE.Vector3().crossVectors(Y, Z);
  const M = new THREE.Matrix4().makeBasis(X, Y, Z); M.scale(V(s, s, s)); M.setPosition(pos); return M;
}
const perp = (d, r) => { const a = V(r() - .5, r() - .5, r() - .5).cross(d); return a.lengthSq() < 1e-6 ? V(1, 0, 0) : a.normalize(); };
/* 一截枝：a 到 b 的细圆柱，接头补一粒圆，折角处看不出缝 */
function limb(bag, c, a, b, r0, r1, sides = 5) {
  const d = new THREE.Vector3().subVectors(b, a), L = d.length();
  const g = new THREE.CylinderGeometry(r1, r0, L, sides, 1);
  g.applyMatrix4(frame(d, perp(d, () => .3), a.clone().addScaledVector(d, .5)));
  bag.put(c, g);
  const k = new THREE.IcosahedronGeometry(r1 * 1.05, 0); k.translate(b.x, b.y, b.z); bag.put(c, k);
}
const ball = (r, d1 = 7, d2 = 4) => new THREE.SphereGeometry(r, d1, d2);

/* —— 花头：都在本地坐标里画，花脸朝 +Y，再整朵摆过去 —— */
/* 一片瓣：扁圆，躺在 XZ 平面朝 -Z 伸出去，从 inner 起，tilt 往花脸那边翘 */
function petalAt(L, W, th, inner, tilt, ang) {
  const g = ball(1, 8, 5); g.scale(W / 2, th, L / 2); g.translate(0, 0, -(inner + L / 2)); g.rotateX(tilt); g.rotateY(ang); return g;
}
/* 水仙那片尖椭圆的被片：中间宽、梢上收尖，微微往前兜 */
function tepalGeo(L, W) {
  const sh = new THREE.Shape(), N = 8; sh.moveTo(0, 0);
  for (let i = 1; i <= N; i++) { const t = i / N; sh.lineTo(W / 2 * Math.sin(Math.PI * Math.pow(t, .7)) * (1 - .25 * t), t * L); }
  for (let i = N - 1; i >= 1; i--) { const t = i / N; sh.lineTo(-W / 2 * Math.sin(Math.PI * Math.pow(t, .7)) * (1 - .25 * t), t * L); }
  const g = new THREE.ShapeGeometry(sh, 2), p = g.attributes.position;
  for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i); p.setZ(i, x * x * 14 - y * y * 3); }   /* 两边兜、梢往后掠一点 */
  g.computeVertexNormals(); return g;
}
function narcissusHead(r, s) {
  const P = PAL.narc, out = [], L = .027 * s, W = .016 * s, a0 = r() * 6.28;
  for (let i = 0; i < 6; i++) {   /* 外三片内三片，内圈略小略白一点 */
    const g = tepalGeo(L * (i % 2 ? .92 : 1), W * (i % 2 ? .9 : 1)); g.rotateX(-Math.PI / 2); g.rotateX(.18 + (i % 2) * .06); g.translate(0, (i % 2) * .0015 * s, 0); g.rotateY(a0 + i * Math.PI / 3);
    out.push([i % 2 ? P.tepal2 : P.tepal, g]);
  }
  /* 副冠：一只小杯，外黄里深，杯口一圈往外撇，看得出是空的 */
  const R0 = .0068 * s, H = .0125 * s;   /* 杯口比杯底宽：底收窄，往上张开，口沿再撇一点 */
  const cup = new THREE.LatheGeometry([[R0 * .55, 0], [R0 * .72, H * .35], [R0 * 1.0, H * .78], [R0 * 1.42, H]].map(([x, y]) => new THREE.Vector2(x, y)), 12);
  out.push([P.cup, cup]);
  const inn = new THREE.LatheGeometry([[0, H * .1], [R0 * .45, H * .12], [R0 * .62, H * .38], [R0 * .88, H * .76], [R0 * 1.26, H * .96]].map(([x, y]) => new THREE.Vector2(x, y)), 12);
  out.push([P.cupIn, inn]);
  const ov = ball(.003 * s, 6, 4); ov.scale(1, 1.4, 1); ov.translate(0, -.004 * s, 0); out.push([P.ovary, ov]);   /* 花后头一粒绿子房 */
  return out;
}
function meiHead(r, s) {
  const P = PAL.mei, out = [], a0 = r() * 6.28;
  for (let i = 0; i < 5; i++) out.push([i % 2 ? P.petal2 : P.petal, petalAt(.016 * s, .016 * s, .0025 * s, .002 * s, .3, a0 + i * Math.PI * 2 / 5)]);
  const h = ball(.005 * s, 6, 3); h.scale(1, .5, 1); out.push([P.heart, h]);
  for (let i = 0; i < 5; i++) { const a = a0 + i * 1.26 + .6, st = new THREE.OctahedronGeometry(.0018 * s, 0); st.translate(Math.cos(a) * .005 * s, .0045 * s, Math.sin(a) * .005 * s); out.push([P.stamen, st]); }   /* 一圈细蕊点 */
  return out;
}
function camelliaHead(r, s) {
  const P = PAL.cam, out = [], a0 = r() * 6.28;
  /* 三层圆瓣，一层比一层小、一层比一层立，层与层错开半瓣 */
  const rings = [[7, .031, .03, .007, .1, P.petal], [6, .023, .024, .0065, .32, P.petal2], [5, .015, .016, .006, .62, P.petal3]];
  rings.forEach(([n, L, W, inner, tilt, c], k) => {
    for (let i = 0; i < n; i++) { const g = petalAt(L * s * (.92 + r() * .16), W * s, .0035 * s, inner * s, tilt + (r() - .5) * .12, a0 + (i + k * .5) * Math.PI * 2 / n); g.translate(0, k * .0035 * s, 0); out.push([c, g]); }
  });
  /* 中间一簇黄蕊：一整块短筒，顶上收圆，不撒小点（一圈小点远看是一堆麻点） */
  const cyl = new THREE.CylinderGeometry(.0085 * s, .006 * s, .013 * s, 8); cyl.translate(0, .012 * s, 0); out.push([P.stamen, cyl]);
  const cap = ball(.0085 * s, 8, 4); cap.scale(1, .45, 1); cap.translate(0, .0185 * s, 0); out.push([P.stamen, cap]);
  return out;
}
const putAll = (bag, parts, M) => { for (const [c, g] of parts) { g.applyMatrix4(M); bag.put(c, g); } };

/* —— 梅：一枝近黑的细枝，折角往上走，岔两三根，花贴着枝开、少，枝梢多是苞 —— */
function meiTwig(bag, r, x, z, s, az = r() * 6.28) {
  const P = PAL.mei, segs = [];
  const lean = .18 + r() * .25;
  let p = V(x, 0, z), d = V(Math.sin(lean) * Math.cos(az), Math.cos(lean), Math.sin(lean) * Math.sin(az)), rad = .0068 * s;
  const nMain = 3 + (r() < .5 ? 1 : 0); let flip = r() < .5 ? 1 : -1;
  for (let i = 0; i < nMain; i++) {
    const L = (.065 + r() * .035) * s * (i === 0 ? 1.2 : 1), q = p.clone().addScaledVector(d, L), r1 = rad * .72;
    segs.push({ a: p, b: q, d: d.clone(), r0: rad, r1, depth: 0, last: i === nMain - 1 });
    if (i > 0 && r() < .9) {   /* 岔枝：从节上斜出去，短而直，再折一下 */
      const side = d.clone().applyAxisAngle(perp(d, r), (.65 + r() * .35) * (r() < .5 ? 1 : -1)); if (side.y < .15) side.y = .15; side.normalize();
      let sp = p.clone(), sd = side, sr = rad * .55; const ns = 1 + (r() < .55 ? 1 : 0);
      for (let j = 0; j < ns; j++) { const sl = (.045 + r() * .04) * s, sq = sp.clone().addScaledVector(sd, sl); segs.push({ a: sp, b: sq, d: sd.clone(), r0: sr, r1: sr * .7, depth: 1, last: j === ns - 1 }); sp = sq; sr *= .7; sd = sd.clone().applyAxisAngle(perp(sd, r), .35 + r() * .2); if (sd.y < .1) sd.y = .1; sd.normalize(); }
    }
    p = q; rad = r1;
    d = d.clone().applyAxisAngle(perp(d, r), flip * (.38 + r() * .25)); flip = -flip; if (d.y < .45) { d.y = .45; } d.normalize();   /* 之字折角，整体还是往上 */
  }
  for (const sg of segs) limb(bag, sg.depth ? P.bark2 : P.bark, sg.a, sg.b, sg.r0, sg.r1, sg.depth ? 4 : 5);
  /* 花位：沿枝错开，一截最多一朵；先空出一两截不开花，再让一朵靠近某根枝梢，剩下的随机散在别的截上 */
  const pool = segs.slice(1);
  for (let i = pool.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [pool[i], pool[j]] = [pool[j], pool[i]]; }
  const nEmpty = pool.length >= 5 ? 2 : pool.length >= 3 ? 1 : 0, live = pool.slice(nEmpty), fl = [];
  const tip = live.find((sg) => sg.last); if (tip) fl.push([tip, .78 + r() * .1]);
  for (const sg of live) { if (fl.length >= 4 + Math.floor(r() * 2)) break; if (sg !== tip) fl.push([sg, .25 + r() * .5]); }
  for (const [sg, t] of fl) {
    const at = sg.a.clone().lerp(sg.b, t), side = perp(sg.d, r), face = side.clone().multiplyScalar(.8).addScaledVector(UP, .55).addScaledVector(sg.d, .2).normalize();
    const pos = at.addScaledVector(side, sg.r0 + .004 * s);
    putAll(bag, meiHead(r, s * (1.3 + r() * .25)), frame(face, sg.d, pos));
  }
  for (const sg of segs) {   /* 梢头一粒苞，节上偶尔再一粒 */
    if (sg.last && r() < .85) { const b = ball(.0055 * s, 6, 4); b.scale(1, 1.25, 1); b.applyMatrix4(frame(sg.d, UP, sg.b.clone().addScaledVector(sg.d, .004 * s))); bag.put(P.bud, b); }
    else if (!sg.last && r() < .25) { const side = perp(sg.d, r), b = ball(.0045 * s, 6, 4); b.translate(0, 0, 0); b.applyMatrix4(frame(side, sg.d, sg.a.clone().lerp(sg.b, .5 + r() * .3).addScaledVector(side, sg.r0 + .003 * s))); bag.put(P.bud, b); }
  }
}

/* —— 水仙：一把细长直挺的扁叶，一根花葶挑两三朵，朝一侧微微低头 —— */
function strapLeaf(bag, c, base, az, lean, L, W, bend) {
  const N = 5, pos = [], idx = [];
  for (let i = 0; i <= N; i++) {
    const t = i / N, w = W * (t < .85 ? 1 - t * .15 : (1 - t) / .15 * .85) / 2, x = Math.sin(lean) * L * t + bend * t * t * t, y = Math.cos(lean) * L * t - bend * .3 * t * t * t;
    pos.push(x, y, -w, x, y, w);
  }
  for (let i = 0; i < N; i++) { const a = i * 2; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(new Array(pos.length / 3 * 2).fill(0), 2)); g.setIndex(idx); g.computeVertexNormals();
  g.rotateY(az); g.translate(base.x, base.y, base.z); bag.put(c, g);
}
function narcissusTuft(bag, r, x, z, s) {
  const P = PAL.narc, nL = 4 + Math.floor(r() * 3), az0 = r() * 6.28;
  for (let i = 0; i < nL; i++) {
    const az = az0 + i / nL * 6.28 + (r() - .5) * .5, b = V(x + Math.cos(az) * .008 * s, 0, z - Math.sin(az) * .008 * s);
    strapLeaf(bag, i % 2 ? P.leaf2 : P.leaf, b, az, .06 + r() * .16, (.2 + r() * .1) * s, .019 * s, (r() < .35 ? .03 : .008) * s);
  }
  /* 花葶：比叶子高一截，顶上一片干膜苞，两三根小梗往同一侧伸，花脸朝外微微往下 */
  const nS = r() < .45 ? 2 : 1, face0 = r() * 6.28;
  for (let q = 0; q < nS; q++) {   /* 有的一把叶子里抽两根葶，第二根矮一点、朝另一边 */
    const face = face0 + q * (1.6 + r()), H = (.3 + r() * .05) * s * (q ? .82 : 1), lean = .05 + r() * .06;
    const top = V(x + Math.cos(face) * Math.sin(lean) * H, Math.cos(lean) * H, z + Math.sin(face) * Math.sin(lean) * H);
    limb(bag, P.scape, V(x, 0, z), top, .0045 * s, .0036 * s, 5);
    const sp = new THREE.ConeGeometry(.005 * s, .02 * s, 5); sp.translate(0, .01 * s, 0); sp.applyMatrix4(frame(V(-Math.cos(face) * .3, 1, -Math.sin(face) * .3), UP, top)); bag.put(P.spathe, sp);
    const m = q ? 2 : 2 + (r() < .65 ? 1 : 0);
    for (let j = 0; j < m; j++) {
      const a = face + (j - (m - 1) / 2) * .75 + (r() - .5) * .25, hd = V(Math.cos(a), 0, Math.sin(a)), Lp = (.022 + r() * .016) * s;
      const end = top.clone().addScaledVector(hd, Lp).add(V(0, (j === Math.floor(m / 2) ? .012 : .002) * s, 0));
      limb(bag, P.scape, top, end, .0024 * s, .002 * s, 4);
      const nod = .18 + r() * .25, F = hd.clone().multiplyScalar(Math.cos(nod)).add(V(0, -Math.sin(nod), 0)).normalize();
      putAll(bag, narcissusHead(r, s * (2.1 + r() * .15)), frame(F, UP, end.clone().addScaledVector(F, .004 * s)));
    }
  }
}

/* —— 山茶：矮矮一丛，厚亮的深绿椭圆叶一片片朝外摊，花头一两朵，大、沉，贴着叶子开 —— */
function camLeaf(bag, c, at, dir, L, W, face = null) {
  /* 宽椭圆、叶尖圆钝、有厚度；Y 是叶长，Z 是叶面法向。叶面上一块亮一点的面当反光，看着厚、亮 */
  const nrm = face ? face.clone() : UP.clone().addScaledVector(dir, -.35), M = frame(dir, nrm, at);
  const g = ball(1, 9, 5); g.scale(W / 2, L / 2, .005); g.translate(0, L / 2, 0); g.applyMatrix4(M); bag.put(c, g);
  /* 叶面上不再贴亮条和中脉：一片叶一道浅线，几十片叠起来远看成了一片碎点 */
}
function camelliaBush(bag, r, x, z, s, nFlower) {
  /* 一个矮丛：几根短木枝从土里斜出来，叶子贴着株型一片片往外铺、往下垂，一片压一片；一边高一边低，不是正圆 */
  const P = PAL.cam, RX = (.13 + r() * .02) * s, RY = (.14 + r() * .025) * s, az0 = r() * 6.28, hiAz = r() * 6.28, base = V(x, 0, z);
  const hOf = (a) => 1 + .28 * Math.cos(a - hiAz);   /* 高的那边往上拱 */
  for (let i = 0; i < 3; i++) { const a = az0 + i * 2.1; limb(bag, P.stem, base, V(x + Math.cos(a) * RX * .35, RY * .4, z + Math.sin(a) * RX * .35), .0065 * s, .0045 * s, 5); }
  const core = new THREE.IcosahedronGeometry(1, 1); core.scale(RX * .78, RY * .5, RX * .78); core.translate(x + Math.cos(hiAz) * RX * .12, RY * .5, z + Math.sin(hiAz) * RX * .12); bag.put(P.leafIn, core);   /* 里头垫一团绿，叶缝里不透光 */
  const nl = 21 + Math.floor(r() * 4), spots = [];   /* 叶子少一些、大一些，整丛读成几大块 */
  for (let k = 0; k < nl; k++) {
    const u = (k + .5) / nl, el = .28 + u * 1.18 + (r() - .5) * .1, a = az0 + k * 2.39996 + (r() - .5) * .3;   /* 金角绕一圈，从底往顶 */
    const ce = Math.cos(el), se = Math.sin(el), n = V(ce * Math.cos(a), se, ce * Math.sin(a)), dn = V(se * Math.cos(a), -ce, se * Math.sin(a));
    const at = V(x + RX * ce * Math.cos(a) * .8, RY * (.12 + .8 * se) * hOf(a), z + RX * ce * Math.sin(a) * .8);
    const ld = n.clone().multiplyScalar(.55).addScaledVector(dn, .62).addScaledVector(UP, .15).normalize();   /* 叶尖顺着株型往外往下，微微垂 */
    camLeaf(bag, k % 2 ? P.leaf2 : P.leaf, at.clone().addScaledVector(ld, -.014 * s), ld, (.072 + r() * .012) * s, (.045 + r() * .006) * s, n);
    spots.push([at, n, el, a]);
  }
  /* 花：从上半截挑，两朵之间隔开（方向差得够远，高低也错开）；花脸朝天略往外，往叶子里沉一点，底下补两片叶托着 */
  const top = spots.filter((p) => p[2] > .7 && p[2] < 1.3);
  for (let i = top.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [top[i], top[j]] = [top[j], top[i]]; }
  const picked = [];
  for (const sp of top) { if (picked.length >= nFlower) break; if (picked.every((q) => q[1].dot(sp[1]) < .35 && Math.abs(q[2] - sp[2]) > .12)) picked.push(sp); }
  for (const [at, n] of picked) {
    const F = UP.clone().multiplyScalar(1.3).addScaledVector(n, .75).normalize(), pos = at.clone().addScaledVector(n, .016 * s);
    putAll(bag, camelliaHead(r, s * (1.75 + r() * .12)), frame(F, n, pos));
    for (let k = 0; k < 2; k++) { const a = r() * 6.28, ld = V(Math.cos(a), -.1, Math.sin(a)).addScaledVector(n, .6).normalize(); camLeaf(bag, P.leaf, pos.clone().addScaledVector(F, -.01 * s), ld, .052 * s, .036 * s, UP.clone().addScaledVector(n, .5)); }
  }
  const bs = top.find((t) => !picked.includes(t) && picked.every((q) => q[1].dot(t[1]) < .5));
  if (bs && r() < .7) { const b = ball(.009 * s, 7, 5); b.scale(1, 1.2, 1); b.applyMatrix4(frame(bs[1], UP, bs[0].clone().addScaledVector(bs[1], .018 * s))); bag.put(P.bud, b); }
}

/* 一丛：n 是疏密（稀 6 / 中 11 / 密 18），R0 是这丛的半径；三样都比别的花少画几株，留空 */
export function clump(g, kind, n, R0, r) {
  const bag = Bag(), spot = (k, m) => { const a = r() * 6.28 + k / m * 6.28, rr = m === 1 ? r() * R0 * .15 : (.35 + .65 * Math.sqrt(r())) * R0 * .85; return [Math.cos(a) * rr, Math.sin(a) * rr]; };
  if (kind === 'meihua') {
    const m = n <= 6 ? 1 : n <= 11 ? 2 : 3;
    for (let i = 0; i < m; i++) {   /* 几根枝左右排开、各往外歪，从正面看不叠成一根 */
      const off = m === 1 ? 0 : (i - (m - 1) / 2) / (m - 1) * R0 * .85, x = off + (r() - .5) * .04, z = (r() - .5) * R0 * .5;
      const az = m === 1 ? r() * 6.28 : (off > 0 ? 0 : Math.PI) + (r() - .5) * .9 + (i === (m - 1) / 2 ? Math.PI / 2 : 0);
      meiTwig(bag, r, x, z, 1.7 + r() * .3, az);
    }
  } else if (kind === 'narcissus') {
    const m = n <= 6 ? 2 : n <= 11 ? 3 : 5;
    for (let i = 0; i < m; i++) { const [x, z] = spot(i, m); narcissusTuft(bag, r, x, z, 1.4 + r() * .25); }
  } else if (kind === 'camellia') {
    const m = n <= 6 ? 1 : n <= 11 ? 2 : 3;
    for (let i = 0; i < m; i++) { const [x, z] = spot(i, m); camelliaBush(bag, r, x, z, 1.5 + r() * .25, i === 0 && r() < .6 ? 2 : 1); }
  }
  for (const me of bag.meshes()) g.add(me);
}
