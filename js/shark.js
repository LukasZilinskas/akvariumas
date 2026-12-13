// Ryklys: kartas nuo karto atplaukia, žuvytės slepiasi, ryklys vagia maistą.
// Vaikai jį išvaro mojuodami rankomis šalia jo (du vaikai kartu – greičiau).
// Jei per STAY s neišvejamas – išvaiko žuvytes (misijos lygis iš naujo).
// Ryklių karalius (5 lygis) didesnis ir stipresnis. Spalvos be rožinės (kalibravimo žymekliai).

const FIRST_DELAY = 15; // s nuo 2 misijos lygio pradžios (arba laisvo žaidimo)
const NEXT_DELAY = [30, 45]; // s tarp apsilankymų (dažnai – kad reikėtų ginti)
const STAY = 25; // s, per kiek reikia išvyti (kitaip išvaiko žuvytes)
const BOSS_STAY = 30;

export function createShark(w) {
  const s = {
    state: 'idle', timer: FIRST_DELAY, armed: false, count: 0,
    x: 0, y: 0, vx: 0, vy: 0, dir: 1, angle: 0, phase: 0,
    hp: 1, hurt: 0, stay: 0, target: null, chomp: 0, boss: false,
  };

  const len = () => (s.boss ? 0.42 : 0.3) * w.S;

  function summon(opts = {}) {
    if (s.state !== 'idle') return;
    s.boss = !!opts.boss;
    s.state = 'warn'; s.timer = 2.5;
    if (s.boss) w.banner('👑 Ryklių karalius atplaukia!', 'Visi kartu mojuokite šalia jo!', 3);
    else w.banner('⚠️ Ryklys artėja!', `Išvykite jį per ${STAY} s, kitaip išvaikys žuvytes!`, 3);
    dunDun();
  }

  function enter() {
    s.state = 'in'; s.stay = s.boss ? BOSS_STAY : STAY; s.hp = 1; s.hurt = 0;
    s.dir = Math.random() < 0.5 ? 1 : -1;
    s.x = s.dir > 0 ? -len() : w.W + len();
    s.y = w.rand(0.3, 0.6) * w.H;
    s.vx = s.dir * 0.15 * w.S; s.vy = 0;
  }

  function leave(chased) {
    if (chased) {
      s.state = 'flee'; s.count++;
      w.sparkle(s.x, s.y);
      whoosh();
      if (!s.boss) {
        w.banner('🦈💨 Ryklys išvytas!', 'Šaunuoliai! Žuvytės džiaugiasi ir paauga ⭐', 4);
        // atlygis: visos žuvytės (ypač mažyliai) truputį paauga
        for (const f of w.fishes) if (!f.sp.school) f.sizeTarget = Math.min(w.maxSize(), f.sizeTarget + 0.1);
      }
      w.onChased(s.boss);
    } else {
      s.state = 'bored';
    }
    const away = s.x < w.W / 2 ? -1 : 1;
    s.vx = away * (chased ? 0.9 : 0.2) * w.S; s.vy = chased ? -0.05 * w.S : 0;
  }

  // skydas (bonusas): ryklys iškart nuplaukia
  function repel() {
    if (s.state === 'in') leave(true);
    else if (s.state === 'warn') { s.state = 'idle'; s.timer = NEXT_DELAY[0]; }
  }

  function update(dt, t) {
    const L = len();
    // ryklys plaukia tik žaidimo metu (ne per ikrelius, lobį ar šventę)
    const allowed = w.allowed();
    if (s.state === 'idle') {
      if (!allowed) return;
      if (!s.armed) { s.armed = true; s.timer = FIRST_DELAY; }
      s.timer -= dt;
      if (s.timer <= 0) summon();
      return;
    }
    if (s.state === 'warn') { s.timer -= dt; if (s.timer <= 0) enter(); return; }

    s.phase += dt * (s.state === 'flee' ? 14 : 5);
    s.hurt = Math.max(0, s.hurt - dt);
    s.chomp = Math.max(0, s.chomp - dt);

    if (s.state === 'in') {
      if (!w.calm()) { leave(false); return; } // ikreliai, lobis ar šventė – ryklys netrukdo
      s.stay -= dt;
      if (s.stay <= 0) { // neišvytas: perplaukia per žuvytes ir jas išvaiko
        leave(false);
        s.vx = Math.sign(w.W / 2 - s.x || 1) * 0.5 * w.S; // per visą ekraną
        w.onWon(s.boss);
        return;
      }

      // rankos: mojavimas šalia ryklio jį „gąsdina“ ir atstumia
      let hit = false;
      for (const h of w.hands()) {
        if (!h.visible) continue;
        const d = bodyDist(h.x, h.y);
        if (d < 0.12 * w.S) {
          const waving = h.speed > 0.45 * w.S;
          const dmg = (waving ? 0.2 : 0.04) * (s.boss ? 0.55 : 1); // viena ranka ~5 s, dvi ~2,5 s; karalius ~2x ilgiau
          s.hp -= dmg * dt;
          if (waving) {
            hit = true;
            const dx = s.x - h.x, dy = s.y - h.y, dd = Math.hypot(dx, dy) || 1;
            s.vx += (dx / dd) * 1.2 * w.S * dt; s.vy += (dy / dd) * 1.2 * w.S * dt;
          }
        }
      }
      if (hit) { if (s.hurt <= 0) bonk(); s.hurt = 0.35; }
      else s.hp = Math.min(1, s.hp + 0.04 * dt); // pamažu atsigauna
      if (s.hp <= 0) { leave(true); return; }

      // tikslas: maistas (vagia!) arba žuvyčių būrys
      let tx = w.W / 2, ty = w.H / 2, best = 0.35 * w.S;
      for (const fd of w.foods) {
        const d = Math.hypot(fd.x - s.x, fd.y - s.y);
        if (d < best) { best = d; tx = fd.x; ty = fd.y; }
      }
      const prey = w.prey && w.prey(); // 4 lygyje ryklys taikosi į auksinę žuvytę
      if (best >= 0.35 * w.S && prey) { tx = prey.x; ty = prey.y; }
      else if (best >= 0.35 * w.S) {
        const fs = w.fishes.filter((f) => !f.sp.school);
        if (fs.length) { tx = fs.reduce((a, f) => a + f.x, 0) / fs.length; ty = fs.reduce((a, f) => a + f.y, 0) / fs.length; }
      }
      // ryklio burna vagia maistą
      const mx = s.x + Math.cos(s.angle) * L * 0.45, my = s.y + Math.sin(s.angle) * L * 0.45;
      for (let i = w.foods.length - 1; i >= 0; i--) {
        if (Math.hypot(w.foods[i].x - mx, w.foods[i].y - my) < L * 0.12) { w.foods.splice(i, 1); s.chomp = 0.3; }
      }
      const dx = tx - s.x, dy = ty - s.y, dd = Math.hypot(dx, dy) || 1;
      const sp = 0.13 * w.S;
      s.vx += ((dx / dd) * sp - s.vx) * Math.min(1, dt * 0.8);
      s.vy += ((dy / dd) * sp * 0.6 - s.vy) * Math.min(1, dt * 0.8);
      // laikom ekrane
      const m = 0.12 * w.W;
      if (s.x < m) s.vx += (m - s.x) * dt * 2; if (s.x > w.W - m) s.vx -= (s.x - (w.W - m)) * dt * 2;
      if (s.y < 0.2 * w.H) s.vy += 0.3 * w.S * dt; if (s.y > 0.75 * w.H) s.vy -= 0.3 * w.S * dt;
      const v = Math.hypot(s.vx, s.vy), maxV = 0.45 * w.S;
      if (v > maxV) { s.vx *= maxV / v; s.vy *= maxV / v; }
    }

    s.x += s.vx * dt; s.y += s.vy * dt;
    if (Math.abs(s.vx) > 1) s.dir = Math.sign(s.vx);
    const target = Math.atan2(s.vy, s.vx);
    let da = target - s.angle;
    while (da > Math.PI) da -= Math.PI * 2;
    while (da < -Math.PI) da += Math.PI * 2;
    s.angle += da * Math.min(1, dt * 3);

    if ((s.state === 'flee' || s.state === 'bored') && (s.x < -L * 1.2 || s.x > w.W + L * 1.2)) {
      s.state = 'idle'; s.timer = w.rand(NEXT_DELAY[0], NEXT_DELAY[1]);
    }
  }

  // atstumas nuo taško iki ryklio kūno (elipsės apytikriai)
  function bodyDist(px, py) {
    const L = len();
    const c = Math.cos(-s.angle), sn = Math.sin(-s.angle);
    const lx = (px - s.x) * c - (py - s.y) * sn, ly = (px - s.x) * sn + (py - s.y) * c;
    const k = Math.hypot(lx / (L * 0.5), ly / (L * 0.16));
    return k <= 1 ? 0 : (k - 1) * L * 0.16;
  }

  // žuvytėms: kur ryklys ir kaip toli jo bijoti
  function threat() {
    if (s.state !== 'in' && s.state !== 'bored') return null;
    return { x: s.x, y: s.y, r: 0.45 * w.S };
  }

  // ---- piešimas ----
  function draw(ctx, t) {
    if (s.state === 'warn') { // nugaros peleko šešėlis kraštuose
      ctx.fillStyle = `rgba(20,40,60,${0.3 + 0.2 * Math.sin(t * 8)})`;
      for (const x of [0.04 * w.W, 0.96 * w.W]) {
        ctx.beginPath(); ctx.moveTo(x - 0.03 * w.S, 0.5 * w.H); ctx.lineTo(x, 0.42 * w.H); ctx.lineTo(x + 0.02 * w.S, 0.5 * w.H); ctx.fill();
      }
      return;
    }
    if (s.state === 'idle') return;
    const L = len();
    ctx.save();
    ctx.translate(s.x + (s.hurt > 0 ? Math.sin(t * 60) * 0.01 * w.S : 0), s.y);
    const facingLeft = Math.cos(s.angle) < 0;
    let tilt = facingLeft ? Math.PI - s.angle : s.angle;
    while (tilt > Math.PI) tilt -= Math.PI * 2;
    while (tilt < -Math.PI) tilt += Math.PI * 2;
    tilt = Math.max(-0.4, Math.min(0.4, tilt));
    if (facingLeft) ctx.scale(-1, 1);
    ctx.rotate(tilt);
    const wig = Math.sin(s.phase) * 0.06 * L;
    const body = '#7d8fa3', dark = '#5b6b7d';
    ctx.lineWidth = Math.max(2, L * 0.012); ctx.strokeStyle = '#3f4b58';
    // uodega
    ctx.fillStyle = dark;
    ctx.beginPath();
    ctx.moveTo(-0.42 * L, 0);
    ctx.lineTo(-0.62 * L, -0.2 * L + wig); ctx.lineTo(-0.54 * L, wig * 0.5); ctx.lineTo(-0.6 * L, 0.12 * L + wig);
    ctx.closePath(); ctx.fill(); ctx.stroke();
    // nugaros pelekas
    ctx.beginPath(); ctx.moveTo(-0.1 * L, -0.13 * L); ctx.lineTo(-0.02 * L, -0.32 * L); ctx.lineTo(0.1 * L, -0.12 * L);
    ctx.closePath(); ctx.fill(); ctx.stroke();
    // kūnas
    ctx.fillStyle = body;
    ctx.beginPath();
    ctx.moveTo(0.5 * L, 0.02 * L);
    ctx.quadraticCurveTo(0.42 * L, -0.17 * L, 0, -0.16 * L);
    ctx.quadraticCurveTo(-0.3 * L, -0.12 * L, -0.45 * L, 0);
    ctx.quadraticCurveTo(-0.3 * L, 0.12 * L, 0, 0.15 * L);
    ctx.quadraticCurveTo(0.4 * L, 0.15 * L, 0.5 * L, 0.02 * L);
    ctx.fill(); ctx.stroke();
    // pilvas
    ctx.save(); ctx.clip();
    ctx.fillStyle = '#eef2f6';
    ctx.beginPath(); ctx.ellipse(0.05 * L, 0.11 * L, 0.42 * L, 0.08 * L, 0, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
    // krūtinės pelekas
    ctx.fillStyle = dark;
    ctx.beginPath(); ctx.moveTo(0.08 * L, 0.08 * L); ctx.lineTo(-0.05 * L, 0.24 * L + wig * 0.3); ctx.lineTo(-0.02 * L, 0.08 * L);
    ctx.closePath(); ctx.fill(); ctx.stroke();
    // žiaunos
    ctx.strokeStyle = 'rgba(40,50,60,0.6)';
    for (let i = 0; i < 3; i++) { ctx.beginPath(); ctx.moveTo(0.18 * L - i * 0.03 * L, -0.06 * L); ctx.lineTo(0.16 * L - i * 0.03 * L, 0.05 * L); ctx.stroke(); }
    // burna su dantukais (kramto, kai vagia maistą)
    const open = s.chomp > 0 ? Math.abs(Math.sin(s.chomp * 25)) : 0.3;
    ctx.fillStyle = '#3a1f24';
    ctx.beginPath(); ctx.moveTo(0.44 * L, 0.05 * L); ctx.quadraticCurveTo(0.33 * L, (0.07 + 0.05 * open) * L, 0.26 * L, 0.04 * L);
    ctx.quadraticCurveTo(0.35 * L, 0.05 * L, 0.44 * L, 0.05 * L); ctx.fill();
    ctx.fillStyle = '#fff';
    for (let i = 0; i < 4; i++) {
      const x = 0.42 * L - i * 0.04 * L;
      ctx.beginPath(); ctx.moveTo(x, 0.045 * L); ctx.lineTo(x - 0.012 * L, 0.07 * L); ctx.lineTo(x - 0.024 * L, 0.045 * L); ctx.fill();
    }
    // akis + antakis (piktas → išsigandęs, kai mojuojama)
    const ex = 0.33 * L, ey = -0.05 * L, er = 0.032 * L;
    ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(ex, ey, er, 0, 7); ctx.fill();
    ctx.fillStyle = '#111'; ctx.beginPath(); ctx.arc(ex + er * 0.2, ey, er * (s.hurt > 0 || s.state === 'flee' ? 0.3 : 0.55), 0, 7); ctx.fill();
    ctx.strokeStyle = '#2b3440'; ctx.lineWidth = Math.max(2, L * 0.012);
    ctx.beginPath();
    if (s.state === 'flee' || s.hurt > 0) { ctx.moveTo(ex - er, ey - er * 1.7); ctx.lineTo(ex + er, ey - er * 1.1); }
    else { ctx.moveTo(ex - er, ey - er * 1.1); ctx.lineTo(ex + er, ey - er * 1.7); }
    ctx.stroke();
    if (s.boss) { // karūna
      ctx.fillStyle = '#ffd34a'; ctx.strokeStyle = '#a87a00'; ctx.lineWidth = Math.max(2, L * 0.008);
      ctx.beginPath(); ctx.moveTo(0.12 * L, -0.15 * L); ctx.lineTo(0.12 * L, -0.25 * L); ctx.lineTo(0.17 * L, -0.19 * L);
      ctx.lineTo(0.22 * L, -0.27 * L); ctx.lineTo(0.27 * L, -0.19 * L); ctx.lineTo(0.32 * L, -0.25 * L); ctx.lineTo(0.32 * L, -0.13 * L);
      ctx.closePath(); ctx.fill(); ctx.stroke();
    }
    ctx.restore();

    // „pyktis“ – kiek dar liko išvyti
    if (s.state === 'in') {
      const bw = 0.2 * w.S, bh = 0.022 * w.S, bx = s.x - bw / 2, by = s.y - 0.24 * w.S;
      ctx.fillStyle = 'rgba(0,0,0,0.35)'; rr(ctx, bx - 3, by - 3, bw + 6, bh + 6, bh); ctx.fill();
      ctx.fillStyle = s.hp > 0.5 ? '#ff7a1a' : s.hp > 0.25 ? '#ffc61a' : '#2fbf71';
      rr(ctx, bx, by, Math.max(bh, bw * s.hp), bh, bh / 2); ctx.fill();
      ctx.font = `${Math.round(bh * 1.6)}px "Segoe UI Emoji","Apple Color Emoji",sans-serif`;
      ctx.textAlign = 'right'; ctx.textBaseline = 'middle';
      ctx.fillText(s.boss ? '👑' : '🦈', bx - 8, by + bh / 2);
      // laikmatis: kiek liko laiko išvyti
      const left = Math.ceil(Math.max(0, s.stay));
      ctx.textAlign = 'left';
      ctx.font = `bold ${Math.round(bh * 1.7)}px system-ui, "Segoe UI Emoji", sans-serif`;
      ctx.lineWidth = 0.006 * w.S; ctx.strokeStyle = 'rgba(10,30,50,0.8)';
      ctx.fillStyle = left <= 8 ? `rgb(255,${Math.round(90 + 80 * Math.sin(t * 10))},60)` : '#fff';
      ctx.strokeText(`⏱ ${left}`, bx + bw + 10, by + bh / 2); ctx.fillText(`⏱ ${left}`, bx + bw + 10, by + bh / 2);
    }
  }

  // skaitiklis po misijos skydeliu
  function drawUI(ctx) {
    if (!s.count) return;
    ctx.font = `bold ${Math.round(0.028 * w.S)}px system-ui, "Segoe UI Emoji", sans-serif`;
    ctx.textAlign = 'center'; ctx.textBaseline = 'top';
    ctx.lineWidth = 0.006 * w.S; ctx.strokeStyle = 'rgba(10,50,90,0.7)'; ctx.fillStyle = '#fff';
    const txt = `🦈 išvyta: ${s.count}`;
    ctx.strokeText(txt, w.W / 2, 0.165 * w.S); ctx.fillText(txt, w.W / 2, 0.165 * w.S);
  }

  function rr(ctx, x, y, w2, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y); ctx.arcTo(x + w2, y, x + w2, y + h, r); ctx.arcTo(x + w2, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w2, y, r); ctx.closePath();
  }

  // ---- garsai ----
  function tone(freq, start, dur, type = 'sawtooth', vol = 0.12) {
    const a = w.audio();
    if (!a) return;
    const t = a.currentTime + start;
    const o = a.createOscillator(), g = a.createGain();
    o.type = type; o.frequency.value = freq;
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + 0.03);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g).connect(a.destination); o.start(t); o.stop(t + dur + 0.05);
  }
  function dunDun() { for (let i = 0; i < 4; i++) { tone(98, i * 0.55, 0.3); tone(104, i * 0.55 + 0.27, 0.25); } }
  function bonk() { tone(160, 0, 0.12, 'square', 0.08); }
  function whoosh() { for (let i = 0; i < 6; i++) tone(300 + i * 120, i * 0.04, 0.12, 'triangle', 0.08); }

  function reset() { Object.assign(s, { state: 'idle', armed: false, timer: FIRST_DELAY, boss: false }); }

  return Object.assign(s, { update, draw, drawUI, summon, threat, reset, repel });
}
