import { TRACKS, buildTrack, pointAt } from './track-data.js';
import { RACER_DEFS, createKart, updateKart, collideKarts } from './kart-physics.js';
import { aiInput } from './ai-racers.js';
import { placeItemBoxes, updateItems, useItem } from './items.js';
import { updateSize } from './size-shift.js';

export const CUP_POINTS = [10, 8, 6, 5, 4, 3, 2, 1];

const EMPTY_INPUT = { up: false, down: false, left: false, right: false, drift: false, useItem: false };
const CONFETTI_COLORS = ['#ff4d6d', '#ffd166', '#06d6a0', '#4cc9f0', '#f72585', '#ffffff', '#ff9f1c'];

function pushSfx(state, name) {
  state.events.push({ type: 'sfx', name });
}

function setBanner(state, text, sub = '', timer = 2.2) {
  state.banner.text = text;
  state.banner.sub = sub;
  state.banner.timer = timer;
  state.events.push({ type: 'banner', text, sub });
}

function makeKart(def, id, isPlayer) {
  let k = null;
  try { k = createKart(def, id, isPlayer); } catch (e) {}
  if (!k || k.id !== id) {
    let k2 = null;
    try { k2 = createKart(id, def, isPlayer); } catch (e) {}
    if (k2) k = k2;
  }
  if (!k) k = {};

  k.id = id;
  k.isPlayer = !!isPlayer;
  k.name = typeof k.name === 'string' && k.name ? k.name : (def.name || ('RACER ' + (id + 1)));
  k.color = k.color || def.color || '#ffffff';
  k.dark = k.dark || def.dark || '#333333';
  k.personality = k.personality || def.personality || {
    skill: 0.7, aggression: 0.5, lineOffset: 0, itemDelay: 2, shortcutFan: 0.4
  };

  const defaults = {
    x: 0, y: 0, vx: 0, vy: 0, angle: 0, steer: 0,
    driftDir: 0, driftCharge: 0, driftTier: 0, drifting: false,
    boostTimer: 0, spinTimer: 0, spinDir: 1, invulnTimer: 0,
    sizeKind: 'normal', sizeTimer: 0, scale: 1,
    item: null, itemRoulette: null, itemSpinTimer: 0, rouletteItem: null,
    shieldTimer: 0, springTimer: 0, lap: 1, totalProgress: 0,
    sPos: 0, prevS: 0, sampleIdx: 0, lat: 0,
    finished: false, finishTime: 0, offroad: false, position: 0,
    stuckTimer: 0, recoverTimer: 0, gateMsgTimer: 0,
    aiItemTimer: 4 + id, aiSeed: id * 1.37
  };
  for (const key in defaults) {
    if (k[key] === undefined) k[key] = defaults[key];
  }
  if (k.baseSkill === undefined) k.baseSkill = k.personality.skill ?? 0.7;
  return k;
}

function updateCamera(state, dt) {
  const p = state.player;
  if (!p) return;
  const tx = p.x + p.vx * 0.35;
  const ty = p.y + p.vy * 0.35;
  const k = 1 - Math.exp(-4 * dt);
  state.camera.x += (tx - state.camera.x) * k;
  state.camera.y += (ty - state.camera.y) * k;

  const zt = p.sizeKind === 'big' ? 0.82 : p.sizeKind === 'tiny' ? 1.12 : 1.0;
  state.camera.zoom += (zt - state.camera.zoom) * (1 - Math.exp(-3 * dt));
  state.camera.zoom = Math.max(0.7, Math.min(1.3, state.camera.zoom));
}

function updateParticles(state, dt) {
  const out = [];
  for (const p of state.particles) {
    p.life -= dt;
    if (p.life <= 0) continue;

    if (p.shape === 'confetti') p.vy += 260 * dt;
    else if (p.gravity) p.vy += p.gravity * dt;

    const drag = p.drag ?? 0.98;
    const d = Math.pow(drag, dt * 60);
    p.vx *= d;
    p.vy *= d;
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    if (p.rotSpeed) p.rot = (p.rot || 0) + p.rotSpeed * dt;
    out.push(p);
  }
  state.particles = out;
}

function awardCup(state) {
  if (!state.cup.active || state._cupAwarded) return;
  state._cupAwarded = true;
  computePositions(state);
  state.positions.forEach((id, i) => {
    state.cup.points[id] = (state.cup.points[id] || 0) + (CUP_POINTS[i] || 0);
  });
}

function callCollide(state, dt) {
  collideKarts(state, dt);
}

export function createGame() {
  const trackDef = TRACKS[0];
  const track = buildTrack(trackDef);
  return {
    screen: 'menu',
    trackIndex: 0,
    trackDef,
    track,
    karts: [],
    player: null,
    boxes: [],
    slicks: [],
    particles: [],
    banner: { text: '', sub: '', timer: 0 },
    time: 0,
    raceTime: 0,
    countdown: 0,
    camera: { x: 0, y: 0, zoom: 1, shake: 0 },
    cup: { points: [0, 0, 0, 0, 0, 0, 0, 0], raceIndex: 0, active: false },
    events: [],
    positions: [],
    demo: false,
    finalLapShown: false,
    finishedCount: 0,
    finishDelay: 0,
    message: ''
  };
}

export function setupRace(state, trackIndex) {
  state.trackIndex = trackIndex;
  state.trackDef = TRACKS[trackIndex];
  state.track = buildTrack(state.trackDef);

  state.karts = [];
  state.player = null;
  state.boxes = [];
  state.slicks = [];
  state.particles = [];
  state.events = [];
  state.positions = [];
  state.finishedCount = 0;
  state.finalLapShown = false;
  state.finishDelay = 0;
  state.message = '';
  state._prevPlayerLap = 1;
  state._cupAwarded = false;

  const track = state.track;
  const L = track.length;
  const aiSlots = [3, 0, 6, 1, 4, 2, 7];
  const playerSlot = 5;

  for (let id = 0; id < 8; id++) {
    const def = RACER_DEFS[id] || {
      name: 'RACER ' + (id + 1),
      color: '#ffffff',
      dark: '#333333',
      personality: { skill: 0.7, aggression: 0.5, lineOffset: 0, itemDelay: 2, shortcutFan: 0.4 }
    };
    const isPlayer = id === 0;
    const k = makeKart(def, id, isPlayer);

    const slot = isPlayer ? playerSlot : aiSlots[id - 1];
    const row = Math.floor(slot / 2);
    const col = slot % 2;
    const s = -70 - row * 95;
    const lat = col ? -58 : 58;
    const ss = ((s % L) + L) % L;
    const p = pointAt(track, ss);
    const nx = Math.cos(p.angle + Math.PI / 2);
    const ny = Math.sin(p.angle + Math.PI / 2);

    k.x = p.x + nx * lat;
    k.y = p.y + ny * lat;
    k.angle = p.angle;
    k.vx = 0;
    k.vy = 0;
    k.lat = lat;
    k.sPos = ss;
    k.prevS = ss;
    k.sampleIdx = Math.floor((ss / L) * track.samples.length) % track.samples.length;
    k.totalProgress = s;
    k.lap = 1;
    k.finished = false;
    k.finishTime = 0;
    k.offroad = false;
    k.position = 0;
    k.aiSeed = id * 1.37;
    k.aiItemTimer = 4 + id;
    k.baseSkill = k.baseSkill ?? k.personality.skill ?? 0.7;

    state.karts.push(k);
    if (isPlayer) state.player = k;
  }

  placeItemBoxes(state);
  computePositions(state);

  state.screen = 'countdown';
  state.countdown = 3.999;
  state.raceTime = 0;
  state.banner.text = state.trackDef.name || 'RACE';
  state.banner.sub = '3 LAPS • TINY SHORTCUT';
  state.banner.timer = 2.5;
  state.events.push({ type: 'banner', text: state.banner.text, sub: state.banner.sub });

  const p = state.player;
  state.camera.x = p.x;
  state.camera.y = p.y;
  state.camera.zoom = 1;
  state.camera.shake = 0;
}

export function startCup(state) {
  state.cup.points = [0, 0, 0, 0, 0, 0, 0, 0];
  state.cup.raceIndex = 0;
  state.cup.active = true;
  setupRace(state, 0);
}

export function nextRace(state) {
  if (state.cup.active && state.cup.raceIndex < 2) {
    state.cup.raceIndex++;
    setupRace(state, state.cup.raceIndex);
  } else {
    state.screen = 'menu';
    state.cup.active = false;
  }
}

export function computePositions(state) {
  const arr = state.karts.slice().sort((a, b) => {
    if (a.finished && b.finished) return a.finishTime - b.finishTime;
    if (a.finished) return -1;
    if (b.finished) return 1;
    if (b.totalProgress !== a.totalProgress) return b.totalProgress - a.totalProgress;
    return a.id - b.id;
  });
  state.positions = arr.map(k => k.id);
  arr.forEach((k, i) => { k.position = i + 1; });
}

export function standings(state) {
  return state.positions.map(id => {
    const k = state.karts.find(x => x.id === id);
    return { ...k, cupPoints: state.cup.points[id] || 0 };
  });
}

export function spawnConfetti(state, x, y, n = 90) {
  for (let i = 0; i < n; i++) {
    const life = 1.6 + Math.random();
    state.particles.push({
      x,
      y,
      vx: (Math.random() - 0.5) * 420,
      vy: -120 - Math.random() * 260,
      life,
      maxLife: life,
      size: 5 + Math.random() * 4,
      color: CONFETTI_COLORS[(Math.random() * CONFETTI_COLORS.length) | 0],
      shape: 'confetti',
      rot: Math.random() * Math.PI * 2,
      rotSpeed: (Math.random() - 0.5) * 12,
      drag: 0.985,
      gravity: 260
    });
  }
}

export function updateRace(state, playerInput, dt) {
  dt = Math.min(dt, 0.05);
  state.time += dt;

  if (state.banner.timer > 0) {
    state.banner.timer -= dt;
    if (state.banner.timer <= 0) {
      state.banner.timer = 0;
      state.banner.text = '';
      state.banner.sub = '';
    }
  }

  updateParticles(state, dt);

  state.camera.shake *= Math.exp(-5 * dt);
  if (state.camera.shake < 0.05) state.camera.shake = 0;

  if (state.screen === 'countdown') {
    const before = Math.ceil(state.countdown);
    state.countdown -= dt;
    const after = Math.ceil(state.countdown);

    if (after !== before && after > 0) pushSfx(state, 'count');

    if (state.countdown <= 0) {
      state.countdown = 0;
      state.screen = 'race';
      setBanner(state, 'GO!', '', 1.2);
      pushSfx(state, 'go');
    }

    for (const k of state.karts) updateSize(state, k, dt);
    updateCamera(state, dt);
    return;
  }

  if (state.screen !== 'race') return;

  state.raceTime += dt;

  for (const k of state.karts) {
    let input;
    if (k.isPlayer) {
      input = state.demo ? aiInput(state, k, dt) : (playerInput || EMPTY_INPUT);
    } else {
      input = aiInput(state, k, dt);
    }

    if (input && input.useItem) useItem(state, k);

    if (!k.isPlayer || state.demo) {
      k.aiItemTimer -= dt;
      if (k.aiItemTimer <= 0) {
        if (k.item) {
          useItem(state, k);
          const delay = k.personality.itemDelay || 2;
          k.aiItemTimer = delay * (0.7 + Math.random() * 0.8);
        } else {
          k.aiItemTimer = 1.2;
        }
      }
    }

    updateSize(state, k, dt);
    updateKart(state, k, input, dt);

    // Stagnation recovery: a kart circling or wedged for 2.5s is put back
    // on the racing line (standard kart-game respawn), never forward.
    if (!k.finished && state.raceTime > 4) {
      if (k._stagT === undefined || state.raceTime - k._stagT >= 2.5) {
        if (k._stagT !== undefined && k.totalProgress - (k._stagProg ?? k.totalProgress) < 55) {
          const c = pointAt(state.track, k.sPos, 0);
          k.x = c.x; k.y = c.y; k.angle = c.angle;
          k.vx = 0; k.vy = 0; k.spinTimer = 0; k.drifting = false;
          k.invulnTimer = Math.max(k.invulnTimer, 1.2);
          k.prevS = k.sPos;
          if (k.isPlayer) { state.camera.x = k.x; state.camera.y = k.y; }
          if (k.isPlayer && !state.demo) state.events.push({ type: 'banner', text: 'BACK ON TRACK', sub: '' });
        }
        k._stagT = state.raceTime;
        k._stagProg = k.totalProgress;
      }
    }
  }

  callCollide(state, dt);
  updateItems(state, dt);
  computePositions(state);

  const player = state.player;
  if (player) {
    if (player.lap > state._prevPlayerLap) {
      if (player.lap === 2) setBanner(state, 'LAP 2', '', 1.6);
      if (player.lap >= 3 && !state.finalLapShown) {
        state.finalLapShown = true;
        setBanner(state, 'FINAL LAP!', '', 2.0);
        pushSfx(state, 'finalLap');
      }
      state._prevPlayerLap = player.lap;
    }
  }

  const finishLine = 3 * state.track.length;
  for (const k of state.karts) {
    if (!k.finished && k.totalProgress >= finishLine) {
      k.finished = true;
      k.finishTime = state.raceTime;
      state.finishedCount++;

      if (k.isPlayer) {
        setBanner(state, 'FINISH!', '', 2.2);
        pushSfx(state, 'finish');
        state.events.push({ type: 'confetti', x: k.x, y: k.y });
        spawnConfetti(state, k.x, k.y, 90);
        awardCup(state);
        state.finishDelay = 2.2;
      }
    }
  }

  if (state.finishDelay > 0) {
    state.finishDelay -= dt;
    if (state.finishDelay <= 0) {
      state.finishDelay = 0;
      state.screen = 'finish';
    }
  }

  if (state.screen === 'race' && player && !player.finished && state.raceTime > 420) {
    state.screen = 'finish';
    awardCup(state);
  }

  updateCamera(state, dt);
}
