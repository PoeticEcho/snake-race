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

// ---- obstacle materials / illustrated sprite obstacles (./assets)
const archMat = new THREE.MeshLambertMaterial({ color: 0xf2dcb0 });

// sprite obstacle table: w = world width, bottom = height of the sprite's bottom edge above the ground
// (aspect = cropped texture width / height — keeps the collision box on the visible shape)
const SPR_OBS = {
  ob_rock:        { w: 1.605, asp: 321 / 274, bottom: -0.050 },
  ob_boulder:     { w: 1.698, asp: 180 / 142, bottom: -0.094 },
  ob_stump:       { w: 1.774, asp: 231 / 157, bottom: -0.077 },
  ob_cactus:      { w: 1.043, asp: 194 / 266, bottom: -0.054 },
  ob_desert_rock: { w: 1.841, asp: 275 / 204, bottom: -0.067 },
  ob_meteor:      { w: 2.157, asp: 248 / 137, bottom: 0.953 },
  ob_firemeteor:  { w: 2.272, asp: 330 / 239, bottom: 0.951 }
};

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
  heart() {
    // 회복 하트: HUD 하트 스프라이트 + 은은한 글로우 링 (통통 튀며 회전·부유)
    const g = new THREE.Group();
    const inner = new THREE.Group();
    const halo = new THREE.Sprite(new THREE.SpriteMaterial({ map: HALO_TEX, color: 0xff5f86, transparent: true, opacity: 0.55, depthWrite: false, blending: THREE.AdditiveBlending, fog: false }));
    halo.scale.set(2.6, 2.6, 1);
    halo.position.z = -0.18;
    inner.add(halo);
    const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: loadTex('hud_heart_red.webp'), transparent: true, alphaTest: 0.04, fog: true }));
    sp.scale.set(1.22, 1.13, 1);
    inner.add(sp);
    g.add(inner);
    g.userData.inner = inner;
    g.userData.heartSprite = sp;
    g.userData.halo = halo;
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
  }
};
for (const k in SPR_OBS) {
  const def = SPR_OBS[k];
  BUILDERS[k] = function () {
    const g = new THREE.Group();
    const h = def.w / def.asp;
    const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: loadTex(k + '.webp'), transparent: true, alphaTest: 0.04, fog: true }));
    sp.scale.set(def.w, h, 1);
    sp.position.set(0, def.bottom + h / 2, 0);
    g.add(sp);
    return g;
  };
}
const OBS_INFO = {
  ob_rock:        { hitW: 0.82, top: 1.30, bottom: 0 },
  ob_boulder:     { hitW: 0.90, top: 1.15, bottom: 0 },
  ob_stump:       { hitW: 0.95, top: 1.05, bottom: 0 },
  ob_cactus:      { hitW: 0.70, top: 1.32, bottom: 0 },
  ob_desert_rock: { hitW: 0.93, top: 1.18, bottom: 0 },
  ob_meteor:      { hitW: 1.00, top: 2.08, bottom: 1.04 },
  ob_firemeteor:  { hitW: 0.95, top: 2.49, bottom: 1.02 },
  arch:           { hitW: 1.08, top: 1.78, bottom: 1.02 }
};

const items = [];
const pools = { coin: [], star: [], heart: [], arch: [] };

function acquire(kind) {
  const p = pools[kind] || (pools[kind] = []);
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
  const isCollect = (kind === 'coin' || kind === 'star' || kind === 'heart');
  const lane = op.lane || 0;
  const it = {
    kind, type: isCollect ? 'collect' : 'obstacle', lane,
    distAt, x: LANES[lane + 1], tx: LANES[lane + 1],
    baseY: op.y || 0, dead: false, retire: 0, t: rand(0, 4), phase: rand(0, TAU),
    hitW: 1, top: 1, bottom: 0, group: null
  };
  if (isCollect) {
    it.hitW = kind === 'coin' ? 1.15 : (kind === 'heart' ? 1.35 : 1.3);
  } else {
    const info = OBS_INFO[kind] || OBS_INFO.ob_rock;
    it.hitW = info.hitW; it.top = info.top; it.bottom = info.bottom;
  }
  it.group = acquire(kind);
  items.push(it);
}

// ---------------------------------------------------------------- pattern generator
function difficulty() {
  const prog = clamp((G.dist - G.stageStart) / stageLen(G.stage), 0, 1);
  return clamp((G.stage + prog) / (STAGES.length - 1), 0, 1);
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
  const lowV = pick(th.low), airV = pick(th.air);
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

// ---------------------------------------------------------------- v6 무지개 별비 (보너스 구간 수집물 샤워)
// 보너스 타임 동안에는 장애물 없이 3레인에 황금 별과 코인이 쏟아진다. 2D(옆에서)에서는 가운데 레인 하나로.
let bonusNextDist = 0;
function resetBonusSpawn() { bonusNextDist = 0; }
function spawnBonusPattern(distAt) {
  const is2d = (G.camTarget === 1);
  const lanes = is2d ? [0] : [-1, 0, 1];
  const r = Math.random();
  if (r < 0.34) {
    // 코인 물결: 레인마다 살짝 어긋난 사인 곡선
    const n = 5, step = 2.1;
    for (const ln of lanes) {
      for (let i = 0; i < n; i++) {
        const y = 0.95 + Math.sin((i + ln) * 0.9) * 0.14;
        spawnItem({ kind: 'coin', lane: ln, d: 0, y }, distAt + Math.abs(ln) * 0.75 + i * step);
      }
    }
    return n * step + 1.8;
  }
  if (r < 0.62) {
    // 별 하나 + 다른 레인에도 별이 톡 + 이어지는 코인 줄기
    const ln = pick(lanes);
    spawnItem({ kind: 'star', lane: ln, d: 0, y: 1.05 }, distAt + 2.2);
    if (!is2d) {
      for (const l2 of lanes) if (l2 !== ln) spawnItem({ kind: 'star', lane: l2, d: 0, y: 1.05 }, distAt + 5.4);
    }
    for (let i = 0; i < 4; i++) spawnItem({ kind: 'coin', lane: ln, d: 0, y: 0.95 }, distAt + 8.6 + i * 1.5);
    return 15.5;
  }
  if (r < 0.86) {
    // 별이 별자리처럼 줄지어
    const ln = pick(lanes);
    const n = 4;
    for (let i = 0; i < n; i++) {
      const l = is2d ? 0 : clamp(ln + pick([-1, 0, 1]), -1, 1);
      spawnItem({ kind: 'star', lane: l, d: 0, y: 1.05 }, distAt + 1.8 + i * 2.0);
    }
    return n * 2.0 + 2.4;
  }
  // 황금 코인 아치 (점프 없이도 닿는 낮은 높이)
  const ln = pick(lanes);
  const ys = [0.95, 1.15, 1.30, 1.15, 0.95];
  for (let i = 0; i < 5; i++) spawnItem({ kind: 'coin', lane: ln, d: 0, y: ys[i] }, distAt + i * 1.25);
  if (!is2d) spawnItem({ kind: 'star', lane: ln, d: 0, y: 1.05 }, distAt + 6.9);
  return 10.2;
}
function spawnBonusUntilAhead() {
  if (!bonusNextDist) bonusNextDist = G.dist + 8;
  const horizon = G.dist + 82;   // 별비 구간은 앞쪽을 조금 짧게 봐서 수집물이 과하게 쌓이지 않게 한다
  let guard = 0;
  while (bonusNextDist <= horizon && guard++ < 30) {
    const len = spawnBonusPattern(bonusNextDist);
    bonusNextDist += len + rand(0.8, 1.8);
  }
}

// ---------------------------------------------------------------- 회복 하트 (천천히 가기 · 하트 1개일 때만)
// 이지모드에서 생명이 1개로 남으면 현재 스테이지당 딱 한 번, 장애물 없는 안전한 레인에
// 낮게 떠 있는 회복 하트를 선물한다. 시간 쿨타임 없음 — 스테이지가 바뀌면 다시 1회 기회.
const HEART_SPAWN = {
  aheadMin: 30, aheadMax: 120, step: 3,   // 미리 보이는 거리(장애물 밀집 구간은 넓게 피해 탐색)
  safeGap: 4.6,                          // 같은 레인 장애물과 최소 간격
  baseY: 1.0                             // 낮게 떠서 점프 없이도 획득
};
let stageHeartSpawned = false;   // 이번 스테이지에서 회복 하트를 이미 줬는지 (스테이지당 최대 1개)
let heartSpawned = 0;            // 누적 스폰 횟수
let heartPicked = 0;             // 누적 획득 횟수

function heartItemEligible() {
  return G.mode === 'slow' && G.hearts === 1 && !G.bonus.active;
}
function clearHeartItems() {
  for (let i = items.length - 1; i >= 0; i--) {
    if (items[i].kind === 'heart') { releaseItem(items[i]); items.splice(i, 1); }
  }
}
function resetHeartSpawn() {
  stageHeartSpawned = false; heartSpawned = 0; heartPicked = 0;
  clearHeartItems();
}
function resetStageHeartSpawn() {
  stageHeartSpawned = false;
}
function heartSpotClear(lane, d, avoidCollect) {
  const is2d = G.camTarget === 1;
  const myLane = is2d ? 0 : lane;
  for (const it of items) {
    if (it.dead || it.retire > 0) continue;
    const dz = Math.abs(it.distAt - d);
    if (it.kind === 'heart') { if (dz < 10) return false; continue; }
    const itLane = is2d ? 0 : it.lane;
    if (itLane !== myLane) continue;
    if (it.type === 'obstacle') {
      const air = it.bottom > 0;
      if (dz < HEART_SPAWN.safeGap + (air ? 1.8 : 0.8)) return false;
    } else if (avoidCollect && dz < 1.6) {
      return false;   // 가능하면 코인·별과 겹쳐 보이지 않는 자리를 고른다
    }
  }
  return true;
}
function findHeartSpot() {
  const lanes = G.camTarget === 1 ? [0] : shuffle([-1, 0, 1]);
  // 1차: 장애물도 없고 코인·별과도 겹치지 않는 자리 → 2차: 장애물만 피한 자리
  for (let pass = 0; pass < 2; pass++) {
    const avoidCollect = pass === 0;
    for (let off = HEART_SPAWN.aheadMin; off <= HEART_SPAWN.aheadMax; off += HEART_SPAWN.step) {
      const d = G.dist + off;
      for (const lane of lanes) if (heartSpotClear(lane, d, avoidCollect)) return { lane, d };
    }
  }
  return null;
}
function trySpawnHeart() {
  if (G.state !== 'playing' || !heartItemEligible()) return false;
  for (const it of items) if (it.kind === 'heart' && !it.dead) return false;   // 이미 떠 있으면 중복 스폰 금지
  const spot = findHeartSpot();
  if (!spot) return false;
  spawnItem({ kind: 'heart', lane: spot.lane, d: 0, y: HEART_SPAWN.baseY }, spot.d);
  heartSpawned++;
  showToast('생명 하트가 나타났어요! ♥', 'small', 1200);
  return true;
}
function updateHeartSpawn() {
  if (!heartItemEligible()) { clearHeartItems(); return; }   // 용감한 모드·하트 2개 이상이면 등장하지 않음
  if (stageHeartSpawned) return;                              // 이번 스테이지는 이미 1개 줬음
  if (trySpawnHeart()) stageHeartSpawned = true;
}

// swap the look of far-ahead obstacles when the stage (theme) changes
function rethemeItemsFar(idx) {
  const th = STAGES[idx];
  for (const it of items) {
    if (it.type !== 'obstacle' || it.dead || it.retire > 0) continue;
    const z = G.dist - it.distAt;
    if (z > -16) continue;
    const oldKind = it.kind;
    const isAir = (it.bottom > 0);
    const nk = isAir ? pick(th.air) : pick(th.low);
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
      const inner = g.userData.inner;
      if (it.kind === 'heart') {
        // 통통 튀며 빙글빙글 부유하는 회복 하트 — 낮게 떠서 점프 없이도 먹힌다
        const hop = Math.abs(Math.sin(it.t * 4.2 + it.phase)) * 0.22;
        g.position.set(it.x, it.baseY + hop, z * zs);
        if (inner) {
          const pulse = 1 + Math.sin(it.t * 6.2 + it.phase) * 0.08;
          inner.scale.setScalar(collectScale * pulse * 1.08);
          inner.rotation.y = e * Math.PI / 2;
          const sway = Math.sin(it.t * 3.4 + it.phase) * 0.26;
          if (g.userData.heartSprite) g.userData.heartSprite.material.rotation = sway;
          const halo = g.userData.halo;
          if (halo) {
            const hs = 2.5 + Math.sin(it.t * 4.4 + it.phase) * 0.35;
            halo.scale.set(hs, hs, 1);
            halo.material.opacity = 0.5 + Math.sin(it.t * 5.0 + it.phase) * 0.22;
          }
        }
      } else {
        const bob = Math.sin(it.t * 3 + it.phase) * 0.1;
        g.position.set(it.x, it.baseY + bob, z * zs);
        if (inner) {
          inner.rotation.y = e * Math.PI / 2;
          inner.rotation.z = (it.kind === 'coin' ? it.t * 3.2 : it.t * 1.5) + it.phase;
          inner.scale.setScalar(collectScale);
        }
      }
    } else {
      g.position.set(it.x, it.bottom > 0 ? Math.sin(it.t * 2.2 + it.phase) * 0.08 : 0, z * zs);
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
      // 하트는 조금 더 너그러운 판정(낮게 떠 있어 점프 없이도 획득)
      const rx = it.kind === 'heart' ? 1.35 : (isCoin ? 1.15 : 1.3);
      const ry = it.kind === 'heart' ? 1.5 : (isCoin ? 1.25 : 1.45);
      if (dx < rx && Math.abs(yc - it.baseY) < ry) {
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
