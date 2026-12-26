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
// v8: metal PBR coins (shiny gold, catches the environment) + per-coin soft bloom halo
const coinSideMat = v8Mat(0xd98f00, { kind: 'metal' });
const coinFaceMat = new THREE.MeshStandardMaterial({ map: coinFaceTex, emissive: 0x3a2400, emissiveIntensity: 0.7, roughness: 0.32, metalness: 0.65, envMapIntensity: 0.5 });
v8PatchStd(coinFaceMat, { rim: 0.35, rimPower: 2.2 });
const coinHaloMat = new THREE.SpriteMaterial({ map: HALO_TEX, color: 0xffd45a, transparent: true, opacity: 0.42, depthWrite: false, blending: THREE.AdditiveBlending, fog: false });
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
// v8: warm gold PBR star with emissive glow (feeds the emissive bloom halo)
const starMatGold = new THREE.MeshStandardMaterial({ color: 0xffd23a, emissive: 0xffb300, emissiveIntensity: 0.55, roughness: 0.28, metalness: 0.7, envMapIntensity: 0.6 });
v8PatchStd(starMatGold, { rim: 0.45, rimPower: 2.0, trans: 0.15, transColor: 0xfff0a0 });
const starHaloMat = new THREE.SpriteMaterial({ map: HALO_TEX, color: 0xffe066, transparent: true, opacity: 0.72, depthWrite: false, blending: THREE.AdditiveBlending, fog: false });

// ---- obstacle materials / illustrated sprite obstacles (./assets)
const archMat = v8Mat(0xf2dcb0, { kind: 'wood' });

// sprite obstacle table: w = world width, bottom = height of the sprite's bottom edge above the ground
// (aspect = cropped texture width / height — keeps the collision box on the visible shape)
// v7: 공중 장애물(high)은 머리 높이 위로 띄워 "서서는 부딪히고, 슬라이드하면 확실히 지나감"이 보이게 했다.
const SPR_OBS = {
  ob_rock:        { w: 1.605, asp: 321 / 274, bottom: -0.050 },
  ob_boulder:     { w: 1.698, asp: 180 / 142, bottom: -0.094 },
  ob_stump:       { w: 1.774, asp: 231 / 157, bottom: -0.077 },
  ob_cactus:      { w: 1.043, asp: 194 / 266, bottom: -0.054 },
  ob_desert_rock: { w: 1.841, asp: 275 / 204, bottom: -0.067 },
  ob_meteor:      { w: 1.90, asp: 248 / 137, bottom: 1.280 },
  ob_firemeteor:  { w: 1.98, asp: 330 / 239, bottom: 1.260 }
};

const BUILDERS = {
  coin() {
    const g = new THREE.Group();
    const inner = new THREE.Group();
    const m = new THREE.Mesh(coinGeo, [coinSideMat, coinFaceMat, coinFaceMat]);
    m.rotation.x = Math.PI / 2;
    m.castShadow = true; m.receiveShadow = true;
    inner.add(m);
    const halo = new THREE.Sprite(coinHaloMat);
    halo.scale.set(1.75, 1.75, 1); halo.position.z = -0.12;
    g.add(halo);
    g.add(inner); g.userData.inner = inner;
    return g;
  },
  star() {
    const g = new THREE.Group();
    const inner = new THREE.Group();
    const sm = new THREE.Mesh(starGeoU, starMatGold);
    sm.castShadow = true;
    inner.add(sm);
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
    arc.position.set(0, 0.04, 0); arc.castShadow = true; arc.receiveShadow = true; g.add(arc);
    addMesh(g, GEO.sph, 0xe0c48e, -1.45, 0.16, 0, 0.32, 0.2, 0.34, { kind: 'stone' });
    addMesh(g, GEO.sph, 0xe0c48e, 1.45, 0.16, 0, 0.32, 0.2, 0.34, { kind: 'stone' });
    addMesh(g, GEO.sph, 0xffa53a, 0, 1.74, 0, 0.26, 0.26, 0.26, { basic: true });
    addMesh(g, GEO.sph, 0x8fe6ff, -0.7, 1.42, 0, 0.11, 0.16, 0.11, { basic: true });
    addMesh(g, GEO.sph, 0x8fe6ff, 0.7, 1.42, 0, 0.11, 0.16, 0.11, { basic: true });
    // v8 bloom: the gate arch's glowing lanterns bleed soft halos
    const g1 = v8GlowSprite(0xffb347, 1.9, 0.7); g1.position.set(0, 1.74, 0.1); g.add(g1);
    const g2 = v8GlowSprite(0x8fe6ff, 1.1, 0.55); g2.position.set(-0.7, 1.42, 0.1); g.add(g2);
    const g3 = v8GlowSprite(0x8fe6ff, 1.1, 0.55); g3.position.set(0.7, 1.42, 0.1); g.add(g3);
    return g;
  },
  // v7 전신 막기 장애물(block) — 바닥부터 머리 위(3m)까지 꽉 찬 돌기둥 벽. 레인을 옮겨 피한다.
  ob_wall() {
    const idx = clamp(G.stage | 0, 0, STAGES.length - 1);
    const P = STAGES[idx].pal;
    const g = new THREE.Group();
    addMesh(g, GEO.box, P.rock2, 0, 1.50, 0, 1.58, 3.00, 0.98, { kind: 'stone' });
    addMesh(g, GEO.box, P.rock, 0, 3.06, 0, 1.78, 0.36, 1.12, { kind: 'stone' });
    addMesh(g, GEO.box, P.rock, 0, 0.24, 0, 1.84, 0.48, 1.18, { kind: 'stone' });
    addMesh(g, GEO.box, P.rock2, 0, 1.55, 0.42, 0.5, 2.96, 0.24, { kind: 'stone' });
    const a = addMesh(g, GEO.dode, P.rock, 0.52, 2.25, 0.36, 0.50, 0.42, 0.38, { kind: 'rock' }); a.rotation.set(0.4, 0.8, 0.2);
    const b = addMesh(g, GEO.dode, P.rock, -0.54, 1.12, 0.40, 0.54, 0.44, 0.40, { kind: 'rock' }); b.rotation.set(0.2, 1.9, 0.3);
    const c = addMesh(g, GEO.dode, P.rock, 0.20, 0.86, 0.46, 0.36, 0.30, 0.30, { kind: 'rock' }); c.rotation.set(0.7, 0.3, 0.3);
    addMesh(g, GEO.octa, P.ring, 0, 3.40, 0, 0.34, 0.44, 0.34, { kind: 'crystal' });
    addMesh(g, GEO.octa, P.crystal, 0, 3.42, 0, 0.16, 0.26, 0.16, { basic: true });
    // v8: glowing crystal crown + crevice AO skirt at the base
    const halo = v8GlowSprite(P.crystal, 2.0, 0.62); halo.position.set(0, 3.42, 0.1); g.add(halo);
    const skirt = v8AddAO(g, 1.05, 0.55); skirt.position.y = 0.03; skirt.scale.set(2.1, 1.35, 1);
    return g;
  },
  // v7 엄마가 만들어 준 특수 쿠키 3종 — 스프라이트(쿠키 원반 + 엠블럼) + 반짝 글로우 링
  ck_speed() { return buildCookie('speed'); },
  ck_magnet() { return buildCookie('magnet'); },
  ck_shield() { return buildCookie('shield'); }
};
// v8.1: 조작 힌트(↑ 점프 · ↓ 슬라이드 · ↔ 피하기 뱃지 + 통과 구역)는 지상 첫 스테이지(STAGE 1 · 낮)와
// 우주 첫 스테이지(STAGE 5 · 우주)에서만 보여 준다. STAGE 2~4·6~13·별비 보너스에서는 숨김.
function hintStageOk(idx) { return idx === 0 || idx === 4; }
const OBS_INFO = {
  ob_rock:        { hitW: 0.74, top: 1.30, bottom: 0, role: 'low' },
  ob_boulder:     { hitW: 0.82, top: 1.15, bottom: 0, role: 'low' },
  ob_stump:       { hitW: 0.84, top: 1.05, bottom: 0, role: 'low' },
  ob_cactus:      { hitW: 0.62, top: 1.32, bottom: 0, role: 'low' },
  ob_desert_rock: { hitW: 0.84, top: 1.18, bottom: 0, role: 'low' },
  ob_meteor:      { hitW: 0.86, top: 2.34, bottom: 1.28, role: 'high' },
  ob_firemeteor:  { hitW: 0.84, top: 2.55, bottom: 1.26, role: 'high' },
  arch:           { hitW: 1.08, top: 1.78, bottom: 1.02, role: 'high' },
  ob_wall:        { hitW: 0.78, top: 3.30, bottom: 0, role: 'block' }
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
    // v8: invisible shape casts the soft directional sun shadow for this illustrated obstacle
    v8ShadowProxy(g, def.w * 0.78, h * 0.8, 0.9, 0, def.bottom + h * 0.5, 0);
    return g;
  };
}

// ---------------------------------------------------------------- v7 장애물 역할 힌트 (↑ 점프 · ↓ 슬라이드 · ↔ 피하기)
function drawCueArrow(g, cx, cy, dir, s, color) {
  g.save();
  g.strokeStyle = color; g.lineWidth = s * 0.26; g.lineCap = 'round'; g.lineJoin = 'round';
  if (dir === 'up' || dir === 'down') {
    const k = dir === 'up' ? -1 : 1;
    g.beginPath(); g.moveTo(cx, cy - k * s * 0.60); g.lineTo(cx, cy + k * s * 0.60); g.stroke();
    g.beginPath(); g.moveTo(cx - s * 0.46, cy + k * s * 0.16); g.lineTo(cx, cy + k * s * 0.64); g.lineTo(cx + s * 0.46, cy + k * s * 0.16); g.stroke();
  } else {
    g.beginPath(); g.moveTo(cx - s * 0.60, cy); g.lineTo(cx + s * 0.60, cy); g.stroke();
    g.beginPath(); g.moveTo(cx - s * 0.20, cy - s * 0.42); g.lineTo(cx - s * 0.64, cy); g.lineTo(cx - s * 0.20, cy + s * 0.42); g.stroke();
    g.beginPath(); g.moveTo(cx + s * 0.20, cy - s * 0.42); g.lineTo(cx + s * 0.64, cy); g.lineTo(cx + s * 0.20, cy + s * 0.42); g.stroke();
  }
  g.restore();
}
function makeCueTex(dir, label, c1, c2, fg, edge) {
  return makeCanvas(256, 104, (g, w, h) => {
    g.save();
    g.shadowColor = 'rgba(0,10,40,.45)'; g.shadowBlur = 10; g.shadowOffsetY = 4;
    g.beginPath(); g.roundRect(8, 8, w - 16, h - 16, (h - 16) / 2);
    const gr = g.createLinearGradient(0, 8, 0, h - 8);
    gr.addColorStop(0, c1); gr.addColorStop(1, c2);
    g.fillStyle = gr; g.fill();
    g.restore();
    g.lineWidth = 7; g.strokeStyle = edge;
    g.beginPath(); g.roundRect(8, 8, w - 16, h - 16, (h - 16) / 2); g.stroke();
    g.beginPath(); g.arc(58, h / 2, 34, 0, TAU); g.fillStyle = 'rgba(255,255,255,.94)'; g.fill();
    drawCueArrow(g, 58, h / 2, dir, 40, fg);
    g.font = '700 46px "Jua","Noto Sans KR",sans-serif';
    g.textAlign = 'center'; g.textBaseline = 'middle';
    g.lineWidth = 7; g.strokeStyle = 'rgba(255,255,255,.9)'; g.lineJoin = 'round';
    g.strokeText(label, 160, h / 2 + 2);
    g.fillStyle = fg; g.fillText(label, 160, h / 2 + 2);
  });
}
const CUE_TEX = {
  up:   makeCueTex('up',   '점프',   '#fff3a0', '#ffb31a', '#6a3800', '#ffffff'),
  down: makeCueTex('down', '슬라이드', '#d6fbff', '#2fb4f2', '#063a5c', '#ffffff'),
  side: makeCueTex('side', '피하기', '#f2e0ff', '#a56cff', '#351268', '#ffffff')
};
const PASSZONE_TEX = makeCanvas(256, 256, (g, w, h) => {
  const cx = w / 2, cy = h / 2;
  const gr = g.createRadialGradient(cx, cy, 10, cx, cy, w / 2);
  gr.addColorStop(0, 'rgba(190,250,255,.66)');
  gr.addColorStop(0.62, 'rgba(110,230,255,.40)');
  gr.addColorStop(1, 'rgba(110,230,255,0)');
  g.fillStyle = gr; g.beginPath(); g.roundRect(14, 14, w - 28, h - 28, 56); g.fill();
  g.setLineDash([22, 14]); g.lineWidth = 12; g.strokeStyle = 'rgba(240,255,255,.95)';
  g.beginPath(); g.roundRect(22, 22, w - 44, h - 44, 50); g.stroke();
  g.setLineDash([]);
  g.strokeStyle = 'rgba(255,255,255,.96)'; g.lineWidth = 20; g.lineCap = 'round'; g.lineJoin = 'round';
  for (const yy of [96, 140, 184]) {
    g.beginPath(); g.moveTo(cx - 46, yy - 18); g.lineTo(cx, yy + 16); g.lineTo(cx + 46, yy - 18); g.stroke();
  }
});
const cuePools = { up: [], down: [], side: [] };
function acquireCue(kind) {
  const p = cuePools[kind];
  let sp = p.pop();
  if (!sp) {
    sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: CUE_TEX[kind], transparent: true, depthWrite: false, depthTest: false, fog: false }));
    sp.renderOrder = 8;
    scene.add(sp);
  }
  sp.scale.set(1.10, 1.10 * 104 / 256, 1);
  sp.visible = true;
  return sp;
}
function releaseCue(sp) {
  if (!sp) return;
  sp.visible = false;
  const kind = sp.material.map === CUE_TEX.up ? 'up' : (sp.material.map === CUE_TEX.down ? 'down' : 'side');
  cuePools[kind].push(sp);
}
const zonePool = [];
const zoneGeo = new THREE.PlaneGeometry(1, 1);
function acquireZone() {
  let m = zonePool.pop();
  if (!m) {
    const mat = new THREE.MeshBasicMaterial({ map: PASSZONE_TEX, transparent: true, opacity: 0.92, depthWrite: false, fog: false });
    m = new THREE.Mesh(zoneGeo, mat);
    m.rotation.x = -Math.PI / 2;
    m.renderOrder = 2;
    scene.add(m);
  }
  m.visible = true;
  return m;
}
function releaseZone(m) {
  if (!m) return;
  m.visible = false;
  zonePool.push(m);
}

// ---------------------------------------------------------------- v7 엄마의 특수 쿠키 3종 — 스프라이트 텍스처
function makeCookieTex(type) {
  return makeCanvas(256, 256, (g, w, h) => {
    const cx = w / 2, cy = h / 2;
    const ringCol = type === 'speed' ? 'rgba(255,214,80,.95)' : type === 'magnet' ? 'rgba(255,120,160,.95)' : 'rgba(140,230,255,.95)';
    const gl = g.createRadialGradient(cx, cy, 70, cx, cy, 126);
    gl.addColorStop(0, type === 'speed' ? 'rgba(255,225,110,.60)' : type === 'magnet' ? 'rgba(255,140,175,.60)' : 'rgba(150,235,255,.60)');
    gl.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = gl; g.fillRect(0, 0, w, h);
    const dg = g.createRadialGradient(cx - 24, cy - 28, 8, cx, cy, 96);
    dg.addColorStop(0, '#ffe2a8'); dg.addColorStop(0.55, '#f2bd6e'); dg.addColorStop(1, '#c9883c');
    g.beginPath(); g.arc(cx, cy, 92, 0, TAU); g.fillStyle = dg; g.fill();
    g.lineWidth = 8; g.strokeStyle = '#8f5a22'; g.stroke();
    g.lineWidth = 4; g.strokeStyle = ringCol; g.beginPath(); g.arc(cx, cy, 97, 0, TAU); g.stroke();
    const chips = [[-52, -46, 10], [-2, -66, 9], [48, -52, 11], [66, -6, 9], [54, 46, 10], [10, 64, 9], [-44, 52, 10], [-66, 4, 9]];
    for (const c of chips) {
      g.save(); g.translate(cx + c[0], cy + c[1]); g.rotate(c[0] * 0.03);
      g.fillStyle = '#5b3418'; g.beginPath(); g.ellipse(0, 0, c[2] * 1.15, c[2], 0, 0, TAU); g.fill();
      g.fillStyle = 'rgba(170,110,60,.55)'; g.beginPath(); g.ellipse(-c[2] * 0.3, -c[2] * 0.3, c[2] * 0.4, c[2] * 0.3, 0, 0, TAU); g.fill();
      g.restore();
    }
    g.beginPath(); g.arc(cx, cy, 44, 0, TAU);
    g.fillStyle = type === 'speed' ? '#fff3c4' : type === 'magnet' ? '#ffe6ee' : '#e6faff'; g.fill();
    g.lineWidth = 5; g.strokeStyle = '#8f5a22'; g.stroke();
    if (type === 'speed') {
      const bolt = [[8, -34], [-20, 5], [-2, 5], [-8, 34], [22, -7], [4, -7]];
      g.beginPath(); bolt.forEach((p, i) => i ? g.lineTo(cx + p[0], cy + p[1]) : g.moveTo(cx + p[0], cy + p[1])); g.closePath();
      g.fillStyle = '#ff9f1a'; g.fill(); g.lineWidth = 5; g.strokeStyle = '#8a4b00'; g.lineJoin = 'round'; g.stroke();
    } else if (type === 'magnet') {
      g.save(); g.translate(cx, cy + 2);
      g.lineWidth = 14; g.lineCap = 'butt';
      g.strokeStyle = '#e83b5c';
      g.beginPath(); g.arc(0, 0, 21, Math.PI, 0, false); g.stroke();
      g.beginPath(); g.moveTo(-21, 0); g.lineTo(-21, 18); g.stroke();
      g.beginPath(); g.moveTo(21, 0); g.lineTo(21, 18); g.stroke();
      g.strokeStyle = '#d9e6f2';
      g.beginPath(); g.moveTo(-21, 17); g.lineTo(-21, 28); g.stroke();
      g.beginPath(); g.moveTo(21, 17); g.lineTo(21, 28); g.stroke();
      g.lineWidth = 3; g.strokeStyle = '#8a1c34';
      g.beginPath(); g.arc(0, 0, 29, Math.PI, 0, false); g.stroke();
      g.restore();
    } else {
      g.save(); g.translate(cx, cy);
      g.beginPath();
      g.moveTo(0, -30); g.quadraticCurveTo(22, -24, 30, -22);
      g.quadraticCurveTo(30, 14, 0, 32);
      g.quadraticCurveTo(-30, 14, -30, -22);
      g.quadraticCurveTo(-22, -24, 0, -30);
      g.closePath();
      const sg = g.createLinearGradient(0, -30, 0, 32); sg.addColorStop(0, '#bfeaff'); sg.addColorStop(1, '#3f9be8');
      g.fillStyle = sg; g.fill(); g.lineWidth = 5; g.strokeStyle = '#1c5aa8'; g.stroke();
      g.strokeStyle = '#ffffff'; g.lineWidth = 6; g.lineCap = 'round'; g.lineJoin = 'round';
      g.beginPath(); g.moveTo(-12, 2); g.lineTo(-2, 12); g.lineTo(14, -8); g.stroke();
      g.restore();
    }
  });
}
const COOKIE_TEX = { speed: makeCookieTex('speed'), magnet: makeCookieTex('magnet'), shield: makeCookieTex('shield') };
function buildCookie(type) {
  const g = new THREE.Group();
  const inner = new THREE.Group();
  const haloMat = new THREE.SpriteMaterial({ map: HALO_TEX, color: type === 'speed' ? 0xffd45a : type === 'magnet' ? 0xff7fa8 : 0x8fe6ff, transparent: true, opacity: 0.62, depthWrite: false, blending: THREE.AdditiveBlending, fog: false });
  const halo = new THREE.Sprite(haloMat);
  halo.scale.set(2.9, 2.9, 1); halo.position.z = -0.15;
  inner.add(halo);
  const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: COOKIE_TEX[type], transparent: true, alphaTest: 0.03, fog: false }));
  sp.scale.set(1.42, 1.42, 1);
  inner.add(sp);
  g.add(inner);
  g.userData.inner = inner;
  g.userData.halo = halo;
  return g;
}

const items = [];
const pools = { coin: [], star: [], heart: [], arch: [], ck_speed: [], ck_magnet: [], ck_shield: [], ob_wall: [] };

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
  if (it.shadow) { releaseShadow(it.shadow); it.shadow = null; }
  if (it.cue) { releaseCue(it.cue); it.cue = null; }
  if (it.zone) { releaseZone(it.zone); it.zone = null; }
}
function spawnItem(op, distAt) {
  const kind = op.kind;
  const isCookie = kind.indexOf('ck_') === 0;
  const isCollect = (kind === 'coin' || kind === 'star' || kind === 'heart' || isCookie);
  const lane = op.lane || 0;
  const it = {
    kind, type: isCollect ? 'collect' : 'obstacle', lane, role: 'collect',
    distAt, x: LANES[lane + 1], tx: LANES[lane + 1],
    baseY: op.y || 0, dead: false, retire: 0, t: rand(0, 4), phase: rand(0, TAU),
    hitW: 1, top: 1, bottom: 0, group: null, shadow: null, cue: null, zone: null, cueY: 0,
    grace: 0, grazed: false, magP: 0
  };
  if (isCollect) {
    it.hitW = kind === 'coin' ? 1.15 : ((kind === 'heart' || isCookie) ? 1.35 : 1.3);
  } else {
    const info = OBS_INFO[kind] || OBS_INFO.ob_rock;
    it.hitW = info.hitW; it.top = info.top; it.bottom = info.bottom; it.role = info.role || 'low';
  }
  it.group = acquire(kind);
  it.shadow = acquireShadow();
  if (it.type === 'obstacle') {
    // v7 점프/슬라이드/피하기 시각 힌트: 화살표 뱃지 + 공중 장애물 바닥 통과 구역 표시
    if (it.role === 'low') {
      it.cue = acquireCue('up'); it.cueY = (OBS_INFO[kind] ? OBS_INFO[kind].top : 1.3) + 0.42;
    } else if (it.role === 'high') {
      it.cue = acquireCue('down');
      it.cueY = Math.max(0.62, Math.min(0.98, it.bottom - 0.42));
      it.zone = acquireZone();
    } else if (it.role === 'block') {
      it.cue = acquireCue('side'); it.cueY = 3.95;
    }
    // v8.1: 힌트는 STAGE 1(낮) · STAGE 5(우주)에서만 — 스폰 첫 프레임부터 규칙에 맞춰 숨긴다
    const showHints = hintStageOk(G.stage | 0);
    if (it.cue) it.cue.visible = showHints;
    if (it.zone) it.zone.visible = showHints;
  }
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
    ['block1', is2d ? 0 : 0.8 + diff * 1.4],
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
  } else if (choice === 'block1') {
    // v7 전신 막기 장애물: 한 레인을 통째로 막고, 다른 레인에 코인 줄기로 안전한 길을 보여 준다
    const l = pick([-1, 0, 1]);
    ops.push({ kind: 'ob_wall', lane: l, d: 2.8 });
    const free = pick([-1, 0, 1].filter(x => x !== l));
    addCoins(free, 1.2, 4, 1.6, 0.95);
    len = 6.6;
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

// ---------------------------------------------------------------- v7 엄마가 만들어 준 특수 쿠키 3종
// 스테이지(1~13, 보너스 제외)마다 랜덤하게 2개 — 서로 종류가 겹치지 않게 뽑아 안전한 레인에 놓는다.
// ⚡ 스피드(4.5초 속도↑·장애물 돌파) · 🧲 자석(7.0초 별·하트 끌어당김) · 🛡️ 방패(충돌 1회 방어)
const COOKIE_TYPES = ['speed', 'magnet', 'shield'];
const COOKIE_KIND = { speed: 'ck_speed', magnet: 'ck_magnet', shield: 'ck_shield' };
const COOKIE_FOR_KIND = { ck_speed: 'speed', ck_magnet: 'magnet', ck_shield: 'shield' };
const COOKIE_DUR = { speed: 4.5, magnet: 7.0 };
let cookiePlan = [];
let cookieSpawned = 0, cookiePicked = 0;
function isCookieKind(k) { return k === 'ck_speed' || k === 'ck_magnet' || k === 'ck_shield'; }
function clearCookieItems() {
  for (let i = items.length - 1; i >= 0; i--) {
    if (isCookieKind(items[i].kind)) { releaseItem(items[i]); items.splice(i, 1); }
  }
}
function resetCookieSpawn() {
  cookiePlan = []; cookieSpawned = 0; cookiePicked = 0;
  clearCookieItems();
}
function planStageCookies(idx, stageStart, len) {
  cookiePlan = [];
  if (G.bonus && G.bonus.active) return;
  const types = shuffle(COOKIE_TYPES.slice()).slice(0, 2);
  const f1 = rand(0.24, 0.36), f2 = rand(0.58, 0.74);
  cookiePlan.push({ dist: stageStart + len * f1, kind: types[0], done: false });
  cookiePlan.push({ dist: stageStart + len * f2, kind: types[1], done: false });
}
function cookieSpotClear(lane, d) {
  const is2d = G.camTarget === 1;
  const myLane = is2d ? 0 : lane;
  for (const it of items) {
    if (it.dead || it.retire > 0) continue;
    const itLane = is2d ? 0 : it.lane;
    if (itLane !== myLane) continue;
    const dz = Math.abs(it.distAt - d);
    if (it.type === 'obstacle') {
      if (dz < 3.8) return false;
    } else if (dz < 1.9) {
      return false;
    }
  }
  return true;
}
function updateCookieSpawn() {
  if (G.state !== 'playing' || G.bonus.active) return;
  const horizon = G.dist + SPAWN_AHEAD - 6;
  for (const c of cookiePlan) {
    if (c.done || c.dist > horizon) continue;
    const lanes = G.camTarget === 1 ? [0] : shuffle([-1, 0, 1]);
    let spot = null;
    for (let off = -8; off <= 8 && !spot; off += 2) {
      const d = c.dist + off;
      if (d < G.dist + 16) continue;
      for (const lane of lanes) {
        if (cookieSpotClear(lane, d)) { spot = { lane, d }; break; }
      }
    }
    if (!spot) {
      const lane = G.camTarget === 1 ? 0 : randi(-1, 1);
      spot = { lane, d: Math.max(c.dist, G.dist + 18) };
    }
    spawnItem({ kind: COOKIE_KIND[c.kind], lane: spot.lane, d: 0, y: 1.0 }, spot.d);
    c.done = true;
    cookieSpawned++;
  }
}

// swap the look of far-ahead obstacles when the stage (theme) changes
function rethemeItemsFar(idx) {
  const th = STAGES[idx];
  for (const it of items) {
    if (it.type !== 'obstacle' || it.dead || it.retire > 0) continue;
    if (it.role === 'block') continue;   // v7 막기 벽은 레인 이동 전용 — 모양 유지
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
  for (let i = items.length - 1; i >= 0; i--) {
    const it = items[i];
    if (it.dead) continue;
    if (is2d) {
      if (it.type === 'collect') it.tx = 0;
      else if ((it.lane !== 0 || it.role === 'block') && it.retire === 0) it.retire = 0.0001;
    }
  }
  if (!is2d) decorRescatterFor25D();
}

// v7 장애물 역할별 접지 그림자 — 높이에 따라 크기·농도가 변한다(점프하면 작고 옅게 → 체공 높이가 한눈에)
function updateItemShadow(it, z, zs) {
  const m = it.shadow;
  if (!m) return;
  const fade = clamp(1 - (it.distAt - G.dist - 50) / 90, 0.25, 1);
  if (it.type === 'collect') {
    const isCk = isCookieKind(it.kind);
    const w = (isCk ? 1.15 : (it.kind === 'heart' ? 1.0 : 0.85));
    placeShadow(m, it.x, z * zs, w, w * 0.85, 0.30 * fade);
  } else {
    const zz = z * zs;
    if (it.bottom > 0) {
      // 공중 장애물: 바닥에서 멀수록 크고 옅은 그림자 — "내 아래로 지나간다"
      const lift = it.bottom + 0.8;
      const w = it.hitW * (2.0 + lift * 0.35);
      placeShadow(m, it.x, zz, w, w * 0.82, 0.27 * fade);
    } else if (it.role === 'block') {
      placeShadow(m, it.x, zz, 2.05, 1.35, 0.56 * fade);
    } else {
      // 낮은 장애물: 바닥에 딱 붙은 진한 그림자
      const w = it.hitW * 1.55;
      placeShadow(m, it.x, zz, w, w * 0.8, 0.50 * fade);
    }
  }
}

function updateItems(dt) {
  const zs = G.zScale;
  const e = G.camT;
  const collectScale = lerp(1, 0.72, e);
  const obsDepth = lerp(1, 0.6, e);
  const archSpan = lerp(1, 0.5, e);
  const magOn = G.state === 'playing' && G.buffs && G.buffs.magnet > 0;
  const hintsOn = hintStageOk(G.stage | 0);
  for (let i = items.length - 1; i >= 0; i--) {
    const it = items[i];
    let z = G.dist - it.distAt;
    if (it.dead || z > 18) { releaseItem(it); items.splice(i, 1); continue; }
    it.t += dt;
    // v7 자석 쿠키: 주변 모든 레인의 별·하트·코인을 뱀돌이 쪽으로 쭉 끌어당긴다
    if (magOn && it.type === 'collect' && !isCookieKind(it.kind)) {
      const ahead = it.distAt - G.dist;
      if (ahead > 0.4 && ahead < 17) {
        it.distAt -= 25 * dt;
        it.magP = Math.min(1, (it.magP || 0) + dt * 6);
        z = G.dist - it.distAt;
      }
    }
    const mp = it.magP || 0;
    const txGoal = (mp > 0 && it.type === 'collect') ? G.px : it.tx;
    it.x = damp(it.x, txGoal, mp > 0 ? 14 : 12, dt);
    const g = it.group;
    if (it.retire > 0) {
      it.retire += dt;
      const k = 1 - it.retire / 0.22;
      if (k <= 0) { releaseItem(it); items.splice(i, 1); continue; }
      g.scale.setScalar(Math.max(0.01, k));
      g.position.set(it.x, -it.retire * 2.5, z * zs);
      if (it.shadow) it.shadow.visible = false;
      if (it.cue) it.cue.visible = false;
      if (it.zone) it.zone.visible = false;
      continue;
    }
    const zz = z * zs;
    if (it.type === 'collect') {
      const inner = g.userData.inner;
      if (it.kind === 'heart') {
        // 통통 튀며 빙글빙글 부유하는 회복 하트 — 낮게 떠서 점프 없이도 먹힌다
        const hop = Math.abs(Math.sin(it.t * 4.2 + it.phase)) * 0.22;
        g.position.set(it.x, it.baseY + hop, zz);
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
      } else if (isCookieKind(it.kind)) {
        // v7 엄마의 쿠키: 통통 튀며 반짝 — halo가 메아리치듯 숨쉰다
        const hop = Math.sin(it.t * 3.6 + it.phase) * 0.16;
        const py2 = lerp(it.baseY + hop, G.py + 0.9, smooth(mp));
        g.position.set(it.x, py2, zz);
        if (inner) {
          const pulse = 1 + Math.sin(it.t * 5.4 + it.phase) * 0.07;
          inner.scale.setScalar(collectScale * pulse * 1.06);
          inner.rotation.y = e * Math.PI / 2;
          const halo = g.userData.halo;
          if (halo) {
            const hs = 2.9 + Math.sin(it.t * 4.8 + it.phase) * 0.4;
            halo.scale.set(hs, hs, 1);
            halo.material.opacity = 0.55 + Math.sin(it.t * 5.6 + it.phase) * 0.22;
          }
        }
      } else {
        const bob = Math.sin(it.t * 3 + it.phase) * 0.1;
        const by = lerp(it.baseY + bob, G.py + 0.9, smooth(mp));
        g.position.set(it.x, by, zz);
        if (inner) {
          inner.rotation.y = e * Math.PI / 2;
          inner.rotation.z = (it.kind === 'coin' ? it.t * 3.2 : it.t * 1.5) + it.phase;
          inner.scale.setScalar(collectScale * (1 + 0.12 * mp));
        }
      }
    } else {
      g.position.set(it.x, it.bottom > 0 ? Math.sin(it.t * 2.2 + it.phase) * 0.08 : 0, zz);
      if (it.kind === 'arch') { g.rotation.y = e * Math.PI / 2; g.scale.set(archSpan, 1, 1); }
      else if (it.kind === 'ob_wall') { g.scale.set(lerp(1, 1.25, e), 1, obsDepth); }
      else { g.scale.set(1, 1, obsDepth); }
      if (it.cue) {
        const bob = Math.sin(it.t * 3.6 + it.phase) * 0.07;
        it.cue.position.set(it.x, it.cueY + bob, zz + 0.15);
        it.cue.visible = hintsOn;
      }
      if (it.zone) {
        it.zone.position.set(it.x, 0.048, zz);
        const zs2 = 1.75 + Math.sin(it.t * 4.2 + it.phase) * 0.08;
        it.zone.scale.set(zs2, zs2 * 1.15, 1);
        it.zone.visible = hintsOn;
      }
    }
    updateItemShadow(it, z, zs);
  }
}

// v7 충돌 유예: 겹침이 HIT_GRACE_SEC 연속으로 이어질 때만 피격. 그 안에 레인/점프/슬라이드로 빠져나가면 무피격!
const HIT_GRACE_SEC = 0.11;
let lastNearMissT = -9;
function nearMiss(it) {
  if (G.state !== 'playing') return;
  G.nearMisses = (G.nearMisses || 0) + 1;
  if (G.time - lastNearMissT < 0.9) return;
  lastNearMissT = G.time;
  const gz = (G.dist - it.distAt) * G.zScale;
  burst(G.px, G.py + 1.0, 0.3, 0x9fe8ff, 5, 2.8, 0.08);
  floaty(G.px, G.py + 2.4, gz, '아슬아슬!', 'blue');
  SFX.tick();
  if (snake && snake.bounce) snake.bounce(2.2);
}

function collideItems(dt, speed) {
  const px = G.px, py = G.py;
  const sliding = G.sliding > 0;
  // v7 플레이어 히트박스(시각 높이보다 너그럽게): 서 있으면 머리 끝(2.5m)보다 0.4m 아래까지,
  // 슬라이드하면 납작해진 몸통(0.78m)만 본다.
  const pTop = py + (sliding ? 0.78 : 2.10);
  const win = 0.82 + Math.abs(speed) * dt * 0.6;
  for (let i = items.length - 1; i >= 0; i--) {
    const it = items[i];
    if (it.dead || it.retire > 0) continue;
    const z = G.dist - it.distAt;
    if (z > win || z < -win) continue;
    const dx = Math.abs(px - it.x);
    if (it.type === 'collect') {
      const isCoin = it.kind === 'coin';
      const isCk = isCookieKind(it.kind);
      const yc = py + 0.7;
      const mp = it.magP || 0;
      // 하트·쿠키는 조금 더 너그러운 판정(낮게 떠 있어 점프 없이도 획득)
      const rx = (isCk ? 1.5 : (it.kind === 'heart' ? 1.35 : (isCoin ? 1.15 : 1.3))) + 0.6 * mp;
      const ry = (isCk ? 1.6 : (it.kind === 'heart' ? 1.5 : (isCoin ? 1.25 : 1.45))) + 3.0 * mp;
      if (dx < rx && Math.abs(yc - it.baseY) < ry) {
        collectItem(it, i);
      }
    } else {
      // v7 히트박스 정비: 머리 끝·장식 여백을 빼고 시각 크기보다 살짝 너그럽게
      const hit = dx < it.hitW * 0.88 && py < it.top - 0.08 && pTop > it.bottom + 0.08;
      if (hit) {
        if (G.boostT > 0 || G.invuln > 0 || (G.buffs && G.buffs.speed > 0)) {
          smashItem(it, i);
        } else {
          it.grace = (it.grace || 0) + dt;
          if (it.grace >= HIT_GRACE_SEC) hitItem(it, i);   // 방패가 있으면 hitItem 이 막아 준다
        }
      } else {
        if ((it.grace || 0) > 0 && !it.grazed) { it.grazed = true; nearMiss(it); }
        it.grace = Math.max(0, (it.grace || 0) - dt * 2.5);
      }
    }
  }
}
