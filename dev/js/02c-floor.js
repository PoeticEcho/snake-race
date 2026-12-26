// ================================================================ v8.2 stage floor themes (13 stages)
// Every stage gets its own procedural road + ground albedo (512x256 / 256x256 canvas, lazily built
// per stage and cached) plus its own PBR feel (bumpScale / roughness / env / metalness) and curb colour.
// Scrolling: all tiled floor textures move in world-distance space — offset.y = scrollDist / tileLength
// (tile = ROAD_LEN / repeat.y) — so the dashed lanes, paw prints, stains and ground pattern rush toward
// the player at exactly the pace of G.dist (boost / speed cookie / stage speed all show up immediately).
// During a stage change (G.themeT 0→1, 1.5s) the incoming theme fades in on a transparent overlay
// mesh group, then takes over the main materials — no hard cut.

// ---------------------------------------------------------------- small canvas helpers
function fBlob(g, x, y, rx, ry, rgb, a, rot) {
  const r = Math.max(rx, ry);
  const gr = g.createRadialGradient(x, y, 0, x, y, r);
  gr.addColorStop(0, 'rgba(' + rgb + ',' + a + ')');
  gr.addColorStop(0.6, 'rgba(' + rgb + ',' + (a * 0.55).toFixed(3) + ')');
  gr.addColorStop(1, 'rgba(' + rgb + ',0)');
  g.fillStyle = gr;
  g.beginPath(); g.ellipse(x, y, rx, ry, rot || 0, 0, TAU); g.fill();
}
function fPaw(g, x, y, s, color) {
  g.fillStyle = color;
  g.beginPath(); g.ellipse(x, y, 8.8 * s, 6.8 * s, 0, 0, TAU); g.fill();
  for (const p of [[-8.8, -8.4], [0, -11.2], [8.8, -8.4]]) { g.beginPath(); g.ellipse(x + p[0] * s, y + p[1] * s, 3.6 * s, 4.6 * s, 0, 0, TAU); g.fill(); }
}
// road markings: crevice AO → optional neon under-glow → edge lines → dashed lane dividers → paw prints
function fLines(g, w, h, o) {
  o = o || {};
  for (const side of [0, 1]) {
    const gr = g.createLinearGradient(side ? w : 0, 0, side ? w - w * 0.11 : w * 0.11, 0);
    gr.addColorStop(0, 'rgba(0,0,0,' + (o.ao == null ? 0.32 : o.ao) + ')');
    gr.addColorStop(0.45, 'rgba(0,0,0,0.10)'); gr.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = gr; g.fillRect(side ? w - w * 0.11 : 0, 0, w * 0.11, h);
  }
  const marks = (gg) => {
    gg.fillRect(8, 0, 14, h); gg.fillRect(w - 22, 0, 14, h);
    for (const x of [Math.round(w / 3), Math.round(w * 2 / 3)]) {
      for (let y = 5; y < h; y += 68) { gg.beginPath(); gg.roundRect(x - 5, y, 10, 36, 5); gg.fill(); }
    }
  };
  if (o.glow) { g.save(); g.shadowColor = o.glow; g.shadowBlur = o.glowBlur || 12; g.fillStyle = o.glow; marks(g); g.restore(); }
  g.fillStyle = o.edge || 'rgba(255,252,244,.95)'; g.fillRect(8, 0, 14, h); g.fillRect(w - 22, 0, 14, h);
  g.fillStyle = o.dash || 'rgba(255,253,246,.94)';
  for (const x of [Math.round(w / 3), Math.round(w * 2 / 3)]) {
    for (let y = 5; y < h; y += 68) { g.beginPath(); g.roundRect(x - 5, y, 10, 36, 5); g.fill(); }
  }
  if (o.paw) {
    fPaw(g, w * 0.5, 52, 1.3, o.paw); fPaw(g, w * 0.5 + 4, 120, 1.1, o.paw);
    fPaw(g, w * 0.25, 178, 1.1, o.paw); fPaw(g, w * 0.75, 230, 1.1, o.paw);
  }
}
function fWavy(g, w, y0, amp, per, ph, lw, style, step) {
  g.strokeStyle = style; g.lineWidth = lw; g.lineCap = 'round';
  g.beginPath();
  const s = step || 6;
  for (let x = 0; x <= w; x += s) {
    const y = y0 + Math.sin((x / w) * TAU * per + ph) * amp;
    if (x === 0) g.moveTo(x, y); else g.lineTo(x, y);
  }
  g.stroke();
}

// ---------------------------------------------------------------- 0 · 낮 — 따뜻한 밝은 산책로 (석재 + 잔디·들꽃)
function floorRoadDay(g, w, h) {
  const rnd = v8rng(101), rowH = h / 4, colW = w / 4;
  g.fillStyle = '#d3b984'; g.fillRect(0, 0, w, h);   // paver seams
  for (let r = 0; r < 4; r++) {
    const off = (r % 2) * (colW / 2);
    for (let c = -1; c < 5; c++) {
      const x = c * colW + off + 2, y = r * rowH + 2, t = rnd();
      g.fillStyle = t < 0.34 ? '#ecd7a8' : (t < 0.67 ? '#e6cf9d' : '#f1dfb5');
      g.beginPath(); g.roundRect(x, y, colW - 4, rowH - 4, 7); g.fill();
      g.fillStyle = 'rgba(255,250,232,.32)'; g.beginPath(); g.roundRect(x + 4, y + 3, colW - 12, 4, 2); g.fill();
      g.fillStyle = 'rgba(120,90,48,.16)'; g.fillRect(x + 3, y + rowH - 8, colW - 9, 2.5);
    }
  }
  for (let i = 0; i < 34; i++) fBlob(g, rnd() * w, rnd() * h, 12 + rnd() * 42, 8 + rnd() * 20, rnd() < 0.55 ? '120,92,50' : '255,250,232', 0.07 + rnd() * 0.09, rnd() * 3);
  for (let i = 0; i < 1100; i++) { g.fillStyle = rnd() < 0.5 ? 'rgba(255,250,236,.12)' : 'rgba(108,78,40,.11)'; const s = 0.6 + rnd() * 1.8; g.fillRect(rnd() * w, rnd() * h, s, s); }
  v8Grain(g, w, h, 9, 901);
}
function floorGroundDay(g, w, h) {
  const rnd = v8rng(202);
  g.fillStyle = '#77cc56'; g.fillRect(0, 0, w, h);
  for (let i = 0; i < 26; i++) fBlob(g, rnd() * w, rnd() * h, 14 + rnd() * 34, 10 + rnd() * 26, rnd() < 0.5 ? '150,232,110' : '58,148,58', 0.20 + rnd() * 0.16, rnd() * 3);
  const blades = ['rgba(70,166,60,.66)', 'rgba(110,215,92,.6)', 'rgba(54,138,56,.62)', 'rgba(152,236,120,.5)'];
  for (let i = 0; i < 900; i++) {
    const x = rnd() * w, y = rnd() * h, l = 4 + rnd() * 7, a = (rnd() - 0.5) * 0.9;
    g.strokeStyle = blades[(rnd() * 4) | 0]; g.lineWidth = 1 + rnd() * 1.1; g.lineCap = 'round';
    g.beginPath(); g.moveTo(x, y); g.lineTo(x + Math.sin(a) * l, y - Math.cos(a) * l); g.stroke();
  }
  const fcols = ['255,255,255', '255,238,120', '255,160,200', '184,222,255'];
  for (let i = 0; i < 46; i++) {
    const x = rnd() * w, y = rnd() * h;
    g.fillStyle = 'rgba(' + fcols[(rnd() * 4) | 0] + ',.95)';
    for (let k = 0; k < 5; k++) { const a = k * TAU / 5; g.beginPath(); g.arc(x + Math.cos(a) * 2.6, y + Math.sin(a) * 2.6, 1.7, 0, TAU); g.fill(); }
    g.fillStyle = 'rgba(255,200,60,.95)'; g.beginPath(); g.arc(x, y, 1.3, 0, TAU); g.fill();
  }
  v8Grain(g, w, h, 11, 902);
}

// ---------------------------------------------------------------- 1 · 밤 — 남색 달빛 자갈·조약돌 길
function floorRoadNight(g, w, h) {
  const rnd = v8rng(111), cols = ['#3f5087', '#475b96', '#344370', '#52669f', '#3a4a80'];
  g.fillStyle = '#1c264c'; g.fillRect(0, 0, w, h);   // dark grout
  const cw = w / 8, ch = h / 4;
  for (let r = 0; r < 4; r++) {
    const off = (r % 2) * (cw / 2);
    for (let c = -1; c < 9; c++) {
      const x = c * cw + off + 2.5, y = r * ch + 2.5;
      g.fillStyle = cols[(rnd() * cols.length) | 0];
      g.beginPath(); g.roundRect(x, y, cw - 5, ch - 5, 8 + rnd() * 5); g.fill();
      g.fillStyle = 'rgba(190,215,255,.17)'; g.beginPath(); g.roundRect(x + 4, y + 4, cw - 14, 5, 3); g.fill();
    }
  }
  for (let i = 0; i < 6; i++) fBlob(g, rnd() * w, rnd() * h, 30 + rnd() * 60, 12 + rnd() * 22, '170,200,255', 0.15 + rnd() * 0.10, 0);
  for (let i = 0; i < 130; i++) { g.fillStyle = 'rgba(220,235,255,' + (0.25 + rnd() * 0.5).toFixed(2) + ')'; g.beginPath(); g.arc(rnd() * w, rnd() * h, 0.8 + rnd() * 1.6, 0, TAU); g.fill(); }
  v8Grain(g, w, h, 8, 911);
}
function floorGroundNight(g, w, h) {
  const rnd = v8rng(212);
  g.fillStyle = '#1a2c54'; g.fillRect(0, 0, w, h);
  for (let i = 0; i < 22; i++) fBlob(g, rnd() * w, rnd() * h, 16 + rnd() * 34, 10 + rnd() * 24, rnd() < 0.5 ? '42,72,128' : '12,22,48', 0.3, rnd() * 3);
  const blades = ['rgba(40,74,128,.7)', 'rgba(54,96,150,.6)', 'rgba(22,42,82,.75)', 'rgba(78,120,180,.45)'];
  for (let i = 0; i < 760; i++) {
    const x = rnd() * w, y = rnd() * h, l = 4 + rnd() * 7, a = (rnd() - 0.5) * 0.9;
    g.strokeStyle = blades[(rnd() * 4) | 0]; g.lineWidth = 1 + rnd() * 1.1; g.lineCap = 'round';
    g.beginPath(); g.moveTo(x, y); g.lineTo(x + Math.sin(a) * l, y - Math.cos(a) * l); g.stroke();
  }
  for (let i = 0; i < 70; i++) { g.fillStyle = 'rgba(205,228,255,' + (0.3 + rnd() * 0.6).toFixed(2) + ')'; g.beginPath(); g.arc(rnd() * w, rnd() * h, 0.7 + rnd() * 1.5, 0, TAU); g.fill(); }
  for (let i = 0; i < 10; i++) { const x = rnd() * w, y = rnd() * h; fBlob(g, x, y, 7, 6, '190,255,170', 0.55, 0); g.fillStyle = 'rgba(235,255,200,.95)'; g.beginPath(); g.arc(x, y, 1.4, 0, TAU); g.fill(); }
  v8Grain(g, w, h, 9, 912);
}

// ---------------------------------------------------------------- 2 · 바다 — 바다 위 젖은 나무 판자 브리지 + 물결·거품
function floorRoadSea(g, w, h) {
  const rnd = v8rng(121), n = 8, ph = h / n;
  for (let i = 0; i < n; i++) {
    const y = i * ph, t = rnd();
    g.fillStyle = t < 0.5 ? '#c8935a' : (t < 0.8 ? '#bd8750' : '#d09c64');
    g.fillRect(0, y, w, ph);
    for (let k = 0; k < 26; k++) {
      const gy = y + 4 + rnd() * (ph - 8), gx = rnd() * w, gl = 30 + rnd() * 120;
      g.strokeStyle = rnd() < 0.5 ? 'rgba(110,66,30,.30)' : 'rgba(245,212,164,.26)';
      g.lineWidth = 0.8 + rnd() * 1.2;
      g.beginPath(); g.moveTo(gx, gy); g.bezierCurveTo(gx + gl * 0.3, gy + (rnd() - 0.5) * 3, gx + gl * 0.7, gy + (rnd() - 0.5) * 3, gx + gl, gy); g.stroke();
    }
    g.fillStyle = 'rgba(74,44,20,.85)'; g.fillRect(0, y, w, 2.5);
    g.fillStyle = 'rgba(255,232,192,.25)'; g.fillRect(0, y + 2.5, w, 1.5);
    g.fillStyle = 'rgba(58,38,22,.82)';
    for (const nx of [w * 0.333, w * 0.667, 16, w - 16]) { g.beginPath(); g.arc(nx + (i % 2 ? 5 : -5), y + ph * 0.5, 2.3, 0, TAU); g.fill(); }
  }
  for (let i = 0; i < 16; i++) fBlob(g, rnd() * w, rnd() * h, 20 + rnd() * 60, 6 + rnd() * 12, '130,235,255', 0.18 + rnd() * 0.12, 0);
  for (let i = 0; i < 90; i++) { g.fillStyle = 'rgba(235,252,255,' + (0.28 + rnd() * 0.45).toFixed(2) + ')'; g.beginPath(); g.arc(rnd() * w, rnd() * h, 1 + rnd() * 2.4, 0, TAU); g.fill(); }
  for (const ex of [0, w]) {
    for (let i = 0; i < 44; i++) { g.fillStyle = 'rgba(228,250,255,' + (0.24 + rnd() * 0.36).toFixed(2) + ')'; g.beginPath(); g.arc(ex + (ex ? -1 : 1) * rnd() * 26, rnd() * h, 1.5 + rnd() * 2.6, 0, TAU); g.fill(); }
  }
  v8Grain(g, w, h, 9, 921);
}
function floorGroundSea(g, w, h) {
  const rnd = v8rng(222);
  const gr = g.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, '#1b8fd8'); gr.addColorStop(1, '#1470bc');
  g.fillStyle = gr; g.fillRect(0, 0, w, h);
  for (let i = 0; i < 10; i++) fBlob(g, rnd() * w, rnd() * h, 20 + rnd() * 40, 10 + rnd() * 18, '10,74,140', 0.25, 0);
  for (let k = 0; k < 26; k++) {
    const y0 = (k / 26) * h + rnd() * 4;
    fWavy(g, w, y0, 3 + rnd() * 5, 2, rnd() * TAU, 1.2 + rnd() * 1.8, rnd() < 0.65 ? 'rgba(150,238,255,.38)' : 'rgba(232,252,255,.5)', 4);
  }
  for (let i = 0; i < 170; i++) { g.fillStyle = 'rgba(235,252,255,' + (0.24 + rnd() * 0.5).toFixed(2) + ')'; g.beginPath(); g.arc(rnd() * w, rnd() * h, 0.8 + rnd() * 1.8, 0, TAU); g.fill(); }
  v8Grain(g, w, h, 8, 922);
}

// ---------------------------------------------------------------- 3 · 산 — 초록초록 이끼 낀 숲길 (흙·이끼·낙엽·자갈)
function floorRoadMountain(g, w, h) {
  const rnd = v8rng(131);
  g.fillStyle = '#b08f60'; g.fillRect(0, 0, w, h);
  for (let i = 0; i < 46; i++) fBlob(g, rnd() * w, rnd() * h, 12 + rnd() * 40, 8 + rnd() * 24, rnd() < 0.5 ? '130,102,64' : '214,190,146', 0.15 + rnd() * 0.13, rnd() * 3);
  for (let i = 0; i < 32; i++) {
    const x = rnd() * w, y = rnd() * h, r = 10 + rnd() * 30;
    for (let k = 0; k < 14; k++) fBlob(g, x + (rnd() - 0.5) * r * 2.2, y + (rnd() - 0.5) * r * 1.4, 4 + rnd() * 9, 3 + rnd() * 7, rnd() < 0.5 ? '96,158,62' : '122,184,78', 0.32 + rnd() * 0.24, rnd() * 3);
  }
  const peb = ['rgba(122,118,108,.75)', 'rgba(162,154,138,.7)', 'rgba(90,84,74,.7)'];
  for (let i = 0; i < 120; i++) { g.fillStyle = peb[(rnd() * 3) | 0]; g.beginPath(); g.ellipse(rnd() * w, rnd() * h, 1.5 + rnd() * 3.5, 1 + rnd() * 2.6, rnd() * 3, 0, TAU); g.fill(); }
  const leaf = ['rgba(214,116,44,.82)', 'rgba(232,166,58,.82)', 'rgba(176,86,40,.78)', 'rgba(250,206,90,.72)'];
  for (let i = 0; i < 70; i++) { g.fillStyle = leaf[(rnd() * 4) | 0]; g.beginPath(); g.ellipse(rnd() * w, rnd() * h, 3 + rnd() * 4.5, 1.4 + rnd() * 2, rnd() * 3, 0, TAU); g.fill(); }
  v8Grain(g, w, h, 12, 931);
}
function floorGroundMountain(g, w, h) {
  const rnd = v8rng(232);
  g.fillStyle = '#3d9052'; g.fillRect(0, 0, w, h);
  for (let i = 0; i < 40; i++) fBlob(g, rnd() * w, rnd() * h, 14 + rnd() * 32, 10 + rnd() * 24, ['47,122,69', '79,168,92', '99,192,106', '120,212,122', '28,92,58'][(rnd() * 5) | 0], 0.4 + rnd() * 0.3, rnd() * 3);
  const blades = ['rgba(34,104,60,.7)', 'rgba(86,178,88,.65)', 'rgba(128,214,110,.55)', 'rgba(24,80,50,.7)'];
  for (let i = 0; i < 1000; i++) {
    const x = rnd() * w, y = rnd() * h, l = 5 + rnd() * 8, a = (rnd() - 0.5) * 1.0;
    g.strokeStyle = blades[(rnd() * 4) | 0]; g.lineWidth = 1 + rnd() * 1.3; g.lineCap = 'round';
    g.beginPath(); g.moveTo(x, y); g.lineTo(x + Math.sin(a) * l, y - Math.cos(a) * l); g.stroke();
  }
  const fcols = ['255,120,110', '255,226,90', '255,255,255', '190,160,255'];
  for (let i = 0; i < 40; i++) {
    const x = rnd() * w, y = rnd() * h;
    g.fillStyle = 'rgba(' + fcols[(rnd() * 4) | 0] + ',.95)';
    for (let k = 0; k < 5; k++) { const a = k * TAU / 5; g.beginPath(); g.arc(x + Math.cos(a) * 2.4, y + Math.sin(a) * 2.4, 1.6, 0, TAU); g.fill(); }
  }
  v8Grain(g, w, h, 12, 932);
}

// ---------------------------------------------------------------- 4 · 우주 — 딥 퍼플·네이비 성운 로드 (별가루·네온 점선)
function floorRoadSpace(g, w, h) {
  const rnd = v8rng(141);
  const gr = g.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, '#221350'); gr.addColorStop(1, '#2c1a66');
  g.fillStyle = gr; g.fillRect(0, 0, w, h);
  const neb = ['120,56,220', '200,62,210', '46,110,230', '150,80,255'];
  for (let i = 0; i < 14; i++) fBlob(g, rnd() * w, rnd() * h, 26 + rnd() * 70, 14 + rnd() * 34, neb[(rnd() * 4) | 0], 0.14 + rnd() * 0.14, rnd() * 3);
  for (let i = 0; i < 5; i++) fBlob(g, rnd() * w, rnd() * h, 90 + rnd() * 80, 10 + rnd() * 10, '10,4,40', 0.35, 0);
  for (let i = 0; i < 400; i++) {
    const c = rnd() < 0.6 ? '255,255,255' : (rnd() < 0.5 ? '150,235,255' : '210,170,255');
    g.fillStyle = 'rgba(' + c + ',' + (0.35 + rnd() * 0.6).toFixed(2) + ')';
    g.beginPath(); g.arc(rnd() * w, rnd() * h, 0.5 + rnd() * 1.5, 0, TAU); g.fill();
  }
  for (let i = 0; i < 14; i++) {
    const x = rnd() * w, y = rnd() * h, s = 3 + rnd() * 4;
    g.strokeStyle = 'rgba(220,245,255,.85)'; g.lineWidth = 1;
    g.beginPath(); g.moveTo(x - s, y); g.lineTo(x + s, y); g.moveTo(x, y - s); g.lineTo(x, y + s); g.stroke();
  }
  v8Grain(g, w, h, 7, 941);
}
function floorGroundSpace(g, w, h) {
  const rnd = v8rng(242);
  g.fillStyle = '#120a33'; g.fillRect(0, 0, w, h);
  const neb = ['84,40,170', '150,50,180', '40,70,170'];
  for (let i = 0; i < 16; i++) fBlob(g, rnd() * w, rnd() * h, 18 + rnd() * 44, 12 + rnd() * 30, neb[(rnd() * 3) | 0], 0.3 + rnd() * 0.2, rnd() * 3);
  for (let i = 0; i < 420; i++) {
    const c = rnd() < 0.65 ? '255,255,255' : (rnd() < 0.5 ? '150,235,255' : '220,180,255');
    g.fillStyle = 'rgba(' + c + ',' + (0.3 + rnd() * 0.65).toFixed(2) + ')';
    g.beginPath(); g.arc(rnd() * w, rnd() * h, 0.5 + rnd() * 1.5, 0, TAU); g.fill();
  }
  v8Grain(g, w, h, 7, 942);
}

// ---------------------------------------------------------------- 5 · 수성 — 회백색 크레이터 현무암 표면
function floorCrater(g, x, y, r) {
  const gr = g.createRadialGradient(x - r * 0.25, y - r * 0.25, 0, x, y, r);
  gr.addColorStop(0, 'rgba(70,62,54,.85)'); gr.addColorStop(0.62, 'rgba(120,110,98,.55)');
  gr.addColorStop(0.82, 'rgba(232,222,206,.72)'); gr.addColorStop(1, 'rgba(232,222,206,0)');
  g.fillStyle = gr; g.beginPath(); g.ellipse(x, y, r, r * 0.78, 0, 0, TAU); g.fill();
}
function floorCracks(g, rnd, w, h, n, style) {
  g.strokeStyle = style; g.lineCap = 'round';
  for (let i = 0; i < n; i++) {
    let x = rnd() * w, y = rnd() * h, a = rnd() * TAU;
    g.lineWidth = 0.8 + rnd() * 1.3; g.beginPath(); g.moveTo(x, y);
    for (let k = 0; k < 7; k++) { a += (rnd() - 0.5) * 1.2; x += Math.cos(a) * (5 + rnd() * 13); y += Math.sin(a) * (7 + rnd() * 14); g.lineTo(x, y); }
    g.stroke();
  }
}
function floorRoadMercury(g, w, h) {
  const rnd = v8rng(151);
  g.fillStyle = '#a99e91'; g.fillRect(0, 0, w, h);
  for (let i = 0; i < 20; i++) fBlob(g, rnd() * w, rnd() * h, 40 + rnd() * 90, 6 + rnd() * 14, rnd() < 0.6 ? '84,76,68' : '198,188,174', 0.16 + rnd() * 0.13, (rnd() - 0.5) * 0.2);
  for (let i = 0; i < 16; i++) floorCrater(g, rnd() * w, rnd() * h, 6 + rnd() * 22);
  floorCracks(g, rnd, w, h, 18, 'rgba(52,44,36,.6)');
  for (let i = 0; i < 900; i++) { g.fillStyle = rnd() < 0.5 ? 'rgba(240,232,220,.16)' : 'rgba(60,52,44,.2)'; g.fillRect(rnd() * w, rnd() * h, 1 + rnd() * 2, 1 + rnd() * 2); }
  v8Grain(g, w, h, 13, 951);
}
function floorGroundMercury(g, w, h) {
  const rnd = v8rng(252);
  g.fillStyle = '#84786c'; g.fillRect(0, 0, w, h);
  for (let i = 0; i < 20; i++) fBlob(g, rnd() * w, rnd() * h, 20 + rnd() * 50, 12 + rnd() * 26, rnd() < 0.55 ? '58,52,46' : '176,166,152', 0.25 + rnd() * 0.15, rnd() * 3);
  for (let i = 0; i < 22; i++) {
    const x = rnd() * w, y = rnd() * h, r = 8 + rnd() * 26;
    floorCrater(g, x, y, r);
    for (let k = 0; k < 7; k++) { const a = rnd() * TAU, l = r * (1.4 + rnd() * 1.6); g.strokeStyle = 'rgba(226,216,200,.22)'; g.lineWidth = 1 + rnd() * 1.6; g.beginPath(); g.moveTo(x + Math.cos(a) * r * 0.8, y + Math.sin(a) * r * 0.7); g.lineTo(x + Math.cos(a) * l, y + Math.sin(a) * l * 0.8); g.stroke(); }
  }
  for (let i = 0; i < 70; i++) { g.fillStyle = rnd() < 0.5 ? 'rgba(40,34,28,.5)' : 'rgba(220,210,196,.35)'; g.beginPath(); g.ellipse(rnd() * w, rnd() * h, 1.4 + rnd() * 3, 1 + rnd() * 2.2, rnd() * 3, 0, TAU); g.fill(); }
  floorCracks(g, rnd, w, h, 16, 'rgba(46,40,34,.5)');
  v8Grain(g, w, h, 13, 952);
}

// ---------------------------------------------------------------- 6 · 금성 — 황금빛·호박색 구름·유황 대지
function floorRoadVenus(g, w, h) {
  const rnd = v8rng(161);
  g.fillStyle = '#dfa143'; g.fillRect(0, 0, w, h);
  const cols = ['247,209,136', '201,124,42', '255,220,150', '229,168,72', '176,104,36'];
  for (let k = 0; k < 12; k++) {
    const y0 = k * (h / 12) + rnd() * 4, amp = 4 + rnd() * 7, ph = rnd() * TAU, th = 8 + rnd() * 12;
    g.fillStyle = 'rgba(' + cols[(rnd() * 5) | 0] + ',' + (0.35 + rnd() * 0.3).toFixed(2) + ')';
    g.beginPath();
    for (let x = 0; x <= w; x += 6) { const y = y0 + Math.sin((x / w) * TAU * 2 + ph) * amp; if (x === 0) g.moveTo(x, y); else g.lineTo(x, y); }
    for (let x = w; x >= 0; x -= 6) g.lineTo(x, y0 + Math.sin((x / w) * TAU * 2 + ph) * amp + th);
    g.closePath(); g.fill();
  }
  for (let i = 0; i < 16; i++) fBlob(g, rnd() * w, rnd() * h, 20 + rnd() * 54, 10 + rnd() * 20, rnd() < 0.6 ? '255,236,176' : '168,96,30', 0.16 + rnd() * 0.12, 0);
  for (let i = 0; i < 170; i++) { g.fillStyle = 'rgba(255,246,210,' + (0.35 + rnd() * 0.5).toFixed(2) + ')'; g.beginPath(); g.arc(rnd() * w, rnd() * h, 0.6 + rnd() * 1.5, 0, TAU); g.fill(); }
  v8Grain(g, w, h, 10, 961);
}
function floorGroundVenus(g, w, h) {
  const rnd = v8rng(262);
  g.fillStyle = '#b9742a'; g.fillRect(0, 0, w, h);
  for (let i = 0; i < 30; i++) fBlob(g, rnd() * w, rnd() * h, 16 + rnd() * 38, 10 + rnd() * 24, rnd() < 0.55 ? '240,191,104' : '143,79,28', 0.32 + rnd() * 0.22, rnd() * 3);
  for (let i = 0; i < 12; i++) {
    let x = rnd() * w, y = rnd() * h, a = rnd() * TAU;
    g.strokeStyle = 'rgba(255,214,120,.75)'; g.lineWidth = 1.4 + rnd() * 1.6; g.lineCap = 'round';
    g.beginPath(); g.moveTo(x, y);
    for (let k = 0; k < 5; k++) { a += (rnd() - 0.5) * 1.3; x += Math.cos(a) * (8 + rnd() * 14); y += Math.sin(a) * (6 + rnd() * 10); g.lineTo(x, y); }
    g.stroke();
  }
  for (let i = 0; i < 120; i++) { g.fillStyle = 'rgba(255,240,190,' + (0.25 + rnd() * 0.45).toFixed(2) + ')'; g.beginPath(); g.arc(rnd() * w, rnd() * h, 0.6 + rnd() * 1.4, 0, TAU); g.fill(); }
  v8Grain(g, w, h, 10, 962);
}

// ---------------------------------------------------------------- 7 · 지구 — 푸른 바다와 초록 대륙 패치
function floorRoadEarth(g, w, h) {
  const rnd = v8rng(171);
  const gr = g.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, '#2f86dd'); gr.addColorStop(1, '#3a96e6');
  g.fillStyle = gr; g.fillRect(0, 0, w, h);
  for (let i = 0; i < 12; i++) fBlob(g, rnd() * w, rnd() * h, 26 + rnd() * 50, 14 + rnd() * 24, '110,214,255', 0.26, 0);
  for (let i = 0; i < 12; i++) {
    const x = rnd() * w, y = rnd() * h, r = 18 + rnd() * 34;
    for (let k = 0; k < 12; k++) fBlob(g, x + (rnd() - 0.5) * r * 2, y + (rnd() - 0.5) * r * 1.3, 5 + rnd() * 11, 4 + rnd() * 8, rnd() < 0.5 ? '86,178,84' : '62,150,70', 0.55 + rnd() * 0.3, rnd() * 3);
    for (let k = 0; k < 5; k++) fBlob(g, x + (rnd() - 0.5) * r * 2.2, y + (rnd() - 0.5) * r * 1.5, 3 + rnd() * 5, 2 + rnd() * 3, '226,208,138', 0.5, rnd() * 3);
  }
  g.lineCap = 'round';
  for (let i = 0; i < 16; i++) {
    const x = rnd() * w, y = rnd() * h, len = 60 + rnd() * 120, a = rnd() * TAU;
    g.strokeStyle = 'rgba(255,255,255,' + (0.22 + rnd() * 0.26).toFixed(2) + ')'; g.lineWidth = 3 + rnd() * 7;
    g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + Math.cos(a) * len * 0.5 + 30, y + (rnd() - 0.5) * 30, x + Math.cos(a) * len, y + Math.sin(a) * len * 0.4); g.stroke();
  }
  v8Grain(g, w, h, 8, 971);
}
function floorGroundEarth(g, w, h) {
  const rnd = v8rng(272);
  const gr = g.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, '#1f76cc'); gr.addColorStop(1, '#175fa8');
  g.fillStyle = gr; g.fillRect(0, 0, w, h);
  for (let i = 0; i < 14; i++) fBlob(g, rnd() * w, rnd() * h, 16 + rnd() * 40, 10 + rnd() * 24, '110,214,255', 0.22, 0);
  for (let i = 0; i < 12; i++) {
    const x = rnd() * w, y = rnd() * h, r = 16 + rnd() * 34;
    for (let k = 0; k < 14; k++) fBlob(g, x + (rnd() - 0.5) * r * 2, y + (rnd() - 0.5) * r * 1.4, 6 + rnd() * 12, 4 + rnd() * 9, rnd() < 0.5 ? '80,174,80' : '56,144,68', 0.55 + rnd() * 0.3, rnd() * 3);
  }
  g.lineCap = 'round';
  for (let i = 0; i < 14; i++) fWavy(g, w, rnd() * h, 4 + rnd() * 8, 2, rnd() * TAU, 4 + rnd() * 8, 'rgba(255,255,255,' + (0.2 + rnd() * 0.24).toFixed(2) + ')', 6);
  v8Grain(g, w, h, 8, 972);
}

// ---------------------------------------------------------------- 8 · 화성 — 붉은 테라코타 사막 모래 + 협곡 능선
function floorRoadMars(g, w, h) {
  const rnd = v8rng(181);
  g.fillStyle = '#bd5f38'; g.fillRect(0, 0, w, h);
  for (let i = 0; i < 20; i++) fBlob(g, rnd() * w, rnd() * h, 26 + rnd() * 60, 8 + rnd() * 18, rnd() < 0.55 ? '150,70,40' : '226,140,100', 0.2 + rnd() * 14 / 100, 0);
  for (let k = 0; k < 30; k++) fWavy(g, w, rnd() * h, 2 + rnd() * 4, 2, rnd() * TAU, 1 + rnd() * 1.8, rnd() < 0.55 ? 'rgba(140,62,34,.35)' : 'rgba(236,160,120,.30)', 6);
  for (let i = 0; i < 10; i++) fBlob(g, rnd() * w, rnd() * h, 30 + rnd() * 60, 5 + rnd() * 9, '96,42,24', 0.3, (rnd() - 0.5) * 0.3);
  const peb = ['rgba(112,50,28,.7)', 'rgba(150,80,50,.65)', 'rgba(88,38,22,.7)'];
  for (let i = 0; i < 110; i++) { g.fillStyle = peb[(rnd() * 3) | 0]; g.beginPath(); g.ellipse(rnd() * w, rnd() * h, 1.4 + rnd() * 3.2, 1 + rnd() * 2.2, rnd() * 3, 0, TAU); g.fill(); }
  v8Grain(g, w, h, 12, 981);
}
function floorGroundMars(g, w, h) {
  const rnd = v8rng(282);
  g.fillStyle = '#9a3f26'; g.fillRect(0, 0, w, h);
  for (let i = 0; i < 26; i++) fBlob(g, rnd() * w, rnd() * h, 16 + rnd() * 40, 10 + rnd() * 26, rnd() < 0.55 ? '190,92,58' : '104,42,24', 0.3 + rnd() * 0.2, rnd() * 3);
  for (let i = 0; i < 10; i++) fWavy(g, w, rnd() * h, 4 + rnd() * 8, 1 + ((rnd() * 2) | 0), rnd() * TAU, 2 + rnd() * 3, 'rgba(80,30,18,.5)', 6);
  for (let i = 0; i < 10; i++) fWavy(g, w, rnd() * h, 3 + rnd() * 6, 1 + ((rnd() * 2) | 0), rnd() * TAU, 1.2 + rnd() * 2, 'rgba(238,150,110,.35)', 6);
  for (let i = 0; i < 18; i++) floorCrater(g, rnd() * w, rnd() * h, 7 + rnd() * 20);
  for (let i = 0; i < 90; i++) { g.fillStyle = rnd() < 0.5 ? 'rgba(72,28,16,.6)' : 'rgba(228,140,100,.4)'; g.beginPath(); g.ellipse(rnd() * w, rnd() * h, 1.6 + rnd() * 3.6, 1.2 + rnd() * 2.6, rnd() * 3, 0, TAU); g.fill(); }
  v8Grain(g, w, h, 12, 982);
}

// ---------------------------------------------------------------- 9 · 목성 — 크림·테라코타·브라운 가로 줄무늬 + 대적점
function floorBands(g, w, h, rnd, n, bands) {
  const bh = h / n;
  for (let i = 0; i < n; i++) { g.fillStyle = bands[i % bands.length]; g.fillRect(0, i * bh - 1, w, bh + 2); }
  for (let b = 1; b < n; b++) {
    const y0 = b * bh, amp = 2.5 + rnd() * 3.5, ph = rnd() * TAU;
    fWavy(g, w, y0, amp, 2, ph, 2 + rnd() * 2, 'rgba(255,244,220,.5)', 6);
    fWavy(g, w, y0 + 3, amp, 2, ph + 0.6, 1.5, 'rgba(96,54,30,.3)', 6);
  }
}
function floorSwirls(g, rnd, w, h, n) {
  for (let i = 0; i < n; i++) {
    const x = rnd() * w, y = rnd() * h, rx = 12 + rnd() * 26, ry = 4 + rnd() * 8;
    g.lineWidth = 1.4 + rnd() * 1.6;
    for (let k = 1; k <= 3; k++) {
      g.strokeStyle = rnd() < 0.5 ? 'rgba(255,240,214,.45)' : 'rgba(130,72,42,.35)';
      g.beginPath(); g.ellipse(x, y, rx * k / 3, ry * k / 3, (rnd() - 0.5) * 0.2, rnd() * TAU, rnd() * TAU + 4.2); g.stroke();
    }
  }
}
function floorRoadJupiter(g, w, h) {
  const rnd = v8rng(191);
  const bands = ['#f0dcb8', '#c9784c', '#e8cba0', '#985d3a', '#dca868', '#f5e4c6', '#bd6e46', '#ecd4ac', '#a56240', '#f3e0c0'];
  floorBands(g, w, h, rnd, 10, bands);
  floorSwirls(g, rnd, w, h, 14);
  // 대적점 (Great Red Spot)
  const x = w * 0.62, y = h * 0.5;
  const gr = g.createRadialGradient(x, y, 0, x, y, 58);
  gr.addColorStop(0, '#b83a26'); gr.addColorStop(0.45, '#d65a3c'); gr.addColorStop(0.8, '#e88a5e'); gr.addColorStop(1, 'rgba(232,170,120,0)');
  g.fillStyle = gr; g.beginPath(); g.ellipse(x, y, 58, 26, 0, 0, TAU); g.fill();
  g.strokeStyle = 'rgba(255,224,190,.6)'; g.lineWidth = 2.2; g.beginPath(); g.ellipse(x, y, 42, 18, 0, 0.3, 4.6); g.stroke();
  g.strokeStyle = 'rgba(120,32,20,.55)'; g.lineWidth = 1.8; g.beginPath(); g.ellipse(x + 3, y, 24, 10, 0, 0.4, 4.4); g.stroke();
  v8Grain(g, w, h, 9, 991);
}
function floorGroundJupiter(g, w, h) {
  const rnd = v8rng(292);
  const bands = ['#e8cf9f', '#b96a42', '#dcb88a', '#8a5233', '#d09a5e', '#f2e0c0', '#c07a50', '#e4c69a', '#9a5a38', '#ecd6b2'];
  floorBands(g, w, h, rnd, 8, bands);
  floorSwirls(g, rnd, w, h, 16);
  for (let i = 0; i < 8; i++) {
    const x = rnd() * w, y = rnd() * h;
    fBlob(g, x, y, 26, 11, '214,98,64', 0.7, 0);
    g.strokeStyle = 'rgba(255,226,196,.5)'; g.lineWidth = 1.6; g.beginPath(); g.ellipse(x, y, 20, 8, 0, 0.3, 4.6); g.stroke();
  }
  v8Grain(g, w, h, 9, 992);
}

// ---------------------------------------------------------------- 10 · 토성 — 샴페인 골드 고리 빛줄기 + 얼음·먼지 반짝임
function floorRoadSaturn(g, w, h) {
  const rnd = v8rng(201);
  g.fillStyle = '#e6cc96'; g.fillRect(0, 0, w, h);
  const band = ['rgba(247,232,190,.5)', 'rgba(201,162,104,.4)', 'rgba(255,244,214,.5)', 'rgba(176,138,84,.35)'];
  for (let i = 0; i < 8; i++) { g.fillStyle = band[i % 4]; g.fillRect(0, (i / 8) * h, w, h / 8 + 1); }
  for (let i = 0; i < 95; i++) {
    const y = rnd() * h;
    g.strokeStyle = rnd() < 0.5 ? 'rgba(255,246,222,' + (0.18 + rnd() * 0.35).toFixed(2) + ')' : 'rgba(150,112,62,' + (0.12 + rnd() * 0.24).toFixed(2) + ')';
    g.lineWidth = 0.7 + rnd() * 1.6;
    g.beginPath(); g.moveTo(rnd() * w * 0.3, y); g.lineTo(w - rnd() * w * 0.3, y + (rnd() - 0.5) * 2); g.stroke();
  }
  for (let i = 0; i < 230; i++) { g.fillStyle = 'rgba(255,252,238,' + (0.3 + rnd() * 0.6).toFixed(2) + ')'; g.beginPath(); g.arc(rnd() * w, rnd() * h, 0.6 + rnd() * 1.6, 0, TAU); g.fill(); }
  for (let i = 0; i < 16; i++) { const x = rnd() * w, y = rnd() * h, s = 2.5 + rnd() * 3.5; g.strokeStyle = 'rgba(255,250,232,.7)'; g.lineWidth = 1; g.beginPath(); g.moveTo(x - s, y); g.lineTo(x + s, y); g.moveTo(x, y - s); g.lineTo(x, y + s); g.stroke(); }
  v8Grain(g, w, h, 8, 1001);
}
function floorGroundSaturn(g, w, h) {
  const rnd = v8rng(302);
  g.fillStyle = '#c49b64'; g.fillRect(0, 0, w, h);
  const band = ['rgba(240,220,170,.4)', 'rgba(170,128,76,.4)', 'rgba(255,238,196,.35)', 'rgba(150,110,62,.35)'];
  for (let i = 0; i < 9; i++) { g.fillStyle = band[i % 4]; g.fillRect(0, (i / 9) * h, w, h / 9 + 1); }
  for (let i = 0; i < 70; i++) fWavy(g, w, rnd() * h, 1 + rnd() * 3, 1 + ((rnd() * 2) | 0), rnd() * TAU, 0.8 + rnd() * 1.4, rnd() < 0.5 ? 'rgba(255,242,208,.35)' : 'rgba(120,86,44,.3)', 8);
  for (let i = 0; i < 180; i++) { g.fillStyle = 'rgba(255,250,230,' + (0.3 + rnd() * 0.55).toFixed(2) + ')'; g.beginPath(); g.arc(rnd() * w, rnd() * h, 0.6 + rnd() * 1.7, 0, TAU); g.fill(); }
  v8Grain(g, w, h, 9, 1002);
}

// ---------------------------------------------------------------- 11 · 천왕성 — 맑은 민트·시안 빙하·크리스털 (반들반들)
function floorRoadUranus(g, w, h) {
  const rnd = v8rng(211);
  const gr = g.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, '#4bb6c2'); gr.addColorStop(1, '#3fa9b8');
  g.fillStyle = gr; g.fillRect(0, 0, w, h);
  const fac = ['rgba(140,238,240,.34)', 'rgba(46,150,170,.34)', 'rgba(190,252,252,.28)', 'rgba(30,120,140,.28)'];
  for (let i = 0; i < 70; i++) {
    const x = rnd() * w, y = rnd() * h, s = 14 + rnd() * 34, a = rnd() * TAU;
    g.fillStyle = fac[(rnd() * 4) | 0];
    g.beginPath();
    for (let k = 0; k < 4; k++) {
      const aa = a + k * TAU / 4 + (rnd() - 0.5) * 0.5, rr = s * (0.55 + rnd() * 0.45);
      const px = x + Math.cos(aa) * rr * 1.4, py = y + Math.sin(aa) * rr * 0.75;
      if (k === 0) g.moveTo(px, py); else g.lineTo(px, py);
    }
    g.closePath(); g.fill();
    g.strokeStyle = 'rgba(232,255,255,.5)'; g.lineWidth = 1; g.stroke();
  }
  g.lineCap = 'round';
  for (let i = 0; i < 22; i++) {
    let x = rnd() * w, y = rnd() * h, a = rnd() * TAU;
    g.strokeStyle = 'rgba(225,255,255,.5)'; g.lineWidth = 0.8 + rnd() * 1.2; g.beginPath(); g.moveTo(x, y);
    for (let k = 0; k < 6; k++) { a += (rnd() - 0.5) * 1.4; x += Math.cos(a) * (6 + rnd() * 14); y += Math.sin(a) * (5 + rnd() * 10); g.lineTo(x, y); }
    g.stroke();
  }
  for (let i = 0; i < 10; i++) fBlob(g, rnd() * w, rnd() * h, 30 + rnd() * 70, 6 + rnd() * 12, '230,255,255', 0.22 + rnd() * 0.16, 0);
  for (let i = 0; i < 100; i++) { g.fillStyle = 'rgba(240,255,255,' + (0.3 + rnd() * 0.5).toFixed(2) + ')'; g.beginPath(); g.arc(rnd() * w, rnd() * h, 0.6 + rnd() * 1.5, 0, TAU); g.fill(); }
  v8Grain(g, w, h, 8, 1011);
}
function floorGroundUranus(g, w, h) {
  const rnd = v8rng(312);
  const gr = g.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, '#3a9fb0'); gr.addColorStop(1, '#2f8ea2');
  g.fillStyle = gr; g.fillRect(0, 0, w, h);
  const fac = ['rgba(120,228,234,.36)', 'rgba(36,128,148,.36)', 'rgba(196,252,252,.3)', 'rgba(24,102,122,.3)'];
  for (let i = 0; i < 60; i++) {
    const x = rnd() * w, y = rnd() * h, s = 10 + rnd() * 26, a = rnd() * TAU;
    g.fillStyle = fac[(rnd() * 4) | 0];
    g.beginPath();
    for (let k = 0; k < 4; k++) { const aa = a + k * TAU / 4 + (rnd() - 0.5) * 0.5, rr = s * (0.55 + rnd() * 0.45); const px = x + Math.cos(aa) * rr * 1.4, py = y + Math.sin(aa) * rr * 0.75; if (k === 0) g.moveTo(px, py); else g.lineTo(px, py); }
    g.closePath(); g.fill();
    g.strokeStyle = 'rgba(224,255,255,.45)'; g.lineWidth = 1; g.stroke();
  }
  for (let i = 0; i < 20; i++) fWavy(g, w, rnd() * h, 2 + rnd() * 4, 2, rnd() * TAU, 1 + rnd() * 1.6, 'rgba(210,255,255,.35)', 8);
  for (let i = 0; i < 120; i++) { g.fillStyle = 'rgba(235,255,255,' + (0.3 + rnd() * 0.5).toFixed(2) + ')'; g.beginPath(); g.arc(rnd() * w, rnd() * h, 0.6 + rnd() * 1.5, 0, TAU); g.fill(); }
  v8Grain(g, w, h, 8, 1012);
}

// ---------------------------------------------------------------- 12 · 해왕성 — 깊은 코발트·사파이어 폭풍 얼음 바다
function floorStorm(g, rnd, w, h, n) {
  for (let i = 0; i < n; i++) {
    const x = rnd() * w, y = rnd() * h, rx = 16 + rnd() * 36, ry = 5 + rnd() * 10;
    g.lineWidth = 1.2 + rnd() * 1.8;
    for (let k = 1; k <= 3; k++) {
      g.strokeStyle = rnd() < 0.55 ? 'rgba(120,190,250,.45)' : 'rgba(8,22,56,.55)';
      g.beginPath(); g.ellipse(x, y, rx * k / 3, ry * k / 3, (rnd() - 0.5) * 0.2, rnd() * TAU, rnd() * TAU + 4.2); g.stroke();
    }
  }
}
function floorRoadNeptune(g, w, h) {
  const rnd = v8rng(221);
  const gr = g.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, '#123a78'); gr.addColorStop(1, '#0c2a5c');
  g.fillStyle = gr; g.fillRect(0, 0, w, h);
  for (let i = 0; i < 16; i++) fBlob(g, rnd() * w, rnd() * h, 30 + rnd() * 80, 10 + rnd() * 20, rnd() < 0.5 ? '40,88,160' : '8,24,62', 0.28 + rnd() * 0.16, 0);
  floorStorm(g, rnd, w, h, 14);
  for (let k = 0; k < 26; k++) fWavy(g, w, rnd() * h, 2 + rnd() * 4, 2, rnd() * TAU, 1 + rnd() * 2, rnd() < 0.6 ? 'rgba(90,150,230,.32)' : 'rgba(170,235,255,.34)', 6);
  for (let i = 0; i < 150; i++) { g.fillStyle = 'rgba(190,240,255,' + (0.3 + rnd() * 0.55).toFixed(2) + ')'; g.beginPath(); g.arc(rnd() * w, rnd() * h, 0.6 + rnd() * 1.5, 0, TAU); g.fill(); }
  v8Grain(g, w, h, 8, 1021);
}
function floorGroundNeptune(g, w, h) {
  const rnd = v8rng(322);
  const gr = g.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, '#0e3468'); gr.addColorStop(1, '#08244e');
  g.fillStyle = gr; g.fillRect(0, 0, w, h);
  for (let i = 0; i < 18; i++) fBlob(g, rnd() * w, rnd() * h, 20 + rnd() * 50, 12 + rnd() * 26, rnd() < 0.5 ? '30,76,146' : '4,16,46', 0.35 + rnd() * 0.2, rnd() * 3);
  floorStorm(g, rnd, w, h, 16);
  for (let i = 0; i < 16; i++) fWavy(g, w, rnd() * h, 3 + rnd() * 5, 2, rnd() * TAU, 1.2 + rnd() * 1.8, 'rgba(110,180,245,.35)', 8);
  for (let i = 0; i < 130; i++) { g.fillStyle = 'rgba(170,232,255,' + (0.28 + rnd() * 0.5).toFixed(2) + ')'; g.beginPath(); g.arc(rnd() * w, rnd() * h, 0.6 + rnd() * 1.5, 0, TAU); g.fill(); }
  v8Grain(g, w, h, 8, 1022);
}

// ---------------------------------------------------------------- theme table (0..12 = STAGE 1..13)
const FLOOR_THEMES = [
  { id: 'day', name: '낮 · 따뜻한 석재 산책로', road: floorRoadDay, ground: floorGroundDay,
    lines: { edge: '#fffaf0', dash: '#fffdf5', paw: 'rgba(255,250,236,.62)' },
    curb: 0xffd76a, curbBump: 0.04, roadBump: 0.045, roadRough: 1.0, roadEnv: 0.14, roadMetal: 0.05, groundBump: 0.05, groundRough: 1.0, groundEnv: 0.05 },
  { id: 'night', name: '밤 · 남색 달빛 조약돌길', road: floorRoadNight, ground: floorGroundNight,
    lines: { edge: '#a9c2ff', dash: '#c4daff', glow: 'rgba(110,150,255,.6)', glowBlur: 12, paw: 'rgba(190,212,255,.5)', ao: 0.4 },
    curb: 0x93a6e8, curbBump: 0.04, roadBump: 0.055, roadRough: 0.85, roadEnv: 0.34, roadMetal: 0.1, groundBump: 0.05, groundRough: 1.0, groundEnv: 0.07 },
  { id: 'sea', name: '바다 · 젖은 나무 판자 브리지', road: floorRoadSea, ground: floorGroundSea,
    lines: { edge: '#f0ffff', dash: '#dffcff', glow: 'rgba(70,220,255,.55)', glowBlur: 12, paw: 'rgba(228,250,255,.55)', ao: 0.36 },
    curb: 0xffb37a, curbBump: 0.04, roadBump: 0.06, roadRough: 0.55, roadEnv: 0.46, roadMetal: 0.1, groundBump: 0.06, groundRough: 0.8, groundEnv: 0.2 },
  { id: 'mountain', name: '산 · 이끼 낀 숲길', road: floorRoadMountain, ground: floorGroundMountain,
    lines: { edge: '#f4eed6', dash: '#f8f3de', paw: 'rgba(244,238,216,.5)' },
    curb: 0xb4d78a, curbBump: 0.05, roadBump: 0.06, roadRough: 1.0, roadEnv: 0.1, roadMetal: 0.02, groundBump: 0.055, groundRough: 1.0, groundEnv: 0.05 },
  { id: 'space', name: '우주 · 네온 성운 로드', road: floorRoadSpace, ground: floorGroundSpace,
    lines: { edge: '#b48cff', dash: '#6ff2ff', glow: 'rgba(90,225,255,.8)', glowBlur: 14, paw: 'rgba(170,140,255,.55)', ao: 0.42 },
    curb: 0xd0b3ff, curbBump: 0.04, roadBump: 0.04, roadRough: 0.8, roadEnv: 0.4, roadMetal: 0.15, groundBump: 0.05, groundRough: 0.9, groundEnv: 0.25 },
  { id: 'mercury', name: '수성 · 크레이터 현무암', road: floorRoadMercury, ground: floorGroundMercury,
    lines: { edge: '#f0e4d0', dash: '#f6ecdc', paw: 'rgba(240,230,214,.45)' },
    curb: 0xe6d6bd, curbBump: 0.05, roadBump: 0.07, roadRough: 1.0, roadEnv: 0.12, roadMetal: 0.04, groundBump: 0.065, groundRough: 1.0, groundEnv: 0.08 },
  { id: 'venus', name: '금성 · 황금 구름 대지', road: floorRoadVenus, ground: floorGroundVenus,
    lines: { edge: '#fff0c4', dash: '#fff7dc', glow: 'rgba(255,214,110,.45)', glowBlur: 10, paw: 'rgba(255,240,200,.5)' },
    curb: 0xffe7a8, curbBump: 0.04, roadBump: 0.05, roadRough: 0.75, roadEnv: 0.25, roadMetal: 0.05, groundBump: 0.055, groundRough: 0.9, groundEnv: 0.12 },
  { id: 'earth', name: '지구 · 바다와 초록 대륙', road: floorRoadEarth, ground: floorGroundEarth,
    lines: { edge: '#ffffff', dash: '#f4fbff', paw: 'rgba(255,255,255,.5)' },
    curb: 0xffd76a, curbBump: 0.04, roadBump: 0.045, roadRough: 0.8, roadEnv: 0.3, roadMetal: 0.08, groundBump: 0.05, groundRough: 0.85, groundEnv: 0.25 },
  { id: 'mars', name: '화성 · 붉은 사막과 협곡', road: floorRoadMars, ground: floorGroundMars,
    lines: { edge: '#ffe2c8', dash: '#ffead4', paw: 'rgba(255,230,210,.45)' },
    curb: 0xf2b38a, curbBump: 0.05, roadBump: 0.065, roadRough: 1.0, roadEnv: 0.08, roadMetal: 0.02, groundBump: 0.06, groundRough: 1.0, groundEnv: 0.05 },
  { id: 'jupiter', name: '목성 · 가스 줄무늬와 대적점', road: floorRoadJupiter, ground: floorGroundJupiter,
    lines: { edge: '#fff2d8', dash: '#fff7e4', paw: 'rgba(255,244,222,.5)' },
    curb: 0xffe9c0, curbBump: 0.04, roadBump: 0.035, roadRough: 0.85, roadEnv: 0.28, roadMetal: 0.05, groundBump: 0.045, groundRough: 0.9, groundEnv: 0.2 },
  { id: 'saturn', name: '토성 · 샴페인 고리 빛줄기', road: floorRoadSaturn, ground: floorGroundSaturn,
    lines: { edge: '#fff7e2', dash: '#fffbf0', glow: 'rgba(255,236,180,.4)', glowBlur: 10, paw: 'rgba(255,246,224,.5)' },
    curb: 0xffe9c0, curbBump: 0.04, roadBump: 0.035, roadRough: 0.8, roadEnv: 0.35, roadMetal: 0.1, groundBump: 0.04, groundRough: 0.9, groundEnv: 0.25 },
  { id: 'uranus', name: '천왕성 · 민트빛 얼음 크리스털', road: floorRoadUranus, ground: floorGroundUranus,
    lines: { edge: '#f4ffff', dash: '#ffffff', glow: 'rgba(180,255,255,.6)', glowBlur: 12, paw: 'rgba(235,255,255,.55)', ao: 0.28 },
    curb: 0xe8fffb, curbBump: 0.03, roadBump: 0.03, roadRough: 0.35, roadEnv: 0.55, roadMetal: 0.08, groundBump: 0.035, groundRough: 0.45, groundEnv: 0.4 },
  { id: 'neptune', name: '해왕성 · 코발트 폭풍 얼음 바다', road: floorRoadNeptune, ground: floorGroundNeptune,
    lines: { edge: '#8fd8ff', dash: '#5ff2ff', glow: 'rgba(70,220,255,.85)', glowBlur: 14, paw: 'rgba(150,220,255,.55)', ao: 0.42 },
    curb: 0x7fc8ea, curbBump: 0.03, roadBump: 0.03, roadRough: 0.3, roadEnv: 0.65, roadMetal: 0.1, groundBump: 0.04, groundRough: 0.4, groundEnv: 0.5 }
];

// ---------------------------------------------------------------- texture build / cache
function v8FloorCanvas(w, h, draw) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  const g = c.getContext('2d'); draw(g, w, h);
  return c;
}
function v8FloorTex(canvas, repeat) {
  const t = new THREE.CanvasTexture(canvas);
  t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(repeat[0], repeat[1]);
  t.anisotropy = renderer.capabilities.getMaxAnisotropy();
  return t;
}
const V8_FLOOR = { cache: {}, activeA: -1, activeB: -1, overlay: false, titleDist: 0, built: 0, scrollDist: 0, roadOff: 0, groundOff: 0 };

function v8FloorTheme(i) {
  i = clamp(i | 0, 0, FLOOR_THEMES.length - 1);
  if (V8_FLOOR.cache[i]) return V8_FLOOR.cache[i];
  const T = FLOOR_THEMES[i];
  const roadMap = v8FloorTex(v8FloorCanvas(512, 256, (g, w, h) => { T.road(g, w, h); fLines(g, w, h, T.lines); }), [1, 53]);
  const groundMap = v8FloorTex(v8FloorCanvas(256, 256, T.ground), [24, 82]);
  const th = {
    idx: i, id: T.id, name: T.name, curb: T.curb, curbBump: T.curbBump,
    roadBump: T.roadBump, roadRough: T.roadRough, roadEnv: T.roadEnv, roadMetal: T.roadMetal,
    groundBump: T.groundBump, groundRough: T.groundRough, groundEnv: T.groundEnv,
    roadMap, groundMap
  };
  V8_FLOOR.cache[i] = th; V8_FLOOR.built++;
  return th;
}

// ---------------------------------------------------------------- crossfade overlay layer (incoming theme)
const V8_FLOOR_RB = new THREE.MeshStandardMaterial({ color: 0xffffff, map: V8_TEX.roadAlbedo, bumpMap: V8_TEX.roadBump, bumpScale: 0.045, roughnessMap: V8_TEX.roadRough, roughness: 1.0, metalness: 0.05, envMapIntensity: 0.14, transparent: true, opacity: 0, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
v8PatchStd(V8_FLOOR_RB, { rim: 0, rimPower: 3.0 });
const V8_FLOOR_GB = new THREE.MeshStandardMaterial({ color: 0xffffff, map: V8_TEX.groundAlbedo, bumpMap: V8_TEX.groundBump, bumpScale: 0.05, roughnessMap: V8_TEX.groundRough, roughness: 1.0, metalness: 0.0, envMapIntensity: 0.05, transparent: true, opacity: 0, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
v8PatchStd(V8_FLOOR_GB, { rim: 0, rimPower: 3.0 });
const V8_FLOOR_CB = new THREE.MeshStandardMaterial({ color: 0xffd76a, bumpMap: V8_TEX.stoneBump, bumpScale: 0.04, roughnessMap: V8_TEX.rockRough, roughness: 1.0, metalness: 0.0, envMapIntensity: 0.10, transparent: true, opacity: 0, depthWrite: false });
v8PatchStd(V8_FLOOR_CB, { rim: 0.12, rimPower: 2.6 });

const v8FloorOvRoad = new THREE.Mesh(road.geometry, V8_FLOOR_RB);
v8FloorOvRoad.rotation.copy(road.rotation);
v8FloorOvRoad.position.set(road.position.x, road.position.y + 0.004, road.position.z);
v8FloorOvRoad.receiveShadow = true; v8FloorOvRoad.visible = false; v8FloorOvRoad.renderOrder = 0;
scene.add(v8FloorOvRoad);
const v8FloorOvGround = new THREE.Mesh(ground.geometry, V8_FLOOR_GB);
v8FloorOvGround.rotation.copy(ground.rotation);
v8FloorOvGround.position.set(ground.position.x, ground.position.y + 0.006, ground.position.z);
v8FloorOvGround.receiveShadow = true; v8FloorOvGround.visible = false; v8FloorOvGround.renderOrder = 0;
scene.add(v8FloorOvGround);
const V8_FLOOR_OV_CURBS = [];
for (const c of curbGroup.children) {
  const m = new THREE.Mesh(c.geometry, V8_FLOOR_CB);
  m.position.copy(c.position); m.scale.set(1.03, 1.05, 1.0);
  m.receiveShadow = true; m.visible = false;
  scene.add(m); V8_FLOOR_OV_CURBS.push(m);
}

function v8FloorApplyA(th) {
  const rm = V8_STATE.roadMat, gm = V8_STATE.groundMat, cm = V8_STATE.curbMat;
  rm.map = th.roadMap; rm.bumpScale = th.roadBump; rm.roughness = th.roadRough; rm.envMapIntensity = th.roadEnv; rm.metalness = th.roadMetal;
  gm.map = th.groundMap; gm.bumpScale = th.groundBump; gm.roughness = th.groundRough; gm.envMapIntensity = th.groundEnv;
  cm.color.setHex(th.curb); cm.bumpScale = th.curbBump;
  V8_FLOOR.activeA = th.idx;
}
function v8FloorApplyB(th) {
  const rm = V8_FLOOR_RB, gm = V8_FLOOR_GB, cm = V8_FLOOR_CB;
  rm.map = th.roadMap; rm.bumpScale = th.roadBump; rm.roughness = th.roadRough; rm.envMapIntensity = th.roadEnv; rm.metalness = th.roadMetal;
  gm.map = th.groundMap; gm.bumpScale = th.groundBump; gm.roughness = th.groundRough; gm.envMapIntensity = th.groundEnv;
  cm.color.setHex(th.curb); cm.bumpScale = th.curbBump;
  V8_FLOOR.activeB = th.idx;
}
function v8FloorShowOverlay(on) {
  V8_FLOOR.overlay = on;
  v8FloorOvRoad.visible = on; v8FloorOvGround.visible = on;
  for (const m of V8_FLOOR_OV_CURBS) m.visible = on;
}

// ---------------------------------------------------------------- per-frame (called from v8Frame with G.dist already resolved)
function v8FloorFrame(dt, dist) {
  if (G.state === 'title') V8_FLOOR.titleDist += dt * 2.4;   // gentle title-screen drift
  const ia = clamp(G.stageVisualPrev | 0, 0, FLOOR_THEMES.length - 1);
  const ib = clamp(G.stageVisual | 0, 0, FLOOR_THEMES.length - 1);
  const ts = smooth(clamp(G.themeT == null ? 1 : G.themeT, 0, 1));
  if (ia === ib || ts >= 0.999) {
    if (V8_FLOOR.activeA !== ib || V8_FLOOR.overlay) {
      v8FloorApplyA(v8FloorTheme(ib));
      v8FloorShowOverlay(false);
      V8_FLOOR_RB.opacity = 0; V8_FLOOR_GB.opacity = 0; V8_FLOOR_CB.opacity = 0;
      V8_FLOOR.activeB = -1;
    }
  } else {
    if (V8_FLOOR.activeA !== ia) v8FloorApplyA(v8FloorTheme(ia));
    if (V8_FLOOR.activeB !== ib) v8FloorApplyB(v8FloorTheme(ib));
    if (!V8_FLOOR.overlay) v8FloorShowOverlay(true);
    V8_FLOOR_RB.opacity = ts; V8_FLOOR_GB.opacity = ts; V8_FLOOR_CB.opacity = ts;
  }
  // scroll: offset.y = distance / tile  → pattern advances toward the player (+z)
  const sd = (dist || 0) + V8_FLOOR.titleDist;
  const ro = sd / ROAD_TILE, go = sd / GROUND_TILE;
  V8_TEX.roadBump.offset.y = ro; V8_TEX.roadRough.offset.y = ro;
  V8_TEX.groundBump.offset.y = go; V8_TEX.groundRough.offset.y = go;
  for (const k in V8_FLOOR.cache) {
    const th = V8_FLOOR.cache[k];
    th.roadMap.offset.y = ro; th.groundMap.offset.y = go;
  }
  V8_FLOOR.scrollDist = sd; V8_FLOOR.roadOff = ro; V8_FLOOR.groundOff = go;
}

function v8FloorInfo() {
  const rm = V8_STATE.roadMat, gm = V8_STATE.groundMat;
  const a = V8_FLOOR.activeA >= 0 ? V8_FLOOR.cache[V8_FLOOR.activeA] : null;
  const b = V8_FLOOR.activeB >= 0 ? V8_FLOOR.cache[V8_FLOOR.activeB] : null;
  return {
    activeA: V8_FLOOR.activeA, activeB: V8_FLOOR.activeB, overlay: V8_FLOOR.overlay,
    overlayOpacity: +V8_FLOOR_RB.opacity.toFixed(3),
    nameA: a ? a.name : null, nameB: b ? b.name : null,
    roadOffsetY: rm.map ? +rm.map.offset.y.toFixed(4) : null,
    roadBumpOffsetY: rm.bumpMap ? +rm.bumpMap.offset.y.toFixed(4) : null,
    roadRoughOffsetY: rm.roughnessMap ? +rm.roughnessMap.offset.y.toFixed(4) : null,
    groundOffsetY: gm.map ? +gm.map.offset.y.toFixed(4) : null,
    groundBumpOffsetY: gm.bumpMap ? +gm.bumpMap.offset.y.toFixed(4) : null,
    groundRoughOffsetY: gm.roughnessMap ? +gm.roughnessMap.offset.y.toFixed(4) : null,
    dist: +(G.dist || 0).toFixed(3), scrollDist: +V8_FLOOR.scrollDist.toFixed(3), titleDist: +V8_FLOOR.titleDist.toFixed(3),
    built: Object.keys(V8_FLOOR.cache).map(Number).sort((x, y) => x - y),
    params: a ? {
      roadBump: a.roadBump, roadRough: a.roadRough, roadEnv: a.roadEnv, roadMetal: a.roadMetal,
      groundBump: a.groundBump, groundRough: a.groundRough, groundEnv: a.groundEnv,
      curb: '#' + a.curb.toString(16).padStart(6, '0'), curbBump: a.curbBump, roadTile: +(ROAD_LEN / 53).toFixed(4), groundTile: +(ROAD_LEN / 82).toFixed(4)
    } : null
  };
}

// verification / tuning handle (harmless for players)
if (window.__v8) {
  window.__v8.floor = {
    info: v8FloorInfo,
    themes: FLOOR_THEMES.map((t, i) => ({ idx: i, id: t.id, name: t.name })),
    ensure: function (i) { return v8FloorTheme(i).name; },
    state: V8_FLOOR,
    ovRoad: v8FloorOvRoad, ovGround: v8FloorOvGround, ovCurbs: V8_FLOOR_OV_CURBS
  };
}
