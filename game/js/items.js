import { applySize } from './size-shift.js';
import { spinKart, kartSpeed } from './kart-physics.js';
import { pointAt } from './track-data.js';

export const ITEM_DEFS = {
  grow: { label: 'GROW', icon: 'grow', color: '#e8322a', desc: 'Huge! Crush rivals' },
  shrink: { label: 'SHRINK', icon: 'shrink', color: '#12b886', desc: 'Tiny! Slip the shortcut' },
  turbo: { label: 'TURBO', icon: 'turbo', color: '#f5b301', desc: 'Big boost' },
  shield: { label: 'SHIELD', icon: 'shield', color: '#2470e0', desc: 'Block one hit' },
  slick: { label: 'MELON SLICK', icon: 'slick', color: '#ef5da8', desc: 'Drop a slippery slick' },
  spring: { label: 'SPRING', icon: 'spring', color: '#8b3fd9', desc: 'Bounce-boost forward' }
};

const ITEM_KEYS = Object.keys(ITEM_DEFS);

// Comeback-weighted: leader gets defensive/utility, last gets growth/speed.
const W_LEADER = { grow: 8, shrink: 0, turbo: 0, shield: 32, slick: 30, spring: 30 };
const W_LAST = { grow: 28, shrink: 24, turbo: 30, shield: 6, slick: 6, spring: 6 };

export function rollItem(position, rng = Math.random) {
  const pos = Math.max(1, Math.min(8, position));
  const t = (pos - 1) / 7;
  let total = 0;
  const weights = {};
  for (const k of ITEM_KEYS) {
    const w = W_LEADER[k] * (1 - t) + W_LAST[k] * t;
    weights[k] = w;
    total += w;
  }
  let r = rng() * total;
  for (const k of ITEM_KEYS) {
    r -= weights[k];
    if (r <= 0) return k;
  }
  return 'shield';
}

export function placeItemBoxes(state) {
  const track = state.track;
  const boxes = [];
  for (const s of track.itemRows) {
    for (const lat of [-96, -48, 0, 48, 96]) {
      const p = pointAt(track, s, lat);
      boxes.push({ x: p.x, y: p.y, s, lat, active: true, respawn: 0, phase: lat });
    }
  }
  state.boxes = boxes;
}

export function positionOf(state, kart) {
  if (state.positions && state.positions.length) {
    const idx = state.positions.indexOf(kart.id);
    if (idx >= 0) return idx + 1;
  }
  const sorted = state.karts.slice().sort((a, b) => b.totalProgress - a.totalProgress);
  return sorted.indexOf(kart) + 1;
}

function burst(state, kart, kind) {
  if (!state.particles) state.particles = [];
  if (kind === 'flame') {
    for (let i = 0; i < 10; i++) {
      const a = kart.angle + Math.PI + (Math.random() - 0.5) * 0.9;
      const sp = 90 + Math.random() * 140;
      state.particles.push({
        x: kart.x - Math.cos(kart.angle) * 34,
        y: kart.y - Math.sin(kart.angle) * 34,
        vx: Math.cos(a) * sp,
        vy: Math.sin(a) * sp,
        life: 0.45,
        maxLife: 0.45,
        color: i % 2 ? '#f5b301' : '#ff6b1a',
        size: 8 + Math.random() * 8,
        type: 'flame'
      });
    }
  } else if (kind === 'ring') {
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2;
      const sp = 120 + Math.random() * 60;
      state.particles.push({
        x: kart.x,
        y: kart.y,
        vx: Math.cos(a) * sp,
        vy: Math.sin(a) * sp,
        life: 0.5,
        maxLife: 0.5,
        color: '#8b3fd9',
        size: 7,
        type: 'ring'
      });
    }
  }
}

export function updateItems(state, dt) {
  const track = state.track;

  // Box respawn
  for (const b of state.boxes || []) {
    if (!b.active) {
      b.respawn -= dt;
      if (b.respawn <= 0) {
        b.active = true;
        b.respawn = 0;
      }
    }
  }

  // Pickup
  for (const kart of state.karts) {
    if (kart.finished) continue;
    if (kart.item || kart.itemRoulette > 0) continue;
    const rad = 44 * Math.max(1, kart.scale * 0.8);
    const rad2 = rad * rad;
    for (const b of state.boxes || []) {
      if (!b.active) continue;
      const dx = b.x - kart.x, dy = b.y - kart.y;
      if (dx * dx + dy * dy < rad2) {
        b.active = false;
        b.respawn = 6;
        kart.itemRoulette = 0.85;
        kart.itemSpinTimer = 0;
        if (kart.isPlayer) state.events.push({ type: 'sfx', name: 'pickup' });
        break;
      }
    }
  }

  // Roulette
  for (const kart of state.karts) {
    if (kart.itemRoulette > 0) {
      kart.itemRoulette -= dt;
      kart.itemSpinTimer = (kart.itemSpinTimer || 0) + dt;
      while (kart.itemSpinTimer >= 0.09) {
        kart.itemSpinTimer -= 0.09;
        const cur = ITEM_KEYS.indexOf(kart.rouletteItem);
        kart.rouletteItem = ITEM_KEYS[(cur + 1 + ITEM_KEYS.length) % ITEM_KEYS.length];
      }
      if (kart.itemRoulette <= 0) {
        kart.itemRoulette = 0;
        kart.item = rollItem(positionOf(state, kart));
        if (kart.isPlayer) state.events.push({ type: 'sfx', name: 'pickup' });
      }
    }
  }

  // Slicks
  const slicks = state.slicks || [];
  for (let i = slicks.length - 1; i >= 0; i--) {
    const sl = slicks[i];
    sl.age += dt;
    if (sl.age > 14) {
      slicks.splice(i, 1);
      continue;
    }
    let removed = false;
    for (const kart of state.karts) {
      if (kart.finished) continue;
      if (kart.springTimer > 0) continue;
      const dx = kart.x - sl.x, dy = kart.y - sl.y;
      if (dx * dx + dy * dy >= 40 * 40) continue;
      if (sl.age <= 1.2 && sl.ownerId === kart.id) continue;

      if (kart.scale > 1.6) {
        // Big karts crush slicks without spinning
        slicks.splice(i, 1);
        removed = true;
        if (kart.isPlayer) state.events.push({ type: 'sfx', name: 'bump' });
        break;
      }

      const side = Math.sign(
        (kart.x - sl.x) * Math.cos(kart.angle + Math.PI / 2) +
        (kart.y - sl.y) * Math.sin(kart.angle + Math.PI / 2)
      ) || 1;
      const spun = spinKart(state, kart, side);
      if (spun) {
        slicks.splice(i, 1);
        removed = true;
        if (kart.isPlayer) {
          state.events.push({ type: 'banner', text: 'MELON SLICK!', sub: 'Slipped!' });
        }
        break;
      }
    }
    if (removed) continue;
  }
}

export function useItem(state, kart) {
  if (!kart.item || kart.itemRoulette > 0) return false;
  const key = kart.item;
  const def = ITEM_DEFS[key];
  if (!def) return false;
  const ev = state.events;

  switch (key) {
    case 'grow':
      applySize(state, kart, 'big', 8);
      ev.push({ type: 'sfx', name: 'grow' });
      break;
    case 'shrink':
      applySize(state, kart, 'tiny', 9);
      ev.push({ type: 'sfx', name: 'shrink' });
      break;
    case 'turbo':
      kart.boostTimer = Math.max(kart.boostTimer || 0, 1.8);
      ev.push({ type: 'sfx', name: 'turbo' });
      burst(state, kart, 'flame');
      break;
    case 'shield':
      kart.shieldTimer = 9;
      ev.push({ type: 'sfx', name: 'shield' });
      break;
    case 'slick':
      state.slicks.push({
        x: kart.x - Math.cos(kart.angle) * 60,
        y: kart.y - Math.sin(kart.angle) * 60,
        ownerId: kart.id,
        age: 0
      });
      ev.push({ type: 'sfx', name: 'slick' });
      break;
    case 'spring':
      kart.springTimer = 0.85;
      kart.boostTimer = Math.max(kart.boostTimer || 0, 0.85);
      kart.invulnTimer = Math.max(kart.invulnTimer || 0, 0.9);
      ev.push({ type: 'sfx', name: 'spring' });
      burst(state, kart, 'ring');
      break;
  }

  if (kart.isPlayer) {
    ev.push({ type: 'banner', text: def.label, sub: def.desc });
  }
  kart.item = null;
  return true;
}

export function drawItemIcon(ctx, icon, x, y, size, color) {
  const s = size / 48;
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(s, s);
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  const c = color || '#ffffff';

  if (icon === 'grow') {
    ctx.fillStyle = c;
    ctx.beginPath();
    ctx.ellipse(0, 12, 17, 10, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = c;
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.moveTo(-14, 2);
    ctx.lineTo(-7, -9);
    ctx.lineTo(0, 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(0, 2);
    ctx.lineTo(7, -9);
    ctx.lineTo(14, 2);
    ctx.stroke();
  } else if (icon === 'shrink') {
    ctx.fillStyle = c;
    ctx.beginPath();
    ctx.ellipse(0, 14, 9, 6, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = c;
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.moveTo(-12, -10);
    ctx.lineTo(-6, 0);
    ctx.lineTo(0, -10);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(0, -10);
    ctx.lineTo(6, 0);
    ctx.lineTo(12, -10);
    ctx.stroke();
  } else if (icon === 'turbo') {
    ctx.fillStyle = c;
    ctx.beginPath();
    ctx.moveTo(0, -21);
    ctx.bezierCurveTo(14, -8, 17, 4, 0, 19);
    ctx.bezierCurveTo(-17, 4, -14, -8, 0, -21);
    ctx.fill();
    ctx.fillStyle = '#fff7cc';
    ctx.beginPath();
    ctx.moveTo(0, -8);
    ctx.bezierCurveTo(7, 0, 7, 8, 0, 13);
    ctx.bezierCurveTo(-7, 8, -7, 0, 0, -8);
    ctx.fill();
  } else if (icon === 'shield') {
    ctx.fillStyle = c;
    ctx.beginPath();
    ctx.moveTo(0, -21);
    ctx.lineTo(17, -12);
    ctx.lineTo(17, 2);
    ctx.quadraticCurveTo(17, 16, 0, 22);
    ctx.quadraticCurveTo(-17, 16, -17, 2);
    ctx.lineTo(-17, -12);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.75)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(0, -14);
    ctx.lineTo(0, 14);
    ctx.stroke();
  } else if (icon === 'slick') {
    ctx.fillStyle = c;
    ctx.beginPath();
    ctx.arc(0, 0, 19, 0, Math.PI);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = '#2f9e44';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.arc(0, 0, 19, 0.12, Math.PI - 0.12);
    ctx.stroke();
    ctx.fillStyle = '#2b2b2b';
    for (const [sx, sy] of [[-8, 7], [0, 11], [8, 7], [-4, 15], [4, 15]]) {
      ctx.beginPath();
      ctx.ellipse(sx, sy, 2.2, 3, 0, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (icon === 'spring') {
    ctx.strokeStyle = c;
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.moveTo(-13, 17);
    ctx.lineTo(13, 17);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(-13, 17);
    ctx.lineTo(13, 10);
    ctx.lineTo(-13, 2);
    ctx.lineTo(13, -6);
    ctx.lineTo(-13, -14);
    ctx.lineTo(13, -20);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(-13, -20);
    ctx.lineTo(13, -20);
    ctx.stroke();
  }

  ctx.restore();
}
