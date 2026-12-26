// ================================================================ 푸른뱀돌이 (3D spring plush character)
// Real-plush look: a soft sky-blue 2.4-turn spiral spring (coil) with big dark-blue
// spots, a neck rising from the top of the coil and a round smiling head with simple
// black oval eyes. Everything is deformed with a small spring-damper so jumps stretch
// the coil, landings squash it and slides flatten it.
function buildSnake() {
  const group = new THREE.Group();

  // ---------------------------------------------------------------- plush texture helpers
  function rng(seed) {
    let s = seed >>> 0;
    return function () { s = (Math.imul(s, 1664525) + 1013904223) >>> 0; return s / 4294967296; };
  }
  function fiber(g, w, h, count, alpha, rnd) {
    for (let i = 0; i < count; i++) {
      const light = rnd() < 0.5;
      g.fillStyle = light
        ? 'rgba(255,255,255,' + (alpha * (0.5 + rnd())).toFixed(3) + ')'
        : 'rgba(44,118,220,' + (alpha * (0.5 + rnd())).toFixed(3) + ')';
      const s = 0.8 + rnd() * 2.2;
      g.beginPath();
      g.ellipse(rnd() * w, rnd() * h, s, s * (0.5 + rnd() * 0.8), rnd() * Math.PI, 0, TAU);
      g.fill();
    }
  }

  // ---------------------------------------------------------------- spring path
  // 2.4-turn coil -> curling transition inward -> short vertical neck
  const R_COIL = 0.47, R_TUBE = 0.25, PITCH = 0.35, TURNS = 2.4;
  const COIL_TOP = R_TUBE + PITCH * TURNS;   // 1.09
  const NECK_BASE = COIL_TOP + 0.40;         // 1.49
  const NECK_TOP = NECK_BASE + 0.39;         // 1.88 — neck tube reaches well inside the head
  const HX = 0.50, HY = 0.44, HZ = 0.50;     // head ellipsoid radii
  const HEAD_Y = 2.08, HEAD_Z = -0.03;
  // The head hangs on the *stretched* neck top (NECK_TOP * sy) and the neck tip stays
  // HEAD_ATTACH inside the head, so the neck and head are deeply joined at every sy (0.50~1.62).
  const HEAD_ATTACH = HEAD_Y - NECK_TOP;     // 0.20
  const COIL_N = 120, TRANS_N = 30;

  const pts = [];
  for (let i = 0; i <= COIL_N; i++) {
    const t = i / COIL_N;
    const th = Math.PI / 2 - TAU * TURNS * (1 - t);
    pts.push(new THREE.Vector3(Math.cos(th) * R_COIL, R_TUBE + PITCH * TURNS * t, Math.sin(th) * R_COIL));
  }
  for (let i = 1; i <= TRANS_N; i++) {
    const tt = i / TRANS_N;
    const ang = Math.PI / 2 + tt * Math.PI * 0.92;
    const rad = lerp(R_COIL, 0.0, smooth(tt));
    const y = lerp(COIL_TOP, NECK_BASE, Math.pow(smooth(tt), 0.82));
    pts.push(new THREE.Vector3(Math.cos(ang) * rad, y, Math.sin(ang) * rad));
  }
  pts.push(new THREE.Vector3(0, lerp(NECK_BASE, NECK_TOP, 0.5), 0));
  pts.push(new THREE.Vector3(0, NECK_TOP, 0));
  const curve = new THREE.CatmullRomCurve3(pts, false, 'centripetal', 0.5);

  // arc-length fractions of the coil / transition ends
  const totalLen = curve.getLength();
  let lenCoil = 0, lenTrans = 0;
  for (let i = 1; i < pts.length; i++) {
    const d = pts[i].distanceTo(pts[i - 1]);
    if (i <= COIL_N) lenCoil += d;
    else if (i <= COIL_N + TRANS_N) lenTrans += d;
  }
  const tCoil = clamp(lenCoil / totalLen, 0.01, 0.99);
  const tTrans = clamp((lenCoil + lenTrans) / totalLen, tCoil + 0.01, 0.992);

  // ---------------------------------------------------------------- tube mesh (variable radius, rounded tail tip)
  const SEG = 232, RAD = 16;
  const frames = curve.computeFrenetFrames(SEG, false);
  const CAP_T = R_TUBE / totalLen;
  function tubeRadius(t) {
    let r;
    if (t < tCoil) r = R_TUBE;
    else if (t < tTrans) r = lerp(R_TUBE, 0.225, smooth((t - tCoil) / (tTrans - tCoil)));
    else r = 0.215;
    if (t < CAP_T) {
      const k = t / CAP_T;
      r *= Math.sqrt(Math.max(0, 1 - (1 - k) * (1 - k)));
    }
    return r;
  }

  const rows = SEG + 1, cols = RAD + 1;
  const posArr = new Float32Array(rows * cols * 3);
  const norArr = new Float32Array(rows * cols * 3);
  const uvArr = new Float32Array(rows * cols * 2);
  const idxArr = [];
  const _P = new THREE.Vector3();
  for (let i = 0; i < rows; i++) {
    const t = i / SEG;
    curve.getPointAt(t, _P);
    const N = frames.normals[i], B = frames.binormals[i];
    const r = tubeRadius(t);
    for (let j = 0; j < cols; j++) {
      const a = (j / RAD) * TAU;
      const ca = Math.cos(a), sa = Math.sin(a);
      const nx = N.x * ca + B.x * sa, ny = N.y * ca + B.y * sa, nz = N.z * ca + B.z * sa;
      const o = (i * cols + j) * 3;
      posArr[o] = _P.x + nx * r; posArr[o + 1] = _P.y + ny * r; posArr[o + 2] = _P.z + nz * r;
      norArr[o] = nx; norArr[o + 1] = ny; norArr[o + 2] = nz;
      const uo = (i * cols + j) * 2;
      uvArr[uo] = t; uvArr[uo + 1] = j / RAD;
    }
  }
  for (let i = 0; i < SEG; i++) {
    for (let j = 0; j < RAD; j++) {
      const a0 = i * cols + j, a1 = a0 + 1, b0 = a0 + cols, b1 = b0 + 1;
      idxArr.push(a0, a1, b0, b0, a1, b1);
    }
  }
  const springGeo = new THREE.BufferGeometry();
  springGeo.setAttribute('position', new THREE.BufferAttribute(posArr, 3));
  springGeo.setAttribute('normal', new THREE.BufferAttribute(norArr, 3));
  springGeo.setAttribute('uv', new THREE.BufferAttribute(uvArr, 2));
  springGeo.setIndex(idxArr);
  springGeo.computeBoundingSphere();

  // ring angle (v in 0..1) whose outward normal faces a given world direction
  function dirToV(t, dx, dy, dz) {
    const i = clamp(Math.round(t * SEG), 0, SEG);
    const N = frames.normals[i], B = frames.binormals[i];
    const phi = Math.atan2(dx * B.x + dy * B.y + dz * B.z, dx * N.x + dy * N.y + dz * N.z);
    return phi / TAU;
  }

  // ---------------------------------------------------------------- spring texture (sky blue + big dark-blue spots)
  const SPR_W = 1024, SPR_H = 256;
  const springTex = makeCanvas(SPR_W, SPR_H, (g, w, h) => {
    const rnd = rng(20261223);
    const txU = w / totalLen, tyU = h / (TAU * R_TUBE);
    g.fillStyle = '#94daff'; g.fillRect(0, 0, w, h);
    fiber(g, w, h, 4200, 0.05, rnd);

    const blob = (t, v, rWorld) => {
      const cx = t * w;
      const cy = (((v % 1) + 1) % 1) * h;
      const rx = rWorld * txU, ry = rWorld * tyU;
      const rot = (rnd() - 0.5) * 1.4;
      const n = 16;
      const rr = [];
      for (let k = 0; k < n; k++) rr.push(0.80 + rnd() * 0.38);
      const cr = Math.cos(rot), sr = Math.sin(rot);
      for (const oy of [-h, 0, h]) {
        const y0 = cy + oy;
        if (y0 + ry * 1.5 < 0 || y0 - ry * 1.5 > h) continue;
        const vp = [];
        for (let k = 0; k < n; k++) {
          const a = (k / n) * TAU;
          const ex = Math.cos(a) * rx * rr[k], ey = Math.sin(a) * ry * rr[k];
          vp.push([cx + ex * cr - ey * sr, y0 + ex * sr + ey * cr]);
        }
        g.beginPath();
        g.moveTo((vp[n - 1][0] + vp[0][0]) / 2, (vp[n - 1][1] + vp[0][1]) / 2);
        for (let k = 0; k < n; k++) {
          const p0 = vp[k], p1 = vp[(k + 1) % n];
          g.quadraticCurveTo(p0[0], p0[1], (p0[0] + p1[0]) / 2, (p0[1] + p1[1]) / 2);
        }
        g.closePath();
        const gr = g.createRadialGradient(cx - rx * 0.15, y0 - ry * 0.2, rx * 0.08, cx, y0, Math.max(rx, ry) * 1.15);
        gr.addColorStop(0, '#1e88ff');
        gr.addColorStop(0.62, '#1478f2');
        gr.addColorStop(1, '#0a54cc');
        g.fillStyle = gr; g.fill();
        g.lineWidth = 2.5;
        g.strokeStyle = 'rgba(4, 48, 140, 0.5)';
        g.stroke();
      }
    };

    // big patches around the coil, anchored to directions seen from behind (+z) and from the side (+x/-x)
    const coilAnchors = [
      [0.055, 0, 0, -1], [0.12, 0, 0, 1], [0.19, 1, 0, 0], [0.26, 0, 0, -1],
      [0.33, 0, 0, 1], [0.40, -1, 0, 0], [0.47, 1, 0, 0], [0.54, 0, 0, -1],
      [0.61, 0, 0, 1], [0.68, -1, 0, 0], [0.75, 1, 0, 0], [0.82, 0, 0, -1],
      [0.88, 0, 0, 1], [0.96, 1, 0, 0], [0.30, -1, 0, 0], [0.57, 0, 0, -1]
    ];
    for (const c of coilAnchors) {
      const t = 0.03 + c[0] * (tCoil - 0.05);
      blob(t, dirToV(t, c[1], c[2], c[3]), 0.23 + rnd() * 0.08);
    }
    // transition + neck patches (back of the neck = +z, visible from behind)
    const tMid = lerp(tCoil, tTrans, 0.45);
    blob(tMid, dirToV(tMid, 0, 0.4, 0.9), 0.20);
    blob(lerp(tCoil, tTrans, 0.8), dirToV(lerp(tCoil, tTrans, 0.8), 0.1, 0.2, -0.97), 0.17);
    blob(lerp(tTrans, 1, 0.35), dirToV(lerp(tTrans, 1, 0.35), 0, 0, 1), 0.165);
    blob(lerp(tTrans, 1, 0.55), dirToV(lerp(tTrans, 1, 0.55), 0.35, 0, -0.92), 0.14);

    fiber(g, w, h, 2600, 0.04, rnd);
  });
  springTex.wrapT = THREE.RepeatWrapping;
  springTex.anisotropy = renderer.capabilities.getMaxAnisotropy();

  // plush fabric for the head + a dark-blue spot on the back of the head
  // (sphere UV: u 0.25 = straight back (+z); canvas row = theta from top / pi * h)
  const headTex = makeCanvas(256, 256, (g, w, h) => {
    const rnd = rng(9811);
    g.fillStyle = '#94daff'; g.fillRect(0, 0, w, h);
    fiber(g, w, h, 2600, 0.055, rnd);
    const headBlob = (cu, thetaFrac, rx, ry) => {
      const cx = cu * w, cy = thetaFrac * h;
      const n = 14, rr = [], vp = [];
      const rot = (rnd() - 0.5) * 1.1, cr = Math.cos(rot), sr = Math.sin(rot);
      for (let k = 0; k < n; k++) rr.push(0.82 + rnd() * 0.34);
      for (let k = 0; k < n; k++) {
        const a = (k / n) * TAU;
        const ex = Math.cos(a) * rx * rr[k], ey = Math.sin(a) * ry * rr[k];
        vp.push([cx + ex * cr - ey * sr, cy + ex * sr + ey * cr]);
      }
      g.beginPath();
      g.moveTo((vp[n - 1][0] + vp[0][0]) / 2, (vp[n - 1][1] + vp[0][1]) / 2);
      for (let k = 0; k < n; k++) {
        const p0 = vp[k], p1 = vp[(k + 1) % n];
        g.quadraticCurveTo(p0[0], p0[1], (p0[0] + p1[0]) / 2, (p0[1] + p1[1]) / 2);
      }
      g.closePath();
      const gr = g.createRadialGradient(cx - rx * 0.15, cy - ry * 0.2, rx * 0.08, cx, cy, Math.max(rx, ry) * 1.15);
      gr.addColorStop(0, '#1e88ff');
      gr.addColorStop(0.62, '#1478f2');
      gr.addColorStop(1, '#0a54cc');
      g.fillStyle = gr; g.fill();
      g.lineWidth = 2;
      g.strokeStyle = 'rgba(4, 48, 140, 0.5)';
      g.stroke();
    };
    headBlob(0.264, 0.42, 23, 35);
    headBlob(0.215, 0.50, 14, 21);
    fiber(g, w, h, 900, 0.03, rnd);
  });
  const bumpTex = makeCanvas(128, 128, (g, w, h) => {
    const rnd = rng(771);
    g.fillStyle = '#808080'; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 3200; i++) {
      const v = 96 + Math.floor(rnd() * 64);
      g.fillStyle = 'rgb(' + v + ',' + v + ',' + v + ')';
      g.fillRect(rnd() * w, rnd() * h, 1 + rnd() * 1.4, 1 + rnd() * 1.4);
    }
  });
  bumpTex.wrapS = bumpTex.wrapT = THREE.RepeatWrapping;
  bumpTex.repeat.set(2.5, 2.5);

  // ---------------------------------------------------------------- materials
  // v5.2 쨍한 하늘색: the plush partly self-glows with its own texture (emissiveMap) so the
  // bright sky blue & cobalt spots stay true under any stage light (night / space / neptune),
  // while the lit part (color) still gives soft 3D shading. Slightly lower roughness = clean highlight.
  const EM_INT = 0.34;   // v8: under ACES tone mapping this keeps the plush sky-blue (#94daff) saturated
  const PLUSH_DIFF = 0xb4b4b4;
  const matSpring = new THREE.MeshStandardMaterial({ map: springTex, emissiveMap: springTex, bumpMap: bumpTex, bumpScale: 0.012, roughness: 0.72, metalness: 0, color: PLUSH_DIFF, emissive: 0xffffff, emissiveIntensity: EM_INT });
  const matHead = new THREE.MeshStandardMaterial({ map: headTex, emissiveMap: headTex, bumpMap: bumpTex, bumpScale: 0.012, roughness: 0.72, metalness: 0, color: PLUSH_DIFF, emissive: 0xffffff, emissiveIntensity: EM_INT });
  // v8: cloth roughness map (plush fibres catch light) + fresnel rim + soft backlit translucency
  const matEye = new THREE.MeshBasicMaterial({ color: 0x15151d });
  const matMouth = new THREE.MeshBasicMaterial({ color: 0x1d2430 });
  const matBlush = new THREE.MeshBasicMaterial({ color: 0xff8fa8, transparent: true, opacity: 0.55, depthWrite: false });
  const matLoop = new THREE.MeshStandardMaterial({ color: 0xd7e3ee, roughness: 0.7, metalness: 0 });
  if (typeof v8PatchSnakeMat === 'function') {
    v8PatchSnakeMat(matSpring); v8PatchSnakeMat(matHead); v8PatchSnakeMat(matLoop, { loop: true });
  }
  const flashMats = [matSpring, matHead];

  // ---------------------------------------------------------------- hierarchy
  const body = new THREE.Group();
  group.add(body);
  const springGroup = new THREE.Group();
  body.add(springGroup);
  const springMesh = new THREE.Mesh(springGeo, matSpring);
  springGroup.add(springMesh);

  const headGroup = new THREE.Group();
  body.add(headGroup);

  // skull (soft rounded ellipsoid)
  const headGeo = new THREE.SphereGeometry(1, 30, 22);
  const skull = new THREE.Mesh(headGeo, matHead);
  skull.scale.set(HX, HY, HZ);
  headGroup.add(skull);

  const _zAxis = new THREE.Vector3(0, 0, 1);
  function ellipsoidDir(dx, dy, dz) {
    const d = new THREE.Vector3(dx, dy, dz).normalize();
    const p = new THREE.Vector3(d.x * HX, d.y * HY, d.z * HZ);
    const n = new THREE.Vector3(d.x / HX, d.y / HY, d.z / HZ).normalize();
    return { p, n };
  }

  // dark-blue patches on the back of the head are painted into headTex (see above)

  // simple vertical black oval eyes
  const eyes = [];
  const eyeGeo = new THREE.SphereGeometry(1, 18, 14);
  const EYE_Y = 0.118;
  for (const s of [-1, 1]) {
    const { p, n } = ellipsoidDir(s * 0.86, 0.10, -0.50);
    const eg = new THREE.Group();
    eg.position.copy(p).multiplyScalar(0.995);
    eg.quaternion.setFromUnitVectors(_zAxis, n);
    const ball = new THREE.Mesh(eyeGeo, matEye);
    ball.scale.set(0.062, EYE_Y, 0.034);
    ball.position.z = 0.014;
    eg.add(ball);
    headGroup.add(eg);
    eyes.push(ball);
  }

  // thin smile line wrapping around the cheeks
  const mouthPts = [];
  for (let k = 0; k <= 26; k++) {
    const a = -1.28 + 2.56 * (k / 26);
    const beta = -0.42 + 0.36 * Math.pow(a / 1.28, 2);
    const cb = Math.cos(beta);
    mouthPts.push(new THREE.Vector3(
      HX * Math.sin(a) * cb * 1.012,
      HY * Math.sin(beta) * 1.012,
      -HZ * Math.cos(a) * cb * 1.012
    ));
  }
  const mouthCurve = new THREE.CatmullRomCurve3(mouthPts);
  const mouth = new THREE.Mesh(new THREE.TubeGeometry(mouthCurve, 28, 0.016, 6, false), matMouth);
  headGroup.add(mouth);

  // tiny soft blush on the cheek below the eye
  for (const s of [-1, 1]) {
    const { p, n } = ellipsoidDir(s * 0.86, -0.34, -0.28);
    const b = new THREE.Mesh(eyeGeo, matBlush);
    b.scale.set(0.08, 0.048, 0.014);
    b.position.copy(p).multiplyScalar(1.005);
    b.quaternion.setFromUnitVectors(_zAxis, n);
    headGroup.add(b);
  }

  // tiny cord loop on top of the head (like the real keyring plush)
  const headLoop = new THREE.Mesh(new THREE.TorusGeometry(0.058, 0.018, 8, 18), matLoop);
  headLoop.position.set(0.01, HY + 0.048, 0.0);
  headLoop.rotation.set(0.10, 2.20, 0.12);
  headGroup.add(headLoop);

  // initial pose
  springGroup.scale.set(1, 1, 1);
  headGroup.position.set(0, HEAD_Y, HEAD_Z);

  // ---------------------------------------------------------------- boost aura & sparkles
  // v7 부드러운 글로우 — 하늘색(#94daff)이 날아가지 않을 만큼 아주 은은한 뒤쪽 백라이트
  const glowMat = new THREE.SpriteMaterial({ map: HALO_TEX, color: 0x9fe4ff, transparent: true, opacity: 0.20, depthWrite: false, blending: THREE.AdditiveBlending, fog: false });
  const softGlow = new THREE.Sprite(glowMat);
  softGlow.scale.set(3.5, 4.3, 1); softGlow.position.set(0, 1.25, -0.35);
  group.add(softGlow);
  const auraMat = new THREE.SpriteMaterial({ map: HALO_TEX, color: 0x7fe6ff, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending, fog: false });
  const aura = new THREE.Sprite(auraMat);
  aura.scale.set(3.9, 3.9, 1); aura.position.set(0, 1.15, 0.05); aura.visible = false;
  group.add(aura);
  const sparkles = [];
  for (let i = 0; i < 4; i++) {
    const sm = new THREE.SpriteMaterial({ map: HALO_TEX, color: 0xc8f6ff, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending, fog: false });
    const sp = new THREE.Sprite(sm);
    sp.scale.setScalar(0.55); sp.visible = false;
    group.add(sp); sparkles.push(sp);
  }

  // ---------------------------------------------------------------- animation state
  let phase = 0, blink = 0, blinkT = 2.6;
  let sy = 1, syV = 0, wasGround = true;

  function update(dt, st) {
    const air = st.air || 0, sl = st.slide || 0, boost = st.boost || 0, turn = st.turn || 0;
    const title = !!st.title;
    const onGround = st.onGround !== false;
    const vy = st.vy || 0;
    const speed = st.speed || 8;
    const rate = 6.4 + Math.min(15, speed * 0.34);
    phase += dt * rate * (title ? 0.40 : 1) * (boost > 0 ? 1.35 : 1) * (1 + 0.25 * sl);

    blinkT -= dt;
    if (blinkT < 0) { blink = 0.11; blinkT = rand(2.4, 4.8); }
    if (blink > 0) blink -= dt;
    const eyeY = sl > 0.05 ? lerp(1, 0.36, sl) : (blink > 0 ? 0.12 : 1);
    for (const e of eyes) e.scale.y = damp(e.scale.y, EYE_Y * eyeY, 28, dt);

    // ---- spring target (stretch / squash / slide flatten / bouncy run)
    const runBounce = Math.abs(Math.sin(phase * 0.85));
    let targetSy;
    if (title) {
      targetSy = 0.985 + Math.sin(phase * 1.6) * 0.03;
    } else if (!onGround) {
      if (vy > 2.2) targetSy = 1.40;        // launch: spring stretches way up
      else if (vy > -2.2) targetSy = 0.93;  // apex: slight gather
      else targetSy = 1.10;                 // falling: stretch a bit again
    } else if (sl > 0.04) {
      targetSy = 1 - 0.46 * sl;             // slide: flattened coil (v7 한 칸 더 납작하게)
    } else {
      targetSy = 1.05 - (0.10 + 0.06 * boost) * runBounce + 0.04 * boost;
    }

    // under-damped spring so landings/launches bounce a little
    syV += ((targetSy - sy) * 150 - syV * 10.5) * dt;
    sy += syV * dt;
    sy = clamp(sy, 0.50, 1.62);
    if (!title) {
      if (wasGround && !onGround) syV += 4.0;
      else if (!wasGround && onGround) syV -= 5.0;
    }
    wasGround = onGround;

    const sxz = 1 + (1 - sy) * 0.36;        // volume-ish: stretch = slimmer, squash = wider
    const szMul = 1 + 0.14 * sl;
    springGroup.scale.set(sxz, sy, sxz * szMul);

    // ---- head rides on top of the stretching spring
    // The neck tube is scaled by sy with the spring group, so its top sits at NECK_TOP * sy.
    // Attaching the head there (instead of a separate HEAD_Y * sy) keeps the neck tip buried
    // HEAD_ATTACH inside the head ellipsoid even at full stretch, so no gap can open.
    const sz = sxz * szMul;
    const bob = title ? Math.sin(phase * 1.1) * 0.018 : Math.sin(phase * 1.7 + 0.7) * 0.022 * (1 - air) * (1 - sl);
    const neckTopY = NECK_TOP * sy;
    headGroup.position.set(0, neckTopY + HEAD_ATTACH + bob - 0.11 * sl, HEAD_Z * sz - 0.10 * sl);

    let hx, hy;
    if (title) { hx = Math.sin(phase * 0.9) * 0.035; hy = Math.sin(phase * 0.7) * 0.12; }
    else if (!onGround) { hx = vy > 0 ? 0.22 : -0.16; hy = -turn * 0.22; }
    else {
      hx = -0.52 * sl + Math.sin(phase * 1.7) * 0.02 * (1 - sl);
      hy = (-turn * 0.34 + Math.sin(phase * 0.85) * 0.05) * (1 - 0.6 * sl);
    }
    headGroup.rotation.x = damp(headGroup.rotation.x, hx, 16, dt);
    headGroup.rotation.y = damp(headGroup.rotation.y, hy, 16, dt);
    headGroup.rotation.z = damp(headGroup.rotation.z, -turn * 0.14, 14, dt);

    // ---- whole-body bounce, forward lean and lane tilt
    body.position.y = title ? 0 : runBounce * 0.10 * (1 + 0.7 * boost) * (1 - air) * (1 - sl);
    body.rotation.x = title ? 0
      : -0.05 - 0.12 * boost - 0.20 * sl + 0.05 * air + Math.sin(phase * 1.7) * 0.022 * (1 - air) * (1 - sl);
    body.rotation.z = -turn * 0.26 * (1 - 0.5 * sl) + (title ? 0 : Math.sin(phase * 0.85) * 0.032 * (1 - air) * (1 - sl));

    // ---- soft plush glow (은은하게 숨쉬는 백라이트) + boost aura + orbiting sparkles
    glowMat.opacity = 0.16 + 0.05 * Math.sin(phase * 1.3) + boost * 0.10;
    softGlow.scale.set(3.5 + 0.2 * Math.sin(phase * 1.1), 4.3 + 0.2 * Math.sin(phase * 1.1), 1);
    auraMat.opacity = boost * (0.55 + Math.sin(phase * 2.2) * 0.12);
    aura.visible = boost > 0.02;
    aura.scale.setScalar(3.9 + Math.sin(phase * 2.2) * 0.25);
    for (let i = 0; i < sparkles.length; i++) {
      const sp = sparkles[i];
      const a = phase * 1.6 + i * (TAU / sparkles.length);
      sp.position.set(Math.cos(a) * 0.95, 0.80 + Math.sin(a * 1.8 + i * 1.7) * 0.68, Math.sin(a) * 0.95);
      sp.material.opacity = boost * (0.5 + 0.35 * Math.sin(phase * 3 + i * 1.3));
      sp.visible = boost > 0.02;
      sp.scale.setScalar(0.5 + 0.1 * Math.sin(phase * 4 + i));
    }
  }

  function reset() {
    phase = 0; blink = 0; blinkT = rand(1.8, 3.6);
    sy = 1; syV = 0; wasGround = true;
    for (const e of eyes) e.scale.y = EYE_Y;
    springGroup.scale.set(1, 1, 1);
    headGroup.position.set(0, HEAD_Y, HEAD_Z);
    headGroup.rotation.set(0, 0, 0);
    body.position.y = 0;
    body.rotation.set(0, 0, 0);
  }

  function setFlash(f) {
    for (const m of flashMats) {
      m.emissive.setRGB(1, Math.max(0, 1 - f * 0.55), Math.max(0, 1 - f * 0.35));
      m.emissiveIntensity = EM_INT + f * 0.95;
    }
  }

  // v6 리액션용 가벼운 탄성 바운스 — 스프링에 잠깐 힘을 실어 통통 튀게 한다
  function bounce(v) {
    syV += (v == null ? 3.2 : v);
  }

  return { group, update, setFlash, reset, bounce };
}
