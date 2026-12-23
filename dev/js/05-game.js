// ================================================================ game state
const G = {
  state: 'title', mode: 'slow',
  score: 0, coins: 0, stars: 0, hearts: 3,
  dist: 0, stage: 0, stageStart: 0, speedBase: 13.6, speed: 13.6,
  lane: 0, px: 0, py: 0, vy: 0, onGround: true, sliding: 0, slideVis: 0, jumpBuf: 0,
  boostGauge: 0, boostT: 0, boostTrail: 0,
  invuln: 0, hitFlash: 0, shake: 0,
  camTarget: 0, camT: 0, zScale: 1,
  stageVisual: 0, stageVisualPrev: 0, themeT: 1,
  time: 0, best: { score: 0, stars: 0 }, firstPat: true, newRecord: false
};
try {
  const b = JSON.parse(localStorage.getItem('blue-snake-racing-best') || 'null');
  if (b && typeof b.score === 'number') G.best = { score: b.score | 0, stars: b.stars | 0 };
} catch (e) {}
try {
  const m = localStorage.getItem('blue-snake-racing-mode');
  if (m === 'brave' || m === 'slow') G.mode = m;
} catch (e) {}

const playTap = { t: -1e9, lane: 0 };   // 놀이 영역 마지막 짧은 탭 (더블탭 점프 판정용)
let snake = null;
let titleProps = null, titleDecor = null;
let frameW = 390, frameH = 844;
let lastT = performance.now();
let lastBestStars = -1, lastGaugeN = -1, lastBoostState = '@';
let lastHudBest = -1;
let flashT = 0, flashDur = 0.3, flashStrength = 0;
let toastTimer = 0;

// ---------------------------------------------------------------- DOM refs
const elTitle = $('#title'), elHud = $('#hud'), elControls = $('#controls');
const elPause = $('#pause'), elOver = $('#over'), elClear = $('#clear');
const elScore = $('#scoreVal'), elBestStars = $('#bestStars'), elHearts = $('#hearts');
const elHudBest = $('#hudBest'), elBestScoreVal = $('#bestScoreVal');
const elStageChip = $('#stageChip'), elTrack = $('#stageTrack'), elToast = $('#toast');
const elCamBadge = $('#camBadge'), elCamBtn = $('#btnCam'), elMuteIcon = $('#muteIcon');
const elGauge = $('#gauge'), elBoostBtn = $('#btnBoost'), elBoostLabel = $('#boostLabel');
const elSpeedFx = $('#fx-speed'), elHitFx = $('#fx-hit'), elFlashFx = $('#fx-flash');
const elFloaties = $('#floaties');
const elLaneZones = { '-1': document.querySelector('#laneFx .lz.left'), '0': document.querySelector('#laneFx .lz.mid'), '1': document.querySelector('#laneFx .lz.right') };
const elTutorial = $('#tutorial');
const elTRecord = $('#tRecord'), elTPath = $('#tPath');
const elEndVid = $('#endingVideo');

// ---------------------------------------------------------------- ending video (엄마 재회)
function playEndingVideo() {
  if (!elEndVid) return;
  try { if (elEndVid.readyState >= 1) elEndVid.currentTime = 0; } catch (e) {}
  const p = elEndVid.play();
  if (p && p.catch) p.catch(() => {});
}
function stopEndingVideo() {
  if (!elEndVid) return;
  try { elEndVid.pause(); elEndVid.currentTime = 0; } catch (e) {}
}

// ---------------------------------------------------------------- UI builders
const HUD_HEART_RED = './assets/hud_heart_red.webp';
const HUD_HEART_GRAY = './assets/hud_heart_gray.webp';
const MAX_HEARTS = 3;
function buildHearts() {
  elHearts.innerHTML = '';
  for (let i = 0; i < MAX_HEARTS; i++) {
    elHearts.insertAdjacentHTML('beforeend', '<img class="heart" src="' + HUD_HEART_RED + '" alt="생명">');
  }
}
function updateHearts() {
  const imgs = elHearts.children;
  for (let i = 0; i < imgs.length; i++) {
    const on = i < G.hearts;
    const src = on ? HUD_HEART_RED : HUD_HEART_GRAY;
    if (imgs[i].getAttribute('src') !== src) imgs[i].setAttribute('src', src);
    imgs[i].classList.toggle('off', !on);
  }
}
function initGauge() {
  let h = '';
  for (let i = 0; i < 10; i++) h += '<i></i>';
  elGauge.innerHTML = h;
}
function initStageTrack() {
  let h = '<div class="fill" id="trackFill"></div>';
  STAGES.forEach((s, i) => {
    h += '<div class="step" data-i="' + i + '"><span class="dot">' + s.icon + '</span><span class="nm">' + s.name + '</span></div>';
  });
  elTrack.innerHTML = h;
  let p = '';
  STAGES.forEach(s => {
    p += '<div class="pstep"><span class="pdot">' + s.icon + '</span><span class="pnm">' + s.name + '</span></div>';
  });
  elTPath.innerHTML = p;
}
function updateStageUI() {
  const steps = elTrack.querySelectorAll('.step');
  steps.forEach((st, i) => {
    st.classList.toggle('done', i < G.stage);
    st.classList.toggle('cur', i === G.stage);
  });
  const fill = elTrack.querySelector('#trackFill');
  const w = elTrack.clientWidth;
  if (fill && w) fill.style.width = ((w - 26) * (G.stage / (STAGES.length - 1))).toFixed(1) + 'px';
  elStageChip.textContent = 'STAGE ' + (G.stage + 1) + ' · ' + STAGES[G.stage].name;
  // 조작 가이드·레인 탭 설명 문구는 STAGE 1(낮)에서만 (물결 피드백 자체는 모든 스테이지에서 동작)
  if (typeof frameEl !== 'undefined') frameEl.classList.toggle('guide-lv1', G.stage === 0);
}
function updateGaugeUI() {
  const n = Math.round(clamp(G.boostGauge, 0, 100) / 10);
  if (n !== lastGaugeN) {
    lastGaugeN = n;
    const segs = elGauge.children;
    for (let i = 0; i < segs.length; i++) segs[i].classList.toggle('on', i < n);
  }
  const st = G.boostT > 0 ? 'active' : (G.boostGauge >= 100 ? 'ready' : '');
  if (st !== lastBoostState) {
    lastBoostState = st;
    elBoostBtn.classList.toggle('ready', st === 'ready');
    elBoostBtn.classList.toggle('active', st === 'active');
    elBoostLabel.textContent = st === 'active' ? '부스트 중!' : (st === 'ready' ? '터치 발동!' : '부스트');
  }
  elSpeedFx.style.opacity = G.boostT > 0 ? '0.8' : '0';
}
function updateCamUI() {
  const label = G.camTarget === 0 ? '뒤에서' : '옆에서';
  elCamBadge.textContent = label;
  elCamBtn.setAttribute('aria-label', '시점 바꾸기 (지금 ' + label + ' 보기)');
}
// 플레이 중 최고점수 HUD: 기존 최고점수(>0)를 처음 넘으면 한 번만 신기록 연출
function setBestHud(num) {
  if (num !== lastHudBest) { lastHudBest = num; elBestScoreVal.textContent = num.toLocaleString(); }
}
function resetBestHud() {
  elHudBest.classList.remove('new-record');
  lastHudBest = -1;
  setBestHud(G.best.score);
}
// 3레인 탭·스크럽 시각 피드백: 누른/지나간 구역에 잠깐 화살표·물결이 번쩍
let laneFxTimer = 0;
function laneFlash(lane) {
  const z = elLaneZones[String(lane)];
  if (!z) return;
  for (const k in elLaneZones) if (elLaneZones[k] && elLaneZones[k] !== z) elLaneZones[k].classList.remove('on');
  z.classList.remove('on');
  void z.offsetWidth;
  z.classList.add('on');
  clearTimeout(laneFxTimer);
  laneFxTimer = setTimeout(() => { z.classList.remove('on'); }, 360);
}
// 최초 1회 조작법 가이드 (?tutorial=1 로 언제든 다시 볼 수 있음) — STAGE 1(낮) 전용
let tutTimer = 0;
function tutorialForced() {
  try { return /(?:\?|&)tutorial=1\b/.test(location.search); } catch (e) { return false; }
}
function tutorialStageOk() { return G.stage === 0; }   // 설명 가이드는 레벨 1(STAGE 1 · 낮)에서만
function showTutorial(ms) {
  if (!elTutorial) return;
  if (!tutorialStageOk()) { dismissTutorial(); return; }
  elTutorial.classList.remove('hide');
  elTutorial.setAttribute('aria-hidden', 'false');
  clearTimeout(tutTimer);
  tutTimer = setTimeout(dismissTutorial, ms || 3500);
}
function dismissTutorial() {
  clearTimeout(tutTimer);
  if (elTutorial && !elTutorial.classList.contains('hide')) {
    elTutorial.classList.add('hide');
    elTutorial.setAttribute('aria-hidden', 'true');
  }
}
function maybeShowTutorial() {
  if (!tutorialStageOk()) { dismissTutorial(); return; }
  let seen = false;
  try { seen = localStorage.getItem('blue-snake-racing-tutorial') === '1'; } catch (e) {}
  if (!seen || tutorialForced()) {
    try { localStorage.setItem('blue-snake-racing-tutorial', '1'); } catch (e) {}
    showTutorial(3500);
  } else dismissTutorial();
}
function updateTitleRecord() {
  elTRecord.innerHTML = '최고 점수 <b>' + G.best.score.toLocaleString() + '</b> · 최고 별 <b>★ ' + G.best.stars + '</b>';
}
function showOnly(name) {
  elTitle.classList.toggle('hide', name !== 'title');
  elPause.classList.toggle('hide', name !== 'pause');
  elOver.classList.toggle('hide', name !== 'over');
  elClear.classList.toggle('hide', name !== 'clear');
  const inGame = name !== 'title';
  elHud.classList.toggle('hide', !inGame);
  elControls.classList.toggle('hide', !inGame || name === 'over' || name === 'clear');
  if (name !== null) dismissTutorial();
}
function showToast(text, small, ms) {
  elToast.textContent = text;
  elToast.classList.toggle('small', !!small);
  elToast.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => elToast.classList.remove('show'), ms || 1900);
}
function flash(color, strength, dur) {
  elFlashFx.style.background = color;
  flashStrength = strength; flashDur = dur || 0.35; flashT = flashDur;
}
const _v3 = new THREE.Vector3();
function floaty(x, y, z, text, cls) {
  _v3.set(x, y, z).project(camera);
  if (_v3.z > 1) return;
  const sx = (_v3.x * 0.5 + 0.5) * frameW, sy = (-_v3.y * 0.5 + 0.5) * frameH;
  const el = document.createElement('div');
  el.className = 'floaty' + (cls ? ' ' + cls : '');
  el.textContent = text;
  el.style.left = sx.toFixed(1) + 'px'; el.style.top = sy.toFixed(1) + 'px';
  elFloaties.appendChild(el);
  setTimeout(() => { if (el.parentNode) el.parentNode.removeChild(el); }, 830);
}
// tiny "끼끼!" comic pop beside the snake's head on every jump
function kiPopup() {
  _v3.set(G.px, G.py + 3.4, -0.04).project(camera);
  if (_v3.z > 1) return;
  const sx = (_v3.x * 0.5 + 0.5) * frameW, sy = (-_v3.y * 0.5 + 0.5) * frameH;
  const el = document.createElement('div');
  el.className = 'floaty kikki';
  el.textContent = '끼끼!';
  el.style.left = (sx + 46).toFixed(1) + 'px';
  el.style.top = (sy - 4).toFixed(1) + 'px';
  elFloaties.appendChild(el);
  setTimeout(() => { if (el.parentNode) el.parentNode.removeChild(el); }, 560);
}

// ---------------------------------------------------------------- title props / decor
function buildTitleProps() {
  titleProps = new THREE.Group();
  const defs = [
    { kind: 'coin', x: -2.15, y: 1.05, z: 0.6, spin: 2.4, sc: 0.85 },
    { kind: 'coin', x: 2.3, y: 0.72, z: 0.2, spin: 2.8, sc: 0.85 },
    { kind: 'coin', x: -1.82, y: 0.36, z: 0.9, spin: 2.2, sc: 0.8 },
    { kind: 'star', x: 2.1, y: 1.95, z: 0.35, spin: 1.5, sc: 0.85 },
    { kind: 'star', x: -2.35, y: 2.0, z: 0.0, spin: 1.8, sc: 0.85 }
  ];
  for (const d of defs) {
    const g = BUILDERS[d.kind]();
    g.position.set(d.x, d.y, d.z);
    g.scale.setScalar(d.sc || 1);
    g.userData.y = d.y; g.userData.spin = d.spin;
    titleProps.add(g);
  }
  titleProps.visible = false;
  scene.add(titleProps);

  titleDecor = new THREE.Group();
  const P = STAGES[0].pal;
  const place = (type, x, z, sc, ry) => {
    const o = DECOR[type](P); o.position.set(x, 0, z); o.scale.setScalar(sc); o.rotation.y = ry || 0; titleDecor.add(o);
  };
  place('tree', -3.9, 7.2, 1.08, 0.4);
  place('tree', 1.4, 11.8, 0.98, 2.4);
  place('tree', -0.9, 14.5, 0.95, 1.4);
  place('bush', 2.75, 4.0, 0.9, 0.2);
  place('bush', -3.6, 3.0, 0.85, 1.2);
  place('flower', 2.15, 1.5, 1.05, 0.4);
  place('flower', -2.3, 1.0, 0.9, 1.2);
  place('flower', 1.45, 4.4, 0.95, 2.0);
  place('flower', -1.7, 4.0, 0.85, 0.6);
  const cloud = DECOR.cloud(P); cloud.position.set(-3.4, 6.2, 17); cloud.scale.setScalar(1.5); titleDecor.add(cloud);
  const cloud2 = DECOR.cloud(P); cloud2.position.set(2.4, 7.8, 19); cloud2.scale.setScalar(1.25); titleDecor.add(cloud2);
  titleDecor.visible = false;
  scene.add(titleDecor);
}
function setTitleModeVisuals(on) {
  titleProps.visible = on;
  titleDecor.visible = on;
  road.visible = !on;
  curbGroup.visible = !on;
  for (const s of decorSlots) if (s.group) s.group.visible = on ? false : true;
}

// ---------------------------------------------------------------- run lifecycle
function baseSpeed() { return stageSpeedBase(G.stage, G.mode); }

function resetRun() {
  G.score = 0; G.scoreInt = -1; G.coins = 0; G.stars = 0; G.hearts = 3;
  G.dist = 0; G.stage = 0; G.stageStart = 0;
  G.speedBase = baseSpeed(); G.speed = G.speedBase;
  G.lane = 0; G.px = 0; G.py = 0; G.vy = 0; G.onGround = true;
  G.sliding = 0; G.slideVis = 0; G.jumpBuf = 0;
  G.boostGauge = 0; G.boostT = 0; G.boostTrail = 0;
  G.invuln = 0; G.shake = 0; G.hitFlash = 0; G.hitFlash = 0;
  G.camTarget = 0; G.camT = 0; G.zScale = 1;
  G.stageVisual = 0; G.stageVisualPrev = 0; G.themeT = 1;
  G.neptuneProgress = -1;
  playTap.t = -1e9; playTap.lane = 0;
  clearItems();
  resetHeartSpawn();
  nextPatternDist = 24;
  G.firstPat = true;
  applyTheme();
  decorSetTheme(0, true);
  setTitleModeVisuals(false);
  snake.group.scale.set(1, 1, 1);
  updateHearts();
  updateCamUI();
  updateStageUI();
  lastGaugeN = -1; lastBoostState = '@';
  updateGaugeUI();
  lastBestStars = -1;
  G.newRecord = false;
  resetBestHud();
  snake.group.position.set(0, 0, 0);
  snake.group.rotation.set(0, 0, 0);
  snake.setFlash(0);
  if (snake.reset) snake.reset();
}

function startRun() {
  SFX.ensure(); SFX.click();
  stopEndingVideo();
  BGM.switchToMain(); BGM.setLevel(0.38); BGM.start();   // first user gesture → background music starts (autoplay policy safe)
  resetRun();
  G.state = 'playing';
  showOnly(null);
  elSpeedFx.style.opacity = '0';
  flash('#c9f0ff', 0.85, 0.45);
  showToast('STAGE 1 · ' + STAGES[0].name + ' 출발!', false, 1600);
  maybeShowTutorial();
  SFX.start();
  lastT = performance.now();
}

function goTitle() {
  clearItems();
  stopEndingVideo();
  BGM.switchToMain(); BGM.setLevel(0.30);
  G.boostT = 0; G.boostGauge = 0; G.invuln = 0; G.sliding = 0; G.slideVis = 0; G.py = 0; G.vy = 0; G.onGround = true;
  G.camTarget = 0; G.camT = 0; G.zScale = 1;
  G.stageVisual = 0; G.stageVisualPrev = 0; G.themeT = 1; G.stage = 0;
  G.px = 0;
  playTap.t = -1e9; playTap.lane = 0;
  applyTheme();
  decorSetTheme(0, true);
  setTitleModeVisuals(true);
  snake.group.position.set(0, 0, 0);
  snake.group.scale.set(1, 1, 1);
  snake.setFlash(0);
  if (snake.reset) snake.reset();
  G.state = 'title';
  snapTitleCamera();
  updateTitleRecord();
  resetBestHud();
  updateCamUI();
  updateStageUI();
  elSpeedFx.style.opacity = '0';
  showOnly('title');
  SFX.click();
}

function pauseGame() {
  if (G.state !== 'playing') return;
  G.state = 'paused';
  BGM.pause();
  showOnly('pause');
  SFX.click();
}
function resumeGame() {
  if (G.state !== 'paused') return;
  G.state = 'playing';
  BGM.resume();
  showOnly(null);
  lastT = performance.now();
  SFX.click();
}
function togglePause() {
  if (G.state === 'playing') pauseGame();
  else if (G.state === 'paused') resumeGame();
}
function saveBest() {
  const sc = Math.floor(G.score);
  const newScore = sc > G.best.score, newStars = G.stars > G.best.stars;
  if (newScore) G.best.score = sc;
  if (newStars) G.best.stars = G.stars;
  try { localStorage.setItem('blue-snake-racing-best', JSON.stringify(G.best)); } catch (e) {}
  setBestHud(Math.max(G.best.score, sc));
  return { newScore, newStars };
}
function gameOver() {
  G.state = 'over';
  BGM.switchToMain(); BGM.setLevel(0.22);
  const rec = saveBest();
  $('#overScore').textContent = Math.floor(G.score).toLocaleString();
  $('#overStars').textContent = G.stars;
  $('#overStage').textContent = (G.stage + 1) + ' / ' + STAGES.length;
  const el = $('#overBest');
  if (rec.newScore) { el.textContent = '🎉 최고 점수 갱신!'; el.classList.add('big'); }
  else { el.textContent = '최고 점수까지 ' + Math.max(0, G.best.score - Math.floor(G.score)).toLocaleString() + '점'; el.classList.remove('big'); }
  showOnly('over');
  updateTitleRecord();
  SFX.over();
}
function completeRun() {
  G.score += 3000;
  G.state = 'clear';
  BGM.switchToEnding(true);          // 48초 「푸른뱀돌이송」이 엄마 재회 완주 화면에서도 이어집니다 (loop)
  BGM.setEndLevel(0.46);
  const rec = saveBest();
  $('#clearScore').textContent = Math.floor(G.score).toLocaleString();
  $('#clearStars').textContent = G.stars;
  $('#clearCoins').textContent = G.coins;
  const el = $('#clearBest');
  if (rec.newScore) { el.textContent = '🎉 최고 점수 갱신!'; el.classList.add('big'); }
  else { el.textContent = '최고 점수 ' + G.best.score.toLocaleString() + '점'; el.classList.remove('big'); }
  showOnly('clear');
  playEndingVideo();                 // 우주 별빛 아래 엄마와의 재회 영상
  updateTitleRecord();
  SFX.stage();
  flash('#fff7c0', 0.7, 0.5);
}

// ---------------------------------------------------------------- actions
function doJump() {
  if (G.state !== 'playing') return;
  if (G.sliding > 0) G.sliding = 0;
  if (G.onGround) {
    G.vy = JUMP_V; G.onGround = false; G.py = 0.001;
    SFX.jump();
    kiPopup();
    burst(G.px, 0.15, 0.25, 0xcfe9ff, 4, 2.2, 0.08);
  } else {
    G.jumpBuf = 0.14;
  }
}
function doSlide() {
  if (G.state !== 'playing') return;
  if (G.sliding > 0.12) return;
  G.sliding = 0.62;
  if (!G.onGround) G.vy = Math.min(G.vy, -16);
  SFX.slide();
  burst(G.px, 0.25, 0.45, 0xdff4ff, 5, 2.4, 0.08);
}
function moveLane(dir) {
  if (G.state !== 'playing' || G.camTarget === 1) return;
  const nl = clamp(G.lane + dir, -1, 1);
  if (nl !== G.lane) { G.lane = nl; SFX.click(); laneFlash(nl); }
}
function setLaneTo(lane) {
  if (G.state !== 'playing' || G.camTarget === 1) return;
  if (lane === G.lane) { laneFlash(lane); return; }
  G.lane = lane; SFX.click(); laneFlash(lane);
}
function activateBoost() {
  if (G.state !== 'playing') return;
  if (G.boostT > 0) return;
  if (G.boostGauge < 100) {
    showToast('별을 모아 부스트를 채워요! ⚡', 'small', 800);
    SFX.click();
    return;
  }
  G.boostT = BOOST_DURATION; G.boostGauge = 100;
  SFX.boost();
  G.shake = Math.max(G.shake, 0.6);
  flash('#9fe8ff', 0.45, 0.3);
  showToast('부스트 발동! ⚡💨', 'small', 900);
  burst(G.px, 0.8, 0.5, 0x7fe6ff, 14, 5, 0.12);
  updateGaugeUI();
}
function toggleCam() {
  if (G.state !== 'playing' && G.state !== 'paused') return;
  G.camTarget = G.camTarget === 0 ? 1 : 0;
  if (G.camTarget === 1) G.lane = 0;
  playTap.t = -1e9; playTap.lane = 0;
  onCameraSwitch(G.camTarget === 1);
  updateCamUI();
  SFX.whoosh();
  showToast(G.camTarget === 1 ? '📷 옆에서 보기' : '📷 뒤에서 보기', 'small', 1100);
  burst(G.px, 1.0, 0, 0xffffff, 6, 2.6, 0.07);
}
function toggleMute() {
  SFX.ensure();
  SFX.setMuted(!SFX.muted);
  elMuteIcon.textContent = SFX.muted ? '🔇' : '🔊';
  if (!SFX.muted) SFX.click();
}
function selectMode(mode) {
  G.mode = mode;
  document.querySelectorAll('.mode-card').forEach(c => c.classList.toggle('selected', c.dataset.mode === mode));
  try { localStorage.setItem('blue-snake-racing-mode', mode); } catch (e) {}
  SFX.ensure(); SFX.click();
}

// ---------------------------------------------------------------- item callbacks
function collectItem(it, i) {
  const isCoin = it.kind === 'coin';
  const gz = (G.dist - it.distAt) * G.zScale;
  const mult = G.boostT > 0 ? 2 : 1;
  if (isCoin) {
    G.coins++; G.score += 20 * mult;
    if (G.boostT <= 0) G.boostGauge = Math.min(100, G.boostGauge + 2);
    SFX.coin();
    burst(it.x, it.baseY, gz, 0xffd23a, 5, 3.2, 0.085);
    floaty(it.x, it.baseY + 0.4, gz, '+' + (20 * mult));
  } else if (it.kind === 'heart') {
    // 회복 하트: 생명 +1 (최대 3) · 상승 차임 · +♥ 팝업 · 분홍/빨강 하트 파티클
    const before = G.hearts;
    G.hearts = Math.min(MAX_HEARTS, G.hearts + 1);
    heartPicked++;
    updateHearts();
    const hs = elHearts.children;
    if (hs[G.hearts - 1]) { hs[G.hearts - 1].classList.remove('heart-pop'); void hs[G.hearts - 1].offsetWidth; hs[G.hearts - 1].classList.add('heart-pop'); }
    SFX.heart();
    heartBurst(it.x, it.baseY + 0.15, gz, 16);
    burst(it.x, it.baseY + 0.15, gz, 0xff5d86, 10, 4.2, 0.11);
    floaty(it.x, it.baseY + 0.62, gz, '+♥', 'heart');
    showToast(G.hearts > before ? '생명 +1 ♥' : '생명 가득! ♥', 'small', 1000);
  } else {
    G.stars++; G.score += 100 * mult;
    if (G.boostT <= 0) G.boostGauge = Math.min(100, G.boostGauge + 22);
    SFX.star();
    burst(it.x, it.baseY, gz, 0xffe066, 12, 4.5, 0.11);
    floaty(it.x, it.baseY + 0.55, gz, '+' + (100 * mult) + ' ★', 'big');
    G.shake = Math.max(G.shake, 0.1);
  }
  it.dead = true;
  releaseItem(it);
  items.splice(i, 1);
  updateGaugeUI();
}
function hitItem(it, i) {
  G.hearts--; G.invuln = 1.7; G.shake = 1.0; G.hitFlash = 1;
  G.hitLog = (G.hitLog || []).slice(-11);
  G.hitLog.push({ k: it.kind, ln: it.lane, dz: +(G.dist - it.distAt).toFixed(2), py: +G.py.toFixed(2), sl: +G.sliding.toFixed(2), sp: +G.speed.toFixed(1), st: G.stage, cam: G.camTarget, d: +G.dist.toFixed(1) });
  SFX.hit();
  burst(it.x, 0.9, 0, 0xff5d6e, 10, 4.5, 0.12);
  it.dead = true;
  releaseItem(it);
  items.splice(i, 1);
  updateHearts();
  const hs = elHearts.children;
  if (hs[G.hearts]) { hs[G.hearts].classList.remove('heart-pop'); void hs[G.hearts].offsetWidth; hs[G.hearts].classList.add('heart-pop'); }
  if (G.hearts <= 0) { gameOver(); }
  else { showToast(G.hearts === 1 ? '앗! 생명 1개 남았어요!' : '앗! 부딪혔어요!', 'small', 900); }
}
function smashItem(it, i) {
  burst(it.x, 1.0, 0, 0xffe066, 8, 4.5, 0.11);
  G.score += 30;
  it.dead = true;
  releaseItem(it);
  items.splice(i, 1);
  floaty(it.x, 1.3, 0, '+30', 'blue');
}

// ---------------------------------------------------------------- stage change
function onStageChange(idx) {
  G.stageVisualPrev = G.stageVisual; G.stageVisual = idx; G.themeT = 0;
  applyTheme();
  decorSetTheme(idx, false);
  rethemeItemsFar(idx);
  G.score += 300 * (idx + 1);
  G.boostGauge = Math.min(100, G.boostGauge + 15);
  if (idx % 3 === 0) { G.hearts = Math.min(MAX_HEARTS, G.hearts + 1); updateHearts(); }
  if (G.hearts > 1) clearHeartItems();   // 하트가 2개 이상이 되면 남아 있던 회복 하트는 치운다
  resetStageHeartSpawn();                // 스테이지당 1개: 새 스테이지에서 다시 한 번 기회
  if (idx >= 1) dismissTutorial();       // 조작 가이드·레인 탭 안내는 STAGE 1(낮) 전용 — 스테이지 넘어가면 즉시 숨김
  updateStageUI();
  if (idx === STAGES.length - 1) {
    // STAGE 13 (해왕성): 메인 BGM → 48초 「푸른뱀돌이송」 한 번 재생(loop=false)으로 크로스페이드.
    // 해왕성 스테이지 길이는 이 곡 길이(48초)에 맞춰져 있어 노래가 끝날 무렵 명왕성에 닿아 완주 화면으로 이어집니다.
    BGM.switchToEnding(false);
    showToast('STAGE 13 · 해왕성 — 메탄가스 너머로 명왕성이 다가와요! 💙', false, 2600);
  } else {
    showToast('STAGE ' + (idx + 1) + ' · ' + STAGES[idx].name + ' 진입!', false, 2100);
  }
  SFX.stage();
  flash('#ffffff', 0.42, 0.35);
}

// ---------------------------------------------------------------- frame updates
function updateHudLive() {
  const si = Math.floor(G.score);
  if (si !== G.scoreInt) { G.scoreInt = si; elScore.textContent = si.toLocaleString(); }
  // 기존 최고점수(>0)를 처음 넘는 순간: 황금빛 펄스 + 토스트 + 축하 상승 차임 (런당 1번)
  if (G.best.score > 0 && !G.newRecord && si > G.best.score) {
    G.newRecord = true;
    elHudBest.classList.add('new-record');
    showToast('🎉 최고점수 신기록!', false, 1900);
    SFX.record();
  }
  setBestHud(Math.max(G.best.score, si));
  const bs = Math.max(G.best.stars, G.stars);
  if (bs !== lastBestStars) { lastBestStars = bs; elBestStars.textContent = bs; }
  updateGaugeUI();
}

function updatePlay(dt) {
  // speed & distance
  const boosting = G.boostT > 0;
  G.speedBase = stageSpeedBase(G.stage, G.mode);
  const targetSpeed = G.speedBase * (boosting ? 1.5 : (G.sliding > 0 ? 1.05 : 1));
  G.speed = damp(G.speed, targetSpeed, 6, dt);
  G.dist += G.speed * dt;

  // stage progression (the final 해왕성 stage uses its own 48s-synced length)
  const lenNow = stageLen(G.stage);
  if (G.dist - G.stageStart >= lenNow) {
    if (G.stage >= STAGES.length - 1) { completeRun(); return; }
    G.stageStart += lenNow;
    G.stage++;
    onStageChange(G.stage);
  }

  // timers
  if (G.invuln > 0) G.invuln = Math.max(0, G.invuln - dt);
  if (G.sliding > 0) G.sliding = Math.max(0, G.sliding - dt);
  G.slideVis = damp(G.slideVis, G.sliding > 0 ? 1 : 0, 24, dt);
  if (G.boostT > 0) {
    G.boostT -= dt;
    if (G.boostT <= 0) { G.boostT = 0; G.boostGauge = 0; lastGaugeN = -1; }
    else G.boostGauge = 100 * (G.boostT / BOOST_DURATION);
  }
  G.jumpBuf = Math.max(0, G.jumpBuf - dt);
  if (G.shake > 0) G.shake = Math.max(0, G.shake - dt * 3.2);
  if (G.hitFlash > 0) G.hitFlash = Math.max(0, G.hitFlash - dt * 2.4);

  // jump physics
  if (!G.onGround) {
    G.vy -= GRAV * dt;
    G.py += G.vy * dt;
    if (G.py <= 0) {
      G.py = 0; G.vy = 0; G.onGround = true;
      if (G.jumpBuf > 0) { G.jumpBuf = 0; doJump(); }
    }
  }

  // lane x
  if (G.camTarget === 1) G.lane = 0;
  const tx = (G.camTarget === 1) ? 0 : LANES[G.lane + 1];
  G.px = damp(G.px, tx, 13, dt);

  // theme fade
  if (G.themeT < 1) { G.themeT = Math.min(1, G.themeT + dt / 1.5); applyTheme(); }

  // scrolling textures & decor
  roadTex.offset.y += (G.speed * dt) / ROAD_TILE;
  groundTex.offset.y += (G.speed * dt) / GROUND_TILE;
  updateDecor(dt, G.speed, false);

  // spawn, move, collide
  spawnUntilAhead();
  updateHeartSpawn();
  updateItems(dt);
  collideItems(dt, G.speed);
  if (G.state !== 'playing') return; // may have ended in collision

  // distance score
  G.score += G.speed * dt * 2.0 * (boosting ? 2 : 1);
  updateHudLive();

  // boost trail
  if (boosting) {
    G.boostTrail -= dt;
    if (G.boostTrail <= 0) {
      G.boostTrail = 0.04;
      burst(G.px + rand(-0.45, 0.45), G.py + rand(0.25, 1.25), rand(0.35, 0.9), 0x7fe6ff, 1, 1.8, 0.1);
    }
  }
}

function updateTitle(dt) {
  // animate floating coins & stars beside the snake
  if (titleProps) {
    for (let i = 0; i < titleProps.children.length; i++) {
      const c = titleProps.children[i];
      c.position.y = c.userData.y + Math.sin(G.time * 2.1 + i * 1.3) * 0.14;
      const inner = c.userData.inner;
      if (inner) {
        inner.rotation.y = Math.sin(G.time * 0.6 + i) * 0.45;
        inner.rotation.z = G.time * c.userData.spin + i;
      }
    }
  }
  snake.group.position.set(0, 0.02 + Math.sin(G.time * 2.2) * 0.035, 0);
  snake.update(dt, { air: 0, slide: 0, boost: 0, turn: Math.sin(G.time * 0.5) * 0.25, speed: 7, title: true });
  snake.setFlash(0);
  roadTex.offset.y += (2.4 * dt) / ROAD_TILE;
  groundTex.offset.y += (2.4 * dt) / GROUND_TILE;
  updateParts(dt);
}

function updateSnake(dt) {
  if (G.state !== 'playing') return;
  const air = smooth(clamp(G.py / 1.3, 0, 1));
  const boost = G.boostT > 0 ? clamp(G.boostT / 0.45, 0, 1) : 0;
  const turn = G.camTarget === 1 ? 0 : clamp((LANES[G.lane + 1] - G.px) * 0.7, -1, 1);
  snake.group.position.set(G.px, G.py, 0);
  const e = G.camT;
  snake.group.scale.set(lerp(1, 1.06, e), 1, lerp(1, 0.78, e));
  snake.update(dt, { air, slide: G.slideVis, boost, turn, speed: G.speed, title: false, vy: G.vy, onGround: G.onGround });
}

function updateFx(dt) {
  if (flashT > 0) {
    flashT -= dt;
    const k = Math.max(0, flashT / flashDur);
    elFlashFx.style.opacity = (flashStrength * k * k).toFixed(3);
    if (flashT <= 0) elFlashFx.style.opacity = '0';
  }
  elHitFx.style.opacity = (G.hitFlash * 0.85).toFixed(3);
  let f = 0;
  if (G.state === 'playing' && G.invuln > 0) {
    f = (Math.sin(G.time * 34) > 0 ? 0.5 : 0.05) + G.hitFlash * 0.25;
  }
  snake.setFlash(clamp(f, 0, 0.8));
}

// ---------------------------------------------------------------- camera
const _camPos = new THREE.Vector3();
const camLookCur = new THREE.Vector3(0, 0.2, 0.15);
let titleCamA = 0.58;
function snapTitleCamera() {
  titleCamA = 0.58 + Math.sin(G.time * 0.31) * 0.42;
  const dist = 15.5;
  camera.position.set(Math.sin(titleCamA) * dist, 2.3 + Math.sin(G.time * 0.5) * 0.1, -Math.cos(titleCamA) * dist);
  camLookCur.set(0, 0.42, 0.15);
  camera.lookAt(camLookCur);
  camera.fov = 40;
  camera.updateProjectionMatrix();
}
// camera tuning (live-tweakable through window.__snakeRacing for verification)
const CAM25 = { y: 5.4, z: 9.8, ly: 0.55, lz: -8.0, fov: 62, pxk: 0.3, lxk: 0.2 };
const CAM2D = { x: 18.7, y: 2.9, ly: 1.2, lz: -2.41, fov: 50, zscale: 0.36, left: 0.21 };
// 2D 횡스크롤: 뱀돌이를 왼쪽 18~22%에 두고 앞쪽 시야를 넓힌다.
// 세로(0.46)는 카메라를 18.7까지 더 물려 앞길을 1.5배로, 가로(2.16)는 16.5 거리에서 넓은 가로 비율을 그대로 살린다.
function tuneCam2DToAspect() {
  const asp = clamp((camera.aspect || frameW / Math.max(1, frameH)), 0.35, 3.0);
  const portrait = clamp((1.25 - asp) / 0.75, 0, 1);
  CAM2D.left = lerp(0.185, 0.21, portrait);
  CAM2D.x = lerp(16.5, 18.7, portrait);
  const halfW = CAM2D.x * Math.tan(CAM2D.fov * Math.PI / 360) * asp;
  CAM2D.lz = (CAM2D.left - 0.5) * 2 * halfW;
}

function updateCamera(dt) {
  if (G.state === 'title') {
    titleCamA = 0.58 + Math.sin(G.time * 0.31) * 0.42;
    const dist = 15.5;
    _camPos.set(Math.sin(titleCamA) * dist, 2.3 + Math.sin(G.time * 0.5) * 0.1, -Math.cos(titleCamA) * dist);
    camera.position.lerp(_camPos, 1 - Math.exp(-2.6 * dt));
    camLookCur.lerp(_v3.set(0, 0.42, 0.15), 1 - Math.exp(-2.6 * dt));
    camera.lookAt(camLookCur);
    if (Math.abs(camera.fov - 40) > 0.05) { camera.fov = damp(camera.fov, 40, 3, dt); camera.updateProjectionMatrix(); }
    // soft front fill from the camera side so the face/front of the snake is never in shade
    fillLight.position.set(camera.position.x * 0.55 + 1.5, 4.0, camera.position.z * 0.62);
    fillLight.intensity = damp(fillLight.intensity, 0.85, 4.5, dt);
    return;
  }
  fillLight.position.set(G.px * 0.4 + 2, 3.2, 8.5);
  fillLight.intensity = damp(fillLight.intensity, 0.30, 4.5, dt);
  G.camT = damp(G.camT, G.camTarget, 3.6, dt);
  if (Math.abs(G.camT - G.camTarget) < 0.001) G.camT = G.camTarget;
  const e = G.camT;
  const ang = e * Math.PI / 2;
  const rXZ = lerp(CAM25.z, CAM2D.x, e);
  const pxOff = G.px;
  let cx = Math.sin(ang) * rXZ + (1 - e) * pxOff * CAM25.pxk;
  let cy = lerp(CAM25.y, CAM2D.y, e);
  const cz = Math.cos(ang) * rXZ;
  const sh = G.shake;
  if (sh > 0) { cx += (Math.random() - 0.5) * sh * 0.5; cy += (Math.random() - 0.5) * sh * 0.5; }
  camera.position.set(cx, Math.max(0.6, cy), cz);
  const lx = lerp(pxOff * CAM25.lxk, 0, e);
  const ly = lerp(CAM25.ly, CAM2D.ly, e);
  const lz = lerp(CAM25.lz, CAM2D.lz, e);
  camLookCur.set(lx, ly, lz);
  camera.lookAt(camLookCur);
  const fv = lerp(CAM25.fov, CAM2D.fov, e);
  if (Math.abs(camera.fov - fv) > 0.01) { camera.fov = fv; camera.updateProjectionMatrix(); }
  G.zScale = lerp(1, CAM2D.zscale, e);
}

// ---------------------------------------------------------------- resize / loop
function resize() {
  frameW = frameEl.clientWidth; frameH = frameEl.clientHeight;
  if (!frameW || !frameH) return;
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.setSize(frameW, frameH, false);
  camera.aspect = frameW / frameH;
  camera.updateProjectionMatrix();
  tuneCam2DToAspect();
  if (G.state !== 'title' && G.state !== 'over') updateStageUI();
}

function frame(now) {
  requestAnimationFrame(frame);
  let dt = (now - lastT) / 1000;
  lastT = now;
  if (!(dt > 0)) dt = 0.016;
  if (dt > 0.05) dt = 0.05;
  G.time += dt;

  if (G.state === 'playing') updatePlay(dt);
  else if (G.state === 'title') updateTitle(dt);

  updateFx(dt);
  updateParts(dt);
  updateSnake(dt);
  updateCamera(dt);
  applySkyCamScale(G.camT);
  // 해왕성 피날레: 진행률에 따라 명왕성이 다가오고, 메탄가스가 흐릅니다
  const finP = (G.state === 'playing' && G.stage === STAGES.length - 1)
    ? clamp((G.dist - G.stageStart) / stageLen(G.stage), 0, 1) : -1;
  G.neptuneProgress = finP;
  updateFinaleFx(finP);
  updateMist(dt, G.state === 'playing' ? G.speed : 0);
  BGM.update(dt);
  renderer.render(scene, camera);
}

// ---------------------------------------------------------------- fullscreen
// Auto-enter fullscreen: silently attempted on load (works in installed PWAs / some webviews),
// then retried on the first user gesture (browsers require a gesture for requestFullscreen).
const FS_ROOT = document.documentElement;
function fsElement() {
  return document.fullscreenElement || document.webkitFullscreenElement || document.msFullscreenElement || null;
}
function isFullscreen() { return !!fsElement(); }
function tryEnterFullscreen() {
  try {
    if (isFullscreen()) return;
    const fn = FS_ROOT.requestFullscreen || FS_ROOT.webkitRequestFullscreen || FS_ROOT.msRequestFullscreen;
    if (!fn) return;
    const r = fn.call(FS_ROOT, { navigationUI: 'hide' });
    if (r && typeof r.catch === 'function') r.catch(() => {});
  } catch (e) { /* unsupported (e.g. iOS Safari, some webviews) — ignore */ }
}
function tryExitFullscreen() {
  try {
    const fn = document.exitFullscreen || document.webkitExitFullscreen || document.msExitFullscreen;
    if (!fn) return;
    const r = fn.call(document);
    if (r && typeof r.catch === 'function') r.catch(() => {});
  } catch (e) {}
}
function toggleFullscreen() { if (isFullscreen()) tryExitFullscreen(); else tryEnterFullscreen(); }
function updateFullscreenUI() {
  const on = isFullscreen();
  document.querySelectorAll('.fs-toggle').forEach(b => {
    b.classList.toggle('on', on);
    b.setAttribute('aria-pressed', on ? 'true' : 'false');
    b.setAttribute('aria-label', on ? '전체화면 끄기' : '전체화면 켜기');
  });
}
let fsAutoPending = true;   // first user gesture after load tries fullscreen once
function onFirstGestureFullscreen(e) {
  if (!fsAutoPending) return;
  if (e && e.target && e.target.closest && e.target.closest('.fs-toggle')) { fsAutoPending = false; return; }
  if (isFullscreen()) { fsAutoPending = false; return; }
  tryEnterFullscreen();
  // pointerdown gets one retry from the paired click of the same gesture, then disarms
  if (!e || e.type !== 'pointerdown') fsAutoPending = false;
}

// ---------------------------------------------------------------- input
function initInput() {
  $('#btnStart').addEventListener('click', startRun);
  document.querySelectorAll('.mode-card').forEach(c => c.addEventListener('click', () => selectMode(c.dataset.mode)));
  $('#btnResume').addEventListener('click', resumeGame);
  $('#btnRestartFromPause').addEventListener('click', startRun);
  $('#btnHomeFromPause').addEventListener('click', goTitle);
  $('#btnRetry').addEventListener('click', startRun);
  $('#btnAgain').addEventListener('click', startRun);
  $('#btnHomeFromOver').addEventListener('click', goTitle);
  $('#btnHomeFromClear').addEventListener('click', goTitle);
  $('#btnMute').addEventListener('click', toggleMute);
  $('#btnPause').addEventListener('click', pauseGame);

  // fullscreen toggle buttons + auto-enter on the first gesture
  document.querySelectorAll('.fs-toggle').forEach(b => b.addEventListener('click', e => {
    e.preventDefault(); e.stopPropagation(); toggleFullscreen();
  }));
  document.addEventListener('fullscreenchange', updateFullscreenUI);
  document.addEventListener('webkitfullscreenchange', updateFullscreenUI);
  window.addEventListener('pointerdown', onFirstGestureFullscreen, true);
  window.addEventListener('click', onFirstGestureFullscreen, true);
  window.addEventListener('keydown', onFirstGestureFullscreen, true);
  updateFullscreenUI();
  tryEnterFullscreen();   // silent attempt on load (PWA / permissive hosts); errors ignored

  const press = (el, fn) => {
    if (!el) return;
    el.addEventListener('pointerdown', e => { e.preventDefault(); e.stopPropagation(); fn(); });
  };
  press(elCamBtn, toggleCam);
  press($('#btnJump'), doJump);
  press($('#btnSlide'), doSlide);
  press(elBoostBtn, activateBoost);

  // ---- 놀이 영역 제스처 (2.5D): 탭=3구역 레인 직접 이동 · 더블탭=점프 · 좌우 드래그=레인 스크럽 · 위/아래 스와이프=점프/슬라이드
  let sw = null;
  const DOUBLE_TAP_MS = 320;
  const laneFromX = (clientX) => {
    const r = frameEl.getBoundingClientRect();
    const f = clamp((clientX - r.left) / Math.max(1, r.width), 0, 0.999);
    return f < 1 / 3 ? -1 : (f < 2 / 3 ? 0 : 1);
  };
  frameEl.addEventListener('pointerdown', e => {
    if (G.state !== 'playing') { sw = null; return; }
    dismissTutorial();
    if (e.target && e.target.closest && e.target.closest('button')) { sw = null; return; }
    const fr = frameEl.getBoundingClientRect();
    const hudR = elHud.getBoundingClientRect();
    const ctrlR = elControls.getBoundingClientRect();
    // 탭·좌우 스크럽은 상단 HUD 와 하단 조작 버튼 영역을 뺀 놀이 영역에서만
    const inPlay = e.clientY >= hudR.bottom - 2 && e.clientY <= ((ctrlR.height ? ctrlR.top : fr.bottom) + 2);
    sw = { x: e.clientX, y: e.clientY, id: e.pointerId, mode: null, inPlay };
  });
  frameEl.addEventListener('pointermove', e => {
    if (!sw || e.pointerId !== sw.id) return;
    const dx = e.clientX - sw.x, dy = e.clientY - sw.y;
    if (!sw.mode) {
      if (Math.hypot(dx, dy) < 14) return;
      if (Math.abs(dx) > Math.abs(dy) * 1.05) {
        sw.mode = 'scrub';
        if (sw.inPlay) setLaneTo(laneFromX(e.clientX));   // 드래그 즉시 손가락 위치의 레인으로 스르륵
      } else {
        sw.mode = 'swipe';
        if (dy < 0) doJump(); else doSlide();
      }
      return;
    }
    if (sw.mode === 'scrub' && sw.inPlay) {
      const l = laneFromX(e.clientX);
      if (l !== G.lane) setLaneTo(l);
    }
  });
  const endSw = e => {
    if (!sw || e.pointerId !== sw.id) return;
    if (!sw.mode && sw.inPlay && G.state === 'playing') {
      const now = performance.now();
      const quick = (now - playTap.t) <= DOUBLE_TAP_MS;
      if (G.camTarget === 1) {
        // 2D: 놀이 영역 어디든 빠른 더블탭이면 점프 (느린 단일 탭은 그대로)
        if (quick) { playTap.t = -1e9; G.lane = 0; doJump(); }
        else { playTap.t = now; playTap.lane = 0; }
      } else {
        const lane = laneFromX(e.clientX);
        setLaneTo(lane);   // 짧은 단일 탭 → 그 구역 레인으로 즉시 이동
        if (quick) { playTap.t = -1e9; doJump(); }   // 같은/다른 레인 빠른 더블탭 → 이동 후 즉시 점프
        else { playTap.t = now; playTap.lane = lane; }
      }
    }
    sw = null;
  };
  frameEl.addEventListener('pointerup', endSw);
  frameEl.addEventListener('pointercancel', e => { if (sw && e.pointerId === sw.id) sw = null; });

  // keyboard — 전역(window) 리스너: 캔버스 포커스 없이도 즉시 동작
  window.addEventListener('keydown', e => {
    const c = e.code;
    if (G.state === 'playing') dismissTutorial();
    if (c === 'KeyC') { e.preventDefault(); toggleCam(); return; }
    if (c === 'KeyM') { toggleMute(); return; }
    if (c === 'Escape' || c === 'KeyP') { e.preventDefault(); togglePause(); return; }
    if (c === 'Enter' || c === 'Space') {
      if (G.state === 'title') { e.preventDefault(); startRun(); return; }
      if (G.state === 'over' || G.state === 'clear') { e.preventDefault(); startRun(); return; }
      if (G.state === 'paused' && c === 'Enter') { e.preventDefault(); resumeGame(); return; }
    }
    if (G.state !== 'playing') return;
    if (e.repeat) return;
    switch (c) {
      case 'Space': case 'ArrowUp': case 'KeyW': e.preventDefault(); doJump(); break;
      case 'ArrowDown': case 'KeyS': e.preventDefault(); doSlide(); break;
      case 'ArrowLeft': case 'KeyA': e.preventDefault(); moveLane(-1); break;
      case 'ArrowRight': case 'KeyD': e.preventDefault(); moveLane(1); break;
      case 'ShiftLeft': case 'ShiftRight': case 'KeyB': e.preventDefault(); activateBoost(); break;
    }
  }, { passive: false });

  document.addEventListener('visibilitychange', () => {
    if (document.hidden && G.state === 'playing') pauseGame();
  });
}

// ---------------------------------------------------------------- boot
function init() {
  initStageTrack();
  buildHearts();
  initGauge();
  buildTitleProps();

  snake = buildSnake();
  scene.add(snake.group);

  resize();
  if (window.ResizeObserver) new ResizeObserver(resize).observe(frameEl);
  window.addEventListener('resize', resize);

  initInput();
  elMuteIcon.textContent = SFX.muted ? '🔇' : '🔊';
  document.querySelectorAll('.mode-card').forEach(c => c.classList.toggle('selected', c.dataset.mode === G.mode));

  initDecor();
  G.state = 'title';
  G.stage = 0; G.stageStart = 0;
  G.neptuneProgress = -1;
  G.stageVisual = 0; G.stageVisualPrev = 0; G.themeT = 1;
  applyTheme();
  decorSetTheme(0, true);
  setTitleModeVisuals(true);
  updateHearts();
  updateCamUI();
  updateStageUI();
  updateTitleRecord();
  resetBestHud();
  showOnly('title');
  stopEndingVideo();
  snake.group.position.set(0, 0, 0);
  snapTitleCamera();

  lastT = performance.now();
  requestAnimationFrame(frame);
}

// debug handle (used by automated verification, harmless for players)
window.__snakeRacing = {
  G, STAGES, camera, renderer, scene, CAM25, CAM2D, startRun, goTitle, toggleCam, togglePause, pauseGame, resumeGame,
  doJump, doSlide, moveLane, setLaneTo, laneFlash, showTutorial, dismissTutorial, activateBoost, onStageChange, selectMode, gameOver, completeRun,
  spawnItem, decorSetTheme, applyTheme, BGM, SFX, stageLen, stageSpeedBase,
  tryEnterFullscreen, tryExitFullscreen, toggleFullscreen, isFullscreen,
  trySpawnHeart, updateHeartSpawn, clearHeartItems, heartItemEligible, updateHearts,
  get heartInfo() {
    return { eligible: heartItemEligible(), stageSpawned: stageHeartSpawned, spawned: heartSpawned, picked: heartPicked,
      onField: items.filter(i => i.kind === 'heart' && !i.dead).map(i => ({ lane: i.lane, distAt: +i.distAt.toFixed(1), z: +(G.dist - i.distAt).toFixed(1), x: +i.x.toFixed(2), y: i.baseY })) };
  },
  get items() { return items; },
  get finaleFx() {
    return { visible: finale.group.visible, h: +finale.sp.scale.y.toFixed(2), w: +finale.sp.scale.x.toFixed(2),
      op: +finale.spMat.opacity.toFixed(2), glow: +finale.glowMat.opacity.toFixed(2),
      pos: [+finale.group.position.x.toFixed(2), +finale.group.position.y.toFixed(2), +finale.group.position.z.toFixed(2)] };
  },
  get mistFx() {
    return { level: +mistLevel.toFixed(2), visible: mistGroup.visible, n: MIST.length,
      sample: MIST.slice(0, 3).map(m => +m.sp.material.opacity.toFixed(3)) };
  },
  get skyProps() { return skyProps; }
};

init();

})();
