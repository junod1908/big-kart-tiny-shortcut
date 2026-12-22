// Track scenery: one big pre-rendered backdrop per circuit, plus the
// moving bits (item boxes, melon slicks, particles) and the minimap.

import { nearestOnTrack, distToSegment, seededRandom } from './track-data.js';
import { ITEM_DEFS, drawItemIcon } from './items.js';

const ITEM_KEYS = Object.keys(ITEM_DEFS);
const TAU = Math.PI * 2;

function roundedRect(ctx, x, y, w, h, r) {
  const rr = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + rr, y);
  ctx.arcTo(x + w, y, x + w, y + h, rr);
  ctx.arcTo(x + w, y + h, x, y + h, rr);
  ctx.arcTo(x, y + h, x, y, rr);
  ctx.arcTo(x, y, x + w, y, rr);
  ctx.closePath();
}

function strokeLoop(ctx, samples, width, style) {
  ctx.beginPath();
  ctx.moveTo(samples[0].x, samples[0].y);
  for (let i = 1; i < samples.length; i++) ctx.lineTo(samples[i].x, samples[i].y);
  ctx.closePath();
  ctx.lineWidth = width;
  ctx.strokeStyle = style;
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  ctx.stroke();
}

// --- background texture -------------------------------------------------

function paintGround(ctx, track) {
  const { bounds, def } = track;
  const pal = def.palette;
  const w = bounds.maxX - bounds.minX;
  const h = bounds.maxY - bounds.minY;
  ctx.fillStyle = pal.bg;
  ctx.fillRect(bounds.minX, bounds.minY, w, h);

  ctx.save();
  ctx.globalAlpha = 0.5;
  ctx.strokeStyle = pal.bgAlt;
  ctx.fillStyle = pal.bgAlt;
  if (def.kind === 'harbor') {
    // Rows of little wave arcs, like harbour water seen from above.
    ctx.lineWidth = 5;
    for (let y = bounds.minY + 40; y < bounds.maxY; y += 92) {
      const offset = ((y / 92) % 2) * 55;
      for (let x = bounds.minX - 40 + offset; x < bounds.maxX; x += 110) {
        ctx.beginPath();
        ctx.arc(x, y, 26, Math.PI * 0.15, Math.PI * 0.85);
        ctx.stroke();
      }
    }
  } else if (def.kind === 'peaks') {
    // Diagonal rock strata bands.
    ctx.lineWidth = 34;
    for (let d = -h; d < w; d += 170) {
      ctx.beginPath();
      ctx.moveTo(bounds.minX + d, bounds.maxY);
      ctx.lineTo(bounds.minX + d + h * 0.55, bounds.minY);
      ctx.stroke();
    }
  } else {
    // Alternating mown stripes for the clover lawn.
    for (let x = bounds.minX, i = 0; x < bounds.maxX; x += 150, i++) {
      if (i % 2 === 0) ctx.fillRect(x, bounds.minY, 150, h);
    }
  }
  ctx.restore();
}

// --- scenery sprites ----------------------------------------------------

function softShadow(ctx, x, y, rx, ry) {
  ctx.save();
  ctx.globalAlpha = 0.22;
  ctx.fillStyle = '#000';
  ctx.beginPath();
  ctx.ellipse(x + 8, y + 10, rx, ry, 0, 0, TAU);
  ctx.fill();
  ctx.restore();
}

function drawPalm(ctx, x, y, size, pal, rng) {
  softShadow(ctx, x, y, size * 0.9, size * 0.45);
  ctx.strokeStyle = pal.decor2;
  ctx.lineWidth = Math.max(4, size * 0.16);
  ctx.beginPath();
  ctx.moveTo(x, y + size * 0.5);
  ctx.quadraticCurveTo(x + size * 0.15, y, x + size * 0.3, y - size * 0.45);
  ctx.stroke();
  const topX = x + size * 0.3;
  const topY = y - size * 0.45;
  ctx.strokeStyle = '#2e8b6a';
  ctx.lineWidth = Math.max(3, size * 0.11);
  for (let i = 0; i < 7; i++) {
    const a = (i / 7) * TAU + rng() * 0.4;
    ctx.beginPath();
    ctx.moveTo(topX, topY);
    ctx.quadraticCurveTo(
      topX + Math.cos(a) * size * 0.7, topY + Math.sin(a) * size * 0.5 - size * 0.25,
      topX + Math.cos(a) * size * 1.05, topY + Math.sin(a) * size * 0.75 + size * 0.2
    );
    ctx.stroke();
  }
  ctx.fillStyle = pal.decor;
  ctx.beginPath();
  ctx.arc(topX, topY, size * 0.16, 0, TAU);
  ctx.fill();
}

function drawBuoy(ctx, x, y, size, pal) {
  softShadow(ctx, x, y, size * 0.7, size * 0.35);
  ctx.fillStyle = '#d94b3d';
  ctx.beginPath();
  ctx.arc(x, y, size * 0.55, 0, TAU);
  ctx.fill();
  ctx.fillStyle = '#f5f1e6';
  ctx.fillRect(x - size * 0.55, y - size * 0.16, size * 1.1, size * 0.32);
  ctx.fillStyle = pal.decor;
  ctx.beginPath();
  ctx.arc(x, y - size * 0.62, size * 0.16, 0, TAU);
  ctx.fill();
}

function drawSandPatch(ctx, x, y, size, pal, rng) {
  ctx.save();
  ctx.globalAlpha = 0.75;
  ctx.fillStyle = pal.decor;
  ctx.beginPath();
  ctx.ellipse(x, y, size * (1 + rng() * 0.5), size * 0.55, rng() * 0.8 - 0.4, 0, TAU);
  ctx.fill();
  ctx.globalAlpha = 0.5;
  ctx.fillStyle = pal.decor2;
  ctx.beginPath();
  ctx.ellipse(x + size * 0.3, y + size * 0.15, size * 0.55, size * 0.3, 0.3, 0, TAU);
  ctx.fill();
  ctx.restore();
}

function drawPine(ctx, x, y, size, pal) {
  softShadow(ctx, x, y, size * 0.8, size * 0.4);
  ctx.fillStyle = '#4a3521';
  ctx.fillRect(x - size * 0.09, y + size * 0.25, size * 0.18, size * 0.45);
  for (let tier = 0; tier < 3; tier++) {
    const ty = y + size * (0.35 - tier * 0.42);
    const half = size * (0.85 - tier * 0.22);
    ctx.fillStyle = tier % 2 ? pal.decor : pal.decor2;
    ctx.beginPath();
    ctx.moveTo(x - half, ty);
    ctx.lineTo(x + half, ty);
    ctx.lineTo(x, ty - size * 0.75);
    ctx.closePath();
    ctx.fill();
  }
}

function drawRock(ctx, x, y, size, pal, rng) {
  softShadow(ctx, x, y, size * 0.85, size * 0.4);
  ctx.fillStyle = '#6d7186';
  ctx.beginPath();
  const points = 7;
  for (let i = 0; i < points; i++) {
    const a = (i / points) * TAU;
    const r = size * (0.65 + rng() * 0.45);
    const px = x + Math.cos(a) * r;
    const py = y + Math.sin(a) * r * 0.72;
    if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
  }
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,.22)';
  ctx.beginPath();
  ctx.ellipse(x - size * 0.25, y - size * 0.25, size * 0.35, size * 0.18, -0.5, 0, TAU);
  ctx.fill();
  ctx.fillStyle = pal.decor;
  ctx.beginPath();
  ctx.arc(x + size * 0.4, y + size * 0.2, size * 0.14, 0, TAU);
  ctx.fill();
}

function drawRoundTree(ctx, x, y, size, pal, rng) {
  softShadow(ctx, x, y, size * 0.9, size * 0.45);
  ctx.fillStyle = '#4a3521';
  ctx.fillRect(x - size * 0.08, y + size * 0.2, size * 0.16, size * 0.5);
  const blobs = [[0, -0.25, 0.72], [-0.5, 0.05, 0.5], [0.5, 0.05, 0.52], [0.1, -0.65, 0.48]];
  for (const [bx, by, br] of blobs) {
    ctx.fillStyle = rng() > 0.5 ? '#2f7d4f' : '#256b42';
    ctx.beginPath();
    ctx.arc(x + bx * size, y + by * size, br * size, 0, TAU);
    ctx.fill();
  }
  ctx.fillStyle = pal.decor;
  for (let i = 0; i < 4; i++) {
    ctx.beginPath();
    ctx.arc(x + (rng() - 0.5) * size * 1.1, y - size * 0.3 + (rng() - 0.5) * size * 0.7, size * 0.08, 0, TAU);
    ctx.fill();
  }
}

function drawFlowers(ctx, x, y, size, rng) {
  const colours = ['#ef5da8', '#f5b301', '#ffffff', '#8b3fd9'];
  for (let i = 0; i < 9; i++) {
    const fx = x + (rng() - 0.5) * size * 2;
    const fy = y + (rng() - 0.5) * size * 1.2;
    ctx.fillStyle = colours[Math.floor(rng() * colours.length)];
    for (let petal = 0; petal < 5; petal++) {
      const a = (petal / 5) * TAU;
      ctx.beginPath();
      ctx.arc(fx + Math.cos(a) * 5, fy + Math.sin(a) * 5, 4.5, 0, TAU);
      ctx.fill();
    }
    ctx.fillStyle = '#f5b301';
    ctx.beginPath();
    ctx.arc(fx, fy, 3.5, 0, TAU);
    ctx.fill();
  }
}

function drawGear(ctx, x, y, size, pal, rng) {
  softShadow(ctx, x, y, size * 0.9, size * 0.45);
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(rng() * TAU);
  ctx.fillStyle = pal.decor;
  const teeth = 9;
  for (let i = 0; i < teeth; i++) {
    ctx.save();
    ctx.rotate((i / teeth) * TAU);
    ctx.fillRect(size * 0.62, -size * 0.16, size * 0.34, size * 0.32);
    ctx.restore();
  }
  ctx.beginPath();
  ctx.arc(0, 0, size * 0.72, 0, TAU);
  ctx.fill();
  ctx.fillStyle = pal.decor2;
  ctx.beginPath();
  ctx.arc(0, 0, size * 0.44, 0, TAU);
  ctx.fill();
  ctx.fillStyle = pal.bg;
  ctx.beginPath();
  ctx.arc(0, 0, size * 0.22, 0, TAU);
  ctx.fill();
  ctx.restore();
}

function scatterDecor(ctx, track) {
  const { bounds, def, shortcut } = track;
  const pal = def.palette;
  // Deterministic per circuit so the backdrop never reshuffles.
  const seed = def.name.split('').reduce((acc, ch) => acc * 31 + ch.charCodeAt(0), 7);
  const rng = seededRandom(seed);
  const clearOfRoad = track.roadWidth / 2 + 70;
  let placed = 0;
  let attempts = 0;
  while (placed < 120 && attempts < 900) {
    attempts++;
    const x = bounds.minX + 60 + rng() * (bounds.maxX - bounds.minX - 120);
    const y = bounds.minY + 60 + rng() * (bounds.maxY - bounds.minY - 120);
    if (nearestOnTrack(track, x, y).dist < clearOfRoad) continue;
    if (distToSegment(x, y, shortcut.ax, shortcut.ay, shortcut.bx, shortcut.by) < 90) continue;
    const size = 26 + rng() * 30;
    const pick = rng();
    ctx.save();
    ctx.globalAlpha = 0.92;
    if (def.kind === 'harbor') {
      if (pick < 0.45) drawPalm(ctx, x, y, size, pal, rng);
      else if (pick < 0.7) drawBuoy(ctx, x, y, size * 0.8, pal);
      else drawSandPatch(ctx, x, y, size * 1.2, pal, rng);
    } else if (def.kind === 'peaks') {
      if (pick < 0.62) drawPine(ctx, x, y, size, pal);
      else drawRock(ctx, x, y, size, pal, rng);
    } else {
      if (pick < 0.45) drawRoundTree(ctx, x, y, size, pal, rng);
      else if (pick < 0.75) drawFlowers(ctx, x, y, size, rng);
      else drawGear(ctx, x, y, size * 0.9, pal, rng);
    }
    ctx.restore();
    placed++;
  }
}

// --- the tiny shortcut corridor -----------------------------------------

function drawShortcut(ctx, track) {
  const pal = track.def.palette;
  const { ax, ay, bx, by } = track.shortcut;
  const angle = Math.atan2(by - ay, bx - ax);
  const nx = -Math.sin(angle);
  const ny = Math.cos(angle);

  ctx.save();
  ctx.lineCap = 'round';
  // Dirt corridor, narrower than the road: only a shrunk kart fits the gate.
  ctx.strokeStyle = pal.shortcut;
  ctx.lineWidth = 84;
  ctx.beginPath();
  ctx.moveTo(ax, ay);
  ctx.lineTo(bx, by);
  ctx.stroke();
  ctx.strokeStyle = 'rgba(0,0,0,.18)';
  ctx.lineWidth = 84;
  ctx.setLineDash([26, 30]);
  ctx.beginPath();
  ctx.moveTo(ax, ay);
  ctx.lineTo(bx, by);
  ctx.stroke();
  ctx.setLineDash([]);
  // Pale dashed centre line pointing the way through.
  ctx.strokeStyle = 'rgba(255,255,255,.65)';
  ctx.lineWidth = 5;
  ctx.setLineDash([22, 18]);
  ctx.beginPath();
  ctx.moveTo(ax, ay);
  ctx.lineTo(bx, by);
  ctx.stroke();
  ctx.setLineDash([]);

  // Striped gate posts at both mouths of the corridor.
  for (const [gx, gy] of [[ax, ay], [bx, by]]) {
    for (const side of [-52, 52]) {
      const px = gx + nx * side;
      const py = gy + ny * side;
      softShadow(ctx, px, py, 18, 9);
      for (let stripe = 0; stripe < 4; stripe++) {
        ctx.fillStyle = stripe % 2 ? '#f5f1e6' : '#d94b3d';
        ctx.beginPath();
        ctx.arc(px, py, 17 - stripe * 3.5, 0, TAU);
        ctx.fill();
      }
      ctx.fillStyle = '#2b2b33';
      ctx.beginPath();
      ctx.arc(px, py, 4, 0, TAU);
      ctx.fill();
    }
  }

  // Sign beside the corridor midpoint, flipped so it never reads upside down.
  const midX = (ax + bx) / 2 - Math.sin(angle) * -82;
  const midY = (ay + by) / 2 + Math.cos(angle) * -82;
  let textAngle = angle;
  if (Math.cos(textAngle) < 0) textAngle += Math.PI;
  ctx.translate(midX, midY);
  ctx.rotate(textAngle);
  ctx.fillStyle = 'rgba(20,24,32,.88)';
  roundedRect(ctx, -118, -24, 236, 48, 12);
  ctx.fill();
  ctx.strokeStyle = '#ffd166';
  ctx.lineWidth = 3;
  ctx.stroke();
  ctx.fillStyle = '#fff';
  ctx.font = 'bold 27px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('TINY ONLY', -16, 2);
  ctx.fillStyle = '#ffd166';
  ctx.fillText('>>>', 84, 2);
  ctx.restore();
}

// --- road surface ---------------------------------------------------------

function drawRoad(ctx, track) {
  const pal = track.def.palette;
  const samples = track.samples;
  const width = track.roadWidth;

  // Alternating kerb blocks just outside the asphalt.
  const kerbStep = 6;
  ctx.lineCap = 'butt';
  ctx.lineJoin = 'round';
  for (let i = 0; i < samples.length; i += kerbStep) {
    const a = samples[i];
    const b = samples[(i + kerbStep) % samples.length];
    ctx.beginPath();
    ctx.moveTo(a.x, a.y);
    // Walk through the intermediate samples so curves stay smooth.
    for (let k = 1; k <= kerbStep; k++) {
      const p = samples[(i + k) % samples.length];
      ctx.lineTo(p.x, p.y);
    }
    ctx.lineTo(b.x, b.y);
    ctx.lineWidth = width + 30;
    ctx.strokeStyle = (i / kerbStep) % 2 ? pal.kerbA : pal.kerbB;
    ctx.stroke();
  }

  strokeLoop(ctx, samples, width + 12, pal.edge);
  strokeLoop(ctx, samples, width, pal.road);

  // Faint tyre-worn racing line down the middle.
  ctx.save();
  ctx.globalAlpha = 0.16;
  strokeLoop(ctx, samples, width * 0.55, '#000');
  ctx.restore();

  // Dashed centre line.
  ctx.save();
  ctx.strokeStyle = 'rgba(255,255,255,.55)';
  ctx.lineWidth = 6;
  ctx.setLineDash([34, 30]);
  ctx.beginPath();
  ctx.moveTo(samples[0].x, samples[0].y);
  for (let i = 1; i < samples.length; i++) ctx.lineTo(samples[i].x, samples[i].y);
  ctx.closePath();
  ctx.stroke();
  ctx.restore();
}

function drawStartLine(ctx, track) {
  const start = track.samples[0];
  const width = track.roadWidth;
  const cols = 8;
  const rows = 3;
  const depth = 54;
  const cellW = width / cols;
  const cellH = depth / rows;
  ctx.save();
  ctx.translate(start.x, start.y);
  ctx.rotate(start.angle);
  for (let row = 0; row < rows; row++) {
    for (let col = 0; col < cols; col++) {
      ctx.fillStyle = (row + col) % 2 ? '#16161c' : '#f7f7f2';
      ctx.fillRect(-depth / 2 + row * cellH, -width / 2 + col * cellW, cellH + 0.5, cellW + 0.5);
    }
  }
  ctx.strokeStyle = 'rgba(0,0,0,.35)';
  ctx.lineWidth = 3;
  ctx.strokeRect(-depth / 2, -width / 2, depth, width);
  ctx.restore();
}

function drawBoostPads(ctx, track) {
  for (const pad of track.boostPads) {
    ctx.save();
    ctx.translate(pad.x, pad.y);
    ctx.rotate(pad.angle);
    const grad = ctx.createLinearGradient(-60, 0, 60, 0);
    grad.addColorStop(0, '#f26d21');
    grad.addColorStop(1, '#f5b301');
    ctx.fillStyle = grad;
    roundedRect(ctx, -60, -32, 120, 64, 16);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,.85)';
    ctx.lineWidth = 4;
    ctx.stroke();
    ctx.strokeStyle = '#fff';
    ctx.lineWidth = 9;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    for (const cx of [-26, 12]) {
      ctx.beginPath();
      ctx.moveTo(cx - 14, -18);
      ctx.lineTo(cx + 12, 0);
      ctx.lineTo(cx - 14, 18);
      ctx.stroke();
    }
    ctx.restore();
  }
}

export function prerenderTrack(track) {
  const { bounds } = track;
  const canvas = document.createElement('canvas');
  canvas.width = Math.ceil(bounds.maxX - bounds.minX);
  canvas.height = Math.ceil(bounds.maxY - bounds.minY);
  const ctx = canvas.getContext('2d');
  ctx.translate(-bounds.minX, -bounds.minY);
  paintGround(ctx, track);
  scatterDecor(ctx, track);
  drawShortcut(ctx, track);
  drawRoad(ctx, track);
  drawStartLine(ctx, track);
  drawBoostPads(ctx, track);
  track._origin = { x: bounds.minX, y: bounds.minY };
  track._prerender = canvas;
  return canvas;
}

// --- live world layer -----------------------------------------------------

function drawSlick(ctx, slick, time) {
  ctx.save();
  ctx.translate(slick.x, slick.y);
  // Glossy pink melon flesh with a green rind.
  ctx.fillStyle = '#2e8b57';
  ctx.beginPath();
  ctx.ellipse(0, 3, 46, 30, 0.4, 0, TAU);
  ctx.fill();
  ctx.fillStyle = '#ef5da8';
  ctx.beginPath();
  ctx.ellipse(0, 0, 42, 27, 0.4, 0, TAU);
  ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,.5)';
  ctx.beginPath();
  ctx.ellipse(-14, -10, 18, 7, -0.5, 0, TAU);
  ctx.fill();
  ctx.fillStyle = '#3a2430';
  const seeds = [[-18, 4], [-4, -8], [10, 6], [20, -4], [2, 12], [-26, -6]];
  for (const [sx, sy] of seeds) {
    ctx.beginPath();
    ctx.ellipse(sx, sy, 3.4, 5, 0.5, 0, TAU);
    ctx.fill();
  }
  // A slow shine sweep so drivers spot it before they reach it.
  const shine = 0.25 + 0.2 * Math.sin(time * 3 + slick.x * 0.01);
  ctx.globalAlpha = shine;
  ctx.strokeStyle = '#fff';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.ellipse(0, 0, 42, 27, 0.4, Math.PI * 1.05, Math.PI * 1.55);
  ctx.stroke();
  ctx.restore();
}

function drawItemBox(ctx, box, time) {
  const bob = Math.sin(time * 2.6 + (box.phase || 0)) * 6;
  const spin = time * 1.4 + (box.phase || 0);
  ctx.save();
  ctx.translate(box.x, box.y + bob);
  // Ground shadow stays put while the box floats.
  ctx.save();
  ctx.translate(0, 34 - bob);
  ctx.globalAlpha = 0.25;
  ctx.fillStyle = '#000';
  ctx.beginPath();
  ctx.ellipse(0, 0, 26, 10, 0, 0, TAU);
  ctx.fill();
  ctx.restore();

  const half = 26;
  const grad = ctx.createLinearGradient(
    Math.cos(spin) * half, Math.sin(spin) * half,
    -Math.cos(spin) * half, -Math.sin(spin) * half
  );
  grad.addColorStop(0, '#ffd166');
  grad.addColorStop(0.5, '#ef5da8');
  grad.addColorStop(1, '#2470e0');
  ctx.fillStyle = grad;
  roundedRect(ctx, -half, -half, half * 2, half * 2, 12);
  ctx.fill();
  ctx.strokeStyle = '#fff';
  ctx.lineWidth = 4;
  ctx.stroke();
  ctx.strokeStyle = 'rgba(255,255,255,.55)';
  ctx.lineWidth = 2;
  roundedRect(ctx, -half + 7, -half + 7, half * 2 - 14, half * 2 - 14, 8);
  ctx.stroke();

  ctx.fillStyle = '#fff';
  ctx.font = 'bold 34px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('?', -11, 2);

  // A cycling item glyph hints at what might be inside.
  const key = ITEM_KEYS[Math.floor(time * 2 + Math.abs(box.phase || 0)) % ITEM_KEYS.length];
  drawItemIcon(ctx, ITEM_DEFS[key].icon, 13, 1, 22, '#ffffff');
  ctx.restore();
}

function drawParticles(ctx, particles) {
  for (const p of particles) {
    const lifeRatio = Math.max(0, Math.min(1, p.life / (p.maxLife || p.life || 1)));
    const shape = p.shape || p.type || 'spark';
    ctx.save();
    ctx.globalAlpha = shape === 'smoke' ? lifeRatio * 0.35 : Math.min(1, lifeRatio * 1.6);
    ctx.fillStyle = p.color || '#fff';
    if (shape === 'confetti') {
      ctx.translate(p.x, p.y);
      ctx.rotate(p.rot || 0);
      const size = p.size || 6;
      ctx.fillRect(-size / 2, -size / 4, size, size / 2);
    } else if (shape === 'smoke') {
      const radius = (p.size || 8) * (1.6 - lifeRatio * 0.6);
      ctx.beginPath();
      ctx.arc(p.x, p.y, radius, 0, TAU);
      ctx.fill();
    } else {
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.size || 3, 0, TAU);
      ctx.fill();
    }
    ctx.restore();
  }
}

export function drawWorld(ctx, state) {
  const track = state.track;
  if (!track) return;
  if (!track._prerender) prerenderTrack(track);
  const origin = track._origin || { x: track.bounds.minX, y: track.bounds.minY };
  ctx.drawImage(track._prerender, origin.x, origin.y);

  for (const slick of state.slicks || []) drawSlick(ctx, slick, state.time || 0);

  if (state.screen !== 'countdown') {
    for (const box of state.boxes || []) {
      if (box.active) drawItemBox(ctx, box, state.time || 0);
    }
  }

  drawParticles(ctx, state.particles || []);
}

// --- minimap --------------------------------------------------------------

export function drawMinimap(ctx, state, x, y, w, h) {
  const track = state.track;
  if (!track || !track.samples.length) return;

  ctx.save();
  ctx.fillStyle = 'rgba(10,16,26,.72)';
  roundedRect(ctx, x, y, w, h, 14);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,.35)';
  ctx.lineWidth = 2;
  ctx.stroke();

  // Scale from the samples themselves so the loop fills the panel.
  let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
  for (const s of track.samples) {
    if (s.x < minX) minX = s.x;
    if (s.y < minY) minY = s.y;
    if (s.x > maxX) maxX = s.x;
    if (s.y > maxY) maxY = s.y;
  }
  const pad = 16;
  const scale = Math.min((w - pad * 2) / (maxX - minX), (h - pad * 2) / (maxY - minY));
  const offX = x + (w - (maxX - minX) * scale) / 2;
  const offY = y + (h - (maxY - minY) * scale) / 2;
  const mapX = (wx) => offX + (wx - minX) * scale;
  const mapY = (wy) => offY + (wy - minY) * scale;

  ctx.beginPath();
  track.samples.forEach((s, i) => {
    if (i === 0) ctx.moveTo(mapX(s.x), mapY(s.y));
    else ctx.lineTo(mapX(s.x), mapY(s.y));
  });
  ctx.closePath();
  ctx.strokeStyle = 'rgba(255,255,255,.85)';
  ctx.lineWidth = 5;
  ctx.lineJoin = 'round';
  ctx.stroke();
  ctx.strokeStyle = 'rgba(30,40,60,.9)';
  ctx.lineWidth = 2;
  ctx.stroke();

  const sc = track.shortcut;
  ctx.save();
  ctx.strokeStyle = '#ffd166';
  ctx.lineWidth = 3;
  ctx.setLineDash([5, 4]);
  ctx.beginPath();
  ctx.moveTo(mapX(sc.ax), mapY(sc.ay));
  ctx.lineTo(mapX(sc.bx), mapY(sc.by));
  ctx.stroke();
  ctx.restore();

  for (const kart of state.karts || []) {
    if (kart.isPlayer) continue;
    ctx.fillStyle = kart.color;
    ctx.beginPath();
    ctx.arc(mapX(kart.x), mapY(kart.y), 4, 0, TAU);
    ctx.fill();
  }
  const player = state.player;
  if (player) {
    ctx.fillStyle = '#e8322a';
    ctx.beginPath();
    ctx.arc(mapX(player.x), mapY(player.y), 6, 0, TAU);
    ctx.fill();
    ctx.strokeStyle = '#fff';
    ctx.lineWidth = 2.5;
    ctx.stroke();
  }
  ctx.restore();
}
