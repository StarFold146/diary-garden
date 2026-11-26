// 煎蛋：常数、熟度规则、着色器都从 ~/work/egg/egg.html 拷来（原目录没动）。
// 改动：去掉整页模式的柄和阴影（固定走 MINI 透明底），一口锅一个小 WebGL 画布，主画布 drawImage 贴上去。
'use strict';

/* ---------- egg.html 的常数（单位：秒；长度以锅内半径为 1），原样照抄 ---------- */
export const RAW_END = 6, TANGXIN_END = 12, GANGHAO_END = 24;
export const WHITE_SET_START = 0.4, WHITE_SET_END = 7;
export const YOLK_SET_START = 8, YOLK_SET_END = 20;
export const LACE_START = 10, LACE_FULL = 22, BURN_START = 24, BURN_FULL = 38;
export const FACE_BROWN_START = 2, FACE_BROWN_FULL = 22;
export const SPREAD_TAU = 1.6, MERGE_K = 0.12, RIM_GAP = 0.025, YOLK_BUMP = 0.85;
/* 游戏里改了的两个：锅里放了好几样东西，蛋缩小一点；蛋的时间整体快一点 */
export const EGG_SCALE = 1.55;                       // 原来是 2
export const WHITE_R_MIN = 0.23 * EGG_SCALE, WHITE_R_MAX = 0.29 * EGG_SCALE, YOLK_R = 0.082 * EGG_SCALE;

export const sstep = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

// 盛出来的说法：哪一面贴锅超过 GANGHAO_END 就是糊了；不然按两面加起来的时间分（egg.html 原样）
export function labelOf(e) {
  const total = e.tA + e.tB;
  if (Math.max(e.tA, e.tB) >= GANGHAO_END) return '糊了';
  return total < RAW_END ? '没熟' : total < TANGXIN_END ? '溏心' : '刚好';
}
export function cookOf(e) {
  const tA = e.tA, tB = e.tB, total = tA + tB, hi = Math.max(tA, tB);
  const under = e.down === 'B';
  const upT = under ? tA : tB;
  return {
    age: total, under, upT,
    spread: 1 - Math.exp(-total / SPREAD_TAU),
    set: under ? Math.max(sstep(WHITE_SET_START, WHITE_SET_END, total), sstep(0, 3, tA)) : sstep(WHITE_SET_START, WHITE_SET_END, total),
    lace: sstep(LACE_START, LACE_FULL, hi),
    burn: sstep(BURN_START, BURN_FULL, hi),
    yolk: under ? sstep(YOLK_SET_START, YOLK_SET_END, total) : Math.max(sstep(YOLK_SET_START, YOLK_SET_END, total), sstep(0, 2, tB)),
    faceBrown: sstep(FACE_BROWN_START, FACE_BROWN_FULL, upT),
    faceBurn: sstep(BURN_START, BURN_FULL, upT),
  };
}

let seedN = 0;
function extentOf(R, seed, es = EGG_SCALE) {
  let m = 0;
  for (let i = 0; i < 72; i++) { const a = i / 72 * Math.PI * 2;
    m = Math.max(m, .5 * Math.sin(2 * a + seed * 6.1) + .33 * Math.sin(3 * a + seed * 11.3) + .17 * Math.sin(5 * a + seed * 17.9)); }
  return R * (1 + .13 * m) + 0.022 * es;
}
// 打一个蛋，位置是锅坐标（y 朝上），整只蛋收在锅里
// es：这口锅里蛋相对锅半径有多大（锅越小数越大，蛋在台面上看着一样大）
export function newEgg(x, y, es = EGG_SCALE) {
  const R = (0.23 + 0.06 * ((seedN * 0.618) % 1)) * es;
  const seed = (seedN++ * 1.7311 + 0.37) % 6.283;
  const lim = Math.max(0, 0.985 - RIM_GAP - extentOf(R, seed, es)), l = Math.hypot(x, y);
  if (l > lim) { x *= lim / l; y *= lim / l; }
  return { x, y, R, es, seed, yk: 0.92 + 0.16 * ((seedN * 0.381) % 1), tA: 0, tB: 0, down: 'A' };
}

/* ---------- 着色器（egg.html 原样，固定 MINI） ---------- */
const VS = `attribute vec2 a;void main(){gl_Position=vec4(a,0.,1.);}`;
const makeFS = es => `#define MINI 1
#define NOPAN 1
#define ES ${es.toFixed(3)}
precision highp float;
uniform vec2 uC; uniform float uR;
uniform vec4 uE[8]; uniform vec4 uS[8]; uniform vec4 uY[8]; uniform vec4 uF[8];
uniform int uN;
const vec3 PAN  = vec3(.165,.156,.165);
const vec3 RIM  = vec3(.27,.255,.268);
const vec3 WHT  = vec3(.945,.925,.885);
const vec3 LACE = vec3(.70,.53,.34);
const vec3 BURNT= vec3(.20,.15,.12);
const vec3 YRUN = vec3(.93,.58,.15);
const vec3 YSET = vec3(.97,.74,.33);
float hash(vec2 p){ p=fract(p*vec2(123.34,456.21)); p+=dot(p,p+45.32); return fract(p.x*p.y); }
float vn(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.-2.*f);
  return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),f.x),f.y); }
float fbm(vec2 p){ return .55*vn(p)+.3*vn(p*2.13+7.1)+.15*vn(p*4.7-3.3); }
float smin(float a,float b,float k){ float h=clamp(.5+.5*(b-a)/k,0.,1.); return mix(b,a,h)-k*h*(1.-h); }
float blob(vec2 q, float R, float s, float sp){
  float a = atan(q.y,q.x);
  float w = .5*sin(2.*a+s*6.1)+.33*sin(3.*a+s*11.3)+.17*sin(5.*a+s*17.9);
  return length(q) - R*(1. + .13*sp*w);
}
const vec3 GOLD0 = vec3(.93,.89,.80);
const vec3 GOLD1 = vec3(.89,.79,.60);
const vec3 GOLD2 = vec3(.76,.60,.42);
vec3 goldOf(float fb){ return fb < .5 ? mix(GOLD0, GOLD1, fb*2.) : mix(GOLD1, GOLD2, fb*2. - 1.); }
vec3 faceBrown(vec3 wc, vec2 p, float fb, float fbz, float dots, float g, float inner, float px){
  if (fb <= .001 && fbz <= .001) return wc;
  vec3 gold = goldOf(fb) * (1. - .10*fbz);
  wc = mix(wc, gold + g*.04, clamp(fb*6., 0., 1.));
  float rw = (.006 + .05*fb + .025*fbz)*ES;
  float ri = inner + .006*ES*(fbm(p*(40./ES)) - .5);
  float rsolid = 1. - smoothstep(rw*(.2 + .15*fbz) - px, rw*(.2 + .15*fbz) + px, ri);
  float rdots = step(dots, pow(clamp(1. - ri/rw, 0., 1.), 1.5)*.85);
  vec3 ring = mix(mix(gold*.93, GOLD2*.82, fb), BURNT, fbz);
  wc = mix(wc, ring + g*.05, clamp(max(rsolid, rdots*.85)*clamp(fb*4. + fbz, 0., 1.), 0., 1.));
  return wc;
}
void main(){
  vec2 fc = gl_FragCoord.xy;
  float px = 1./uR;
  vec2 p = (fc - uC)/uR;
  float g = hash(fc) - .5;
  float r = length(p);
  vec2 L = normalize(vec2(-.6,.8));
  vec3 col = vec3(0.); float A = 0.;
#ifndef NOPAN
  if (r < 1.07+px) {
    vec2 n = p/max(r,1e-4);
    float lit = dot(n, L);
    vec3 rim = RIM + .07*lit + g*.04 + .012*sin(r*700.);
    rim = mix(rim, rim*.7, smoothstep(1.05,1.07,r));
    rim += .12*smoothstep(1.0+2.*px,1.0+.5*px,r)*max(lit,0.);
    vec3 floor_ = PAN + .006*sin(r*520.) + g*.045 - .03*lit*r;
    floor_ = mix(floor_, floor_*.75, smoothstep(.93,1.,r));
    vec3 pc = mix(floor_, rim, smoothstep(1.-px,1.+px,r));
    float pcov = 1.-smoothstep(1.07-px,1.07+px,r);
    col = pc*pcov + col*(1.-pcov); A = pcov + A*(1.-pcov);
  }
#endif
  float d = 1e3, wsum = 0.; vec4 st = vec4(0.), sf = vec4(0.); float thick = 0.;
  for (int i=0;i<8;i++){
    if (i>=uN) break;
    vec2 q = p - uE[i].xy;
    float di = blob(q, uE[i].z, uE[i].w, uY[i].y);
    d = smin(d, di, ${MERGE_K.toFixed(3)});
    float w = exp(-clamp(di, -.25, .25)*(70./ES)) + 1e-4;
    st += uS[i]*w; sf += uF[i]*w; wsum += w;
    thick = max(thick, 1.-smoothstep(uY[i].x*1.2, uY[i].x*2.6, length(q)));
  }
  st /= max(wsum,1e-4); sf /= max(wsum,1e-4);
  d = max(d, r-.985);
  if (uN > 0 && d < .05) {
    float set = st.x, lace = st.y*(1. - sf.x), burn = st.z*(1. - sf.x);
    float ln = fbm(p*(58./ES));
    float de = d + ES*(lace*.022*(ln-.45) + burn*.012*(ln-.5));
    float inner = -de;
    float a = 1.-smoothstep(-px,px,de);
    float opa = mix(mix(.38 + .3*thick, 1., set), 1., sf.x);
    vec3 wc = WHT + g*.05 - .04*(1.-set);
    wc -= .03*fbm(p*(22./ES))*set;
    float dots = hash(fc*1.013 + 17.);
    wc = faceBrown(wc, p, sf.y, sf.z, dots, g, inner, px);
    float lw = (.004 + .05*lace)*ES;
    float li = inner + .012*ES*(ln-.5);
    float lsolid = lace*(1.-smoothstep(lw*.25-px, lw*.25+px, li));
    float ldots = lace*step(dots, pow(clamp(1.-li/lw,0.,1.),1.6)*.9);
    wc = mix(wc, LACE + g*.08, clamp(max(lsolid*.95, ldots*.8),0.,1.));
    wc = mix(wc, LACE*.78, lace*(1.-smoothstep(-px, px, li-.003*ES)));
    float bw = (.006 + .13*burn)*ES;
    float bi = inner + .03*ES*(fbm(p*(30./ES))-.5);
    float bsolid = burn*(1.-smoothstep(bw*.45-px, bw*.45+px, bi));
    float bdots = burn*step(dots, pow(clamp(1.-bi/bw,0.,1.),1.3));
    wc = mix(wc, BURNT + g*.06, clamp(max(bsolid, bdots*.9),0.,1.));
    wc = mix(wc, wc*vec3(.86,.82,.78), burn*.7);
    // 透明底上：蛋白盖到锅外时也要算进不透明度（实际不会出锅）
    float al = a*opa; col = col*(1.-al) + wc*al; A = A*(1.-al) + al;
  }
  for (int i=0;i<8;i++){
    if (i>=uN) break;
    float yr = uY[i].x;
    if (yr <= 0.) continue;
    vec2 q = p - uE[i].xy;
    float dy = length(q) - yr;
    if (dy > px) continue;
    if (uF[i].x > .5) {
      float ys = uS[i].w;
      vec3 yc = mix(YRUN*vec3(.98,.95,.92), YSET, ys);
      vec3 film = mix(yc, WHT, .30) + g*.04;
      film = mix(film, film*vec3(.75,.68,.60), uF[i].z*.5);
      float feather = 3.5*px;
      float ya = 1. - smoothstep(-feather, 0., dy);
      float shade = clamp(dot(q/yr, -L), 0., 1.)*smoothstep(.5, 1., length(q)/yr);
      film *= 1. - .08*shade;
      float fa = ${YOLK_BUMP.toFixed(3)}*ya; col = col*(1.-fa) + film*fa; A = A*(1.-fa) + fa;
      continue;
    }
    float ys = uS[i].w, bu = uS[i].z;
    float yl = clamp(length(q)/yr, 0., 1.);
    vec3 yc = mix(YRUN, YSET, ys);
    yc *= 1. - .10*yl*yl - .06*dot(q/yr, -L)*.5;
    yc += g*mix(.03,.06,ys);
    yc -= .035*ys*step(.78, hash(fc+float(i)*3.1));
    yc = mix(yc, yc*vec3(.62,.5,.42), bu*.7);
    float hl = length((q - yr*vec2(-.34,.38))/vec2(1.,.7)) - yr*.24;
    float hl2 = length(q - yr*vec2(.18,.55)) - yr*.07;
    float gloss = (1.-ys)*(1.-bu);
    yc = mix(yc, vec3(1.,.97,.9), gloss*.85*(1.-smoothstep(-px,px,min(hl,hl2))));
    yc = mix(yc*.86, yc, smoothstep(-.012*ES, -.003*ES, dy));
    float ya2 = 1.-smoothstep(-px,px,dy); col = col*(1.-ya2) + yc*ya2; A = A*(1.-ya2) + ya2;
  }
  gl_FragColor = vec4(col, A);
}`;

function eggGeom(e) {
  const c = cookOf(e);
  const yolkIn = sstep(0, .25, c.age);
  return { c, wr: e.R * (0.18 + 0.82 * c.spread), yr: 0.082 * (e.es || EGG_SCALE) * e.yk * Math.min(1, yolkIn + .3) };
}

/* 一口锅一个渲染器。size 是画布边长（设备像素），锅内半径 = size/2/1.1 */
export class PanGL {
  constructor(es = EGG_SCALE) {
    this.cv = document.createElement('canvas');
    this.gl = null; this.ctx2 = null;
    try {
      const gl = this.cv.getContext('webgl', { antialias: false, alpha: true, premultipliedAlpha: true, preserveDrawingBuffer: true });
      if (gl) {
        const sh = (t, s) => { const o = gl.createShader(t); gl.shaderSource(o, s); gl.compileShader(o);
          if (!gl.getShaderParameter(o, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(o)); return o; };
        const prog = gl.createProgram();
        gl.attachShader(prog, sh(gl.VERTEX_SHADER, VS)); gl.attachShader(prog, sh(gl.FRAGMENT_SHADER, makeFS(es)));
        gl.linkProgram(prog);
        if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(prog));
        gl.useProgram(prog);
        const b = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, b);
        gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
        const loc = gl.getAttribLocation(prog, 'a'); gl.enableVertexAttribArray(loc); gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
        this.U = {}; for (const n of ['uC', 'uR', 'uE', 'uS', 'uY', 'uF', 'uN']) this.U[n] = gl.getUniformLocation(prog, n);
        this.gl = gl;
      }
    } catch (err) { console.warn('pan: 着色器起不来，用 2D', err); this.gl = null; }
    if (!this.gl) { this.cv = document.createElement('canvas'); this.ctx2 = this.cv.getContext('2d'); }
    this.E = new Float32Array(32); this.S = new Float32Array(32); this.Y = new Float32Array(32); this.F = new Float32Array(32);
  }
  get mode() { return this.gl ? 'webgl' : '2d'; }
  // eggs: [{x,y,R,seed,yk,tA,tB,down}]，返回画布
  render(size, eggs) {
    size = Math.max(8, Math.round(size));
    if (this.cv.width !== size || this.cv.height !== size) { this.cv.width = this.cv.height = size; }  // 新画布默认 300×150，宽正好等于 300 时高也要改
    const R = size / 2 / 1.1, C = size / 2;
    if (this.gl) {
      const gl = this.gl, n = Math.min(eggs.length, 8);
      gl.viewport(0, 0, size, size);
      const { E, S, Y, F } = this; E.fill(0); S.fill(0); Y.fill(0); F.fill(0);
      for (let i = 0; i < n; i++) {
        const e = eggs[i], g = eggGeom(e);
        E.set([e.x, e.y, g.wr, e.seed], i * 4);
        S.set([g.c.set, g.c.lace, g.c.burn, g.c.yolk], i * 4);
        Y.set([g.yr, g.c.spread, 0, 0], i * 4);
        F.set([g.c.under ? 1 : 0, g.c.faceBrown, g.c.faceBurn, 0], i * 4);
      }
      const U = this.U;
      gl.uniform2f(U.uC, C, C); gl.uniform1f(U.uR, R);
      gl.uniform4fv(U.uE, E); gl.uniform4fv(U.uS, S); gl.uniform4fv(U.uY, Y); gl.uniform4fv(U.uF, F); gl.uniform1i(U.uN, n);
      gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    } else {
      const c = this.ctx2; c.setTransform(1, 0, 0, 1, 0, 0); c.clearRect(0, 0, size, size);
      c.fillStyle = '#45404a'; c.beginPath(); c.arc(C, C, R * 1.07, 0, 7); c.fill();
      c.fillStyle = '#2a282a'; c.beginPath(); c.arc(C, C, R, 0, 7); c.fill();
      for (const e of eggs) {
        const g = eggGeom(e), col = eggColors(g.c);
        blobPath(c, C + e.x * R, C - e.y * R, g.wr * R, e.seed, g.c.spread);
        c.fillStyle = rgb(col.white); c.fill(); c.lineWidth = 2; c.strokeStyle = rgb(col.edge); c.stroke();
      }
      for (const e of eggs) {
        const g = eggGeom(e), col = eggColors(g.c);
        c.fillStyle = rgb(col.yolk); c.beginPath(); c.arc(C + e.x * R, C - e.y * R, g.yr * R, 0, 7); c.fill();
      }
    }
    return this.cv;
  }
}

/* ---------- 2D：拿在手上的蛋、单子上的蛋（egg.html 的 drawIcon 改成画进任意 ctx） ---------- */
function mixc(a, b, t) { return a.map((v, i) => Math.round(v + (b[i] - v) * t)); }
const rgb = a => `rgb(${a[0]},${a[1]},${a[2]})`;
function blobPath(c, x, y, R, seed, sp) {
  c.beginPath();
  for (let i = 0; i <= 48; i++) {
    const a = i / 48 * Math.PI * 2;
    const w = .5 * Math.sin(2 * a + seed * 6.1) + .33 * Math.sin(3 * a + seed * 11.3) + .17 * Math.sin(5 * a + seed * 17.9);
    const rr = R * (1 + .13 * sp * w);
    c[i ? 'lineTo' : 'moveTo'](x + Math.cos(a) * rr, y - Math.sin(a) * rr);
  }
  c.closePath();
}
function eggColors(c) {
  let white = mixc([150, 140, 140], [241, 236, 226], c.set);
  if (c.under) {
    const G0 = [237, 227, 204], G1 = [227, 201, 153], G2 = [194, 153, 107];
    const fb = c.faceBrown;
    white = fb < .5 ? mixc(G0, G1, fb * 2) : mixc(G1, G2, fb * 2 - 1);
    white = white.map(v => Math.round(v * (1 - .10 * c.faceBurn)));
    const ring = mixc(mixc(white.map(v => Math.round(v * .93)), G2.map(v => Math.round(v * .82)), fb), [51, 38, 31], c.faceBurn);
    const yc = mixc([232, 148, 42], [245, 190, 98], c.yolk);
    const film = mixc(mixc(yc, [241, 236, 226], .30), [120, 90, 70], c.faceBurn * .35);
    return { white, yolk: mixc(white, film, YOLK_BUMP), edge: ring };
  }
  white = mixc(white, [178, 135, 87], c.lace * .35);
  white = mixc(white, [60, 46, 38], c.burn * .8);
  let yolk = mixc([236, 150, 40], [243, 186, 90], c.yolk);
  yolk = mixc(yolk, [140, 95, 60], c.burn * .6);
  const edge = mixc(mixc(white, [178, 135, 87], c.lace), [45, 34, 28], c.burn);
  return { white, yolk, edge };
}
// 在 (x,y) 画一只直径约 s 的蛋。e 不给就画一只「刚好」的
const STD = { tA: 14, tB: 0, down: 'A', seed: 1.3 };
export function drawEggIcon(c, x, y, s, e) {
  e = e || STD;
  const g = cookOf(e), col = eggColors(g), seed = e.seed || 1.3;
  const lw = Math.max(1, s / 26);
  c.save();
  blobPath(c, x, y, s * .44, seed, 1);
  if (g.under) {
    c.fillStyle = rgb(col.white); c.fill();
    c.lineWidth = lw * 1.2; c.strokeStyle = rgb(col.edge); c.globalAlpha = Math.min(1, g.faceBrown * 4 + g.faceBurn); c.stroke(); c.globalAlpha = 1;
    c.fillStyle = rgb(col.yolk); c.globalAlpha = .5; c.beginPath(); c.arc(x, y, s * .19, 0, 7); c.fill();
    c.globalAlpha = 1; c.beginPath(); c.arc(x, y, s * .16, 0, 7); c.fill();
    c.restore(); return;
  }
  if (g.age < RAW_END) {
    c.fillStyle = 'rgba(214,208,206,.75)'; c.fill();
  } else {
    c.fillStyle = rgb(col.white); c.fill(); c.lineWidth = lw * 1.4; c.strokeStyle = rgb(col.edge); c.stroke();
  }
  c.fillStyle = rgb(col.yolk); c.beginPath(); c.arc(x, y, s * .165, 0, 7); c.fill();
  if (g.yolk < .5 && g.burn < .5) { c.fillStyle = 'rgba(255,248,232,.85)'; c.beginPath(); c.ellipse(x - s * .055, y - s * .05, s * .04, s * .028, 0, 0, 7); c.fill(); }
  c.restore();
}
