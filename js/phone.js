// Telefonas: kamera -> žymekliai (kalibravimas) + MediaPipe ranka -> TV koordinatės -> WebRTC į TV.
/* global Peer */
import { solveHomography, applyH, detectMarkers, handOpenness, createHandTracker, zoneMap, learnZone, DEFAULT_ZONE } from './calib.js?v=10';

// ilgesnis ttl: ranka trumpam dingusi iš kadro grįžta su tuo pačiu ID ir ta pačia spalva
const tracker = createHandTracker({ ttl: 1500, maxJump: 0.3 });
// Rankų spalvos (tos pačios kaip TV): mėlyna, geltona, žalia, raudona. Spalvą parenka telefonas,
// kad telefono ekrane ir TV ji sutaptų.
const HAND_COLORS = ['40,140,255', '255,205,0', '40,200,80', '255,60,50'];
const colorOf = new Map(); // rankos ID -> { c, seen }
function assignColors(hands, now) {
  for (const [id, v] of colorOf) if (now - v.seen > 1500) colorOf.delete(id);
  for (const h of hands) {
    let v = colorOf.get(h.id);
    if (!v) {
      const used = new Set([...colorOf.values()].map((x) => x.c));
      let c = 0;
      while (used.has(c) && c < HAND_COLORS.length - 1) c++;
      v = { c, seen: now };
      colorOf.set(h.id, v);
    }
    v.seen = now;
    h.c = v.c;
  }
}

const MP_VER = '0.10.14';
const MP_URL = `https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@${MP_VER}`;
const MODEL_URL = 'https://storage.googleapis.com/mediapipe-models/hand_landmarker/hand_landmarker/float16/1/hand_landmarker.task';
const TV_CORNERS = [[0, 0], [1, 0], [1, 1], [0, 1]];
const CORNER_NAMES = ['viršutinį kairį', 'viršutinį dešinį', 'apatinį dešinį', 'apatinį kairį'];
const HAND_LINKS = [[0, 1], [1, 2], [2, 3], [3, 4], [0, 5], [5, 6], [6, 7], [7, 8], [5, 9], [9, 10], [10, 11], [11, 12],
  [9, 13], [13, 14], [14, 15], [15, 16], [13, 17], [17, 18], [18, 19], [19, 20], [0, 17]];

const $ = (id) => document.getElementById(id);
const video = $('video');
const over = $('over');
const octx = over.getContext('2d');
const det = document.createElement('canvas');
const dctx = det.getContext('2d', { willReadFrequently: true });

const state = {
  // pointer = kamera žiūri į vaikus, ranka valdo žymeklį visame TV (numatytasis, nereikia siekti ekrano)
  // auto/manual = kamera žiūri į TV, ranka „liečia“ ekraną; touch = pirštu ant telefono
  mode: localStorage.getItem('akv-mode') || 'pointer',
  zone: JSON.parse(localStorage.getItem('akv-zone') || 'null') || { ...DEFAULT_ZONE },
  mirror: localStorage.getItem('akv-mirror') !== '0',
  facing: localStorage.getItem('akv-facing') || 'environment',
  zoneRec: null,
  debug: false,
  sens: 0.5,
  // TV žymeklių centrai (normalizuoti); TV atsiunčia tikruosius, čia – spėjimas 16:9 ekranui.
  layout: [[0.0422, 0.075], [0.9578, 0.075], [0.9578, 0.925], [0.0422, 0.925]],
  quad: null, // žymeklių centrai video normalizuotose koordinatėse (auto)
  manualQuad: null, // ekrano kampai video koordinatėse (rankinis)
  manualTaps: [],
  H: null, // video norm -> TV norm
  lastGood: 0,
  pending: null, pendingN: 0,
  hands: [],
  mask: null,
  blobs: [],
};

// ---------- Ryšys ----------
let peer = null, conn = null, tvId = '';
function setChip(el, text, cls) { el.textContent = text; el.className = 'chip ' + (cls || ''); }

function connectTv() {
  if (!peer || peer.destroyed) {
    peer = new Peer({ debug: 1 });
    peer.on('open', () => openConn());
    peer.on('error', (e) => {
      setChip($('chipNet'), 'TV: ' + (e.type === 'peer-unavailable' ? 'nerastas (ar įjungtas TV puslapis?)' : 'klaida ' + e.type), 'bad');
      setTimeout(() => { if (!conn || !conn.open) openConn(); }, 3000);
    });
    peer.on('disconnected', () => setTimeout(() => !peer.destroyed && peer.reconnect(), 2000));
  } else openConn();
}
function openConn() {
  if (!peer.open) return;
  setChip($('chipNet'), 'TV: jungiamasi…', 'warn');
  conn = peer.connect(tvId, { reliable: false, serialization: 'json' });
  conn.on('open', () => {
    setChip($('chipNet'), 'TV ✓', 'ok');
    conn.send({ t: 'hello' });
    sendMarkers();
  });
  conn.on('data', (msg) => {
    if (msg && msg.t === 'layout' && Array.isArray(msg.markers) && msg.markers.length === 4) {
      state.layout = msg.markers;
      if (state.quad) state.H = solveHomography(state.quad, state.layout);
    }
  });
  conn.on('close', () => { setChip($('chipNet'), 'TV: atsijungė', 'bad'); setTimeout(openConn, 2000); });
}
// Rožinių kampų TV reikia tik tada, kai kamera žiūri į TV.
function sendMarkers() {
  if (conn && conn.open) conn.send({ t: 'markers', show: state.mode === 'auto' || state.mode === 'manual' });
}
let lastSend = 0;
function send(hands) {
  const now = performance.now();
  if (!conn || !conn.open || now - lastSend < 30) return;
  if (!hands.length && now - lastSend < 250) return;
  lastSend = now;
  conn.send({ t: 'hands', hands });
}

// ---------- Kamera ----------
async function startCamera() {
  if (video.srcObject) for (const tr of video.srcObject.getTracks()) tr.stop();
  const stream = await navigator.mediaDevices.getUserMedia({
    audio: false,
    video: { facingMode: { ideal: state.facing }, width: { ideal: 1280 }, height: { ideal: 720 }, frameRate: { ideal: 30 } },
  });
  video.srcObject = stream;
  await video.play();
  await new Promise((r) => (video.videoWidth ? r() : video.addEventListener('loadedmetadata', r, { once: true })));
}

// ---------- Rankų modelis ----------
let landmarker = null;
async function loadHands() {
  showTip('Kraunamas rankų atpažinimo modelis…');
  const vision = await import(`${MP_URL}/vision_bundle.mjs`);
  const files = await vision.FilesetResolver.forVisionTasks(`${MP_URL}/wasm`);
  const opts = (delegate) => ({
    baseOptions: { modelAssetPath: MODEL_URL, delegate },
    runningMode: 'VIDEO', numHands: 4, // du vaikai × dvi rankos
    minHandDetectionConfidence: 0.5, minHandPresenceConfidence: 0.5, minTrackingConfidence: 0.5,
  });
  try { landmarker = await vision.HandLandmarker.createFromOptions(files, opts('GPU')); }
  catch { landmarker = await vision.HandLandmarker.createFromOptions(files, opts('CPU')); }
  hideTip();
}

// ---------- Kalibravimas ----------
function detectScreen() {
  const vw = video.videoWidth, vh = video.videoHeight;
  if (!vw) return;
  const dw = 320, dh = Math.round((320 * vh) / vw);
  if (det.width !== dw || det.height !== dh) { det.width = dw; det.height = dh; state.mask = new Uint8Array(dw * dh); }
  dctx.drawImage(video, 0, 0, dw, dh);
  const img = dctx.getImageData(0, 0, dw, dh);
  const res = detectMarkers(img.data, dw, dh, { sens: state.sens, mask: state.mask });
  state.blobs = res.blobs;
  if (!res.quad) return;
  const q = res.quad.map(([x, y]) => [x / dw, y / dh]);
  const dist = (a, b) => Math.max(...a.map((p, i) => Math.hypot(p[0] - b[i][0], p[1] - b[i][1])));
  const now = performance.now();
  if (state.quad && dist(q, state.quad) < 0.08) {
    // ramus judesys – švelniai sekam
    state.quad = state.quad.map((p, i) => [p[0] + (q[i][0] - p[0]) * 0.5, p[1] + (q[i][1] - p[1]) * 0.5]);
    state.lastGood = now;
    state.pendingN = 0;
  } else {
    // didelis šuolis: priimam tik jei keli kadrai iš eilės sutaria (apsauga nuo atsitiktinių rožinių dėmių)
    if (state.pending && dist(q, state.pending) < 0.04) state.pendingN++;
    else { state.pending = q; state.pendingN = 1; }
    if (state.pendingN >= (state.quad ? 5 : 3)) { state.quad = q; state.lastGood = now; state.pendingN = 0; }
  }
  if (state.quad) state.H = solveHomography(state.quad, state.layout);
}

function currentH() {
  if (state.mode === 'manual') return state.manualQuad ? solveHomography(state.manualQuad, TV_CORNERS) : null;
  return state.H;
}

// ---------- Pagrindinis ciklas ----------
let lastVideoTime = -1, fpsT = performance.now(), fpsN = 0;
function loop() {
  requestAnimationFrame(loop);
  resizeOverlay();
  if (state.mode === 'touch') { drawTouch(); return; }
  if (!video.videoWidth || video.currentTime === lastVideoTime) return;
  lastVideoTime = video.currentTime;
  const now = performance.now();

  if (state.mode === 'auto') detectScreen();
  const H = currentH();
  const pointer = state.mode === 'pointer';
  const toTv = pointer ? (p) => zoneMap(p, state.zone, state.mirror) : H ? (p) => applyH(H, ...p) : null;

  state.hands = [];
  if (landmarker) {
    const r = landmarker.detectForVideo(video, now);
    for (const lm of r.landmarks || []) {
      const palm = [0, 5, 9, 13, 17].reduce((s, i) => [s[0] + lm[i].x / 5, s[1] + lm[i].y / 5], [0, 0]);
      state.hands.push({ lm, palm, tip: [lm[8].x, lm[8].y], open: handOpenness(lm) });
    }
  }
  const ids = tracker(state.hands.map((h) => h.palm), now);
  state.hands.forEach((h, i) => { h.id = ids[i]; });
  assignColors(state.hands, now);
  const out = [];
  if (state.zoneRec) recordZone(now);
  if (toTv) {
    for (const h of state.hands) {
      const [x, y] = toTv(h.palm);
      // žymeklio režime „pirštas“ = delnas (pirštu ekrano neliečiam, burbulus sprogdina delnas)
      const [tx, ty] = pointer ? [x, y] : toTv(h.tip);
      h.tv = [x, y];
      if (Number.isFinite(x) && Number.isFinite(y)) {
        out.push({ id: h.id, x: r3(x), y: r3(y), tx: r3(tx), ty: r3(ty), open: r3(h.open), c: h.c, cursor: pointer || undefined });
      }
    }
  }
  send(out);
  updateHud(H, now);
  draw(H);
  fpsN++;
  if (now - fpsT > 1000) { setChip($('chipFps'), `${Math.round((fpsN * 1000) / (now - fpsT))} fps`); fpsT = now; fpsN = 0; }
}
const r3 = (v) => Math.round(v * 1000) / 1000;

function recordZone(now) {
  const z = state.zoneRec;
  for (const h of state.hands) z.pts.push(h.palm);
  const left = Math.ceil((z.until - now) / 1000);
  if (left > 0) { showTip(`📏 Mojuok ranka visur, kur pasieki: aukštai, žemai, į šonus… ${left}`); return; }
  state.zoneRec = null;
  const zone = learnZone(z.pts);
  if (zone) {
    state.zone = zone;
    localStorage.setItem('akv-zone', JSON.stringify(zone));
    showTip('✓ Zona išsaugota');
  } else showTip('Nepamačiau rankos – pabandyk dar kartą, stovėk 1–2 m nuo telefono');
  setTimeout(hideTip, 2500);
}

function updateHud(H, now) {
  if (state.mode === 'pointer') {
    setChip($('chipCal'), `Žymeklis${state.mirror ? ' ↔' : ''}`, 'ok');
  } else if (state.mode === 'manual') {
    setChip($('chipCal'), state.manualQuad ? 'Ekranas: rankinis ✓' : `Ekranas: bakstelk ${state.manualTaps.length + 1}/4`, state.manualQuad ? 'ok' : 'warn');
  } else if (state.quad && now - state.lastGood < 800) setChip($('chipCal'), 'Ekranas ✓', 'ok');
  else if (H) setChip($('chipCal'), 'Ekranas: laikomas paskutinis', 'warn');
  else setChip($('chipCal'), 'Ekranas: ieškau 4 rožinių kampų', 'bad');
  const inside = state.hands.filter((h) => h.tv && h.tv[0] > -0.05 && h.tv[0] < 1.05 && h.tv[1] > -0.05 && h.tv[1] < 1.05).length;
  if (!landmarker) setChip($('chipHand'), 'Ranka: kraunama…', 'warn');
  else if (!state.hands.length) setChip($('chipHand'), 'Ranka: nematau', '');
  else setChip($('chipHand'), inside ? `Ranka ✓ ${inside}` : 'Ranka už ekrano ribų', inside ? 'ok' : 'warn');
}

// ---------- Piešimas ant kameros vaizdo ----------
let ow = 0, oh = 0;
function resizeOverlay() {
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  const w = window.innerWidth, h = window.innerHeight;
  if (w !== ow || h !== oh) {
    ow = w; oh = h;
    over.width = w * dpr; over.height = h * dpr;
    octx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }
}
function contentRect() {
  const vw = video.videoWidth || 16, vh = video.videoHeight || 9;
  const s = Math.min(ow / vw, oh / vh);
  return { x: (ow - vw * s) / 2, y: (oh - vh * s) / 2, w: vw * s, h: vh * s };
}
function toScreen(p, cr = contentRect()) { return [cr.x + p[0] * cr.w, cr.y + p[1] * cr.h]; }

function draw(H) {
  octx.clearRect(0, 0, ow, oh);
  const cr = contentRect();
  // TV ekrano kontūras (atvirkštinė homografija)
  if (H) {
    const inv = state.mode === 'manual' ? solveHomography(TV_CORNERS, state.manualQuad) : solveHomography(state.layout, state.quad);
    if (inv) {
      octx.strokeStyle = 'rgba(255,217,59,0.9)'; octx.lineWidth = 3; octx.setLineDash([10, 8]);
      octx.beginPath();
      TV_CORNERS.forEach((c, i) => { const [x, y] = toScreen(applyH(inv, ...c), cr); i ? octx.lineTo(x, y) : octx.moveTo(x, y); });
      octx.closePath(); octx.stroke(); octx.setLineDash([]);
    }
  }
  if (state.mode === 'pointer') {
    const z = state.zone;
    const [ax, ay] = toScreen([z.x0, z.y0], cr), [bx, by] = toScreen([z.x1, z.y1], cr);
    octx.strokeStyle = 'rgba(255,217,59,0.9)'; octx.lineWidth = 3; octx.setLineDash([10, 8]);
    octx.strokeRect(ax, ay, bx - ax, by - ay); octx.setLineDash([]);
    octx.fillStyle = 'rgba(255,217,59,0.9)'; octx.font = 'bold 13px system-ui'; octx.textAlign = 'left'; octx.textBaseline = 'top';
    octx.fillText('žaidimo zona = visas TV ekranas', ax + 6, ay + 6);
  }
  if (state.mode === 'auto' && state.quad) {
    state.quad.forEach((p, i) => {
      const [x, y] = toScreen(p, cr);
      octx.fillStyle = '#2fd3a0'; octx.beginPath(); octx.arc(x, y, 9, 0, 7); octx.fill();
      octx.fillStyle = '#000'; octx.font = 'bold 11px system-ui'; octx.textAlign = 'center'; octx.textBaseline = 'middle';
      octx.fillText(String(i + 1), x, y);
    });
  }
  if (state.mode === 'manual') {
    state.manualTaps.forEach((p, i) => {
      const [x, y] = toScreen(p, cr);
      octx.fillStyle = '#ffd93b'; octx.beginPath(); octx.arc(x, y, 10, 0, 7); octx.fill();
      octx.fillStyle = '#000'; octx.font = 'bold 12px system-ui'; octx.textAlign = 'center'; octx.textBaseline = 'middle';
      octx.fillText(String(i + 1), x, y);
    });
  }
  // rankos
  for (const h of state.hands) {
    const col = HAND_COLORS[h.c ?? 0];
    octx.strokeStyle = `rgba(${col},0.9)`; octx.lineWidth = 3;
    octx.beginPath();
    for (const [a, b] of HAND_LINKS) {
      const [x1, y1] = toScreen([h.lm[a].x, h.lm[a].y], cr);
      const [x2, y2] = toScreen([h.lm[b].x, h.lm[b].y], cr);
      octx.moveTo(x1, y1); octx.lineTo(x2, y2);
    }
    octx.stroke();
    const [px, py] = toScreen(h.palm, cr);
    octx.fillStyle = `rgb(${col})`; octx.beginPath(); octx.arc(px, py, 14, 0, 7); octx.fill();
    octx.strokeStyle = '#fff'; octx.lineWidth = 3; octx.stroke();
  }
  if (state.debug) drawDebug(cr);
}

function drawDebug(cr) {
  // kaukė: kuriuos pikselius laikome rožiniais žymekliais
  if (!state.mask || !det.width) return;
  const dw = det.width, dh = det.height;
  const img = octx.createImageData(dw, dh);
  for (let i = 0; i < dw * dh; i++) {
    const on = state.mask[i];
    img.data[i * 4] = on ? 255 : 0; img.data[i * 4 + 1] = on ? 0 : 0; img.data[i * 4 + 2] = on ? 255 : 0;
    img.data[i * 4 + 3] = on ? 255 : 120;
  }
  const tmp = document.createElement('canvas');
  tmp.width = dw; tmp.height = dh;
  tmp.getContext('2d').putImageData(img, 0, 0);
  const w = Math.min(ow * 0.35, 240), h = (w * dh) / dw;
  octx.drawImage(tmp, ow - w - 8, 52, w, h);
  octx.strokeStyle = '#fff'; octx.strokeRect(ow - w - 8, 52, w, h);
  octx.fillStyle = '#fff'; octx.font = '12px system-ui'; octx.textAlign = 'left';
  octx.fillText(`dėmių: ${state.blobs.length}`, ow - w - 8, 52 + h + 14);
  for (const b of state.blobs.slice(0, 8)) {
    octx.strokeStyle = '#2fd3a0';
    octx.strokeRect(ow - w - 8 + (b.x / dw) * w - 4, 52 + (b.y / dh) * h - 4, 8, 8);
  }
}

// ---------- Pirštu ant ekrano (be kameros) ----------
const touchPts = new Map(); // pointerId -> {x, y}; keli pirštai = keli vaikai
function drawTouch() {
  octx.fillStyle = '#0b3f6b'; octx.fillRect(0, 0, ow, oh);
  octx.fillStyle = 'rgba(255,255,255,0.6)'; octx.font = '18px system-ui'; octx.textAlign = 'center';
  octx.fillText('Vedžiok pirštu – žuvytės seka. Bakstelk – pabirs maisto', ow / 2, oh / 2);
  const out = [];
  for (const [id, p] of touchPts) {
    octx.fillStyle = '#3ec8ff'; octx.beginPath(); octx.arc(p.x, p.y, 24, 0, 7); octx.fill();
    const u = r3(p.x / ow), v = r3(p.y / oh);
    // bakstelėjimas = „kumštis“ trumpam, tada „atgniaužta“ -> TV pabarsto maisto
    out.push({ id: 't' + id, x: u, y: v, tx: u, ty: v, open: performance.now() - p.t0 < 150 ? 1 : 2, cursor: true });
  }
  send(out);
}

over.addEventListener('pointerdown', (e) => {
  if (state.mode === 'touch') { touchPts.set(e.pointerId, { x: e.clientX, y: e.clientY, t0: performance.now() }); return; }
  if (state.mode !== 'manual') return;
  const cr = contentRect();
  const p = [(e.clientX - cr.x) / cr.w, (e.clientY - cr.y) / cr.h];
  if (p[0] < 0 || p[0] > 1 || p[1] < 0 || p[1] > 1) return;
  if (state.manualTaps.length >= 4) state.manualTaps = [];
  state.manualTaps.push(p);
  if (state.manualTaps.length === 4) { state.manualQuad = state.manualTaps.slice(); hideTip(); }
  else { state.manualQuad = null; showTip(`Bakstelk TV ekrano ${CORNER_NAMES[state.manualTaps.length]} kampą`); }
});
over.addEventListener('pointermove', (e) => { if (state.mode === 'touch' && touchPts.has(e.pointerId)) touchPts.set(e.pointerId, { ...touchPts.get(e.pointerId), x: e.clientX, y: e.clientY }); });
for (const ev of ['pointerup', 'pointercancel']) over.addEventListener(ev, (e) => touchPts.delete(e.pointerId));

// ---------- Mygtukai ----------
function setMode(m) {
  state.mode = m;
  if (m !== 'touch') localStorage.setItem('akv-mode', m); // „pirštu“ – tik laikinas atsarginis
  sendMarkers();
  $('btnPointer').classList.toggle('on', m === 'pointer');
  $('btnZone').classList.toggle('hidden', m !== 'pointer');
  $('btnMirror').classList.toggle('hidden', m !== 'pointer');
  $('btnAuto').classList.toggle('on', m === 'auto');
  $('btnManual').classList.toggle('on', m === 'manual');
  $('btnTouch').classList.toggle('on', m === 'touch');
  video.style.visibility = m === 'touch' ? 'hidden' : 'visible';
  if (m === 'manual') {
    state.manualTaps = []; state.manualQuad = null;
    showTip('Laikyk telefoną ramiai ir bakstelk TV ekrano viršutinį kairį kampą');
  } else hideTip();
}
$('btnPointer').onclick = () => setMode('pointer');
$('btnZone').onclick = () => { state.zoneRec = { until: performance.now() + 6000, pts: [] }; };
$('btnMirror').onclick = () => {
  state.mirror = !state.mirror;
  localStorage.setItem('akv-mirror', state.mirror ? '1' : '0');
  $('btnMirror').classList.toggle('on', state.mirror);
};
$('btnFlip').onclick = async () => {
  state.facing = state.facing === 'environment' ? 'user' : 'environment';
  localStorage.setItem('akv-facing', state.facing);
  try { await startCamera(); } catch (e) { showTip('Kamera neįsijungė: ' + (e.name || e)); }
};
$('btnAuto').onclick = () => setMode('auto');
$('btnManual').onclick = () => setMode('manual');
$('btnTouch').onclick = () => setMode('touch');
$('btnMission').onclick = () => {
  if (conn && conn.open) conn.send({ t: 'cmd', cmd: 'mission' });
};
$('btnShark').onclick = () => { if (conn && conn.open) conn.send({ t: 'cmd', cmd: 'shark' }); };
$('btnDebug').onclick = () => {
  state.debug = !state.debug;
  $('btnDebug').classList.toggle('on', state.debug);
  $('sensWrap').classList.toggle('hidden', !state.debug);
};
$('sens').oninput = (e) => { state.sens = parseFloat(e.target.value); localStorage.setItem('akv-sens', state.sens); };

function showTip(t) { $('tip').textContent = t; $('tip').classList.remove('hidden'); }
function hideTip() { $('tip').classList.add('hidden'); }

let wakeLock = null;
async function keepAwake() {
  try { wakeLock = await navigator.wakeLock?.request('screen'); } catch { /* nepalaikoma */ }
}
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') keepAwake(); });

// ---------- Startas ----------
const saved = localStorage.getItem('akv-sens');
if (saved) { state.sens = parseFloat(saved); $('sens').value = saved; }
const fromHash = decodeURIComponent(location.hash.slice(1));
$('tvId').value = fromHash || localStorage.getItem('akv-tv') || '';

$('btnStart').onclick = async () => {
  tvId = $('tvId').value.trim();
  if (!tvId) { $('startErr').textContent = 'Įvesk TV kodą arba nuskenuok QR kodą iš TV.'; return; }
  localStorage.setItem('akv-tv', tvId);
  $('start').classList.add('hidden');
  $('bar').classList.remove('hidden');
  keepAwake();
  if (typeof Peer === 'function') connectTv();
  else setChip($('chipNet'), 'TV: nėra PeerJS (internetas?)', 'bad');
  requestAnimationFrame(loop);
  setMode(state.mode);
  $('btnMirror').classList.toggle('on', state.mirror);
  try {
    await startCamera();
  } catch (e) {
    setMode('touch');
    showTip('Kamera neįsijungė (' + (e.name || e) + '). Galima žaisti pirštu ant ekrano.');
    setTimeout(hideTip, 4000);
    return;
  }
  try { await loadHands(); }
  catch (e) { showTip('Nepavyko įkelti rankų modelio: ' + (e.message || e)); }
};
