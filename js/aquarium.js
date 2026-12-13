// Akvariumas (TV puslapis): piešimas, žuvyčių elgsena, rankų priėmimas iš telefono.
/* global Peer, qrcode */
import { createMission, GROWN } from './mission.js?v=13';
import { createShark } from './shark.js?v=13';
import { createCrabs } from './crabs.js?v=13';
import { createBonuses } from './bonus.js?v=13';

const canvas = document.getElementById('tank');
const ctx = canvas.getContext('2d');
let W = 0, H = 0, S = 0, DPR = 1;
const bg = document.createElement('canvas');
const bgCtx = bg.getContext('2d');

const settings = { markers: true, glow: true, debug: false };
let markerLayout = []; // normalizuoti žymeklių centrai TL, TR, BR, BL
let markerRects = [];

// ---------- Garsas ----------
let audio = null;
function initAudio() {
  if (audio) return;
  try { audio = new (window.AudioContext || window.webkitAudioContext)(); } catch { audio = null; }
}
// liūdnas garsas: plėšrūnas laimėjo
function sad() {
  if (!audio) return;
  const t = audio.currentTime;
  [520, 440, 330].forEach((f, i) => {
    const o = audio.createOscillator(), g = audio.createGain();
    o.type = 'triangle'; o.frequency.value = f;
    g.gain.setValueAtTime(0.0001, t + i * 0.22); g.gain.exponentialRampToValueAtTime(0.15, t + i * 0.22 + 0.02);
    g.gain.exponentialRampToValueAtTime(0.0001, t + i * 0.22 + 0.3);
    o.connect(g).connect(audio.destination); o.start(t + i * 0.22); o.stop(t + i * 0.22 + 0.32);
  });
}
function buzz() {
  if (!audio) return;
  const t = audio.currentTime, o = audio.createOscillator(), g = audio.createGain();
  o.type = 'square'; o.frequency.value = 140;
  g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.05, t + 0.01); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.15);
  o.connect(g).connect(audio.destination); o.start(t); o.stop(t + 0.16);
}
function pop(pitch = 1) {
  if (!audio) return;
  const t = audio.currentTime;
  const o = audio.createOscillator();
  const g = audio.createGain();
  o.type = 'sine';
  o.frequency.setValueAtTime(500 * pitch, t);
  o.frequency.exponentialRampToValueAtTime(1300 * pitch, t + 0.07);
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(0.25, t + 0.01);
  g.gain.exponentialRampToValueAtTime(0.0001, t + 0.12);
  o.connect(g).connect(audio.destination);
  o.start(t); o.stop(t + 0.13);
}

// ---------- Dydžiai ir fonas ----------
function resize() {
  DPR = Math.min(window.devicePixelRatio || 1, 2);
  W = window.innerWidth; H = window.innerHeight; S = Math.min(W, H);
  canvas.width = Math.round(W * DPR); canvas.height = Math.round(H * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  bg.width = canvas.width; bg.height = canvas.height;
  bgCtx.setTransform(DPR, 0, 0, DPR, 0, 0);
  drawBackground();
  layoutMarkers();
  sendLayoutAll();
  initWeeds();
}

function layoutMarkers() {
  const s = Math.round(0.12 * S);
  const m = Math.round(0.015 * S);
  markerRects = [
    [m, m], [W - m - s, m], [W - m - s, H - m - s], [m, H - m - s],
  ].map(([x, y]) => ({ x, y, s }));
  markerLayout = markerRects.map((r) => [(r.x + r.s / 2) / W, (r.y + r.s / 2) / H]);
}

function rand(a, b) { return a + Math.random() * (b - a); }

function drawBackground() {
  const g = bgCtx.createLinearGradient(0, 0, 0, H);
  g.addColorStop(0, '#2fb6d8');
  g.addColorStop(0.45, '#1479a8');
  g.addColorStop(1, '#0b3f6b');
  bgCtx.fillStyle = g;
  bgCtx.fillRect(0, 0, W, H);

  // tolimi kalvų siluetai
  bgCtx.fillStyle = 'rgba(8,50,80,0.35)';
  bgCtx.beginPath();
  bgCtx.moveTo(0, H * 0.8);
  for (let x = 0; x <= W; x += W / 12) bgCtx.lineTo(x, H * (0.72 + 0.05 * Math.sin(x * 0.006 + 1)));
  bgCtx.lineTo(W, H); bgCtx.lineTo(0, H); bgCtx.fill();

  // smėlis
  const sandTop = H * 0.86;
  const sg = bgCtx.createLinearGradient(0, sandTop, 0, H);
  sg.addColorStop(0, '#e8cf94'); sg.addColorStop(1, '#c9a764');
  bgCtx.fillStyle = sg;
  bgCtx.beginPath();
  bgCtx.moveTo(0, sandTop + 10);
  for (let x = 0; x <= W; x += 20) bgCtx.lineTo(x, sandTop + 8 * Math.sin(x * 0.01) + 5 * Math.sin(x * 0.037));
  bgCtx.lineTo(W, H); bgCtx.lineTo(0, H); bgCtx.fill();
  // smėlio taškeliai
  for (let i = 0; i < W * 0.6; i++) {
    bgCtx.fillStyle = `rgba(${120 + Math.random() * 60},${90 + Math.random() * 40},40,0.25)`;
    bgCtx.fillRect(rand(0, W), rand(sandTop + 8, H), 2, 2);
  }
  // akmenys
  const rocks = [[0.18, 0.09], [0.25, 0.06], [0.7, 0.1], [0.78, 0.07], [0.5, 0.05]];
  for (const [rx, rs] of rocks) {
    const cx = rx * W, r = rs * S, cy = sandTop + r * 0.35;
    const rg = bgCtx.createRadialGradient(cx - r * 0.3, cy - r * 0.4, r * 0.1, cx, cy, r);
    rg.addColorStop(0, '#9aa3a8'); rg.addColorStop(1, '#4b5a63');
    bgCtx.fillStyle = rg;
    bgCtx.beginPath(); bgCtx.ellipse(cx, cy, r * 1.25, r * 0.75, 0, Math.PI, 0); bgCtx.fill();
  }
  // kriauklytės ir jūros žvaigždė
  drawStar(bgCtx, W * 0.6, sandTop + S * 0.06, S * 0.035, '#ff9f43');
  drawShell(bgCtx, W * 0.35, sandTop + S * 0.07, S * 0.025);
  drawShell(bgCtx, W * 0.88, sandTop + S * 0.06, S * 0.02);
  // namelis (kriauklė) dešinėje
}

function drawStar(c, x, y, r, color) {
  c.save(); c.translate(x, y); c.rotate(0.3);
  c.fillStyle = color; c.beginPath();
  for (let i = 0; i < 10; i++) {
    const a = (i / 10) * Math.PI * 2 - Math.PI / 2;
    const rr = i % 2 ? r * 0.45 : r;
    c.lineTo(Math.cos(a) * rr, Math.sin(a) * rr);
  }
  c.closePath(); c.fill();
  c.fillStyle = 'rgba(255,255,255,0.5)';
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * Math.PI * 2 - Math.PI / 2;
    c.beginPath(); c.arc(Math.cos(a) * r * 0.5, Math.sin(a) * r * 0.5, r * 0.07, 0, 7); c.fill();
  }
  c.restore();
}
function drawShell(c, x, y, r) {
  c.save(); c.translate(x, y);
  c.fillStyle = '#fbe3c4'; c.strokeStyle = '#d2a679'; c.lineWidth = Math.max(1, r * 0.08);
  c.beginPath(); c.moveTo(-r, 0); c.quadraticCurveTo(0, -r * 1.6, r, 0); c.closePath(); c.fill(); c.stroke();
  for (let i = -2; i <= 2; i++) { c.beginPath(); c.moveTo(0, 0); c.lineTo(i * r * 0.4, -r * 0.75); c.stroke(); }
  c.restore();
}

// ---------- Jūržolės ----------
let weeds = [];
function initWeeds() {
  weeds = [];
  const n = Math.round(W / 70);
  for (let i = 0; i < n; i++) {
    weeds.push({
      x: rand(0, W), h: rand(0.12, 0.32) * H, w: rand(6, 12) * (S / 800),
      ph: rand(0, 6), sp: rand(0.6, 1.2),
      color: Math.random() < 0.7 ? `hsl(${rand(120, 150)},55%,${rand(28, 40)}%)` : `hsl(${rand(80, 100)},50%,35%)`,
    });
  }
  weeds.sort((a, b) => a.h - b.h);
}
function drawWeeds(t) {
  const base = H * 0.88;
  for (const wd of weeds) {
    ctx.strokeStyle = wd.color; ctx.lineWidth = wd.w; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(wd.x, base);
    const segs = 6;
    let x = wd.x, y = base;
    for (let i = 1; i <= segs; i++) {
      const k = i / segs;
      const nx = wd.x + Math.sin(t * wd.sp + wd.ph + k * 2.2) * 18 * k * (S / 800);
      const ny = base - wd.h * k;
      ctx.quadraticCurveTo(x, y, (x + nx) / 2, (y + ny) / 2);
      x = nx; y = ny;
    }
    ctx.stroke();
  }
}

function drawRays(t) {
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  for (let i = 0; i < 5; i++) {
    const x = W * (0.12 + i * 0.2) + Math.sin(t * 0.2 + i) * W * 0.03;
    const a = 0.04 + 0.03 * Math.sin(t * 0.5 + i * 1.7);
    const g = ctx.createLinearGradient(0, 0, 0, H * 0.8);
    g.addColorStop(0, `rgba(255,255,230,${a})`); g.addColorStop(1, 'rgba(255,255,230,0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.moveTo(x - W * 0.03, 0); ctx.lineTo(x + W * 0.03, 0);
    ctx.lineTo(x + W * 0.12, H * 0.8); ctx.lineTo(x - W * 0.02, H * 0.8);
    ctx.fill();
  }
  ctx.restore();
}

// ---------- Žuvytės ----------
// Spalvos be purpurinės/rožinės – kad kamera nepalaikytų žuvytės žymekliu.
const SPECIES = {
  clown: { body: '#ff7a1a', belly: '#ffb066', fin: '#ff8f3a', stripes: true, len: [0.07, 0.09], round: 1, brave: 0.9, speed: 1 },
  tang: { body: '#2f6bff', belly: '#6f9bff', fin: '#ffd21f', tail: '#ffd21f', len: [0.08, 0.1], round: 0.9, brave: 0.6, speed: 1.1 },
  sun: { body: '#ffd93b', belly: '#fff2a8', fin: '#ffc400', len: [0.06, 0.075], round: 1.25, brave: 1, speed: 0.9 },
  mint: { body: '#2fd3a0', belly: '#a5f5d8', fin: '#17a87c', dots: true, len: [0.07, 0.085], round: 1.05, brave: 0.4, speed: 1.15 },
  gold: { body: '#ffc61a', belly: '#fff1a8', fin: '#ffa000', tail: '#ffb300', len: [0.085, 0.09], round: 1.1, brave: 0.05, speed: 1.2, golden: true },
  neon: { body: '#3ec8ff', belly: '#e6fbff', fin: '#9be7ff', redline: true, len: [0.03, 0.035], round: 0.8, brave: 0.1, speed: 1.4, school: true },
};

const fishes = [];
const fishLen = (f) => f.len * S * f.size;
function makeFish(kind, opts = {}) {
  const sp = SPECIES[kind];
  return {
    kind, sp,
    x: opts.x ?? rand(0.1, 0.9) * W, y: opts.y ?? rand(0.15, 0.75) * H,
    vx: rand(-1, 1), vy: rand(-0.3, 0.3),
    len: rand(sp.len[0], sp.len[1]),
    size: opts.size ?? 1, sizeTarget: opts.size ?? 1, chew: 0, eaten: 0, // auga ėdant
    phase: rand(0, 6), fear: 0, curious: 0,
    target: null, targetT: 0,
    orbit: rand(0, Math.PI * 2), orbitDir: Math.random() < 0.5 ? -1 : 1,
    brave: Math.min(1, Math.max(0, sp.brave + rand(-0.2, 0.2))),
    blink: rand(2, 6),
  };
}
function populate() {
  fishes.length = 0;
  const plan = { clown: 5, tang: 4, sun: 4, mint: 3, neon: 12 }; // užtenka dviem vaikams
  for (const [k, n] of Object.entries(plan)) for (let i = 0; i < n; i++) fishes.push(makeFish(k));
  // neonai pradeda būriu
  const cx = W * 0.3, cy = H * 0.4;
  for (const f of fishes) if (f.sp.school) { f.x = cx + rand(-40, 40); f.y = cy + rand(-30, 30); }
}

function newTarget(f) {
  f.target = [rand(0.08, 0.92) * W, rand(0.12, 0.8) * H];
  f.targetT = rand(3, 8);
}

function updateFish(f, dt, t) {
  const L = fishLen(f);
  const cruise = 0.11 * S * f.sp.speed;
  let ax = 0, ay = 0;

  // klajojimas
  f.targetT -= dt;
  if (!f.target || f.targetT <= 0 || Math.hypot(f.target[0] - f.x, f.target[1] - f.y) < L) newTarget(f);
  let seekX = f.target[0], seekY = f.target[1], seekW = 0.6;

  // būrys (neonai) ir atstumas tarp visų
  let sepX = 0, sepY = 0, cohX = 0, cohY = 0, alX = 0, alY = 0, nb = 0;
  for (const o of fishes) {
    if (o === f) continue;
    const dx = f.x - o.x, dy = f.y - o.y;
    const d = Math.hypot(dx, dy);
    const minD = (fishLen(f) + fishLen(o)) * 0.6;
    if (d < minD && d > 0.01) { sepX += dx / d * (minD - d) / minD; sepY += dy / d * (minD - d) / minD; }
    if (f.sp.school && o.sp.school && d < 0.2 * S) { cohX += o.x; cohY += o.y; alX += o.vx; alY += o.vy; nb++; }
  }
  ax += sepX * 2.5; ay += sepY * 2.5;
  if (nb) {
    cohX /= nb; cohY /= nb;
    seekX = seekX * 0.3 + cohX * 0.7; seekY = seekY * 0.3 + cohY * 0.7;
    const al = Math.hypot(alX, alY) || 1;
    ax += (alX / al) * 0.8; ay += (alY / al) * 0.8;
  }

  // rankos
  let fleeX = 0, fleeY = 0;
  f.curious = Math.max(0, f.curious - dt * 0.8);
  // Smalsumui renkamės VIENĄ ranką: artimiausią, bet su mažiau „sekėjų“ – taip du vaikai
  // pasidalina žuvytėmis. Esama ranka turi pirmenybę, kad žuvytė nešokinėtų tarp vaikų.
  let fav = null, favScore = Infinity;
  for (const h of hands.values()) {
    if (!h.visible) continue;
    const d = Math.hypot(f.x - h.x, f.y - h.y);
    if (d > 0.75 * S) continue;
    const others = h.fol - (f.fav === h ? 1 : 0);
    let score = d * (1 + 0.35 * Math.max(0, others));
    if (f.fav === h) score *= 0.6;
    if (score < favScore) { favScore = score; fav = h; }
  }
  f.fav = fav;
  for (const h of hands.values()) {
    if (!h.visible) continue;
    const dx = f.x - h.x, dy = f.y - h.y;
    const d = Math.hypot(dx, dy) || 1;
    const fast = h.speed > 1.1 * S; // greitas mostelėjimas
    const justCame = t - h.born < 0.35;
    if ((fast && d < 0.42 * S) || (justCame && d < 0.22 * S && f.brave < 0.5) || d < L * 0.5) {
      const k = fast ? 1 : 0.6;
      if (f.fear < k && audio && f.fear < 0.3 && Math.random() < 0.15) pop(0.5);
      f.fear = Math.max(f.fear, k);
    }
    if (f.fear > 0.15) {
      const w = (1 - Math.min(d / (0.6 * S), 1));
      fleeX += (dx / d) * w; fleeY += (dy / d) * w;
    } else if (h === fav && f.brave > 0.25) {
      h.folNext++;
      // smalsumas: plaukia prie rankos ir suka ratus aplink ją
      f.curious = Math.min(1, f.curious + dt * 2 * f.brave);
      f.orbit += dt * f.orbitDir * (0.8 + f.sp.speed * 0.5);
      const r = (0.06 + 0.06 * (1 - f.brave)) * S + L * 0.5;
      seekX = h.x + Math.cos(f.orbit) * r;
      seekY = h.y + Math.sin(f.orbit) * r * 0.7;
      seekW = 1.2 + f.brave;
    }
  }
  const th = shark.threat();
  if (th) {
    const dx = f.x - th.x, dy = f.y - th.y, d = Math.hypot(dx, dy) || 1;
    if (d < th.r) {
      f.fear = Math.max(f.fear, 0.7);
      const k = 2.5 * (1 - d / th.r);
      fleeX += (dx / d) * k; fleeY += (dy / d) * k;
    }
  }
  f.fear = Math.max(0, f.fear - dt * 0.45);

  // maistas: artimiausias kąsnelis traukia labiau už ranką (kol nebaisu)
  let hungry = false;
  if (f.fear < 0.3 && foods.length && mission.canEat(f)) {
    const mx = f.x + Math.cos(f.angle || 0) * L * 0.35, my = f.y + Math.sin(f.angle || 0) * L * 0.35;
    let best = null, bd = 0.7 * S;
    for (const fd of foods) {
      const d = Math.hypot(fd.x - f.x, fd.y - f.y);
      if (d < bd) { bd = d; best = fd; }
    }
    if (best) {
      hungry = true;
      seekX = best.x; seekY = best.y; seekW = 2.6;
      if (Math.hypot(best.x - mx, best.y - my) < L * 0.3 + best.r * 2) eat(f, best);
    }
  }

  // misijos šventė: šokis ratu
  const dance = mission.danceTarget(f, t);
  if (dance) { seekX = dance[0]; seekY = dance[1]; seekW = 3; f.fear = 0; }

  // tikslas
  const sx = seekX - f.x, sy = seekY - f.y;
  const sd = Math.hypot(sx, sy) || 1;
  ax += (sx / sd) * seekW * Math.min(1, sd / (0.1 * S));
  ay += (sy / sd) * seekW * Math.min(1, sd / (0.1 * S));
  if (f.fear > 0.15) {
    const fl = Math.hypot(fleeX, fleeY) || 1;
    ax += (fleeX / fl) * 6 * f.fear; ay += (fleeY / fl) * 6 * f.fear;
  }

  // ribos (vanduo virš smėlio)
  const m = 0.06 * S;
  if (f.x < m) ax += (m - f.x) / m * 4;
  if (f.x > W - m) ax -= (f.x - (W - m)) / m * 4;
  if (f.y < m * 1.2) ay += (m * 1.2 - f.y) / m * 4;
  if (f.y > H * 0.84) ay -= (f.y - H * 0.84) / m * 4;
  ay *= 0.7; // žuvys labiau plaukia horizontaliai

  const maxV = cruise * (1 + 3 * f.fear + 0.5 * f.curious + (hungry ? 0.8 : 0));
  const accel = cruise * (2 + 6 * f.fear);
  f.vx += ax * accel * dt; f.vy += ay * accel * dt;
  const v = Math.hypot(f.vx, f.vy);
  if (v > maxV) { f.vx = (f.vx / v) * maxV; f.vy = (f.vy / v) * maxV; }
  // vandens pasipriešinimas
  const drag = Math.pow(0.6, dt);
  f.vx *= drag; f.vy *= drag;
  f.x += f.vx * dt; f.y += f.vy * dt;
  f.x = Math.max(-L, Math.min(W + L, f.x));
  f.y = Math.max(L * 0.5, Math.min(H * 0.9, f.y));
  f.phase += dt * (4 + Math.hypot(f.vx, f.vy) / S * 40);
  // pamažu „suvirškina“ – po kelių minučių vėl normalaus dydžio, kad žaidimas neįkyrėtų
  f.sizeTarget = Math.max(mission.sizeFloor(f), f.sizeTarget - dt * 0.003);
  if (f.sp.golden && Math.random() < dt * 2) {
    particles.push({ x: f.x + rand(-0.5, 0.5) * L, y: f.y + rand(-0.2, 0.2) * L, vx: 0, vy: -0.01 * S, life: 0.6, r: 0.004 * S, gold: true });
  }
  f.size += (f.sizeTarget - f.size) * Math.min(1, dt * 2);
  f.chew = Math.max(0, f.chew - dt);
  f.blink -= dt;
  if (f.blink < -0.12) f.blink = rand(2, 6);
  // kryptis kinta sklandžiai
  const target = Math.atan2(f.vy, f.vx);
  if (f.angle === undefined) f.angle = target;
  let da = target - f.angle;
  while (da > Math.PI) da -= Math.PI * 2;
  while (da < -Math.PI) da += Math.PI * 2;
  f.angle += da * Math.min(1, dt * 6);
}

function drawFish(f) {
  const L = fishLen(f);
  const sp = f.sp;
  const R = sp.round;
  ctx.save();
  ctx.translate(f.x, f.y);
  const facingLeft = Math.cos(f.angle) < 0;
  // pasvirimas ribotas, kad žuvis neapsiverstų
  let tilt = facingLeft ? Math.PI - f.angle : f.angle;
  while (tilt > Math.PI) tilt -= Math.PI * 2;
  while (tilt < -Math.PI) tilt += Math.PI * 2;
  tilt = Math.max(-0.6, Math.min(0.6, tilt));
  if (facingLeft) ctx.scale(-1, 1);
  ctx.rotate(tilt);

  const wig = Math.sin(f.phase) * 0.12 * L;
  // uodega
  ctx.fillStyle = sp.tail || sp.fin;
  ctx.beginPath();
  ctx.moveTo(-0.32 * L, 0);
  ctx.quadraticCurveTo(-0.5 * L, -0.05 * L + wig * 0.3, -0.62 * L, -0.24 * L * R + wig);
  ctx.quadraticCurveTo(-0.52 * L, wig * 0.6, -0.62 * L, 0.24 * L * R + wig);
  ctx.quadraticCurveTo(-0.5 * L, 0.05 * L + wig * 0.3, -0.32 * L, 0);
  ctx.fill();
  // nugaros pelekas
  ctx.fillStyle = sp.fin;
  ctx.beginPath();
  ctx.moveTo(-0.15 * L, -0.17 * L * R);
  ctx.quadraticCurveTo(0, -0.34 * L * R, 0.12 * L, -0.18 * L * R);
  ctx.fill();
  // kūnas
  const bodyGrad = ctx.createLinearGradient(0, -0.22 * L * R, 0, 0.22 * L * R);
  bodyGrad.addColorStop(0, sp.body); bodyGrad.addColorStop(1, sp.belly);
  ctx.fillStyle = bodyGrad;
  ctx.beginPath();
  ctx.ellipse(0, 0, 0.38 * L, 0.21 * L * R, 0, 0, Math.PI * 2);
  ctx.fill();
  if (f.size < 1) { // mažylis – blyškesnis
    ctx.fillStyle = `rgba(255,255,255,${(1 - f.size) * 0.45})`;
    ctx.fill();
  }
  if (sp.stripes || sp.dots || sp.redline) {
    ctx.save(); ctx.clip();
    if (sp.stripes) {
      for (const sx of [0.16, -0.08]) {
        ctx.fillStyle = '#222'; ctx.fillRect(sx * L - 0.045 * L, -L, 0.09 * L, 2 * L);
        ctx.fillStyle = '#fff'; ctx.fillRect(sx * L - 0.032 * L, -L, 0.064 * L, 2 * L);
      }
    }
    if (sp.dots) {
      ctx.fillStyle = 'rgba(255,255,255,0.55)';
      for (const [dx, dy] of [[-0.15, -0.06], [-0.02, 0.08], [0.08, -0.08], [-0.22, 0.05]]) {
        ctx.beginPath(); ctx.arc(dx * L, dy * L, 0.03 * L, 0, 7); ctx.fill();
      }
    }
    if (sp.redline) { ctx.fillStyle = '#ff4b3a'; ctx.fillRect(-0.4 * L, 0.02 * L, 0.6 * L, 0.08 * L); }
    ctx.restore();
  }
  // šoninis pelekas
  ctx.fillStyle = sp.fin;
  ctx.globalAlpha = 0.85;
  ctx.beginPath();
  ctx.ellipse(0.02 * L, 0.07 * L, 0.09 * L, 0.04 * L, 0.6 + Math.sin(f.phase * 1.3) * 0.3, 0, Math.PI * 2);
  ctx.fill();
  ctx.globalAlpha = 1;
  // akis (didelė – vaikams)
  const ex = 0.2 * L, ey = -0.04 * L, er = 0.075 * L * (f.size < 1 ? 1.35 : 1); // mažylių akys didesnės
  ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(ex, ey, er, 0, 7); ctx.fill();
  if (f.blink > 0) {
    const scared = f.fear > 0.3;
    ctx.fillStyle = '#1a1a2a';
    ctx.beginPath(); ctx.arc(ex + er * 0.25, ey, er * (scared ? 0.35 : 0.55), 0, 7); ctx.fill();
    ctx.fillStyle = '#fff';
    ctx.beginPath(); ctx.arc(ex + er * 0.4, ey - er * 0.25, er * 0.18, 0, 7); ctx.fill();
  } else {
    ctx.strokeStyle = '#1a1a2a'; ctx.lineWidth = Math.max(1, er * 0.25);
    ctx.beginPath(); ctx.moveTo(ex - er, ey); ctx.lineTo(ex + er, ey); ctx.stroke();
  }
  if (sp.golden && f.size >= GROWN - 0.05) { // užaugusi auksinė – su karūna
    ctx.fillStyle = '#ffd700'; ctx.strokeStyle = '#b8860b'; ctx.lineWidth = Math.max(1, L * 0.01);
    const cx0 = 0.02 * L, cy0 = -0.19 * L * R, cw = 0.2 * L, ch = 0.12 * L;
    ctx.beginPath();
    ctx.moveTo(cx0 - cw / 2, cy0); ctx.lineTo(cx0 - cw / 2, cy0 - ch); ctx.lineTo(cx0 - cw / 4, cy0 - ch * 0.5);
    ctx.lineTo(cx0, cy0 - ch * 1.1); ctx.lineTo(cx0 + cw / 4, cy0 - ch * 0.5); ctx.lineTo(cx0 + cw / 2, cy0 - ch);
    ctx.lineTo(cx0 + cw / 2, cy0); ctx.closePath(); ctx.fill(); ctx.stroke();
  }
  // burnytė
  ctx.strokeStyle = 'rgba(40,20,10,0.6)'; ctx.lineWidth = Math.max(1, L * 0.015);
  ctx.beginPath();
  if (f.chew > 0) ctx.arc(0.33 * L, 0.03 * L, (0.02 + 0.025 * Math.abs(Math.sin(f.chew * 30))) * L, 0, Math.PI * 2);
  else if (f.fear > 0.3) ctx.arc(0.34 * L, 0.04 * L, 0.025 * L, 0, Math.PI * 2);
  else ctx.arc(0.3 * L, 0.03 * L, 0.04 * L, -0.2, 1.2);
  ctx.stroke();
  ctx.restore();
}

// ---------- Maistas ----------
const foods = [];
// Vienu metu ekrane ne daugiau MAX_FOOD kąsnelių: naujas iškrenta tik kai suėdamas senas
// (arba kai jį suėda krabas / ryklys, ar jis ištirpsta ant dugno).
const MAX_FOOD = 3;
let foodDenied = -9;
const normalFood = () => foods.reduce((a, f) => a + (f.bonus ? 0 : 1), 0);
function dropFood(x, y, colorIdx, hand) {
  if (normalFood() >= MAX_FOOD) {
    const t = performance.now() / 1000;
    foodDenied = t; if (hand) hand.denied = t;
    buzz();
    return false;
  }
  const c = HAND_COLORS[colorIdx] || HAND_COLORS[0];
  foods.push({ x, y, vy: 0.035 * S, r: 0.013 * S, ph: rand(0, 6), life: 14, c });
  plink();
  return true;
}
// bonusas: auksinių kąsnelių lietus (neįskaičiuojamas į MAX_FOOD, augina dvigubai)
function goldRain() {
  for (let i = 0; i < 6; i++) {
    foods.push({ x: W * (0.15 + 0.7 * (i + rand(0.2, 0.8)) / 6), y: -rand(0, 0.15) * S, vy: 0.07 * S, r: 0.016 * S,
      ph: rand(0, 6), life: 16, c: '255,215,0', gold: true, bonus: true });
  }
  plink();
}
// Maisto skydelis kairėje viršuje: 3 kąsnelių vietos; jei bandoma daugiau – sumirksi raudonai
function drawFoodHUD(t) {
  const n = normalFood(), r = 0.018 * S;
  // kai rodomi kalibravimo žymekliai – skydelis po kairiuoju viršutiniu žymekliu
  const mk = settings.markers && markerRects[0] ? markerRects[0].y + markerRects[0].s : 0;
  const x0 = 0.03 * S, y0 = 0.05 * S + mk;
  const flash = t - foodDenied < 0.8;
  ctx.fillStyle = flash ? `rgba(255,80,60,${0.6 + 0.3 * Math.sin(t * 25)})` : 'rgba(255,255,255,0.75)';
  roundRect(x0 - 0.012 * S, y0 - 0.035 * S, 0.19 * S, 0.07 * S, 0.02 * S); ctx.fill();
  ctx.font = `${Math.round(0.015 * S)}px system-ui, sans-serif`; ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
  ctx.fillStyle = '#1b2b44'; ctx.fillText(flash ? 'Palauk, kol suės!' : 'Maistas', x0, y0 - 0.017 * S);
  for (let i = 0; i < MAX_FOOD; i++) {
    const cx = x0 + r + i * r * 2.8, cy = y0 + 0.012 * S;
    const free = i < MAX_FOOD - n;
    ctx.fillStyle = free ? '#ffb020' : 'rgba(27,43,68,0.2)';
    ctx.beginPath(); ctx.arc(cx, cy, r * 0.75, 0, 7); ctx.fill();
    if (free) { ctx.strokeStyle = 'rgba(90,50,20,0.6)'; ctx.lineWidth = 1.5; ctx.stroke(); }
  }
  if (t < shieldUntil) {
    ctx.font = `bold ${Math.round(0.03 * S)}px system-ui, "Segoe UI Emoji", sans-serif`;
    ctx.lineWidth = 0.006 * S; ctx.strokeStyle = 'rgba(10,50,90,0.7)'; ctx.fillStyle = '#bfeaff';
    const txt = `🛡️ ${Math.ceil(shieldUntil - t)} s`;
    ctx.strokeText(txt, x0, y0 + 0.07 * S); ctx.fillText(txt, x0, y0 + 0.07 * S);
  }
}
// skydas: melsvas švytėjimas ekrano kraštuose
let shieldUntil = 0;
const shielded = () => performance.now() / 1000 < shieldUntil;
function drawShield(t) {
  if (!shielded()) return;
  const a = Math.min(1, shieldUntil - t) * (0.35 + 0.1 * Math.sin(t * 3));
  const g = ctx.createRadialGradient(W / 2, H / 2, Math.min(W, H) * 0.35, W / 2, H / 2, Math.max(W, H) * 0.65);
  g.addColorStop(0, 'rgba(90,200,255,0)'); g.addColorStop(1, `rgba(90,200,255,${a})`);
  ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
}
function updateFood(dt, t) {
  const floor = H * 0.85;
  for (let i = foods.length - 1; i >= 0; i--) {
    const fd = foods[i];
    if (fd.y < floor) { fd.y += fd.vy * dt; fd.x += Math.sin(t * 2 + fd.ph) * 0.01 * S * dt; }
    if (fd.y >= floor || !fd.bonus) fd.life -= dt;
    if (fd.life <= 0) foods.splice(i, 1);
  }
}
function drawFood() {
  for (const fd of foods) {
    const a = Math.min(1, fd.life / 2);
    ctx.fillStyle = `rgba(${fd.c},${a})`;
    ctx.beginPath(); ctx.arc(fd.x, fd.y, fd.r, 0, 7); ctx.fill();
    ctx.strokeStyle = fd.gold ? `rgba(255,255,255,${0.9 * a})` : `rgba(90,50,20,${0.6 * a})`; ctx.lineWidth = fd.gold ? 2.5 : 1.5; ctx.stroke();
  }
}
function eat(f, fd) {
  const i = foods.indexOf(fd);
  if (i < 0) return;
  foods.splice(i, 1);
  f.chew = 0.35;
  f.eaten++;
  const cap = mission.maxSize();
  const wasMax = f.sizeTarget >= cap;
  f.sizeTarget = Math.min(cap, f.sizeTarget + (f.sp.school ? 0.05 : mission.bite(f) * (fd.gold ? 2 : 1)));
  for (let k = 0; k < 4; k++) particles.push({ x: fd.x, y: fd.y, vx: rand(-1, 1) * 0.04 * S, vy: rand(-1, 0) * 0.04 * S, life: 0.35, r: fd.r * 0.4 });
  pop(0.7);
  if (!wasMax && f.sizeTarget >= cap) sparkle(f.x, f.y);
}
function sparkle(x, y) {
  // žuvytė užaugo iki didžiausios – auksinės žvaigždutės
  for (let k = 0; k < 18; k++) {
    const a = (k / 18) * Math.PI * 2;
    particles.push({ x, y, vx: Math.cos(a) * 0.15 * S, vy: Math.sin(a) * 0.15 * S, life: 0.9, r: 0.008 * S, gold: true });
  }
  if (audio) { pop(1.5); setTimeout(() => pop(2), 90); setTimeout(() => pop(2.5), 180); }
}
function plink() {
  if (!audio) return;
  const t = audio.currentTime;
  for (let i = 0; i < 3; i++) {
    const o = audio.createOscillator(), g = audio.createGain();
    o.type = 'triangle'; o.frequency.value = 900 + i * 250;
    g.gain.setValueAtTime(0.0001, t + i * 0.05);
    g.gain.exponentialRampToValueAtTime(0.12, t + i * 0.05 + 0.01);
    g.gain.exponentialRampToValueAtTime(0.0001, t + i * 0.05 + 0.1);
    o.connect(g).connect(audio.destination); o.start(t + i * 0.05); o.stop(t + i * 0.05 + 0.12);
  }
}

// ---------- Burbulai ----------
const bubbles = [];
const particles = [];
function spawnBubble(x, y, r) {
  bubbles.push({ x, y, r, ph: rand(0, 6), vy: rand(0.05, 0.09) * S });
}
function updateBubbles(dt, t) {
  if (Math.random() < dt * 1.2) spawnBubble(W * 0.92, H * 0.86, rand(0.008, 0.016) * S); // aeratorius
  if (Math.random() < dt * 0.6) spawnBubble(rand(0.05, 0.95) * W, H * 0.87, rand(0.015, 0.035) * S);
  for (let i = bubbles.length - 1; i >= 0; i--) {
    const b = bubbles[i];
    b.y -= b.vy * dt * (1 + b.r / S * 10);
    b.x += Math.sin(t * 2 + b.ph) * 0.02 * S * dt;
    let popped = b.y < -b.r;
    for (const h of hands.values()) {
      if (!h.visible) continue;
      const reach = 0.05 * S + b.r;
      if (Math.hypot(b.x - h.x, b.y - h.y) < reach || Math.hypot(b.x - h.tx, b.y - h.ty) < b.r + 0.025 * S) {
        burst(b.x, b.y, b.r);
        pop(1 + (0.03 * S - b.r) / S * 10);
        popped = true;
        break;
      }
    }
    if (popped) bubbles.splice(i, 1);
  }
  for (let i = particles.length - 1; i >= 0; i--) {
    const p = particles[i];
    p.life -= dt; p.x += p.vx * dt; p.y += p.vy * dt; p.vy -= 0.05 * S * dt;
    if (p.life <= 0) particles.splice(i, 1);
  }
}
function burst(x, y, r) {
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    particles.push({ x, y, vx: Math.cos(a) * r * 6, vy: Math.sin(a) * r * 6, life: 0.4, r: r * 0.25 });
  }
}
function drawBubbles() {
  for (const b of bubbles) {
    ctx.strokeStyle = 'rgba(255,255,255,0.7)'; ctx.lineWidth = Math.max(1, b.r * 0.12);
    ctx.fillStyle = 'rgba(255,255,255,0.12)';
    ctx.beginPath(); ctx.arc(b.x, b.y, b.r, 0, 7); ctx.fill(); ctx.stroke();
    ctx.fillStyle = 'rgba(255,255,255,0.8)';
    ctx.beginPath(); ctx.arc(b.x - b.r * 0.35, b.y - b.r * 0.35, b.r * 0.22, 0, 7); ctx.fill();
  }
  for (const p of particles) {
    ctx.fillStyle = p.gold ? `rgba(255,215,60,${Math.min(1, p.life * 1.5)})` : `rgba(255,255,255,${p.life * 2})`;
    ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, 7); ctx.fill();
  }
}

// ---------- Rankos ----------
const hands = new Map(); // raktas -> {x,y,tx,ty,speed,open,last,born,visible,color,fol}
// Kiekvienas vaikas mato savo rankos spalvą TV ekrane (be rožinės – ji rezervuota žymekliams).
const FIST = 1.3, OPEN = 1.55; // rankos atvirumo slenksčiai (žr. calib.js handOpenness)
// mėlyna, geltona, žalia, raudona – lengvai atskiriamos (rožinė/violetinė netinka: tai kalibravimo žymekliai)
const HAND_COLORS = ['40,140,255', '255,205,0', '40,200,80', '255,60,50'];
function feedHand(key, u, v, tu, tv, open, t, cursor = false, colorHint = null) {
  if (u < -0.15 || u > 1.15 || v < -0.15 || v > 1.15) return;
  const x = u * W, y = v * H;
  let h = hands.get(key);
  if (!h || t - h.last > 0.5) {
    const used = new Set([...hands.entries()].filter(([k]) => k !== key).map(([, o]) => o.color));
    let color = 0;
    while (used.has(color) && color < HAND_COLORS.length - 1) color++;
    if (colorHint != null && colorHint >= 0 && colorHint < HAND_COLORS.length) color = colorHint; // telefonas jau parinko
    h = { x, y, tx: tu * W, ty: tv * H, speed: 0, open, last: t, born: t, visible: true, rings: [], color, fol: 0, folNext: 0,
      closedSince: open < FIST ? t : null, lastDrop: 0, cursor, trail: [] };
    hands.set(key, h);
    return;
  }
  const dt = Math.max(1 / 120, t - h.last);
  const a = 0.6;
  const nx = h.x + (x - h.x) * a, ny = h.y + (y - h.y) * a;
  const inst = Math.hypot(nx - h.x, ny - h.y) / dt;
  h.speed = h.speed * 0.6 + inst * 0.4;
  h.x = nx; h.y = ny;
  h.tx += (tu * W - h.tx) * a; h.ty += (tv * H - h.ty) * a;
  h.open = open; h.last = t; h.visible = true; h.cursor = cursor;
  if (colorHint != null && colorHint >= 0 && colorHint < HAND_COLORS.length) h.color = colorHint;
  h.trail.push({ x: h.x, y: h.y, t });
  while (h.trail.length && t - h.trail[0].t > 0.4) h.trail.shift();
  // Gestas „pabarstyti“: suspausti kumštį ir atgniaužti -> iš delno pabyra maisto.
  if (open < FIST) { if (h.closedSince == null) h.closedSince = t; }
  else if (open > OPEN && h.closedSince != null) {
    if (t - h.closedSince > 0.1 && t - h.lastDrop > 0.5) { dropFood(h.x, h.y, h.color, h); h.lastDrop = t; }
    h.closedSince = null;
  }
  if (h.speed > 1.1 * S && (!h.lastRing || t - h.lastRing > 0.25)) { h.rings.push({ x, y, t }); h.lastRing = t; }
}
function updateHands(t) {
  for (const [k, h] of hands) {
    h.visible = t - h.last < 0.35;
    h.rings = h.rings.filter((r) => t - r.t < 0.8);
    if (t - h.last > 3) hands.delete(k);
  }
}
function drawHands(t) {
  for (const h of hands.values()) {
    for (const r of h.rings) {
      const k = (t - r.t) / 0.8;
      ctx.strokeStyle = `rgba(${HAND_COLORS[h.color]},${0.6 * (1 - k)})`; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.arc(r.x, r.y, (0.04 + 0.25 * k) * S, 0, 7); ctx.stroke();
    }
    if (!h.visible || !settings.glow) continue;
    const r = 0.08 * S;
    const c = HAND_COLORS[h.color];
    // spalvota uodegėlė – matosi, kuria kryptimi juda kiekviena ranka
    h.trail.forEach((p, i) => {
      const k = (i + 1) / h.trail.length;
      ctx.fillStyle = `rgba(${c},${0.35 * k})`;
      ctx.beginPath(); ctx.arc(p.x, p.y, r * 0.25 * k, 0, 7); ctx.fill();
    });
    const g = ctx.createRadialGradient(h.x, h.y, 0, h.x, h.y, r);
    g.addColorStop(0, `rgba(${c},0.45)`); g.addColorStop(1, `rgba(${c},0)`);
    ctx.fillStyle = g;
    ctx.beginPath(); ctx.arc(h.x, h.y, r, 0, 7); ctx.fill();
    ctx.strokeStyle = `rgba(${c},0.8)`; ctx.lineWidth = Math.max(2, S * 0.004);
    ctx.beginPath(); ctx.arc(h.x, h.y, r * 0.55 + Math.sin(t * 4) * r * 0.05, 0, 7); ctx.stroke();
    if (h.cursor) { // žymeklio režime ranka rodoma ekrane: ✋ atvira, ✊ kumštis (maitinimo gestas)
      // ryškus savos spalvos diskas su baltu kraštu – kad vaikai atskirtų, kuri ranka kurio
      ctx.fillStyle = `rgba(${c},0.9)`;
      ctx.beginPath(); ctx.arc(h.x, h.y, r * 0.5, 0, 7); ctx.fill();
      ctx.strokeStyle = '#fff'; ctx.lineWidth = Math.max(3, S * 0.006); ctx.stroke();
      ctx.font = `${Math.round(r * 0.8)}px "Segoe UI Emoji","Apple Color Emoji","Noto Color Emoji",sans-serif`;
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText(h.open < FIST ? '✊' : '✋', h.x, h.y);
    }
    if (h.denied && t - h.denied < 0.9) { // maisto jau 3 – palauk
      ctx.font = `${Math.round(r * 0.6)}px "Segoe UI Emoji","Apple Color Emoji",sans-serif`;
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText('⏳', h.x + r * 0.6, h.y - r * 0.6 - (t - h.denied) * r * 0.4);
    }
  }
}

// ---------- Žymekliai ----------
function drawMarkers() {
  if (!settings.markers) return;
  for (const r of markerRects) {
    ctx.fillStyle = '#000';
    roundRect(r.x - 3, r.y - 3, r.s + 6, r.s + 6, r.s * 0.18 + 3); ctx.fill();
    ctx.fillStyle = '#ff00ff';
    roundRect(r.x, r.y, r.s, r.s, r.s * 0.18); ctx.fill();
  }
}
function roundRect(x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath();
}

// ---------- Misija ----------
const mission = createMission({
  get W() { return W; }, get H() { return H; }, get S() { return S; },
  fishes, particles, makeFish, drawFish, pop, plink, sparkle, burst, rand,
  hands: () => hands.values(),
  anyHand: () => [...hands.values()].some((h) => h.visible),
  crabs: () => crabs,
  sharkIdle: () => shark.state === 'idle',
  summonBoss: () => shark.summon({ boss: true }),
  sad,
});

// ---------- Ryklys ----------
const shark = createShark({
  get W() { return W; }, get H() { return H; }, get S() { return S; },
  fishes, foods, sparkle, rand,
  hands: () => hands.values(),
  banner: (...a) => mission.banner(...a),
  maxSize: () => mission.maxSize(),
  audio: () => audio,
  // savaime atplaukia nuo 2 misijos lygio arba laisvame žaidime
  // savaime atplaukia nuo 3 lygio ir laisvame žaidime; 5 lygyje karalių kviečia misija
  allowed: () => !shielded() && (mission.phase === 'free' || (mission.phase === 'play' && mission.level >= 3)),
  calm: () => mission.phase === 'play' || mission.phase === 'free' || mission.phase === 'boss',
  prey: () => (mission.level === 4 && mission.phase === 'play' ? mission.goal[0] : null),
  onChased: (boss) => mission.sharkChased(boss),
  onWon: (boss) => mission.sharkWon(boss),
});

// ---------- Krabai ----------
const crabs = createCrabs({
  get W() { return W; }, get H() { return H; }, get S() { return S; },
  foods, rand, pop, sparkle,
  hands: () => hands.values(),
  banner: (...a) => mission.banner(...a),
  eggs: () => mission.eggs,
  level: () => mission.level,
  shielded,
  // reidai: kiekviename auginimo lygyje ir laisvame žaidime, bet ne kartu su rykliu
  raidAllowed: () => (mission.phase === 'play' || mission.phase === 'free') && shark.state === 'idle',
  onPinch: (k) => mission.pinch(k),
});

// ---------- Bonusai ----------
const bonuses = createBonuses({
  get W() { return W; }, get H() { return H; }, get S() { return S; },
  rand, sparkle, burst,
  hands: () => hands.values(),
  banner: (...a) => mission.banner(...a),
  bonusKinds: () => mission.phase === 'play' ? ['grow', 'rain', 'shield']
    : mission.phase === 'eggs' ? ['shield']
    : mission.phase === 'free' ? ['grow', 'rain', 'shield'] : [],
  apply(kind) {
    if (kind === 'grow') {
      const pool = mission.active && mission.phase === 'play' ? mission.goal : fishes.filter((f) => !f.sp.school);
      for (const f of pool) { f.sizeTarget = Math.min(mission.maxSize(), f.sizeTarget + 0.12); sparkle(f.x, f.y); }
    } else if (kind === 'rain') goldRain();
    else if (kind === 'shield') {
      shieldUntil = performance.now() / 1000 + 20;
      shark.repel(); crabs.fleeAll();
    }
  },
});
function newMission() { shieldUntil = 0; foods.length = 0; bonuses.reset(); mission.start(); shark.reset(); }

// ---------- Ciklas ----------
let lastT = performance.now() / 1000;
function frame(nowMs) {
  const t = nowMs / 1000;
  const dt = Math.min(0.05, t - lastT);
  lastT = t;
  updateHands(t);
  for (const h of hands.values()) { h.fol = h.folNext; h.folNext = 0; }
  // „Lygis įveiktas“ – žuvytės, maistas ir ryklys sustoja, kad būtų aišku, jog lygis baigtas
  const frozen = mission.paused();
  if (!frozen) for (const f of fishes) updateFish(f, dt, t);
  updateBubbles(dt, t);
  if (!frozen) updateFood(dt, t);
  mission.update(dt, t);
  if (!frozen) { shark.update(dt, t); crabs.update(dt, t); bonuses.update(dt, t); }

  ctx.drawImage(bg, 0, 0, W, H);
  drawRays(t);
  drawWeeds(t);
  mission.drawWorld(ctx, t);
  crabs.draw(ctx, t);
  const sorted = fishes.slice().sort((a, b) => a.len * a.size - b.len * b.size);
  drawFood();
  for (const f of sorted) drawFish(f);
  shark.draw(ctx, t);
  bonuses.draw(ctx, t);
  drawShield(t);
  drawBubbles();
  drawHands(t);
  drawFoodHUD(t);
  mission.drawUI(ctx, t);
  shark.drawUI(ctx);
  drawMarkers();
  if (settings.debug) drawDebug(t);
  requestAnimationFrame(frame);
}
function drawDebug(t) {
  const x0 = 0.2 * S, y0 = H * 0.5;
  ctx.fillStyle = 'rgba(0,0,0,0.5)'; ctx.fillRect(x0, y0, 380, 90);
  ctx.fillStyle = '#fff'; ctx.font = '14px monospace';
  let y = y0 + 22;
  ctx.fillText(`rankų: ${[...hands.values()].filter((h) => h.visible).length}  telefonų: ${conns.size}`, x0 + 10, y); y += 18;
  for (const [k, h] of hands) { ctx.fillText(`${k.slice(0, 14)} v=${(h.speed / S).toFixed(2)}S/s open=${(h.open ?? 0).toFixed(2)} žuv=${h.fol}`, x0 + 10, y); y += 18; }
}

// ---------- Pelė (testavimui be telefono) ----------
window.addEventListener('pointermove', (e) => {
  feedHand('pele', e.clientX / W, e.clientY / H, e.clientX / W, e.clientY / H, 2, performance.now() / 1000);
});

// ---------- Ryšys su telefonu (PeerJS / WebRTC) ----------
const conns = new Map();
const statusEl = document.getElementById('status');
const overlay = document.getElementById('overlay');
let peer = null;

function sendLayoutAll() {
  for (const c of conns.values()) if (c.open) c.send({ t: 'layout', markers: markerLayout, aspect: W / H });
}
function setStatus() {
  const n = conns.size;
  statusEl.textContent = n ? `📱 Prijungta telefonų: ${n}` : '📱 Laukiama telefono…';
  statusEl.classList.toggle('ok', n > 0);
}

function startPeer() {
  let id = localStorage.getItem('akvariumas-id');
  if (!id) {
    id = 'akvariumas-' + Math.random().toString(36).slice(2, 8);
    localStorage.setItem('akvariumas-id', id);
  }
  peer = new Peer(id, { debug: 1 });
  peer.on('open', (pid) => showQr(pid));
  peer.on('connection', (conn) => {
    conn.on('open', () => {
      conns.set(conn.peer, conn);
      setStatus();
      conn.send({ t: 'layout', markers: markerLayout, aspect: W / H });
      overlay.classList.add('hidden');
    });
    conn.on('data', (msg) => onPhoneData(conn.peer, msg));
    conn.on('close', () => { conns.delete(conn.peer); setStatus(); });
    conn.on('error', () => { conns.delete(conn.peer); setStatus(); });
  });
  peer.on('disconnected', () => setTimeout(() => peer && !peer.destroyed && peer.reconnect(), 2000));
  peer.on('error', (err) => {
    if (err.type === 'unavailable-id') {
      localStorage.removeItem('akvariumas-id');
      peer.destroy();
      startPeer();
      return;
    }
    document.getElementById('qrHint').textContent = 'Ryšio klaida: ' + err.type + '. Perkrauk puslapį.';
  });
}

function onPhoneData(from, msg) {
  if (!msg || typeof msg !== 'object') return;
  const t = performance.now() / 1000;
  if (msg.t === 'cmd' && msg.cmd === 'mission') { newMission(); return; }
  if (msg.t === 'cmd' && msg.cmd === 'shark') { shark.summon(); return; }
  if (msg.t === 'markers') { settings.markers = !!msg.show; return; } // žymeklio režime kampų nereikia
  if (msg.t === 'hello') {
    conns.get(from)?.send({ t: 'layout', markers: markerLayout, aspect: W / H });
  } else if (msg.t === 'hands' && Array.isArray(msg.hands)) {
    msg.hands.forEach((h, i) => feedHand(`${from}:${h.id ?? i}`, h.x, h.y, h.tx ?? h.x, h.ty ?? h.y, h.open ?? 2, t, !!h.cursor, h.c ?? null));
  }
}

function phoneUrl(id) {
  const u = new URL('phone.html', location.href);
  u.hash = id;
  return u.toString();
}
function showQr(id) {
  const url = phoneUrl(id);
  const qr = qrcode(0, 'M');
  qr.addData(url);
  qr.make();
  document.getElementById('qr').innerHTML = qr.createSvgTag({ cellSize: 6, margin: 2, scalable: true });
  document.getElementById('qrUrl').textContent = url;
  document.getElementById('miniQr').innerHTML = qr.createSvgTag({ cellSize: 3, margin: 2, scalable: true });
}

// ---------- Valdymas ----------
document.getElementById('startBtn').addEventListener('click', () => {
  initAudio();
  document.documentElement.requestFullscreen?.().catch(() => {});
});
document.getElementById('miniQr').addEventListener('click', () => overlay.classList.remove('hidden'));
document.getElementById('closeOverlay').addEventListener('click', () => { initAudio(); overlay.classList.add('hidden'); });
window.addEventListener('pointerdown', (e) => {
  initAudio();
  if (e.target === canvas) dropFood(e.clientX, e.clientY, hands.get('pele')?.color ?? 0, hands.get('pele'));
});
window.addEventListener('keydown', (e) => {
  initAudio();
  if (e.key === 'f') document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen();
  if (e.key === 'm') settings.markers = !settings.markers;
  if (e.key === 'h') settings.glow = !settings.glow;
  if (e.key === 'd') settings.debug = !settings.debug;
  if (e.key === 'r') for (const f of fishes) f.sizeTarget = 1;
  if (e.key === 'n') newMission(); // nauja misija
  if (e.key === 'c') crabs.spawn('raid'); // atkviesti krabą
  if (e.key === 'b') bonuses.spawn(); // bonuso burbulas
  if (e.key === 'k') shark.summon(); // iškviesti ryklį
  if (e.key === 'v') { populate(); mission.freePlay(); } // laisvas žaidimas be misijos
  if (e.key === 'q') overlay.classList.toggle('hidden');
});
let cursorTimer = 0;
window.addEventListener('mousemove', () => {
  document.body.classList.remove('nocursor');
  clearTimeout(cursorTimer);
  cursorTimer = setTimeout(() => document.body.classList.add('nocursor'), 2500);
});

window.addEventListener('resize', resize);
resize();
mission.start();
setStatus();
requestAnimationFrame(frame);
window.__akv = { hands, fishes, mission, shark, crabs, bonuses, foods }; // derinimui naršyklės konsolėje
if (typeof Peer === 'function') startPeer();
else document.getElementById('qrHint').textContent = 'Nepavyko įkelti PeerJS (reikia interneto).';
