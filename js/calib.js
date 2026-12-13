// Kalibravimas: žymeklių paieška kameros kadre ir homografija (kamera -> TV ekranas).
// Grynos funkcijos, be DOM: tas pats kodas veikia naršyklėje ir node testuose.

// 4 taškų poros -> 3x3 homografija (masyvas iš 9, h[8] = 1). null, jei taškai išsigimę.
export function solveHomography(src, dst) {
  const A = [];
  for (let i = 0; i < 4; i++) {
    const [x, y] = src[i];
    const [u, v] = dst[i];
    A.push([x, y, 1, 0, 0, 0, -u * x, -u * y, u]);
    A.push([0, 0, 0, x, y, 1, -v * x, -v * y, v]);
  }
  const n = 8;
  for (let c = 0; c < n; c++) {
    let p = c;
    for (let r = c + 1; r < n; r++) if (Math.abs(A[r][c]) > Math.abs(A[p][c])) p = r;
    if (Math.abs(A[p][c]) < 1e-10) return null;
    [A[c], A[p]] = [A[p], A[c]];
    for (let r = 0; r < n; r++) {
      if (r === c) continue;
      const f = A[r][c] / A[c][c];
      if (f === 0) continue;
      for (let k = c; k <= n; k++) A[r][k] -= f * A[c][k];
    }
  }
  const h = A.map((row, i) => row[n] / row[i]);
  h.push(1);
  return h;
}

export function applyH(h, x, y) {
  const w = h[6] * x + h[7] * y + h[8];
  return [(h[0] * x + h[1] * y + h[2]) / w, (h[3] * x + h[4] * y + h[5]) / w];
}

// Žymeklio spalva TV ekrane – ryški purpurinė (#ff00ff). Kamera ją mato rausvą/violetinę,
// todėl tikrinam ne tikslią spalvą, o „R ir B daug, G mažai“. sens: 0 (griežta) .. 1 (laisva).
export function isMarkerPixel(r, g, b, sens = 0.5) {
  const minRB = r < b ? r : b;
  const gMax = 0.5 + 0.25 * sens; // G turi būti gerokai mažesnis už R ir B
  const minLevel = 110 - 50 * sens; // ryškumo slenkstis
  return minRB > minLevel && g < gMax * minRB && r - g > 55 - 25 * sens && b > 0.55 * r;
}

// Taškų rikiavimas: viršus-kairė, viršus-dešinė, apačia-dešinė, apačia-kairė (vaizdo koordinatėse, y žemyn).
export function orderQuad(pts) {
  const cx = pts.reduce((s, p) => s + p[0], 0) / pts.length;
  const cy = pts.reduce((s, p) => s + p[1], 0) / pts.length;
  const sorted = pts.slice().sort((a, b) => Math.atan2(a[1] - cy, a[0] - cx) - Math.atan2(b[1] - cy, b[0] - cx));
  let start = 0;
  for (let i = 1; i < 4; i++) if (sorted[i][0] + sorted[i][1] < sorted[start][0] + sorted[start][1]) start = i;
  return [0, 1, 2, 3].map((k) => sorted[(start + k) % 4]);
}

export function quadArea(q) {
  let a = 0;
  for (let i = 0; i < 4; i++) {
    const [x1, y1] = q[i];
    const [x2, y2] = q[(i + 1) % 4];
    a += x1 * y2 - x2 * y1;
  }
  return a / 2; // teigiamas = pagal laikrodžio rodyklę ekrano koordinatėse
}

export function isConvex(q) {
  let sign = 0;
  for (let i = 0; i < 4; i++) {
    const [ax, ay] = q[i];
    const [bx, by] = q[(i + 1) % 4];
    const [cx, cy] = q[(i + 2) % 4];
    const cr = (bx - ax) * (cy - by) - (by - ay) * (cx - bx);
    const s = Math.sign(cr);
    if (s === 0) return false;
    if (sign === 0) sign = s;
    else if (s !== sign) return false;
  }
  return true;
}

// Žymeklių paieška RGBA buferyje (w x h). Grąžina { quad, blobs } – quad = 4 centrai pikseliais
// (TL, TR, BR, BL) arba null. mask (Uint8Array) galima perduoti, kad būtų galima ją nupiešti.
export function detectMarkers(data, w, h, opts = {}) {
  const sens = opts.sens ?? 0.5;
  const mask = opts.mask && opts.mask.length === w * h ? opts.mask : new Uint8Array(w * h);
  for (let i = 0, p = 0; i < w * h; i++, p += 4) mask[i] = isMarkerPixel(data[p], data[p + 1], data[p + 2], sens) ? 1 : 0;

  // Jungiųjų sričių žymėjimas (4 kaimynai), iteratyvus steko būdu.
  const labels = new Int32Array(w * h);
  const stack = new Int32Array(w * h);
  const blobs = [];
  let next = 1;
  for (let i = 0; i < w * h; i++) {
    if (!mask[i] || labels[i]) continue;
    let sp = 0;
    stack[sp++] = i;
    labels[i] = next;
    let n = 0, sx = 0, sy = 0, minX = w, minY = h, maxX = 0, maxY = 0;
    while (sp) {
      const j = stack[--sp];
      const x = j % w, y = (j - x) / w;
      n++; sx += x; sy += y;
      if (x < minX) minX = x; if (x > maxX) maxX = x;
      if (y < minY) minY = y; if (y > maxY) maxY = y;
      if (x > 0 && mask[j - 1] && !labels[j - 1]) { labels[j - 1] = next; stack[sp++] = j - 1; }
      if (x < w - 1 && mask[j + 1] && !labels[j + 1]) { labels[j + 1] = next; stack[sp++] = j + 1; }
      if (y > 0 && mask[j - w] && !labels[j - w]) { labels[j - w] = next; stack[sp++] = j - w; }
      if (y < h - 1 && mask[j + w] && !labels[j + w]) { labels[j + w] = next; stack[sp++] = j + w; }
    }
    next++;
    const bw = maxX - minX + 1, bh = maxY - minY + 1;
    const fill = n / (bw * bh);
    const aspect = bw / bh;
    if (n >= (opts.minArea ?? 4) && fill > 0.35 && aspect > 0.33 && aspect < 3) {
      blobs.push({ n, x: sx / n + 0.5, y: sy / n + 0.5, bw, bh });
    }
  }
  blobs.sort((a, b) => b.n - a.n);
  if (blobs.length < 4) return { quad: null, blobs };

  // Iš didžiausių kandidatų renkam 4 panašaus dydžio, sudarančius iškilą keturkampį.
  const cand = blobs.slice(0, 6);
  let best = null;
  const k = cand.length;
  for (let a = 0; a < k; a++) for (let b = a + 1; b < k; b++) for (let c = b + 1; c < k; c++) for (let d = c + 1; d < k; d++) {
    const set = [cand[a], cand[b], cand[c], cand[d]];
    const sizes = set.map((s) => s.n);
    const ratio = Math.min(...sizes) / Math.max(...sizes);
    if (ratio < 0.15) continue;
    const q = orderQuad(set.map((s) => [s.x, s.y]));
    if (!isConvex(q)) continue;
    const area = Math.abs(quadArea(q));
    if (area < 0.02 * w * h) continue;
    const score = ratio * Math.sqrt(area) * set.reduce((s, x) => s + x.n, 0);
    if (!best || score > best.score) best = { score, q };
  }
  return { quad: best ? best.q : null, blobs };
}

// Pastovūs rankų ID tarp kadrų. MediaPipe rankų tvarka kadre gali susikeisti, o TV turi žinoti,
// kad tai ta pati ranka (kitaip „šuolis“ atrodytų kaip greitas mostas ir išgąsdintų žuvytes).
// Godus artimiausio kaimyno priskyrimas: points = [[x,y], ...] (normalizuotos koord.), grąžina ID masyvą.
export function createHandTracker({ maxJump = 0.25, ttl = 500 } = {}) {
  let tracks = [];
  let nextId = 1;
  return function assign(points, now) {
    tracks = tracks.filter((t) => now - t.last < ttl);
    const pairs = [];
    points.forEach((p, i) => tracks.forEach((t, j) => pairs.push([Math.hypot(p[0] - t.p[0], p[1] - t.p[1]), i, j])));
    pairs.sort((a, b) => a[0] - b[0]);
    const ids = new Array(points.length).fill(0);
    const usedT = new Set();
    for (const [d, i, j] of pairs) {
      if (d > maxJump || ids[i] || usedT.has(j)) continue;
      ids[i] = tracks[j].id;
      usedT.add(j);
      tracks[j].p = points[i];
      tracks[j].last = now;
    }
    points.forEach((p, i) => {
      if (ids[i]) return;
      const t = { id: nextId++, p, last: now };
      tracks.push(t);
      ids[i] = t.id;
    });
    return ids;
  };
}

// ---- Žymeklio režimas: kamera žiūri į vaikus, o ne į TV ----
// Zona = kameros kadro stačiakampis (normalizuotos koord.), kuris ištempiamas į visą TV ekraną.
// mirror = true, kai kamera stovi prie TV ir žiūri į vaikus (vaiko „dešinė“ kadre yra kairėje).
export const DEFAULT_ZONE = { x0: 0.15, y0: 0.1, x1: 0.85, y1: 0.75 };

export function zoneMap([x, y], zone = DEFAULT_ZONE, mirror = true) {
  let u = (x - zone.x0) / (zone.x1 - zone.x0);
  const v = (y - zone.y0) / (zone.y1 - zone.y0);
  if (mirror) u = 1 - u;
  const c = (a) => Math.max(-0.05, Math.min(1.05, a));
  return [c(u), c(v)];
}

// Zona iš taškų, kur vaikas mojavo: 5–95 procentiliai (atmeta atsitiktinius šuolius) + 8 % paraštė.
// Per maža zona padidinama iki 0.25, kad žymeklis nešokinėtų nuo mažiausio judesio.
export function learnZone(points) {
  if (points.length < 15) return null;
  const q = (arr, p) => { const s = arr.slice().sort((a, b) => a - b); return s[Math.min(s.length - 1, Math.max(0, Math.round(p * (s.length - 1))))]; };
  const xs = points.map((p) => p[0]), ys = points.map((p) => p[1]);
  let x0 = q(xs, 0.05), x1 = q(xs, 0.95), y0 = q(ys, 0.05), y1 = q(ys, 0.95);
  const grow = (a, b) => {
    const pad = (b - a) * 0.08;
    a -= pad; b += pad;
    if (b - a < 0.25) { const m = (a + b) / 2; a = m - 0.125; b = m + 0.125; }
    return [Math.max(0, a), Math.min(1, b)];
  };
  [x0, x1] = grow(x0, x1);
  [y0, y1] = grow(y0, y1);
  return { x0, y0, x1, y1 };
}

// Rankos atvirumas iš MediaPipe 21 taško: ~1 = kumštis, ~2+ = išskėsti pirštai.
export function handOpenness(lm) {
  const d = (a, b) => Math.hypot(lm[a].x - lm[b].x, lm[a].y - lm[b].y);
  const palm = d(0, 9) || 1e-6;
  return (d(0, 8) + d(0, 12) + d(0, 16) + d(0, 20)) / 4 / palm;
}
