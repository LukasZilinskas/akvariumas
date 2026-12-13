// Misija: prasideda nuo vienos mažylės ir kiekvienas užaugimas atveria kažką naujo.
//  1. Išmaitink mažylę  -> ji padeda ikrelių, iš jų išsirita 3 mažyliai
//  2. Užaugink 3 mažylius -> atsidaro lobio skrynia, iš jos išplaukia auksinė žuvytė
//  3. Užaugink auksinę (drovi!) -> vaivorykštė, žuvyčių šokis, fejerverkai -> laisvas žaidimas
// Rožinės/violetinės spalvos čia nenaudojamos: kamera jas palaikytų kalibravimo žymekliais.

export const BABY = 0.45; // naujagimio dydis
export const GROWN = 1.3; // „užaugo“
// Kiek paauga nuo vieno kąsnio. Vienas gestas = 1 kąsnelis:
// 1 lygis ~17 kąsnių, 2 lygis ~21 kiekvienam iš 3 mažylių, 3 lygis ~24 (iš viso ~100 gestų, 2 vaikams ~5 min)
const BITE = { 1: 0.05, 2: 0.04, 3: 0.035 };

export function createMission(w) {
  const m = {
    active: true, done: false, level: 0, phase: 'play', timer: 0,
    goal: [], eggs: [], chest: null, msg: null, party: 0, stars: 0, lastHand: 0, dance: 0,
  };

  function banner(text, sub = '', dur = 4) { m.msg = { text, sub, t0: performance.now() / 1000, dur }; }

  function start() {
    w.fishes.length = 0;
    for (let i = 0; i < 12; i++) {
      const n = w.makeFish('neon');
      n.x = w.W * 0.3 + w.rand(-40, 40); n.y = w.H * 0.4 + w.rand(-30, 30);
      w.fishes.push(n);
    }
    const baby = w.makeFish('clown', { size: BABY, x: w.W * 0.5, y: w.H * 0.45 });
    w.fishes.push(baby);
    Object.assign(m, { active: true, done: false, level: 1, phase: 'play', goal: [baby], eggs: [], chest: null, stars: 0, party: 0, dance: 0 });
    banner('🐣 Išmaitink mažylę!', 'Suspausk kumštį ir atgniaužk – pabirs maisto');
  }

  function freePlay() {
    m.active = false; m.done = true; m.phase = 'free'; m.chest = m.chest || null;
  }

  const grown = (f) => f.sizeTarget >= GROWN - 1e-6 && f.size >= GROWN - 0.03;

  function update(dt, t) {
    if (w.anyHand()) m.lastHand = t;
    // nauji vaikai: jei misija baigta ir 2 min niekas nežaidžia – pradedam iš naujo
    if (m.done && t - m.lastHand > 120 && m.lastHand > 0) { m.lastHand = 0; start(); return; }
    if (m.chest) m.chest.open = m.chest.state === 'locked' ? 0 : Math.min(1, m.chest.open + dt / 1.2);

    if (m.phase === 'play' && m.active && m.goal.length && m.goal.every(grown)) {
      m.stars = m.level;
      if (m.level === 1) layEggs(m.goal[0]);
      else if (m.level === 2) openChest();
      else if (m.level === 3) startParty();
    }

    if (m.phase === 'eggs') {
      for (const e of m.eggs) {
        if (e.y < e.floor) { e.y += 0.08 * w.S * dt; e.x += Math.sin(t * 3 + e.ph) * 0.01 * w.S * dt; }
      }
      m.timer -= dt;
      if (m.timer <= 0) hatch();
    }
    if (m.phase === 'chest') {
      m.timer -= dt;
      if (Math.random() < dt * 25) {
        w.particles.push({ x: m.chest.x + w.rand(-0.03, 0.03) * w.S, y: m.chest.y - 0.03 * w.S,
          vx: w.rand(-0.1, 0.1) * w.S, vy: -w.rand(0.15, 0.35) * w.S, life: 1, r: 0.009 * w.S, gold: true });
      }
      if (m.timer <= 0) goldenArrives();
    }
    if (m.phase === 'party') {
      m.party -= dt; m.dance += dt;
      if (Math.random() < dt * 2.5) w.sparkle(w.rand(0.2, 0.8) * w.W, w.rand(0.15, 0.6) * w.H);
      if (m.party <= 0) {
        freePlay();
        banner('🎉 Visas akvariumas užaugintas!', 'Dabar galima žaisti laisvai');
      }
    }
  }

  function layEggs(parent) {
    m.phase = 'eggs'; m.timer = 5;
    const kinds = ['tang', 'sun', 'mint'];
    m.eggs = kinds.map((kind, i) => ({
      kind, x: parent.x + (i - 1) * 0.03 * w.S, y: parent.y, floor: w.H * 0.87 - i * 0.004 * w.S, ph: Math.random() * 6,
    }));
    banner('🥚 Ikreliai!', 'Mažylė užaugo ir padėjo ikrelių…', 5);
    w.plink();
  }

  function hatch() {
    const babies = m.eggs.map((e) => {
      const b = w.makeFish(e.kind, { size: BABY, x: e.x, y: e.y - 0.03 * w.S });
      b.vy = -0.1 * w.S;
      w.fishes.push(b);
      w.burst(e.x, e.y, 0.02 * w.S);
      return b;
    });
    w.pop(1.4); setTimeout(() => w.pop(1.7), 120); setTimeout(() => w.pop(2), 240);
    m.eggs = [];
    m.level = 2; m.phase = 'play'; m.goal = babies;
    m.chest = { x: w.W * 0.43, y: w.H * 0.9, state: 'locked', open: 0 };
    banner('🐟 Užaugink 3 mažylius!', 'Kai visi užaugs, atsidarys lobis 🎁');
  }

  function openChest() {
    m.phase = 'chest'; m.timer = 2.2;
    m.chest.state = 'open';
    banner('🎁 Lobis atsidaro!', '', 3);
    w.pop(1); setTimeout(() => w.pop(1.3), 150); setTimeout(() => w.pop(1.6), 300);
  }

  function goldenArrives() {
    const g = w.makeFish('gold', { size: BABY, x: m.chest.x, y: m.chest.y - 0.06 * w.S });
    g.vy = -0.2 * w.S;
    w.fishes.push(g);
    w.sparkle(g.x, g.y);
    m.level = 3; m.phase = 'play'; m.goal = [g];
    banner('⭐ Auksinė žuvytė!', 'Ji labai drovi – judink ranką lėtai', 5);
  }

  function startParty() {
    m.phase = 'party'; m.party = 14; m.dance = 0;
    banner('🌈 Bravo! ★★★', 'Visos žuvytės užaugo!', 6);
    w.sparkle(w.W / 2, w.H / 2);
  }

  // ---- taisyklės žuvytėms ----
  function canEat(f) {
    if (!m.active) return true;
    if (m.phase === 'party') return false;
    return !f.sp.school && f.sizeTarget < GROWN; // sotūs suaugėliai palieka maistą mažyliams
  }
  function maxSize() { return m.active ? GROWN : 1.9; }
  function bite(f) { return m.active ? BITE[m.level] || 0.07 : 0.08; }
  function sizeFloor(f) { return m.active ? f.sizeTarget : Math.min(f.sizeTarget, GROWN); }
  // šokis: visos (ne neonai) plaukia ratu aplink ekrano vidurį
  function danceTarget(f, t) {
    if (m.phase !== 'party' || f.sp.school) return null;
    const dancers = w.fishes.filter((x) => !x.sp.school);
    const i = dancers.indexOf(f);
    const a = (i / dancers.length) * Math.PI * 2 + m.dance * 0.9;
    return [w.W / 2 + Math.cos(a) * w.S * 0.3, w.H * 0.45 + Math.sin(a) * w.S * 0.2];
  }

  // ---- piešimas ----
  function drawWorld(ctx, t) {
    if (m.phase === 'party' || (m.done && m.stars >= 3)) drawRainbow(ctx, t);
    if (m.chest) drawChest(ctx, t);
    for (const e of m.eggs) drawEgg(ctx, e, t);
  }

  function drawRainbow(ctx, t) {
    const a = m.phase === 'party' ? Math.min(1, (14 - m.party) / 2) : 0.35;
    const cols = ['255,80,60', '255,160,50', '255,225,70', '110,220,110', '80,200,255', '70,120,255']; // be violetinės!
    const cx = w.W / 2, cy = w.H * 0.95, R = w.W * 0.55, bw = w.S * 0.025;
    ctx.save();
    ctx.lineWidth = bw;
    cols.forEach((c, i) => {
      ctx.strokeStyle = `rgba(${c},${0.45 * a})`;
      ctx.beginPath(); ctx.arc(cx, cy, R - i * bw, Math.PI * 1.08, Math.PI * 1.92); ctx.stroke();
    });
    ctx.restore();
  }

  function drawEgg(ctx, e, t) {
    const r = 0.016 * w.S;
    const wob = m.timer < 2 ? Math.sin(t * 25 + e.ph) * 0.25 : Math.sin(t * 3 + e.ph) * 0.05;
    ctx.save(); ctx.translate(e.x, e.y); ctx.rotate(wob);
    ctx.fillStyle = 'rgba(255,200,120,0.85)'; ctx.strokeStyle = 'rgba(200,120,40,0.9)'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.ellipse(0, 0, r, r * 1.15, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#1a1a2a'; ctx.beginPath(); ctx.arc(r * 0.25, -r * 0.1, r * 0.22, 0, 7); ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.8)'; ctx.beginPath(); ctx.arc(-r * 0.4, -r * 0.5, r * 0.18, 0, 7); ctx.fill();
    ctx.restore();
  }

  function drawChest(ctx, t) {
    const c = m.chest, s = 0.09 * w.S;
    ctx.save(); ctx.translate(c.x, c.y);
    // švytėjimas
    const glowA = c.state === 'locked' ? 0.15 + 0.1 * Math.sin(t * 3) : 0.5 * c.open;
    const g = ctx.createRadialGradient(0, -s * 0.4, 0, 0, -s * 0.4, s * 1.6);
    g.addColorStop(0, `rgba(255,220,90,${glowA})`); g.addColorStop(1, 'rgba(255,220,90,0)');
    ctx.fillStyle = g; ctx.beginPath(); ctx.arc(0, -s * 0.4, s * 1.6, 0, 7); ctx.fill();
    // dėžė
    ctx.fillStyle = '#8a5a2b'; ctx.strokeStyle = '#4a2e12'; ctx.lineWidth = Math.max(2, s * 0.04);
    ctx.fillRect(-s * 0.6, -s * 0.55, s * 1.2, s * 0.6); ctx.strokeRect(-s * 0.6, -s * 0.55, s * 1.2, s * 0.6);
    ctx.fillStyle = '#e8b923';
    ctx.fillRect(-s * 0.6, -s * 0.33, s * 1.2, s * 0.08);
    ctx.fillRect(-s * 0.08, -s * 0.55, s * 0.16, s * 0.6);
    if (c.open > 0) { // auksas viduje
      ctx.fillStyle = '#ffd84a';
      ctx.beginPath(); ctx.ellipse(0, -s * 0.55, s * 0.55, s * 0.12, 0, Math.PI, 0); ctx.fill();
    }
    // dangtis (sukasi apie galinį kraštą)
    ctx.save();
    ctx.translate(-s * 0.6, -s * 0.55);
    ctx.rotate(-1.9 * easeOut(c.open));
    ctx.fillStyle = '#9b6a35';
    ctx.beginPath();
    ctx.moveTo(0, 0); ctx.lineTo(s * 1.2, 0); ctx.quadraticCurveTo(s * 1.2, -s * 0.35, s * 0.6, -s * 0.35);
    ctx.quadraticCurveTo(0, -s * 0.35, 0, 0); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#e8b923'; ctx.fillRect(s * 0.52, -s * 0.35, s * 0.16, s * 0.35);
    ctx.restore();
    if (c.state === 'locked') { // spyna
      ctx.fillStyle = '#c9c9c9'; ctx.strokeStyle = '#666';
      ctx.beginPath(); ctx.arc(0, -s * 0.5, s * 0.08, Math.PI, 0); ctx.stroke();
      ctx.fillRect(-s * 0.1, -s * 0.5, s * 0.2, s * 0.16);
    }
    ctx.restore();
  }
  const easeOut = (x) => 1 - Math.pow(1 - x, 3);

  // Skydelis viršuje: misijos numeris, žvaigždutės, kiekvienos auginamos žuvytės juostelė.
  function drawUI(ctx, t) {
    if (m.active) {
      const S = w.S;
      const icon = 0.055 * S, gap = 0.02 * S;
      const n = m.phase === 'play' ? m.goal.length : 0;
      const pw = Math.max(0.36 * S, n * (icon * 1.4 + gap) + 0.3 * S), ph = 0.1 * S;
      const x0 = w.W / 2 - pw / 2, y0 = 0.02 * S;
      ctx.fillStyle = 'rgba(255,255,255,0.85)';
      rr(ctx, x0, y0, pw, ph, ph * 0.3); ctx.fill();
      ctx.fillStyle = '#1b2b44'; ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
      ctx.font = `bold ${Math.round(0.026 * S)}px system-ui, sans-serif`;
      ctx.fillText(`Misija ${m.level}/3`, x0 + 0.02 * S, y0 + ph * 0.33);
      ctx.font = `${Math.round(0.03 * S)}px system-ui, sans-serif`;
      ctx.fillStyle = '#e8a400';
      ctx.fillText('★'.repeat(m.stars) + '☆'.repeat(3 - m.stars), x0 + 0.02 * S, y0 + ph * 0.72);
      let x = x0 + 0.22 * S;
      if (m.phase === 'play') {
        for (const f of m.goal) {
          const p = Math.max(0, Math.min(1, (f.size - BABY) / (GROWN - BABY)));
          const fake = { sp: f.sp, len: icon / S, size: 1, angle: 0, x: x + icon * 0.55, y: y0 + ph * 0.38,
            phase: t * 4, blink: 1, fear: 0, chew: 0 };
          w.drawFish(fake);
          ctx.fillStyle = '#d6e2ec'; rr(ctx, x, y0 + ph * 0.72, icon * 1.2, ph * 0.14, ph * 0.07); ctx.fill();
          ctx.fillStyle = p >= 1 ? '#2fbf71' : '#ffb020';
          rr(ctx, x, y0 + ph * 0.72, Math.max(ph * 0.14, icon * 1.2 * p), ph * 0.14, ph * 0.07); ctx.fill();
          x += icon * 1.4 + gap;
        }
      } else {
        ctx.fillStyle = '#1b2b44'; ctx.font = `${Math.round(0.03 * S)}px system-ui, sans-serif`;
        ctx.fillText(m.phase === 'eggs' ? '🥚 …' : m.phase === 'chest' ? '🎁 …' : '🌈', x, y0 + ph * 0.5);
      }
    }
    drawBanner(ctx, t);
  }

  function drawBanner(ctx, t) {
    const b = m.msg;
    if (!b) return;
    const k = performance.now() / 1000 - b.t0;
    if (k > b.dur) { m.msg = null; return; }
    const a = Math.min(1, k / 0.3, (b.dur - k) / 0.6);
    const sc = 1 + 0.15 * Math.max(0, 1 - k / 0.3);
    const S = w.S;
    ctx.save();
    ctx.globalAlpha = a;
    ctx.translate(w.W / 2, w.H * 0.3); ctx.scale(sc, sc);
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.font = `bold ${Math.round(0.075 * S)}px system-ui, sans-serif`;
    ctx.lineWidth = 0.012 * S; ctx.strokeStyle = 'rgba(10,50,90,0.8)'; ctx.lineJoin = 'round';
    ctx.strokeText(b.text, 0, 0); ctx.fillStyle = '#fff'; ctx.fillText(b.text, 0, 0);
    if (b.sub) {
      ctx.font = `bold ${Math.round(0.033 * S)}px system-ui, sans-serif`;
      ctx.lineWidth = 0.008 * S;
      ctx.strokeText(b.sub, 0, 0.075 * S); ctx.fillStyle = '#ffe9a8'; ctx.fillText(b.sub, 0, 0.075 * S);
    }
    ctx.restore();
  }

  function rr(ctx, x, y, w2, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y); ctx.arcTo(x + w2, y, x + w2, y + h, r); ctx.arcTo(x + w2, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w2, y, r); ctx.closePath();
  }

  return Object.assign(m, { start, freePlay, update, canEat, maxSize, bite, sizeFloor, danceTarget, drawWorld, drawUI, banner });
}
