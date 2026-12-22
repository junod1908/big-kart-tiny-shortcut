const TRACKS = [
  {
    name: 'MELON HARBOR',
    subtitle: 'Sunny docks and a tight hairpin',
    kind: 'harbor',
    palette: {
      bg: '#1b6f7a',
      bgAlt: '#14555e',
      road: '#3d4451',
      edge: '#e8e2d0',
      kerbA: '#d94b3d',
      kerbB: '#f5f1e6',
      decor: '#e6c98a',
      decor2: '#c9a86a',
      shortcut: '#b08a5a'
    },
    control: [
      [850, 450], [1300, 430], [1750, 480], [2100, 800],
      [2000, 1250], [1550, 1400], [1100, 1350], [700, 1400],
      [700, 1750], [1000, 1950], [1300, 1750], [1300, 1100]
    ],
    roadWidth: 250,
    shortcut: { ax: 700, ay: 1600, bx: 1300, by: 1600 },
    boostFractions: [0.18, 0.52, 0.78],
    itemFractions: [0.10, 0.38, 0.66, 0.965]
  },
  {
    name: 'PAPERCLIP PEAKS',
    subtitle: 'Switchbacks in the pines',
    kind: 'peaks',
    palette: {
      bg: '#2e3148',
      bgAlt: '#3b3f5c',
      road: '#4a4e69',
      edge: '#c9c3e6',
      kerbA: '#8e7cc3',
      kerbB: '#e8e4f5',
      decor: '#2f5d50',
      decor2: '#1f4037',
      shortcut: '#6b5b8a'
    },
    control: [
      [750, 700], [730, 1050], [730, 1400], [850, 1750],
      [1200, 1850], [1550, 1800], [1600, 1450], [1600, 1050],
      [1600, 700], [1550, 350], [1100, 200], [750, 350]
    ],
    roadWidth: 250,
    shortcut: { ax: 730, ay: 1050, bx: 1600, by: 1050 },
    boostFractions: [0.15, 0.45, 0.72, 0.90],
    itemFractions: [0.10, 0.38, 0.66, 0.965]
  },
  {
    name: 'CLOCKWORK CLOVER',
    subtitle: 'Four lobes of brass and green',
    kind: 'clover',
    palette: {
      bg: '#1e3b2a',
      bgAlt: '#2a4d38',
      road: '#3d4451',
      edge: '#c9a86a',
      kerbA: '#b08d3c',
      kerbB: '#f0e6c8',
      decor: '#b08d3c',
      decor2: '#8a6d2b',
      shortcut: '#6b5a3a'
    },
    control: [
      [900, 700], [850, 300], [1200, 150], [1550, 300],
      [1600, 700], [2100, 950], [1550, 1200], [1200, 1750],
      [850, 1200], [300, 950]
    ],
    roadWidth: 250,
    shortcut: { ax: 875, ay: 500, bx: 1575, by: 500 },
    boostFractions: [0.20, 0.50, 0.80],
    itemFractions: [0.10, 0.38, 0.66, 0.965]
  }
];

function catmullRom(p0, p1, p2, p3, t) {
  const t2 = t * t;
  const t3 = t2 * t;
  const x = 0.5 * (
    2 * p1[0] +
    (-p0[0] + p2[0]) * t +
    (2 * p0[0] - 5 * p1[0] + 4 * p2[0] - p3[0]) * t2 +
    (-p0[0] + 3 * p1[0] - 3 * p2[0] + p3[0]) * t3
  );
  const y = 0.5 * (
    2 * p1[1] +
    (-p0[1] + p2[1]) * t +
    (2 * p0[1] - 5 * p1[1] + 4 * p2[1] - p3[1]) * t2 +
    (-p0[1] + 3 * p1[1] - 3 * p2[1] + p3[1]) * t3
  );
  return { x, y };
}

export function buildTrack(def) {
  const pts = def.control;
  const n = pts.length;
  const totalSamples = 720;
  const samples = [];
  for (let k = 0; k < totalSamples; k++) {
    const tGlobal = (k / totalSamples) * n;
    const seg = Math.floor(tGlobal) % n;
    const t = tGlobal - Math.floor(tGlobal);
    const p0 = pts[(seg - 1 + n) % n];
    const p1 = pts[seg];
    const p2 = pts[(seg + 1) % n];
    const p3 = pts[(seg + 2) % n];
    const p = catmullRom(p0, p1, p2, p3, t);
    samples.push({ x: p.x, y: p.y, angle: 0, s: 0 });
  }
  let s = 0;
  for (let i = 0; i < totalSamples; i++) {
    const prev = samples[(i - 1 + totalSamples) % totalSamples];
    const next = samples[(i + 1) % totalSamples];
    samples[i].angle = Math.atan2(next.y - prev.y, next.x - prev.x);
    if (i > 0) {
      const dx = samples[i].x - samples[i - 1].x;
      const dy = samples[i].y - samples[i - 1].y;
      s += Math.hypot(dx, dy);
    }
    samples[i].s = s;
  }
  const last = samples[totalSamples - 1];
  const first = samples[0];
  const length = s + Math.hypot(first.x - last.x, first.y - last.y);
  let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
  for (const p of samples) {
    if (p.x < minX) minX = p.x;
    if (p.y < minY) minY = p.y;
    if (p.x > maxX) maxX = p.x;
    if (p.y > maxY) maxY = p.y;
  }
  const bounds = {
    minX: minX - 500,
    minY: minY - 500,
    maxX: maxX + 500,
    maxY: maxY + 500
  };
  const track = {
    def,
    samples,
    length,
    bounds,
    roadWidth: def.roadWidth,
    shortcut: def.shortcut,
    boostPads: [],
    itemRows: def.itemFractions.map(f => f * length)
  };
  track.boostPads = def.boostFractions.map(f => {
    const sPos = f * length;
    const p = pointAt(track, sPos, 0);
    return { x: p.x, y: p.y, angle: p.angle, s: sPos };
  });
  return track;
}

export function pointAt(track, s, lat = 0) {
  const len = track.length;
  s = ((s % len) + len) % len;
  const samples = track.samples;
  const n = samples.length;
  let lo = 0, hi = n - 1;
  while (lo < hi) {
    const mid = (lo + hi + 1) >> 1;
    if (samples[mid].s <= s) lo = mid;
    else hi = mid - 1;
  }
  const i = lo;
  const j = (i + 1) % n;
  const s0 = samples[i].s;
  let s1 = samples[j].s;
  if (j === 0) s1 = len;
  const segLen = s1 - s0;
  const t = segLen > 0 ? (s - s0) / segLen : 0;
  const p0 = samples[i];
  const p1 = samples[j];
  const x = p0.x + (p1.x - p0.x) * t;
  const y = p0.y + (p1.y - p0.y) * t;
  let a0 = p0.angle;
  let a1 = p1.angle;
  let da = a1 - a0;
  while (da > Math.PI) da -= Math.PI * 2;
  while (da < -Math.PI) da += Math.PI * 2;
  const angle = a0 + da * t;
  const nx = -Math.sin(angle);
  const ny = Math.cos(angle);
  return { x: x + nx * lat, y: y + ny * lat, angle };
}

export function nearestOnTrack(track, x, y, hintIdx) {
  const samples = track.samples;
  const n = samples.length;
  let bestIdx = 0;
  let bestDist2 = Infinity;
  // With a hint (a kart's last sample), search a window around it first so
  // parallel straights cannot steal progress; fall back to full search only
  // when the kart is far from that window (shortcut exit, recovery).
  if (hintIdx !== undefined && hintIdx !== null && isFinite(hintIdx)) {
    for (let k = -110; k <= 110; k += 2) {
      const i = ((hintIdx + k) % n + n) % n;
      const dx = x - samples[i].x;
      const dy = y - samples[i].y;
      const d2 = dx * dx + dy * dy;
      if (d2 < bestDist2) { bestDist2 = d2; bestIdx = i; }
    }
    if (bestDist2 < 260 * 260) {
      let best = bestIdx; let bd = Infinity;
      for (let k = -3; k <= 3; k++) {
        const i = ((bestIdx + k) % n + n) % n;
        const dx = x - samples[i].x; const dy = y - samples[i].y;
        const d2 = dx * dx + dy * dy;
        if (d2 < bd) { bd = d2; best = i; }
      }
      const p = samples[best];
      const dx = x - p.x; const dy = y - p.y;
      const nx = -Math.sin(p.angle); const ny = Math.cos(p.angle);
      return { idx: best, s: p.s, dist: Math.sqrt(bd), lat: dx * nx + dy * ny };
    }
    bestDist2 = Infinity;
  }
  for (let i = 0; i < n; i += 6) {
    const dx = x - samples[i].x;
    const dy = y - samples[i].y;
    const d2 = dx * dx + dy * dy;
    if (d2 < bestDist2) {
      bestDist2 = d2;
      bestIdx = i;
    }
  }
  let best = bestIdx;
  bestDist2 = Infinity;
  for (let k = -6; k <= 6; k++) {
    const i = (bestIdx + k + n) % n;
    const dx = x - samples[i].x;
    const dy = y - samples[i].y;
    const d2 = dx * dx + dy * dy;
    if (d2 < bestDist2) {
      bestDist2 = d2;
      best = i;
    }
  }
  const p = samples[best];
  const dx = x - p.x;
  const dy = y - p.y;
  const dist = Math.sqrt(bestDist2);
  const nx = -Math.sin(p.angle);
  const ny = Math.cos(p.angle);
  const lat = dx * nx + dy * ny;
  return { idx: best, s: p.s, dist, lat };
}

export function distToSegment(x, y, ax, ay, bx, by) {
  const abx = bx - ax;
  const aby = by - ay;
  const apx = x - ax;
  const apy = y - ay;
  const abLen2 = abx * abx + aby * aby;
  let t = abLen2 > 0 ? (apx * abx + apy * aby) / abLen2 : 0;
  t = Math.max(0, Math.min(1, t));
  const cx = ax + abx * t;
  const cy = ay + aby * t;
  const dx = x - cx;
  const dy = y - cy;
  return { dist: Math.hypot(dx, dy), t, cx, cy };
}

export function isOnShortcut(track, x, y) {
  const sc = track.shortcut;
  const res = distToSegment(x, y, sc.ax, sc.ay, sc.bx, sc.by);
  return res.dist <= 40;
}

export function surfaceAt(track, x, y, kart, near) {
  let n = near;
  if (!n) {
    n = nearestOnTrack(track, x, y);
    if (kart) kart._near = n;
  }
  if (n.dist <= track.roadWidth / 2) return 'road';
  if (kart && kart.sizeKind === 'tiny' && isOnShortcut(track, x, y)) return 'shortcut';
  return 'offroad';
}

export function seededRandom(seed) {
  let a = seed >>> 0;
  return function () {
    a |= 0;
    a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export { TRACKS };
