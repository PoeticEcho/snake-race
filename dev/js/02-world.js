// ================================================================ world / renderer
const frameEl = $('#frame');
const canvas = $('#gl');
const skyEl = $('#sky');

const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'high-performance' });
renderer.setClearColor(0x000000, 0);
renderer.outputColorSpace = THREE.SRGBColorSpace;

const scene = new THREE.Scene();
scene.fog = new THREE.Fog(0xc6edff, 50, 170);

const camera = new THREE.PerspectiveCamera(62, 0.462, 0.1, 500);
camera.position.set(0, 4.6, 8.7);
scene.add(camera);

const hemi = new THREE.HemisphereLight(0xffffff, 0x9ee386, 1.1);
scene.add(hemi);
const dirLight = new THREE.DirectionalLight(0xfff6dd, 1.05);
dirLight.position.set(4, 16, 6);
scene.add(dirLight);

// ---------------------------------------------------------------- shared geometry / materials
const GEO = {
  sph: new THREE.SphereGeometry(1, 16, 12),
  sphLo: new THREE.SphereGeometry(1, 9, 7),
  cone: new THREE.ConeGeometry(1, 1, 12),
  coneLo: new THREE.ConeGeometry(1, 1, 8),
  cyl: new THREE.CylinderGeometry(1, 1, 1, 12),
  box: new THREE.BoxGeometry(1, 1, 1),
  torus: new THREE.TorusGeometry(1, 0.26, 8, 22),
  dode: new THREE.DodecahedronGeometry(1, 0),
  octa: new THREE.OctahedronGeometry(1, 0),
  disc: new THREE.CircleGeometry(1, 18)
};
const _matCache = new Map();
function M(hex, opts) {
  const basic = !!(opts && opts.basic);
  const op = opts && opts.opacity != null ? opts.opacity : null;
  const key = hex + '|' + (basic ? 'b' : 'l') + '|' + (op == null ? '' : op);
  let m = _matCache.get(key);
  if (!m) {
    if (basic) m = new THREE.MeshBasicMaterial({ color: hex });
    else m = new THREE.MeshLambertMaterial({ color: hex });
    if (op != null) { m.transparent = true; m.opacity = op; }
    _matCache.set(key, m);
  }
  return m;
}
function addMesh(parent, geo, hex, x, y, z, sx, sy, sz, opts) {
  const m = new THREE.Mesh(geo, M(hex, opts));
  m.position.set(x || 0, y || 0, z || 0);
  const ax = sx == null ? 1 : sx;
  m.scale.set(ax, sy == null ? ax : sy, sz == null ? ax : sz);
  parent.add(m);
  return m;
}

// ---------------------------------------------------------------- textures
function makeCanvas(w, h, draw) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  const g = c.getContext('2d');
  draw(g, w, h);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

const ROAD_LEN = 560, ROAD_CENTER_Z = -190;
const roadTex = makeCanvas(256, 256, (g, w, h) => {
  g.fillStyle = '#d8d8d8'; g.fillRect(0, 0, w, h);
  for (let i = 0; i < 220; i++) {
    g.fillStyle = 'rgba(255,255,255,' + (Math.random() * 0.08).toFixed(2) + ')';
    g.fillRect(Math.random() * w, Math.random() * h, rand(1, 3), rand(8, 30));
  }
  // edge lines
  g.fillStyle = '#ffffff';
  g.fillRect(4, 0, 10, h); g.fillRect(w - 14, 0, 10, h);
  // dashed lane dividers
  g.fillStyle = '#f0f0f0';
  for (const x of [Math.round(w / 3), Math.round(w * 2 / 3)]) {
    for (let y = 10; y < h + 40; y += 68) {
      g.beginPath(); g.roundRect(x - 3, y, 6, 36, 3); g.fill();
    }
  }
  // paw prints along the middle lane
  const paw = (x, y, s) => {
    g.fillStyle = 'rgba(255,255,255,.6)';
    g.beginPath(); g.ellipse(x, y, 4.4 * s, 3.4 * s, 0, 0, TAU); g.fill();
    for (const p of [[-4.4, -4.2], [0, -5.6], [4.4, -4.2]]) {
      g.beginPath(); g.ellipse(x + p[0] * s, y + p[1] * s, 1.8 * s, 2.3 * s, 0, 0, TAU); g.fill();
    }
  };
  paw(w * 0.5, 46, 1.15); paw(w * 0.5 + 2, 112, 1.0);
  paw(w * 0.25, 174, 1.0); paw(w * 0.75, 226, 1.0);
});
roadTex.wrapS = roadTex.wrapT = THREE.RepeatWrapping;
roadTex.repeat.set(1, 53);
roadTex.anisotropy = renderer.capabilities.getMaxAnisotropy();
const ROAD_TILE = ROAD_LEN / 53;

const groundTex = makeCanvas(128, 128, (g, w, h) => {
  g.fillStyle = '#e0e0e0'; g.fillRect(0, 0, w, h);
  for (let i = 0; i < 80; i++) {
    g.fillStyle = Math.random() < 0.5 ? 'rgba(255,255,255,.34)' : 'rgba(0,0,0,.11)';
    const s = rand(2, 7);
    g.beginPath(); g.ellipse(Math.random() * w, Math.random() * h, s, s * 0.6, rand(0, 3), 0, TAU); g.fill();
  }
});
groundTex.wrapS = groundTex.wrapT = THREE.RepeatWrapping;
groundTex.repeat.set(24, 82);
const GROUND_TILE = ROAD_LEN / 82;

const roadMat = new THREE.MeshLambertMaterial({ color: 0xf7e1ae, map: roadTex });
const road = new THREE.Mesh(new THREE.PlaneGeometry(8.8, ROAD_LEN), roadMat);
road.rotation.x = -Math.PI / 2;
road.position.set(0, 0.012, ROAD_CENTER_Z);
scene.add(road);

const groundMat = new THREE.MeshLambertMaterial({ color: 0x74d45c, map: groundTex });
const ground = new THREE.Mesh(new THREE.PlaneGeometry(260, ROAD_LEN), groundMat);
ground.rotation.x = -Math.PI / 2;
ground.position.set(0, -0.05, ROAD_CENTER_Z);
scene.add(ground);

const curbMat = new THREE.MeshLambertMaterial({ color: 0xffd76a });
const curbGroup = new THREE.Group();
const curbGeo = new THREE.BoxGeometry(0.5, 0.32, ROAD_LEN);
for (const sx of [-1, 1]) {
  const c = new THREE.Mesh(curbGeo, curbMat);
  c.position.set(sx * 4.62, 0.1, ROAD_CENTER_Z);
  curbGroup.add(c);
}
scene.add(curbGroup);

// ---------------------------------------------------------------- sky props (camera children = painted sky)
const HALO_TEX = makeHaloTex();
const skyProps = {};
const skyExtras = [];
function collectSkyMats(group) {
  const mats = [], base = [], texs = [];
  group.traverse(o => {
    if (o.material) {
      const ms = Array.isArray(o.material) ? o.material : [o.material];
      ms.forEach(m => {
        m.transparent = true; m.fog = false; m.depthWrite = false;
        mats.push(m); base.push(m.opacity == null ? 1 : m.opacity);
        if (m.map) texs.push(m.map);
      });
    }
  });
  return { mats, base, texs };
}
function regSky(name, group, px, py, pz) {
  group.position.set(px, py, pz);
  group.userData.basePos = new THREE.Vector3(px, py, pz);
  group.visible = false;
  camera.add(group);
  skyProps[name] = Object.assign({ group }, collectSkyMats(group));
}
function regSkyExtra(group, px, py, pz) {
  group.position.set(px, py, pz);
  group.userData.basePos = new THREE.Vector3(px, py, pz);
  group.visible = false;
  camera.add(group);
  skyExtras.push(Object.assign({ group }, collectSkyMats(group)));
}
function makeHaloTex() {
  return makeCanvas(128, 128, (g, w, h) => {
    const gr = g.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, w / 2);
    gr.addColorStop(0, 'rgba(255,255,255,1)');
    gr.addColorStop(0.32, 'rgba(255,255,255,.55)');
    gr.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = gr; g.fillRect(0, 0, w, h);
  });
}

// ---------------------------------------------------------------- illustrated assets (./assets — relative so GitHub Pages /snake-race/ works too)
const ASSET_DIR = './assets/';
const TEX = {};
const TINTED_BG = {};
const _texLoader = new THREE.TextureLoader();
function loadTex(file, onReady) {
  let t = TEX[file];
  if (t) return t;
  t = _texLoader.load(ASSET_DIR + file, () => { if (onReady) onReady(t); applyTheme(); });
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = renderer.capabilities.getMaxAnisotropy();
  TEX[file] = t;
  return t;
}
function texReady(t) { return !!(t && t.image && t.image.width); }
function hexRgb(h) { const n = parseInt(h.slice(1), 16); return [(n >> 16) & 255, (n >> 8) & 255, n & 255]; }
function hexA(h, a) { const c = hexRgb(h); return 'rgba(' + c[0] + ',' + c[1] + ',' + c[2] + ',' + a + ')'; }
// blend a planet tone over the space backdrop (multiply tint + warm glow rising from the horizon)
function makeTintedBackdrop(img, tint) {
  const c = document.createElement('canvas');
  c.width = img.width; c.height = img.height;
  const g = c.getContext('2d');
  g.drawImage(img, 0, 0);
  g.globalCompositeOperation = 'multiply';
  g.globalAlpha = 0.45;
  g.fillStyle = tint; g.fillRect(0, 0, c.width, c.height);
  g.globalCompositeOperation = 'source-over';
  g.globalAlpha = 1;
  const grd = g.createLinearGradient(0, c.height * 0.05, 0, c.height * 0.62);
  grd.addColorStop(0, hexA(tint, 0));
  grd.addColorStop(0.45, hexA(tint, 0.16));
  grd.addColorStop(1, hexA(tint, 0.40));
  g.fillStyle = grd; g.fillRect(0, 0, c.width, c.height);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = renderer.capabilities.getMaxAnisotropy();
  return t;
}
loadTex('bg_space.webp', t => {
  for (const st of STAGES) if (st.bgTint) TINTED_BG[st.bgTint] = makeTintedBackdrop(t.image, st.bgTint);
});
for (const st of STAGES) if (st.bg && st.bg !== 'bg_space.webp') loadTex(st.bg);

// far backdrop plane attached to the camera: shows the illustrated sky above the 3D horizon
const BG_D = 120, BG_H = 150, BG_ASPECT = 540 / 960;
const BG_W = BG_H * BG_ASPECT;
const BG_HORIZON_Y = BG_D * (4.85 / 17.8);   // 2.5D view: camera looks 15.2° down, horizon rises this far on the plane
const BG_ROW_HORIZON = 0.47;                  // image row of the illustrated landscape horizon
const BG_TOP_Y = BG_HORIZON_Y + BG_ROW_HORIZON * BG_H;
const BG_CENTER_Y = BG_TOP_Y - BG_H / 2;
const bgGeoU = new THREE.PlaneGeometry(1, 1);
function makeBackdropPlane(order) {
  const mat = new THREE.MeshBasicMaterial({ map: null, transparent: true, opacity: 0, depthWrite: false, fog: false });
  const mesh = new THREE.Mesh(bgGeoU, mat);
  mesh.scale.set(BG_W, BG_H, 1);
  mesh.position.set(0, BG_CENTER_Y, -BG_D);
  mesh.renderOrder = order;
  mesh.visible = false;
  camera.add(mesh);
  return mesh;
}
const bgPlaneA = makeBackdropPlane(-20), bgPlaneB = makeBackdropPlane(-19);
function backdropTex(idx) {
  const st = STAGES[idx];
  if (!st) return null;
  if (st.bgTint) return TINTED_BG[st.bgTint] || null;
  const t = st.bg ? TEX[st.bg] : null;
  return texReady(t) ? t : null;
}
function setBackdropPlane(mesh, tex, op) {
  if (!tex || op <= 0.004) { mesh.visible = false; return; }
  if (mesh.material.map !== tex) { mesh.material.map = tex; mesh.material.needsUpdate = true; }
  mesh.material.opacity = op;
  mesh.visible = true;
}

function buildSkyProps() {
  const glow = (color, size, op) => {
    const m = new THREE.SpriteMaterial({ map: HALO_TEX, color, transparent: true, opacity: op, depthWrite: false, blending: THREE.AdditiveBlending, fog: false });
    const sp = new THREE.Sprite(m); sp.scale.setScalar(size); return sp;
  };
  // illustrated planet sprite (./assets) with a soft halo behind it
  const planet = (file, aspect, height, glowColor, glowSize, glowOp, opacity) => {
    const g = new THREE.Group();
    if (glowSize > 0) g.add(glow(glowColor, glowSize, glowOp));
    const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: loadTex(file), transparent: true, opacity: opacity == null ? 1 : opacity, depthWrite: false, fog: false }));
    sp.scale.set(height * aspect, height, 1);
    g.add(sp);
    return g;
  };

  // ---- main celestial for stages 5~10 (우주 + 행성): draft illustrations replace the procedural balls ----
  // screen centre ≈ x 0.45 / y 0.22 in the 2.5D view — the open nebula strip between bg_space's own planets
  regSky('saturn',  planet('pl_saturn.webp',  240 / 168, 4.3, 0xffe08a, 11, 0.30), -0.8, 10.0, -30);
  regSky('mercury', planet('pl_mercury.webp', 236 / 240, 4.4, 0xffe6c8, 8.5, 0.28), -0.8, 10.0, -30);
  regSky('venus',   planet('pl_venus.webp',   240 / 239, 4.6, 0xffb347, 10, 0.42), -0.8, 10.0, -30);
  regSky('earth',   planet('pl_earth.webp',   240 / 239, 4.9, 0x8fd4ff, 8.5, 0.40), -0.8, 10.0, -30);
  regSky('mars',    planet('pl_mars.webp',    238 / 240, 4.4, 0xff9a70, 8, 0.30), -0.8, 10.0, -30);
  regSky('jupiter', planet('pl_jupiter.webp', 200 / 203, 5.4, 0xffc98e, 13, 0.26), -0.8, 10.5, -32);

  // ---- STAGE 11~13: 토성(고리 수평) · 천왕성(고리 수직) · 해왕성 ----
  // pl_saturn.webp / pl_uranus.webp 는 고리가 각각 +25.5° / +33° 기울어 그려져 있어,
  // 고리가 수평(토성)·수직(천왕성)으로 보이도록 스프라이트를 그만큼 돌립니다.
  const saturnBig = planet('pl_saturn.webp', 240 / 168, 7.8, 0xffe2a0, 16, 0.36);
  saturnBig.children[1].material.rotation = -25.5 * Math.PI / 180;      // 고리 수평
  regSky('saturnBig', saturnBig, -0.2, 10.9, -36);

  const uranusBig = planet('pl_uranus.webp', 240 / 196, 7.0, 0x9ff2ff, 14, 0.36);
  uranusBig.children[1].material.rotation = (90 - 33) * Math.PI / 180;  // 고리 수직 (≈ Math.PI × 0.317)
  regSky('uranusBig', uranusBig, -0.2, 10.9, -36);

  regSky('neptuneBig', planet('pl_neptune.webp', 201 / 240, 4.9, 0x7fd8ff, 12, 0.34), -4.6, 12.2, -40);

  // ---- small distant planet props (space + planet stages): 해왕성·명왕성 ----
  regSkyExtra(planet('pl_neptune.webp', 201 / 240, 2.1, 0, 0, 0, 0.92),  3.0, 13.2, -40);
  regSkyExtra(planet('pl_pluto.webp',   226 / 227, 1.3, 0, 0, 0, 0.90),  3.2, 15.1, -40);
}
// the sky props are camera children: in the 2D view (fov 50° vs 62°) shrink them by the FOV ratio so
// they keep the same screen spot and apparent size in both views
const SKY_CAM_K = Math.tan(25 * Math.PI / 180) / Math.tan(31 * Math.PI / 180);   // ≈ 0.776
let skyCamK = 1;             // updateFinaleFx 가 쓰는 현재 카메라 보정값
function applySkyCamScale(camT) {
  const k = lerp(1, SKY_CAM_K, camT);
  skyCamK = k;
  for (const key in skyProps) {
    const g = skyProps[key].group, b = g.userData.basePos;
    g.position.set(b.x * k, b.y * k, b.z);
    g.scale.setScalar(k);
  }
  for (const ex of skyExtras) {
    const g = ex.group, b = g.userData.basePos;
    g.position.set(b.x * k, b.y * k, b.z);
    g.scale.setScalar(k);
    // the small distant props are composed for the 2.5D sky; hide them in the 2D side view
    g.visible = (ex.op || 0) > 0.02 && camT < 0.45;
  }
}
buildSkyProps();
applySkyCamScale(0);

// ---------------------------------------------------------------- 해왕성 메탄가스 (STAGE 13 피날레)
const MIST_TEX = makeCanvas(256, 128, (g, w, h) => {
  g.clearRect(0, 0, w, h);
  const blob = (cx, cy, r, a) => {
    const gr = g.createRadialGradient(w * cx, h * cy, 0, w * cx, h * cy, w * r);
    gr.addColorStop(0, 'rgba(255,255,255,' + a + ')');
    gr.addColorStop(0.55, 'rgba(255,255,255,' + (a * 0.5).toFixed(2) + ')');
    gr.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = gr; g.fillRect(0, 0, w, h);
  };
  blob(0.5, 0.52, 0.46, 0.60); blob(0.28, 0.58, 0.30, 0.45); blob(0.72, 0.48, 0.32, 0.42);
  blob(0.52, 0.42, 0.26, 0.36); blob(0.15, 0.44, 0.22, 0.30); blob(0.86, 0.60, 0.24, 0.30);
});
const MIST = [];
const mistGroup = new THREE.Group();
mistGroup.visible = false;
scene.add(mistGroup);
let mistLevel = 0;
for (let i = 0; i < 22; i++) {
  const mat = new THREE.SpriteMaterial({
    map: MIST_TEX, color: (i % 3 === 0 ? 0x5fe0e0 : (i % 3 === 1 ? 0x3cc8d8 : 0x4fa8ec)),
    transparent: true, opacity: 0, depthWrite: false, fog: false
  });
  const sp = new THREE.Sprite(mat);
  const w = rand(10, 21), h = w * rand(0.30, 0.44);
  sp.position.set(rand(-11, 11), rand(0.6, 6.8), rand(-72, 6));
  sp.scale.set(w, h, 1);
  mistGroup.add(sp);
  MIST.push({ sp, baseOp: rand(0.18, 0.40), drift: rand(0.8, 1.35) });
}
function updateMist(dt, speed) {
  if (mistLevel <= 0.01) { mistGroup.visible = false; return; }
  mistGroup.visible = true;
  for (const m of MIST) {
    m.sp.position.z += speed * dt * m.drift;
    if (m.sp.position.z > 9) m.sp.position.z -= 80;
    m.sp.material.opacity = m.baseOp * mistLevel;
  }
}

// ---------------------------------------------------------------- 명왕성 접근 (STAGE 13 → 엄마 재회 엔딩)
const finale = (function () {
  const glowMat = new THREE.SpriteMaterial({ map: HALO_TEX, color: 0xcfeaff, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending, fog: false });
  const glowSp = new THREE.Sprite(glowMat);
  const spMat = new THREE.SpriteMaterial({ map: loadTex('pl_pluto.webp'), transparent: true, opacity: 0, depthWrite: false, fog: false });
  const sp = new THREE.Sprite(spMat);
  const group = new THREE.Group();
  group.add(glowSp); group.add(sp);
  group.visible = false;
  camera.add(group);
  return { group, sp, spMat, glowSp, glowMat, aspect: 226 / 227 };
})();
// p: 해왕성 진행률 0→1 (음수·null 이면 숨김). 지평선 중앙의 아주 작은 점에서 시작해 점점 크고 선명하게 다가옵니다.
function updateFinaleFx(p) {
  if (p == null || p < 0) { finale.group.visible = false; return; }
  p = clamp(p, 0, 1);
  const e = Math.pow(p, 1.35);
  const k = skyCamK;
  const d = lerp(66, 30, smooth(p));
  const y = 0.2717 * d + lerp(0.4, 2.8, e);   // 0.2717 = 2.5D 카메라의 지평선 기울기
  finale.group.position.set(0, y * k, -d);
  finale.group.scale.setScalar(k);
  const h = 0.7 * Math.pow(8.6 / 0.7, e);
  finale.sp.scale.set(h * finale.aspect, h, 1);
  finale.spMat.opacity = lerp(0.5, 1, clamp(p * 2.2, 0, 1));
  const gs = h * 2.6;
  finale.glowSp.scale.set(gs, gs, 1);
  finale.glowMat.opacity = 0.5 * e;
  finale.group.visible = true;
}

// stars (camera-child dome) — round glowing star-dust sprites instead of square pixels
const STAR_TEX = makeCanvas(64, 64, (g, w, h) => {
  const cx = w / 2, cy = h / 2;
  const gr = g.createRadialGradient(cx, cy, 0, cx, cy, cx);
  gr.addColorStop(0.00, 'rgba(255,255,255,1)');
  gr.addColorStop(0.16, 'rgba(255,255,255,0.98)');
  gr.addColorStop(0.34, 'rgba(255,250,232,0.62)');
  gr.addColorStop(0.60, 'rgba(198,230,255,0.22)');
  gr.addColorStop(0.84, 'rgba(160,210,255,0.06)');
  gr.addColorStop(1.00, 'rgba(255,255,255,0)');
  g.fillStyle = gr; g.fillRect(0, 0, w, h);
});
const starGeo = new THREE.BufferGeometry();
{
  const N = 520, arr = new Float32Array(N * 3), col = new Float32Array(N * 3);
  const palette = [
    [1.00, 1.00, 1.00], [1.00, 1.00, 1.00], [1.00, 1.00, 1.00],
    [0.76, 0.92, 1.00], [0.66, 0.84, 1.00],
    [1.00, 0.93, 0.74], [0.86, 0.80, 1.00],
  ];
  for (let i = 0; i < N; i++) {
    arr[i * 3] = rand(-36, 36);
    arr[i * 3 + 1] = rand(-10, 36);
    arr[i * 3 + 2] = rand(-70, -16);
    const c = palette[(Math.random() * palette.length) | 0];
    const br = rand(0.72, 1.0);
    col[i * 3] = c[0] * br; col[i * 3 + 1] = c[1] * br; col[i * 3 + 2] = c[2] * br;
  }
  starGeo.setAttribute('position', new THREE.BufferAttribute(arr, 3));
  starGeo.setAttribute('color', new THREE.BufferAttribute(col, 3));
}
const starMat = new THREE.PointsMaterial({
  color: 0xffffff, map: STAR_TEX, size: 5.4, sizeAttenuation: false,
  vertexColors: true, transparent: true, opacity: 0, alphaTest: 0.01,
  depthWrite: false, fog: false, blending: THREE.AdditiveBlending,
});
const stars = new THREE.Points(starGeo, starMat);
stars.frustumCulled = false;
camera.add(stars);

// ---------------------------------------------------------------- decor builders
const DECOR = {
  tree(P) {
    const g = new THREE.Group();
    const th = rand(1.6, 2.3);
    addMesh(g, GEO.cyl, P.trunk, 0, th * 0.38, 0, 0.2, th * 0.8, 0.2);
    addMesh(g, GEO.sph, P.leaf1, 0, th * 0.84, 0, 0.98, 0.88, 0.98);
    addMesh(g, GEO.sph, P.leaf2, -0.5, th * 0.68, 0.22, 0.62, 0.56, 0.62);
    addMesh(g, GEO.sph, P.leaf2, 0.52, th * 0.7, -0.18, 0.56, 0.5, 0.56);
    addMesh(g, GEO.sph, P.leaf1, 0.08, th * 1.22, 0.05, 0.62, 0.56, 0.62);
    addMesh(g, GEO.sph, P.flowerA, 0.42, th * 0.95, 0.72, 0.1);
    addMesh(g, GEO.sph, P.flowerB, -0.58, th * 0.86, 0.62, 0.09);
    return g;
  },
  pine(P) {
    const g = new THREE.Group();
    addMesh(g, GEO.cyl, P.trunk, 0, 0.45, 0, 0.18, 0.95, 0.18);
    addMesh(g, GEO.cone, P.pine1, 0, 1.3, 0, 1.08, 1.35, 1.08);
    addMesh(g, GEO.cone, P.pine2, 0, 2.05, 0, 0.86, 1.15, 0.86);
    addMesh(g, GEO.cone, P.pine1, 0, 2.7, 0, 0.62, 0.95, 0.62);
    return g;
  },
  bush(P) {
    const g = new THREE.Group();
    addMesh(g, GEO.sph, P.leaf1, 0, 0.42, 0, 0.68, 0.55, 0.64);
    addMesh(g, GEO.sph, P.leaf2, 0.5, 0.32, 0.15, 0.44, 0.38, 0.44);
    addMesh(g, GEO.sph, P.leaf2, -0.48, 0.3, -0.1, 0.42, 0.36, 0.42);
    return g;
  },
  flower(P) {
    const g = new THREE.Group();
    addMesh(g, GEO.cyl, P.leaf2, 0, 0.3, 0, 0.035, 0.6, 0.035);
    addMesh(g, GEO.sph, P.leaf1, 0.14, 0.24, 0, 0.13, 0.05, 0.08);
    addMesh(g, GEO.sph, P.flowerB, 0, 0.63, 0, 0.15, 0.12, 0.15);
    for (let k = 0; k < 4; k++) {
      const a = k * Math.PI / 2 + 0.4;
      addMesh(g, GEO.sph, P.flowerA, Math.cos(a) * 0.24, 0.63, Math.sin(a) * 0.24, 0.15, 0.08, 0.15);
    }
    return g;
  },
  cloud(P) {
    const g = new THREE.Group();
    const c = P.cloud;
    addMesh(g, GEO.sph, c, 0, 0.2, 0, 1.25, 0.85, 0.85);
    addMesh(g, GEO.sph, c, -1.15, 0, 0.1, 0.85, 0.62, 0.7);
    addMesh(g, GEO.sph, c, 1.1, -0.02, 0.05, 0.92, 0.66, 0.72);
    addMesh(g, GEO.sph, c, 0.35, 0.72, 0, 0.78, 0.6, 0.62);
    addMesh(g, GEO.sph, c, -0.35, -0.28, 0, 0.95, 0.42, 0.6);
    return g;
  },
  lamp(P) {
    const g = new THREE.Group();
    addMesh(g, GEO.cyl, P.pole, 0, 0.12, 0, 0.26, 0.24, 0.26);
    addMesh(g, GEO.cyl, P.pole, 0, 1.45, 0, 0.07, 2.7, 0.07);
    addMesh(g, GEO.sph, P.pole, 0, 2.78, 0, 0.3, 0.14, 0.3);
    addMesh(g, GEO.sph, P.lampGlow, 0, 2.62, 0, 0.24, 0.26, 0.24, { basic: true });
    const glow = new THREE.Sprite(new THREE.SpriteMaterial({ map: HALO_TEX, color: P.lampGlow, transparent: true, opacity: 0.55, depthWrite: false, blending: THREE.AdditiveBlending }));
    glow.position.set(0, 2.62, 0); glow.scale.setScalar(2.6); g.add(glow);
    return g;
  },
  palm(P) {
    const g = new THREE.Group();
    addMesh(g, GEO.cyl, P.sand, 0, 0.01, 0, 1.25, 0.05, 1.25);
    const t1 = addMesh(g, GEO.cyl, P.trunk, 0, 0.55, 0, 0.15, 1.1, 0.15); t1.rotation.z = 0.08;
    const t2 = addMesh(g, GEO.cyl, P.trunk, 0.12, 1.35, 0, 0.135, 1.1, 0.135); t2.rotation.z = 0.12;
    const t3 = addMesh(g, GEO.cyl, P.trunk, 0.28, 2.1, 0, 0.12, 0.9, 0.12); t3.rotation.z = 0.18;
    for (let k = 0; k < 5; k++) {
      const a = k * TAU / 5 + 0.3;
      const leaf = addMesh(g, GEO.sph, k % 2 ? P.leaf1 : P.leaf2, 0.42 + Math.cos(a) * 0.85, 2.62, Math.sin(a) * 0.85, 0.98, 0.1, 0.3);
      leaf.rotation.y = -a; leaf.rotation.z = -0.22;
    }
    addMesh(g, GEO.sph, P.trunk, 0.42, 2.5, 0, 0.14); addMesh(g, GEO.sph, P.trunk, 0.3, 2.48, 0.14, 0.12);
    return g;
  },
  wave(P) {
    const g = new THREE.Group();
    addMesh(g, GEO.sph, P.wave, 0, 0.1, 0, 1.7, 0.42, 0.95);
    addMesh(g, GEO.sph, P.wave2, 0.45, 0.32, 0, 0.72, 0.24, 0.42);
    addMesh(g, GEO.sph, P.wave2, -0.6, 0.27, 0.15, 0.48, 0.18, 0.32);
    addMesh(g, GEO.sph, P.wave, 0.8, 0.05, 0.35, 1.0, 0.26, 0.6);
    return g;
  },
  buoy(P) {
    const g = new THREE.Group();
    addMesh(g, GEO.cyl, P.buoy1, 0, 0.16, 0, 0.34, 0.36, 0.34);
    addMesh(g, GEO.cyl, P.buoy2, 0, 0.36, 0, 0.3, 0.1, 0.3);
    addMesh(g, GEO.sph, P.buoy1, 0, 0.52, 0, 0.2, 0.24, 0.2);
    addMesh(g, GEO.cyl, P.buoy2, 0, 0.78, 0, 0.04, 0.4, 0.04);
    return g;
  },
  rock(P) {
    const g = new THREE.Group();
    const a = addMesh(g, GEO.dode, P.rock, 0, 0.48, 0, 0.78, 0.6, 0.7); a.rotation.set(0.3, rand(0, 3), 0.2);
    const b = addMesh(g, GEO.dode, P.rock2, 0.62, 0.26, 0.15, 0.42, 0.34, 0.4); b.rotation.set(0.8, rand(0, 3), 0.4);
    return g;
  },
  mountain(P) {
    const g = new THREE.Group();
    const h = rand(6.5, 9.5), r = h * 0.62;
    addMesh(g, GEO.coneLo, P.mount1, 0, h / 2, 0, r, h, r);
    addMesh(g, GEO.coneLo, P.snow, 0, h * 0.86, 0, r * 0.32, h * 0.27, r * 0.32);
    addMesh(g, GEO.coneLo, P.mount2, r * 0.75, h * 0.3, -1.5, r * 0.55, h * 0.6, r * 0.55);
    return g;
  },
  planet(P) {
    const g = new THREE.Group();
    const r = rand(0.85, 1.3);
    const s = addMesh(g, GEO.sph, P.planet1, 0, 0, 0, r);
    const stripe = addMesh(g, GEO.sph, P.planet2, 0, r * 0.12, 0, r * 0.92, r * 0.28, r * 0.92); stripe.rotation.z = 0.3;
    const ring = addMesh(g, new THREE.TorusGeometry(1.55, 0.11, 6, 24), P.ring, 0, 0, 0, r, r, r);
    ring.rotation.x = 1.22; ring.rotation.z = 0.2;
    addMesh(g, GEO.sph, P.planet2, r * 1.6, r * 0.6, 0.2, r * 0.22);
    return g;
  },
  planetMini(P) {
    const g = new THREE.Group();
    addMesh(g, GEO.sph, P.planet2, 0, 0, 0, 0.6, 0.6, 0.6);
    addMesh(g, GEO.sph, P.planet1, 0.12, 0.14, 0.3, 0.34, 0.2, 0.2);
    return g;
  },
  asteroid(P) {
    const g = new THREE.Group();
    const a = addMesh(g, GEO.dode, P.rock, 0, 0, 0, 0.62, 0.5, 0.55); a.rotation.set(rand(0, 3), rand(0, 3), 0);
    const b = addMesh(g, GEO.dode, P.rock2, 0.55, 0.28, 0.1, 0.3, 0.26, 0.28); b.rotation.set(rand(0, 3), rand(0, 3), 0);
    return g;
  },
  crystal(P) {
    const g = new THREE.Group();
    const a = addMesh(g, GEO.octa, P.crystal, 0, 0.7, 0, 0.36, 0.95, 0.36);
    const b = addMesh(g, GEO.octa, P.crystal2, 0.45, 0.45, 0.1, 0.26, 0.66, 0.26); b.rotation.z = 0.28;
    const c = addMesh(g, GEO.octa, P.crystal, -0.4, 0.36, -0.1, 0.22, 0.5, 0.22); c.rotation.z = -0.3;
    addMesh(g, GEO.sph, P.crystal2, 0, 0.12, 0, 0.5, 0.12, 0.5);
    return g;
  },
  crater(P) {
    const g = new THREE.Group();
    const rim = addMesh(g, GEO.torus, P.rock2, 0, 0.04, 0, 1.2, 1.2, 0.5);
    rim.rotation.x = Math.PI / 2;
    const inner = addMesh(g, GEO.sph, P.rock, 0, -0.08, 0, 1.0, 0.18, 1.0);
    return g;
  },
  volcano(P) {
    const g = new THREE.Group();
    addMesh(g, GEO.coneLo, P.mount1, 0, 1.0, 0, 2.6, 2.0, 2.6);
    addMesh(g, GEO.sph, P.glow, 0, 2.02, 0, 0.62, 0.22, 0.62, { basic: true });
    const l1 = addMesh(g, GEO.sph, P.glow, 0.5, 1.3, 1.3, 0.22, 0.62, 0.16, { basic: true }); l1.rotation.z = 0.35;
    const l2 = addMesh(g, GEO.sph, P.glow, -0.45, 0.95, 1.45, 0.18, 0.5, 0.14, { basic: true }); l2.rotation.z = -0.3;
    return g;
  },
  pillar(P) {
    const g = new THREE.Group();
    const h = rand(2.4, 3.8);
    addMesh(g, GEO.box, P.mount1, 0, h / 2, 0, 0.72, h, 0.72);
    addMesh(g, GEO.box, P.mount2, 0, h + 0.1, 0, 0.92, 0.24, 0.92);
    const b = addMesh(g, GEO.box, P.mount2, 1.25, h * 0.3, 0.2, 0.5, h * 0.6, 0.5);
    b.rotation.z = 0.06;
    return g;
  }
};

// ---------------------------------------------------------------- decor slots
const DECOR_N = 42;
const decorSlots = [];
let decorThemeIdx = -1;

function buildDecorSlot(slot, zOverride) {
  if (slot.group) { scene.remove(slot.group); slot.group = null; }
  const th = STAGES[G.stageVisual];
  const type = pick(th.decor);
  const P = th.pal;
  const builder = DECOR[type] || DECOR.tree;
  const g = builder(P);
  const side = Math.random() < 0.5 ? -1 : 1;
  let x, y = 0, sc = rand(0.85, 1.3);
  if (type === 'cloud') { x = side * rand(5, 17); y = rand(6.5, 11.5); sc = rand(1.1, 2.0); }
  else if (type === 'mountain') { x = side * rand(18, 34); y = 0; sc = rand(0.85, 1.45); }
  else if (type === 'planet' || type === 'planetMini') { x = side * rand(11, 22); y = rand(7, 13); sc = rand(0.75, 1.15); }
  else if (type === 'asteroid') { x = side * rand(6.5, 15); y = rand(2.6, 8.5); sc = rand(0.6, 1.25); }
  else if (type === 'wave') { x = side * rand(5.8, 13); y = 0.02; sc = rand(0.8, 1.4); }
  else if (type === 'crater') { x = side * rand(6.8, 16); y = 0.01; sc = rand(0.8, 1.4); }
  else { x = side * rand(5.8, 14.5); y = 0; }
  g.position.set(x, y, zOverride !== undefined ? zOverride : rand(-178, 14));
  g.scale.setScalar(sc);
  g.rotation.y = rand(0, TAU);
  slot.group = g; slot.type = type; slot.side = side;
  scene.add(g);
}
function initDecor() {
  for (let i = 0; i < DECOR_N; i++) {
    const slot = { group: null, type: '', side: 0 };
    decorSlots.push(slot);
    buildDecorSlot(slot, -178 + (i / DECOR_N) * 195 + rand(-2, 2));
  }
  decorThemeIdx = 0;
}
function decorSetTheme(idx, immediate) {
  decorThemeIdx = idx;
  for (const s of decorSlots) {
    if (!s.group) continue;
    if (immediate || s.group.position.z < -10) buildDecorSlot(s);
  }
}
const FG_TYPES = { bush: 1, flower: 1, wave: 1, buoy: 1, crater: 1, rock: 1, crystal: 1, coral: 1, cactus: 1 };
function decorRescatterFor25D() {
  for (const s of decorSlots) {
    if (s.group && s.group.position.z < -18) buildDecorSlot(s);
  }
}
function updateDecor(dt, speed, titleMode) {
  const is2d = G.camTarget === 1;
  for (const s of decorSlots) {
    const g = s.group; if (!g) continue;
    g.position.z += speed * dt;
    if (titleMode) {
      if (g.position.z < -36) buildDecorSlot(s, rand(10, 18));
    } else if (g.position.z > 16) {
      buildDecorSlot(s, is2d ? rand(-52, 12) : undefined);
    }
    if (is2d) g.visible = (g.position.x < 0) || (!!FG_TYPES[s.type] && g.position.x > 5.0 && g.position.x < 9.0);
    else g.visible = true;
  }
}

// ---------------------------------------------------------------- particles
const PARTS = [];
const partGeo = new THREE.SphereGeometry(1, 6, 5);
for (let i = 0; i < 60; i++) {
  const m = new THREE.Mesh(partGeo, new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 1, depthWrite: false }));
  m.visible = false; scene.add(m);
  PARTS.push({ m, life: 0, max: 0.5, vx: 0, vy: 0, vz: 0, size: 0.12 });
}
let partIdx = 0;
function burst(x, y, z, color, count, spd, size) {
  count = count || 7; spd = spd || 4; size = size || 0.11;
  for (let k = 0; k < count; k++) {
    const p = PARTS[partIdx]; partIdx = (partIdx + 1) % PARTS.length;
    p.m.visible = true; p.m.material.color.setHex(color); p.m.material.opacity = 1;
    p.m.position.set(x + rand(-0.12, 0.12), y + rand(-0.12, 0.12), z);
    const a = rand(0, TAU), s = rand(0.4, 1) * spd;
    p.vx = Math.cos(a) * s; p.vz = Math.sin(a) * s * 0.6; p.vy = rand(-0.2, 1.0) * s + 1.6;
    p.life = p.max = rand(0.35, 0.6); p.size = size * rand(0.7, 1.3);
    p.m.scale.setScalar(p.size);
  }
}
function updateParts(dt) {
  for (let i = 0; i < PARTS.length; i++) {
    const p = PARTS[i]; if (p.life <= 0) continue;
    p.life -= dt;
    if (p.life <= 0) { p.m.visible = false; continue; }
    p.vy -= 8 * dt;
    p.m.position.x += p.vx * dt; p.m.position.y += p.vy * dt; p.m.position.z += p.vz * dt;
    const k = p.life / p.max;
    p.m.scale.setScalar(p.size * (0.4 + 0.6 * k));
    p.m.material.opacity = Math.min(1, k * 1.6);
  }
}

// ---------------------------------------------------------------- theme application
const _cA = new THREE.Color(), _cB = new THREE.Color();
function numMix(a, b, t) { _cA.setHex(a); _cB.setHex(b); return _cA.lerp(_cB, t).getHex(); }
function strMix(a, b, t) { _cA.set(a); _cB.set(b); return '#' + _cA.lerp(_cB, t).getHexString(); }

function applyTheme() {
  const A = STAGES[G.stageVisualPrev], B = STAGES[G.stageVisual];
  const t = smooth(G.themeT);
  scene.fog.color.setHex(numMix(A.fog, B.fog, t));
  scene.fog.near = lerp(A.fogNear == null ? 50 : A.fogNear, B.fogNear == null ? 50 : B.fogNear, t);
  scene.fog.far = lerp(A.fogFar == null ? 170 : A.fogFar, B.fogFar == null ? 170 : B.fogFar, t);
  mistLevel = lerp(A.mist || 0, B.mist || 0, t);
  hemi.color.setHex(numMix(A.hemiSky, B.hemiSky, t));
  hemi.groundColor.setHex(numMix(A.hemiGround, B.hemiGround, t));
  dirLight.color.setHex(numMix(A.dir, B.dir, t));
  roadMat.color.setHex(numMix(A.road, B.road, t));
  groundMat.color.setHex(numMix(A.ground, B.ground, t));
  curbMat.color.setHex(numMix(A.curb, B.curb, t));
  skyEl.style.background = 'linear-gradient(180deg,' + strMix(A.sky[0], B.sky[0], t) + ' 0%,' + strMix(A.sky[1], B.sky[1], t) + ' 46%,' + strMix(A.sky[2], B.sky[2], t) + ' 100%)';
  starMat.opacity = lerp(A.starOp, B.starOp, t);

  // illustrated backdrop (crossfade between the previous and the new stage)
  const bgA = backdropTex(G.stageVisualPrev), bgB = backdropTex(G.stageVisual);
  if (bgA && bgA === bgB) {
    setBackdropPlane(bgPlaneA, bgA, 1);
    setBackdropPlane(bgPlaneB, null, 0);
  } else {
    setBackdropPlane(bgPlaneA, bgA, 1 - t);
    setBackdropPlane(bgPlaneB, bgB, t);
  }

  // illustrated planet celestials (stage 5~10)
  for (const k in skyProps) {
    const p = skyProps[k];
    let op = 0;
    if (A.skyProp === B.skyProp) op = (k === A.skyProp) ? 1 : 0;
    else if (k === A.skyProp) op = 1 - t;
    else if (k === B.skyProp) op = t;
    if (op > 0 && !p.texs.every(texReady)) op = 0;
    p.group.visible = op > 0.02;
    for (let i = 0; i < p.mats.length; i++) p.mats[i].opacity = p.base[i] * op;
  }
  // distant planet props — only in space / planet stages
  const eo = lerp(A.spaceArt || 0, B.spaceArt || 0, t);
  for (const ex of skyExtras) {
    const op = (eo > 0 && ex.texs.every(texReady)) ? eo : 0;
    ex.op = op;
    ex.group.visible = op > 0.02;
    for (let i = 0; i < ex.mats.length; i++) ex.mats[i].opacity = ex.base[i] * op;
  }
}
