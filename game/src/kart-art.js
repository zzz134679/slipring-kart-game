// SLIPRING KART — kart and prop art, all drawn with canvas paths:
// the eight karts (distinct by colour), the glowing wind-ring every kart
// trails behind it, item boxes, coins and trackside scenery.

function rr(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function shade(hex, amt) {
  const n = parseInt(hex.slice(1), 16);
  const r = Math.max(0, Math.min(255, (n >> 16) + amt));
  const g = Math.max(0, Math.min(255, ((n >> 8) & 255) + amt));
  const b = Math.max(0, Math.min(255, (n & 255) + amt));
  return `rgb(${r},${g},${b})`;
}

// One kart from behind. (x, y) is the ground contact centre, w the width.
// opts: lean (-1..1), drift (-1..1), boost, shield, star, ink (0..1),
// spin (radians), name (draw the name plate), ghost (translucent).
export function drawKart(ctx, x, y, w, racer, opts = {}) {
  const h = w * 0.82;
  ctx.save();
  ctx.translate(x, y);
  if (opts.ghost) ctx.globalAlpha = 0.55;
  // Ground shadow.
  ctx.fillStyle = 'rgba(10,16,40,0.35)';
  ctx.beginPath();
  ctx.ellipse(0, -h * 0.02, w * 0.52, h * 0.10, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.rotate((opts.lean || 0) * 0.06 + (opts.spin || 0));
  ctx.translate(0, -Math.abs(opts.bounce || 0) * h * 0.05);
  const skew = (opts.drift || 0) * 0.16;
  ctx.transform(1, 0, skew, 1, 0, 0);

  // Boost flames first, behind everything.
  if (opts.boost) {
    for (const side of [-1, 1]) {
      const fx = side * w * 0.20;
      const len = h * (0.55 + Math.random() * 0.35);
      const grad = ctx.createLinearGradient(0, -h * 0.16, 0, -h * 0.16 + len);
      grad.addColorStop(0, 'rgba(255,255,255,0.95)');
      grad.addColorStop(0.35, 'rgba(255,190,60,0.9)');
      grad.addColorStop(1, 'rgba(255,90,30,0)');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.moveTo(fx - w * 0.07, -h * 0.18);
      ctx.lineTo(fx + w * 0.07, -h * 0.18);
      ctx.lineTo(fx, -h * 0.18 + len);
      ctx.closePath(); ctx.fill();
    }
  }

  // Rear wheels with hubs, then front wheels peeking out.
  for (const side of [-1, 1]) {
    ctx.fillStyle = '#161a24';
    rr(ctx, side * w * 0.50 - w * 0.11, -h * 0.34, w * 0.22, h * 0.34, w * 0.06); ctx.fill();
    ctx.fillStyle = '#2c3345';
    rr(ctx, side * w * 0.50 - w * 0.075, -h * 0.30, w * 0.15, h * 0.26, w * 0.04); ctx.fill();
    ctx.fillStyle = '#d7deeb';
    ctx.beginPath();
    ctx.arc(side * w * 0.50, -h * 0.17, w * 0.045, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#161a24';
    rr(ctx, side * w * 0.40 - w * 0.07, -h * 0.46, w * 0.14, h * 0.20, w * 0.04); ctx.fill();
  }

  // Chassis and side pods.
  ctx.fillStyle = shade(racer.body, -38);
  rr(ctx, -w * 0.46, -h * 0.40, w * 0.92, h * 0.30, w * 0.10); ctx.fill();
  ctx.fillStyle = racer.body;
  rr(ctx, -w * 0.44, -h * 0.46, w * 0.88, h * 0.30, w * 0.11); ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.35)';
  rr(ctx, -w * 0.40, -h * 0.46, w * 0.80, h * 0.09, w * 0.05); ctx.fill();
  // Racing stripe down the middle.
  ctx.fillStyle = shade(racer.body, 55);
  rr(ctx, -w * 0.09, -h * 0.46, w * 0.18, h * 0.30, w * 0.04); ctx.fill();
  // Number plate.
  ctx.fillStyle = '#ffffff';
  rr(ctx, -w * 0.13, -h * 0.36, w * 0.26, h * 0.17, w * 0.03); ctx.fill();
  ctx.fillStyle = '#16203c';
  ctx.font = `900 ${Math.max(8, w * 0.15)}px system-ui, sans-serif`;
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText(String(opts.number || ''), 0, -h * 0.27);

  // Exhaust pipes.
  for (const side of [-1, 1]) {
    ctx.fillStyle = '#39415a';
    ctx.beginPath();
    ctx.ellipse(side * w * 0.20, -h * 0.17, w * 0.055, h * 0.045, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#0d1120';
    ctx.beginPath();
    ctx.ellipse(side * w * 0.20, -h * 0.17, w * 0.034, h * 0.028, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  // Seat back and driver torso.
  ctx.fillStyle = shade(racer.suit, -30);
  rr(ctx, -w * 0.23, -h * 0.66, w * 0.46, h * 0.28, w * 0.10); ctx.fill();
  ctx.fillStyle = racer.suit;
  rr(ctx, -w * 0.19, -h * 0.68, w * 0.38, h * 0.27, w * 0.09); ctx.fill();
  // Arms out to the wheel.
  ctx.strokeStyle = racer.suit;
  ctx.lineWidth = w * 0.10; ctx.lineCap = 'round';
  for (const side of [-1, 1]) {
    ctx.beginPath();
    ctx.moveTo(side * w * 0.17, -h * 0.62);
    ctx.lineTo(side * w * 0.30, -h * 0.50);
    ctx.stroke();
    ctx.fillStyle = racer.skin;
    ctx.beginPath();
    ctx.arc(side * w * 0.30, -h * 0.50, w * 0.05, 0, Math.PI * 2); ctx.fill();
  }
  // Steering wheel rim.
  ctx.strokeStyle = '#141926'; ctx.lineWidth = w * 0.045;
  ctx.beginPath();
  ctx.ellipse(0, -h * 0.50, w * 0.15, h * 0.06, 0, 0, Math.PI * 2); ctx.stroke();

  // Helmet: shell, stripe, visor hint at the sides, chin bar.
  const hy = -h * 0.90, hr = w * 0.20;
  ctx.fillStyle = shade(racer.helmet, -34);
  ctx.beginPath(); ctx.arc(0, hy + hr * 0.10, hr, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = racer.helmet;
  ctx.beginPath(); ctx.arc(0, hy, hr, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = racer.body;
  ctx.beginPath();
  ctx.ellipse(0, hy - hr * 0.12, hr * 0.20, hr * 0.92, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.55)';
  ctx.beginPath();
  ctx.ellipse(-hr * 0.45, hy - hr * 0.45, hr * 0.30, hr * 0.16, -0.6, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = shade(racer.helmet, -52);
  rr(ctx, -hr * 0.82, hy + hr * 0.55, hr * 1.64, hr * 0.42, hr * 0.2); ctx.fill();

  // Rear spoiler on two struts.
  ctx.fillStyle = '#232a3d';
  for (const side of [-1, 1]) {
    rr(ctx, side * w * 0.26 - w * 0.025, -h * 0.58, w * 0.05, h * 0.17, w * 0.02); ctx.fill();
  }
  ctx.fillStyle = shade(racer.body, -18);
  rr(ctx, -w * 0.47, -h * 0.64, w * 0.94, h * 0.09, w * 0.04); ctx.fill();
  ctx.fillStyle = racer.body;
  rr(ctx, -w * 0.47, -h * 0.66, w * 0.94, h * 0.06, w * 0.03); ctx.fill();
  for (const side of [-1, 1]) {
    ctx.fillStyle = shade(racer.body, -44);
    rr(ctx, side * w * 0.47 - w * 0.03, -h * 0.70, w * 0.06, h * 0.15, w * 0.02); ctx.fill();
  }

  // Ink splat over the driver.
  if (opts.ink > 0) {
    ctx.fillStyle = `rgba(24,16,48,${0.75 * opts.ink})`;
    for (const [dx, dy, r] of [[-0.1, -0.8, 0.16], [0.14, -0.66, 0.12], [0, -0.5, 0.14], [-0.24, -0.58, 0.09]]) {
      ctx.beginPath();
      ctx.arc(dx * w, dy * h, r * w, 0, Math.PI * 2); ctx.fill();
    }
  }

  // Shield bubble / star aura.
  if (opts.shield || opts.star) {
    const t = performance.now() / 300;
    ctx.strokeStyle = opts.star
      ? `hsla(${(t * 90) % 360}, 95%, 65%, 0.9)`
      : 'rgba(90,200,255,0.85)';
    ctx.lineWidth = Math.max(2, w * 0.03);
    ctx.setLineDash([w * 0.09, w * 0.06]);
    ctx.lineDashOffset = -t * w * 0.05;
    ctx.beginPath();
    ctx.ellipse(0, -h * 0.48, w * 0.60, h * 0.58, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);
  }
  ctx.restore();

  // Name plate above rival karts.
  if (opts.name && w > 46) {
    ctx.save();
    ctx.font = `800 ${Math.min(17, Math.max(10, w * 0.13))}px system-ui, sans-serif`;
    const tw = ctx.measureText(opts.name).width + 14;
    ctx.fillStyle = 'rgba(10,16,40,0.62)';
    rr(ctx, x - tw / 2, y - h - 26, tw, 19, 9); ctx.fill();
    ctx.fillStyle = '#fff';
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText(opts.name, x, y - h - 16);
    ctx.restore();
  }
}

// The wind-ring a kart trails: a glowing torus facing the camera.
// hot = the player is lined up with it; chevrons point the way through.
export function drawWindRing(ctx, x, y, w, hot, t) {
  const rx = w * 0.62;
  const ry = w * 0.56;
  ctx.save();
  ctx.translate(x, y);
  const pulse = 1 + Math.sin(t * (hot ? 14 : 5)) * (hot ? 0.06 : 0.025);
  ctx.scale(pulse, pulse);
  ctx.shadowColor = hot ? '#ffd93b' : 'rgba(120,220,255,0.9)';
  ctx.shadowBlur = hot ? 34 : 16;
  ctx.strokeStyle = hot ? '#ffd93b' : 'rgba(140,225,255,0.92)';
  ctx.lineWidth = Math.max(2.5, w * 0.055);
  ctx.beginPath(); ctx.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2); ctx.stroke();
  ctx.shadowBlur = 0;
  ctx.strokeStyle = hot ? 'rgba(255,255,255,0.95)' : 'rgba(255,255,255,0.55)';
  ctx.lineWidth = Math.max(1.2, w * 0.02);
  ctx.setLineDash([w * 0.10, w * 0.07]);
  ctx.lineDashOffset = -t * w * 0.35;
  ctx.beginPath(); ctx.ellipse(0, 0, rx * 0.86, ry * 0.86, 0, 0, Math.PI * 2); ctx.stroke();
  ctx.setLineDash([]);
  // Chevrons inside, pointing forward (up-screen).
  ctx.strokeStyle = hot ? '#fff3b0' : 'rgba(210,245,255,0.8)';
  ctx.lineWidth = Math.max(2, w * 0.04);
  ctx.lineCap = 'round';
  for (let i = 0; i < 2; i++) {
    const cy = ry * 0.28 - i * ry * 0.42 + Math.sin(t * 6 - i) * ry * 0.05;
    ctx.beginPath();
    ctx.moveTo(-rx * 0.34, cy);
    ctx.lineTo(0, cy - ry * 0.30);
    ctx.lineTo(rx * 0.34, cy);
    ctx.stroke();
  }
  ctx.restore();
}

// Floating item box: a spinning rounded cube with a glowing '?'.
export function drawItemBox(ctx, x, y, w, t) {
  const bob = Math.sin(t * 3.2 + x * 0.01) * w * 0.10;
  ctx.save();
  ctx.translate(x, y + bob);
  ctx.shadowColor = 'rgba(255,190,60,0.9)';
  ctx.shadowBlur = w * 0.35;
  const grad = ctx.createLinearGradient(-w / 2, -w / 2, w / 2, w / 2);
  grad.addColorStop(0, '#ffe45e');
  grad.addColorStop(0.55, '#ffb52e');
  grad.addColorStop(1, '#ff7a1a');
  ctx.fillStyle = grad;
  rr(ctx, -w / 2, -w / 2, w, w, w * 0.20); ctx.fill();
  ctx.shadowBlur = 0;
  ctx.strokeStyle = 'rgba(255,255,255,0.9)';
  ctx.lineWidth = Math.max(1.5, w * 0.05);
  rr(ctx, -w / 2 + w * 0.07, -w / 2 + w * 0.07, w * 0.86, w * 0.86, w * 0.15); ctx.stroke();
  ctx.fillStyle = '#7a3c00';
  ctx.font = `900 ${w * 0.62}px system-ui, sans-serif`;
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText('?', 0, w * 0.04);
  ctx.restore();
}

export function drawCoin(ctx, x, y, w, t) {
  const squeeze = Math.abs(Math.cos(t * 4 + x * 0.02));
  ctx.save();
  ctx.translate(x, y + Math.sin(t * 3 + x * 0.01) * w * 0.12);
  ctx.shadowColor = 'rgba(255,210,60,0.9)';
  ctx.shadowBlur = w * 0.3;
  ctx.fillStyle = '#ffd93b';
  ctx.beginPath();
  ctx.ellipse(0, 0, Math.max(w * 0.08, w * 0.5 * squeeze), w * 0.5, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.shadowBlur = 0;
  ctx.strokeStyle = '#d99400';
  ctx.lineWidth = Math.max(1.2, w * 0.07);
  ctx.beginPath();
  ctx.ellipse(0, 0, Math.max(w * 0.05, w * 0.36 * squeeze), w * 0.36, 0, 0, Math.PI * 2);
  ctx.stroke();
  ctx.restore();
}

export function drawOilSlick(ctx, x, y, w) {
  ctx.save();
  ctx.translate(x, y);
  ctx.fillStyle = 'rgba(18,14,38,0.88)';
  ctx.beginPath(); ctx.ellipse(0, 0, w * 0.5, w * 0.16, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = 'rgba(120,90,220,0.5)';
  ctx.beginPath(); ctx.ellipse(-w * 0.14, -w * 0.03, w * 0.24, w * 0.07, -0.2, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = 'rgba(80,220,255,0.45)';
  ctx.beginPath(); ctx.ellipse(w * 0.16, w * 0.02, w * 0.18, w * 0.05, 0.15, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
}

// Trackside scenery by theme. (x, y) ground point, w width, kind from road.js.
export function drawScenery(ctx, kind, x, y, w, t) {
  ctx.save();
  ctx.translate(x, y);
  if (kind === 'tree' || kind === 'pine') {
    ctx.fillStyle = '#6b4423';
    rr(ctx, -w * 0.05, -w * 0.42, w * 0.10, w * 0.42, w * 0.03); ctx.fill();
    if (kind === 'tree') {
      for (const [dx, dy, r, c] of [[0, -0.78, 0.42, '#2e9e57'], [-0.30, -0.60, 0.30, '#37b866'], [0.30, -0.62, 0.32, '#27924e'], [0, -0.98, 0.30, '#45c774']]) {
        ctx.fillStyle = c;
        ctx.beginPath(); ctx.arc(dx * w, dy * w, r * w, 0, Math.PI * 2); ctx.fill();
      }
      ctx.fillStyle = '#ff8fb3';
      for (const [dx, dy] of [[-0.2, -0.85], [0.18, -0.72], [0.02, -1.05], [-0.34, -0.58]]) {
        ctx.beginPath(); ctx.arc(dx * w, dy * w, w * 0.045, 0, Math.PI * 2); ctx.fill();
      }
    } else {
      for (let i = 0; i < 3; i++) {
        const tw = w * (0.86 - i * 0.22);
        const ty = -w * (0.30 + i * 0.34);
        ctx.fillStyle = i % 2 ? '#1f6e4a' : '#267a52';
        ctx.beginPath();
        ctx.moveTo(-tw / 2, ty); ctx.lineTo(tw / 2, ty); ctx.lineTo(0, ty - w * 0.52);
        ctx.closePath(); ctx.fill();
        ctx.fillStyle = 'rgba(255,255,255,0.85)';
        ctx.beginPath();
        ctx.moveTo(-tw * 0.20, ty - w * 0.40); ctx.lineTo(tw * 0.20, ty - w * 0.40);
        ctx.lineTo(0, ty - w * 0.52); ctx.closePath(); ctx.fill();
      }
    }
  } else if (kind === 'lamp' || kind === 'neonlamp') {
    const neon = kind === 'neonlamp';
    ctx.strokeStyle = neon ? '#22e6ff' : '#3a4666';
    ctx.lineWidth = Math.max(2, w * 0.05);
    ctx.beginPath();
    ctx.moveTo(0, 0); ctx.lineTo(0, -w * 1.5);
    ctx.quadraticCurveTo(0, -w * 1.72, w * 0.34, -w * 1.72);
    ctx.stroke();
    ctx.shadowColor = neon ? '#ff3d9a' : '#ffe9a8';
    ctx.shadowBlur = w * 0.3;
    ctx.fillStyle = neon ? '#ff7ac0' : '#fff3b0';
    ctx.beginPath(); ctx.arc(w * 0.38, -w * 1.70, w * 0.11, 0, Math.PI * 2); ctx.fill();
  } else if (kind === 'sign' || kind === 'shortcut-sign') {
    ctx.fillStyle = '#39415a';
    rr(ctx, -w * 0.04, -w * 0.9, w * 0.08, w * 0.9, w * 0.02); ctx.fill();
    const gold = kind === 'shortcut-sign';
    ctx.fillStyle = gold ? '#ffb52e' : '#1d6fe0';
    rr(ctx, -w * 0.62, -w * 1.42, w * 1.24, w * 0.56, w * 0.09); ctx.fill();
    ctx.strokeStyle = '#fff'; ctx.lineWidth = Math.max(1.5, w * 0.04);
    rr(ctx, -w * 0.56, -w * 1.36, w * 1.12, w * 0.44, w * 0.07); ctx.stroke();
    ctx.fillStyle = gold ? '#5c3200' : '#ffffff';
    ctx.font = `900 ${w * 0.30}px system-ui, sans-serif`;
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText(gold ? '捷径 ▶' : '风环', 0, -w * 1.13);
  } else if (kind === 'balloon') {
    const bob = Math.sin(t * 0.9 + x * 0.01) * w * 0.06;
    ctx.translate(0, bob - w * 1.15);
    ctx.strokeStyle = 'rgba(40,50,80,0.6)';
    ctx.lineWidth = Math.max(1, w * 0.02);
    ctx.beginPath(); ctx.moveTo(0, -w * 0.30); ctx.lineTo(0, 0); ctx.stroke();
    const stripes = ['#ff5a3c', '#ffd93b', '#38b6ff', '#ffd93b', '#ff5a3c'];
    for (let i = 0; i < stripes.length; i++) {
      ctx.fillStyle = stripes[i];
      ctx.beginPath();
      ctx.ellipse(0, -w * 0.78, w * (0.46 - i * 0.085), w * 0.52, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillStyle = '#8a5a34';
    rr(ctx, -w * 0.13, -w * 0.34, w * 0.26, w * 0.20, w * 0.03); ctx.fill();
  } else if (kind === 'island') {
    // A floating isle beside the sky track: grass cap, rock cone, tiny tree.
    ctx.fillStyle = '#57c46a';
    ctx.beginPath(); ctx.ellipse(0, -w * 0.30, w * 0.55, w * 0.16, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#8a6a4a';
    ctx.beginPath();
    ctx.moveTo(-w * 0.52, -w * 0.28); ctx.lineTo(w * 0.52, -w * 0.28);
    ctx.lineTo(0, w * 0.55); ctx.closePath(); ctx.fill();
    ctx.fillStyle = 'rgba(0,0,0,0.18)';
    ctx.beginPath();
    ctx.moveTo(0, -w * 0.28); ctx.lineTo(w * 0.52, -w * 0.28); ctx.lineTo(0, w * 0.55);
    ctx.closePath(); ctx.fill();
    drawScenery(ctx, 'tree', w * 0.12, -w * 0.36, w * 0.5, t);
  } else if (kind === 'building') {
    ctx.fillStyle = '#241047';
    rr(ctx, -w * 0.4, -w * 1.7, w * 0.8, w * 1.7, w * 0.03); ctx.fill();
    const cols = ['#22e6ff', '#ff3d9a', '#ffd93b', '#7CFC9A'];
    for (let rI = 0; rI < 6; rI++) {
      for (let cI = 0; cI < 3; cI++) {
        if ((rI * 3 + cI + Math.floor(x)) % 3 === 0) continue;
        ctx.fillStyle = cols[(rI + cI) % 4];
        ctx.globalAlpha = 0.85;
        ctx.fillRect(-w * 0.28 + cI * w * 0.22, -w * 1.55 + rI * w * 0.25, w * 0.13, w * 0.15);
      }
    }
    ctx.globalAlpha = 1;
    ctx.shadowColor = '#ff3d9a'; ctx.shadowBlur = w * 0.18;
    ctx.strokeStyle = '#ff3d9a'; ctx.lineWidth = Math.max(1.5, w * 0.035);
    rr(ctx, -w * 0.4, -w * 1.7, w * 0.8, w * 1.7, w * 0.03); ctx.stroke();
  } else if (kind === 'snowman') {
    ctx.fillStyle = '#ffffff';
    ctx.beginPath(); ctx.arc(0, -w * 0.24, w * 0.30, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(0, -w * 0.66, w * 0.21, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#ff7a1a';
    ctx.beginPath();
    ctx.moveTo(0, -w * 0.66); ctx.lineTo(w * 0.30, -w * 0.60); ctx.lineTo(0, -w * 0.58);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#16203c';
    ctx.beginPath(); ctx.arc(-w * 0.07, -w * 0.72, w * 0.03, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(w * 0.07, -w * 0.72, w * 0.03, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#e63b3b'; ctx.lineWidth = w * 0.09;
    ctx.beginPath(); ctx.moveTo(-w * 0.16, -w * 0.52); ctx.lineTo(w * 0.16, -w * 0.52); ctx.stroke();
  } else if (kind === 'arch') {
    // Inflatable checkpoint arch legs (the beam is drawn by game.js).
    ctx.fillStyle = '#ff5a3c';
    rr(ctx, -w * 0.14, -w * 1.9, w * 0.28, w * 1.9, w * 0.12); ctx.fill();
    ctx.fillStyle = '#ffffff';
    rr(ctx, -w * 0.14, -w * 1.45, w * 0.28, w * 0.22, w * 0.08); ctx.fill();
    rr(ctx, -w * 0.14, -w * 0.85, w * 0.28, w * 0.22, w * 0.08); ctx.fill();
  }
  ctx.restore();
}
