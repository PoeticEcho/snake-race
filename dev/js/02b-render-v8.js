// ================================================================ v8 cinematic rendering kit
// 12 procedural upgrades (no external textures / HDR):
//  1 procedural albedo grain & stains (road, ground)          2 procedural bump maps
//  3 roughness maps (wet vs rough)                             4 contact / crevice AO
//  5 soft directional shadows (PCFSoft + per-stage sun)         6 subsurface / translucency
//  7 water reflections (analytic sky/sun/cloud reflection)     8 animated water caustics
//  9 fresnel rim light                                          10 god rays + depth haze
// 11 emissive halo bloom (sprites)                             12 ACES tone mapping + grading
// Every upgrade is guarded: if any piece fails the game keeps rendering the v7 look.

const V8_TEX = {};
function v8rng(seed) {
  let s = seed >>> 0;
  return function () { s = (Math.imul(s, 1664525) + 1013904223) >>> 0; return s / 4294967296; };
}
function v8Grain(g, w, h, amp, seed) {
  const rnd = v8rng(seed);
  try {
    const img = g.getImageData(0, 0, w, h), d = img.data;
    for (let i = 0; i < d.length; i += 4) {
      const n = (rnd() - 0.5) * 2 * amp;
      d[i] = clamp(d[i] + n, 0, 255); d[i + 1] = clamp(d[i + 1] + n, 0, 255); d[i + 2] = clamp(d[i + 2] + n, 0, 255);
    }
    g.putImageData(img, 0, 0);
  } catch (e) {}
}
function v8Tex(w, h, draw, opt) {
  opt = opt || {};
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  const g = c.getContext('2d'); draw(g, w, h);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = opt.srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  if (opt.repeat) t.repeat.set(opt.repeat[0], opt.repeat[1]);
  if (opt.aniso) t.anisotropy = renderer.capabilities.getMaxAnisotropy();
  return t;
}

// ---------------------------------------------------------------- 1) procedural albedo (stains, grain, cracks, tread)
V8_TEX.roadAlbedo = v8Tex(512, 512, (g, w, h) => {
  const rnd = v8rng(8801);
  g.fillStyle = '#d6d6d6'; g.fillRect(0, 0, w, h);
  // big soft stains (damp patches, oil, worn paint)
  for (let i = 0; i < 46; i++) {
    const x = rnd() * w, y = rnd() * h, r = 8 + rnd() * 46, dark = rnd() < 0.62;
    const a = (dark ? 0.10 + rnd() * 0.16 : 0.06 + rnd() * 0.12).toFixed(3);
    const gr = g.createRadialGradient(x, y, 0, x, y, r);
    gr.addColorStop(0, dark ? 'rgba(20,20,26,' + a + ')' : 'rgba(255,255,255,' + a + ')');
    gr.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = gr; g.beginPath(); g.ellipse(x, y, r * (0.7 + rnd() * 0.9), r * (0.5 + rnd() * 0.7), rnd() * 3, 0, TAU); g.fill();
  }
  // fine speckles & pebbles
  for (let i = 0; i < 1500; i++) {
    const v = rnd() < 0.5 ? 255 : 0;
    g.fillStyle = 'rgba(' + v + ',' + v + ',' + v + ',' + (0.04 + rnd() * 0.10).toFixed(3) + ')';
    const s = 0.6 + rnd() * 2.2;
    g.beginPath(); g.ellipse(rnd() * w, rnd() * h, s, s * (0.5 + rnd() * 0.8), rnd() * 3, 0, TAU); g.fill();
  }
  // faint tread / wheel wear lines running along the road
  for (const cx of [w * 0.25, w * 0.5, w * 0.75]) {
    for (let k = -2; k <= 2; k++) {
      g.fillStyle = 'rgba(0,0,0,' + (0.03 + 0.02 * Math.abs(k)) + ')';
      g.fillRect(cx + k * 7 - 1.2, 0, 2.4, h);
      g.fillStyle = 'rgba(255,255,255,0.035)';
      g.fillRect(cx + k * 7 + 1.6, 0, 1.4, h);
    }
  }
  // cracks (random walks)
  g.strokeStyle = 'rgba(24,20,16,.34)'; g.lineCap = 'round';
  for (let i = 0; i < 9; i++) {
    let x = rnd() * w, y = rnd() * h, ang = rnd() * TAU;
    g.lineWidth = 0.8 + rnd() * 1.2; g.beginPath(); g.moveTo(x, y);
    for (let k = 0; k < 10; k++) { ang += (rnd() - 0.5) * 1.1; x += Math.cos(ang) * (6 + rnd() * 14); y += Math.sin(ang) * (10 + rnd() * 22); g.lineTo(x, y); }
    g.stroke();
  }
  // 4) crevice AO: dirt shadow where the road meets the curb (both edges)
  for (const side of [0, 1]) {
    const gr = g.createLinearGradient(side ? w : 0, 0, side ? w - w * 0.11 : w * 0.11, 0);
    gr.addColorStop(0, 'rgba(0,0,0,0.36)'); gr.addColorStop(0.45, 'rgba(0,0,0,0.12)'); gr.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = gr; g.fillRect(side ? w - w * 0.11 : 0, 0, w * 0.11, h);
  }
  // edge lines + dashed lane dividers (same layout as v7 so lanes read instantly)
  g.fillStyle = 'rgba(255,255,255,.94)';
  g.fillRect(8, 0, 14, h); g.fillRect(w - 22, 0, 14, h);
  g.fillStyle = 'rgba(246,246,246,.92)';
  for (const x of [Math.round(w / 3), Math.round(w * 2 / 3)]) {
    for (let y = 10; y < h + 40; y += 136) { g.beginPath(); g.roundRect(x - 5, y, 10, 72, 5); g.fill(); }
  }
  // paw prints along the middle lane
  const paw = (x, y, s) => {
    g.fillStyle = 'rgba(255,255,255,.62)';
    g.beginPath(); g.ellipse(x, y, 8.8 * s, 6.8 * s, 0, 0, TAU); g.fill();
    for (const p of [[-8.8, -8.4], [0, -11.2], [8.8, -8.4]]) { g.beginPath(); g.ellipse(x + p[0] * s, y + p[1] * s, 3.6 * s, 4.6 * s, 0, 0, TAU); g.fill(); }
  };
  paw(w * 0.5, 92, 1.15); paw(w * 0.5 + 4, 224, 1.0); paw(w * 0.25, 348, 1.0); paw(w * 0.75, 452, 1.0);
  v8Grain(g, w, h, 14, 991);
}, { srgb: true, repeat: [1, 53], aniso: true });

V8_TEX.groundAlbedo = v8Tex(256, 256, (g, w, h) => {
  const rnd = v8rng(1199);
  g.fillStyle = '#dcdcdc'; g.fillRect(0, 0, w, h);
  for (let i = 0; i < 70; i++) {
    const dark = rnd() < 0.55, x = rnd() * w, y = rnd() * h, r = 10 + rnd() * 34;
    const gr = g.createRadialGradient(x, y, 0, x, y, r);
    gr.addColorStop(0, dark ? 'rgba(0,0,0,' + (0.08 + rnd() * 0.14).toFixed(2) + ')' : 'rgba(255,255,255,' + (0.08 + rnd() * 0.16).toFixed(2) + ')');
    gr.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = gr; g.beginPath(); g.ellipse(x, y, r * (0.7 + rnd() * 0.8), r * (0.5 + rnd() * 0.7), rnd() * 3, 0, TAU); g.fill();
  }
  for (let i = 0; i < 950; i++) {
    const v = rnd() < 0.5 ? 255 : 20;
    g.fillStyle = 'rgba(' + v + ',' + v + ',' + v + ',' + (0.05 + rnd() * 0.11).toFixed(3) + ')';
    const s = 0.8 + rnd() * 2.4; g.fillRect(rnd() * w, rnd() * h, s, s * (0.6 + rnd() * 1.6));
  }
  v8Grain(g, w, h, 13, 2207);
}, { srgb: true, repeat: [24, 82], aniso: true });

// ---------------------------------------------------------------- 2) procedural bump maps
V8_TEX.roadBump = v8Tex(256, 256, (g, w, h) => {
  const rnd = v8rng(4411);
  g.fillStyle = '#808080'; g.fillRect(0, 0, w, h);
  for (let i = 0; i < 2600; i++) { const v = 92 + Math.floor(rnd() * 72); g.fillStyle = 'rgb(' + v + ',' + v + ',' + v + ')'; const s = 0.8 + rnd() * 2.2; g.fillRect(rnd() * w, rnd() * h, s, s); }
  for (let i = 0; i < 90; i++) {
    const x = rnd() * w, y = rnd() * h, r = 1.5 + rnd() * 4;
    const gr = g.createRadialGradient(x - r * 0.3, y - r * 0.3, 0, x, y, r);
    gr.addColorStop(0, 'rgba(255,255,255,.55)'); gr.addColorStop(0.55, 'rgba(120,120,120,.5)'); gr.addColorStop(1, 'rgba(0,0,0,.35)');
    g.fillStyle = gr; g.beginPath(); g.ellipse(x, y, r, r * 0.75, rnd() * 3, 0, TAU); g.fill();
  }
  g.strokeStyle = 'rgba(20,20,20,.85)'; g.lineWidth = 1.2;
  for (let i = 0; i < 7; i++) { let x = rnd() * w, y = rnd() * h, ang = rnd() * TAU; g.beginPath(); g.moveTo(x, y); for (let k = 0; k < 8; k++) { ang += (rnd() - 0.5) * 1.2; x += Math.cos(ang) * (4 + rnd() * 9); y += Math.sin(ang) * (6 + rnd() * 12); g.lineTo(x, y); } g.stroke(); }
  for (const cx of [w * 0.25, w * 0.5, w * 0.75]) for (let k = -2; k <= 2; k++) { g.fillStyle = 'rgba(40,40,40,.5)'; g.fillRect(cx + k * 7 - 1, 0, 2, h); }
}, { repeat: [1, 53] });

V8_TEX.groundBump = v8Tex(256, 256, (g, w, h) => {
  const rnd = v8rng(5150);
  g.fillStyle = '#808080'; g.fillRect(0, 0, w, h);
  for (let i = 0; i < 2200; i++) { const v = 96 + Math.floor(rnd() * 64); g.fillStyle = 'rgb(' + v + ',' + v + ',' + v + ')'; g.fillRect(rnd() * w, rnd() * h, 1 + rnd() * 2, 1 + rnd() * 2); }
  // grass tufts / mounds
  g.strokeStyle = 'rgba(230,230,230,.55)'; g.lineCap = 'round';
  for (let i = 0; i < 240; i++) { const x = rnd() * w, y = rnd() * h; g.lineWidth = 1 + rnd(); g.beginPath(); g.moveTo(x, y); g.lineTo(x + (rnd() - 0.5) * 6, y - 4 - rnd() * 7); g.stroke(); }
  for (let i = 0; i < 60; i++) { const x = rnd() * w, y = rnd() * h, r = 5 + rnd() * 16; const gr = g.createRadialGradient(x, y, 0, x, y, r); gr.addColorStop(0, 'rgba(20,20,20,.32)'); gr.addColorStop(1, 'rgba(128,128,128,0)'); g.fillStyle = gr; g.beginPath(); g.ellipse(x, y, r, r * 0.7, rnd() * 3, 0, TAU); g.fill(); }
}, { repeat: [24, 82] });

V8_TEX.rockBump = v8Tex(256, 256, (g, w, h) => {
  const rnd = v8rng(3311);
  g.fillStyle = '#808080'; g.fillRect(0, 0, w, h);
  for (let y = 0; y < h; y += 6) { const v = 118 + Math.floor(rnd() * 30); g.fillStyle = 'rgba(' + v + ',' + v + ',' + v + ',.55)'; g.fillRect(0, y, w, 4 + rnd() * 4); }
  for (let i = 0; i < 150; i++) { const x = rnd() * w, y = rnd() * h, r = 3 + rnd() * 20, lo = rnd() < 0.5; const gr = g.createRadialGradient(x, y, 0, x, y, r); gr.addColorStop(0, lo ? 'rgba(26,26,26,.52)' : 'rgba(238,238,238,.45)'); gr.addColorStop(1, 'rgba(128,128,128,0)'); g.fillStyle = gr; g.beginPath(); g.ellipse(x, y, r, r * 0.8, rnd() * 3, 0, TAU); g.fill(); }
  g.strokeStyle = 'rgba(8,8,8,.92)'; g.lineCap = 'round';
  for (let i = 0; i < 24; i++) { let x = rnd() * w, y = rnd() * h, ang = rnd() * TAU; g.lineWidth = 1 + rnd() * 1.8; g.beginPath(); g.moveTo(x, y); for (let k = 0; k < 7; k++) { ang += (rnd() - 0.5) * 1.3; x += Math.cos(ang) * (4 + rnd() * 10); y += Math.sin(ang) * (4 + rnd() * 10); g.lineTo(x, y); } g.stroke(); }
  v8Grain(g, w, h, 22, 551);
});

V8_TEX.stoneBump = v8Tex(256, 256, (g, w, h) => {
  const rnd = v8rng(9922);
  g.fillStyle = '#808080'; g.fillRect(0, 0, w, h);
  // blocks with mortar grooves
  for (let y = 0; y < h; y += 42) { g.fillStyle = 'rgba(15,15,15,.9)'; g.fillRect(0, y, w, 3); const off = (y / 42) % 2 ? 0 : 32; for (let x = off; x < w; x += 64) g.fillRect(x, y, 3, 42); }
  for (let i = 0; i < 500; i++) { const v = 96 + Math.floor(rnd() * 70); g.fillStyle = 'rgba(' + v + ',' + v + ',' + v + ',.5)'; g.fillRect(rnd() * w, rnd() * h, 1 + rnd() * 3, 1 + rnd() * 3); }
  for (let i = 0; i < 40; i++) { const x = rnd() * w, y = rnd() * h, r = 4 + rnd() * 14; const gr = g.createRadialGradient(x, y, 0, x, y, r); gr.addColorStop(0, rnd() < 0.5 ? 'rgba(30,30,30,.4)' : 'rgba(230,230,230,.35)'); gr.addColorStop(1, 'rgba(128,128,128,0)'); g.fillStyle = gr; g.beginPath(); g.arc(x, y, r, 0, TAU); g.fill(); }
});

V8_TEX.woodBump = v8Tex(128, 128, (g, w, h) => {
  const rnd = v8rng(7733);
  g.fillStyle = '#808080'; g.fillRect(0, 0, w, h);
  for (let x = 0; x < w; x += 3) { const v = 100 + Math.floor(Math.sin(x * 0.35) * 24 + rnd() * 26); g.fillStyle = 'rgba(' + v + ',' + v + ',' + v + ',.6)'; g.fillRect(x, 0, 1 + rnd() * 2, h); }
  g.strokeStyle = 'rgba(15,15,15,.7)'; g.lineWidth = 1;
  for (let i = 0; i < 10; i++) { const x = rnd() * w, y = rnd() * h; g.beginPath(); g.ellipse(x, y, 4 + rnd() * 8, 1.5 + rnd() * 3, 0, 0, TAU); g.stroke(); }
});

V8_TEX.clothBump = v8Tex(128, 128, (g, w, h) => {
  const rnd = v8rng(4242);
  g.fillStyle = '#808080'; g.fillRect(0, 0, w, h);
  for (let i = 0; i < 4200; i++) {
    const light = rnd() < 0.5, v = light ? 150 + Math.floor(rnd() * 70) : 70 + Math.floor(rnd() * 50);
    g.fillStyle = 'rgba(' + v + ',' + v + ',' + v + ',.6)';
    const s = 0.7 + rnd() * 1.8;
    g.beginPath(); g.ellipse(rnd() * w, rnd() * h, s, s * (0.5 + rnd() * 0.9), rnd() * Math.PI, 0, TAU); g.fill();
  }
});
V8_TEX.clothRough = v8Tex(128, 128, (g, w, h) => {
  const rnd = v8rng(5142);
  g.fillStyle = '#c4c4c4'; g.fillRect(0, 0, w, h);   // ~0.77 rough plush
  for (let i = 0; i < 2600; i++) {
    const v = 120 + Math.floor(rnd() * 110);        // plush fibres catch light: 0.47 ~ 0.90
    g.fillStyle = 'rgba(' + v + ',' + v + ',' + v + ',.55)';
    const s = 0.8 + rnd() * 2.0;
    g.beginPath(); g.ellipse(rnd() * w, rnd() * h, s, s * 0.6, rnd() * Math.PI, 0, TAU); g.fill();
  }
});
V8_TEX.crystalBump = v8Tex(128, 128, (g, w, h) => {
  const rnd = v8rng(6161);
  g.fillStyle = '#808080'; g.fillRect(0, 0, w, h);
  for (let i = 0; i < 26; i++) {
    const x = rnd() * w, y = rnd() * h, s = 10 + rnd() * 26;
    g.fillStyle = rnd() < 0.5 ? 'rgba(230,230,230,.5)' : 'rgba(20,20,20,.5)';
    g.beginPath(); g.moveTo(x, y - s); g.lineTo(x + s * 0.8, y + s * 0.5); g.lineTo(x - s * 0.7, y + s * 0.6); g.closePath(); g.fill();
  }
});

// ---------------------------------------------------------------- 3) roughness maps
V8_TEX.roadRough = v8Tex(256, 256, (g, w, h) => {
  const rnd = v8rng(7723);
  g.fillStyle = '#d2d2d2'; g.fillRect(0, 0, w, h);             // dry rough 0.82
  for (let i = 0; i < 60; i++) { const v = 165 + Math.floor(rnd() * 80); g.fillStyle = 'rgba(' + v + ',' + v + ',' + v + ',.5)'; const r = 6 + rnd() * 24; g.beginPath(); g.ellipse(rnd() * w, rnd() * h, r, r * 0.7, rnd() * 3, 0, TAU); g.fill(); }
  // wet glossy puddles (dark = smooth -> reflects env)
  for (let i = 0; i < 7; i++) {
    const x = rnd() * w, y = rnd() * h, r = 12 + rnd() * 30;
    const gr = g.createRadialGradient(x, y, 0, x, y, r);
    gr.addColorStop(0, 'rgba(14,14,14,.97)'); gr.addColorStop(0.62, 'rgba(40,40,40,.85)'); gr.addColorStop(1, 'rgba(190,190,190,0)');
    g.fillStyle = gr; g.beginPath(); g.ellipse(x, y, r * (1.0 + rnd() * 0.5), r * (0.55 + rnd() * 0.35), rnd() * 3, 0, TAU); g.fill();
  }
  for (const cx of [w * 0.25, w * 0.5, w * 0.75]) { g.fillStyle = 'rgba(120,120,120,.35)'; g.fillRect(cx - w * 0.05, 0, w * 0.10, h); }
  for (let i = 0; i < 900; i++) { const v = rnd() < 0.5 ? 236 : 150; g.fillStyle = 'rgba(' + v + ',' + v + ',' + v + ',.5)'; g.fillRect(rnd() * w, rnd() * h, 1 + rnd() * 2, 1 + rnd() * 2); }
}, { repeat: [1, 53] });

V8_TEX.groundRough = v8Tex(256, 256, (g, w, h) => {
  const rnd = v8rng(8303);
  g.fillStyle = '#e4e4e4'; g.fillRect(0, 0, w, h);             // rough soil 0.89
  for (let i = 0; i < 16; i++) { const x = rnd() * w, y = rnd() * h, r = 10 + rnd() * 26; const gr = g.createRadialGradient(x, y, 0, x, y, r); gr.addColorStop(0, 'rgba(60,60,60,.85)'); gr.addColorStop(1, 'rgba(228,228,228,0)'); g.fillStyle = gr; g.beginPath(); g.ellipse(x, y, r, r * 0.7, rnd() * 3, 0, TAU); g.fill(); }
  for (let i = 0; i < 500; i++) { const v = 190 + Math.floor(rnd() * 60); g.fillStyle = 'rgba(' + v + ',' + v + ',' + v + ',.5)'; g.fillRect(rnd() * w, rnd() * h, 1 + rnd() * 2, 1 + rnd() * 2); }
}, { repeat: [24, 82] });

V8_TEX.rockRough = v8Tex(256, 256, (g, w, h) => {
  const rnd = v8rng(6621);
  g.fillStyle = '#cfcfcf'; g.fillRect(0, 0, w, h);
  for (let i = 0; i < 80; i++) { const v = 150 + Math.floor(rnd() * 105); g.fillStyle = 'rgba(' + v + ',' + v + ',' + v + ',.55)'; const r = 5 + rnd() * 22; g.beginPath(); g.ellipse(rnd() * w, rnd() * h, r, r * 0.8, rnd() * 3, 0, TAU); g.fill(); }
  // wet / mineral veins (smooth)
  for (let i = 0; i < 16; i++) { g.strokeStyle = 'rgba(28,28,28,.72)'; g.lineWidth = 2 + rnd() * 5; g.lineCap = 'round'; let x = rnd() * w, y = rnd() * h; g.beginPath(); g.moveTo(x, y); for (let k = 0; k < 5; k++) { x += rnd() * 30 - 15; y += rnd() * 30 - 15; g.lineTo(x, y); } g.stroke(); }
});
V8_TEX.metalRough = v8Tex(128, 128, (g, w, h) => {
  const rnd = v8rng(9090);
  g.fillStyle = '#4a4a4a'; g.fillRect(0, 0, w, h);  // 0.29 shiny metal
  for (let i = 0; i < 900; i++) { const v = 40 + Math.floor(rnd() * 120); g.fillStyle = 'rgba(' + v + ',' + v + ',' + v + ',.5)'; g.fillRect(rnd() * w, rnd() * h, 1 + rnd() * 3, 1 + rnd() * 2); }
});

// ---------------------------------------------------------------- 11) emissive halo / AO helpers
const V8_AO_GEO = new THREE.PlaneGeometry(1, 1);
const V8_AO_MATS = {};
function v8AOMat(op) {
  const k = String(op);
  if (!V8_AO_MATS[k]) V8_AO_MATS[k] = new THREE.MeshBasicMaterial({ map: SHADOW_TEX, color: 0x04060a, transparent: true, opacity: op == null ? 0.4 : op, depthWrite: false, fog: false });
  return V8_AO_MATS[k];
}
function v8AddAO(g, r, op) {
  const m = new THREE.Mesh(V8_AO_GEO, v8AOMat(op == null ? 0.4 : op));
  m.rotation.x = -Math.PI / 2; m.position.y = 0.024; m.scale.set(r * 2, r * 2, 1);
  m.renderOrder = 1; m.castShadow = false; m.receiveShadow = false;
  g.add(m);
  return m;
}
const V8_GLOWS = [];
function v8GlowSprite(color, size, op, ph) {
  const mat = new THREE.SpriteMaterial({ map: HALO_TEX, color, transparent: true, opacity: op == null ? 0.55 : op, depthWrite: false, blending: THREE.AdditiveBlending, fog: false });
  const sp = new THREE.Sprite(mat);
  sp.scale.setScalar(size == null ? 2 : size);
  V8_GLOWS.push({ sp, base: op == null ? 0.55 : op, ph: ph == null ? Math.random() * 6 : ph });
  return sp;
}
const V8_INVIS_MAT = new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false });
const V8_BOX_GEO = new THREE.BoxGeometry(1, 1, 1);
const V8_PLANET_RING_GEO = new THREE.TorusGeometry(1.55, 0.11, 6, 24);
const V8_SIGN_GEO = new THREE.PlaneGeometry(1.9, 0.95);
// invisible directional-shadow proxy for sprite (2D illustrated) obstacles — casts a real soft shadow
function v8ShadowProxy(parent, w, h, d, x, y, z) {
  const m = new THREE.Mesh(V8_BOX_GEO, V8_INVIS_MAT);
  m.position.set(x || 0, y || 0, z || 0); m.scale.set(w || 1, h || 1, d || 1);
  m.castShadow = true; m.receiveShadow = false;
  parent.add(m);
  return m;
}

// ---------------------------------------------------------------- material system (Standard PBR + rim/SSS shader patch)
const V8_LIGHTDIR_VIEW = { value: new THREE.Vector3(0.3, 0.8, 0.4) };
const V8_RIM_LIST = [];
function v8PatchStd(mat, cfg) {
  cfg = cfg || {};
  const entry = {
    uRimColor: { value: new THREE.Color(cfg.rimColor != null ? cfg.rimColor : 0xffffff) },
    uRimStrength: { value: cfg.rim != null ? cfg.rim : 0.25 },
    uRimPower: { value: cfg.rimPower != null ? cfg.rimPower : 2.6 },
    uTransColor: { value: new THREE.Color(cfg.transColor != null ? cfg.transColor : 0xffffff) },
    uTransK: { value: cfg.trans != null ? cfg.trans : 0 },
    baseRim: cfg.rim != null ? cfg.rim : 0.25
  };
  mat.userData.v8 = entry;
  mat.onBeforeCompile = (shader) => {
    shader.uniforms.uRimColor = entry.uRimColor; shader.uniforms.uRimStrength = entry.uRimStrength;
    shader.uniforms.uRimPower = entry.uRimPower; shader.uniforms.uTransColor = entry.uTransColor;
    shader.uniforms.uTransK = entry.uTransK; shader.uniforms.uLightDirView = V8_LIGHTDIR_VIEW;
    shader.fragmentShader = shader.fragmentShader.replace('#include <common>',
      '#include <common>\nuniform vec3 uRimColor; uniform float uRimStrength; uniform float uRimPower; uniform vec3 uTransColor; uniform float uTransK; uniform vec3 uLightDirView;');
    shader.fragmentShader = shader.fragmentShader.replace('#include <lights_fragment_end>', `#include <lights_fragment_end>
    {
      vec3 v8n = normalize(normal);
      vec3 v8v = normalize(vViewPosition);
      float v8fres = pow(1.0 - clamp(dot(v8n, v8v), 0.0, 1.0), uRimPower);
      reflectedLight.directDiffuse += uRimColor * (v8fres * uRimStrength);
      float v8back = clamp(-dot(v8n, uLightDirView) + 0.35, 0.0, 1.0);
      float v8face = clamp(dot(v8n, v8v) * 0.5 + 0.5, 0.0, 1.0);
      reflectedLight.directDiffuse += uTransColor * (uTransK * v8back * v8back * (0.45 + 0.55 * v8face) * (0.55 + 0.45 * (1.0 - v8fres)));
    }`);
  };
  mat.customProgramCacheKey = () => 'v8std';
  V8_RIM_LIST.push(entry);
  return entry;
}
const V8_KIND = {
  matte:   { rough: 0.86, env: 0.08, rim: 0.22, rimPower: 2.6 },
  rock:    { rough: 1.0, bump: V8_TEX.rockBump, bumpScale: 0.07, roughMap: V8_TEX.rockRough, env: 0.10, rim: 0.30, rimPower: 2.4 },
  stone:   { rough: 1.0, bump: V8_TEX.stoneBump, bumpScale: 0.055, roughMap: V8_TEX.rockRough, env: 0.10, rim: 0.28, rimPower: 2.4 },
  wood:    { rough: 1.0, bump: V8_TEX.woodBump, bumpScale: 0.05, roughMap: V8_TEX.rockRough, env: 0.07, rim: 0.2, rimPower: 2.6 },
  leaf:    { rough: 0.78, bump: V8_TEX.rockBump, bumpScale: 0.025, env: 0.07, rim: 0.32, rimPower: 2.1, trans: 0.18, transColor: 0xd8ff9a },
  cloud:   { rough: 0.95, env: 0.09, rim: 0.3, rimPower: 2.2, trans: 0.32, transColor: 0xffffff },
  crystal: { rough: 0.14, metal: 0.06, bump: V8_TEX.crystalBump, bumpScale: 0.035, env: 0.55, rim: 0.52, rimPower: 2.0, trans: 0.3, transColor: 0xcaf6ff },
  metal:   { rough: 1.0, metal: 0.82, roughMap: V8_TEX.metalRough, env: 0.55, rim: 0.34, rimPower: 2.3 },
  water:   { rough: 0.1, metal: 0.1, env: 0.7, rim: 0.4, rimPower: 2.0, trans: 0.25, transColor: 0xbfefff },
  sand:    { rough: 0.95, bump: V8_TEX.groundBump, bumpScale: 0.04, env: 0.06, rim: 0.18, rimPower: 2.6 },
  planet:  { rough: 0.8, bump: V8_TEX.rockBump, bumpScale: 0.04, roughMap: V8_TEX.rockRough, env: 0.12, rim: 0.34, rimPower: 2.2 },
  soft:    { rough: 0.9, env: 0.08, rim: 0.24, rimPower: 2.4 }
};
function v8Mat(hex, opts) {
  opts = opts || {};
  const P = V8_KIND[opts.kind || 'matte'] || V8_KIND.matte;
  const m = new THREE.MeshStandardMaterial({
    color: hex,
    roughness: P.rough != null ? P.rough : 0.86,
    metalness: P.metal || 0,
    bumpMap: P.bump || null,
    bumpScale: P.bumpScale || 0.02,
    roughnessMap: P.roughMap || null,
    envMapIntensity: P.env != null ? P.env : 0.38,
    emissive: opts.emissive != null ? opts.emissive : 0x000000,
    emissiveIntensity: opts.emissiveIntensity != null ? opts.emissiveIntensity : 1
  });
  v8PatchStd(m, { rim: P.rim, rimPower: P.rimPower, trans: P.trans, transColor: P.transColor });
  return m;
}

// ---------------------------------------------------------------- renderer setup: ACES + soft shadows + env
const V8_STATE = {
  time: 0, dist: 0, ready: false, shadows: false, toneMapping: false,
  roadMat: null, groundMat: null, curbMat: null,
  sunDir: new THREE.Vector3(0.34, 0.86, 0.38),
  water: 0, puddle: 0, caustic: 0, rayCol: 0xffffff, rayOp: 0.2, ringK: 0, ringCol: 0xffffff,
  exp: 1.12, gradeKey: '', envIdx: -1, waterOn: false,
  degrade: 0, slowAcc: 0, slowT: 0
};
const V8_Q = { tier: 'high', software: false, mobile: false, renderer: '', shadowSize: 1024, dprCap: 2 };
(function () {
  try {
    const gl = renderer.getContext();
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    V8_Q.renderer = String(ext ? gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER));
    V8_Q.software = /swiftshader|llvmpipe|software|basic render/i.test(V8_Q.renderer);
  } catch (e) {}
  V8_Q.mobile = /Android|iPhone|iPad|Mobile/i.test(navigator.userAgent || '');
  if (V8_Q.software) { V8_Q.tier = 'medium'; V8_Q.shadowSize = 1024; }
  else if (V8_Q.mobile) { V8_Q.tier = 'medium'; V8_Q.shadowSize = 1024; }
  else { V8_Q.tier = 'high'; V8_Q.shadowSize = 2048; }
})();
function v8DPRCap() { return V8_STATE.degrade >= 2 ? 1.25 : (V8_STATE.degrade >= 1 ? 1.6 : V8_Q.dprCap); }

const V8_ENV_CACHE = {};
function v8EnvTex(idx) {
  if (V8_ENV_CACHE[idx]) return V8_ENV_CACHE[idx];
  const st = STAGES[idx]; if (!st) return null;
  const g = document.createElement('canvas'); g.width = 128; g.height = 64;
  const c = g.getContext('2d');
  const gr = c.createLinearGradient(0, 0, 0, 64);
  gr.addColorStop(0, st.sky[0]); gr.addColorStop(0.42, st.sky[1]); gr.addColorStop(0.52, st.fog == null ? '#ffffff' : '#' + st.fog.toString(16).padStart(6, '0'));
  gr.addColorStop(0.58, '#' + (st.ground == null ? 0x74d45c : st.ground).toString(16).padStart(6, '0'));
  gr.addColorStop(1, '#1a2238');
  c.fillStyle = gr; c.fillRect(0, 0, 128, 64);
  // sun / moon glow (direction aligned with the stage key light)
  const s = V8_STAGE[idx];
  if (s) {
    const sx = 64 + s.sun[0] * 9, sy = 32 - s.sun[1] * 1.7;
    const sg = c.createRadialGradient(sx, sy, 0, sx, sy, 26);
    const dirHex = '#' + (st.dir == null ? 0xfff6dd : st.dir).toString(16).padStart(6, '0');
    sg.addColorStop(0, dirHex); sg.addColorStop(0.25, dirHex); sg.addColorStop(1, 'rgba(255,255,255,0)');
    c.globalAlpha = 0.9; c.fillStyle = sg; c.fillRect(0, 0, 128, 64); c.globalAlpha = 1;
  }
  const t = new THREE.CanvasTexture(g);
  t.mapping = THREE.EquirectangularReflectionMapping;
  t.colorSpace = THREE.SRGBColorSpace;
  V8_ENV_CACHE[idx] = t;
  return t;
}
function v8SetEnv(idx) {
  if (V8_STATE.envIdx === idx) return;
  const t = v8EnvTex(idx);
  if (!t) return;
  scene.environment = t;
  V8_STATE.envIdx = idx;
}

// per-stage cinematic parameters
const V8_STAGE = [
  { sun: [5.5, 15, 6.5], exp: 0.98, water: 0.0, puddle: 0.38, caustic: 0.07, ray: 0xfff2c4, rayOp: 0.11, ringK: 0, ringCol: 0xffffff,
    gradeTop: 0xfff0c0, gradeBot: 0x6fb0ff, gradeOp: 0.08, deep: 0x1a6a9c, shallow: 0x7fe0ff, foam: 0xfff6cf },
  { sun: [-6, 13, 4], exp: 1.10, water: 0.0, puddle: 0.30, caustic: 0.05, ray: 0x9fc4ff, rayOp: 0.15, ringK: 0, ringCol: 0xffffff,
    gradeTop: 0x4a66d0, gradeBot: 0x0a1440, gradeOp: 0.30, deep: 0x0a2450, shallow: 0x3f78c8, foam: 0xbfd8ff },
  { sun: [6, 15, 5], exp: 0.98, water: 1.0, puddle: 0.28, caustic: 0.34, ray: 0xd6f8ff, rayOp: 0.14, ringK: 0, ringCol: 0xffffff,
    gradeTop: 0xbff4ff, gradeBot: 0x1a7fd0, gradeOp: 0.14, deep: 0x0a4f9c, shallow: 0x3fc8ff, foam: 0xdff8ff },
  { sun: [4, 16, 7], exp: 0.98, water: 0.0, puddle: 0.38, caustic: 0.08, ray: 0xeaffd8, rayOp: 0.16, ringK: 0, ringCol: 0xffffff,
    gradeTop: 0xe6ffe0, gradeBot: 0x2f6b4a, gradeOp: 0.12, deep: 0x1a6a4a, shallow: 0x9fe8c8, foam: 0xf2fff0 },
  { sun: [-5, 13, 5], exp: 1.10, water: 0.0, puddle: 0.0, caustic: 0.03, ray: 0xc8a4ff, rayOp: 0.13, ringK: 0, ringCol: 0xffffff,
    gradeTop: 0xb888ff, gradeBot: 0x180a44, gradeOp: 0.24, deep: 0x160a44, shallow: 0x7f5cff, foam: 0xe6d8ff },
  { sun: [6, 14, 4], exp: 1.04, water: 0.0, puddle: 0.14, caustic: 0.03, ray: 0xffe6c8, rayOp: 0.09, ringK: 0, ringCol: 0xffffff,
    gradeTop: 0xffdcc0, gradeBot: 0x3a2a22, gradeOp: 0.18, deep: 0x3a322a, shallow: 0xb0a494, foam: 0xf0e6d8 },
  { sun: [5, 15, 6], exp: 1.02, water: 0.0, puddle: 0.10, caustic: 0.05, ray: 0xffd88a, rayOp: 0.12, ringK: 0, ringCol: 0xffffff,
    gradeTop: 0xffd08a, gradeBot: 0x5a2208, gradeOp: 0.16, deep: 0x6a3410, shallow: 0xffc060, foam: 0xffe8b0 },
  { sun: [5, 15, 6], exp: 0.98, water: 0.0, puddle: 0.36, caustic: 0.07, ray: 0xdcfff0, rayOp: 0.12, ringK: 0, ringCol: 0xffffff,
    gradeTop: 0xd8fff0, gradeBot: 0x2a7ad0, gradeOp: 0.10, deep: 0x1a5a9c, shallow: 0x7fe0ff, foam: 0xf0fff8 },
  { sun: [4, 14, 5], exp: 1.04, water: 0.0, puddle: 0.10, caustic: 0.05, ray: 0xffb48c, rayOp: 0.10, ringK: 0, ringCol: 0xffffff,
    gradeTop: 0xffb090, gradeBot: 0x5a1e10, gradeOp: 0.18, deep: 0x5a2414, shallow: 0xe08050, foam: 0xffd0b0 },
  { sun: [-5, 14, 6], exp: 1.04, water: 0.0, puddle: 0.10, caustic: 0.07, ray: 0xffdfb0, rayOp: 0.11, ringK: 0, ringCol: 0xffffff,
    gradeTop: 0xffe0b0, gradeBot: 0x4a2a3a, gradeOp: 0.16, deep: 0x4a2a20, shallow: 0xe0a070, foam: 0xffe8c8 },
  { sun: [5, 15, 7], exp: 1.04, water: 0.0, puddle: 0.14, caustic: 0.09, ray: 0xffe8bc, rayOp: 0.13, ringK: 0.8, ringCol: 0xffe08a,
    gradeTop: 0xffe4b4, gradeBot: 0x4a3218, gradeOp: 0.18, deep: 0x5a4020, shallow: 0xe8c080, foam: 0xfff0cc },
  { sun: [-5, 14, 6], exp: 1.04, water: 0.35, puddle: 0.42, caustic: 0.20, ray: 0xb8fff4, rayOp: 0.14, ringK: 0.9, ringCol: 0xd8fffc,
    gradeTop: 0xb8fff8, gradeBot: 0x0a3a50, gradeOp: 0.20, deep: 0x0e4a66, shallow: 0x9ff2f0, foam: 0xd8fffc },
  { sun: [3, 14, 5], exp: 1.09, water: 0.55, puddle: 0.55, caustic: 0.18, ray: 0x8fe0ff, rayOp: 0.17, ringK: 0.6, ringCol: 0x9fe0ff,
    gradeTop: 0x8fe4ff, gradeBot: 0x06203e, gradeOp: 0.28, deep: 0x072a50, shallow: 0x3fa0e0, foam: 0xbfe8ff }
];

(function v8SetupRenderer() {
  // gentle filmic saturation lift (compensates ACES highlight desaturation); dropped on low tier
  try { if (canvas && V8_Q.tier !== 'low') canvas.style.filter = 'saturate(1.14)'; } catch (e) {}
  try {
    if (THREE.ACESFilmicToneMapping != null) {
      renderer.toneMapping = THREE.ACESFilmicToneMapping;
      renderer.toneMappingExposure = 1.12;
      V8_STATE.toneMapping = true;
    }
  } catch (e) {}
  try {
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    dirLight.castShadow = true;
    V8_STATE.shadowSize = V8_Q.shadowSize;
    dirLight.shadow.mapSize.set(V8_Q.shadowSize, V8_Q.shadowSize);
    const sc = dirLight.shadow.camera;
    sc.left = -28; sc.right = 28; sc.top = 58; sc.bottom = -58; sc.near = 1; sc.far = 130;
    sc.updateProjectionMatrix();
    dirLight.shadow.bias = -0.0006;
    dirLight.shadow.normalBias = 0.035;
    if ('radius' in dirLight.shadow) dirLight.shadow.radius = 2.2;
    V8_STATE.sunTarget = new THREE.Object3D();
    V8_STATE.sunTarget.position.set(0, 0, -24);
    scene.add(V8_STATE.sunTarget);
    dirLight.target = V8_STATE.sunTarget;
    V8_STATE.shadows = true;
  } catch (e) { console.warn('[v8] shadows off', e && e.message); }
  try { v8SetEnv(0); } catch (e) {}
  V8_STATE.ready = true;
})();

// ---------------------------------------------------------------- upgrade road / ground / curb materials
// v8.2: colour lives inside the per-stage floor textures (02c-floor.js), so the base colour stays white.
V8_STATE.roadMat = new THREE.MeshStandardMaterial({ color: 0xffffff, map: V8_TEX.roadAlbedo, bumpMap: V8_TEX.roadBump, bumpScale: 0.045, roughnessMap: V8_TEX.roadRough, roughness: 1.0, metalness: 0.05, envMapIntensity: 0.14 });
v8PatchStd(V8_STATE.roadMat, { rim: 0.0, rimPower: 3.0 });
V8_STATE.groundMat = new THREE.MeshStandardMaterial({ color: 0xffffff, map: V8_TEX.groundAlbedo, bumpMap: V8_TEX.groundBump, bumpScale: 0.05, roughnessMap: V8_TEX.groundRough, roughness: 1.0, metalness: 0.0, envMapIntensity: 0.05 });
v8PatchStd(V8_STATE.groundMat, { rim: 0.0, rimPower: 3.0 });
V8_STATE.curbMat = new THREE.MeshStandardMaterial({ color: 0xffd76a, bumpMap: V8_TEX.stoneBump, bumpScale: 0.04, roughnessMap: V8_TEX.rockRough, roughness: 1.0, metalness: 0.0, envMapIntensity: 0.10 });
v8PatchStd(V8_STATE.curbMat, { rim: 0.12, rimPower: 2.6 });
road.material = V8_STATE.roadMat;
ground.material = V8_STATE.groundMat;
for (const c of curbGroup.children) { c.material = V8_STATE.curbMat; c.castShadow = true; c.receiveShadow = true; }
road.receiveShadow = true;
ground.receiveShadow = true;

// ---------------------------------------------------------------- 7) + 8) water surface, puddles, caustic light overlay
const V8_WATER_UNI = {
  uTime: { value: 0 }, uDist: { value: 0 }, uWater: { value: 0 },
  uDeep: { value: new THREE.Color(0x0a4f8c) }, uShallow: { value: new THREE.Color(0x4fd8ff) },
  uSkyTop: { value: new THREE.Color(0x2f9bff) }, uSkyMid: { value: new THREE.Color(0x8fd9ff) }, uSkyBot: { value: new THREE.Color(0xecfcff) },
  uSunDir: { value: new THREE.Vector3(0.34, 0.86, 0.38) }, uSunCol: { value: new THREE.Color(0xfff6dd) },
  uRingCol: { value: new THREE.Color(0xffffff) }, uRingK: { value: 0 },
  uCaustics: { value: 0.3 }, uFoam: { value: new THREE.Color(0xffffff) },
  uFogCol: { value: new THREE.Color(0xa6ebff) }, uFogNear: { value: 50 }, uFogFar: { value: 170 },
  uCamPos: { value: new THREE.Vector3(0, 5, 10) }
};
const V8_CAUSTIC_GLSL = `
float v8hash(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float v8noise(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.0-2.0*f);
  float a = v8hash(i), b = v8hash(i+vec2(1.0,0.0)), c = v8hash(i+vec2(0.0,1.0)), d = v8hash(i+vec2(1.0,1.0));
  return mix(mix(a,b,f.x), mix(c,d,f.x), f.y); }
float v8fbm(vec2 p){ float s = 0.0, a = 0.5; for(int i=0;i<4;i++){ s += a*v8noise(p); p = p*2.03 + vec2(11.3, 7.7); a *= 0.5; } return s; }
// tileable water caustic (classic iterative interference)
float v8caustic(vec2 uv, float time){
  vec2 p = mod(uv * 6.2831853, 6.2831853) - 250.0;
  vec2 i = p; float c = 1.0; float inten = 0.005;
  for (int n = 0; n < 3; n++) {
    float t = time * (1.0 - (3.5 / float(n + 1)));
    i = p + vec2(cos(t - i.x) + sin(t + i.y), sin(t - i.y) + cos(t + i.x));
    c += 1.0 / length(vec2(p.x / (sin(i.x + t) / inten), p.y / (cos(i.y + t) / inten)));
  }
  c /= 3.0; c = 1.17 - pow(c, 1.4);
  return pow(abs(c), 8.0);
}`;
const V8_WATER_VS = `
varying vec3 vW; varying vec2 vUv;
void main(){
  vUv = uv;
  vec4 wp = modelMatrix * vec4(position, 1.0);
  vW = wp.xyz;
  gl_Position = projectionMatrix * viewMatrix * wp;
}`;
const V8_WATER_FS = `
varying vec3 vW; varying vec2 vUv;
uniform float uTime, uDist, uWater, uRingK, uCaustics, uFogNear, uFogFar;
uniform vec3 uDeep, uShallow, uSkyTop, uSkyMid, uSkyBot, uSunDir, uSunCol, uRingCol, uFoam, uFogCol, uCamPos;
${V8_CAUSTIC_GLSL}
void main(){
  vec2 wuv = vW.xz;
  float t = uTime;
  float zz = wuv.y - uDist * 0.55;   // v8.2: waves flow toward the player (+z)
  float dx = cos(wuv.x * 0.9 + zz * 0.35 + t * 1.25) * 0.10 + cos((wuv.x + zz) * 1.9 - t * 1.9) * 0.045;
  float dz = cos(zz * 1.1 - t * 1.05) * 0.09 + cos((wuv.x - zz) * 1.6 + t * 1.7) * 0.045;
  vec3 N = normalize(vec3(dx, 1.0, dz));
  vec3 V = normalize(uCamPos - vW);
  float ndv = clamp(dot(N, V), 0.0, 1.0);
  float fres = 0.04 + 0.62 * pow(1.0 - ndv, 4.2);
  vec3 R = reflect(-V, N); R.y = abs(R.y);
  float ry = clamp(R.y, 0.0, 1.0);
  vec3 sky = mix(mix(uSkyMid, uSkyBot, 0.25), uSkyTop, smoothstep(0.10, 0.65, ry));
  sky = mix(sky, uShallow, 0.38);                      // ocean-tinted reflection keeps the vivid sea blue
  vec2 cuv = R.xz / (ry + 0.25) * 1.3 + vec2(t * 0.02, t * 0.012);
  float cl = smoothstep(0.55, 0.88, v8fbm(cuv));
  sky = mix(sky, vec3(1.0, 0.99, 0.97), cl * 0.34);
  float sd = max(dot(R, normalize(uSunDir)), 0.0);
  vec3 glint = uSunCol * (pow(sd, 220.0) * 2.6 + pow(sd, 14.0) * 0.32);
  float ringBand = smoothstep(0.16, 0.04, abs(R.y - 0.12)) * uRingK;
  vec3 ring = uRingCol * ringBand * 0.6;
  float ca = v8caustic(wuv * 0.085 - vec2(0.0, uDist * 0.02), t * 0.55);
  float ca2 = v8caustic(wuv * 0.055 - vec2(0.0, uDist * 0.013), t * 0.42 + 3.0);
  float caust = clamp(ca + ca2 * 0.7, 0.0, 2.2) * uCaustics;
  float shim = pow(v8noise(wuv * 1.7 + vec2(t * 0.6, zz * 0.8)), 6.0);
  vec3 body = mix(uDeep, uShallow, 0.42 + 0.34 * ndv + 0.15 * shim);
  vec3 col = mix(body, sky, clamp(fres * (0.86 + 0.12 * uWater), 0.0, 0.78));
  col += glint * (0.35 + 0.65 * fres) * uWater;
  col += ring * uWater;
  col += uFoam * caust * (0.32 - 0.12 * fres);
  col += vec3(1.0) * shim * 0.22 * uWater;
  float dist = length(uCamPos - vW);
  float fogF = clamp((dist - uFogNear) / max(1.0, uFogFar - uFogNear), 0.0, 1.0);
  col = mix(col, uFogCol, fogF * 0.55);
  gl_FragColor = vec4(col, clamp(uWater, 0.0, 1.0));
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`;
const V8_WATER_MAT = new THREE.ShaderMaterial({ uniforms: V8_WATER_UNI, vertexShader: V8_WATER_VS, fragmentShader: V8_WATER_FS, transparent: true, depthWrite: false, toneMapped: true });
const V8_WATER_PLANE = new THREE.Mesh(new THREE.PlaneGeometry(260, ROAD_LEN), V8_WATER_MAT);
V8_WATER_PLANE.rotation.x = -Math.PI / 2;
V8_WATER_PLANE.position.set(0, -0.042, ROAD_CENTER_Z);
V8_WATER_PLANE.renderOrder = 0;
V8_WATER_PLANE.visible = false;
scene.add(V8_WATER_PLANE);

// puddles on the road (same sky reflection + ripples, elliptical mask)
const V8_PUDDLE_UNI = {
  uTime: V8_WATER_UNI.uTime, uDist: V8_WATER_UNI.uDist, uPuddle: { value: 0 },
  uSkyTop: V8_WATER_UNI.uSkyTop, uSkyMid: V8_WATER_UNI.uSkyMid, uSkyBot: V8_WATER_UNI.uSkyBot,
  uSunDir: V8_WATER_UNI.uSunDir, uSunCol: V8_WATER_UNI.uSunCol, uCamPos: V8_WATER_UNI.uCamPos,
  uCaustics: V8_WATER_UNI.uCaustics, uFoam: V8_WATER_UNI.uFoam, uDeep: V8_WATER_UNI.uDeep, uShallow: V8_WATER_UNI.uShallow
};
const V8_PUDDLE_FS = `
varying vec3 vW; varying vec2 vUv;
uniform float uTime, uDist, uPuddle, uCaustics;
uniform vec3 uDeep, uShallow, uSkyTop, uSkyMid, uSkyBot, uSunDir, uSunCol, uFoam, uCamPos;
${V8_CAUSTIC_GLSL}
void main(){
  vec2 c = vUv - 0.5;
  float r = length(c * vec2(1.0, 1.0)) * 2.0;
  float mask = smoothstep(1.0, 0.5, r);
  if (mask < 0.01) discard;
  float t = uTime;
  float rip = sin(r * 26.0 - t * 4.2) * 0.5 + 0.5;
  float dx = sin(c.x * 9.0 + t * 1.4) * 0.05 + cos(r * 12.0 - t * 2.6) * 0.035;
  float dz = cos(c.y * 9.0 - t * 1.2) * 0.05 + sin(r * 12.0 - t * 2.6) * 0.035;
  vec3 N = normalize(vec3(dx, 1.0, dz));
  vec3 V = normalize(uCamPos - vW);
  float ndv = clamp(dot(N, V), 0.0, 1.0);
  float fres = 0.34 + 0.66 * pow(1.0 - ndv, 3.0);
  vec3 R = reflect(-V, N); R.y = abs(R.y);
  float ry = clamp(R.y, 0.0, 1.0);
  vec3 sky = mix(uSkyBot, uSkyMid, smoothstep(0.0, 0.25, ry));
  sky = mix(sky, uSkyTop, smoothstep(0.2, 0.8, ry));
  float sd = max(dot(R, normalize(uSunDir)), 0.0);
  vec3 glint = uSunCol * (pow(sd, 160.0) * 2.2 + pow(sd, 10.0) * 0.3);
  float ca = v8caustic(vec2(vW.x, vW.z - uDist) * 0.085, t * 0.55);
  vec3 col = mix(mix(uDeep, uShallow, 0.78), sky, fres);
  col += glint * (0.4 + 0.6 * fres);
  col += uFoam * ca * uCaustics * 0.6;
  col += vec3(1.0) * rip * 0.08 * (1.0 - r);
  gl_FragColor = vec4(col, mask * uPuddle);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`;
const V8_PUDDLE_MAT = new THREE.ShaderMaterial({ uniforms: V8_PUDDLE_UNI, vertexShader: V8_WATER_VS, fragmentShader: V8_PUDDLE_FS, transparent: true, depthWrite: false, toneMapped: true });
const V8_PUDDLES = [];
{
  const pg = new THREE.CircleGeometry(1, 22);
  for (let i = 0; i < 14; i++) {
    const m = new THREE.Mesh(pg, V8_PUDDLE_MAT);
    m.rotation.x = -Math.PI / 2;
    m.position.set(rand(-3.4, 3.4), 0.024, rand(-150, 8));
    m.scale.set(rand(0.5, 1.25), rand(0.35, 1.15), 1);
    m.renderOrder = 1; m.visible = false;
    scene.add(m);
    V8_PUDDLES.push(m);
  }
}

// animated caustic light net over the road (wet floor shimmer)
const V8_CAUSTIC_UNI = { uTime: V8_WATER_UNI.uTime, uDist: V8_WATER_UNI.uDist, uCaustics: { value: 0 }, uColor: { value: new THREE.Color(0xffffff) }, uCamPos: V8_WATER_UNI.uCamPos };
const V8_CAUSTIC_MAT = new THREE.ShaderMaterial({
  uniforms: V8_CAUSTIC_UNI,
  vertexShader: V8_WATER_VS,
  fragmentShader: `
varying vec3 vW; varying vec2 vUv;
uniform float uTime, uDist, uCaustics; uniform vec3 uColor, uCamPos;
${V8_CAUSTIC_GLSL}
void main(){
  vec2 p = vec2(vW.x, vW.z - uDist);
  float c = v8caustic(p * 0.085, uTime * 0.55) + v8caustic(p * 0.055 + 3.0, uTime * 0.42) * 0.65;
  float edge = smoothstep(4.6, 2.4, abs(vW.x));
  float dist = length(uCamPos - vW);
  float fade = clamp(1.0 - dist / 85.0, 0.0, 1.0);
  float a = clamp(c, 0.0, 1.6) * uCaustics * edge * fade * 0.55;
  gl_FragColor = vec4(uColor * a, 1.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`,
  transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: true
});
const V8_CAUSTIC_PLANE = new THREE.Mesh(new THREE.PlaneGeometry(8.8, ROAD_LEN), V8_CAUSTIC_MAT);
V8_CAUSTIC_PLANE.rotation.x = -Math.PI / 2;
V8_CAUSTIC_PLANE.position.set(0, 0.02, ROAD_CENTER_Z);
V8_CAUSTIC_PLANE.renderOrder = 1;
V8_CAUSTIC_PLANE.visible = false;
scene.add(V8_CAUSTIC_PLANE);

// ---------------------------------------------------------------- 10) god rays (camera-attached volumetric shafts) + dust + haze
const V8_RAY_TEX = (function () {
  const base = makeCanvas(256, 512, (g, w, h) => {
    g.clearRect(0, 0, w, h);
    for (let i = 0; i < 9; i++) {
      const x0 = w * (0.16 + i * 0.085) + ((i % 3) - 1) * 6;
      const spread = (i - 4) * 0.055;
      const grd = g.createLinearGradient(w * 0.5, 0, w * 0.5 + spread * w, h);
      grd.addColorStop(0, 'rgba(255,255,255,0.34)');
      grd.addColorStop(0.5, 'rgba(255,255,255,0.13)');
      grd.addColorStop(1, 'rgba(255,255,255,0)');
      g.fillStyle = grd;
      g.beginPath();
      g.moveTo(x0 - 4 - i * 0.7, 0); g.lineTo(x0 + 4 + i * 0.7, 0);
      g.lineTo(x0 + spread * w * 1.5 + 34 + i * 4, h); g.lineTo(x0 + spread * w * 1.5 - 34 - i * 4, h);
      g.closePath(); g.fill();
    }
  });
  return softGlowTex(base, 5);
})();
const V8_RAYS = new THREE.Group();
V8_RAYS.position.set(0, 0, 0);
camera.add(V8_RAYS);
const V8_RAY_SPRITES = [];
for (let i = 0; i < 3; i++) {
  const mat = new THREE.SpriteMaterial({ map: V8_RAY_TEX, color: 0xfff2c4, transparent: true, opacity: 0, depthWrite: false, fog: false, blending: THREE.AdditiveBlending });
  const sp = new THREE.Sprite(mat);
  sp.position.set((i - 1) * 4.2, 13.2 - i * 0.6, -32 + i * 6);
  sp.scale.set(18 + i * 7, 22 + i * 3, 1);
  V8_RAYS.add(sp);
  V8_RAY_SPRITES.push({ sp, ph: i * 1.9, bx: sp.position.x, by: sp.position.y, bsx: sp.scale.x, bsy: sp.scale.y });
}
const V8_HAZE_MAT = new THREE.SpriteMaterial({ map: HALO_TEX, color: 0xffffff, transparent: true, opacity: 0, depthWrite: false, fog: false, blending: THREE.AdditiveBlending });
const V8_HAZE = new THREE.Sprite(V8_HAZE_MAT);
V8_HAZE.position.set(0, 3.4, -46);
V8_HAZE.scale.set(34, 8, 1);
camera.add(V8_HAZE);
const V8_DUST = [];
{
  const dm = new THREE.SpriteMaterial({ map: HALO_TEX, color: 0xffffff, transparent: true, opacity: 0, depthWrite: false, fog: false, blending: THREE.AdditiveBlending });
  for (let i = 0; i < 24; i++) {
    const sp = new THREE.Sprite(dm.clone());
    sp.position.set(rand(-9, 9), rand(0.5, 9), rand(-34, -4));
    const s = rand(0.14, 0.42);
    sp.scale.set(s, s, 1);
    sp.userData = { vx: rand(-0.15, 0.15), vy: rand(0.06, 0.28), bx: sp.position.x, ph: rand(0, 6) };
    camera.add(sp);
    V8_DUST.push(sp);
  }
}

// ---------------------------------------------------------------- 4) + 11) upgraded decor builders (kinds, AO, halos, neon sign)
const V8_SIGN_TEX = makeCanvas(256, 128, (g, w, h) => {
  g.clearRect(0, 0, w, h);
  g.save();
  g.shadowColor = 'rgba(140,225,255,.95)'; g.shadowBlur = 16;
  g.fillStyle = 'rgba(8,20,54,.94)';
  g.beginPath(); g.roundRect(10, 16, w - 20, h - 32, 22); g.fill();
  g.restore();
  g.lineWidth = 7; g.strokeStyle = '#8fe8ff'; g.shadowColor = '#8fe8ff'; g.shadowBlur = 18;
  g.beginPath(); g.roundRect(14, 20, w - 28, h - 40, 20); g.stroke();
  g.shadowBlur = 0;
  const star = (cx, cy, R) => {
    g.fillStyle = '#ffe14a';
    g.beginPath();
    for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + i * Math.PI / 5; const r = i % 2 ? R * 0.46 : R; const x = cx + Math.cos(a) * r, y = cy + Math.sin(a) * r; if (i) g.lineTo(x, y); else g.moveTo(x, y); }
    g.closePath(); g.fill();
  };
  star(58, h / 2, 27);
  star(112, h / 2, 15);
  g.strokeStyle = '#ffe14a'; g.lineWidth = 9; g.lineCap = 'round'; g.lineJoin = 'round';
  for (const dx of [0, 28]) { g.beginPath(); g.moveTo(w - 74 + dx, h / 2 - 20); g.lineTo(w - 50 + dx, h / 2); g.lineTo(w - 74 + dx, h / 2 + 20); g.stroke(); }
});
DECOR.sign = function (P) {
  const g = new THREE.Group();
  addMesh(g, GEO.cyl, P.pole || 0x5a5f75, 0, 0.9, 0, 0.075, 1.8, 0.075, { kind: 'metal' });
  addMesh(g, GEO.box, P.pole || 0x5a5f75, 0, 0.1, 0, 0.42, 0.2, 0.42, { kind: 'metal' });
  const board = new THREE.Group();
  board.position.set(0, 2.25, 0.06);
  const panelMat = new THREE.MeshBasicMaterial({ map: V8_SIGN_TEX, transparent: true, fog: true });
  const panel = new THREE.Mesh(V8_SIGN_GEO, panelMat);
  panel.position.z = 0.035; panel.castShadow = true;
  board.add(panel);
  const panelB = new THREE.Mesh(V8_SIGN_GEO, panelMat);
  panelB.position.z = -0.035; panelB.rotation.y = Math.PI;
  board.add(panelB);
  addMesh(board, GEO.box, 0x1a2a55, 0, 0, 0, 1.86, 0.9, 0.05, { kind: 'metal' });
  const halo = v8GlowSprite(P.ring != null ? P.ring : 0x8fe8ff, 3.4, 0.42);
  halo.position.set(0, 2.25, 0.1);
  g.add(halo);
  g.add(board);
  v8AddAO(g, 0.75, 0.42);
  return g;
};
DECOR.tree = function (P) {
  const g = new THREE.Group();
  const th = rand(1.6, 2.3);
  addMesh(g, GEO.cyl, P.trunk, 0, th * 0.38, 0, 0.2, th * 0.8, 0.2, { kind: 'wood' });
  addMesh(g, GEO.sph, P.leaf1, 0, th * 0.84, 0, 0.98, 0.88, 0.98, { kind: 'leaf' });
  addMesh(g, GEO.sph, P.leaf2, -0.5, th * 0.68, 0.22, 0.62, 0.56, 0.62, { kind: 'leaf' });
  addMesh(g, GEO.sph, P.leaf2, 0.52, th * 0.7, -0.18, 0.56, 0.5, 0.56, { kind: 'leaf' });
  addMesh(g, GEO.sph, P.leaf1, 0.08, th * 1.22, 0.05, 0.62, 0.56, 0.62, { kind: 'leaf' });
  addMesh(g, GEO.sph, P.flowerA, 0.42, th * 0.95, 0.72, 0.1, 0.1, 0.1, { kind: 'leaf' });
  addMesh(g, GEO.sph, P.flowerB, -0.58, th * 0.86, 0.62, 0.09, 0.09, 0.09, { kind: 'leaf' });
  v8AddAO(g, 1.15, 0.4);
  return g;
};
DECOR.pine = function (P) {
  const g = new THREE.Group();
  addMesh(g, GEO.cyl, P.trunk, 0, 0.45, 0, 0.18, 0.95, 0.18, { kind: 'wood' });
  addMesh(g, GEO.cone, P.pine1, 0, 1.3, 0, 1.08, 1.35, 1.08, { kind: 'leaf' });
  addMesh(g, GEO.cone, P.pine2, 0, 2.05, 0, 0.86, 1.15, 0.86, { kind: 'leaf' });
  addMesh(g, GEO.cone, P.pine1, 0, 2.7, 0, 0.62, 0.95, 0.62, { kind: 'leaf' });
  v8AddAO(g, 0.95, 0.4);
  return g;
};
DECOR.bush = function (P) {
  const g = new THREE.Group();
  addMesh(g, GEO.sph, P.leaf1, 0, 0.42, 0, 0.68, 0.55, 0.64, { kind: 'leaf' });
  addMesh(g, GEO.sph, P.leaf2, 0.5, 0.32, 0.15, 0.44, 0.38, 0.44, { kind: 'leaf' });
  addMesh(g, GEO.sph, P.leaf2, -0.48, 0.3, -0.1, 0.42, 0.36, 0.42, { kind: 'leaf' });
  v8AddAO(g, 0.78, 0.36);
  return g;
};
DECOR.flower = function (P) {
  const g = new THREE.Group();
  addMesh(g, GEO.cyl, P.leaf2, 0, 0.3, 0, 0.035, 0.6, 0.035, { kind: 'leaf' });
  addMesh(g, GEO.sph, P.leaf1, 0.14, 0.24, 0, 0.13, 0.05, 0.08, { kind: 'leaf' });
  addMesh(g, GEO.sph, P.flowerB, 0, 0.63, 0, 0.15, 0.12, 0.15, { kind: 'leaf' });
  for (let k = 0; k < 4; k++) {
    const a = k * Math.PI / 2 + 0.4;
    addMesh(g, GEO.sph, P.flowerA, Math.cos(a) * 0.24, 0.63, Math.sin(a) * 0.24, 0.15, 0.08, 0.15, { kind: 'leaf' });
  }
  v8AddAO(g, 0.36, 0.32);
  return g;
};
DECOR.cloud = function (P) {
  const g = new THREE.Group();
  const c = P.cloud;
  addMesh(g, GEO.sph, c, 0, 0.2, 0, 1.25, 0.85, 0.85, { kind: 'cloud' });
  addMesh(g, GEO.sph, c, -1.15, 0, 0.1, 0.85, 0.62, 0.7, { kind: 'cloud' });
  addMesh(g, GEO.sph, c, 1.1, -0.02, 0.05, 0.92, 0.66, 0.72, { kind: 'cloud' });
  addMesh(g, GEO.sph, c, 0.35, 0.72, 0, 0.78, 0.6, 0.62, { kind: 'cloud' });
  addMesh(g, GEO.sph, c, -0.35, -0.28, 0, 0.95, 0.42, 0.6, { kind: 'cloud' });
  return g;
};
DECOR.lamp = function (P) {
  const g = new THREE.Group();
  addMesh(g, GEO.cyl, P.pole, 0, 0.12, 0, 0.26, 0.24, 0.26, { kind: 'metal' });
  addMesh(g, GEO.cyl, P.pole, 0, 1.45, 0, 0.07, 2.7, 0.07, { kind: 'metal' });
  addMesh(g, GEO.sph, P.pole, 0, 2.78, 0, 0.3, 0.14, 0.3, { kind: 'metal' });
  addMesh(g, GEO.sph, P.lampGlow, 0, 2.62, 0, 0.24, 0.26, 0.24, { basic: true });
  const glow = v8GlowSprite(P.lampGlow, 3.3, 0.6);
  glow.position.set(0, 2.62, 0);
  g.add(glow);
  const glow2 = v8GlowSprite(P.lampGlow, 1.15, 0.85);
  glow2.position.set(0, 2.62, 0.02);
  g.add(glow2);
  v8AddAO(g, 0.7, 0.4);
  return g;
};
DECOR.palm = function (P) {
  const g = new THREE.Group();
  addMesh(g, GEO.cyl, P.sand, 0, 0.01, 0, 1.25, 0.05, 1.25, { kind: 'sand' });
  const t1 = addMesh(g, GEO.cyl, P.trunk, 0, 0.55, 0, 0.15, 1.1, 0.15, { kind: 'wood' }); t1.rotation.z = 0.08;
  const t2 = addMesh(g, GEO.cyl, P.trunk, 0.12, 1.35, 0, 0.135, 1.1, 0.135, { kind: 'wood' }); t2.rotation.z = 0.12;
  const t3 = addMesh(g, GEO.cyl, P.trunk, 0.28, 2.1, 0, 0.12, 0.9, 0.12, { kind: 'wood' }); t3.rotation.z = 0.18;
  for (let k = 0; k < 5; k++) {
    const a = k * TAU / 5 + 0.3;
    const leaf = addMesh(g, GEO.sph, k % 2 ? P.leaf1 : P.leaf2, 0.42 + Math.cos(a) * 0.85, 2.62, Math.sin(a) * 0.85, 0.98, 0.1, 0.3, { kind: 'leaf' });
    leaf.rotation.y = -a; leaf.rotation.z = -0.22;
  }
  addMesh(g, GEO.sph, P.trunk, 0.42, 2.5, 0, 0.14, 0.14, 0.14, { kind: 'wood' });
  addMesh(g, GEO.sph, P.trunk, 0.3, 2.48, 0.14, 0.12, 0.12, 0.12, { kind: 'wood' });
  v8AddAO(g, 1.15, 0.38);
  return g;
};
DECOR.wave = function (P) {
  const g = new THREE.Group();
  addMesh(g, GEO.sph, P.wave, 0, 0.1, 0, 1.7, 0.42, 0.95, { kind: 'water' });
  addMesh(g, GEO.sph, P.wave2, 0.45, 0.32, 0, 0.72, 0.24, 0.42, { kind: 'water' });
  addMesh(g, GEO.sph, P.wave2, -0.6, 0.27, 0.15, 0.48, 0.18, 0.32, { kind: 'water' });
  addMesh(g, GEO.sph, P.wave, 0.8, 0.05, 0.35, 1.0, 0.26, 0.6, { kind: 'water' });
  return g;
};
DECOR.buoy = function (P) {
  const g = new THREE.Group();
  addMesh(g, GEO.cyl, P.buoy1, 0, 0.16, 0, 0.34, 0.36, 0.34, { kind: 'metal' });
  addMesh(g, GEO.cyl, P.buoy2, 0, 0.36, 0, 0.3, 0.1, 0.3, { kind: 'metal' });
  addMesh(g, GEO.sph, P.buoy1, 0, 0.52, 0, 0.2, 0.24, 0.2, { kind: 'metal' });
  addMesh(g, GEO.cyl, P.buoy2, 0, 0.78, 0, 0.04, 0.4, 0.04, { kind: 'metal' });
  const halo = v8GlowSprite(0xff6b6b, 0.9, 0.55);
  halo.position.set(0, 1.0, 0);
  g.add(halo);
  return g;
};
DECOR.rock = function (P) {
  const g = new THREE.Group();
  const a = addMesh(g, GEO.dode, P.rock, 0, 0.48, 0, 0.78, 0.6, 0.7, { kind: 'rock' }); a.rotation.set(0.3, rand(0, 3), 0.2);
  const b = addMesh(g, GEO.dode, P.rock2, 0.62, 0.26, 0.15, 0.42, 0.34, 0.4, { kind: 'rock' }); b.rotation.set(0.8, rand(0, 3), 0.4);
  v8AddAO(g, 1.0, 0.42);
  return g;
};
DECOR.mountain = function (P) {
  const g = new THREE.Group();
  const h = rand(6.5, 9.5), r = h * 0.62;
  addMesh(g, GEO.coneLo, P.mount1, 0, h / 2, 0, r, h, r, { kind: 'rock' });
  addMesh(g, GEO.coneLo, P.snow, 0, h * 0.86, 0, r * 0.32, h * 0.27, r * 0.32, { kind: 'rock' });
  addMesh(g, GEO.coneLo, P.mount2, r * 0.75, h * 0.3, -1.5, r * 0.55, h * 0.6, r * 0.55, { kind: 'rock' });
  return g;
};
DECOR.planet = function (P) {
  const g = new THREE.Group();
  const r = rand(0.85, 1.3);
  addMesh(g, GEO.sph, P.planet1, 0, 0, 0, r, r, r, { kind: 'planet' });
  const stripe = addMesh(g, GEO.sph, P.planet2, 0, r * 0.12, 0, r * 0.92, r * 0.28, r * 0.92, { kind: 'planet' }); stripe.rotation.z = 0.3;
  const ring = addMesh(g, V8_PLANET_RING_GEO, P.ring, 0, 0, 0, r, r, r, { kind: 'crystal' });
  ring.rotation.x = 1.22; ring.rotation.z = 0.2;
  addMesh(g, GEO.sph, P.planet2, r * 1.6, r * 0.6, 0.2, r * 0.22, r * 0.22, r * 0.22, { kind: 'planet' });
  const halo = v8GlowSprite(P.ring, r * 3.6, 0.3);
  g.add(halo);
  return g;
};
DECOR.planetMini = function (P) {
  const g = new THREE.Group();
  addMesh(g, GEO.sph, P.planet2, 0, 0, 0, 0.6, 0.6, 0.6, { kind: 'planet' });
  addMesh(g, GEO.sph, P.planet1, 0.12, 0.14, 0.3, 0.34, 0.2, 0.2, { kind: 'planet' });
  return g;
};
DECOR.asteroid = function (P) {
  const g = new THREE.Group();
  const a = addMesh(g, GEO.dode, P.rock, 0, 0, 0, 0.62, 0.5, 0.55, { kind: 'rock' }); a.rotation.set(rand(0, 3), rand(0, 3), 0);
  const b = addMesh(g, GEO.dode, P.rock2, 0.55, 0.28, 0.1, 0.3, 0.26, 0.28, { kind: 'rock' }); b.rotation.set(rand(0, 3), rand(0, 3), 0);
  return g;
};
DECOR.crystal = function (P) {
  const g = new THREE.Group();
  const a = addMesh(g, GEO.octa, P.crystal, 0, 0.7, 0, 0.36, 0.95, 0.36, { kind: 'crystal' });
  const b = addMesh(g, GEO.octa, P.crystal2, 0.45, 0.45, 0.1, 0.26, 0.66, 0.26, { kind: 'crystal' }); b.rotation.z = 0.28;
  const c = addMesh(g, GEO.octa, P.crystal, -0.4, 0.36, -0.1, 0.22, 0.5, 0.22, { kind: 'crystal' }); c.rotation.z = -0.3;
  addMesh(g, GEO.sph, P.crystal2, 0, 0.12, 0, 0.5, 0.12, 0.5, { kind: 'crystal' });
  const halo = v8GlowSprite(P.crystal, 2.3, 0.45);
  halo.position.set(0, 0.8, 0);
  g.add(halo);
  v8AddAO(g, 0.85, 0.36);
  return g;
};
DECOR.crater = function (P) {
  const g = new THREE.Group();
  const rim = addMesh(g, GEO.torus, P.rock2, 0, 0.04, 0, 1.2, 1.2, 0.5, { kind: 'rock' });
  rim.rotation.x = Math.PI / 2;
  addMesh(g, GEO.sph, P.rock, 0, -0.08, 0, 1.0, 0.18, 1.0, { kind: 'rock' });
  return g;
};
DECOR.volcano = function (P) {
  const g = new THREE.Group();
  addMesh(g, GEO.coneLo, P.mount1, 0, 1.0, 0, 2.6, 2.0, 2.6, { kind: 'rock' });
  addMesh(g, GEO.sph, P.glow, 0, 2.02, 0, 0.62, 0.22, 0.62, { basic: true });
  const l1 = addMesh(g, GEO.sph, P.glow, 0.5, 1.3, 1.3, 0.22, 0.62, 0.16, { basic: true }); l1.rotation.z = 0.35;
  const l2 = addMesh(g, GEO.sph, P.glow, -0.45, 0.95, 1.45, 0.18, 0.5, 0.14, { basic: true }); l2.rotation.z = -0.3;
  const halo = v8GlowSprite(P.glow, 3.2, 0.5);
  halo.position.set(0, 2.1, 0);
  g.add(halo);
  return g;
};
DECOR.pillar = function (P) {
  const g = new THREE.Group();
  const h = rand(2.4, 3.8);
  addMesh(g, GEO.box, P.mount1, 0, h / 2, 0, 0.72, h, 0.72, { kind: 'stone' });
  addMesh(g, GEO.box, P.mount2, 0, h + 0.1, 0, 0.92, 0.24, 0.92, { kind: 'stone' });
  const b = addMesh(g, GEO.box, P.mount2, 1.25, h * 0.3, 0.2, 0.5, h * 0.6, 0.5, { kind: 'stone' });
  b.rotation.z = 0.06;
  v8AddAO(g, 1.05, 0.44);
  return g;
};
// neon signs on the night / space / ring-planet stages ("간판 불빛이 번지게")
STAGES[1].decor.push('sign', 'sign');
STAGES[4].decor.push('sign', 'sign');
STAGES[10].decor.push('sign');
STAGES[11].decor.push('sign');
STAGES[12].decor.push('sign', 'lamp');

// drop glow entries whose sprite left the scene (decor slots are rebuilt continuously as they scroll past)
let v8GlowPruneT = 0;
function v8GlowAlive(sp) { let o = sp; while (o) { if (o === scene) return true; o = o.parent; } return false; }
function v8PruneGlows() {
  if (V8_GLOWS.length < 90) return;
  for (let i = V8_GLOWS.length - 1; i >= 0; i--) {
    if (!v8GlowAlive(V8_GLOWS[i].sp)) V8_GLOWS.splice(i, 1);
  }
}

// ---------------------------------------------------------------- expose shadows helper
function v8ShadowsOn(root) {
  if (!root || !V8_STATE.shadows) return;
  root.traverse(o => {
    if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; }
  });
}

// ---------------------------------------------------------------- 6) + 9) snake plush materials (cloth roughness, rim, subsurface)
function v8PatchSnakeMat(mat, opts) {
  opts = opts || {};
  if (!mat || !mat.isMeshStandardMaterial) return mat;
  try {
    if (opts.loop) {
      mat.roughness = 0.42; mat.metalness = 0.35; mat.envMapIntensity = 0.45;
      v8PatchStd(mat, { rim: 0.45, rimPower: 2.2 });
    } else {
      mat.roughnessMap = V8_TEX.clothRough;
      mat.roughness = 1.0;
      mat.bumpScale = 0.024;
      mat.envMapIntensity = 0.09;
      v8PatchStd(mat, { rim: 0.55, rimPower: 2.15, trans: 0.34, transColor: 0xcaf2ff });
    }
    mat.needsUpdate = true;
  } catch (e) {}
  return mat;
}

// ---------------------------------------------------------------- DOM grade + film grain layers
const V8_EL_GRADE = document.getElementById('fx-grade');
const V8_EL_GRAIN = document.getElementById('fx-grain');
(function () {
  try {
    if (V8_EL_GRAIN) {
      const c = document.createElement('canvas'); c.width = 96; c.height = 96;
      const g = c.getContext('2d'); const img = g.createImageData(96, 96); const rnd = v8rng(31337);
      for (let i = 0; i < img.data.length; i += 4) {
        const v = 128 + Math.floor((rnd() - 0.5) * 150);
        img.data[i] = v; img.data[i + 1] = v; img.data[i + 2] = v; img.data[i + 3] = 255;
      }
      g.putImageData(img, 0, 0);
      V8_EL_GRAIN.style.backgroundImage = 'url(' + c.toDataURL('image/png') + ')';
      V8_EL_GRAIN.style.opacity = V8_Q.tier === 'high' ? '0.055' : '0.04';
    }
  } catch (e) {}
})();

// ---------------------------------------------------------------- theme application (called from applyTheme)
function v8ApplyTheme(A, B, t) {
  try {
    const ia = clamp((G.stageVisualPrev | 0), 0, V8_STAGE.length - 1), ib = clamp((G.stageVisual | 0), 0, V8_STAGE.length - 1);
    const SA = V8_STAGE[ia] || V8_STAGE[0], SB = V8_STAGE[ib] || V8_STAGE[0];
    const ts = smooth(t);
    // v8.2: road / ground / curb colours & textures are owned by the stage floor themes (02c-floor.js, v8FloorFrame)
    V8_STATE.roadMat.color.setHex(0xffffff);
    V8_STATE.groundMat.color.setHex(0xffffff);
    // 12) ACES exposure per stage
    V8_STATE.exp = lerp(SA.exp, SB.exp, ts);
    if (V8_STATE.toneMapping) renderer.toneMappingExposure = V8_STATE.exp;
    // sun direction (shared by key light, shadows, water glint, translucency)
    const sx = lerp(SA.sun[0], SB.sun[0], ts), sy = lerp(SA.sun[1], SB.sun[1], ts), sz = lerp(SA.sun[2], SB.sun[2], ts);
    V8_STATE.sunDir.set(sx, sy, sz).normalize();
    V8_WATER_UNI.uSunDir.value.copy(V8_STATE.sunDir);
    // water / puddle / caustic intensities
    V8_STATE.water = lerp(SA.water, SB.water, ts);
    V8_STATE.puddle = lerp(SA.puddle, SB.puddle, ts);
    V8_STATE.caustic = lerp(SA.caustic, SB.caustic, ts);
    V8_WATER_UNI.uWater.value = V8_STATE.water;
    V8_WATER_UNI.uCaustics.value = V8_STATE.caustic;
    V8_PUDDLE_UNI.uPuddle.value = V8_STATE.puddle;
    V8_CAUSTIC_UNI.uCaustics.value = V8_STATE.caustic;
    V8_WATER_UNI.uDeep.value.setHex(numMix(SA.deep, SB.deep, ts));
    V8_WATER_UNI.uShallow.value.setHex(numMix(SA.shallow, SB.shallow, ts));
    V8_WATER_UNI.uFoam.value.setHex(numMix(SA.foam, SB.foam, ts));
    V8_WATER_UNI.uSkyTop.value.set(strMix(A.sky[0], B.sky[0], ts));
    V8_WATER_UNI.uSkyMid.value.set(strMix(A.sky[1], B.sky[1], ts));
    V8_WATER_UNI.uSkyBot.value.set(strMix(A.sky[2], B.sky[2], ts));
    V8_WATER_UNI.uSunCol.value.setHex(numMix(A.dir, B.dir, ts));
    V8_WATER_UNI.uRingK.value = lerp(SA.ringK, SB.ringK, ts);
    V8_WATER_UNI.uRingCol.value.setHex(numMix(SA.ringCol, SB.ringCol, ts));
    V8_WATER_UNI.uFogCol.value.setHex(numMix(A.fog, B.fog, ts));
    V8_WATER_UNI.uFogNear.value = lerp(A.fogNear == null ? 50 : A.fogNear, B.fogNear == null ? 50 : B.fogNear, ts);
    V8_WATER_UNI.uFogFar.value = lerp(A.fogFar == null ? 170 : A.fogFar, B.fogFar == null ? 170 : B.fogFar, ts);
    V8_CAUSTIC_UNI.uColor.value.setHex(numMix(A.dir, B.dir, ts));
    V8_HAZE_MAT.color.setHex(numMix(A.fog, B.fog, ts));
    V8_STATE.rayCol = numMix(SA.ray, SB.ray, ts);
    V8_STATE.rayOp = lerp(SA.rayOp, SB.rayOp, ts);
    for (const r of V8_RAY_SPRITES) r.sp.material.color.setHex(V8_STATE.rayCol);
    for (const d of V8_DUST) d.material.color.setHex(V8_STATE.rayCol);
    // 9) fresnel rim colors follow stage rim light
    const LA = STAGE_LIGHT[ia] || STAGE_LIGHT[0], LB = STAGE_LIGHT[ib] || STAGE_LIGHT[0];
    // ACES compresses highlights, so key/fill energy is scaled down to keep the v7 pastel palette
    hemi.intensity = lerp(LA.hemi, LB.hemi, ts) * 0.68;
    dirLight.intensity = lerp(LA.dir, LB.dir, ts) * 0.72;
    fillLight.intensity *= 0.45;
    const rimHex = numMix(LA.rim, LB.rim, ts);
    const rimK = lerp(LA.rimI, LB.rimI, ts);
    const rimScale = 0.5 + rimK * 0.72;
    for (const e of V8_RIM_LIST) {
      e.uRimColor.value.setHex(rimHex);
      e.uRimStrength.value = e.baseRim * rimScale;
    }
    // 12) subtle color grading overlay
    const gTop = strMix('#' + SA.gradeTop.toString(16).padStart(6, '0'), '#' + SB.gradeTop.toString(16).padStart(6, '0'), ts);
    const gBot = strMix('#' + SA.gradeBot.toString(16).padStart(6, '0'), '#' + SB.gradeBot.toString(16).padStart(6, '0'), ts);
    const gOp = lerp(SA.gradeOp, SB.gradeOp, ts);
    const gKey = gTop + gBot + gOp.toFixed(3);
    if (V8_EL_GRADE && gKey !== V8_STATE.gradeKey) {
      V8_STATE.gradeKey = gKey;
      V8_EL_GRADE.style.background = 'linear-gradient(180deg,' + gTop + ' 0%, rgba(255,255,255,0) 40%, ' + gBot + ' 100%)';
      V8_EL_GRADE.style.opacity = gOp.toFixed(3);
    }
    // environment reflection cube for this stage
    v8SetEnv(t > 0.5 ? ib : ia);
  } catch (e) { console.warn('[v8] theme', e && e.message); }
}

// ---------------------------------------------------------------- per-frame update (called from frame() before render)
const _v8v = new THREE.Vector3();
function v8Frame(dt) {
  if (!V8_STATE.ready) return;
  try {
    const t = G.time;
    const playing = G.state === 'playing';
    const speed = playing ? (G.speed || 0) : 0;   // paused / title: freeze world scroll (v8.2)
    const dist = G.dist || 0;
    V8_STATE.time = t; V8_STATE.dist = dist;
    // v8.2: scroll road/ground/curb textures (and puddles) in world-distance space so the floor moves with G.dist
    if (typeof v8FloorFrame === 'function') v8FloorFrame(dt, dist);
    V8_WATER_UNI.uTime.value = t;
    V8_WATER_UNI.uDist.value = dist;
    V8_WATER_UNI.uCamPos.value.copy(camera.position);

    // key light + shadow target follow the player; light direction = stage sun
    const sun = V8_STATE.sunDir;
    const title = G.state === 'title';
    const tg = V8_STATE.sunTarget;
    if (tg) {
      tg.position.set(title ? 0 : G.px * 0.35, 0, title ? 3 : -24);
      dirLight.position.set(tg.position.x + sun.x * 42, sun.y * 42, tg.position.z + sun.z * 42);
    }
    if (rimLight) {
      rimLight.position.set(-sun.x * 0.9, 8.5, -Math.abs(sun.z) * 1.4 - 7);
    }
    // view-space light dir for translucency / rim shader
    camera.updateMatrixWorld();
    _v8v.copy(sun);
    camera.matrixWorldInverse.copy(camera.matrixWorld).invert();
    _v8v.transformDirection(camera.matrixWorldInverse).normalize();
    V8_LIGHTDIR_VIEW.value.copy(_v8v);

    // 7) ocean / ice water surface
    const wAmt = V8_STATE.water;
    const showWater = !title && wAmt > 0.015;
    V8_WATER_PLANE.visible = showWater;
    // 8) puddles + caustic light net on the road
    const showPud = !title && V8_STATE.puddle > 0.02;
    for (let i = 0; i < V8_PUDDLES.length; i++) {
      const p = V8_PUDDLES[i];
      p.visible = showPud;
      if (!showPud) continue;
      // v8.2: puddle z is derived from world distance (G.dist) — freezes on pause, never slips against the road scroll
      const u = p.userData;
      if (u.d0 == null) { u.d0 = p.position.z; u.span = 178; }
      p.position.z = ((u.d0 + dist + 165) % u.span + u.span) % u.span - 165;
    }
    V8_CAUSTIC_PLANE.visible = !title && V8_STATE.caustic > 0.012;

    // 10) god rays, haze, drifting dust motes (camera-attached)
    const rayOn = !title ? V8_STATE.rayOp : V8_STATE.rayOp * 0.85;
    V8_RAYS.visible = rayOn > 0.01;
    if (V8_RAYS.visible) {
      const k = typeof skyCamK === 'number' ? skyCamK : 1;
      V8_RAYS.scale.setScalar(k);
      const side = sun.x >= 0 ? 1 : -1;
      V8_RAYS.position.x = side * 2.2 * k;
      for (const r of V8_RAY_SPRITES) {
        const w = 0.86 + 0.14 * Math.sin(t * 0.7 + r.ph);
        r.sp.material.opacity = rayOn * w;
        r.sp.scale.set(r.bsx * (0.96 + 0.05 * Math.sin(t * 0.5 + r.ph)), r.bsy * (0.98 + 0.03 * Math.sin(t * 0.43 + r.ph)), 1);
        r.sp.position.x = r.bx + Math.sin(t * 0.21 + r.ph) * 0.8;
      }
    }
    V8_HAZE.visible = V8_STATE.rayOp > 0.01;
    if (V8_HAZE.visible) {
      V8_HAZE.material.opacity = (title ? 0.045 : 0.03) + V8_STATE.rayOp * 0.22;
      V8_HAZE.scale.set(34 * (typeof skyCamK === 'number' ? skyCamK : 1), 8, 1);
      V8_HAZE.position.y = title ? 3.8 : 3.4;
    }
    const dustOn = rayOn > 0.05 && !(V8_Q.tier === 'low');
    for (let i = 0; i < V8_DUST.length; i++) {
      const d = V8_DUST[i]; d.visible = dustOn;
      if (!dustOn) continue;
      const u = d.userData;
      d.position.x += (u.vx + Math.sin(t * 0.5 + u.ph) * 0.12) * dt;
      d.position.y += u.vy * dt;
      d.position.z += speed * dt * 0.35;
      if (d.position.y > 9.5) { d.position.y = 0.4; d.position.x = rand(-9, 9); }
      if (d.position.z > -3) { d.position.z = -34; d.position.x = rand(-9, 9); }
      d.material.opacity = rayOn * (0.45 + 0.35 * Math.sin(t * 1.3 + u.ph));
    }
    // 11) flickering emissive halos (lamps, signs, crystals)
    v8GlowPruneT -= dt;
    if (v8GlowPruneT <= 0) { v8GlowPruneT = 1.5; v8PruneGlows(); }
    for (let i = 0; i < V8_GLOWS.length; i++) {
      const g = V8_GLOWS[i];
      if (!g.sp.parent) continue;
      g.sp.material.opacity = g.base * (0.86 + 0.14 * Math.sin(t * 2.3 + g.ph));
    }
    // FPS guardrail (real hardware only): step down quality if sustained slow frames
    if (!V8_Q.software && playing && V8_STATE.degrade < 2) {
      V8_STATE.slowAcc += dt; V8_STATE.slowT += 1;
      if (V8_STATE.slowT >= 120) {
        const avg = V8_STATE.slowAcc / V8_STATE.slowT;
        V8_STATE.slowAcc = 0; V8_STATE.slowT = 0;
        if (avg > 0.036) {
          V8_STATE.degrade++;
          // NOTE: never flip renderer.shadowMap.enabled / light.castShadow at runtime — that forces every
          // material to recompile (stutter / GL errors on weak drivers). We only lower resolution and,
          // as a last step, freeze the shadow map (no per-frame shadow pass) — no shader recompiles.
          if (V8_STATE.degrade === 1) {
            try {
              if (dirLight.shadow && dirLight.shadow.mapSize.x > 1024) {
                if (dirLight.shadow.map) { dirLight.shadow.map.dispose(); dirLight.shadow.map = null; }
                V8_Q.shadowSize = 1024; dirLight.shadow.mapSize.set(1024, 1024);
              }
            } catch (e) {}
            try { resize(); } catch (e) {}
          } else if (V8_STATE.degrade === 2) {
            try { renderer.shadowMap.autoUpdate = false; } catch (e) {}
            try { resize(); } catch (e) {}
          }
        }
      }
    }
  } catch (e) { if (!V8_STATE._errOnce) { V8_STATE._errOnce = true; console.warn('[v8] frame', e && e.message); } }
}

function v8Info() {
  return {
    tier: V8_Q.tier, software: V8_Q.software, mobile: V8_Q.mobile, renderer: V8_Q.renderer,
    shadows: V8_STATE.shadows, shadowSize: V8_STATE.shadowSize || V8_Q.shadowSize,
    toneMapping: V8_STATE.toneMapping, exposure: +V8_STATE.exp.toFixed(3),
    water: +V8_STATE.water.toFixed(2), puddle: +V8_STATE.puddle.toFixed(2), caustic: +V8_STATE.caustic.toFixed(2),
    rayOp: +V8_STATE.rayOp.toFixed(2), ringK: +V8_WATER_UNI.uRingK.value.toFixed(2),
    sun: V8_STATE.sunDir.toArray().map(v => +v.toFixed(2)),
    grade: V8_STATE.gradeKey, degrade: V8_STATE.degrade,
    rimCount: V8_RIM_LIST.length, glowCount: V8_GLOWS.length,
    waterVisible: V8_WATER_PLANE.visible, causticVisible: V8_CAUSTIC_PLANE.visible,
    puddlesVisible: V8_PUDDLES.filter(p => p.visible).length
  };
}
// tuning / verification handle (harmless for players)
window.__v8 = {
  state: V8_STATE, q: V8_Q, stage: V8_STAGE, rays: V8_RAYS, raySprites: V8_RAY_SPRITES, haze: V8_HAZE,
  dust: V8_DUST, waterPlane: V8_WATER_PLANE, waterUni: V8_WATER_UNI, puddleUni: V8_PUDDLE_UNI,
  puddles: V8_PUDDLES, causticPlane: V8_CAUSTIC_PLANE, causticUni: V8_CAUSTIC_UNI,
  elGrade: V8_EL_GRADE, elGrain: V8_EL_GRAIN, rimList: V8_RIM_LIST, glows: V8_GLOWS, aoGeo: V8_AO_GEO, shadowTex: SHADOW_TEX, rayTex: V8_RAY_TEX,
  dirLight: dirLight, hemi: hemi, rimLight: rimLight, roadMat: V8_STATE.roadMat, groundMat: V8_STATE.groundMat,
  curbMat: V8_STATE.curbMat, applyTheme: function () { applyTheme(); }, info: v8Info
};
