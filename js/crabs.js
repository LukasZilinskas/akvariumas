// Krabai: ateina smėliu iš šonų. Vaikai juos išvaro mojuodami ranka šalia.
//  'egg'  – 2 lygyje vagia ikrelius ir neša už ekrano;
//  'raid' – kituose lygiuose ateina kas ~30 s, ėda ant dugno nukritusį maistą, o jei per
//           RAID_STAY s neišvejamas – įgnybia žuvytę (ji sumažėja).
// Spalvos be rožinės (kalibravimo žymekliai).

const RAID_FIRST = 15; // s nuo lygio pradžios
const RAID_NEXT = [22, 32]; // s tarp reidų
const RAID_STAY = 14; // s, per kiek reikia išvyti

export function createCrabs(w) {
  const c = { list: [], timer: RAID_FIRST, armed: false, count: 0 };

  function spawn(mode, side) {
    if (w.shielded()) return false;
    side = side ?? (Math.random() < 0.5 ? -1 : 1);
    c.list.push({
      mode, side, x: side < 0 ? -0.06 * w.S : w.W + 0.06 * w.S, y: w.H * 0.895,
      state: 'walk', hp: 1, egg: null, hurt: 0, ph: Math.random() * 6,
      stay: RAID_STAY, tx: w.rand(0.3, 0.7) * w.W, snap: 0,
    });
    clack();
    return true;
  }

  function chase(k, byKids) {
    if (k.state === 'flee') return;
    k.state = 'flee';
    if (k.egg) { k.egg.carrier = null; k.egg = null; }
    if (byKids) {
      c.count++;
      w.banner('🦀 Krabas išvytas!', '', 1.6);
      w.sparkle(k.x, k.y - 0.03 * w.S);
    }
  }
  function fleeAll() { for (const k of c.list) chase(k, false); }
  function clear() { c.list.length = 0; c.armed = false; }
  const busy = () => c.list.some((k) => k.mode === 'raid' && (k.state === 'walk' || k.state === 'pinch'));

  function update(dt, t) {
    const S = w.S;
    // reidų tvarkaraštis
    if (w.raidAllowed() && !w.shielded()) {
      if (!c.armed) { c.armed = true; c.timer = RAID_FIRST; }
      if (!busy()) {
        c.timer -= dt;
        if (c.timer <= 0) {
          spawn('raid');
          if (w.level() >= 3 && Math.random() < 0.4) spawn('raid'); // kartais du iš karto (2 vaikams po vieną)
          c.timer = w.rand(RAID_NEXT[0], RAID_NEXT[1]);
        }
      }
    } else if (!w.raidAllowed()) {
      c.armed = false;
    }
    if (w.shielded()) fleeAll();

    for (const k of c.list) {
      k.ph += dt * 10; k.hurt = Math.max(0, k.hurt - dt); k.snap = Math.max(0, k.snap - dt);
      // vaikų rankos: mojavimas šalia krabo jį išvaro
      if (k.state === 'walk' || k.state === 'carry' || k.state === 'pinch') {
        for (const h of w.hands()) {
          if (!h.visible) continue;
          const d = Math.hypot(h.x - k.x, h.y - k.y);
          if (d < 0.13 * S) {
            const waving = h.speed > 0.4 * S;
            k.hp -= (waving ? 0.6 : 0.12) * dt;
            if (waving) {
              if (k.hurt <= 0) w.pop(0.4);
              k.hurt = 0.3;
              k.x += Math.sign(k.x - h.x || k.side) * 0.15 * S * dt;
            }
          }
        }
        if (k.hp <= 0) chase(k, true);
      }

      if (k.mode === 'egg') updateEggCrab(k, dt);
      else updateRaidCrab(k, dt);

      if (k.state === 'carry' || k.state === 'home') k.x += k.side * 0.12 * S * dt;
      else if (k.state === 'flee') k.x += k.side * 0.45 * S * dt;
      if (k.egg) { k.egg.x = k.x; k.egg.y = k.y - 0.04 * S; }
      if (k.state !== 'walk' && (k.x < -0.1 * S || k.x > w.W + 0.1 * S)) {
        if (k.egg) { k.egg.lost = true; k.egg.carrier = null; w.banner('😢 Krabas nusinešė ikrelį', 'Saugok likusius!', 2); }
        k.gone = true;
      }
    }
    c.list = c.list.filter((k) => !k.gone);
  }

  function updateEggCrab(k, dt) {
    if (k.state !== 'walk') return;
    const S = w.S;
    const free = w.eggs().filter((e) => !e.lost && !e.carrier);
    if (!free.length) { k.state = 'home'; return; }
    const e = free.reduce((a, b) => (Math.abs(b.hx - k.x) < Math.abs(a.hx - k.x) ? b : a));
    const dx = e.hx - k.x;
    k.x += Math.sign(dx) * Math.min(Math.abs(dx), 0.12 * S * dt);
    if (Math.abs(dx) < 0.02 * S && Math.abs(e.y - e.hy) < 0.02 * S) { k.egg = e; e.carrier = k; k.state = 'carry'; clack(); }
  }

  function updateRaidCrab(k, dt) {
    const S = w.S;
    if (k.state === 'walk') {
      // maistas ant dugno – krabas jį suėda
      let tx = k.tx, best = 0.3 * S, food = null;
      for (const fd of w.foods) {
        if (fd.y < w.H * 0.8) continue;
        const d = Math.abs(fd.x - k.x);
        if (d < best) { best = d; food = fd; tx = fd.x; }
      }
      const dx = tx - k.x;
      k.x += Math.sign(dx) * Math.min(Math.abs(dx), 0.1 * S * dt);
      if (food && Math.abs(food.x - k.x) < 0.03 * S) {
        w.foods.splice(w.foods.indexOf(food), 1);
        k.snap = 0.3; w.pop(0.5);
      }
      if (!food && Math.abs(dx) < 0.01 * S) k.tx = Math.max(0.15 * w.W, Math.min(0.85 * w.W, k.tx + w.rand(-0.2, 0.2) * w.W));
      if (k.x > 0 && k.x < w.W) k.stay -= dt;
      if (k.stay <= 0) { k.state = 'pinch'; k.snap = 1; k.pinchT = 1; w.onPinch(k); }
    } else if (k.state === 'pinch') {
      k.pinchT -= dt;
      if (k.pinchT <= 0) k.state = 'home';
    }
  }

  // ---- piešimas ----
  function draw(ctx, t) { for (const k of c.list) drawCrab(ctx, k, t); }

  function drawCrab(ctx, k, t) {
    const s = 0.075 * w.S;
    ctx.save();
    ctx.translate(k.x + (k.hurt > 0 ? Math.sin(t * 60) * 3 : 0), k.y);
    ctx.strokeStyle = '#b83a1e'; ctx.lineWidth = Math.max(2, s * 0.06); ctx.lineCap = 'round';
    for (let i = 0; i < 3; i++) for (const sd of [-1, 1]) { // kojos
      const q = Math.sin(k.ph + i + (sd > 0 ? 1.5 : 0)) * 0.08 * s;
      ctx.beginPath(); ctx.moveTo(sd * s * 0.3, s * 0.05); ctx.lineTo(sd * s * (0.55 + i * 0.08), s * 0.2 + q); ctx.stroke();
    }
    // žnyplės (pakeltos, kai neša ikrelį; spragsi, kai ėda ar gnybia)
    const up = k.egg ? -0.25 : k.state === 'pinch' ? -0.2 : 0;
    const open = k.snap > 0 ? Math.abs(Math.sin(k.snap * 30)) * 0.08 : 0.04;
    for (const sd of [-1, 1]) {
      ctx.beginPath(); ctx.moveTo(sd * s * 0.35, -s * 0.05); ctx.lineTo(sd * s * 0.55, (-0.25 + up) * s); ctx.stroke();
      ctx.fillStyle = '#ff5a36';
      ctx.beginPath(); ctx.ellipse(sd * s * 0.58, (-0.32 + up) * s, s * 0.13, s * 0.09, sd * 0.5, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#0b3f6b'; // žnyplių tarpelis
      ctx.beginPath(); ctx.moveTo(sd * s * 0.6, (-0.32 + up) * s);
      ctx.lineTo(sd * s * 0.75, (-0.32 + up - open - 0.02) * s); ctx.lineTo(sd * s * 0.75, (-0.32 + up + open + 0.02) * s); ctx.fill();
    }
    // kūnas
    ctx.fillStyle = '#ff5a36';
    ctx.beginPath(); ctx.ellipse(0, 0, s * 0.42, s * 0.25, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.25)';
    ctx.beginPath(); ctx.ellipse(-s * 0.1, -s * 0.08, s * 0.2, s * 0.08, 0, 0, Math.PI * 2); ctx.fill();
    // akys ant kotelių
    for (const sd of [-1, 1]) {
      ctx.beginPath(); ctx.moveTo(sd * s * 0.12, -s * 0.2); ctx.lineTo(sd * s * 0.15, -s * 0.38); ctx.stroke();
      ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(sd * s * 0.15, -s * 0.42, s * 0.07, 0, 7); ctx.fill();
      ctx.fillStyle = '#111'; ctx.beginPath(); ctx.arc(sd * s * 0.15 + k.side * -s * 0.02, -s * 0.42, s * (k.state === 'flee' ? 0.02 : 0.035), 0, 7); ctx.fill();
    }
    ctx.restore();
    if (k.state === 'flee' || k.state === 'home') return;
    // kiek liko išvyti + laikmatis (reidui)
    const bw = 0.09 * w.S, bh = 0.013 * w.S, by = k.y - s * 0.8;
    ctx.fillStyle = 'rgba(0,0,0,0.35)'; rr(ctx, k.x - bw / 2 - 2, by - 2, bw + 4, bh + 4, bh); ctx.fill();
    ctx.fillStyle = k.hp > 0.5 ? '#ff7a1a' : '#2fbf71';
    rr(ctx, k.x - bw / 2, by, Math.max(bh, bw * k.hp), bh, bh / 2); ctx.fill();
    if (k.mode === 'raid' && k.state === 'walk') {
      const left = Math.max(0, k.stay) / RAID_STAY, r = 0.022 * w.S, cx = k.x + bw / 2 + r * 1.6, cy = by + bh / 2;
      ctx.fillStyle = 'rgba(0,0,0,0.35)'; ctx.beginPath(); ctx.arc(cx, cy, r + 3, 0, 7); ctx.fill();
      ctx.fillStyle = left > 0.35 ? '#ffe14d' : `rgba(255,70,50,${0.6 + 0.4 * Math.sin(t * 12)})`;
      ctx.beginPath(); ctx.moveTo(cx, cy); ctx.arc(cx, cy, r, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * left); ctx.closePath(); ctx.fill();
    }
  }

  function rr(ctx, x, y, w2, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y); ctx.arcTo(x + w2, y, x + w2, y + h, r); ctx.arcTo(x + w2, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w2, y, r); ctx.closePath();
  }
  function clack() { w.pop(0.35); setTimeout(() => w.pop(0.35), 90); }

  return Object.assign(c, { spawn, update, draw, fleeAll, clear, chase, RAID_STAY });
}
