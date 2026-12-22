import { TRACKS, buildTrack, pointAt } from './track-data.js';
import { createGame, setupRace, startCup, nextRace, updateRace, computePositions, spawnConfetti, CUP_POINTS } from './race-state.js';
import { prerenderTrack, drawWorld } from './render-track.js';
import { drawKarts } from './render-karts.js';
import { kartSpeed } from './kart-physics.js';
import { createAudio, ensureAudio, toggleMute, playSfx, setEngine } from './audio.js';
import { applySize } from './size-shift.js';
import { drawHud, drawMenu, drawFinish, MENU_LAYOUT, FINISH_LAYOUT } from './hud.js';

const W = 1280, H = 720;
const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
canvas.width = W; canvas.height = H;

const params = new URLSearchParams(location.search);
const shotMode = params.get('shot');
const demoMode = params.get('demo') === '1';
const speedParam = parseFloat(params.get('speed') || '1');
const timeScale = Math.max(0.1, Math.min(6, isFinite(speedParam) ? speedParam : 1));

const state = createGame(canvas);
if (!state.screen) state.screen = 'menu';
if (!state.trackIndex) state.trackIndex = 0;
if (!state.cup) state.cup = { points: new Array(8).fill(0), raceIndex: 0 };
if (!state.cup.points) state.cup.points = new Array(8).fill(0);
if (!state.events) state.events = [];
if (!state.particles) state.particles = [];
if (!state.banner) state.banner = { text: '', sub: '', timer: 0 };
if (!state.camera) state.camera = { x: 640, y: 360, zoom: 1, shake: 0 };
window.__game = state;

const audio = createAudio();
const keys = new Set();
const pressed = new Set();
let clickUse = false;
let hover = { card: null, button: null };
let lastScreen = '';
let firstRender = true;

function resize() {
  const s = Math.min(innerWidth / W, innerHeight / H);
  canvas.style.width = (W * s) + 'px';
  canvas.style.height = (H * s) + 'px';
}
addEventListener('resize', resize);
resize();

function ensureTrack() {
  if (!state.track) {
    const def = TRACKS[state.trackIndex] || TRACKS[0];
    state.track = buildTrack(def);
    state.trackDef = state.track.def || def;
  }
}

function ensurePrerender() {
  ensureTrack();
  const key = state.trackIndex + ':' + (state.track.length || 0);
  if (!state.track._prerender || state._prerenderKey !== key) {
    state.track._prerender = prerenderTrack(state.track);
    state._prerenderKey = key;
  }
}

function placeKart(kart, s, lat, totalProgress, lap) {
  ensureTrack();
  const L = state.track.length;
  const ss = ((s % L) + L) % L;
  const pt = pointAt(state.track, ss);
  const nx = -Math.sin(pt.angle), ny = Math.cos(pt.angle);
  kart.x = pt.x + nx * lat;
  kart.y = pt.y + ny * lat;
  kart.angle = pt.angle;
  kart.vx = 0; kart.vy = 0;
  kart.steer = 0; kart.driftDir = 0; kart.driftCharge = 0; kart.driftTier = 0; kart.drifting = false;
  kart.boostTimer = 0; kart.spinTimer = 0; kart.spinDir = 1; kart.invulnTimer = 0;
  kart.shieldTimer = 0; kart.springTimer = 0;
  kart.sizeKind = 'normal'; kart.scale = 1; kart.sizeTimer = 0;
  kart.item = null; kart.itemRoulette = null; kart.itemSpinTimer = 0;
  kart.lap = lap ?? (Math.floor((totalProgress ?? ss) / L) + 1);
  kart.totalProgress = totalProgress ?? ss;
  kart.sPos = ss; kart.lat = lat;
  const n = state.track.samples?.length || 1;
  kart.sampleIdx = Math.floor(ss / L * n) % n;
  kart.finished = false; kart.finishTime = 0; kart.offroad = false;
  return kart;
}

function forcePlayerFirst(p) {
  if (state.positions && state.positions[0] !== p.id) {
    state.positions = [p.id, ...state.positions.filter(id => id !== p.id)];
  }
}

function setupShot(shot) {
  setupRace(state, 0);
  ensureTrack();
  state.paused = false;
  state.frozen = true;
  state.banner = { text: '', sub: '', timer: 0 };
  const L = state.track.length;
  const p = state.player;
  const rivals = state.karts.filter(k => k !== p);

  if (shot === 'cover') {
    state.screen = 'race';
    state.raceTime = 74.2;
    state.countdown = 0;
    const ps = 170;
    placeKart(p, ps, -20, L + ps, 2);
    p.vx = Math.cos(p.angle) * 390; p.vy = Math.sin(p.angle) * 390;
    p.sizeKind = 'big'; p.scale = 2.4; p.sizeTimer = 6.4;
    p.item = 'shrink'; p.boostTimer = 0.6; p.lap = 2; p.totalProgress = L + ps;
    const lats = [70, -75, 30, -60, 85, -20, 0];
    const offs = [280, 430, 580, 740, 900, 1060, 1220];
    rivals.forEach((k, i) => {
      const s = ps - offs[i];
      const tp = L + s;
      placeKart(k, s, lats[i % lats.length], tp, 2);
      if (i === 0 || i === 2) { k.sizeKind = 'tiny'; k.scale = 0.52; k.sizeTimer = 5; }
      k.vx = Math.cos(k.angle) * 340; k.vy = Math.sin(k.angle) * 340;
      k.lap = 2; k.totalProgress = tp;
    });
    computePositions(state);
    forcePlayerFirst(p);
    state.camera.x = p.x + Math.cos(p.angle) * 70;
    state.camera.y = p.y + Math.sin(p.angle) * 70;
    state.camera.zoom = 1.42; state.camera.shake = 0;
    if (state.boxes) state.boxes.forEach(b => {
      if (b.s > L * 0.06 && b.s < L * 0.14) { b.active = true; b.respawn = 0; }
    });
  } else if (shot === 'grid') {
    state.screen = 'countdown';
    state.countdown = 2.4;
    state.raceTime = 0;
    let cx = 0, cy = 0;
    state.karts.forEach(k => { cx += k.x; cy += k.y; });
    cx /= state.karts.length; cy /= state.karts.length;
    state.camera.x = cx; state.camera.y = cy - 40; state.camera.zoom = 0.94; state.camera.shake = 0;
  } else if (shot === 'tiny') {
    state.screen = 'race';
    state.raceTime = 42.6;
    state.countdown = 0;
    const sc = state.track.shortcut;
    p.x = (sc.ax + sc.bx) / 2;
    p.y = (sc.ay + sc.by) / 2;
    p.angle = Math.atan2(sc.by - sc.ay, sc.bx - sc.ax);
    p.vx = Math.cos(p.angle) * 320; p.vy = Math.sin(p.angle) * 320;
    p.sizeKind = 'tiny'; p.scale = 0.52; p.sizeTimer = 5;
    p.item = 'turbo'; p.lap = 2;
    p.totalProgress = L + L * 0.55;
    p.sPos = p.totalProgress % L; p.lat = 0;
    p.finished = false; p.boostTimer = 0; p.spinTimer = 0; p.invulnTimer = 0;
    p.shieldTimer = 0; p.springTimer = 0; p.driftCharge = 0; p.driftTier = 0; p.drifting = false;
    const base = p.totalProgress;
    rivals.forEach((k, i) => {
      let tp;
      if (i === 0) tp = base - 160;
      else if (i === 1) tp = base + 120;
      else if (i === 2) tp = base + 60;
      else tp = base - 80 - (i - 3) * 70;
      const lat = i === 0 ? 0 : [40, -50, 60, -30, 20, -70][i % 6];
      placeKart(k, tp % L, lat, tp, 2);
      if (i === 0) { k.sizeKind = 'big'; k.scale = 1.8; k.sizeTimer = 5; }
      k.lap = 2; k.totalProgress = tp;
    });
    computePositions(state);
    state.camera.x = p.x + 90; state.camera.y = p.y - 30; state.camera.zoom = 1.12; state.camera.shake = 0;
  } else if (shot === 'finish') {
    state.screen = 'finish';
    state.raceTime = 112.8;
    state.countdown = 0;
    placeKart(p, 140, 0, 3 * L + 140, 3);
    p.vx = Math.cos(p.angle) * 300; p.vy = Math.sin(p.angle) * 300;
    p.finished = true; p.finishTime = 112.8; p.lap = 3;
    p.sizeKind = 'normal'; p.scale = 1; p.sizeTimer = 0; p.item = null; p.boostTimer = 0;
    rivals.forEach((k, i) => {
      const tp = 3 * L + 80 - i * 70;
      placeKart(k, tp % L, [-40, 30, -20, 50, -60, 10, 0][i % 7], tp, 3);
      k.finished = tp >= 3 * L;
      k.finishTime = k.finished ? 112.8 - (i + 1) * 0.4 : 0;
      k.lap = 3; k.totalProgress = tp;
    });
    computePositions(state);
    forcePlayerFirst(p);
    state.cup.raceIndex = 0;
    state.cup.points = state.cup.points || new Array(8).fill(0);
    state.positions.forEach((id, i) => {
      state.cup.points[id] = (state.cup.points[id] || 0) + (CUP_POINTS[i] || 0);
    });
    state.camera.x = p.x; state.camera.y = p.y; state.camera.zoom = 1.15; state.camera.shake = 0;
    for (let i = 0; i < 2; i++) spawnConfetti(state, p.x + (Math.random() - 0.5) * 80, p.y + (Math.random() - 0.5) * 80);
  }
  state.events.length = 0;
  state.banner = { text: '', sub: '', timer: 0 };
  state.frozen = true;
}

if (shotMode) setupShot(shotMode);
else if (demoMode) { startCup(state); state.demo = true; state.frozen = false; }

function getInput() {
  return {
    up: keys.has('KeyW') || keys.has('ArrowUp'),
    down: keys.has('KeyS') || keys.has('ArrowDown'),
    left: keys.has('KeyA') || keys.has('ArrowLeft'),
    right: keys.has('KeyD') || keys.has('ArrowRight'),
    drift: keys.has('ShiftLeft') || keys.has('ShiftRight') || keys.has('Space'),
    useItem: pressed.has('KeyE') || clickUse
  };
}

function updateParticles(dt) {
  if (!state.particles) return;
  for (const p of state.particles) {
    p.x += (p.vx || 0) * dt;
    p.y += (p.vy || 0) * dt;
    p.vy = (p.vy || 0) + (p.gravity || 0) * dt;
    p.rot = (p.rot || 0) + (p.vr || 0) * dt;
    if (p.life !== undefined) p.life -= dt;
  }
  state.particles = state.particles.filter(p => p.life === undefined || p.life > 0);
}

function update(dt, input) {
  if (state.paused) return;
  if (state.frozen) {
    state.time = (state.time || 0) + dt;
    updateParticles(dt);
    if (state.banner && state.banner.timer > 0) state.banner.timer = Math.max(0, state.banner.timer - dt);
    return;
  }
  if (state.screen === 'menu') {
    state.time = (state.time || 0) + dt;
    updateParticles(dt);
    return;
  }
  updateRace(state, input, dt);
}

function consumeEvents() {
  if (!state.events || !state.events.length) return;
  const evs = state.events.splice(0);
  for (const e of evs) {
    if (e.type === 'sfx') playSfx(audio, e.name);
    else if (e.type === 'banner') state.banner = { text: e.text, sub: e.sub || '', timer: 2.2 };
    else if (e.type === 'confetti') spawnConfetti(state, e.x, e.y);
  }
}

function drawPaused() {
  ctx.fillStyle = 'rgba(4,12,20,.62)';
  ctx.fillRect(0, 0, W, H);
  ctx.font = 'bold 96px Arial, sans-serif';
  ctx.textAlign = 'center';
  ctx.lineWidth = 10;
  ctx.strokeStyle = 'rgba(0,0,0,.8)';
  ctx.strokeText('PAUSED', 640, 360);
  ctx.fillStyle = '#fff';
  ctx.fillText('PAUSED', 640, 360);
  ctx.font = 'bold 28px Arial, sans-serif';
  ctx.fillStyle = '#bfe9ff';
  ctx.fillText('P / ESC resume', 640, 410);
}

function render() {
  ctx.clearRect(0, 0, W, H);
  if (state.screen === 'menu') {
    drawMenu(ctx, state, hover);
  } else {
    ensurePrerender();
    const cam = state.camera || { x: 640, y: 360, zoom: 1, shake: 0 };
    const sh = cam.shake || 0;
    const sx = (Math.random() - 0.5) * sh * 14;
    const sy = (Math.random() - 0.5) * sh * 14;
    ctx.save();
    ctx.translate(640, 360);
    ctx.scale(cam.zoom || 1, cam.zoom || 1);
    ctx.translate(-(cam.x || 0) + sx, -(cam.y || 0) + sy);
    drawWorld(ctx, state);
    drawKarts(ctx, state);
    ctx.restore();
    drawHud(ctx, state);
    if (state.screen === 'finish') drawFinish(ctx, state);
    if (state.paused) drawPaused();
  }

  if (state.screen !== lastScreen) {
    lastScreen = state.screen;
    const el = document.getElementById('status');
    if (el) {
      el.textContent = state.screen === 'menu' ? 'Main menu. Choose a track and start a race.' :
        state.screen === 'countdown' ? 'Race countdown.' :
        state.screen === 'finish' ? 'Race finished. Standings shown.' : 'Race in progress.';
    }
  }
  if (shotMode && firstRender) {
    firstRender = false;
    window.__shotReady = true;
  }
}

let last = performance.now();
function frame(now) {
  let dt = (now - last) / 1000;
  last = now;
  if (!isFinite(dt) || dt < 0) dt = 0;
  dt = Math.min(0.033, dt);

  let remaining = dt * timeScale;
  const input = getInput();
  let first = true;
  while (remaining > 0) {
    const step = Math.min(remaining, 1 / 60);
    const stepInput = first ? input : { ...input, useItem: false };
    update(step, stepInput);
    remaining -= step;
    first = false;
  }
  consumeEvents();
  pressed.clear();
  clickUse = false;

  if (state.screen === 'race' && state.player) {
    const ratio = Math.min(1, Math.abs(kartSpeed(state.player)) / 465);
    setEngine(audio, ratio);
  } else {
    setEngine(audio, 0);
  }

  render();
  requestAnimationFrame(frame);
}

function keyDown(e) {
  const code = e.code;
  if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space', 'ShiftLeft', 'ShiftRight'].includes(code)) e.preventDefault();
  ensureAudio(audio);
  keys.add(code);
  if (!e.repeat) pressed.add(code);

  if (code === 'KeyM') toggleMute(audio);
  if (code === 'KeyP' || code === 'Escape') {
    if (state.screen !== 'menu') state.paused = !state.paused;
  }
  if (code === 'KeyR' && state.screen !== 'menu') {
    setupRace(state, state.trackIndex);
    state.paused = false; state.frozen = false;
  }
  if (state.screen === 'menu') {
    if (code === 'Digit1') state.trackIndex = 0;
    if (code === 'Digit2') state.trackIndex = 1;
    if (code === 'Digit3') state.trackIndex = 2;
    if (code === 'Enter') { startCup(state); state.frozen = false; state.paused = false; state.demo = false; }
    if (code === 'KeyS') { setupRace(state, state.trackIndex); state.frozen = false; state.paused = false; state.demo = false; }
    if (code === 'KeyD') { startCup(state); state.demo = true; state.frozen = false; state.paused = false; }
  } else if (state.screen === 'finish' && code === 'Enter') {
    if (state.cup && state.cup.raceIndex >= 2) state.screen = 'menu';
    else nextRace(state);
    state.paused = false; state.frozen = false;
  }
}

function keyUp(e) {
  keys.delete(e.code);
}

function toCanvas(e) {
  const r = canvas.getBoundingClientRect();
  return {
    x: (e.clientX - r.left) * (W / r.width),
    y: (e.clientY - r.top) * (H / r.height)
  };
}

function inRect(pt, r) {
  return pt.x >= r.x && pt.x <= r.x + r.w && pt.y >= r.y && pt.y <= r.y + r.h;
}

function click(e) {
  ensureAudio(audio);
  const pt = toCanvas(e);
  if (state.screen === 'menu') {
    MENU_LAYOUT.cards.forEach((c, i) => { if (inRect(pt, c)) state.trackIndex = i; });
    for (const b of MENU_LAYOUT.buttons) {
      if (!inRect(pt, b)) continue;
      if (b.id === 'cup') { startCup(state); state.demo = false; }
      else if (b.id === 'single') { setupRace(state, state.trackIndex); state.demo = false; }
      else if (b.id === 'demo') { startCup(state); state.demo = true; }
      state.frozen = false; state.paused = false;
      return;
    }
  } else if (state.screen === 'finish') {
    for (const b of FINISH_LAYOUT.buttons) {
      if (!inRect(pt, b)) continue;
      if (b.id === 'next') {
        if (state.cup && state.cup.raceIndex >= 2) state.screen = 'menu';
        else nextRace(state);
      } else {
        state.screen = 'menu';
      }
      state.paused = false; state.frozen = false;
      return;
    }
  } else if (state.screen === 'race') {
    clickUse = true;
  }
}

function move(e) {
  const pt = toCanvas(e);
  hover = { card: null, button: null };
  if (state.screen === 'menu') {
    MENU_LAYOUT.cards.forEach((c, i) => { if (inRect(pt, c)) hover.card = i; });
    MENU_LAYOUT.buttons.forEach(b => { if (inRect(pt, b)) hover.button = b.id; });
  } else if (state.screen === 'finish') {
    FINISH_LAYOUT.buttons.forEach(b => { if (inRect(pt, b)) hover.button = b.id; });
  }
}

addEventListener('keydown', keyDown);
addEventListener('keyup', keyUp);
canvas.addEventListener('click', click);
canvas.addEventListener('mousemove', move);
requestAnimationFrame(frame);
