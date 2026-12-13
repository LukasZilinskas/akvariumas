// Bonusų burbulai: kas ~20–30 s iš dugno kyla didelis švytintis burbulas su dovana.
// Paliesk ranka (ar pele), kol neišplaukė pro viršų:
//  🎁 dovana – auginamos žuvytės paauga;
//  🌟 auksinis maistas – iš viršaus krenta 6 auksiniai kąsneliai (augina dvigubai);
//  🛡️ apsauga – 20 s jokių plėšrūnų (esami iškart pabėga).
// Spalvos be rožinės (kalibravimo žymekliai).

const KINDS = {
  grow: { e: '🎁', text: '🎁 Dovana!', sub: 'Žuvytės paaugo', col: '255,200,60' },
  rain: { e: '🌟', text: '🌟 Auksinis maistas!', sub: 'Gaudykite – augina dvigubai', col: '255,225,80' },
  shield: { e: '🛡️', text: '🛡️ Apsauga!', sub: '20 s jokių plėšrūnų', col: '90,200,255' },
};
const FIRST = 12, NEXT = [18, 28];

export function createBonuses(w) {
  const b = { list: [], timer: FIRST, caught: 0 };

  function spawn(kind) {
    kind = kind || pick();
    b.list.push({ kind, x: w.rand(0.15, 0.85) * w.W, y: w.H * 0.95, r: 0.055 * w.S, ph: Math.random() * 6, pop: 0 });
  }
  function pick() {
    const opts = w.bonusKinds();
    return opts[Math.floor(Math.random() * opts.length)];
  }

  function update(dt, t) {
    const S = w.S;
    if (w.bonusKinds().length) {
      b.timer -= dt;
      if (b.timer <= 0 && !b.list.length) { spawn(); b.timer = w.rand(NEXT[0], NEXT[1]); }
    }
    for (const o of b.list) {
      if (o.pop > 0) { o.pop += dt; continue; }
      o.y -= 0.075 * S * dt; // ~11 s iki viršaus
      o.x += Math.sin(t * 1.3 + o.ph) * 0.04 * S * dt;
      for (const h of w.hands()) {
        if (!h.visible) continue;
        if (Math.hypot(h.x - o.x, h.y - o.y) < o.r + 0.035 * S) { catchIt(o); break; }
      }
    }
    b.list = b.list.filter((o) => o.y > -o.r && o.pop < 0.5);
  }

  function catchIt(o) {
    o.pop = 0.001; b.caught++;
    const k = KINDS[o.kind];
    w.banner(k.text, k.sub, 3);
    w.burst(o.x, o.y, o.r);
    w.sparkle(o.x, o.y);
    w.apply(o.kind);
  }

  function draw(ctx, t) {
    const S = w.S;
    for (const o of b.list) {
      const k = KINDS[o.kind];
      const a = o.pop > 0 ? 1 - o.pop / 0.5 : 1;
      const r = o.r * (1 + 0.06 * Math.sin(t * 4 + o.ph)) * (o.pop > 0 ? 1 + o.pop * 2 : 1);
      ctx.save();
      ctx.globalAlpha = a;
      const g = ctx.createRadialGradient(o.x, o.y, r * 0.3, o.x, o.y, r * 1.8);
      g.addColorStop(0, `rgba(${k.col},0.45)`); g.addColorStop(1, `rgba(${k.col},0)`);
      ctx.fillStyle = g; ctx.beginPath(); ctx.arc(o.x, o.y, r * 1.8, 0, 7); ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,0.18)'; ctx.strokeStyle = 'rgba(255,255,255,0.85)'; ctx.lineWidth = Math.max(2, 0.004 * S);
      ctx.beginPath(); ctx.arc(o.x, o.y, r, 0, 7); ctx.fill(); ctx.stroke();
      ctx.fillStyle = 'rgba(255,255,255,0.7)';
      ctx.beginPath(); ctx.ellipse(o.x - r * 0.4, o.y - r * 0.45, r * 0.22, r * 0.12, -0.6, 0, 7); ctx.fill();
      if (o.pop <= 0) {
        ctx.font = `${Math.round(r * 1.1)}px "Segoe UI Emoji","Apple Color Emoji",sans-serif`;
        ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        ctx.fillText(k.e, o.x, o.y + r * 0.05);
      }
      ctx.restore();
    }
  }

  function reset() { b.list.length = 0; b.timer = FIRST; }

  return Object.assign(b, { update, draw, spawn, reset });
}
