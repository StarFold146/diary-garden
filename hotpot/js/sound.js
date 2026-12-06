// 声音：全用 WebAudio 现合成，不读文件。第一次点屏幕以后才开（浏览器规矩）。
'use strict';
let A = null, master = null, noiseBuf = null, simmer = null, pourG = null;
export const Snd = {
  on: false,
  init() {
    if (A) return;
    try { A = new (window.AudioContext || window.webkitAudioContext)(); } catch (e) { return; }
    master = A.createGain(); master.gain.value = .55; master.connect(A.destination);
    noiseBuf = A.createBuffer(1, A.sampleRate * 2, A.sampleRate);
    const d = noiseBuf.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    // 咕嘟：一路噪声过带通，音量跟火力走
    const n = A.createBufferSource(); n.buffer = noiseBuf; n.loop = true;
    const bp = A.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = 420; bp.Q.value = .9;
    simmer = A.createGain(); simmer.gain.value = 0; n.connect(bp); bp.connect(simmer); simmer.connect(master); n.start();
    // 倒汤：另一路低一点的水声
    const n2 = A.createBufferSource(); n2.buffer = noiseBuf; n2.loop = true; n2.playbackRate.value = .7;
    const lp = A.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 900;
    pourG = A.createGain(); pourG.gain.value = 0; n2.connect(lp); lp.connect(pourG); pourG.connect(master); n2.start();
    this.on = true;
  },
  resume() { if (A && A.state === 'suspended') A.resume(); },
  simmer(level) { if (simmer) simmer.gain.setTargetAtTime(level, A.currentTime, .3); },
  pour(on) { if (pourG) pourG.gain.setTargetAtTime(on ? .22 : 0, A.currentTime, .06); },
  tone(f0, f1, dur, type = 'sine', vol = .2, delay = 0) {
    if (!A) return; const t = A.currentTime + delay, o = A.createOscillator(), g = A.createGain();
    o.type = type; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(Math.max(30, f1), t + dur);
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + .008); g.gain.exponentialRampToValueAtTime(.0008, t + dur);
    o.connect(g); g.connect(master); o.start(t); o.stop(t + dur + .02);
  },
  plop() { this.tone(260 + Math.random() * 80, 110, .16, 'sine', .22); },
  clink() { this.tone(2100, 2000, .18, 'sine', .07); this.tone(3150, 3100, .12, 'sine', .04); },
  coin() { this.tone(1180, 1180, .09, 'triangle', .09); this.tone(1580, 1580, .16, 'triangle', .09, .08); },
  tick() { this.tone(900, 700, .04, 'square', .03); },
  pick() { this.tone(640, 760, .06, 'triangle', .06); },
  nope() { this.tone(240, 180, .14, 'triangle', .08); },
};
