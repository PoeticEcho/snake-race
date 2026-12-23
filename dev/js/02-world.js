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
function regSky(name, group, px, py, pz) {
  group.position.set(px, py, pz);
  group.visible = false;
  camera.add(group);
  const mats = [], base = [];
  group.traverse(o => {
    if (o.material) {
      const ms = Array.isArray(o.material) ? o.material : [o.material];
      ms.forEach(m => { m.transparent = true; m.fog = false; m.depthWrite = false; mats.push(m); base.push(m.opacity == null ? 1 : m.opacity); });
    }
  });
  skyProps[name] = { group, mats, base };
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
function makeBandTex(cols, spot) {
  return makeCanvas(256, 128, (g, w, h) => {
    const bh = h / cols.length;
    for (let i = 0; i < cols.length; i++) { g.fillStyle = cols[i]; g.fillRect(0, Math.floor(i * bh) - 1, w, Math.ceil(bh) + 2); }
    for (let i = 0; i < 46; i++) {
      g.fillStyle = 'rgba(255,255,255,' + (Math.random() * 0.14).toFixed(2) + ')';
      g.fillRect(0, Math.random() * h, w, rand(1, 3));
    }
    if (spot) {
      g.fillStyle = spot;
      g.beginPath(); g.ellipse(w * 0.68, h * 0.62, 30, 16, 0, 0, TAU); g.fill();
      g.fillStyle = 'rgba(255,255,255,.16)';
      g.beginPath(); g.ellipse(w * 0.68, h * 0.6, 22, 8, 0, 0, TAU); g.fill();
    }
  });
}
function makeEarthTex() {
  return makeCanvas(128, 64, (g, w, h) => {
    g.fillStyle = '#2f86ff'; g.fillRect(0, 0, w, h);
    g.fillStyle = '#4fd063';
    for (const p of [[24, 26, 16, 11], [58, 40, 13, 9], [92, 22, 18, 10], [106, 46, 10, 7]]) {
      g.beginPath(); g.ellipse(p[0], p[1], p[2], p[3], rand(0, 1), 0, TAU); g.fill();
    }
    g.fillStyle = 'rgba(255,255,255,.75)';
    for (const p of [[40, 14, 16, 4], [80, 52, 18, 4]]) { g.beginPath(); g.ellipse(p[0], p[1], p[2], p[3], 0, 0, TAU); g.fill(); }
  });
}

function buildSkyProps() {
  const halo = HALO_TEX;
  const glow = (color, size, op) => {
    const m = new THREE.SpriteMaterial({ map: halo, color, transparent: true, opacity: op, depthWrite: false, blending: THREE.AdditiveBlending, fog: false });
    const sp = new THREE.Sprite(m); sp.scale.setScalar(size); return sp;
  };
  const ball = (mat, r) => { const m = new THREE.Mesh(GEO.sph, mat); m.scale.setScalar(r); return m; };

  { // sun — day / sea / mountain
    const g = new THREE.Group();
    const sunTex = makeCanvas(128, 128, (cx, w, h) => {
      const gr = cx.createRadialGradient(w * 0.42, h * 0.4, 4, w / 2, h / 2, w * 0.55);
      gr.addColorStop(0, '#fffbe0'); gr.addColorStop(0.45, '#ffe066'); gr.addColorStop(1, '#ffb02e');
      cx.fillStyle = gr; cx.fillRect(0, 0, w, h);
    });
    g.add(ball(new THREE.MeshBasicMaterial({ map: sunTex }), 1.3));
    g.add(glow(0xffc84a, 4.6, 0.55));
    regSky('sun', g, 3.8, 6.4, -30);
  }
  { // moon — night
    const g = new THREE.Group();
    g.add(ball(new THREE.MeshBasicMaterial({ color: 0xfff3c8 }), 1.45));
    const c1 = ball(new THREE.MeshBasicMaterial({ color: 0xead8a4 }), 0.34); c1.position.set(-0.42, 0.32, 1.2); g.add(c1);
    const c2 = ball(new THREE.MeshBasicMaterial({ color: 0xead8a4 }), 0.22); c2.position.set(0.4, -0.32, 1.3); g.add(c2);
    g.add(glow(0xfff0b0, 6.5, 0.42));
    regSky('moon', g, -3.8, 6.9, -30);
  }
  { // ringed planet — space
    const g = new THREE.Group();
    g.add(ball(new THREE.MeshBasicMaterial({ map: makeBandTex(['#7b4fe0', '#a47bff', '#5b33c4', '#8f63f0', '#6a3fd8']) }), 2.3));
    const ring = new THREE.Mesh(new THREE.TorusGeometry(3.4, 0.18, 6, 30), new THREE.MeshBasicMaterial({ color: 0xffe08a }));
    ring.rotation.x = 1.2; ring.rotation.z = 0.3; ring.scale.set(1, 1, 0.4); g.add(ring);
    const m2 = ball(new THREE.MeshBasicMaterial({ color: 0x7fe9ff }), 0.55); m2.position.set(-3.1, 2.2, -3); g.add(m2);
    g.add(glow(0x8f63ff, 11, 0.35));
    regSky('space', g, 4.1, 8.5, -33);
  }
  { // big sun — mercury
    const g = new THREE.Group();
    g.add(ball(new THREE.MeshBasicMaterial({ color: 0xfff7d0 }), 2.3));
    g.add(glow(0xfff2b8, 11, 0.85));
    regSky('bigSun', g, -3.0, 7.2, -34);
  }
  { // hazy golden sun — venus
    const g = new THREE.Group();
    g.add(ball(new THREE.MeshBasicMaterial({ color: 0xffe0a0 }), 1.9));
    g.add(glow(0xffc060, 10, 0.75));
    regSky('venus', g, 3.2, 7.1, -32);
  }
  { // small earth + sun — earth
    const g = new THREE.Group();
    g.add(ball(new THREE.MeshBasicMaterial({ map: makeEarthTex() }), 1.35));
    g.add(glow(0x9fd8ff, 6, 0.5));
    const sun = ball(new THREE.MeshBasicMaterial({ color: 0xfff5b0 }), 0.95); sun.position.set(-3.8, 1.2, -2); g.add(sun);
    regSky('earth', g, 2.9, 6.6, -30);
  }
  { // two small moons — mars
    const g = new THREE.Group();
    g.add(ball(new THREE.MeshBasicMaterial({ color: 0xffd0b0 }), 0.68));
    const m2 = ball(new THREE.MeshBasicMaterial({ color: 0xf2b48c }), 0.38); m2.position.set(-3.6, 0.9, -2); g.add(m2);
    g.add(glow(0xffb080, 5.5, 0.3));
    regSky('mars', g, 2.7, 6.7, -30);
  }
  { // giant striped jupiter + ring — jupiter
    const g = new THREE.Group();
    g.add(ball(new THREE.MeshBasicMaterial({ map: makeBandTex(['#d9a066', '#f2cf9a', '#b3703f', '#f6dcb0', '#c9884f', '#e8b87e', '#a25c33', '#f2d4a2'], '#c8573c') }), 3.5));
    const ring = new THREE.Mesh(new THREE.TorusGeometry(4.9, 0.17, 6, 30), new THREE.MeshBasicMaterial({ color: 0xffe2b8 }));
    ring.rotation.x = 1.22; ring.rotation.z = 0.25; ring.scale.set(1, 1, 0.35); g.add(ring);
    const m2 = ball(new THREE.MeshBasicMaterial({ color: 0xffe2b8 }), 0.34); m2.position.set(-4.2, 2.8, -4); g.add(m2);
    g.add(glow(0xffc98e, 13, 0.25));
    regSky('jupiter', g, 5.0, 8.8, -37);
  }
}
buildSkyProps();

// stars (camera-child dome)
const starGeo = new THREE.BufferGeometry();
{
  const N = 520, arr = new Float32Array(N * 3);
  for (let i = 0; i < N; i++) {
    arr[i * 3] = rand(-36, 36);
    arr[i * 3 + 1] = rand(-10, 36);
    arr[i * 3 + 2] = rand(-70, -16);
  }
  starGeo.setAttribute('position', new THREE.BufferAttribute(arr, 3));
}
const starMat = new THREE.PointsMaterial({ color: 0xffffff, size: 3.0, sizeAttenuation: false, transparent: true, opacity: 0, depthWrite: false, fog: false, blending: THREE.AdditiveBlending });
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
  hemi.color.setHex(numMix(A.hemiSky, B.hemiSky, t));
  hemi.groundColor.setHex(numMix(A.hemiGround, B.hemiGround, t));
  dirLight.color.setHex(numMix(A.dir, B.dir, t));
  roadMat.color.setHex(numMix(A.road, B.road, t));
  groundMat.color.setHex(numMix(A.ground, B.ground, t));
  curbMat.color.setHex(numMix(A.curb, B.curb, t));
  skyEl.style.background = 'linear-gradient(180deg,' + strMix(A.sky[0], B.sky[0], t) + ' 0%,' + strMix(A.sky[1], B.sky[1], t) + ' 46%,' + strMix(A.sky[2], B.sky[2], t) + ' 100%)';
  starMat.opacity = lerp(A.starOp, B.starOp, t);
  for (const k in skyProps) {
    const p = skyProps[k];
    let op = 0;
    if (A.skyProp === B.skyProp) op = (k === A.skyProp) ? 1 : 0;
    else if (k === A.skyProp) op = 1 - t;
    else if (k === B.skyProp) op = t;
    p.group.visible = op > 0.02;
    for (let i = 0; i < p.mats.length; i++) p.mats[i].opacity = p.base[i] * op;
  }
}
