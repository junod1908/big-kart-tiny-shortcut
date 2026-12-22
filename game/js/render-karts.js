const TAU = Math.PI * 2;
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);

function rr(ctx, x, y, w, h, r) {
  r = Math.min(r, Math.abs(w) / 2, Math.abs(h) / 2);
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function drawFlames(ctx, kart, time) {
  const flick = 0.82 + 0.18 * Math.sin(time * 42 + (kart.id || 0) * 1.7);
  const tier = kart.boostTier || 0;
  let c1 = '#ff8a1f', c2 = '#ffd43b', c3 = '#fff6d6';
  if (tier === 1) { c1 = '#1c7ed6'; c2 = '#4dabf7'; c3 = '#e7f5ff'; }
  else if (tier >= 2) { c1 = '#e8a400'; c2 = '#ffd43b'; c3 = '#fffbe6'; }
  ctx.save();
  ctx.globalAlpha *= 0.95;
  ctx.fillStyle = c1;
  ctx.beginPath();
  ctx.moveTo(-34, -13);
  ctx.quadraticCurveTo(-34 - 38 * flick, 0, -34, 13);
  ctx.quadraticCurveTo(-26, 0, -34, -13);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = c2;
  ctx.beginPath();
  ctx.moveTo(-34, -8);
  ctx.quadraticCurveTo(-34 - 26 * flick, 0, -34, 8);
  ctx.quadraticCurveTo(-28, 0, -34, -8);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = c3;
  ctx.beginPath();
  ctx.moveTo(-34, -4);
  ctx.quadraticCurveTo(-34 - 14 * flick, 0, -34, 4);
  ctx.quadraticCurveTo(-30, 0, -34, -4);
  ctx.closePath(); ctx.fill();
  ctx.restore();
}

function drawWheels(ctx, kart) {
  const steer = (kart.steer || 0) * 0.4;
  const wheels = [
    { x: -22, y: -21, front: false },
    { x: -22, y: 21, front: false },
    { x: 22, y: -21, front: true },
    { x: 22, y: 21, front: true },
  ];
  for (const w of wheels) {
    ctx.save();
    ctx.translate(w.x, w.y);
    if (w.front) ctx.rotate(steer);
    ctx.fillStyle = '#15171c';
    rr(ctx, -10, -6, 20, 12, 5); ctx.fill();
    ctx.fillStyle = '#8d949e';
    ctx.beginPath(); ctx.arc(0, 0, 3.2, 0, TAU); ctx.fill();
    ctx.restore();
  }
}

function drawBody(ctx, kart) {
  const col = kart.color || '#e03131';
  const dark = kart.dark || '#7a1414';

  ctx.fillStyle = dark;
  rr(ctx, -40, -22, 12, 44, 4); ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.18)';
  rr(ctx, -40, -22, 12, 8, 4); ctx.fill();

  ctx.fillStyle = col;
  ctx.strokeStyle = dark;
  ctx.lineWidth = 2.5;
  rr(ctx, -20, -24, 34, 10, 5); ctx.fill(); ctx.stroke();
  rr(ctx, -20, 14, 34, 10, 5); ctx.fill(); ctx.stroke();

  ctx.beginPath();
  ctx.moveTo(38, 0);
  ctx.quadraticCurveTo(30, -12, 14, -14);
  ctx.lineTo(-22, -16);
  ctx.quadraticCurveTo(-34, -14, -34, 0);
  ctx.quadraticCurveTo(-34, 14, -22, 16);
  ctx.lineTo(14, 14);
  ctx.quadraticCurveTo(30, 12, 38, 0);
  ctx.closePath();
  ctx.fillStyle = col; ctx.fill();
  ctx.strokeStyle = dark; ctx.lineWidth = 3; ctx.lineJoin = 'round'; ctx.stroke();

  ctx.strokeStyle = 'rgba(255,255,255,0.85)';
  ctx.lineWidth = 4; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(31, 0); ctx.lineTo(8, 0); ctx.stroke();

  ctx.fillStyle = '#1b1e26';
  ctx.beginPath(); ctx.ellipse(-2, 0, 14, 10, 0, 0, TAU); ctx.fill();

  ctx.fillStyle = dark;
  rr(ctx, -13, -11, 12, 22, 5); ctx.fill();

  ctx.fillStyle = col;
  ctx.beginPath(); ctx.arc(-2, 0, 9, 0, TAU); ctx.fill();
  ctx.strokeStyle = dark; ctx.lineWidth = 2; ctx.stroke();
  ctx.strokeStyle = '#fff'; ctx.lineWidth = 3; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.arc(-2, 0, 9, Math.PI * 0.72, Math.PI * 1.28); ctx.stroke();
  ctx.strokeStyle = '#0e1116'; ctx.lineWidth = 4;
  ctx.beginPath(); ctx.arc(-2, 0, 6.5, -0.75, 0.75); ctx.stroke();

  ctx.fillStyle = '#fff';
  ctx.beginPath(); ctx.arc(-22, 0, 7.5, 0, TAU); ctx.fill();
  ctx.strokeStyle = dark; ctx.lineWidth = 1.5; ctx.stroke();
  ctx.fillStyle = dark;
  ctx.font = 'bold 9.5px Arial, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(String((kart.id ?? 0) + 1), -22, 0.5);

  if (kart.sizeKind === 'big') {
    ctx.strokeStyle = '#ffd43b'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.arc(-2, 0, 11, 0, TAU); ctx.stroke();
    ctx.fillStyle = '#ffd43b';
    for (let i = 0; i < 3; i++) {
      const a = -Math.PI / 2 + i * TAU / 3;
      const px = -2 + Math.cos(a) * 13, py = Math.sin(a) * 13;
      ctx.beginPath();
      ctx.moveTo(px - Math.sin(a) * 3, py + Math.cos(a) * 3);
      ctx.lineTo(px + Math.cos(a) * 4, py + Math.sin(a) * 4);
      ctx.lineTo(px + Math.sin(a) * 3, py - Math.cos(a) * 3);
      ctx.closePath(); ctx.fill();
    }
  } else if (kart.sizeKind === 'tiny') {
    ctx.strokeStyle = '#2f9e44'; ctx.lineWidth = 2.5; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(-2, 0); ctx.lineTo(-2, -13); ctx.stroke();
    ctx.fillStyle = '#51cf66';
    ctx.beginPath(); ctx.ellipse(-6, -14, 5, 2.6, -0.6, 0, TAU); ctx.fill();
    ctx.beginPath(); ctx.ellipse(2, -14, 5, 2.6, 0.6, 0, TAU); ctx.fill();
  }
}

function drawShield(ctx, kart, time) {
  const pulse = 1 + 0.04 * Math.sin(time * 6 + (kart.id || 0));
  ctx.save();
  ctx.beginPath(); ctx.arc(0, 0, 52 * pulse, 0, TAU);
  ctx.fillStyle = 'rgba(80,170,255,0.16)'; ctx.fill();
  ctx.strokeStyle = 'rgba(130,205,255,0.9)'; ctx.lineWidth = 3; ctx.stroke();
  ctx.beginPath(); ctx.arc(0, 0, 45 * pulse, -2.45, -1.65);
  ctx.strokeStyle = 'rgba(255,255,255,0.85)'; ctx.lineWidth = 4; ctx.lineCap = 'round'; ctx.stroke();
  ctx.restore();
}

function drawLabels(ctx, kart, scale, hop) {
  ctx.save();
  ctx.translate(kart.x, kart.y - hop * 14);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  if (kart.isPlayer) {
    const y = -58 * scale;
    ctx.font = 'bold 20px Arial, sans-serif';
    const tw = ctx.measureText('YOU').width;
    const w = tw + 18, h = 26;
    ctx.fillStyle = 'rgba(15,18,26,0.86)';
    rr(ctx, -w / 2, y - h, w, h, 13); ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.4)';
    ctx.lineWidth = 1.5;
    rr(ctx, -w / 2, y - h, w, h, 13); ctx.stroke();
    ctx.fillStyle = '#fff';
    ctx.fillText('YOU', 0, y - h / 2 + 1);
  } else if (kart.sizeKind === 'big' || kart.sizeKind === 'tiny') {
    const txt = kart.sizeKind === 'big' ? 'BIG' : 'tiny';
    const y = -50 * scale;
    ctx.font = 'bold 14px Arial, sans-serif';
    const tw = ctx.measureText(txt).width;
    const w = tw + 14, h = 20;
    ctx.fillStyle = 'rgba(15,18,26,0.82)';
    rr(ctx, -w / 2, y - h, w, h, 10); ctx.fill();
    ctx.fillStyle = kart.sizeKind === 'big' ? '#ffd43b' : '#8ce99a';
    ctx.fillText(txt, 0, y - h / 2 + 1);
  }
  ctx.restore();
}

export function drawKart(ctx, kart, time) {
  const scale = kart.scale || 1;
  const springT = kart.springTimer > 0 ? clamp(kart.springTimer / 0.85, 0, 1) : 0;
  const hop = springT > 0 ? Math.sin(springT * Math.PI) : 0;
  const s = scale * (1 + hop * 0.25);

  ctx.save();
  ctx.translate(kart.x, kart.y);
  const shScale = 1 - hop * 0.35;
  ctx.fillStyle = 'rgba(0,0,0,0.28)';
  ctx.beginPath();
  ctx.ellipse(6, 10, 40 * scale * shScale, 26 * scale * shScale, 0, 0, TAU);
  ctx.fill();

  ctx.rotate(kart.angle || 0);
  ctx.scale(s, s);

  if (kart.invulnTimer > 0 && !(kart.spinTimer > 0)) {
    ctx.globalAlpha = 0.55 + 0.45 * Math.sin(time * 30);
  }

  if (kart.boostTimer > 0) drawFlames(ctx, kart, time);
  drawWheels(ctx, kart);
  drawBody(ctx, kart);
  if (kart.shieldTimer > 0) drawShield(ctx, kart, time);

  ctx.restore();
  drawLabels(ctx, kart, scale, hop);
}

export function drawKarts(ctx, state) {
  const karts = state.karts || [];
  const time = state.time || 0;
  const sorted = karts.slice().sort((a, b) => {
    const sa = a.scale || 1, sb = b.scale || 1;
    if (sa !== sb) return sa - sb;
    return (a.isPlayer ? 1 : 0) - (b.isPlayer ? 1 : 0);
  });
  for (const k of sorted) drawKart(ctx, k, time);
}
