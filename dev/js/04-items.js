// ================================================================ collectibles & obstacles
function makeCoinFaceTex() {
  return makeCanvas(128, 128, (g, w, h) => {
    const gr = g.createRadialGradient(w * 0.38, h * 0.32, 6, w / 2, h / 2, w * 0.55);
    gr.addColorStop(0, '#fff3a0'); gr.addColorStop(0.55, '#ffcf33'); gr.addColorStop(1, '#e89a00');
    g.fillStyle = gr; g.beginPath(); g.arc(w / 2, h / 2, 62, 0, TAU); g.fill();
    g.lineWidth = 7; g.strokeStyle = '#b87400'; g.beginPath(); g.arc(w / 2, h / 2, 56, 0, TAU); g.stroke();
    g.lineWidth = 3; g.strokeStyle = 'rgba(255,255,255,.65)'; g.beginPath(); g.arc(w / 2, h / 2, 47, 0, TAU); g.stroke();
    // paw print
    g.fillStyle = '#a3600a';
    g.beginPath(); g.ellipse(w / 2, h * 0.64, 17, 14, 0, 0, TAU); g.fill();
    for (const p of [[-24, -14], [0, -24], [24, -14]]) {
      g.beginPath(); g.ellipse(w / 2 + p[0], h * 0.5 + p[1] * 0.5, 7.5, 9.5, p[0] * 0.014, 0, TAU); g.fill();
    }
  });
}
const coinFaceTex = makeCoinFaceTex();
const coinSideMat = new THREE.MeshLambertMaterial({ color: 0xd98f00 });
const coinFaceMat = new THREE.MeshLambertMaterial({ map: coinFaceTex, emissive: 0x3a2400 });
const coinGeo = new THREE.CylinderGeometry(0.46, 0.46, 0.13, 24);

function makeStarGeo() {
  const shape = new THREE.Shape();
  const R = 0.54, r = 0.25;
  for (let i = 0; i < 10; i++) {
    const a = -Math.PI / 2 + i * Math.PI / 5;
    const rad = i % 2 === 0 ? R : r;
    const x = Math.cos(a) * rad, y = Math.sin(a) * rad;
    if (i === 0) shape.moveTo(x, y); else shape.lineTo(x, y);
  }
  shape.closePath();
  const geo = new THREE.ExtrudeGeometry(shape, { depth: 0.16, bevelEnabled: true, bevelSize: 0.06, bevelThickness: 0.05, bevelSegments: 2, curveSegments: 2 });
  geo.translate(0, 0, -0.08);
  return geo;
}
const starGeoU = makeStarGeo();
const starMatGold = new THREE.MeshLambertMaterial({ color: 0xffd23a, emissive: 0x7a4800 });
const starHaloMat = new THREE.SpriteMaterial({ map: HALO_TEX, color: 0xffe066, transparent: true, opacity: 0.72, depthWrite: false, blending: THREE.AdditiveBlending, fog: false });

// ---- obstacle materials
const crystalMat1 = new THREE.MeshLambertMaterial({ color: 0x6fe0ff, emissive: 0x1c6a8a });
const crystalMat2 = new THREE.MeshLambertMaterial({ color: 0xd08bff, emissive: 0x56207a });
const archMat = new THREE.MeshLambertMaterial({ color: 0xf2dcb0 });
const meteorMat1 = new THREE.MeshLambertMaterial({ color: 0x5f5870 });
const meteorMat2 = new THREE.MeshLambertMaterial({ color: 0x48425c });
const meteorRingMat = new THREE.MeshBasicMaterial({ color: 0xffb347 });

const BUILDERS = {
  coin() {
    const g = new THREE.Group();
    const inner = new THREE.Group();
    const m = new THREE.Mesh(coinGeo, [coinSideMat, coinFaceMat, coinFaceMat]);
    m.rotation.x = Math.PI / 2;
    inner.add(m);
    g.add(inner); g.userData.inner = inner;
    return g;
  },
  star() {
    const g = new THREE.Group();
    const inner = new THREE.Group();
    inner.add(new THREE.Mesh(starGeoU, starMatGold));
    const halo = new THREE.Sprite(starHaloMat); halo.scale.set(2.2, 2.2, 1); halo.position.z = -0.2; inner.add(halo);
    g.add(inner); g.userData.inner = inner;
    return g;
  },
  rock() {
    const g = new THREE.Group();
    const a = addMesh(g, GEO.dode, 0x8f8e98, 0, 0.56, 0, 0.95, 0.74, 0.85); a.rotation.set(0.35, 0.6, 0.2);
    const b = addMesh(g, GEO.dode, 0x767a88, 0.66, 0.26, 0.1, 0.45, 0.36, 0.42); b.rotation.set(0.4, 0.2, 0.5);
    const c = addMesh(g, GEO.dode, 0x767a88, -0.62, 0.2, 0.18, 0.34, 0.28, 0.34); c.rotation.set(0.1, 1.1, 0.3);
    return g;
  },
  cactus() {
    const g = new THREE.Group();
    const C1 = 0x3ba863, C2 = 0x2c8f52;
    addMesh(g, GEO.cyl, C1, 0, 0.6, 0, 0.3, 1.2, 0.3);
    addMesh(g, GEO.sph, C1, 0, 1.2, 0, 0.3, 0.26, 0.3);
    const a1 = addMesh(g, GEO.cyl, C2, -0.46, 0.72, 0, 0.17, 0.62, 0.17); a1.rotation.z = -0.5;
    addMesh(g, GEO.sph, C2, -0.66, 0.92, 0, 0.18, 0.22, 0.18);
    const a2 = addMesh(g, GEO.cyl, C2, 0.48, 0.95, 0, 0.17, 0.55, 0.17); a2.rotation.z = 0.55;
    addMesh(g, GEO.sph, C2, 0.66, 1.14, 0, 0.17, 0.2, 0.17);
    addMesh(g, GEO.sph, 0xff7fa8, 0, 1.46, 0, 0.12, 0.1, 0.12);
    return g;
  },
  coral() {
    const g = new THREE.Group();
    const C1 = 0xff7d9b, C2 = 0xffb15c;
    addMesh(g, GEO.sph, 0xd8b98a, 0, 0.05, 0, 0.78, 0.1, 0.66);
    const parts = [[0, 0.55, 0, 0.17, 1.1, 0, C1], [-0.36, 0.42, 0.05, 0.14, 0.85, 0.5, C2],
      [0.4, 0.45, -0.05, 0.14, 0.9, -0.55, C1], [0.1, 0.36, 0.3, 0.12, 0.7, -0.25, C2]];
    for (const p of parts) {
      const m = addMesh(g, GEO.cyl, p[6], p[0], p[1], p[2], p[3], p[4], p[3]); m.rotation.z = p[5];
      addMesh(g, GEO.sph, p[6], p[0] - Math.sin(p[5]) * p[4] * 0.5, p[1] + Math.cos(p[5]) * p[4] * 0.5, p[2], p[3] * 1.2);
    }
    return g;
  },
  crystal() {
    const g = new THREE.Group();
    const mk = (mat, x, y, z, sx, sy, rz) => { const m = new THREE.Mesh(GEO.octa, mat); m.position.set(x, y, z); m.scale.set(sx, sy, sx); m.rotation.z = rz; g.add(m); };
    mk(crystalMat1, 0, 0.64, 0, 0.4, 0.95, 0.05);
    mk(crystalMat2, 0.42, 0.44, 0.08, 0.28, 0.68, -0.25);
    mk(crystalMat2, -0.4, 0.38, -0.05, 0.25, 0.58, 0.28);
    mk(crystalMat1, 0.1, 0.3, 0.32, 0.2, 0.45, -0.1);
    addMesh(g, GEO.sph, 0x5a4a8a, 0, 0.06, 0, 0.7, 0.12, 0.62);
    return g;
  },
  arch() {
    const g = new THREE.Group();
    const arc = new THREE.Mesh(new THREE.TorusGeometry(1.45, 0.23, 10, 26, Math.PI), archMat);
    arc.position.set(0, 0.04, 0); g.add(arc);
    addMesh(g, GEO.sph, 0xe0c48e, -1.45, 0.16, 0, 0.32, 0.2, 0.34);
    addMesh(g, GEO.sph, 0xe0c48e, 1.45, 0.16, 0, 0.32, 0.2, 0.34);
    addMesh(g, GEO.sph, 0xffa53a, 0, 1.74, 0, 0.26, 0.26, 0.26, { basic: true });
    addMesh(g, GEO.sph, 0x8fe6ff, -0.7, 1.42, 0, 0.11, 0.16, 0.11, { basic: true });
    addMesh(g, GEO.sph, 0x8fe6ff, 0.7, 1.42, 0, 0.11, 0.16, 0.11, { basic: true });
    return g;
  },
  meteor() {
    const g = new THREE.Group();
    const a = new THREE.Mesh(GEO.dode, meteorMat1); a.position.set(0, 2.0, 0); a.scale.set(0.88, 0.7, 0.78); a.rotation.set(0.3, 0.5, 0.2); g.add(a);
    const b = new THREE.Mesh(GEO.dode, meteorMat2); b.position.set(0.5, 1.68, 0.12); b.scale.set(0.48, 0.4, 0.44); b.rotation.set(0.7, 0.2, 0.4); g.add(b);
    const c = new THREE.Mesh(GEO.dode, meteorMat2); c.position.set(-0.48, 1.75, -0.1); c.scale.set(0.36, 0.3, 0.34); g.add(c);
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.98, 0.075, 6, 24), meteorRingMat);
    ring.rotation.x = Math.PI / 2; ring.position.y = 1.5; g.add(ring);
    addMesh(g, GEO.sph, 0xffc04d, -0.7, 1.38, 0.1, 0.07, 0.09, 0.07, { basic: true });
    addMesh(g, GEO.sph, 0xffc04d, 0.72, 1.34, -0.1, 0.06, 0.08, 0.06, { basic: true });
    addMesh(g, GEO.sph, 0xffc04d, 0.1, 1.3, 0.3, 0.06, 0.08, 0.06, { basic: true });
    return g;
  }
};
const OBS_INFO = {
  rock: { hitW: 0.95, top: 1.10, bottom: 0 },
  cactus: { hitW: 0.85, top: 1.26, bottom: 0 },
  coral: { hitW: 0.95, top: 1.20, bottom: 0 },
  crystal: { hitW: 0.92, top: 1.18, bottom: 0 },
  arch: { hitW: 1.08, top: 1.78, bottom: 1.02 },
  meteor: { hitW: 1.00, top: 2.40, bottom: 1.02 }
};

const items = [];
const pools = { coin: [], star: [], rock: [], cactus: [], coral: [], crystal: [], arch: [], meteor: [] };

function acquire(kind) {
  const p = pools[kind];
  let g = p.pop();
  if (!g) { g = BUILDERS[kind](); scene.add(g); }
  g.visible = true;
  g.scale.setScalar(1);
  g.rotation.set(0, 0, 0);
  if (g.userData.inner) g.userData.inner.rotation.set(0, 0, 0);
  return g;
}
function releaseItem(it) {
  it.group.visible = false;
  pools[it.kind].push(it.group);
}
function spawnItem(op, distAt) {
  const kind = op.kind;
  const isCollect = (kind === 'coin' || kind === 'star');
  const lane = op.lane || 0;
  const it = {
    kind, type: isCollect ? 'collect' : 'obstacle', lane,
    distAt, x: LANES[lane + 1], tx: LANES[lane + 1],
    baseY: op.y || 0, dead: false, retire: 0, t: rand(0, 4), phase: rand(0, TAU),
    hitW: 1, top: 1, bottom: 0, group: null
  };
  if (isCollect) {
    it.hitW = kind === 'coin' ? 1.15 : 1.3;
  } else {
    const info = OBS_INFO[kind] || OBS_INFO.rock;
    it.hitW = info.hitW; it.top = info.top; it.bottom = info.bottom;
  }
  it.group = acquire(kind);
  items.push(it);
}

// ---------------------------------------------------------------- pattern generator
function difficulty() {
  const prog = clamp((G.dist - G.stageStart) / STAGE_LEN, 0, 1);
  return clamp((G.stage + prog) / 10, 0, 1);
}

function genPattern() {
  if (G.firstPat) {
    G.firstPat = false;
    const ops = [];
    for (let i = 0; i < 6; i++) ops.push({ kind: 'coin', lane: 0, d: 1.5 + i * 1.85, y: 0.95 });
    return { ops, len: 11 };
  }
  const is2d = (G.camTarget === 1);
  const lanes = is2d ? [0] : [-1, 0, 1];
  const diff = difficulty();
  const th = STAGES[G.stage];
  const lowV = th.low, airV = th.air;
  const ops = [];
  let len = 4;

  const addCoins = (lane, d0, n, step, y) => {
    y = y == null ? 0.95 : y;
    for (let i = 0; i < n; i++) ops.push({ kind: 'coin', lane, d: d0 + i * step, y });
  };
  const table = [
    ['coins', 3.0], ['star', 2.0], ['low1', 2.3], ['air1', 2.3], ['coinArc', 1.5],
    ['starLow', 0.9 + diff * 1.1],
    ['low2', is2d ? 0 : 1.0 + diff * 1.3], ['air2', is2d ? 0 : 0.9 + diff * 1.3],
    ['zigzag', is2d ? 0 : 1.3],
    ['gauntlet', diff * (is2d ? 1.5 : 2.4)],
    ['rest', 0.5]
  ];
  let total = 0;
  for (const e of table) total += e[1];
  let r = Math.random() * total, choice = 'rest';
  for (const e of table) { r -= e[1]; if (r <= 0) { choice = e[0]; break; } }

  if (choice === 'coins') {
    const lane = pick(lanes), n = randi(5, 7);
    addCoins(lane, 1.5, n, 1.85);
    len = 1.5 + (n - 1) * 1.85 + 0.8;
  } else if (choice === 'star') {
    const lane = pick(lanes);
    ops.push({ kind: 'star', lane, d: 2, y: 1.05 });
    if (!is2d && Math.random() < 0.5) {
      const l2 = pick(lanes.filter(l => l !== lane));
      ops.push({ kind: 'star', lane: l2, d: 8.5, y: 1.05 });
      len = 10;
    } else len = 4;
  } else if (choice === 'low1') {
    ops.push({ kind: lowV, lane: pick(lanes), d: 2.6 });
    len = 4.2;
  } else if (choice === 'air1') {
    ops.push({ kind: airV, lane: pick(lanes), d: 2.6 });
    len = 4.2;
  } else if (choice === 'coinArc') {
    const lane = pick(lanes);
    ops.push({ kind: lowV, lane, d: 4.6 });
    const ys = [0.95, 1.55, 2.05, 1.55, 0.95];
    for (let i = 0; i < 5; i++) ops.push({ kind: 'coin', lane, d: 2.3 + i * 1.15, y: ys[i] });
    len = 7.6;
  } else if (choice === 'starLow') {
    const lane = pick(lanes);
    ops.push({ kind: lowV, lane, d: 3.5 });
    ops.push({ kind: 'star', lane, d: 3.5, y: 2.0 });
    addCoins(lane, 0.8, 2, 1.0, 0.95);
    addCoins(lane, 5.4, 2, 1.0, 0.95);
    len = 7.2;
  } else if (choice === 'low2') {
    const ls = shuffle([-1, 0, 1]).slice(0, 2);
    for (const l of ls) ops.push({ kind: lowV, lane: l, d: 2.8 });
    const free = [-1, 0, 1].find(l => l !== ls[0] && l !== ls[1]);
    addCoins(free, 1.4, 4, 1.55, 0.95);
    len = 6.4;
  } else if (choice === 'air2') {
    const ls = shuffle([-1, 0, 1]).slice(0, 2);
    for (const l of ls) ops.push({ kind: airV, lane: l, d: 2.8 });
    const free = [-1, 0, 1].find(l => l !== ls[0] && l !== ls[1]);
    addCoins(free, 1.4, 4, 1.55, 0.95);
    len = 6.4;
  } else if (choice === 'zigzag') {
    let lane = randi(-1, 1);
    const n = 6;
    for (let i = 0; i < n; i++) {
      ops.push({ kind: 'coin', lane, d: 1.5 + i * 2.0, y: 0.95 });
      if (i < n - 1 && Math.random() < 0.78) lane = clamp(lane + pick([-1, 1]), -1, 1);
    }
    len = 1.5 + (n - 1) * 2.0 + 1.0;
  } else if (choice === 'gauntlet') {
    if (is2d) {
      ops.push({ kind: lowV, lane: 0, d: 2.5 });
      ops.push({ kind: airV, lane: 0, d: 12.5 });
      ops.push({ kind: lowV, lane: 0, d: 22.5 });
      addCoins(0, 14.2, 3, 1.2, 0.95);
      len = 25;
    } else {
      const L = shuffle([-1, 0, 1]);
      ops.push({ kind: lowV, lane: L[0], d: 2.5 });
      ops.push({ kind: airV, lane: L[1], d: 11.5 });
      ops.push({ kind: lowV, lane: L[2], d: 20.5 });
      ops.push({ kind: 'star', lane: L[0], d: 6.8, y: 1.05 });
      addCoins(L[1], 13.2, 3, 1.3, 0.95);
      len = 23;
    }
  } else {
    len = 3.2;
  }
  return { ops, len };
}

let nextPatternDist = 24;
function spawnUntilAhead() {
  let guard = 0;
  while (nextPatternDist <= G.dist + SPAWN_AHEAD && guard++ < 40) {
    const pat = genPattern();
    for (const op of pat.ops) spawnItem(op, nextPatternDist + op.d);
    const gapT = lerp(0.86, 0.5, difficulty()) * rand(0.86, 1.18);
    const gap = Math.max(4.5, G.speedBase * gapT);
    nextPatternDist += pat.len + gap;
  }
}

function clearItems() {
  for (let i = items.length - 1; i >= 0; i--) {
    releaseItem(items[i]);
    items.splice(i, 1);
  }
}

// swap the look of far-ahead obstacles when the stage (theme) changes
function rethemeItemsFar(idx) {
  const th = STAGES[idx];
  for (const it of items) {
    if (it.type !== 'obstacle' || it.dead || it.retire > 0) continue;
    const z = G.dist - it.distAt;
    if (z > -16) continue;
    const oldKind = it.kind;
    const isAir = (OBS_INFO[oldKind].bottom > 0);
    const nk = isAir ? th.air : th.low;
    if (nk === oldKind) continue;
    releaseItem(it);
    it.kind = nk;
    it.group = acquire(nk);
    const info = OBS_INFO[nk];
    it.hitW = info.hitW; it.top = info.top; it.bottom = info.bottom;
  }
}

function onCameraSwitch(is2d) {
  for (const it of items) {
    if (it.dead) continue;
    if (is2d) {
      if (it.type === 'collect') it.tx = 0;
      else if (it.lane !== 0 && it.retire === 0) it.retire = 0.0001;
    }
  }
  if (!is2d) decorRescatterFor25D();
}

function updateItems(dt) {
  const zs = G.zScale;
  const e = G.camT;
  const collectScale = lerp(1, 0.72, e);
  const obsDepth = lerp(1, 0.6, e);
  const archSpan = lerp(1, 0.5, e);
  for (let i = items.length - 1; i >= 0; i--) {
    const it = items[i];
    const z = G.dist - it.distAt;
    if (it.dead || z > 18) { releaseItem(it); items.splice(i, 1); continue; }
    it.t += dt;
    it.x = damp(it.x, it.tx, 12, dt);
    const g = it.group;
    if (it.retire > 0) {
      it.retire += dt;
      const k = 1 - it.retire / 0.22;
      if (k <= 0) { releaseItem(it); items.splice(i, 1); continue; }
      g.scale.setScalar(Math.max(0.01, k));
      g.position.set(it.x, -it.retire * 2.5, z * zs);
      continue;
    }
    if (it.type === 'collect') {
      const bob = Math.sin(it.t * 3 + it.phase) * 0.1;
      g.position.set(it.x, it.baseY + bob, z * zs);
      const inner = g.userData.inner;
      if (inner) {
        inner.rotation.y = e * Math.PI / 2;
        inner.rotation.z = (it.kind === 'coin' ? it.t * 3.2 : it.t * 1.5) + it.phase;
        inner.scale.setScalar(collectScale);
      }
    } else {
      g.position.set(it.x, it.kind === 'meteor' ? Math.sin(it.t * 2.2 + it.phase) * 0.08 : 0, z * zs);
      if (it.kind === 'arch') { g.rotation.y = e * Math.PI / 2; g.scale.set(archSpan, 1, 1); }
      else { g.scale.set(1, 1, obsDepth); }
    }
  }
}

function collideItems(dt, speed) {
  const px = G.px, py = G.py;
  const pTop = py + (G.sliding > 0 ? 0.5 : 1.25);
  const win = 0.82 + Math.abs(speed) * dt * 0.6;
  for (let i = items.length - 1; i >= 0; i--) {
    const it = items[i];
    if (it.dead || it.retire > 0) continue;
    const z = G.dist - it.distAt;
    if (z > win || z < -win) continue;
    const dx = Math.abs(px - it.x);
    if (it.type === 'collect') {
      const isCoin = it.kind === 'coin';
      const yc = py + 0.7;
      if (dx < (isCoin ? 1.15 : 1.3) && Math.abs(yc - it.baseY) < (isCoin ? 1.25 : 1.45)) {
        collectItem(it, i);
      }
    } else {
      if (dx < it.hitW && py < it.top - 0.05 && pTop > it.bottom + 0.02) {
        if (G.boostT > 0 || G.invuln > 0) smashItem(it, i);
        else hitItem(it, i);
      }
    }
  }
}
