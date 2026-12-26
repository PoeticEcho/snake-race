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
  time: 0, best: { score: 0, stars: 0 }, firstPat: true, newRecord: false,
  // ---- v6: 콤보 · 리액션 · 보너스 · 배지
  combo: 0, comboT: 0, maxCombo: 0, runTime: 0, heartsPicked: 0, hits: 0,
  bonus: { active: false, t: 0, dur: 11, stars: 0, coins: 0, score0: 0, resultT: 0 },
  bonusPlayed: 0, bonusStars: 0, badges: [],
  // ---- v7: 엄마의 특수 쿠키 버프(스피드·자석·방패) · 충돌 유예 · 아슬아슬 통과
  buffs: { speed: 0, magnet: 0, shield: 0 },
  cookiesPicked: 0, shieldsBlocked: 0, nearMisses: 0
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
// ---- v6
const elBonusBanner = $('#bonusBanner'), elBonusTitle = $('#bonusTitle'), elBonusBar = $('#bonusBar'), elBonusCount = $('#bonusCount');
const elFxBonus = $('#fx-bonus'), elBonusStars = $('#bonusStars');
const elComboChip = $('#comboChip'), elComboVal = $('#comboVal');
const elSay = $('#snakeSay'), elSayText = $('#snakeSayText');
const elClearBadges = $('#clearBadges'), elOverBadges = $('#overBadges');
const elBtnSaveCard = $('#btnSaveCard'), elBtnSaveCardOver = $('#btnSaveCardOver');
// ---- v7
const elVig = $('#fx-vignette'), elVigGold = $('#fx-vig-gold'), elBuffBar = $('#buffBar');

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
  // v8.1: 레인 탭 설명 태그도 설명 스테이지(지상 STAGE 1 · 우주 STAGE 5)에서만
  if (typeof frameEl !== 'undefined') frameEl.classList.toggle('guide-lv1', G.stage === 0 || G.stage === 4);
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
  elSpeedFx.style.opacity = (G.boostT > 0 || (G.buffs && G.buffs.speed > 0)) ? '0.8' : '0';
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
let spaceTutorialShown = false;   // v8.1: 우주 첫 스테이지(STAGE 5) 설명 가이드는 한 판에 한 번
function tutorialForced() {
  try { return /(?:\?|&)tutorial=1\b/.test(location.search); } catch (e) { return false; }
}
function tutorialStageOk() { return G.stage === 0 || G.stage === 4; }   // v8.1: 설명 가이드는 STAGE 1(낮)과 STAGE 5(우주)에서만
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

// ---------------------------------------------------------------- v6 연속 수집 콤보
// 별·코인을 COMBO_WINDOW 초 안에 연달아 먹으면 콤보가 올라간다. 3·5·10(그 뒤 5마다)에서 팝업 + 리액션,
// 점수 배율은 3콤보 ×1.2 · 5콤보 ×1.5 · 10콤보 ×2.0 (과하지 않게).
const COMBO_WINDOW = 2.0;
function comboMult() {
  const c = G.combo;
  if (c >= 10) return 2.0;
  if (c >= 5) return 1.5;
  if (c >= 3) return 1.2;
  return 1;
}
function comboPopup(c) {
  // 말풍선 리액션(머리 바로 위)보다 높게 띄워 서로 겹치지 않게 한다
  _v3.set(G.px, G.py + 3.95, -0.04).project(camera);
  if (_v3.z > 1) return;
  const sx = (_v3.x * 0.5 + 0.5) * frameW, sy = (-_v3.y * 0.5 + 0.5) * frameH;
  const el = document.createElement('div');
  el.className = 'floaty combo' + (c >= 10 ? ' mega' : '');
  el.textContent = (c >= 10 ? '🔥 ' : '') + c + ' 콤보!';
  el.style.left = clamp(sx, 80, frameW - 80).toFixed(1) + 'px';
  el.style.top = Math.max(sy, 205).toFixed(1) + 'px';
  elFloaties.appendChild(el);
  setTimeout(() => { if (el.parentNode) el.parentNode.removeChild(el); }, 860);
}
function updateComboUI(pop) {
  const show = G.combo >= 2 && G.comboT > 0;
  elComboChip.classList.toggle('on', show);
  if (show) {
    elComboVal.textContent = G.combo;
    if (pop) { elComboChip.classList.remove('pop'); void elComboChip.offsetWidth; elComboChip.classList.add('pop'); }
  }
}
function bumpCombo() {
  G.combo = (G.comboT > 0 ? G.combo : 0) + 1;
  G.comboT = COMBO_WINDOW;
  if (G.combo > G.maxCombo) G.maxCombo = G.combo;
  SFX.combo(G.combo);
  updateComboUI(true);
  const c = G.combo;
  if (c === 3 || c === 5 || c === 10 || (c > 10 && c % 5 === 0)) {
    comboPopup(c);
    saySnake(c >= 10 ? '대박!' : (c >= 5 ? '신나!' : '끼끼!'), 950);
    if (snake && snake.bounce) snake.bounce(c >= 10 ? 5.2 : 3.6);
  }
}

// ---------------------------------------------------------------- v6 뱀돌이 말풍선 리액션 + 탄성 바운스
let sayTimer = 0;
function saySnake(text, ms) {
  if (!elSay) return;
  elSayText.textContent = text;
  elSay.classList.remove('show');
  void elSay.offsetWidth;
  elSay.classList.add('show');
  clearTimeout(sayTimer);
  sayTimer = setTimeout(() => { elSay.classList.remove('show'); }, ms || 1100);
}
function updateSnakeSay() {
  if (!elSay || !elSay.classList.contains('show')) return;
  _v3.set(G.px + (G.camTarget === 1 ? 0 : 0.1), G.py + 2.95, 0).project(camera);
  if (_v3.z > 1) return;
  const sx = (_v3.x * 0.5 + 0.5) * frameW, sy = (-_v3.y * 0.5 + 0.5) * frameH;
  elSay.style.left = clamp(sx + 6, 70, frameW - 70).toFixed(1) + 'px';
  elSay.style.top = clamp(sy, 200, frameH - 140).toFixed(1) + 'px';
}

// ---------------------------------------------------------------- v7 엄마의 특수 쿠키 (⚡ 스피드 · 🧲 자석 · 🛡️ 방패)
// 스테이지마다 랜덤 2개(종류 겹침 없음) 스폰. 획득하면 달콤한 차임 + 말풍선 + HUD 버프 게이지.
// ⚡ 스피드 4.5초: 속도 ×1.5 · 장애물 무적 돌파(튕겨 나감) · 종료 1초 전 깜빡 예고
// 🧲 자석 7.0초: 주변 모든 레인의 별·하트·코인을 뱀돌이 쪽으로 끌어당김 + 파동 링
// 🛡️ 방패: 충돌 1회를 막는 파스텔 방울 쉴드(깨지면 0.9초 무적 + 반짝 파티클)
const shieldBubble = new THREE.Mesh(
  new THREE.SphereGeometry(1, 24, 16),
  new THREE.MeshBasicMaterial({ color: 0xa8e8ff, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending, fog: false, side: THREE.FrontSide })
);
shieldBubble.visible = false;
scene.add(shieldBubble);
const shieldHalo = new THREE.Sprite(new THREE.SpriteMaterial({ map: HALO_TEX, color: 0xffc2e6, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending, fog: false }));
shieldHalo.scale.set(4.0, 4.6, 1);
shieldHalo.visible = false;
scene.add(shieldHalo);
const magnetFX = new THREE.Group();
magnetFX.visible = false;
scene.add(magnetFX);
const magnetRings = [];
for (let i = 0; i < 3; i++) {
  const mat = new THREE.MeshBasicMaterial({ color: i % 2 ? 0xff9fd0 : 0x8fe8ff, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending, fog: false });
  const m = new THREE.Mesh(new THREE.TorusGeometry(1, 0.04, 6, 44), mat);
  m.rotation.x = -Math.PI / 2;
  magnetFX.add(m);
  magnetRings.push(m);
}
const magnetHalo = new THREE.Sprite(new THREE.SpriteMaterial({ map: HALO_TEX, color: 0xff9fd0, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending, fog: false }));
magnetHalo.scale.set(3.8, 3.8, 1);
magnetHalo.visible = false;
scene.add(magnetHalo);
const snakeShadow = acquireShadow();
snakeShadow.visible = true;

let buffDomKey = '';
function updateBuffHUD() {
  if (!elBuffBar) return;
  const playing = G.state === 'playing';
  const sp = playing ? G.buffs.speed : 0, mg = playing ? G.buffs.magnet : 0, sh = playing ? G.buffs.shield : 0;
  const active = sp > 0 || mg > 0 || sh > 0;
  elBuffBar.classList.toggle('show', active);
  const key = (sp > 0 ? 's' : '') + (mg > 0 ? 'm' : '') + (sh > 0 ? 'd' : '');
  if (key !== buffDomKey) {
    buffDomKey = key;
    let h = '';
    if (sp > 0) h += '<div class="buff speed" id="buffSpeed"><span class="bi">⚡</span><span class="bn">스피드</span><span class="bb"><i id="buffSpeedBar"></i></span></div>';
    if (mg > 0) h += '<div class="buff magnet" id="buffMagnet"><span class="bi">🧲</span><span class="bn">자석</span><span class="bb"><i id="buffMagnetBar"></i></span></div>';
    if (sh > 0) h += '<div class="buff shield" id="buffShield"><span class="bi">🛡️</span><span class="bn">방패</span><span class="bd">1회</span></div>';
    elBuffBar.innerHTML = h;
  }
  if (sp > 0) {
    const b = document.getElementById('buffSpeed'), i = document.getElementById('buffSpeedBar');
    if (b) { b.classList.toggle('ending', sp <= 1.0); if (i) i.style.width = (clamp(sp / COOKIE_DUR.speed, 0, 1) * 100).toFixed(1) + '%'; }
  }
  if (mg > 0) {
    const b = document.getElementById('buffMagnet'), i = document.getElementById('buffMagnetBar');
    if (b) { b.classList.toggle('ending', mg <= 1.0); if (i) i.style.width = (clamp(mg / COOKIE_DUR.magnet, 0, 1) * 100).toFixed(1) + '%'; }
  }
}

function activateCookie(type, it, gz) {
  const x = it ? it.x : G.px, y = it ? it.baseY : 1.0;
  cookiePicked++; G.cookiesPicked++;
  if (type === 'speed') {
    G.buffs.speed = COOKIE_DUR.speed;
    SFX.cookie();
    flash('#ffe9a8', 0.55, 0.35);
    G.shake = Math.max(G.shake, 0.28);
    burst(x, y, gz, 0xffd23a, 16, 5.4, 0.11);
    burst(x, y, gz, 0x9fe8ff, 12, 4.6, 0.10);
    floaty(x, y + 0.75, gz, '⚡ 스피드!', 'big');
    showToast('엄마의 스피드 쿠키! ⚡', 'small', 1300);
    saySnake('엄마 쿠키다! 스피드!', 1350);
  } else if (type === 'magnet') {
    G.buffs.magnet = COOKIE_DUR.magnet;
    SFX.cookie();
    flash('#ffd6ec', 0.45, 0.35);
    burst(x, y, gz, 0xff8fc0, 16, 5.0, 0.11);
    burst(x, y, gz, 0x8fe8ff, 10, 4.4, 0.10);
    floaty(x, y + 0.75, gz, '🧲 자석!', 'big');
    showToast('엄마의 자석 쿠키! 🧲', 'small', 1300);
    saySnake('자석 쿠키! 별 모여라!', 1350);
  } else {
    SFX.cookie();
    if (G.buffs.shield > 0) {
      G.score += 300;
      floaty(x, y + 0.75, gz, '+300', 'big');
      showToast('방패 쿠키! 방패 강화 +300 ✨', 'small', 1300);
    } else {
      G.buffs.shield = 1;
      flash('#d6f4ff', 0.45, 0.35);
      floaty(x, y + 0.75, gz, '🛡️ 방패!', 'big');
      showToast('엄마의 방패 쿠키! 🛡️', 'small', 1300);
    }
    burst(x, y, gz, 0x9fe8ff, 14, 4.8, 0.11);
    burst(x, y, gz, 0xffc2e6, 10, 4.2, 0.10);
    saySnake('방패 쿠키! 든든해!', 1350);
  }
  if (snake && snake.bounce) snake.bounce(3.8);
  updateBuffHUD();
}

// v7 3D 버프 연출 + 뱀돌이 접지 그림자 (매 프레임)
function updateV7Visuals(dt) {
  const playing = G.state === 'playing';
  // 뱀돌이 그림자: 점프하면 작고 옅게(체공 높이가 한눈에!), 슬라이드하면 납작하게 넓게
  const air = clamp(G.py / 1.7, 0, 1);
  const sl = G.slideVis || 0;
  if (G.state === 'title') {
    snakeShadow.visible = true;
    placeShadow(snakeShadow, 0, 0.02, 1.42, 1.12, 0.42);
  } else if (playing || G.state === 'paused') {
    snakeShadow.visible = true;
    const w = lerp(1.48 - 0.14 * sl, 0.80, air);
    const d = lerp(1.16 - 0.24 * sl, 0.62, air);
    const op = lerp(0.58, 0.16, air);
    placeShadow(snakeShadow, G.px, 0, w, d, op);
  } else {
    snakeShadow.visible = false;
  }
  // 방패 방울
  const shOn = playing && G.buffs.shield > 0;
  shieldBubble.visible = shOn;
  shieldHalo.visible = shOn;
  if (shOn) {
    const pulse = 1 + Math.sin(G.time * 5.2) * 0.035;
    shieldBubble.position.set(G.px, 1.25 + G.py, 0);
    shieldBubble.scale.set(1.42 * pulse, 1.58 * pulse, 1.34 * pulse);
    shieldBubble.material.opacity = 0.13 + 0.04 * Math.sin(G.time * 5.2 + 1);
    shieldHalo.position.set(G.px, 1.25 + G.py, 0);
    shieldHalo.material.opacity = 0.08 + 0.03 * Math.sin(G.time * 4.4);
  }
  // 자석 파동 링
  const mgOn = playing && G.buffs.magnet > 0;
  magnetFX.visible = mgOn;
  magnetHalo.visible = mgOn;
  if (mgOn) {
    magnetFX.position.set(G.px, 0.9 + G.py, 0.1);
    for (let i = 0; i < magnetRings.length; i++) {
      const ph = ((G.time * 0.9 + i / magnetRings.length) % 1);
      const r = 0.7 + ph * 3.6;
      magnetRings[i].scale.set(r, r, 1);
      magnetRings[i].material.opacity = (1 - ph) * 0.34;
    }
    magnetHalo.position.set(G.px, 1.25 + G.py, 0);
    magnetHalo.material.opacity = 0.07 + 0.03 * Math.sin(G.time * 6.2);
  }
}

// ---------------------------------------------------------------- v6 무지개 별비 보너스 (STAGE 4 산 끝 → STAGE 5 우주 진입 전)
const BONUS_DURATION = 11;   // 초
const BONUS_STAGE = 3;       // STAGE 4 · 산 (0-based)
function hideBonusUi() {
  elFxBonus.classList.remove('on');
  elBonusStars.classList.remove('on');
  elHud.classList.remove('bonus-on');
  elBonusBanner.classList.remove('show', 'result');
  elComboChip.classList.remove('on', 'pop');
  if (elSay) elSay.classList.remove('show');
  clearTimeout(sayTimer);
  BONUS_FX.stop();
}
function buildStarShower() {
  if (!elBonusStars) return;
  elBonusStars.innerHTML = '';
  const glyphs = ['⭐', '✨', '🌟', '✨', '⭐', '💫'];
  for (let i = 0; i < 18; i++) {
    const s = document.createElement('span');
    s.textContent = glyphs[i % glyphs.length];
    s.style.left = (3 + Math.random() * 90).toFixed(1) + '%';
    s.style.fontSize = (15 + Math.random() * 16).toFixed(0) + 'px';
    s.style.animationDuration = (2.1 + Math.random() * 1.9).toFixed(2) + 's';
    s.style.animationDelay = (-Math.random() * 3.6).toFixed(2) + 's';
    elBonusStars.appendChild(s);
  }
}
function startBonus() {
  const B = G.bonus;
  if (B.active) return;
  B.active = true; B.t = 0; B.dur = BONUS_DURATION; B.stars = 0; B.coins = 0; B.score0 = G.score; B.resultT = 0;
  G.bonusPlayed++;
  clearItems();
  resetBonusSpawn();
  clearHeartItems();
  stageHeartSpawned = true;
  cookiePlan = [];                      // v7 보너스 구간에는 엄마의 쿠키 없음
  nextPatternDist = G.dist + 9999;   // 보너스 동안 일반 장애물 패턴 정지 (끝나면 다시 맞춰 준다)
  G.combo = 0; G.comboT = 0; updateComboUI(false);
  elFxBonus.classList.add('on');
  buildStarShower();
  elBonusStars.classList.add('on');
  elHud.classList.add('bonus-on');
  elBonusBanner.classList.remove('result');
  elBonusTitle.textContent = '🌈 보너스 타임!';
  elBonusBar.style.width = '100%';
  elBonusCount.textContent = B.dur + '초';
  elBonusBanner.classList.add('show');
  BONUS_FX.start();
  SFX.bonus();
  flash('#fff0c8', 0.75, 0.45);
  showToast('무지개 별비가 쏟아져요! ✨', false, 1400);
  saySnake('신나!', 1400);
  if (snake && snake.bounce) snake.bounce(5.0);
  updateStageUI();
}
function updateBonus(dt) {
  const B = G.bonus;
  B.t += dt;
  spawnBonusUntilAhead();
  const left = Math.max(0, B.dur - B.t);
  elBonusBar.style.width = (clamp(left / B.dur, 0, 1) * 100).toFixed(1) + '%';
  const secTxt = Math.ceil(left) + '초';
  if (elBonusCount.textContent !== secTxt) elBonusCount.textContent = secTxt;
  if (B.t >= B.dur) endBonus();
}
function endBonus() {
  const B = G.bonus;
  if (!B.active) return;
  B.active = false;
  BONUS_FX.stop();
  elFxBonus.classList.remove('on');
  elBonusStars.classList.remove('on');
  // (hud.bonus-on 은 결과 배너가 사라질 때까지 유지 → 그동안 토스트는 배너 아래(214px)에 뜬다)
  // 결과 배너: +보너스 별 N개! (+모은 점수) — 잠시 뒤 사라진다
  const gain = Math.max(0, Math.floor(G.score - B.score0));
  G.bonusStars += B.stars;
  elBonusBanner.classList.add('result');
  elBonusTitle.textContent = '+보너스 별 ' + B.stars + '개!';
  elBonusBar.style.width = '0%';
  elBonusCount.textContent = '+' + gain.toLocaleString() + '점';
  B.resultT = 2.6;
  clearItems();
  resetBonusSpawn();
  // ---- STAGE 5 · 우주 로켓 진입
  G.stageStart = G.dist;
  G.stage = BONUS_STAGE + 1;
  nextPatternDist = G.dist + 26;
  G.firstPat = false;
  onStageChange(G.stage);
  SFX.rocket();
  G.shake = Math.max(G.shake, 0.65);
  flash('#dff0ff', 0.85, 0.6);
  showToast('🚀 STAGE 5 · 우주 진입!', false, 2300);
  burst(G.px, 1.0, 0.4, 0xffe066, 16, 5.5, 0.12);
  burst(G.px, 1.6, 0.4, 0x7fe6ff, 14, 5.0, 0.11);
  burst(G.px, 0.8, 0.4, 0xff6b9a, 10, 4.6, 0.11);
  saySnake('우주 출발!', 1700);
  if (snake && snake.bounce) snake.bounce(5.5);
}
// 검증 훅: 보너스 구간으로 즉시 진입
function enterBonus() {
  if (G.state !== 'playing') startRun();
  if (G.bonus.active) return;
  G.stage = BONUS_STAGE;
  G.stageStart = G.dist;
  G.stageVisualPrev = G.stageVisual; G.stageVisual = BONUS_STAGE; G.themeT = 0;
  applyTheme();
  decorSetTheme(BONUS_STAGE, true);
  rethemeItemsFar(BONUS_STAGE);
  updateStageUI();
  startBonus();
}

// ---------------------------------------------------------------- v6 성취 배지
// 한 판 결과(완주·게임 오버)에서 실제로 달성한 조건만으로 최대 4개를 수여한다.
function earnedBadges(isClear, rec) {
  const list = [];
  if (isClear) list.push({ icon: '🚀', label: '태양계 완주', pri: 100 });
  if (rec && rec.newScore) list.push({ icon: '👑', label: '신기록', pri: 90 });
  if (G.bonusPlayed > 0 && G.bonusStars >= 8) list.push({ icon: '🌈', label: '별비의 주인공', pri: 80 });
  if (G.maxCombo >= 10) list.push({ icon: '🔥', label: '콤보 왕', pri: 70 });
  else if (G.maxCombo >= 5) list.push({ icon: '🔥', label: '콤보 달인', pri: 60 });
  if (G.stars >= 25) list.push({ icon: '🌟', label: '별 수집가', pri: 50 });
  else if (G.stars >= 8) list.push({ icon: '🌟', label: '별 모으기 달인', pri: 45 });
  if (G.heartsPicked >= 1) list.push({ icon: '❤️', label: '끈기 대장', pri: 40 });
  else if (!isClear && G.stage >= 3) list.push({ icon: '❤️', label: '끈기 대장', pri: 40 });
  if (!isClear) list.push({ icon: '💪', label: '씩씩한 도전', pri: 25 });
  if (G.stars >= 1) list.push({ icon: '⭐', label: '반짝 수집가', pri: 30 });
  if (G.coins >= 30) list.push({ icon: '🪙', label: '코인 부자', pri: 20 });
  list.sort((a, b) => b.pri - a.pri);
  return list.slice(0, 4);
}
function renderBadges(el, badges) {
  if (!el) return;
  el.innerHTML = badges.map((b, i) =>
    '<span class="ov-badge" style="animation-delay:' + (0.06 + i * 0.09).toFixed(2) + 's">' + b.icon + ' ' + b.label + '</span>').join('');
}

// ---------------------------------------------------------------- v6 인증 카드 PNG (Canvas 1080×1350)
const cardImgCache = {};
function loadCardImage(src) {
  return new Promise((resolve) => {
    const hit = cardImgCache[src];
    if (hit && hit.complete && hit.naturalWidth) { resolve(hit); return; }
    const img = new Image();
    img.onload = () => { cardImgCache[src] = img; resolve(img); };
    img.onerror = () => resolve(null);
    img.src = src;
    cardImgCache[src] = img;
  });
}
function cardRR(g, x, y, w, h, r) {
  g.beginPath();
  g.moveTo(x + r, y);
  g.arcTo(x + w, y, x + w, y + h, r);
  g.arcTo(x + w, y + h, x, y + h, r);
  g.arcTo(x, y + h, x, y, r);
  g.arcTo(x, y, x + w, y, r);
  g.closePath();
}
function pad2(n) { return (n < 10 ? '0' : '') + n; }
function fmtRunTime(sec) {
  sec = Math.max(0, Math.round(sec));
  const m = Math.floor(sec / 60), s = sec % 60;
  return m > 0 ? m + '분 ' + pad2(s) + '초' : s + '초';
}
// ---- v7 카드 일러스트 도우미: 하트뿅뿅 · 벡터 배지 아이콘
function cardHeartPath(g, cx, cy, s) {
  g.beginPath();
  g.moveTo(cx, cy + s * 0.62);
  g.bezierCurveTo(cx - s * 1.15, cy - s * 0.10, cx - s * 0.62, cy - s * 0.95, cx, cy - s * 0.20);
  g.bezierCurveTo(cx + s * 0.62, cy - s * 0.95, cx + s * 1.15, cy - s * 0.10, cx, cy + s * 0.62);
  g.closePath();
}
function cardHeart(g, cx, cy, s, rot, col, col2, glowCol, alpha) {
  g.save();
  g.globalAlpha = alpha == null ? 1 : alpha;
  g.translate(cx, cy);
  g.rotate(rot || 0);
  if (glowCol) {
    const gr = g.createRadialGradient(0, 0, s * 0.1, 0, 0, s * 2.0);
    gr.addColorStop(0, glowCol); gr.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = gr; g.beginPath(); g.arc(0, 0, s * 2.0, 0, TAU); g.fill();
  }
  cardHeartPath(g, 0, 0, s);
  const hg = g.createLinearGradient(-s, -s, s * 0.6, s);
  hg.addColorStop(0, col); hg.addColorStop(1, col2 || col);
  g.fillStyle = hg; g.fill();
  g.lineWidth = Math.max(2.2, s * 0.075); g.strokeStyle = 'rgba(255,255,255,.9)'; g.stroke();
  g.fillStyle = 'rgba(255,255,255,.75)';
  g.beginPath(); g.ellipse(-s * 0.36, -s * 0.34, s * 0.16, s * 0.09, -0.6, 0, TAU); g.fill();
  g.restore();
}
function drawBadgeIcon(g, icon, cx, cy, size) {
  const u = size / 30;
  g.save();
  g.translate(cx, cy); g.scale(u, u);
  g.lineJoin = 'round'; g.lineCap = 'round';
  if (icon === '🚀') {
    g.fillStyle = '#ff9f1a';
    g.beginPath(); g.moveTo(-4, 8); g.quadraticCurveTo(-9, 16, 0, 22); g.quadraticCurveTo(9, 16, 4, 8); g.closePath(); g.fill();
    g.fillStyle = '#fff3a0';
    g.beginPath(); g.moveTo(-2, 10); g.quadraticCurveTo(-4, 15, 0, 19); g.quadraticCurveTo(4, 15, 2, 10); g.closePath(); g.fill();
    g.fillStyle = '#f4f8ff'; g.strokeStyle = '#2a4a8a'; g.lineWidth = 2.4;
    g.beginPath(); g.moveTo(0, -19); g.quadraticCurveTo(9, -9, 7, 9); g.lineTo(-7, 9); g.quadraticCurveTo(-9, -9, 0, -19); g.closePath(); g.fill(); g.stroke();
    g.fillStyle = '#e8423f';
    g.beginPath(); g.moveTo(0, -19); g.quadraticCurveTo(6, -12, 6, -6); g.lineTo(-6, -6); g.quadraticCurveTo(-6, -12, 0, -19); g.closePath(); g.fill();
    g.beginPath(); g.moveTo(-7, 2); g.lineTo(-13, 10); g.lineTo(-7, 9); g.closePath(); g.fill(); g.stroke();
    g.beginPath(); g.moveTo(7, 2); g.lineTo(13, 10); g.lineTo(7, 9); g.closePath(); g.fill(); g.stroke();
    g.fillStyle = '#5cc8ff'; g.beginPath(); g.arc(0, -3, 3.2, 0, TAU); g.fill(); g.strokeStyle = '#2a4a8a'; g.lineWidth = 1.6; g.stroke();
  } else if (icon === '👑') {
    g.fillStyle = '#ffc928'; g.strokeStyle = '#8a5200'; g.lineWidth = 2.4;
    g.beginPath(); g.moveTo(-13, 9); g.lineTo(-15, -8); g.lineTo(-7, 0); g.lineTo(0, -13); g.lineTo(7, 0); g.lineTo(15, -8); g.lineTo(13, 9); g.closePath(); g.fill(); g.stroke();
    g.fillStyle = '#e8423f'; g.beginPath(); g.arc(0, 2, 2.6, 0, TAU); g.fill();
    g.fillStyle = '#3fa9ff'; g.beginPath(); g.arc(-8, 3, 2, 0, TAU); g.fill();
    g.beginPath(); g.arc(8, 3, 2, 0, TAU); g.fill();
  } else if (icon === '🌈') {
    const cols = ['#ff4d6d', '#ff9f43', '#ffe14a', '#4ade80', '#3fa9ff', '#8b6bff'];
    g.lineWidth = 2.8;
    cols.forEach((c, i) => { g.strokeStyle = c; g.beginPath(); g.arc(0, 8, 16 - i * 2.5, Math.PI, TAU); g.stroke(); });
  } else if (icon === '🔥') {
    g.fillStyle = '#ff6a1a'; g.strokeStyle = '#8a2c00'; g.lineWidth = 2.2;
    g.beginPath(); g.moveTo(0, -16); g.bezierCurveTo(9, -6, 13, 1, 10, 9); g.bezierCurveTo(7, 16, -7, 16, -10, 9); g.bezierCurveTo(-13, 1, -6, -2, -4, -8); g.bezierCurveTo(-2, -4, 0, -6, 0, -16); g.closePath(); g.fill(); g.stroke();
    g.fillStyle = '#ffe14a'; g.beginPath(); g.moveTo(0, 0); g.bezierCurveTo(5, 5, 6, 10, 0, 13); g.bezierCurveTo(-6, 10, -5, 5, -3, 1); g.closePath(); g.fill();
  } else if (icon === '🌟' || icon === '⭐') {
    g.fillStyle = '#ffd23a'; g.strokeStyle = '#8a5200'; g.lineWidth = 2.4;
    g.beginPath();
    for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + i * Math.PI / 5; const r = i % 2 ? 6.5 : 15; const x = Math.cos(a) * r, y = Math.sin(a) * r + 1; if (i) g.lineTo(x, y); else g.moveTo(x, y); }
    g.closePath(); g.fill(); g.stroke();
  } else if (icon === '❤️') {
    g.fillStyle = '#ff4d6d'; g.strokeStyle = '#8a1735'; g.lineWidth = 2.2;
    cardHeartPath(g, 0, 1, 15); g.fill(); g.stroke();
    g.fillStyle = 'rgba(255,255,255,.8)'; g.beginPath(); g.ellipse(-5, -4, 3, 1.8, -0.6, 0, TAU); g.fill();
  } else if (icon === '💪') {
    g.fillStyle = '#ffc88a'; g.strokeStyle = '#8a5200'; g.lineWidth = 2.4;
    g.beginPath(); g.roundRect(-13, 1, 20, 11, 5); g.fill(); g.stroke();
    g.beginPath(); g.arc(6, -4, 8, 0, TAU); g.fill(); g.stroke();
    g.beginPath(); g.arc(11, 4, 6, 0, TAU); g.fill(); g.stroke();
  } else if (icon === '🪙') {
    g.fillStyle = '#ffd23a'; g.strokeStyle = '#8a5200'; g.lineWidth = 2.4;
    g.beginPath(); g.arc(0, 0, 14, 0, TAU); g.fill(); g.stroke();
    g.strokeStyle = '#c98a00'; g.lineWidth = 2; g.beginPath(); g.arc(0, 0, 10.5, 0, TAU); g.stroke();
    g.fillStyle = '#c98a00';
    g.beginPath();
    for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + i * Math.PI / 5; const r = i % 2 ? 2.8 : 6.5; const x = Math.cos(a) * r, y = Math.sin(a) * r; if (i) g.lineTo(x, y); else g.moveTo(x, y); }
    g.closePath(); g.fill();
  } else {
    g.fillStyle = '#ffd23a'; g.strokeStyle = '#8a5200'; g.lineWidth = 2;
    g.beginPath(); g.arc(0, 0, 12, 0, TAU); g.fill(); g.stroke();
  }
  g.restore();
}
async function buildCertificate(kind) {
  const isClear = kind !== 'over';
  const W = 1080, H = 1350;
  const cv = document.createElement('canvas');
  cv.width = W; cv.height = H;
  const g = cv.getContext('2d');
  const FONT = '"Jua","Pretendard","Apple SD Gothic Neo","Noto Sans KR","Malgun Gothic",sans-serif';
  try { if (document.fonts && document.fonts.load) await document.fonts.load('700 80px Jua', '푸른뱀돌이 태양계 완주!'); } catch (e) {}
  const [imgSnake, imgMom] = await Promise.all([loadCardImage('./assets/snake.webp'), loadCardImage('./assets/snakeMom.webp')]);
  const date = new Date();
  const dateTxt = date.getFullYear() + '.' + pad2(date.getMonth() + 1) + '.' + pad2(date.getDate());
  const score = Math.floor(G.score);
  const badges = (G.badges && G.badges.length) ? G.badges : earnedBadges(isClear, null);

  // ---- 배경: 깊은 우주 그라데이션 + 성운 + 별빛 + 무지개 아치
  const bg = g.createLinearGradient(0, 0, 0, H);
  bg.addColorStop(0, '#0b1140'); bg.addColorStop(0.42, '#1e2a78'); bg.addColorStop(0.72, '#3a2a8e'); bg.addColorStop(1, '#101a52');
  g.fillStyle = bg; g.fillRect(0, 0, W, H);
  const blob = (x, y, r, c0, c1) => {
    const gr = g.createRadialGradient(x, y, 0, x, y, r);
    gr.addColorStop(0, c0); gr.addColorStop(1, c1);
    g.fillStyle = gr; g.beginPath(); g.arc(x, y, r, 0, TAU); g.fill();
  };
  blob(190, 250, 500, 'rgba(110,150,255,.36)', 'rgba(110,150,255,0)');
  blob(940, 430, 470, 'rgba(190,110,255,.32)', 'rgba(190,110,255,0)');
  blob(560, 1190, 640, 'rgba(255,120,190,.24)', 'rgba(255,120,190,0)');
  let seed = 20261224;
  const rnd = () => { seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0; return seed / 4294967296; };
  for (let i = 0; i < 200; i++) {
    const x = rnd() * W, y = rnd() * H * 0.86, r = 1 + rnd() * 3.4, a = 0.35 + rnd() * 0.65;
    g.fillStyle = 'rgba(255,255,255,' + a.toFixed(2) + ')';
    g.beginPath(); g.arc(x, y, r, 0, TAU); g.fill();
    if (r > 3.1) {
      g.strokeStyle = 'rgba(255,255,255,' + (a * 0.55).toFixed(2) + ')'; g.lineWidth = 1.6;
      g.beginPath(); g.moveTo(x - 9, y); g.lineTo(x + 9, y); g.moveTo(x, y - 9); g.lineTo(x, y + 9); g.stroke();
    }
  }
  // 무지개 아치 (캐릭터 뒤)
  const rcols = ['#ff5d7a', '#ffa24a', '#ffe14a', '#5fe07a', '#4cc9ff', '#8b7bff', '#c66bff'];
  g.save();
  g.lineWidth = 20;
  rcols.forEach((c, i) => {
    g.strokeStyle = c; g.globalAlpha = 0.52 - i * 0.03;
    g.beginPath(); g.arc(W / 2, 1180, 760 - i * 20, Math.PI * 1.05, Math.PI * 1.95); g.stroke();
  });
  g.restore();
  blob(W / 2, 500, 430, 'rgba(255,255,255,.17)', 'rgba(255,255,255,0)');

  // ---- 도우미
  const text = (t, x, y, size, color, align, stroke, lw) => {
    g.font = size + 'px ' + FONT; g.textAlign = align || 'center'; g.textBaseline = 'middle';
    if (stroke) { g.lineWidth = lw || 10; g.strokeStyle = stroke; g.lineJoin = 'round'; g.strokeText(t, x, y); }
    g.fillStyle = color; g.fillText(t, x, y);
  };
  const emoji = (t, x, y, size) => {
    g.font = size + 'px "Apple Color Emoji","Noto Color Emoji","Segoe UI Emoji",' + FONT;
    g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = '#fff'; g.fillText(t, x, y);
  };

  // ---- 제목
  text(isClear ? '우리집 푸른뱀돌이' : '푸른뱀돌이', W / 2, 92, 48, '#bfe6ff', 'center', 'rgba(10,20,70,.55)', 8);
  const tg = g.createLinearGradient(0, 135, 0, 250);
  tg.addColorStop(0, '#fffbc0'); tg.addColorStop(0.5, '#ffd23a'); tg.addColorStop(1, '#ff8f1f');
  text(isClear ? '태양계 완주!' : '태양계 여행 기록', W / 2, 190, isClear ? 108 : 92, tg, 'center', '#ffffff', 16);

  // ---- v7 히어로: 완주는 엄마와 푸른뱀돌이가 서로 마주 보고 하트뿅뿅! (게임 오버는 뱀돌이 혼자)
  // 따뜻한 파스텔 글로우
  blob(W / 2, 470, 470, 'rgba(255,170,210,.30)', 'rgba(255,170,210,0)');
  blob(W / 2, 520, 330, 'rgba(255,232,170,.26)', 'rgba(255,232,170,0)');
  if (isClear && imgMom) {
    // 엄마 뱀은 좌우를 뒤집어 왼쪽(뱀돌이 쪽)을 바라보게 — 두 캐릭터가 눈을 맞춘다
    blob(745, 520, 270, 'rgba(255,205,120,.42)', 'rgba(255,205,120,0)');
    const mw = 332, mh = mw * (imgMom.naturalHeight / imgMom.naturalWidth);
    g.save();
    g.translate(748, 744); g.rotate(-0.085); g.scale(-1, 1);
    g.drawImage(imgMom, -mw / 2, -mh, mw, mh);
    g.restore();
  }
  if (imgSnake) {
    blob(isClear ? 335 : W / 2, 520, 265, 'rgba(140,215,255,.42)', 'rgba(140,215,255,0)');
    const sw = isClear ? 340 : 330, sh = sw * (imgSnake.naturalHeight / imgSnake.naturalWidth);
    if (isClear) {
      g.save();
      g.translate(335, 744); g.rotate(0.085);
      g.drawImage(imgSnake, -sw / 2, -sh, sw, sh);
      g.restore();
    } else {
      g.drawImage(imgSnake, W / 2 - sw / 2, 738 - sh, sw, sh);
    }
  }
  if (isClear) {
    // 하트뿅뿅: 눈을 마주친 두 캐릭터 사이에서 분홍·빨강 하트가 팡팡 떠오른다
    let hs = 918273;
    const hr = () => { hs = (Math.imul(hs, 1664525) + 1013904223) >>> 0; return hs / 4294967296; };
    const HCOLS = [['#ff7aa8', '#ff3d7f'], ['#ff5a7a', '#e0264c'], ['#ffb3d1', '#ff7aa8'], ['#ff4d6d', '#c9184a'], ['#ff9ec4', '#ff5c9a']];
    // 큰 하트 하나가 두 머리 사이 한가운데
    cardHeart(g, 540, 428, 46, -0.06, '#ff6b9a', '#ff2d6f', 'rgba(255,110,160,.55)', 1);
    // 위로 솟는 하트 분수
    for (let i = 0; i < 24; i++) {
      const t = i / 23;
      const y = 505 - t * 225 + (hr() - 0.5) * 26;
      const spread = 44 + t * 150;
      const x = 540 + (hr() * 2 - 1) * spread;
      const s = (15 + hr() * 22) * (1 - 0.18 * t);
      const c = HCOLS[i % HCOLS.length];
      cardHeart(g, x, y, s, (hr() - 0.5) * 0.7, c[0], c[1], 'rgba(255,120,170,.30)', 0.95);
    }
    // 양옆에도 작은 하트·반짝이
    const sideHearts = [[150, 322, 27, 1], [928, 330, 30, 2], [205, 548, 22, 3], [878, 556, 24, 0], [318, 292, 17, 4], [760, 286, 18, 1]];
    for (const h of sideHearts) { const c = HCOLS[h[3] % HCOLS.length]; cardHeart(g, h[0], h[1], h[2], (hr() - 0.5) * 0.6, c[0], c[1], 'rgba(255,120,170,.28)', 0.95); }
    for (let i = 0; i < 22; i++) {
      const x = 230 + hr() * 620, y = 280 + hr() * 270, r = 3 + hr() * 6;
      g.save(); g.translate(x, y); g.rotate((hr() - 0.5) * 0.6);
      g.fillStyle = i % 2 ? 'rgba(255,236,246,.95)' : 'rgba(255,250,200,.95)';
      g.beginPath(); g.moveTo(0, -r * 1.9); g.quadraticCurveTo(0, 0, r * 1.9, 0); g.quadraticCurveTo(0, 0, 0, r * 1.9); g.quadraticCurveTo(0, 0, -r * 1.9, 0); g.quadraticCurveTo(0, 0, 0, -r * 1.9); g.fill();
      g.restore();
    }
  }

  // ---- 최종 점수 카드
  g.save();
  cardRR(g, 70, 752, W - 140, 140, 40);
  const pg = g.createLinearGradient(0, 752, 0, 892);
  pg.addColorStop(0, 'rgba(255,255,255,.22)'); pg.addColorStop(1, 'rgba(255,255,255,.09)');
  g.fillStyle = pg; g.fill();
  g.lineWidth = 4; g.strokeStyle = 'rgba(190,225,255,.65)'; g.stroke();
  g.restore();
  text('최종 점수', 110, 788, 32, '#bfe3ff', 'left');
  text(score.toLocaleString(), 110, 850, 72, '#ffe14a', 'left', 'rgba(80,40,0,.6)', 10);
  emoji(isClear ? '🏆' : '💫', W - 150, 822, 72);

  // ---- 3칸 기록 타일
  const tiles = isClear
    ? [['⭐', '모은 별', G.stars + '개'], ['🔥', '최고 콤보', G.maxCombo + '콤보'], ['⏱', '걸린 시간', fmtRunTime(G.runTime)]]
    : [['⭐', '모은 별', G.stars + '개'], ['🪐', '도달 스테이지', (G.stage + 1) + ' / ' + STAGES.length], ['🔥', '최고 콤보', G.maxCombo + '콤보']];
  const tw = (W - 140 - 44) / 3;
  tiles.forEach((t, i) => {
    const x = 70 + i * (tw + 22), y = 914;
    g.save();
    cardRR(g, x, y, tw, 122, 30);
    g.fillStyle = 'rgba(255,255,255,.12)'; g.fill();
    g.lineWidth = 3; g.strokeStyle = 'rgba(190,225,255,.45)'; g.stroke();
    g.restore();
    emoji(t[0], x + tw / 2, y + 32, 34);
    text(t[1], x + tw / 2, y + 66, 27, '#a9d4ff');
    text(t[2], x + tw / 2, y + 98, 34, '#ffffff');
  });

  // ---- 획득 배지 (최대 4개, 두 줄) — v7: 옅게 보이던 이모지 대신 선명한 벡터 아이콘
  text('획득 배지', W / 2, 1078, 29, '#bfe3ff');
  const rows = [];
  let row = [], rowW = 0;
  const padX = 18, bh = 54, gap = 12, ICON_S = 30, iconGap = 6;
  g.font = '31px ' + FONT;
  for (const b of badges) {
    const tw = g.measureText(b.label).width;
    const w = padX * 2 + ICON_S + iconGap + tw;
    if (row.length && rowW + gap + w > W - 110) { rows.push(row); row = []; rowW = 0; }
    row.push({ b, w, tw });
    rowW += (row.length > 1 ? gap : 0) + w;
  }
  if (row.length) rows.push(row);
  rows.slice(0, 2).forEach((r, ri) => {
    const total = r.reduce((s, it) => s + it.w, 0) + gap * (r.length - 1);
    let x = (W - total) / 2;
    const y = 1106 + ri * (bh + 12);
    for (const it of r) {
      g.save();
      cardRR(g, x, y, it.w, bh, bh / 2);
      const kg = g.createLinearGradient(0, y, 0, y + bh);
      kg.addColorStop(0, '#fffbe6'); kg.addColorStop(0.55, '#ffe9a8'); kg.addColorStop(1, '#ffd66e');
      g.fillStyle = kg; g.fill();
      g.lineWidth = 3.5; g.strokeStyle = '#e8a300'; g.stroke();
      g.restore();
      drawBadgeIcon(g, it.b.icon, x + padX + ICON_S / 2, y + bh / 2, ICON_S);
      text(it.b.label, x + padX + ICON_S + iconGap, y + bh / 2 + 1, 31, '#6a3a00', 'left');
      x += it.w + gap;
    }
  });

  // ---- 날짜 · 주소
  text(dateTxt + (isClear ? '  엄마를 만났어요!' : '  여기까지 달렸어요!'), W / 2, 1274, 32, 'rgba(255,255,255,.86)');
  text('bamdori.vercel.app', W / 2, 1322, 28, 'rgba(200,225,255,.72)');
  return cv;
}
function downloadBlob(blob, fname) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url; a.download = fname; a.style.display = 'none';
  document.body.appendChild(a); a.click();
  setTimeout(() => { try { document.body.removeChild(a); URL.revokeObjectURL(url); } catch (e) {} }, 1500);
}
async function saveCertificate(kind) {
  const isOver = kind === 'over';
  const btn = isOver ? elBtnSaveCardOver : elBtnSaveCard;
  if (btn && btn.dataset.busy === '1') return;
  if (btn) btn.dataset.busy = '1';
  const oldTxt = btn ? btn.textContent : '';
  try {
    const cv = await buildCertificate(kind);
    const blob = await new Promise((res) => cv.toBlob(res, 'image/png'));
    if (!blob) throw new Error('toBlob failed');
    const d = new Date();
    const fname = 'bamdori-' + (isOver ? 'journey' : 'certificate') + '-' + d.getFullYear() + pad2(d.getMonth() + 1) + pad2(d.getDate()) + '.png';
    const file = (typeof File !== 'undefined') ? new File([blob], fname, { type: 'image/png' }) : null;
    // 공유 가능한 모바일 환경이면 공유 시트 보조, 지원하지 않으면 즉시 다운로드
    let shared = false;
    if (file && navigator.share && navigator.canShare && navigator.canShare({ files: [file] }) && /Android|iPhone|iPad|Mobile/i.test(navigator.userAgent)) {
      try { await navigator.share({ files: [file], title: isOver ? '푸른뱀돌이 태양계 여행 기록' : '푸른뱀돌이 태양계 완주 인증 카드' }); shared = true; }
      catch (e) { if (e && e.name === 'AbortError') shared = true; }
    }
    if (!shared) downloadBlob(blob, fname);
    if (btn) {
      btn.textContent = shared ? '✅ 공유했어요!' : '✅ 저장 완료!';
      setTimeout(() => { btn.textContent = oldTxt; btn.dataset.busy = '0'; }, 1600);
    }
  } catch (err) {
    if (btn) {
      btn.textContent = '앗, 다시 한 번 눌러 주세요';
      setTimeout(() => { btn.textContent = oldTxt; btn.dataset.busy = '0'; }, 1600);
    }
  }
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
  G.combo = 0; G.comboT = 0; G.maxCombo = 0; G.runTime = 0; G.heartsPicked = 0; G.hits = 0;
  G.bonus = { active: false, t: 0, dur: BONUS_DURATION, stars: 0, coins: 0, score0: 0, resultT: 0 };
  G.bonusPlayed = 0; G.bonusStars = 0; G.badges = [];
  // v7
  G.buffs = { speed: 0, magnet: 0, shield: 0 };
  G.cookiesPicked = 0; G.shieldsBlocked = 0; G.nearMisses = 0;
  hideBonusUi();
  resetBonusSpawn();
  spaceTutorialShown = false;
  playTap.t = -1e9; playTap.lane = 0;
  clearItems();
  resetHeartSpawn();
  resetCookieSpawn();
  nextPatternDist = 24;
  G.firstPat = true;
  planStageCookies(0, 0, stageLen(0));   // v7: 첫 스테이지에도 엄마의 쿠키 2개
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
  G.buffs = { speed: 0, magnet: 0, shield: 0 };
  cookiePlan = [];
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
  hideBonusUi();
  G.bonus.active = false; G.bonus.resultT = 0;
  G.combo = 0; G.comboT = 0;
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
  G.combo = 0; G.comboT = 0; G.bonus.active = false; hideBonusUi();
  G.badges = earnedBadges(false, rec);
  renderBadges(elOverBadges, G.badges);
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
  G.combo = 0; G.comboT = 0; hideBonusUi();
  G.badges = earnedBadges(true, rec);
  renderBadges(elClearBadges, G.badges);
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
  // v7 엄마의 특수 쿠키
  const ckType = COOKIE_FOR_KIND[it.kind];
  if (ckType) {
    activateCookie(ckType, it, gz);
    it.dead = true;
    releaseItem(it);
    items.splice(i, 1);
    return;
  }
  const inBonus = G.bonus.active;
  const fast = G.boostT > 0 || G.buffs.speed > 0;
  // 점수 배율: 부스트·스피드 ×2 · 콤보(3/5/10+) ×1.2/1.5/2.0 · 별비 보너스 ×2
  const mult = (fast ? 2 : 1) * comboMult() * (inBonus ? 2 : 1);
  if (isCoin) {
    G.coins++; G.score += 20 * mult;
    if (G.boostT <= 0) G.boostGauge = Math.min(100, G.boostGauge + 2);
    SFX.coin();
    burst(it.x, it.baseY, gz, 0xffd23a, 5, 3.2, 0.085);
    floaty(it.x, it.baseY + 0.4, gz, '+' + Math.round(20 * mult));
    if (inBonus) G.bonus.coins++;
    bumpCombo();
  } else if (it.kind === 'heart') {
    // 회복 하트: 생명 +1 (최대 3) · 상승 차임 · +♥ 팝업 · 분홍/빨강 하트 파티클
    const before = G.hearts;
    G.hearts = Math.min(MAX_HEARTS, G.hearts + 1);
    heartPicked++;
    G.heartsPicked++;
    updateHearts();
    const hs = elHearts.children;
    if (hs[G.hearts - 1]) { hs[G.hearts - 1].classList.remove('heart-pop'); void hs[G.hearts - 1].offsetWidth; hs[G.hearts - 1].classList.add('heart-pop'); }
    SFX.heart();
    heartBurst(it.x, it.baseY + 0.15, gz, 16);
    burst(it.x, it.baseY + 0.15, gz, 0xff5d86, 10, 4.2, 0.11);
    floaty(it.x, it.baseY + 0.62, gz, '+♥', 'heart');
    showToast(G.hearts > before ? '생명 +1 ♥' : '생명 가득! ♥', 'small', 1000);
    saySnake('고마워!', 1000);
    if (snake && snake.bounce) snake.bounce(3.2);
  } else {
    G.stars++; G.score += 100 * mult;
    if (G.boostT <= 0) G.boostGauge = Math.min(100, G.boostGauge + 22);
    SFX.star();
    burst(it.x, it.baseY, gz, 0xffe066, 12, 4.5, 0.11);
    floaty(it.x, it.baseY + 0.55, gz, '+' + Math.round(100 * mult) + ' ★', 'big');
    G.shake = Math.max(G.shake, 0.1);
    if (inBonus) G.bonus.stars++;
    bumpCombo();
  }
  it.dead = true;
  releaseItem(it);
  items.splice(i, 1);
  updateGaugeUI();
}
function hitItem(it, i) {
  // v7 방패 쿠키: 충돌 1회를 완벽히 막아 준다 — 방울이 깨지며 짧은 무적(0.9초) + 반짝 파티클
  if (G.buffs.shield > 0) {
    G.buffs.shield = 0;
    G.invuln = Math.max(G.invuln, 0.9);
    G.shieldsBlocked++;
    G.shake = Math.max(G.shake, 0.55);
    SFX.shieldBreak();
    burst(it.x, 1.0, 0, 0x9fe8ff, 16, 5.4, 0.12);
    burst(it.x, 1.0, 0, 0xffc2e6, 12, 4.6, 0.11);
    burst(G.px, 1.2, 0.2, 0xffffff, 8, 3.4, 0.09);
    floaty(G.px, 2.55, 0.2, '🛡️ 방패가 막았어!', 'heart');
    showToast('방패가 막아냈어요! 🛡️', 'small', 1100);
    saySnake('방패가 막았어!', 1100);
    if (snake && snake.bounce) snake.bounce(4.2);
    it.dead = true;
    releaseItem(it);
    items.splice(i, 1);
    updateBuffHUD();
    return;
  }
  G.hearts--; G.invuln = 1.7; G.shake = 1.0; G.hitFlash = 1; G.hits++;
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
  // v7 스피드 쿠키·부스트 돌파: 장애물이 튕겨 나가며 반짝 조각이 터진다
  const fastCookie = G.buffs.speed > 0 && G.boostT <= 0;
  burst(it.x, 1.0, 0, fastCookie ? 0xffe066 : 0xffe066, 10, 5.0, 0.11);
  if (fastCookie) { burst(it.x, 1.1, 0, 0xff9ec4, 6, 4.2, 0.10); burst(it.x, 0.9, 0, 0x9fe8ff, 6, 4.2, 0.10); }
  G.score += 30;
  it.dead = true;
  releaseItem(it);
  items.splice(i, 1);
  floaty(it.x, 1.3, 0, '+30', 'blue');
  if (fastCookie && snake && snake.bounce) snake.bounce(2.6);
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
  planStageCookies(idx, G.stageStart, stageLen(idx));   // v7: 스테이지마다 엄마의 쿠키 2개
  // v8.1: 조작 가이드·힌트는 지상 첫 스테이지(STAGE 1 · 낮)와 우주 첫 스테이지(STAGE 5 · 우주)에서만.
  // STAGE 2~4(밤·바다·산)·STAGE 6~13(수성~해왕성)에서는 즉시 숨긴다.
  if (idx === 4) {
    if (!spaceTutorialShown) { spaceTutorialShown = true; showTutorial(3800); }
  } else if (idx !== 0) {
    dismissTutorial();
  }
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
  // v6 단계별 리액션: 새 스테이지에 들어설 때 뱀돌이의 말풍선 + 통통 바운스
  const line = idx === 4 ? '우주 출발!' : (idx === 12 ? '엄마 만나러 가자!' : (idx === 0 ? '출발!' : pick(['끼끼!', '신나!', '다음 별로!', '가자!'])));
  saySnake(line, 1500);
  if (snake && snake.bounce) snake.bounce(3.8);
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
  G.runTime += dt;
  // 보너스 결과 배너 잠시 유지 뒤 사라짐
  if (G.bonus.resultT > 0) {
    G.bonus.resultT -= dt;
    if (G.bonus.resultT <= 0) {
      elBonusBanner.classList.remove('show', 'result');
      elHud.classList.remove('bonus-on');
    }
  }
  // speed & distance
  const boosting = G.boostT > 0;
  const inBonus = G.bonus.active;
  const speedBuff = G.buffs.speed > 0;
  const fast = boosting || speedBuff;
  G.speedBase = stageSpeedBase(G.stage, G.mode);
  const targetSpeed = G.speedBase * (fast ? 1.5 : (G.sliding > 0 ? 1.05 : 1)) * (inBonus ? 1.12 : 1);
  G.speed = damp(G.speed, targetSpeed, 6, dt);
  G.dist += G.speed * dt;

  // stage progression (the final 해왕성 stage uses its own 48s-synced length)
  // v6: STAGE 4 · 산을 마치면 바로 STAGE 5로 가지 않고 「무지개 별비 보너스」를 먼저 달린다.
  if (inBonus) {
    updateBonus(dt);
  } else {
    const lenNow = stageLen(G.stage);
    if (G.dist - G.stageStart >= lenNow) {
      if (G.stage === BONUS_STAGE) {
        G.stageStart += lenNow;
        startBonus();
      } else if (G.stage >= STAGES.length - 1) {
        completeRun(); return;
      } else {
        G.stageStart += lenNow;
        G.stage++;
        onStageChange(G.stage);
      }
    }
  }

  // timers
  if (G.comboT > 0) {
    G.comboT = Math.max(0, G.comboT - dt);
    if (G.comboT === 0 && G.combo > 0) { G.combo = 0; updateComboUI(false); }
  }
  if (G.invuln > 0) G.invuln = Math.max(0, G.invuln - dt);
  if (G.sliding > 0) G.sliding = Math.max(0, G.sliding - dt);
  G.slideVis = damp(G.slideVis, G.sliding > 0 ? 1 : 0, 24, dt);
  if (G.boostT > 0) {
    G.boostT -= dt;
    if (G.boostT <= 0) { G.boostT = 0; G.boostGauge = 0; lastGaugeN = -1; }
    else G.boostGauge = 100 * (G.boostT / BOOST_DURATION);
  }
  // v7 엄마의 쿠키 버프 타이머
  if (G.buffs.speed > 0) {
    G.buffs.speed = Math.max(0, G.buffs.speed - dt);
    if (G.buffs.speed === 0) { SFX.buffEnd(); showToast('스피드 쿠키 효과가 끝났어요', 'small', 800); updateBuffHUD(); }
  }
  if (G.buffs.magnet > 0) {
    G.buffs.magnet = Math.max(0, G.buffs.magnet - dt);
    if (G.buffs.magnet === 0) { SFX.buffEnd(); showToast('자석 쿠키 효과가 끝났어요', 'small', 800); updateBuffHUD(); }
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
  if (G.bonus.active) spawnBonusUntilAhead();
  else { spawnUntilAhead(); updateCookieSpawn(); }
  updateHeartSpawn();
  updateItems(dt);
  collideItems(dt, G.speed);
  if (G.state !== 'playing') return; // may have ended in collision

  // distance score (별비 보너스 구간은 ×2)
  G.score += G.speed * dt * 2.0 * (fast ? 2 : 1) * (G.bonus.active ? 2 : 1);
  updateHudLive();

  // boost trail
  if (fast) {
    G.boostTrail -= dt;
    if (G.boostTrail <= 0) {
      G.boostTrail = speedBuff && !boosting ? 0.05 : 0.04;
      burst(G.px + rand(-0.45, 0.45), G.py + rand(0.25, 1.25), rand(0.35, 0.9), speedBuff && !boosting ? (Math.random() < 0.5 ? 0xffe066 : 0xffb0d6) : 0x7fe6ff, 1, 1.8, 0.1);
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

let goldLevel = 0;
function updateFx(dt) {
  if (flashT > 0) {
    flashT -= dt;
    const k = Math.max(0, flashT / flashDur);
    elFlashFx.style.opacity = (flashStrength * k * k).toFixed(3);
    if (flashT <= 0) elFlashFx.style.opacity = '0';
  }
  // ---- v7 비네팅: 스테이지 분위기에 맞는 방사형 그라데이션 + 스피드/보너스 황금·무지개 틴트
  if (elVig) {
    const vs = smooth(G.themeT);
    const va = STAGE_VIG[G.stageVisualPrev] || STAGE_VIG[0], vb2 = STAGE_VIG[G.stageVisual] || STAGE_VIG[0];
    const vr = Math.round(lerp(va[0], vb2[0], vs)), vg = Math.round(lerp(va[1], vb2[1], vs)), vb = Math.round(lerp(va[2], vb2[2], vs));
    let vA = lerp(va[3], vb2[3], vs) * (G.state === 'title' ? 0.7 : 1);
    if (G.state === 'playing' && G.buffs.speed > 0) vA = Math.min(0.8, vA + 0.04);
    elVig.style.background = 'radial-gradient(ellipse at 50% 48%, rgba(' + vr + ',' + vg + ',' + vb + ',0) 44%, rgba(' + vr + ',' + vg + ',' + vb + ',' + (vA * 0.55).toFixed(3) + ') 78%, rgba(' + vr + ',' + vg + ',' + vb + ',' + vA.toFixed(3) + ') 100%)';
  }
  if (elVigGold) {
    const playing = G.state === 'playing';
    const gk = playing ? Math.max(G.buffs.speed > 0 ? 1 : 0, G.boostT > 0 ? 0.75 : 0, G.bonus.active ? 0.55 : 0) : 0;
    goldLevel = damp(goldLevel, gk, 5.5, dt);
    elVigGold.style.opacity = goldLevel < 0.004 ? '0' : goldLevel.toFixed(3);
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
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, (typeof v8DPRCap === 'function' ? v8DPRCap() : 2)));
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
  updateV7Visuals(dt);
  updateBuffHUD();
  updateCamera(dt);
  applySkyCamScale(G.camT);
  // 해왕성 피날레: 진행률에 따라 명왕성이 다가오고, 메탄가스가 흐릅니다
  const finP = (G.state === 'playing' && G.stage === STAGES.length - 1)
    ? clamp((G.dist - G.stageStart) / stageLen(G.stage), 0, 1) : -1;
  G.neptuneProgress = finP;
  updateFinaleFx(finP);
  updateMist(dt, G.state === 'playing' ? G.speed : 0);
  // v6 무지개 별비 3D 연출(아치·리본·오라·동물 친구) + 뱀돌이 말풍선 위치 추적
  BONUS_FX.update(dt, G.state === 'playing' ? G.speed : 0, G.bonus.active && G.state === 'playing', G.camT, G.time);
  updateSnakeSay();
  if (typeof v8Frame === 'function') v8Frame(dt);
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
  if (elBtnSaveCard) elBtnSaveCard.addEventListener('click', () => saveCertificate('clear'));
  if (elBtnSaveCardOver) elBtnSaveCardOver.addEventListener('click', () => saveCertificate('over'));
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
  if (typeof v8ShadowsOn === 'function') v8ShadowsOn(snake.group);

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
  // v6 hooks: 보너스 진입·콤보·리액션·인증 카드
  enterBonus, startBonus, endBonus, bumpCombo, saySnake, buildCertificate, saveCertificate, earnedBadges,
  // v7 hooks: 엄마의 특수 쿠키·충돌 유예·역할 힌트
  activateCookie, updateCookieSpawn, HIT_GRACE_SEC, COOKIE_DUR, COOKIE_KIND,
  clearItems, clearCookieItems, clearHeartItems,
  setNextPatternDist: function (d) { nextPatternDist = d; },
  clearCookiePlan: function () { cookiePlan = []; },
  spawnCookieAt: function (kind, lane, d) {
    spawnItem({ kind: COOKIE_KIND[kind] || 'ck_speed', lane: lane == null ? 0 : lane, d: 0, y: 1.0 }, G.dist + (d == null ? 8 : d));
  },
  get cookieInfo() {
    return {
      planned: cookiePlan.map(c => ({ kind: c.kind, dist: +c.dist.toFixed(1), done: c.done })),
      spawned: cookieSpawned, picked: cookiePicked,
      buffs: { speed: +G.buffs.speed.toFixed(2), magnet: +G.buffs.magnet.toFixed(2), shield: G.buffs.shield },
      shieldBlocked: G.shieldsBlocked, nearMisses: G.nearMisses || 0,
      onField: items.filter(it => isCookieKind(it.kind) && !it.dead).map(it => ({ kind: it.kind, lane: it.lane, distAt: +it.distAt.toFixed(1), z: +(G.dist - it.distAt).toFixed(1), x: +it.x.toFixed(2), y: it.baseY })),
      aheadObs: items.filter(it => it.type === 'obstacle' && !it.dead && (G.dist - it.distAt) < -1 && (G.dist - it.distAt) > -45).map(it => ({ kind: it.kind, role: it.role, lane: it.lane, z: +(G.dist - it.distAt).toFixed(1), cue: !!it.cue, zone: !!it.zone, shadow: !!it.shadow, grace: +(it.grace || 0).toFixed(2) }))
    };
  },
  get buffVisuals() {
    return {
      shield: shieldBubble.visible, shieldOp: +shieldBubble.material.opacity.toFixed(2),
      magnet: magnetFX.visible, magnetRingOp: +magnetRings[0].material.opacity.toFixed(2),
      snakeShadowOp: +snakeShadow.material.opacity.toFixed(2), snakeShadowScale: +snakeShadow.scale.x.toFixed(2),
      gold: +goldLevel.toFixed(2), rimI: +rimLight.intensity.toFixed(2), hemiI: +hemi.intensity.toFixed(2), dirI: +dirLight.intensity.toFixed(2),
      vig: elVig ? elVig.style.background : ''
    };
  },
  get comboInfo() { return { combo: G.combo, comboT: +G.comboT.toFixed(2), maxCombo: G.maxCombo, mult: comboMult() }; },
  get bonusInfo() {
    const B = G.bonus;
    return { active: B.active, t: +B.t.toFixed(2), dur: B.dur, stars: B.stars, coins: B.coins, resultT: +B.resultT.toFixed(2),
      played: G.bonusPlayed, totalStars: G.bonusStars, fx: BONUS_FX.info(),
      items: items.reduce((a, it) => { const k = it.kind; a[k] = (a[k] || 0) + 1; return a; }, {}) };
  },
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
  get skyProps() { return skyProps; },
  get v8() { return typeof v8Info === 'function' ? v8Info() : null; }
};

init();

})();
