import { nearestOnTrack, seededRandom, distToSegment } from './track-data.js';
import { drawItemIcon, ITEM_DEFS } from './items.js';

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

function shade(hex, amt) {
  if (typeof hex !== 'string' || hex[0] !== '#') return hex;
  let h = hex.slice(1);
  if (h.length === 3) h = h.split('').map(c => c + c).join('');
  if (h.length !== 6) return hex;
  const n = parseInt(h, 16);
  let r = (n >> 16) & 255, g = (n >> 8) & 255, b = n & 255;
  const f = v => clamp(Math.round(amt >= 0 ? v + (255 - v) * amt : v * (1 + amt)), 0, 255);
  return `rgb(${f(r)},${f(g)},${f(b)})`;
}

function nearDist(track, x, y) {
  try {
    const n = nearestOnTrack(track, x, y);
    if (typeof n === 'number') return n;
    if (n && typeof n.dist === 'number') return n.dist;
    if (n && typeof n.distance === 'number') return n.distance;
    if (n && typeof n.d === 'number') return n.d;
    if (n && typeof n.x === 'number' && typeof n.y === 'number') return Math.hypot(n.x - x, n.y - y);
  } catch (e) {}
  return 1e9;
}

function segDist(x, y, ax, ay, bx, by) {
  try {
    const d = distToSegment(x, y, ax, ay, bx, by);
    if (typeof d === 'number') return d;
    if (d && typeof d.dist === 'number') return d.dist;
    if (d && typeof d.distance === 'number') return d.distance;
    if (d && typeof d.d === 'number') return d.d;
  } catch (e) {}
  return Math.hypot(x - (ax + bx) / 2, y - (ay + by) / 2);
}

function makeRng(seed) {
  let r = seededRandom(seed);
  if (typeof r === 'function') return r;
  let s = (typeof r === 'number' ? r : seed) >>> 0;
  return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; };
}

function shadowEllipse(ctx, x, y, rx, ry) {
  ctx.fillStyle = 'rgba(0,0,0,0.16)';
  ctx.beginPath();
  ctx.ellipse(x + 5, y + 7, rx, ry, 0, 0, TAU);
  ctx.fill();
}

function drawPalm(ctx, x, y, s, pal) {
  shadowEllipse(ctx, x, y, 22 * s, 10 * s);
  ctx.save(); ctx.translate(x, y); ctx.scale(s, s);
  ctx.strokeStyle = shade(pal.decor2, -0.25); ctx.lineWidth = 6; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(0, 0); ctx.quadraticCurveTo(3, -18, 5, -34); ctx.stroke();
  ctx.strokeStyle = pal.decor; ctx.lineWidth = 5;
  for (let i = 0; i < 5; i++) {
    const a = -Math.PI * 0.9 + i * Math.PI * 0.45;
    ctx.beginPath(); ctx.moveTo(5, -34);
    ctx.quadraticCurveTo(5 + Math.cos(a) * 18, -34 + Math.sin(a) * 14, 5 + Math.cos(a) * 30, -34 + Math.sin(a) * 22);
    ctx.stroke();
  }
  ctx.restore();
}

function drawBuoy(ctx, x, y, s, pal) {
  shadowEllipse(ctx, x, y, 12 * s, 6 * s);
  ctx.save(); ctx.translate(x, y); ctx.scale(s, s);
  ctx.fillStyle = pal.decor2;
  ctx.beginPath(); ctx.arc(0, -6, 10, 0, TAU); ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.85)'; ctx.fillRect(-10, -9, 20, 5);
  ctx.fillStyle = shade(pal.decor2, -0.3);
  ctx.beginPath(); ctx.arc(0, -16, 3, 0, TAU); ctx.fill();
  ctx.restore();
}

function drawSand(ctx, x, y, s, pal) {
  ctx.save();
  ctx.globalAlpha = 0.55; ctx.fillStyle = pal.decor2;
  ctx.beginPath(); ctx.ellipse(x, y, 28 * s, 15 * s, 0.2, 0, TAU); ctx.fill();
  ctx.globalAlpha = 0.35; ctx.fillStyle = pal.decor;
  ctx.beginPath(); ctx.ellipse(x + 8 * s, y - 4 * s, 14 * s, 8 * s, 0.2, 0, TAU); ctx.fill();
  ctx.restore();
}

function drawPine(ctx, x, y, s, pal, snow) {
  shadowEllipse(ctx, x, y, 16 * s, 8 * s);
  ctx.save(); ctx.translate(x, y); ctx.scale(s, s);
  ctx.fillStyle = shade(pal.decor2, -0.3); ctx.fillRect(-3, -10, 6, 10);
  ctx.fillStyle = pal.decor;
  for (let i = 0; i < 3; i++) {
    const yy = -8 - i * 13, w = 20 - i * 4;
    ctx.beginPath(); ctx.moveTo(0, yy - 20); ctx.lineTo(-w, yy); ctx.lineTo(w, yy); ctx.closePath(); ctx.fill();
  }
  if (snow) {
    ctx.fillStyle = 'rgba(255,255,255,0.85)';
    ctx.beginPath(); ctx.moveTo(0, -54); ctx.lineTo(-7, -42); ctx.lineTo(7, -42); ctx.closePath(); ctx.fill();
  }
  ctx.restore();
}

function drawRock(ctx, x, y, s, pal) {
  shadowEllipse(ctx, x, y, 18 * s, 9 * s);
  ctx.save(); ctx.translate(x, y); ctx.scale(s, s);
  ctx.fillStyle = shade(pal.decor2, -0.1);
  ctx.beginPath();
  ctx.moveTo(-16, 0); ctx.lineTo(-10, -14); ctx.lineTo(4, -18);
  ctx.lineTo(16, -8); ctx.lineTo(12, 2); ctx.lineTo(-6, 4); ctx.closePath(); ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.18)';
  ctx.beginPath(); ctx.moveTo(-10, -14); ctx.lineTo(4, -18); ctx.lineTo(8, -10); ctx.lineTo(-4, -8); ctx.closePath(); ctx.fill();
  ctx.restore();
}

function drawSnow(ctx, x, y, s, pal) {
  ctx.save();
  ctx.globalAlpha = 0.7; ctx.fillStyle = '#fff';
  ctx.beginPath(); ctx.ellipse(x, y, 24 * s, 13 * s, 0.1, 0, TAU); ctx.fill();
  ctx.globalAlpha = 0.35; ctx.fillStyle = pal.bgAlt;
  ctx.beginPath(); ctx.ellipse(x + 6 * s, y + 3 * s, 14 * s, 7 * s, 0.1, 0, TAU); ctx.fill();
  ctx.restore();
}

function drawTree(ctx, x, y, s, pal) {
  shadowEllipse(ctx, x, y, 20 * s, 10 * s);
  ctx.save(); ctx.translate(x, y); ctx.scale(s, s);
  ctx.fillStyle = shade(pal.decor2, -0.3); ctx.fillRect(-3, -12, 6, 12);
  ctx.fillStyle = pal.decor;
  ctx.beginPath(); ctx.arc(0, -24, 17, 0, TAU); ctx.fill();
  ctx.fillStyle = shade(pal.decor, 0.18);
  ctx.beginPath(); ctx.arc(-5, -29, 9, 0, TAU); ctx.fill();
  ctx.strokeStyle = shade(pal.decor, -0.25); ctx.lineWidth = 2;
  ctx.beginPath(); ctx.arc(0, -24, 17, 0, TAU); ctx.stroke();
  ctx.restore();
}

function drawFlowers(ctx, x, y, s, pal, rnd) {
  ctx.save(); ctx.translate(x, y); ctx.scale(s, s);
  for (let i = 0; i < 7; i++) {
    const a = rnd() * TAU, r = 6 + rnd() * 20;
    const fx = Math.cos(a) * r, fy = Math.sin(a) * r * 0.6;
    ctx.globalAlpha = 0.8;
    ctx.fillStyle = i % 2 ? pal.decor2 : '#fff';
    ctx.beginPath(); ctx.arc(fx, fy, 3, 0, TAU); ctx.fill();
    ctx.fillStyle = pal.decor;
    ctx.beginPath(); ctx.arc(fx, fy, 1.2, 0, TAU); ctx.fill();
  }
  ctx.restore();
}

function drawGear(ctx, x, y, s, pal) {
  shadowEllipse(ctx, x, y, 16 * s, 8 * s);
  ctx.save(); ctx.translate(x, y); ctx.scale(s, s);
  ctx.strokeStyle = pal.decor2; ctx.lineWidth = 5;
  ctx.beginPath(); ctx.arc(0, 0, 13, 0, TAU); ctx.stroke();
  ctx.lineWidth = 3;
  for (let i = 0; i < 8; i++) {
    const a = i * TAU / 8;
    ctx.beginPath();
    ctx.moveTo(Math.cos(a) * 13, Math.sin(a) * 13);
    ctx.lineTo(Math.cos(a) * 18, Math.sin(a) * 18);
    ctx.stroke();
  }
  ctx.fillStyle = shade(pal.decor2, 0.2);
  ctx.beginPath(); ctx.arc(0, 0, 4, 0, TAU); ctx.fill();
  ctx.restore();
}

function drawBackground(ctx, b, pal, kind) {
  const W = b.maxX - b.minX, H = b.maxY - b.minY;
  ctx.save();
  if (kind === 'harbor') {
    ctx.globalAlpha = 0.35; ctx.fillStyle = pal.bgAlt;
    for (let y = b.minY, i = 0; y < b.maxY; y += 150, i++) {
      if (i % 2 === 0) ctx.fillRect(b.minX, y, W, 150);
    }
    ctx.globalAlpha = 0.5; ctx.strokeStyle = pal.bgAlt; ctx.lineWidth = 6; ctx.lineCap = 'round';
    for (let y = b.minY + 70; y < b.maxY; y += 170) {
      for (let x = b.minX + 40; x < b.maxX; x += 260) {
        const ox = ((Math.floor((y - b.minY) / 170)) % 2) * 130;
        ctx.beginPath();
        ctx.arc(x + ox, y, 46, Math.PI * 0.15, Math.PI * 0.85);
        ctx.stroke();
      }
    }
  } else if (kind === 'peaks') {
    ctx.save();
    ctx.translate(b.minX + W / 2, b.minY + H / 2);
    ctx.rotate(-0.55);
    const R = Math.hypot(W, H);
    ctx.globalAlpha = 0.38; ctx.fillStyle = pal.bgAlt;
    for (let x = -R, i = 0; x < R; x += 130, i++) {
      if (i % 2 === 0) ctx.fillRect(x, -R, 130, R * 2);
    }
    ctx.restore();
  } else {
    ctx.globalAlpha = 0.36; ctx.fillStyle = pal.bgAlt;
    for (let x = b.minX, i = 0; x < b.maxX; x += 110, i++) {
      if (i % 2 === 0) ctx.fillRect(x, b.minY, 110, H);
    }
  }
  ctx.restore();
}

function drawDecor(ctx, track, pal, kind, name) {
  const b = track.bounds;
  const rnd = makeRng(1234 + name.length);
  const rw = track.roadWidth;
  const sc = track.shortcut;
  let placed = 0, tries = 0;
  while (placed < 130 && tries < 900) {
    tries++;
    const x = b.minX + rnd() * (b.maxX - b.minX);
    const y = b.minY + rnd() * (b.maxY - b.minY);
    if (nearDist(track, x, y) < rw / 2 + 70) continue;
    if (sc && segDist(x, y, sc.ax, sc.ay, sc.bx, sc.by) < 90) continue;
    const v = rnd();
    const s = 0.8 + rnd() * 0.5;
    if (kind === 'harbor') {
      if (v < 0.45) drawPalm(ctx, x, y, s, pal);
      else if (v < 0.72) drawBuoy(ctx, x, y, s, pal);
      else drawSand(ctx, x, y, s, pal);
    } else if (kind === 'peaks') {
      if (v < 0.5) drawPine(ctx, x, y, s, pal, rnd() < 0.5);
      else if (v < 0.8) drawRock(ctx, x, y, s, pal);
      else drawSnow(ctx, x, y, s, pal);
    } else {
      if (v < 0.45) drawTree(ctx, x, y, s, pal);
      else if (v < 0.75) drawFlowers(ctx, x, y, s, pal, rnd);
      else drawGear(ctx, x, y, s, pal);
    }
    placed++;
  }
}

function drawShortcutCorridor(ctx, track, pal) {
  const sc = track.shortcut;
  if (!sc) return;
  const { ax, ay, bx, by } = sc;
  const ang = Math.atan2(by - ay, bx - ax);
  ctx.save();
  ctx.lineCap = 'round';
  ctx.strokeStyle = pal.shortcut;
  ctx.lineWidth = 84;
  ctx.beginPath(); ctx.moveTo(ax, ay); ctx.lineTo(bx, by); ctx.stroke();
  ctx.strokeStyle = 'rgba(255,255,255,0.55)';
  ctx.lineWidth = 4;
  ctx.setLineDash([18, 16]);
  ctx.beginPath(); ctx.moveTo(ax, ay); ctx.lineTo(bx, by); ctx.stroke();
  ctx.setLineDash([]);
  for (let t = 0.22; t <= 0.78; t += 0.28) {
    const cx = ax + (bx - ax) * t;
    const cy = ay + (by - ay) * t;
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(ang);
    ctx.strokeStyle = 'rgba(255,255,255,0.8)';
    ctx.lineWidth = 5; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    for (let k = -1; k <= 1; k++) {
      const ox = k * 16;
      ctx.beginPath();
      ctx.moveTo(ox - 7, -11); ctx.lineTo(ox + 7, 0); ctx.lineTo(ox - 7, 11);
      ctx.stroke();
    }
    ctx.restore();
  }
  ctx.restore();
}

function drawShortcutGates(ctx, track) {
  const sc = track.shortcut;
  if (!sc) return;
  const { ax, ay, bx, by } = sc;
  const ang = Math.atan2(by - ay, bx - ax);
  const nx = -Math.sin(ang), ny = Math.cos(ang);
  for (const [ex, ey] of [[ax, ay], [bx, by]]) {
    for (const sgn of [-1, 1]) {
      const px = ex + nx * 52 * sgn;
      const py = ey + ny * 52 * sgn;
      ctx.save();
      ctx.translate(px, py);
      ctx.rotate(ang);
      ctx.fillStyle = 'rgba(0,0,0,0.22)';
      rr(ctx, -8, -6, 18, 18, 4); ctx.fill();
      ctx.fillStyle = '#f4f6f8';
      rr(ctx, -8, -8, 16, 16, 4); ctx.fill();
      ctx.fillStyle = '#d9483b';
      rr(ctx, -8, -8, 16, 8, 4); ctx.fill();
      ctx.strokeStyle = 'rgba(0,0,0,0.35)';
      ctx.lineWidth = 1.5;
      rr(ctx, -8, -8, 16, 16, 4); ctx.stroke();
      ctx.restore();
    }
    ctx.save();
    ctx.translate(ex, ey);
    let a = ang % TAU;
    if (a < 0) a += TAU;
    const rot = (a > Math.PI / 2 && a < Math.PI * 1.5) ? ang + Math.PI : ang;
    ctx.rotate(rot);
    ctx.font = 'bold 34px Arial, sans-serif';
    const txt = 'TINY ONLY';
    const tw = ctx.measureText(txt).width;
    const bw = tw + 34, bh = 48;
    ctx.fillStyle = 'rgba(16,19,26,0.92)';
    rr(ctx, -bw / 2, -bh / 2, bw, bh, 10); ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.75)';
    ctx.lineWidth = 3;
    rr(ctx, -bw / 2, -bh / 2, bw, bh, 10); ctx.stroke();
    ctx.fillStyle = '#fff';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(txt, 0, 2);
    ctx.restore();
  }
}

function drawRoad(ctx, track, pal) {
  const s = track.samples;
  const n = s.length;
  const rw = track.roadWidth;
  const loop = (w, color, dash) => {
    ctx.save();
    ctx.lineJoin = 'round'; ctx.lineCap = 'round';
    ctx.lineWidth = w; ctx.strokeStyle = color;
    if (dash) ctx.setLineDash(dash);
    ctx.beginPath();
    ctx.moveTo(s[0].x, s[0].y);
    for (let i = 1; i < n; i++) ctx.lineTo(s[i].x, s[i].y);
    ctx.closePath();
    ctx.stroke();
    ctx.restore();
  };
  loop(rw + 30, pal.kerbA);
  ctx.save();
  ctx.lineJoin = 'round'; ctx.lineCap = 'butt';
  ctx.lineWidth = rw + 30;
  const step = 6;
  for (let i = 0, k = 0; i < n; i += step, k++) {
    if (k % 2 === 0) continue;
    const a = s[i], b = s[(i + step) % n];
    ctx.strokeStyle = pal.kerbB;
    ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke();
  }
  ctx.restore();
  loop(rw + 12, pal.edge);
  loop(rw, pal.road);
  loop(6, 'rgba(255,255,255,0.55)', [36, 30]);
}

function drawStartFinish(ctx, track) {
  const s0 = track.samples[0];
  const rw = track.roadWidth;
  ctx.save();
  ctx.translate(s0.x, s0.y);
  ctx.rotate(s0.angle);
  const depth = 54, rows = 3, cols = 8;
  const rowH = depth / rows, colW = rw / cols;
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      ctx.fillStyle = ((r + c) % 2 === 0) ? '#14161c' : '#f4f6f8';
      ctx.fillRect(-depth / 2 + r * rowH, -rw / 2 + c * colW, rowH + 0.5, colW + 0.5);
    }
  }
  ctx.fillStyle = 'rgba(255,255,255,0.95)';
  ctx.fillRect(-3, -rw / 2, 6, rw);
  ctx.strokeStyle = 'rgba(0,0,0,0.35)';
  ctx.lineWidth = 2;
  ctx.strokeRect(-depth / 2, -rw / 2, depth, rw);
  ctx.restore();
}

function drawBoostPads(ctx, track) {
  const pads = track.boostPads || [];
  for (const p of pads) {
    ctx.save();
    ctx.translate(p.x, p.y);
    ctx.rotate(p.angle || 0);
    ctx.shadowColor = 'rgba(255,170,30,0.9)';
    ctx.shadowBlur = 18;
    const g = ctx.createLinearGradient(-60, 0, 60, 0);
    g.addColorStop(0, '#ff8a1f');
    g.addColorStop(0.5, '#ffc93c');
    g.addColorStop(1, '#ffe95c');
    ctx.fillStyle = g;
    rr(ctx, -60, -32, 120, 64, 14); ctx.fill();
    ctx.shadowBlur = 0;
    ctx.strokeStyle = 'rgba(255,255,255,0.75)';
    ctx.lineWidth = 3;
    rr(ctx, -60, -32, 120, 64, 14); ctx.stroke();
    ctx.strokeStyle = '#fff';
    ctx.lineWidth = 8; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    for (const ox of [-18, 16]) {
      ctx.beginPath();
      ctx.moveTo(ox - 10, -16); ctx.lineTo(ox + 8, 0); ctx.lineTo(ox - 10, 16);
      ctx.stroke();
    }
    ctx.restore();
  }
}

export function prerenderTrack(track) {
  const b = track.bounds;
  const W = Math.max(1, Math.ceil(b.maxX - b.minX));
  const H = Math.max(1, Math.ceil(b.maxY - b.minY));
  const cv = document.createElement('canvas');
  cv.width = W; cv.height = H;
  const ctx = cv.getContext('2d');
  track._origin = { x: b.minX, y: b.minY };
  track._prerender = cv;
  ctx.save();
  ctx.translate(-b.minX, -b.minY);
  const pal = track.def.palette;
  const kind = track.def.kind;
  const name = track.def.name || '';
  drawBackground(ctx, b, pal, kind);
  drawDecor(ctx, track, pal, kind, name);
  drawShortcutCorridor(ctx, track, pal);
  drawRoad(ctx, track, pal);
  drawShortcutGates(ctx, track);
  drawStartFinish(ctx, track);
  drawBoostPads(ctx, track);
  ctx.restore();
  return cv;
}

function itemNames() {
  try {
    if (Array.isArray(ITEM_DEFS)) {
      return ITEM_DEFS.map(d => typeof d === 'string' ? d : (d.name || d.id || d.key)).filter(Boolean);
    }
    if (ITEM_DEFS && typeof ITEM_DEFS === 'object') return Object.keys(ITEM_DEFS);
  } catch (e) {}
  return ['GROW', 'SHRINK', 'TURBO', 'SHIELD', 'MELON_SLICK', 'SPRING'];
}

function drawIconSafe(ctx, name, x, y, size) {
  if (typeof drawItemIcon !== 'function') return;
  ctx.save();
  ctx.translate(x, y);
  try {
    if (drawItemIcon.length <= 3) drawItemIcon(ctx, name, size);
    else drawItemIcon(ctx, name, 0, 0, size);
  } catch (e) {}
  ctx.restore();
}

function drawSlick(ctx, sl) {
  ctx.save();
  ctx.translate(sl.x, sl.y);
  ctx.fillStyle = 'rgba(0,0,0,0.18)';
  ctx.beginPath(); ctx.ellipse(3, 5, 36, 24, 0, 0, TAU); ctx.fill();
  const g = ctx.createRadialGradient(-10, -8, 4, 0, 0, 36);
  g.addColorStop(0, '#ffb3d1');
  g.addColorStop(0.6, '#ff6fa8');
  g.addColorStop(1, '#e04486');
  ctx.fillStyle = g;
  ctx.beginPath(); ctx.ellipse(0, 0, 34, 22, 0, 0, TAU); ctx.fill();
  ctx.strokeStyle = '#2f9e44';
  ctx.lineWidth = 5; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.ellipse(0, 0, 34, 22, 0, 0.15 * Math.PI, 0.85 * Math.PI); ctx.stroke();
  ctx.fillStyle = '#3a1c2a';
  for (const [sx, sy] of [[-14, -4], [-4, 4], [8, -6], [16, 2], [0, -10]]) {
    ctx.beginPath(); ctx.ellipse(sx, sy, 2.6, 1.6, 0.5, 0, TAU); ctx.fill();
  }
  ctx.fillStyle = 'rgba(255,255,255,0.4)';
  ctx.beginPath(); ctx.ellipse(-12, -9, 10, 5, -0.4, 0, TAU); ctx.fill();
  ctx.restore();
}

function drawBox(ctx, b, time, names) {
  const phase = b.s || 0;
  const bob = Math.sin(time * 2.2 + phase) * 5;
  ctx.save();
  ctx.translate(b.x, b.y + bob);
  ctx.shadowColor = 'rgba(255,255,255,0.75)';
  ctx.shadowBlur = 16;
  const hue = (time * 70 + phase * 57) % 360;
  const g = ctx.createLinearGradient(-26, -26, 26, 26);
  g.addColorStop(0, `hsl(${hue},92%,66%)`);
  g.addColorStop(0.5, `hsl(${(hue + 80) % 360},92%,60%)`);
  g.addColorStop(1, `hsl(${(hue + 160) % 360},92%,66%)`);
  ctx.fillStyle = g;
  rr(ctx, -26, -26, 52, 52, 13); ctx.fill();
  ctx.shadowBlur = 0;
  ctx.strokeStyle = '#fff';
  ctx.lineWidth = 4;
  rr(ctx, -26, -26, 52, 52, 13); ctx.stroke();
  ctx.font = 'bold 28px Arial, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.lineWidth = 4;
  ctx.strokeStyle = 'rgba(20,22,30,0.75)';
  ctx.strokeText('?', -3, 0);
  ctx.fillStyle = '#fff';
  ctx.fillText('?', -3, 0);
  if (names.length) {
    const idx = Math.floor((time * 2.2 + phase) % names.length);
    ctx.save();
    ctx.fillStyle = 'rgba(255,255,255,0.92)';
    ctx.beginPath(); ctx.arc(15, 15, 11, 0, TAU); ctx.fill();
    ctx.strokeStyle = 'rgba(0,0,0,0.25)';
    ctx.lineWidth = 1.5; ctx.stroke();
    drawIconSafe(ctx, names[idx], 15, 15, 8);
    ctx.restore();
  }
  ctx.restore();
}

function drawParticle(ctx, p) {
  let a = 1;
  if (typeof p.maxLife === 'number' && p.maxLife > 0) a = clamp((p.life ?? 0) / p.maxLife, 0, 1);
  else if (typeof p.life === 'number') a = clamp(p.life, 0, 1);
  if (a <= 0) return;
  const type = p.type || p.shape || 'spark';
  ctx.save();
  ctx.globalAlpha = a;
  if (type === 'confetti') {
    ctx.translate(p.x, p.y);
    ctx.rotate(p.rot ?? (p.x * 0.03 + p.y * 0.02));
    ctx.fillStyle = p.color || '#ffd43b';
    const cs = p.size || 7; ctx.fillRect(-cs/2, -cs/4, cs, cs/2);
  } else if (type === 'smoke') {
    ctx.fillStyle = p.color || 'rgba(130,130,130,1)';
    ctx.globalAlpha = a * 0.45;
    ctx.beginPath(); ctx.arc(p.x, p.y, p.size || 12, 0, TAU); ctx.fill();
  } else {
    ctx.fillStyle = p.color || '#ffe066';
    ctx.beginPath(); ctx.arc(p.x, p.y, p.size || 3, 0, TAU); ctx.fill();
  }
  ctx.restore();
}

export function drawWorld(ctx, state) {
  const track = state.track;
  if (!track) return;
  let img = track._prerender;
  if (!img) img = prerenderTrack(track);
  if (img && track._origin) ctx.drawImage(img, track._origin.x, track._origin.y);
  const time = state.time || 0;
  for (const sl of (state.slicks || [])) drawSlick(ctx, sl);
  const names = itemNames();
  for (const b of (state.screen === 'countdown' ? [] : (state.boxes || []))) {
    if (!b.active) continue;
    drawBox(ctx, b, time, names);
  }
  for (const p of (state.particles || [])) drawParticle(ctx, p);
}

export function drawMinimap(ctx, state, x, y, w, h) {
  const track = state.track;
  ctx.save();
  ctx.fillStyle = 'rgba(12,16,24,0.62)';
  rr(ctx, x, y, w, h, 12); ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.25)';
  ctx.lineWidth = 2;
  rr(ctx, x, y, w, h, 12); ctx.stroke();
  if (!track || !track.bounds) { ctx.restore(); return; }
  const b = track.bounds;
  const bw = b.maxX - b.minX, bh = b.maxY - b.minY;
  const pad = 12;
  const sc = Math.min((w - pad * 2) / bw, (h - pad * 2) / bh);
  const cx = (b.minX + b.maxX) / 2, cy = (b.minY + b.maxY) / 2;
  const mx = wx => x + w / 2 + (wx - cx) * sc;
  const my = wy => y + h / 2 + (wy - cy) * sc;
  const s = track.samples || [];
  if (s.length > 1) {
    ctx.beginPath();
    ctx.moveTo(mx(s[0].x), my(s[0].y));
    for (let i = 1; i < s.length; i++) ctx.lineTo(mx(s[i].x), my(s[i].y));
    ctx.closePath();
    ctx.strokeStyle = 'rgba(255,255,255,0.8)';
    ctx.lineWidth = 3; ctx.lineJoin = 'round'; ctx.lineCap = 'round';
    ctx.stroke();
  }
  const sh = track.shortcut;
  if (sh) {
    ctx.save();
    ctx.setLineDash([5, 4]);
    ctx.strokeStyle = '#ffd43b';
    ctx.lineWidth = 2.5; ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(mx(sh.ax), my(sh.ay));
    ctx.lineTo(mx(sh.bx), my(sh.by));
    ctx.stroke();
    ctx.restore();
  }
  for (const k of (state.karts || [])) {
    const px = mx(k.x), py = my(k.y);
    if (k.isPlayer) {
      ctx.fillStyle = '#ff3b3b';
      ctx.beginPath(); ctx.arc(px, py, 6, 0, TAU); ctx.fill();
      ctx.strokeStyle = '#fff'; ctx.lineWidth = 2; ctx.stroke();
    } else {
      ctx.fillStyle = k.color || '#fff';
      ctx.beginPath(); ctx.arc(px, py, 4, 0, TAU); ctx.fill();
      ctx.strokeStyle = 'rgba(0,0,0,0.55)'; ctx.lineWidth = 1.2; ctx.stroke();
    }
  }
  ctx.restore();
}
