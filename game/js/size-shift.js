export const SIZE_DEFS = {
  normal: { scale: 1, maxSpeed: 365, accel: 310 },
  big: { scale: 2.4, maxSpeed: 345, accel: 285 },
  tiny: { scale: 0.52, maxSpeed: 392, accel: 470 }
};

export function applySize(state, kart, kind, duration) {
  kart.sizeKind = kind;
  kart.sizeTimer = duration;
  const def = SIZE_DEFS[kind] || SIZE_DEFS.normal;
  kart.scale = def.scale * 1.12;
  kart.sizePop = 1.0;
  if (kart.isPlayer) {
    if (kind === 'big') {
      state.events.push({ type: 'banner', text: 'BIG!', sub: 'Crush rivals' });
    } else if (kind === 'tiny') {
      state.events.push({ type: 'banner', text: 'tiny!', sub: 'Fit the shortcut' });
    }
  }
  if (kind === 'big') {
    state.events.push({ type: 'sfx', name: 'grow' });
  } else if (kind === 'tiny') {
    state.events.push({ type: 'sfx', name: 'shrink' });
  }
}

export function updateSize(state, kart, dt) {
  const def = SIZE_DEFS[kart.sizeKind] || SIZE_DEFS.normal;
  const target = def.scale;
  const rate = 3.5;
  kart.scale += (target - kart.scale) * Math.min(1, rate * dt);
  if (kart.sizePop > 0) {
    kart.sizePop = Math.max(0, kart.sizePop - dt * 2.5);
  }
  if (kart.gateMsgTimer > 0) {
    kart.gateMsgTimer -= dt;
  }
  if (kart.sizeTimer > 0) {
    kart.sizeTimer -= dt;
    if (kart.sizeTimer <= 0) {
      kart.sizeTimer = 0;
      if (kart.sizeKind !== 'normal') {
        kart.sizeKind = 'normal';
        kart.sizePop = 1.0;
        if (kart.isPlayer) {
          state.events.push({ type: 'banner', text: 'NORMAL', sub: 'Size reset' });
        }
      }
    }
  }
}

export function canUseShortcut(kart) {
  return kart.sizeKind === 'tiny';
}

export function shortcutGateBlock(state, kart) {
  if (kart.sizeKind === 'tiny') return false;
  const track = state.track;
  if (!track || !track.shortcut) return false;
  const sc = track.shortcut;
  const ax = sc.ax, ay = sc.ay, bx = sc.bx, by = sc.by;
  const dx = bx - ax, dy = by - ay;
  const len = Math.hypot(dx, dy);
  if (len < 1) return false;
  const ux = dx / len, uy = dy / len;

  const checkEndpoint = (ex, ey, dirX, dirY) => {
    const px = kart.x - ex;
    const py = kart.y - ey;
    const along = px * dirX + py * dirY;
    const lat = Math.abs(px * (-dirY) + py * dirX);
    if (Math.abs(along) > 30) return false;
    if (lat > 80) return false;
    const dot = kart.vx * dirX + kart.vy * dirY;
    if (dot <= 0) return false;
    const push = 20;
    kart.x -= dirX * push;
    kart.y -= dirY * push;
    kart.vx *= 0.5;
    kart.vy *= 0.5;
    if (kart.isPlayer) {
      if (!kart.gateMsgTimer || kart.gateMsgTimer <= 0) {
        state.events.push({ type: 'banner', text: 'TINY ONLY!', sub: 'Shrink to fit' });
        kart.gateMsgTimer = 1.5;
      }
    }
    state.events.push({ type: 'sfx', name: 'bump' });
    return true;
  };

  if (checkEndpoint(ax, ay, ux, uy)) return true;
  if (checkEndpoint(bx, by, -ux, -uy)) return true;
  return false;
}
