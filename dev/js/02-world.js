// ================================================================ world / renderer
const frameEl = $('#frame');
const canvas = $('#gl');
const skyEl = $('#sky');

let renderer = null;
try {
  renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'high-performance' });
} catch (e) {
  fatal('이 기기에서는 3D 그래픽(WebGL)을 켤 수 없어요. 브라우저를 새로 열거나 다른 기기에서 다시 시도해 주세요.');
  return;
}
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
// v5.2 front fill light — softly lights the snake's front/face in the title view (and gently lifts it in play)
const fillLight = new THREE.DirectionalLight(0xeef9ff, 0);
fillLight.position.set(6, 5, -10);
scene.add(fillLight);
// v7 림라이트 — 뒤쪽 위에서 가장자리를 감싸는 역광(스테이지별 색감 대비). 푸른뱀돌이 하늘색이 날아가지 않게 은은하게만.
const rimLight = new THREE.DirectionalLight(0xbfefff, 0.5);
rimLight.position.set(-6, 8, -9);
scene.add(rimLight);

// v7 스테이지별 조명 세기 · 림라이트 색 · 비네팅 색/농도 (applyTheme 에서 보간)
const STAGE_LIGHT = [
  { hemi: 1.16, dir: 1.12, rim: 0xcff2ff, rimI: 0.42 },   // 낮
  { hemi: 0.98, dir: 0.86, rim: 0x8fb4ff, rimI: 0.95 },   // 밤 — 달빛 림
  { hemi: 1.14, dir: 1.10, rim: 0xc6f4ff, rimI: 0.55 },   // 바다
  { hemi: 1.10, dir: 1.08, rim: 0xdcf5ff, rimI: 0.48 },   // 산
  { hemi: 1.04, dir: 0.94, rim: 0xc9a8ff, rimI: 0.95 },   // 우주 — 보라 림
  { hemi: 1.08, dir: 1.02, rim: 0xffe2bc, rimI: 0.62 },   // 수성
  { hemi: 1.10, dir: 1.04, rim: 0xffd28c, rimI: 0.75 },   // 금성
  { hemi: 1.14, dir: 1.10, rim: 0xc6f2ff, rimI: 0.50 },   // 지구
  { hemi: 1.06, dir: 1.00, rim: 0xffb48c, rimI: 0.75 },   // 화성
  { hemi: 1.06, dir: 1.00, rim: 0xffd8a2, rimI: 0.68 },   // 목성
  { hemi: 1.06, dir: 1.00, rim: 0xffe4b4, rimI: 0.62 },   // 토성
  { hemi: 1.06, dir: 1.00, rim: 0xb8fff6, rimI: 0.72 },   // 천왕성
  { hemi: 1.08, dir: 1.02, rim: 0x8fe4ff, rimI: 0.88 }    // 해왕성 — 메탄가스 푸른 림
];
// [r, g, b, alpha] — 가장자리로 퍼지는 비네팅 색과 농도
const STAGE_VIG = [
  [255, 232, 190, 0.15], [6, 10, 40, 0.55], [8, 66, 118, 0.30], [28, 58, 40, 0.26],
  [10, 2, 42, 0.62], [34, 28, 24, 0.46], [86, 32, 4, 0.44], [10, 50, 112, 0.30],
  [64, 14, 6, 0.48], [42, 20, 64, 0.46], [54, 36, 14, 0.46], [4, 30, 52, 0.52], [2, 16, 38, 0.66]
];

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
  const kind = opts && opts.kind ? opts.kind : '';
  const em = opts && opts.emissive != null ? opts.emissive : null;
  const key = hex + '|' + (basic ? 'b' : 'l') + '|' + (op == null ? '' : op) + '|' + kind + '|' + (em == null ? '' : em);
  let m = _matCache.get(key);
  if (!m) {
    if (basic) m = new THREE.MeshBasicMaterial({ color: hex });
    else if (typeof v8Mat === 'function') m = v8Mat(hex, opts || {});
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
  if (!(opts && opts.basic)) { m.castShadow = true; m.receiveShadow = true; }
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

// ---------------------------------------------------------------- v7 접지 그림자 (contact shadow)
// A soft radial blob laid on the ground. Every obstacle / collectible / cookie / the snake itself
// gets one, sized and faded by its height above the ground — so a jump reads at a glance.
const SHADOW_TEX = makeCanvas(128, 128, (g, w, h) => {
  const gr = g.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, w / 2);
  gr.addColorStop(0.00, 'rgba(0,0,0,0.90)');
  gr.addColorStop(0.38, 'rgba(0,0,0,0.58)');
  gr.addColorStop(0.72, 'rgba(0,0,0,0.20)');
  gr.addColorStop(1.00, 'rgba(0,0,0,0)');
  g.fillStyle = gr; g.fillRect(0, 0, w, h);
});
const shadowGeo = new THREE.PlaneGeometry(1, 1);
const shadowPool = [];
function makeShadowMesh() {
  const mat = new THREE.MeshBasicMaterial({ map: SHADOW_TEX, color: 0x000000, transparent: true, opacity: 0.5, depthWrite: false, fog: false });
  const m = new THREE.Mesh(shadowGeo, mat);
  m.rotation.x = -Math.PI / 2;
  m.renderOrder = 1;
  m.visible = false;
  scene.add(m);
  return m;
}
function acquireShadow() {
  const m = shadowPool.pop() || makeShadowMesh();
  m.visible = true;
  return m;
}
function releaseShadow(m) {
  if (!m) return;
  m.visible = false;
  shadowPool.push(m);
}
function placeShadow(m, x, z, w, d, opacity) {
  if (!m) return;
  m.position.set(x, 0.032, z);
  m.scale.set(w, d, 1);
  m.material.opacity = clamp(opacity, 0, 1);
}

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
  group.userData.baseScale = group.scale.clone();
  group.visible = false;
  camera.add(group);
  skyProps[name] = Object.assign({ group }, collectSkyMats(group));
}
function regSkyExtra(group, px, py, pz) {
  group.position.set(px, py, pz);
  group.userData.basePos = new THREE.Vector3(px, py, pz);
  group.userData.baseScale = group.scale.clone();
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
// planet-surface stages (6~13): the space backdrop is blurred into soft nebula clouds so the
// planets painted into bg_space.webp (top-left, right-top, middle...) dissolve into the tint —
// we are running ON the planet, so no planet body should hang in the sky.
function makeTintedBackdrop(img, tint) {
  const c = document.createElement('canvas');
  c.width = img.width; c.height = img.height;
  const g = c.getContext('2d');
  // heavy blur by downsample -> upsample (no ctx.filter dependency)
  const sw = 30, sh = Math.round(30 * img.height / img.width);
  const sc = document.createElement('canvas'); sc.width = sw; sc.height = sh;
  const sg = sc.getContext('2d');
  sg.imageSmoothingEnabled = true; sg.imageSmoothingQuality = 'high';
  sg.drawImage(img, 0, 0, sw, sh);
  g.imageSmoothingEnabled = true; g.imageSmoothingQuality = 'high';
  g.drawImage(sc, 0, 0, c.width, c.height);
  g.globalCompositeOperation = 'multiply';
  g.globalAlpha = 0.42;
  g.fillStyle = tint; g.fillRect(0, 0, c.width, c.height);
  g.globalCompositeOperation = 'source-over';
  g.globalAlpha = 1;
  const grd = g.createLinearGradient(0, c.height * 0.02, 0, c.height * 0.62);
  grd.addColorStop(0, hexA(tint, 0.10));
  grd.addColorStop(0.45, hexA(tint, 0.22));
  grd.addColorStop(1, hexA(tint, 0.46));
  g.fillStyle = grd; g.fillRect(0, 0, c.width, c.height);
  // soft vignette on the upper sky so bright blobs do not read as planets
  const vg = g.createLinearGradient(0, 0, 0, c.height * 0.52);
  vg.addColorStop(0, 'rgba(4,8,26,0.50)');
  vg.addColorStop(0.55, 'rgba(4,8,26,0.22)');
  vg.addColorStop(1, 'rgba(4,8,26,0)');
  g.fillStyle = vg; g.fillRect(0, 0, c.width, c.height);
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

// ---------------------------------------------------------------- 거대 고리 아치 (STAGE 11 토성 · STAGE 12 천왕성)
// RingGeometry 기본 UV 는 반지름과 무관한 (cos,sin) 원형 매핑이라 줄무늬 텍스처가 안 그려집니다.
// → 반지름 방향 u(안쪽 0 → 바깥쪽 1), 각도 방향 v(아치 시작 0 → 끝 1)로 직접 다시 매핑한 뒤
//   캔버스 텍스처 가로축에 고리 줄무늬(황금·크림·카시니 간극…), 세로축 양 끝에 페이드를 그립니다.
function ringBandGeo(innerR, outerR, thetaStart, thetaLength, thetaSegs, radialSegs) {
  const geo = new THREE.RingGeometry(innerR, outerR, thetaSegs, radialSegs, thetaStart, thetaLength);
  const pos = geo.attributes.position, uv = geo.attributes.uv;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i), y = pos.getY(i);
    const r = Math.hypot(x, y);
    const u = clamp((r - innerR) / (outerR - innerR), 0, 1);
    let a = Math.atan2(y, x) - thetaStart;
    a = ((a % TAU) + TAU) % TAU;
    uv.setXY(i, u, clamp(a / thetaLength, 0, 1));
  }
  uv.needsUpdate = true;
  return geo;
}
// knots: [u, '#hex', alpha] — 선형 보간 + 잔줄무늬(링렛) 변주 + 각도 방향 결 + 양 끝 페이드
function makeRingBandTex(knots, w, h, opts) {
  opts = opts || {};
  const fine = opts.fine || 0, fineFreq = opts.fineFreq || 140;
  const tex = makeCanvas(w, h, (g) => {
    for (let x = 0; x < w; x++) {
      const u = (x + 0.5) / w;
      let r = 0, gg = 0, bb = 0, al = 0;
      for (let i = 0; i < knots.length - 1; i++) {
        const a = knots[i], b = knots[i + 1];
        if (u <= b[0] || i === knots.length - 2) {
          const t = clamp((u - a[0]) / Math.max(1e-5, b[0] - a[0]), 0, 1);
          const ca = hexRgb(a[1]), cb = hexRgb(b[1]);
          r = Math.round(ca[0] + (cb[0] - ca[0]) * t);
          gg = Math.round(ca[1] + (cb[1] - ca[1]) * t);
          bb = Math.round(ca[2] + (cb[2] - ca[2]) * t);
          al = a[2] + (b[2] - a[2]) * t;
          break;
        }
      }
      if (fine) al *= 1 + fine * (Math.sin(u * fineFreq) * 0.6 + Math.sin(u * fineFreq * 0.37 + 1.7) * 0.4);
      g.fillStyle = 'rgba(' + r + ',' + gg + ',' + bb + ',' + clamp(al, 0, 1).toFixed(3) + ')';
      g.fillRect(x, 0, 1, h);
    }
    // 각도 방향 은은한 결(밝기 변화)
    g.globalCompositeOperation = 'source-atop';
    for (let k = 0; k < 6; k++) {
      const y0 = (k / 6) * h;
      const gr = g.createLinearGradient(0, y0, 0, y0 + h / 6);
      const a = 0.05 + 0.04 * Math.sin(k * 2.1);
      gr.addColorStop(0, 'rgba(255,255,255,0)');
      gr.addColorStop(0.5, 'rgba(255,255,255,' + a.toFixed(3) + ')');
      gr.addColorStop(1, 'rgba(255,255,255,0)');
      g.fillStyle = gr; g.fillRect(0, y0, w, h / 6 + 1);
    }
    g.globalCompositeOperation = 'source-over';
    if (opts.endFade) {
      g.globalCompositeOperation = 'destination-in';
      const eg = g.createLinearGradient(0, 0, 0, h);
      eg.addColorStop(0, 'rgba(0,0,0,0)');
      eg.addColorStop(opts.endFade, 'rgba(0,0,0,1)');
      eg.addColorStop(1 - opts.endFade, 'rgba(0,0,0,1)');
      eg.addColorStop(1, 'rgba(0,0,0,0)');
      g.fillStyle = eg; g.fillRect(0, 0, w, h);
      g.globalCompositeOperation = 'source-over';
    }
  });
  return tex;
}
function softGlowTex(tex, blur) {
  const src = tex.image;
  const w = 256, h = Math.max(16, Math.round(256 * src.height / src.width));
  return makeCanvas(w, h, (g) => {
    const sc = document.createElement('canvas');
    sc.width = Math.max(8, Math.round(w / blur)); sc.height = Math.max(4, Math.round(h / blur));
    const sg = sc.getContext('2d');
    sg.imageSmoothingEnabled = true; sg.imageSmoothingQuality = 'high';
    sg.drawImage(src, 0, 0, sc.width, sc.height);
    g.imageSmoothingEnabled = true; g.imageSmoothingQuality = 'high';
    g.drawImage(sc, 0, 0, w, h);
  });
}
// 토성 고리: 안쪽 C(어두움) · B(밝음) · 카시니 간극 · A · 엔케 간극 · F(희미)
const SATURN_RING_KNOTS = [
  [0.000, '#b8945c', 0.00], [0.030, '#b8945c', 0.12], [0.055, '#c9a468', 0.34], [0.150, '#d8b678', 0.42],
  [0.170, '#f7dda4', 0.80], [0.300, '#fce7b6', 0.90], [0.420, '#f3d699', 0.84], [0.520, '#f9e2ab', 0.86],
  [0.555, '#c9a268', 0.56], [0.585, '#7c5c32', 0.10], [0.640, '#6b4f2b', 0.07], [0.655, '#e8c483', 0.62],
  [0.720, '#f1d293', 0.82], [0.790, '#e7c384', 0.80], [0.805, '#9a7a48', 0.16], [0.825, '#e9c788', 0.76],
  [0.880, '#d9b479', 0.56], [0.905, '#c9a46b', 0.34], [0.955, '#b8945c', 0.12], [1.000, '#b8945c', 0.00]
];
// 천왕성 고리: 차가운 민트·하늘색 얇은 다중 고리들
const URANUS_RING_KNOTS = [
  [0.00, '#bff7ff', 0.00], [0.05, '#bff7ff', 0.05], [0.10, '#e6feff', 0.88], [0.155, '#a8f0fa', 0.28],
  [0.24, '#bff7ff', 0.07], [0.29, '#e3feff', 0.72], [0.33, '#9fe9f5', 0.20], [0.43, '#c8fbff', 0.07],
  [0.49, '#dcfeff', 0.80], [0.53, '#8fe0f0', 0.22], [0.61, '#bff7ff', 0.05], [0.66, '#ccfcff', 0.58],
  [0.69, '#8fe0f0', 0.12], [0.77, '#dcfeff', 0.70], [0.81, '#9fe9f5', 0.16], [0.89, '#bff7ff', 0.30],
  [1.00, '#bff7ff', 0.00]
];
function makeRingArch(geo, tex, glowTex, glowOp, normalOp) {
  const g = new THREE.Group();
  const mat = new THREE.MeshBasicMaterial({ map: tex, transparent: true, opacity: normalOp, depthWrite: false, fog: false, side: THREE.DoubleSide });
  const mesh = new THREE.Mesh(geo, mat);
  g.add(mesh);
  if (glowTex) {
    const gmat = new THREE.MeshBasicMaterial({ map: glowTex, transparent: true, opacity: glowOp, depthWrite: false, fog: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending });
    const gm = new THREE.Mesh(geo, gmat);
    gm.scale.setScalar(1.035);
    g.add(gm);
  }
  g.userData.ring = mesh;
  return g;
}
// STAGE 11 토성: 지평선 위를 왼쪽에서 오른쪽으로 광활하게 가로지르는 거대한 수평 고리 아치
function buildSaturnRingArch() {
  const ARC = 2.6;   // 꼭대기(π/2)를 중심으로 좌우로 길게 — 지평선 위 HUD 아래 띠에 딱 맞게
  const geo = ringBandGeo(38.5, 43, Math.PI / 2 - ARC / 2, ARC, 180, 10);
  const tex = makeRingBandTex(SATURN_RING_KNOTS, 1024, 64, { fine: 0.11, fineFreq: 150, endFade: 0.05 });
  const arch = makeRingArch(geo, tex, softGlowTex(tex, 9), 0.55, 0.96);
  arch.rotation.z = -0.04;
  return arch;
}
// STAGE 12 천왕성: 지평선에서 하늘을 세로로 쫙 가르며 뻗어 올라가는 거대한 수직 고리 아치
function buildUranusRingArch() {
  const a0 = -22 * Math.PI / 180, ARC = 224 * Math.PI / 180;   // 왼쪽 지평선 → 꼭대기 → 오른쪽 지평선
  const geo = ringBandGeo(38, 46, a0, ARC, 220, 8);
  const tex = makeRingBandTex(URANUS_RING_KNOTS, 512, 96, { fine: 0.05, fineFreq: 60, endFade: 0.07 });
  const arch = makeRingArch(geo, tex, softGlowTex(tex, 8), 0.5, 0.98);
  arch.scale.set(7.2 / 42, 12.4 / 42, 1);   // 반지름 42 밴드 → 가로 ±7.2 · 세로 ±12.4 의 세로로 긴 타원 고리
  arch.rotation.z = 0.065;
  return arch;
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

  // ---- STAGE 5 · 우주: 먼 우주 공간 — 토성 일러스트가 멀리 떠 있는 태양계 뷰 (그대로 유지) ----
  regSky('saturn',  planet('pl_saturn.webp', 400 / 242, 4.3, 0xffe08a, 11, 0.30), -0.8, 10.0, -30);

  // ---- STAGE 11~12: 행성 본체 스프라이트 대신 하늘을 가로지르는 거대 고리 아치 ----
  regSky('saturnRing', buildSaturnRingArch(), 0, -22.5, -50);
  regSky('uranusRing', buildUranusRingArch(), 0, 17.5, -48);

  // ---- small distant planet props (STAGE 5 우주 전용): 해왕성·명왕성 ----
  regSkyExtra(planet('pl_neptune.webp', 267 / 356, 2.1, 0, 0, 0, 0.92),  3.0, 13.2, -40);
  regSkyExtra(planet('pl_pluto.webp',   234 / 235, 1.3, 0, 0, 0, 0.90),  3.2, 15.1, -40);
}
// the sky props are camera children: in the 2D view (fov 50° vs 62°) shrink them by the FOV ratio so
// they keep the same screen spot and apparent size in both views
const SKY_CAM_K = Math.tan(25 * Math.PI / 180) / Math.tan(31 * Math.PI / 180);   // ≈ 0.776
let skyCamK = 1;             // updateFinaleFx 가 쓰는 현재 카메라 보정값
// Wide landscape frames need the portrait-composed illustrated sky to cover the full width.
// Scale uniformly (keeping the painted horizon row anchored) and let the sides crop naturally.
function fitBackdropPlanes() {
  const fov = camera.fov || 62;
  const asp = camera.aspect || 0.462;
  const visH = 2 * BG_D * Math.tan(fov * Math.PI / 360);
  const visW = visH * asp;
  const s = Math.max(1, visW / BG_W, visH / BG_H);
  const cy = BG_HORIZON_Y - (0.5 - BG_ROW_HORIZON) * BG_H * s;
  for (const m of [bgPlaneA, bgPlaneB]) {
    m.scale.set(BG_W * s, BG_H * s, 1);
    m.position.y = cy;
  }
}
function applySkyCamScale(camT) {
  fitBackdropPlanes();
  const k = lerp(1, SKY_CAM_K, camT);
  skyCamK = k;
  for (const key in skyProps) {
    const g = skyProps[key].group, b = g.userData.basePos, bs = g.userData.baseScale;
    g.position.set(b.x * k, b.y * k, b.z);
    g.scale.set(bs.x * k, bs.y * k, bs.z * k);
  }
  for (const ex of skyExtras) {
    const g = ex.group, b = g.userData.basePos, bs = g.userData.baseScale;
    g.position.set(b.x * k, b.y * k, b.z);
    g.scale.set(bs.x * k, bs.y * k, bs.z * k);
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
  return { group, sp, spMat, glowSp, glowMat, aspect: 234 / 235 };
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
// 분홍/빨강 하트 모양 파티클 (이지모드 회복 하트 획득 시)
const HEART_PARTS = [];
{
  const heartPartTex = loadTex('hud_heart_red.webp');
  for (let i = 0; i < 20; i++) {
    const mat = new THREE.SpriteMaterial({ map: heartPartTex, color: i % 2 ? 0xff9dbb : 0xffffff, transparent: true, depthWrite: false, fog: false });
    const sp = new THREE.Sprite(mat);
    sp.visible = false;
    scene.add(sp);
    HEART_PARTS.push({ sp, life: 0, max: 0.55, vx: 0, vy: 0, vz: 0, size: 0.24, rot: 0 });
  }
}
let heartPartIdx = 0;
function heartBurst(x, y, z, count) {
  count = count || 14;
  for (let k = 0; k < count; k++) {
    const p = HEART_PARTS[heartPartIdx]; heartPartIdx = (heartPartIdx + 1) % HEART_PARTS.length;
    p.sp.visible = true;
    p.sp.position.set(x + rand(-0.18, 0.18), y + rand(-0.1, 0.1), z);
    const a = rand(0, TAU), s = rand(0.5, 1.0) * 3.8;
    p.vx = Math.cos(a) * s; p.vz = Math.sin(a) * s * 0.55; p.vy = rand(0.6, 1.5) * 3.0 + 1.2;
    p.life = p.max = rand(0.45, 0.7);
    p.size = rand(0.16, 0.3);
    p.rot = rand(-1.5, 1.5);
    p.sp.material.rotation = rand(-0.5, 0.5);
    p.sp.material.opacity = 1;
    p.sp.scale.set(p.size, p.size, 1);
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
  for (let i = 0; i < HEART_PARTS.length; i++) {
    const p = HEART_PARTS[i]; if (p.life <= 0) continue;
    p.life -= dt;
    if (p.life <= 0) { p.sp.visible = false; continue; }
    p.vy -= 7 * dt;
    p.sp.position.x += p.vx * dt; p.sp.position.y += p.vy * dt; p.sp.position.z += p.vz * dt;
    p.sp.material.rotation += p.rot * dt;
    const k = p.life / p.max;
    const sc = p.size * (0.45 + 0.65 * k);
    p.sp.scale.set(sc, sc, 1);
    p.sp.material.opacity = Math.min(1, k * 1.5);
  }
}

// ---------------------------------------------------------------- v6 무지개 별비 보너스 (STAGE 4 산 → STAGE 5 우주 사이)
// 길을 넘어가는 무지개 아치 · 바닥 양옆 무지개 부스트 리본 · 하늘/바닥 무지개 빛 오라 ·
// 길가 양옆에서 손을 흔들며 응원하는 동물 친구 스프라이트(assets/animal_*.webp).
const BONUS_FX = (function () {
  const RCOLS = ['#ff4d6d', '#ff9f43', '#ffe14a', '#5fe07a', '#3fc8ff', '#7a7bff', '#c66bff'];
  const arcTex = makeCanvas(16, 256, (g, w, h) => {
    const gr = g.createLinearGradient(0, h, 0, 0);
    RCOLS.forEach((c, i) => gr.addColorStop(i / (RCOLS.length - 1), c));
    g.fillStyle = gr; g.fillRect(0, 0, w, h);
  });
  const ribbonTex = makeCanvas(64, 8, (g, w, h) => {
    const gr = g.createLinearGradient(0, 0, w, 0);
    RCOLS.forEach((c, i) => gr.addColorStop(i / (RCOLS.length - 1), c));
    g.fillStyle = gr; g.fillRect(0, 0, w, h);
  });
  ribbonTex.wrapS = ribbonTex.wrapT = THREE.RepeatWrapping;
  ribbonTex.repeat.set(1, 22);

  const group = new THREE.Group();
  group.visible = false;
  scene.add(group);

  // 카메라를 향해 다가오며 손가락 위로 지나가는 무지개 아치 6개
  const archGeo = new THREE.TorusGeometry(5.15, 0.30, 8, 48, Math.PI);
  const arches = [];
  for (let i = 0; i < 6; i++) {
    const mat = new THREE.MeshBasicMaterial({ map: arcTex, transparent: true, opacity: 0, depthWrite: false, fog: false, side: THREE.DoubleSide });
    const m = new THREE.Mesh(archGeo, mat);
    m.position.set(0, 0.05, -96 + i * 17);
    group.add(m);
    arches.push(m);
  }
  // 바닥 양옆 무지개 부스트 리본 (도로 가장자리를 따라 흐르는 무지개 빛)
  const ribbons = [];
  for (const sx of [-1, 1]) {
    const mat = new THREE.MeshBasicMaterial({ map: ribbonTex, transparent: true, opacity: 0, depthWrite: false, fog: false, blending: THREE.AdditiveBlending });
    const m = new THREE.Mesh(new THREE.PlaneGeometry(1.15, 190), mat);
    m.rotation.x = -Math.PI / 2;
    m.position.set(sx * 4.15, 0.05, -80);
    group.add(m);
    ribbons.push(m);
  }
  // 하늘·바닥에 떠다니는 무지개 빛 오라 글로우
  const aura = [];
  const auraCols = [0xff6b9a, 0xffc94a, 0x6bf0a0, 0x5cc8ff, 0xb388ff];
  for (let i = 0; i < 10; i++) {
    const mat = new THREE.SpriteMaterial({ map: HALO_TEX, color: auraCols[i % auraCols.length], transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending, fog: false });
    const sp = new THREE.Sprite(mat);
    sp.position.set(rand(-7.5, 7.5), rand(1.4, 7.4), -96 + i * 11);
    sp.scale.setScalar(rand(3.6, 6.4));
    group.add(sp);
    aura.push(sp);
  }

  // 길가에서 응원하는 동물 친구들 (첫 보너스 때 한 번만 로드)
  const FRIEND_FILES = ['animal_bear.webp', 'animal_tiger.webp', 'animal_parrot.webp', 'animal_giraffe.webp',
    'animal_lion.webp', 'animal_alpaca.webp', 'animal_fennec.webp', 'animal_sheep.webp'];
  const friends = [];
  let built = false, active = false, level = 0;
  function ensureFriends() {
    if (built) return;
    built = true;
    for (let i = 0; i < 12; i++) {
      const file = FRIEND_FILES[i % FRIEND_FILES.length];
      const tex = loadTex(file);
      const mat = new THREE.SpriteMaterial({ map: tex, transparent: true, alphaTest: 0.04, fog: false });
      const sp = new THREE.Sprite(mat);
      sp.visible = false;
      scene.add(sp);
      friends.push({ sp, tex, file, phase: rand(0, TAU), side: i % 2 ? 1 : -1, x: 6.2, h: 1.8, z: -300, asp: 0.85 });
    }
  }
  function placeFriend(f, z) {
    f.side = Math.random() < 0.5 ? -1 : 1;
    f.x = f.side * rand(5.85, 7.1);
    f.h = rand(1.55, 2.1);
    f.z = z;
    f.phase = rand(0, TAU);
    const img = f.tex && f.tex.image;
    f.asp = (img && img.width) ? img.width / img.height : 0.85;
  }
  function start() {
    ensureFriends();
    active = true;
    for (let i = 0; i < friends.length; i++) {
      placeFriend(friends[i], -8 - i * 7.4 + rand(-1.5, 1.5));
      friends[i].sp.visible = true;
    }
  }
  function stop() { active = false; }
  function update(dt, speed, isOn, camT, t) {
    active = !!isOn;
    const target = active ? 1 : 0;
    level += (target - level) * (1 - Math.exp(-4.5 * dt));
    if (!active && level < 0.012) {
      level = 0;
      group.visible = false;
      for (const f of friends) f.sp.visible = false;
      return;
    }
    group.visible = true;
    const cam2 = clamp(camT, 0, 1);
    const archOp = level * lerp(0.62, 0, cam2);
    for (let i = 0; i < arches.length; i++) {
      const m = arches[i];
      m.position.z += speed * dt * 0.88;
      if (m.position.z > 10) m.position.z -= 102;
      // 카메라 바로 앞(z > -4)에 오면 부드럽게 잦아들여 화면을 가리지 않게
      const nearFade = clamp((8 - m.position.z) / 11, 0, 1);
      m.material.opacity = archOp * nearFade * (0.78 + 0.22 * Math.sin(t * 3.6 + i * 1.3));
      m.visible = archOp > 0.02 && nearFade > 0.02;
    }
    ribbonTex.offset.y -= (speed * dt) / 8.6;
    for (const m of ribbons) {
      m.material.opacity = level * (0.70 + 0.14 * Math.sin(t * 5));
      m.visible = level > 0.02;
    }
    for (let i = 0; i < aura.length; i++) {
      const sp = aura[i];
      sp.position.z += speed * dt * 0.72;
      if (sp.position.z > 10) { sp.position.z -= 106; sp.position.x = rand(-7.5, 7.5); sp.position.y = rand(1.4, 7.2); }
      sp.material.opacity = level * (0.30 + 0.14 * Math.sin(t * 3.4 + i * 1.1));
      sp.visible = level > 0.02 && cam2 < 0.7;
    }
    for (const f of friends) {
      if (!active) { f.sp.visible = false; continue; }
      f.z += speed * dt;
      if (f.z > 10) placeFriend(f, f.z - 92);
      const hop = Math.abs(Math.sin(t * 5.4 + f.phase)) * 0.36;
      f.sp.position.set(f.x, f.h * 0.46 + hop, f.z);
      f.sp.scale.set(f.h * f.asp, f.h, 1);
      f.sp.material.rotation = Math.sin(t * 8.2 + f.phase) * 0.14;   // 손 흔들기
      f.sp.material.opacity = level;
      f.sp.visible = level > 0.02 && (cam2 < 0.5 || f.side < 0);
    }
  }
  function info() {
    return {
      active, level: +level.toFixed(2), arches: arches.filter(m => m.visible).length,
      friendsVisible: friends.filter(f => f.sp.visible).map(f => ({ file: f.file, x: +f.x.toFixed(1), z: +f.z.toFixed(1), h: +f.h.toFixed(2) })),
      friendsLoaded: friends.filter(f => f.tex && f.tex.image && f.tex.image.width).length, friendsTotal: friends.length
    };
  }
  return { start, stop, update, info };
})();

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
  // v7 조명 대비: 스테이지별 반구광·키라이트 세기 + 색 있는 림라이트
  const LA = STAGE_LIGHT[G.stageVisualPrev] || STAGE_LIGHT[0];
  const LB = STAGE_LIGHT[G.stageVisual] || STAGE_LIGHT[0];
  hemi.intensity = lerp(LA.hemi, LB.hemi, t);
  dirLight.intensity = lerp(LA.dir, LB.dir, t);
  rimLight.color.setHex(numMix(LA.rim, LB.rim, t));
  rimLight.intensity = lerp(LA.rimI, LB.rimI, t);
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
  // v8 cinematic theme (ACES exposure · water · rays · rim · grade · env)
  if (typeof v8ApplyTheme === 'function') v8ApplyTheme(A, B, t);
}
