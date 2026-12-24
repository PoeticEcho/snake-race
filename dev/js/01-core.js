(function(){
'use strict';

/* =====================================================================
   푸른뱀돌이 레이싱 — 엄마를 찾아가는 귀여운 푸른뱀돌이
   Single-file Three.js game (r160 classic build).
   ===================================================================== */

// ---------------------------------------------------------------- helpers
const $ = s => document.querySelector(s);
const clamp = (v, a, b) => (v < a ? a : (v > b ? b : v));
const lerp = (a, b, t) => a + (b - a) * t;
const damp = (a, b, k, dt) => a + (b - a) * (1 - Math.exp(-k * dt));
const smooth = t => { t = t < 0 ? 0 : (t > 1 ? 1 : t); return t * t * (3 - 2 * t); };
const rand = (a, b) => a + Math.random() * (b - a);
const randi = (a, b) => Math.floor(rand(a, b + 1));
const pick = a => a[Math.floor(Math.random() * a.length)];
const shuffle = a => { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); const t = a[i]; a[i] = a[j]; a[j] = t; } return a; };
const TAU = Math.PI * 2;

const STAGE_LEN = 300;          // world distance per stage
const FINALE_SECONDS = 48;      // 마지막 해왕성 스테이지 — 48초 「푸른뱀돌이송」 길이에 맞춤
const SPAWN_AHEAD = 150;        // how far ahead objects are generated
const LANES = [-2.3, 0, 2.3];   // lane x positions
const GRAV = 33;
const JUMP_V = 11.9;
const BOOST_DURATION = 3.0;

function fatal(msg) {
  const d = document.createElement('div');
  d.style.cssText = 'position:fixed;inset:0;z-index:99;display:flex;align-items:center;justify-content:center;padding:24px;text-align:center;background:#0a1640;color:#fff;font:16px/1.6 sans-serif;';
  d.textContent = msg;
  document.body.appendChild(d);
}
if (!window.THREE) {
  fatal('Three.js를 불러오지 못했어요. 인터넷 연결을 확인한 뒤 새로고침해 주세요.');
  return;
}

// ---------------------------------------------------------------- stages
const BASE_PAL = {
  trunk: 0x8a5a2e, leaf1: 0x5fcf5c, leaf2: 0x37a34a, pine1: 0x2f8a63, pine2: 0x236d50,
  rock: 0xa9a39a, rock2: 0x8c8f9b, cloud: 0xffffff, flowerA: 0xff7fa8, flowerB: 0xffd93a,
  pole: 0x5a5f75, lampGlow: 0xfff2a8, mount1: 0x7d9bb5, mount2: 0x5f7f9d, snow: 0xffffff,
  planet1: 0x9a6bff, planet2: 0x5d35cc, ring: 0xffe08a, crystal: 0x8fe6ff, crystal2: 0xc2a6ff,
  sand: 0xf6e1b0, wave: 0x9be9ff, wave2: 0xffffff, buoy1: 0xff5d5d, buoy2: 0xffffff, glow: 0xffb347,
  coral: 0xff7d9b, coral2: 0xffb15c, wood: 0x8a5a2e
};
function pal(o) { return Object.assign({}, BASE_PAL, o || {}); }

// bg: ./assets backdrop (540x960 illustrated sky), bgTint: planet tone blended over bg_space,
// skyProp: main celestial for the stage (STAGE 5 'saturn' sprite · 11 'saturnRing' · 12 'uranusRing'; null = bare sky),
// spaceArt: show the small distant planet props (STAGE 5 우주 only),
// fogNear/fogFar: stage fog distance (해왕성은 자욱한 메탄가스처럼 더 짙게), mist: 해왕성 메탄가스 입자 강도
const STAGES = [
  { name: '낮', icon: '☀️',
    sky: ['#2f9bff', '#8fd9ff', '#ecfcff'], fog: 0xc6edff, ground: 0x74d45c, road: 0xf7e1ae, curb: 0xffd76a,
    hemiSky: 0xffffff, hemiGround: 0x9ee386, dir: 0xfff6dd, starOp: 0, skyProp: null, bg: 'bg_day.webp',
    decor: ['tree', 'tree', 'bush', 'bush', 'flower', 'flower', 'cloud', 'cloud'],
    low: ['ob_rock', 'ob_boulder', 'ob_stump'], air: ['arch'], pal: pal({}) },
  { name: '밤', icon: '🌙',
    sky: ['#060b2c', '#132159', '#3d5098'], fog: 0x22306a, ground: 0x2a4a7c, road: 0x5b6ca8, curb: 0x93a6e8,
    hemiSky: 0xa9bdff, hemiGround: 0x3a4f8e, dir: 0xcdd8ff, starOp: 1, skyProp: null, bg: 'bg_night.webp',
    decor: ['tree', 'tree', 'pine', 'lamp', 'lamp', 'bush', 'cloud'],
    low: ['ob_rock', 'ob_stump', 'ob_boulder'], air: ['arch'],
    pal: pal({ trunk: 0x4a3d56, leaf1: 0x2e6c66, leaf2: 0x22504f, pine1: 0x2b5e66, pine2: 0x1e464e,
      rock: 0x6a7190, rock2: 0x525978, cloud: 0x8597c9, pole: 0x7783ad, lampGlow: 0xffe58a }) },
  { name: '바다', icon: '🌊',
    sky: ['#1fa6ff', '#79e0ff', '#dffaff'], fog: 0xa6ebff, ground: 0x2d9be6, road: 0xffe6b8, curb: 0xffb37a,
    hemiSky: 0xffffff, hemiGround: 0x63c7f2, dir: 0xfff6dd, starOp: 0, skyProp: null, bg: 'bg_sea.webp',
    decor: ['palm', 'palm', 'wave', 'wave', 'wave', 'buoy', 'buoy', 'rock', 'cloud'],
    low: ['ob_desert_rock', 'ob_rock'], air: ['arch'],
    pal: pal({ trunk: 0xa8743f, leaf1: 0x3fc46b, leaf2: 0x2a9d55, rock: 0xd8b98a, rock2: 0xb99a70,
      sand: 0xffe3aa, wave: 0x9be9ff, wave2: 0xffffff }) },
  { name: '산', icon: '⛰️',
    sky: ['#6db8e8', '#b4e0f2', '#eef8f4'], fog: 0xcfe7e0, ground: 0x4ea16c, road: 0xd3bd92, curb: 0xb4d78a,
    hemiSky: 0xffffff, hemiGround: 0x8cc9a2, dir: 0xfff8e6, starOp: 0, skyProp: null, bg: 'bg_mountain.webp',
    decor: ['pine', 'pine', 'pine', 'mountain', 'mountain', 'rock', 'rock', 'bush', 'cloud'],
    low: ['ob_boulder', 'ob_rock', 'ob_stump'], air: ['arch'],
    pal: pal({ trunk: 0x7a5636, pine1: 0x2f8a63, pine2: 0x236d50, mount1: 0x7d9bb5, mount2: 0x5f7f9d,
      snow: 0xffffff, rock: 0x99928a, rock2: 0x7c7d86, leaf1: 0x4fb066, leaf2: 0x368c4f }) },
  { name: '우주', icon: '🌌',
    sky: ['#07021f', '#1e0f52', '#52279b'], fog: 0x2a1462, ground: 0x2a1766, road: 0x8a5cff, curb: 0xd0b3ff,
    hemiSky: 0xb9a6ff, hemiGround: 0x4b2ea0, dir: 0xe8dcff, starOp: 1, skyProp: 'saturn', bg: 'bg_space.webp', spaceArt: 1,
    decor: ['planet', 'planet', 'planetMini', 'asteroid', 'asteroid', 'crystal', 'crystal'],
    low: ['ob_boulder', 'ob_desert_rock'], air: ['ob_meteor', 'ob_firemeteor'],
    pal: pal({ planet1: 0x9a6bff, planet2: 0x5d35cc, ring: 0xffe08a, rock: 0x6e5aa8, rock2: 0x4c3b80,
      crystal: 0x7fe9ff, crystal2: 0xd08bff }) },
  { name: '수성', icon: '🪨',
    sky: ['#05050c', '#1d1a1a', '#5c4c3e'], fog: 0x4a3d33, ground: 0x8f857a, road: 0xbfb1a0, curb: 0xe6d6bd,
    hemiSky: 0xffe9d0, hemiGround: 0x6a5c4e, dir: 0xfff1d8, starOp: 0.7, skyProp: null, bg: 'bg_space.webp', bgTint: '#b2a08c', spaceArt: 0,
    decor: ['crater', 'crater', 'rock', 'rock', 'rock', 'asteroid', 'mountain'],
    low: ['ob_rock', 'ob_boulder', 'ob_desert_rock'], air: ['ob_meteor', 'ob_firemeteor'],
    pal: pal({ rock: 0x9a8f84, rock2: 0x7c7268, mount1: 0x8b8076, mount2: 0x6b6158, snow: 0xcfc3b4 }) },
  { name: '금성', icon: '🟡',
    sky: ['#5e2606', '#c4651a', '#ffcf7a'], fog: 0xe89a45, ground: 0xc8792c, road: 0xffd27e, curb: 0xffe7a8,
    hemiSky: 0xffe2b0, hemiGround: 0x9c5c24, dir: 0xffe9c4, starOp: 0, skyProp: null, bg: 'bg_space.webp', bgTint: '#ffaa46', spaceArt: 0,
    decor: ['volcano', 'volcano', 'crystal', 'crystal', 'rock', 'rock', 'cloud'],
    low: ['ob_desert_rock', 'ob_boulder', 'ob_cactus'], air: ['ob_meteor', 'ob_firemeteor'],
    pal: pal({ mount1: 0xb3642a, mount2: 0x8a4a1f, glow: 0xffb300, crystal: 0xffd76a, crystal2: 0xff9f3f,
      rock: 0xd18a3f, rock2: 0xa9692c, cloud: 0xffd58a }) },
  { name: '지구', icon: '🌍',
    sky: ['#2a86ff', '#7ccbff', '#e6faff'], fog: 0xb2e4ff, ground: 0x58c151, road: 0xf5dfb0, curb: 0xffd76a,
    hemiSky: 0xffffff, hemiGround: 0x8fe07e, dir: 0xfff7e0, starOp: 0, skyProp: null, bg: 'bg_space.webp', bgTint: '#50b4ff', spaceArt: 0,
    decor: ['tree', 'tree', 'bush', 'flower', 'flower', 'cloud', 'cloud'],
    low: ['ob_rock', 'ob_stump', 'ob_cactus', 'ob_boulder'], air: ['arch'],
    pal: pal({ leaf1: 0x4fd05f, leaf2: 0x2aa64d, flowerA: 0xff88b0, flowerB: 0xffe14a, rock: 0xa8a29a, rock2: 0x8b8e99 }) },
  { name: '화성', icon: '🔴',
    sky: ['#2e0e08', '#8f3a20', '#ec8a5c'], fog: 0xc76a4a, ground: 0xa8452a, road: 0xdd8558, curb: 0xf2b38a,
    hemiSky: 0xffd2b8, hemiGround: 0x7e3520, dir: 0xffe0c8, starOp: 0.35, skyProp: null, bg: 'bg_space.webp', bgTint: '#e6643c', spaceArt: 0,
    decor: ['rock', 'rock', 'rock', 'crater', 'crater', 'pillar', 'asteroid'],
    low: ['ob_desert_rock', 'ob_boulder', 'ob_rock'], air: ['ob_meteor', 'ob_firemeteor'],
    pal: pal({ rock: 0xc45a35, rock2: 0x9a3f24, mount1: 0xb54d2c, mount2: 0x8c3720, snow: 0xe58a60 }) },
  { name: '목성', icon: '🟠',
    sky: ['#1f1248', '#6e3f70', '#ffc98e'], fog: 0xcf9478, ground: 0xa9643c, road: 0xffd6a0, curb: 0xffe9c0,
    hemiSky: 0xffe8cc, hemiGround: 0x8a5230, dir: 0xfff0dc, starOp: 0.4, skyProp: null, bg: 'bg_space.webp', bgTint: '#f0b478', spaceArt: 0,
    decor: ['cloud', 'cloud', 'rock', 'rock', 'planetMini', 'planetMini', 'pillar', 'pillar'],
    low: ['ob_boulder', 'ob_rock', 'ob_desert_rock'], air: ['ob_meteor', 'ob_firemeteor'],
    pal: pal({ cloud: 0xffe2b8, rock: 0xc98550, rock2: 0xa3603a, planet1: 0xd99a5c, planet2: 0xa6633a,
      ring: 0xffe2b8, mount1: 0xc98550, mount2: 0x9a5a35, crystal: 0xffd98a, crystal2: 0xffb05c }) },
  { name: '토성', icon: '🪐',
    sky: ['#1c1535', '#5b4530', '#e9c992'], fog: 0xd8b582, fogNear: 46, fogFar: 165,
    ground: 0xb58a55, road: 0xffe0ab, curb: 0xffe9c0,
    hemiSky: 0xffeacb, hemiGround: 0x8a6438, dir: 0xfff1d8, starOp: 0.5, skyProp: 'saturnRing', bg: 'bg_space.webp', bgTint: '#e6c188', spaceArt: 0,
    decor: ['rock', 'rock', 'asteroid', 'asteroid', 'planetMini', 'planetMini', 'pillar', 'asteroid'],
    low: ['ob_boulder', 'ob_rock', 'ob_desert_rock'], air: ['ob_meteor', 'ob_firemeteor'],
    pal: pal({ cloud: 0xffe4b8, rock: 0xd09a5e, rock2: 0xa97440, planet1: 0xe0ab68, planet2: 0xb47a44,
      ring: 0xffe6b8, mount1: 0xd09a5e, mount2: 0xa97440, crystal: 0xffdd94, crystal2: 0xffbb66 }) },
  { name: '천왕성', icon: '💠',
    sky: ['#06162e', '#15506a', '#9ff0e6'], fog: 0x8fdcd8, fogNear: 44, fogFar: 160,
    ground: 0x63b9b8, road: 0xcaf5ef, curb: 0xe8fffb,
    hemiSky: 0xdcfffa, hemiGround: 0x479aa0, dir: 0xeafffb, starOp: 0.55, skyProp: 'uranusRing', bg: 'bg_space.webp', bgTint: '#79dfe0', spaceArt: 0,
    decor: ['crystal', 'crystal', 'rock', 'asteroid', 'planetMini', 'cloud', 'pillar'],
    low: ['ob_boulder', 'ob_rock', 'ob_desert_rock'], air: ['ob_meteor', 'ob_firemeteor'],
    pal: pal({ crystal: 0x9ff5ff, crystal2: 0xc8fbff, rock: 0x86c9cf, rock2: 0x5fa3ad,
      cloud: 0xcffcf7, planet1: 0x76d8e0, planet2: 0x3fa6b6, ring: 0xd8fffc, mount1: 0x7cc4cc, mount2: 0x5a9ba6 }) },
  { name: '해왕성', icon: '🔵',
    sky: ['#061732', '#0d3566', '#165a8a'], fog: 0x0c3e6a, fogNear: 14, fogFar: 105,
    ground: 0x124e80, road: 0x3f8cc6, curb: 0x7fc8ea,
    hemiSky: 0x8fd4ff, hemiGround: 0x0d3a62, dir: 0xbfe6ff, starOp: 0.35, skyProp: null, bg: 'bg_space.webp', bgTint: '#0e4c7c', spaceArt: 0, mist: 1,
    decor: ['cloud', 'cloud', 'crystal', 'rock', 'asteroid', 'planetMini'],
    low: ['ob_boulder', 'ob_rock', 'ob_desert_rock'], air: ['ob_meteor', 'ob_firemeteor'],
    pal: pal({ cloud: 0x7fd6e8, crystal: 0x8ce8ff, crystal2: 0x58c4f0, rock: 0x3f84b4, rock2: 0x2b6390,
      planet1: 0x4aa8e0, planet2: 0x2874b0, ring: 0x9fe0ff, mount1: 0x3a7fae, mount2: 0x2a6090 }) }
];

// base speed grows with stage; the final 해왕성 stage is sized so the run lasts ~FINALE_SECONDS with either mode
function stageSpeedBase(idx, mode) { return (mode === 'brave' ? 19.5 : 13.6) * (1 + 0.045 * idx); }
function stageLen(idx) {
  if (idx === STAGES.length - 1) return Math.round(stageSpeedBase(idx, G.mode) * FINALE_SECONDS);
  return STAGE_LEN;
}

// ---------------------------------------------------------------- audio (Web Audio synth)
const SFX = (function () {
  let ctx = null, master = null, noiseBuf = null;
  let muted = false;
  try { muted = localStorage.getItem('blue-snake-racing-muted') === '1'; } catch (e) {}

  function ensure() {
    if (!ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      try {
        ctx = new AC();
        master = ctx.createGain();
        master.gain.value = muted ? 0 : 0.5;
        master.connect(ctx.destination);
        const len = Math.floor(ctx.sampleRate * 1.0);
        noiseBuf = ctx.createBuffer(1, len, ctx.sampleRate);
        const d = noiseBuf.getChannelData(0);
        for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
      } catch (e) { ctx = null; }
    }
    if (ctx && ctx.state === 'suspended') { ctx.resume(); }
  }
  function tone(o) {
    if (!ctx || muted) return;
    const t0 = ctx.currentTime + (o.delay || 0);
    const dur = o.dur || 0.14;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = o.type || 'sine';
    osc.frequency.setValueAtTime(Math.max(20, o.f0), t0);
    if (o.f1 && o.f1 !== o.f0) osc.frequency.exponentialRampToValueAtTime(Math.max(20, o.f1), t0 + dur);
    if (o.vib) {
      const l = ctx.createOscillator(), lg = ctx.createGain();
      l.frequency.value = o.vib; lg.gain.value = o.vibDepth || 22;
      l.connect(lg); lg.connect(osc.frequency); l.start(t0); l.stop(t0 + dur + 0.05);
    }
    const peak = o.peak == null ? 0.25 : o.peak;
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.exponentialRampToValueAtTime(peak, t0 + Math.min(0.022, dur * 0.35));
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    osc.connect(g); g.connect(master);
    osc.start(t0); osc.stop(t0 + dur + 0.06);
  }
  // short high-pitched cartoon chirp with a gentle upward flick + harmonic sparkle
  function chirp(f0, f1, delay, dur, peak) {
    if (!ctx || muted) return;
    const t0 = ctx.currentTime + (delay || 0);
    const osc = ctx.createOscillator();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(Math.max(40, f0), t0);
    osc.frequency.exponentialRampToValueAtTime(Math.max(40, f1), t0 + dur * 0.62);
    osc.frequency.exponentialRampToValueAtTime(Math.max(40, f1 * 1.05), t0 + dur);
    const har = ctx.createOscillator();
    har.type = 'sine';
    har.frequency.setValueAtTime(Math.max(40, f0 * 2), t0);
    har.frequency.exponentialRampToValueAtTime(Math.max(40, f1 * 2), t0 + dur);
    const lfo = ctx.createOscillator(), lg = ctx.createGain();
    lfo.frequency.value = 52; lg.gain.value = 26;
    lfo.connect(lg); lg.connect(osc.frequency);
    const flt = ctx.createBiquadFilter();
    flt.type = 'bandpass'; flt.frequency.value = 2000; flt.Q.value = 0.9;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.exponentialRampToValueAtTime(peak, t0 + Math.min(0.016, dur * 0.25));
    g.gain.exponentialRampToValueAtTime(peak * 0.72, t0 + dur * 0.62);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    const hg = ctx.createGain(); hg.gain.value = 0.22;
    osc.connect(g); har.connect(hg); hg.connect(g); g.connect(flt); flt.connect(master);
    osc.start(t0); osc.stop(t0 + dur + 0.05);
    har.start(t0); har.stop(t0 + dur + 0.05);
    lfo.start(t0); lfo.stop(t0 + dur + 0.05);
  }
  function noise(o) {
    if (!ctx || muted || !noiseBuf) return;
    const t0 = ctx.currentTime + (o.delay || 0);
    const dur = o.dur || 0.25;
    const src = ctx.createBufferSource(); src.buffer = noiseBuf; src.loop = true;
    const flt = ctx.createBiquadFilter();
    flt.type = o.type || 'bandpass';
    flt.frequency.setValueAtTime(Math.max(30, o.f0), t0);
    if (o.f1) flt.frequency.exponentialRampToValueAtTime(Math.max(30, o.f1), t0 + dur);
    flt.Q.value = o.q == null ? 1.1 : o.q;
    const g = ctx.createGain();
    const peak = o.peak == null ? 0.2 : o.peak;
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.exponentialRampToValueAtTime(peak, t0 + Math.min(0.03, dur * 0.3));
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    src.connect(flt); flt.connect(g); g.connect(master);
    src.start(t0, Math.random()); src.stop(t0 + dur + 0.05);
  }
  return {
    ensure,
    get muted() { return muted; },
    setMuted(v) {
      muted = !!v;
      try { localStorage.setItem('blue-snake-racing-muted', muted ? '1' : '0'); } catch (e) {}
      if (master) master.gain.value = muted ? 0 : 0.5;
    },
    click() { tone({ f0: 760, f1: 1080, dur: 0.06, type: 'sine', peak: 0.16 }); },
    coin() {
      tone({ f0: 988, f1: 988, dur: 0.055, type: 'triangle', peak: 0.22 });
      tone({ f0: 1319, f1: 1319, dur: 0.09, type: 'triangle', peak: 0.22, delay: 0.05 });
    },
    star() {
      const ns = [1047, 1319, 1568, 2093];
      ns.forEach((f, i) => tone({ f0: f, f1: f, dur: 0.13, type: 'triangle', peak: 0.2, delay: i * 0.06 }));
      tone({ f0: 2637, f1: 2637, dur: 0.2, type: 'sine', peak: 0.1, delay: 0.24 });
    },
    heart() {
      // 생명 회복: 부드럽게 차오르는 상승 차임 (라-도#-미-라)
      const ns = [880, 1108.73, 1318.51, 1760];
      ns.forEach((f, i) => tone({ f0: f, f1: f, dur: 0.15, type: 'sine', peak: 0.2, delay: i * 0.055 }));
      tone({ f0: 2093, f1: 2637, dur: 0.28, type: 'sine', peak: 0.11, delay: 0.22 });
    },
    record() {
      // 최고점수 신기록: 가볍게 톡톡 올라가는 축하 상승 차임 (솔-도-미-솔)
      const ns = [783.99, 1046.5, 1318.51, 1567.98];
      ns.forEach((f, i) => tone({ f0: f, f1: f, dur: 0.14, type: 'triangle', peak: 0.19, delay: i * 0.07 }));
      tone({ f0: 2093, f1: 2093, dur: 0.22, type: 'sine', peak: 0.09, delay: 0.28 });
    },
    jump() {
      // 뱀돌이 보이스: 하이톤 2연속 "끼-끼!" (매번 살짝 다른 피치)
      const r = rand(0.93, 1.08);
      chirp(1060 * r, 1630 * r, 0, 0.085, 0.165);
      chirp(1190 * r * 1.03, 1880 * r * 1.03, 0.115, 0.095, 0.17);
    },
    slide() {
      noise({ dur: 0.24, f0: 2200, f1: 420, type: 'bandpass', q: 1.4, peak: 0.2 });
      tone({ f0: 520, f1: 160, dur: 0.2, type: 'sine', peak: 0.14 });
    },
    boost() {
      tone({ f0: 160, f1: 920, dur: 0.38, type: 'sawtooth', peak: 0.16 });
      tone({ f0: 420, f1: 1500, dur: 0.34, type: 'triangle', peak: 0.2, delay: 0.05 });
      noise({ dur: 0.5, f0: 300, f1: 3600, type: 'bandpass', q: 0.9, peak: 0.26 });
    },
    whoosh() {
      noise({ dur: 0.46, f0: 420, f1: 2200, type: 'bandpass', q: 1.0, peak: 0.24 });
      noise({ dur: 0.34, f0: 2200, f1: 500, type: 'bandpass', q: 1.0, peak: 0.14, delay: 0.12 });
      tone({ f0: 520, f1: 180, dur: 0.4, type: 'sine', peak: 0.09 });
    },
    hit() {
      tone({ f0: 270, f1: 70, dur: 0.3, type: 'square', peak: 0.2 });
      noise({ dur: 0.14, f0: 900, f1: 200, type: 'lowpass', peak: 0.26 });
    },
    stage() {
      const ns = [523.25, 659.25, 783.99, 1046.5, 1318.5];
      ns.forEach((f, i) => tone({ f0: f, f1: f, dur: 0.24, type: 'triangle', peak: 0.2, delay: i * 0.085 }));
      tone({ f0: 1046.5, f1: 1046.5, dur: 0.5, type: 'sine', peak: 0.13, delay: 0.43 });
      tone({ f0: 1318.5, f1: 1318.5, dur: 0.5, type: 'sine', peak: 0.1, delay: 0.43 });
    },
    over() {
      [523.25, 415.3, 329.6, 261.6].forEach((f, i) =>
        tone({ f0: f, f1: f * 0.98, dur: 0.3, type: 'sine', peak: 0.2, delay: i * 0.17 }));
    },
    start() {
      [392, 523.25, 659.25, 783.99].forEach((f, i) =>
        tone({ f0: f, f1: f, dur: 0.16, type: 'triangle', peak: 0.2, delay: i * 0.07 }));
    },
    bonus() {
      // v6 무지개 별비 보너스 진입: 반짝반짝 올라가는 마법 상승 아르페지오
      const ns = [523.25, 659.25, 783.99, 987.77, 1174.66, 1318.51, 1567.98, 2093];
      ns.forEach((f, i) => tone({ f0: f, f1: f, dur: 0.18, type: 'triangle', peak: 0.19, delay: i * 0.055 }));
      tone({ f0: 2637, f1: 2637, dur: 0.42, type: 'sine', peak: 0.1, delay: 0.46 });
      tone({ f0: 1975.5, f1: 2637, dur: 0.34, type: 'sine', peak: 0.12, delay: 0.30 });
    },
    combo(level) {
      // v6 연속 수집 콤보: 콤보가 올라갈수록 반음씩 피치가 올라가는 짧은 상승 차임
      const lv = Math.max(1, Math.min(15, level | 0));
      const f = 587.33 * Math.pow(1.05946, lv - 1);   // 1콤보 = 레#, 콤보마다 반음씩 ↑
      tone({ f0: f, f1: f, dur: 0.085, type: 'triangle', peak: 0.13 });
      tone({ f0: f * 1.4983, f1: f * 1.4983, dur: 0.13, type: 'triangle', peak: 0.13, delay: 0.065 });
      if (lv >= 3) tone({ f0: f * 2, f1: f * 2, dur: 0.2, type: 'sine', peak: 0.08, delay: 0.13 });
    },
    rocket() {
      // v6 보너스 끝 → STAGE 5 우주 로켓 진입: 힘차게 솟는 추진음 + 반짝임
      tone({ f0: 180, f1: 1100, dur: 0.55, type: 'sawtooth', peak: 0.15 });
      noise({ dur: 0.75, f0: 260, f1: 4200, type: 'bandpass', q: 0.8, peak: 0.28 });
      [1046.5, 1318.5, 1568, 2093].forEach((f, i) => tone({ f0: f, f1: f, dur: 0.2, type: 'triangle', peak: 0.16, delay: 0.12 + i * 0.07 }));
    },
    cookie() {
      // v7 엄마의 특수 쿠키 획득: 달콤하게 톡톡 올라가는 초콜릿 칩 차임 (미-솔-시-미)
      const ns = [659.25, 783.99, 1046.5, 1318.51, 1567.98];
      ns.forEach((f, i) => tone({ f0: f, f1: f * 1.01, dur: 0.15, type: 'triangle', peak: 0.21, delay: i * 0.055 }));
      tone({ f0: 2093, f1: 2637, dur: 0.26, type: 'sine', peak: 0.11, delay: 0.30 });
      noise({ dur: 0.12, f0: 5200, f1: 3000, type: 'bandpass', q: 1.4, peak: 0.07, delay: 0.06 });
    },
    buffEnd() {
      // 버프 종료: 부드럽게 내려가는 두 음 예고
      tone({ f0: 880, f1: 660, dur: 0.16, type: 'sine', peak: 0.13 });
      tone({ f0: 660, f1: 494, dur: 0.2, type: 'sine', peak: 0.11, delay: 0.1 });
    },
    shieldBreak() {
      // 방패가 충돌을 막아냄: 반짝 유리 파열 + 통통 튀는 팝
      noise({ dur: 0.26, f0: 5200, f1: 1400, type: 'bandpass', q: 1.2, peak: 0.24 });
      tone({ f0: 1760, f1: 880, dur: 0.18, type: 'triangle', peak: 0.2 });
      tone({ f0: 1318.5, f1: 659.25, dur: 0.24, type: 'sine', peak: 0.16, delay: 0.05 });
    },
    tick() {
      // 아슬아슬 통과: 아주 짧은 반짝 핑
      tone({ f0: 1568, f1: 2093, dur: 0.07, type: 'sine', peak: 0.09 });
    }
  };
})();

// ---------------------------------------------------------------- background music
// Main loop (./assets/bgm.m4a) + 48s ending song (./assets/bgm_ending.m4a).
// Starts on the first user gesture (여행 시작! click) so browser autoplay rules are respected.
// STAGE 13 (해왕성) entry cross-fades from the main loop into the ending song (푸른뱀돌이송);
// the stage is 48s long, so the song plays once (loop=false) and ends as Pluto is reached,
// then loops (loop=true) on the 엄마 재회 완주 화면. 다시 여행! / 타이틀로 fade back to the main loop.
// The HUD mute button / M key silences SFX + BGM together; pause pauses the music, over/clear lowers it.
const BGM = (function () {
  const audio = new Audio('./assets/bgm.m4a');
  audio.loop = true;
  audio.preload = 'auto';
  audio.volume = 0;

  const endAudio = new Audio('./assets/bgm_ending.m4a');
  endAudio.loop = true;
  endAudio.preload = 'auto';
  endAudio.volume = 0;

  let target = 0.38;        // main loop level
  let endTarget = 0.46;     // ending song level (vocals — a touch louder)
  let cur = 0, endCur = 0;  // smoothed volumes
  let started = false;
  let mode = 'main';        // 'main' | 'ending'

  function playTrack(a) {
    const p = a.play();
    if (p && p.catch) p.catch(() => {});
  }
  function start() {
    started = true;
    playTrack(audio);
  }
  function pause() {
    if (!started) return;
    if (!audio.paused) audio.pause();
    if (!endAudio.paused) endAudio.pause();
  }
  function resume() {
    if (!started) return;
    if (mode === 'ending') { if (endAudio.paused) playTrack(endAudio); }
    else if (audio.paused) playTrack(audio);
  }
  // STAGE 13 (해왕성) entry: fade the main loop out while the 48s ending song fades in.
  // loop=false → 곡이 한 번만 흘러 마지막 스테이지가 끝날 무렵 노래도 끝납니다. 완주 화면에서는 loop=true 로 이어 재생.
  function switchToEnding(loop) {
    const loopOn = loop !== false;
    if (mode !== 'ending') {
      mode = 'ending';
      try { endAudio.currentTime = 0; } catch (e) {}
      endCur = 0;
      endAudio.volume = 0;
      endAudio.loop = loopOn;
      if (started) playTrack(endAudio);
    } else {
      endAudio.loop = loopOn;
      if (started && endAudio.paused) { try { endAudio.currentTime = 0; } catch (e) {} playTrack(endAudio); }
    }
  }
  // back to the main loop (다시 여행! / 타이틀로 / 게임 오버)
  function switchToMain() {
    if (mode === 'main') return;
    mode = 'main';
    if (started && audio.paused) playTrack(audio);
  }
  function update(dt) {
    const k = 1 - Math.exp(-2.8 * dt);
    // main loop
    const mainGoal = (started && !SFX.muted && mode === 'main' && !audio.paused) ? target : 0;
    cur += (mainGoal - cur) * k;
    if (mainGoal === 0 && cur < 0.002) cur = 0;
    audio.volume = clamp(cur, 0, 1);
    if (started && mode === 'ending' && cur === 0 && !audio.paused) audio.pause();
    // 48s ending song
    const endGoal = (started && !SFX.muted && mode === 'ending' && !endAudio.paused) ? endTarget : 0;
    endCur += (endGoal - endCur) * k;
    if (endGoal === 0 && endCur < 0.002) {
      endCur = 0;
      if (mode === 'main' && !endAudio.paused) {
        endAudio.pause();
        try { endAudio.currentTime = 0; } catch (e) {}
      }
    }
    endAudio.volume = clamp(endCur, 0, 1);
  }
  return {
    audio, endAudio, start, pause, resume, update, switchToEnding, switchToMain,
    setLevel(v) { target = v; },
    setEndLevel(v) { endTarget = v; },
    setEndLoop(v) { endAudio.loop = !!v; },
    get started() { return started; },
    get mode() { return mode; },
    get target() { return target; },
    get endLevel() { return endTarget; }
  };
})();
