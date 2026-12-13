// Paleidimas: node test/calib.test.mjs
// Sintetinis kadras: TV ekranas perspektyvoje + 4 purpuriniai žymekliai + trukdžiai.
import { solveHomography, applyH, detectMarkers, orderQuad, isMarkerPixel, createHandTracker, zoneMap, learnZone } from '../js/calib.js';
import assert from 'node:assert/strict';

let fails = 0;
function test(name, fn) {
  try { fn(); console.log('OK  ', name); } catch (e) { fails++; console.log('FAIL', name, '\n     ', e.message); }
}
const close = (a, b, eps, msg) => assert.ok(Math.abs(a - b) < eps, `${msg}: ${a} != ${b}`);

test('homografija: 4 taškai atvaizduojami tiksliai', () => {
  const src = [[10, 20], [300, 40], [280, 220], [30, 200]];
  const dst = [[0, 0], [1, 0], [1, 1], [0, 1]];
  const h = solveHomography(src, dst);
  src.forEach((p, i) => {
    const [u, v] = applyH(h, ...p);
    close(u, dst[i][0], 1e-9, 'u'); close(v, dst[i][1], 1e-9, 'v');
  });
});

test('orderQuad: TL, TR, BR, BL nepriklausomai nuo pradinės tvarkos', () => {
  const q = orderQuad([[300, 210], [20, 30], [25, 200], [310, 25]]);
  assert.deepEqual(q, [[20, 30], [310, 25], [300, 210], [25, 200]]);
});

test('spalvos: purpurinė taip, oda/mėlyna/balta ne', () => {
  assert.ok(isMarkerPixel(230, 40, 220));
  assert.ok(isMarkerPixel(200, 70, 190)); // kamera „nuplauna“ spalvą
  assert.ok(!isMarkerPixel(220, 170, 140)); // oda
  assert.ok(!isMarkerPixel(30, 120, 220)); // vanduo
  assert.ok(!isMarkerPixel(250, 250, 250)); // balta
  assert.ok(!isMarkerPixel(220, 60, 50)); // raudona (pvz., žuvytė)
});

// Piešiam kadrą: TV normalizuotos koord. -> kameros pikseliai per „tikrąją“ homografiją.
function renderFrame(W, H, tvToCam, markers, markerSize, extras = []) {
  const data = new Uint8ClampedArray(W * H * 4);
  const camToTv = solveHomography(
    [[0, 0], [1, 0], [1, 1], [0, 1]].map((p) => applyH(tvToCam, ...p)),
    [[0, 0], [1, 0], [1, 1], [0, 1]]
  );
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const p = (y * W + x) * 4;
    const [u, v] = applyH(camToTv, x + 0.5, y + 0.5);
    let c = [90, 80, 70]; // kambarys
    if (u >= 0 && u <= 1 && v >= 0 && v <= 1) {
      c = [20, 90 + 60 * v, 170]; // vanduo
      for (const [mu, mv] of markers) {
        if (Math.abs(u - mu) < markerSize.w / 2 && Math.abs(v - mv) < markerSize.h / 2) c = [225, 55, 215];
      }
    }
    for (const e of extras) if (Math.hypot(x - e.x, y - e.y) < e.r) c = e.c;
    data[p] = c[0]; data[p + 1] = c[1]; data[p + 2] = c[2]; data[p + 3] = 255;
  }
  return data;
}

const markersTv = [[0.06, 0.1], [0.94, 0.1], [0.94, 0.9], [0.06, 0.9]];
const size = { w: 0.06, h: 0.1 };

test('aptikimas: pasuktas ir perspektyvoje esantis ekranas', () => {
  const W = 320, H = 240;
  const camCorners = [[52, 40], [270, 58], [262, 200], [60, 190]];
  const tvToCam = solveHomography([[0, 0], [1, 0], [1, 1], [0, 1]], camCorners);
  const data = renderFrame(W, H, tvToCam, markersTv, size, [{ x: 160, y: 130, r: 22, c: [220, 170, 140] }]);
  const { quad } = detectMarkers(data, W, H);
  assert.ok(quad, 'žymekliai nerasti');
  const hCamTv = solveHomography(quad, markersTv);
  // Tikrinam kelis ekrano taškus: kameros taškas -> TV turi sutapti su tikruoju.
  for (const [u, v] of [[0.5, 0.5], [0.2, 0.3], [0.8, 0.7], [0, 0], [1, 1]]) {
    const [cx, cy] = applyH(tvToCam, u, v);
    const [ru, rv] = applyH(hCamTv, cx, cy);
    close(ru, u, 0.03, `u@${u},${v}`); close(rv, v, 0.03, `v@${u},${v}`);
  }
});

test('aptikimas: vienas žymeklis uždengtas -> null (laikoma paskutinė kalibracija)', () => {
  const W = 320, H = 240;
  const tvToCam = solveHomography([[0, 0], [1, 0], [1, 1], [0, 1]], [[40, 30], [280, 30], [280, 210], [40, 210]]);
  const [mx, my] = applyH(tvToCam, ...markersTv[1]);
  const data = renderFrame(W, H, tvToCam, markersTv, size, [{ x: mx, y: my, r: 20, c: [220, 170, 140] }]);
  const { quad } = detectMarkers(data, W, H);
  assert.equal(quad, null);
});

test('aptikimas: purpurinis triukšmas (mažas taškelis) neišmuša keturkampio', () => {
  const W = 320, H = 240;
  const tvToCam = solveHomography([[0, 0], [1, 0], [1, 1], [0, 1]], [[40, 30], [280, 30], [280, 210], [40, 210]]);
  const data = renderFrame(W, H, tvToCam, markersTv, size, [{ x: 150, y: 120, r: 2.5, c: [230, 40, 220] }]);
  const { quad } = detectMarkers(data, W, H);
  assert.ok(quad);
  const [x0, y0] = applyH(tvToCam, ...markersTv[0]);
  close(quad[0][0], x0, 1.5, 'TL x'); close(quad[0][1], y0, 1.5, 'TL y');
});

test('rankų ID: tvarkai susikeitus ID lieka su ta pačia ranka', () => {
  const tr = createHandTracker();
  const a = tr([[0.2, 0.5], [0.8, 0.5]], 0);
  const b = tr([[0.79, 0.52], [0.21, 0.49]], 33); // MediaPipe grąžino atvirkščia tvarka
  assert.deepEqual(b, [a[1], a[0]]);
});

test('rankų ID: nauja ranka gauna naują ID, dingusi pamirštama po ttl', () => {
  const tr = createHandTracker({ ttl: 500 });
  const [a] = tr([[0.2, 0.5]], 0);
  const [b1, b2] = tr([[0.2, 0.5], [0.7, 0.3]], 33);
  assert.equal(b1, a); assert.notEqual(b2, a);
  const [c] = tr([[0.2, 0.5]], 1000); // po ilgos pertraukos – nauja ranka
  assert.notEqual(c, a);
});

test('rankų ID: dvi rankos negauna to paties ID', () => {
  const tr = createHandTracker();
  tr([[0.5, 0.5]], 0);
  const ids = tr([[0.5, 0.5], [0.52, 0.5]], 33);
  assert.notEqual(ids[0], ids[1]);
});

test('žymeklio zona: kampai ir veidrodis', () => {
  const z = { x0: 0.2, y0: 0.1, x1: 0.8, y1: 0.7 };
  assert.deepEqual(zoneMap([0.2, 0.1], z, false), [0, 0]);
  assert.deepEqual(zoneMap([0.8, 0.7], z, false), [1, 1]);
  // veidrodis: kadro kairė = TV dešinė
  const [u, v] = zoneMap([0.2, 0.4], z, true);
  close(u, 1, 1e-9, 'u'); close(v, 0.5, 1e-9, 'v');
  // už zonos ribų – apkerpama, kad žymeklis liktų prie krašto
  assert.deepEqual(zoneMap([0, 1], z, false), [-0.05, 1.05]);
});

test('zonos mokymasis: atmeta pavienius šuolius, prideda paraštę', () => {
  const pts = [];
  for (let i = 0; i < 100; i++) pts.push([0.4 + 0.2 * (i / 99), 0.3 + 0.3 * ((i * 7) % 100) / 99]);
  pts.push([0.98, 0.02]); // klaidingas taškas
  const z = learnZone(pts);
  assert.ok(z.x1 < 0.7 && z.x0 > 0.35, JSON.stringify(z));
  assert.ok(z.y0 < 0.3 && z.y1 > 0.6, JSON.stringify(z));
  assert.equal(learnZone(pts.slice(0, 5)), null);
});

test('zonos mokymasis: per mažas judesys -> zona ne mažesnė už 0.25', () => {
  const pts = Array.from({ length: 30 }, (_, i) => [0.5 + (i % 3) * 0.01, 0.5]);
  const z = learnZone(pts);
  close(z.x1 - z.x0, 0.25, 1e-6, 'plotis'); close(z.y1 - z.y0, 0.25, 1e-6, 'aukštis');
});

console.log(fails ? `\n${fails} nepavyko` : '\nVisi testai praėjo');
process.exit(fails ? 1 : 0);
