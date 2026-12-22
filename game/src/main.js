// Comet Cove Kart Cup: race state, input, camera, sound and shot staging.
import { BOOST_PADS, N, WORLD, itemBoxPositions, pointAt } from './track.js';
import { aiInput, applyAiPace, makeGrid, rankKarts, stepKart } from './karts.js';
import { updatePickups, updateSlicks, useItem } from './items.js';
import { VIEW, drawFinish, drawHud, drawTitle, drawWorld } from './render.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const params = new URLSearchParams(location.search);
const shot = params.get('shot');

let seed = 987654321;
const rand = () => (seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648;

const race = {
  state: 'title', time: 0, laps: 3, karts: makeGrid(), boxes: itemBoxPositions(),
  pads: BOOST_PADS, slicks: [], particles: [], ranking: [], banner: null,
  countdown: 0, rand, cam: { x: WORLD.w / 2, y: WORLD.h / 2, scale: 0.62 },
};
race.ranking = rankKarts(race.karts);

const keys = new Set();
const mouse = { x: VIEW.w / 2, y: VIEW.h / 2, down: false };
let audio = null;

function beep(freq, dur = 0.12, type = 'sine', gain = 0.05) {
  try {
    audio = audio || new (window.AudioContext || window.webkitAudioContext)();
    const o = audio.createOscillator(), g = audio.createGain();
    o.type = type;
    o.frequency.value = freq;
    g.gain.setValueAtTime(gain, audio.currentTime);
    g.gain.exponentialRampToValueAtTime(0.0001, audio.currentTime + dur);
    o.connect(g).connect(audio.destination);
    o.start();
    o.stop(audio.currentTime + dur);
  } catch { /* sound is optional */ }
}

function banner(text, seconds = 1.6) {
  race.banner = { text, until: race.time + seconds };
}

function resetRace() {
  race.karts = makeGrid();
  race.boxes = itemBoxPositions();
  race.slicks = [];
  race.particles = [];
  race.time = 0;
  race.ranking = rankKarts(race.karts);
}

function startCountdown() {
  resetRace();
  race.state = 'countdown';
  race.countdown = 3.999;
  banner('READY…', 1);
}

function playerInput() {
  let steer = 0;
  if (keys.has('arrowleft') || keys.has('a')) steer -= 1;
  if (keys.has('arrowright') || keys.has('d')) steer += 1;
  if (mouse.down && steer === 0) {
    const me = race.karts[0];
    const wx = race.cam.x + (mouse.x - VIEW.w / 2) / race.cam.scale;
    const wy = race.cam.y + (mouse.y - VIEW.h / 2) / race.cam.scale;
    const want = Math.atan2(wy - me.y, wx - me.x);
    const diff = Math.atan2(Math.sin(want - me.angle), Math.cos(want - me.angle));
    steer = Math.max(-1, Math.min(1, diff * 1.8));
  }
  return {
    steer,
    throttle: keys.has('arrowup') || keys.has('w') || mouse.down,
    brake: keys.has('arrowdown') || keys.has('s'),
    drift: keys.has('shift'),
  };
}

function spawnParticles(k, color, count, speed = 90) {
  for (let i = 0; i < count; i++) {
    const a = rand() * Math.PI * 2, v = speed * (0.3 + rand());
    race.particles.push({
      x: k.x, y: k.y, vx: Math.cos(a) * v, vy: Math.sin(a) * v,
      r: 2.5 + rand() * 4, life: 0.55, maxLife: 0.55, color,
    });
  }
}

function handleEvents(events) {
  for (const e of events) {
    if (e.type === 'pickup') {
      spawnParticles(e.kart, '#ffd60a', 14);
      if (e.kart.id === 0) { beep(880, 0.1, 'triangle'); banner('ITEM!', 0.7); }
    } else if (e.type === 'boost' || e.type === 'pad') {
      spawnParticles(e.kart, '#fb8500', 18, 130);
      if (e.kart.id === 0) beep(520, 0.22, 'sawtooth', 0.03);
    } else if (e.type === 'spin') {
      spawnParticles(e.kart, '#cdb4f6', 16);
      if (e.kart.id === 0) { beep(180, 0.3, 'square', 0.035); banner('SPUN OUT!', 1.1); }
    } else if (e.type === 'blocked') {
      spawnParticles(e.kart, '#4cc9f0', 16);
      if (e.kart.id === 0) banner('SHIELD BLOCKED IT!', 1.1);
    } else if (e.type === 'shield' && e.kart.id === 0) beep(660, 0.16, 'sine');
  }
}

function step(dt) {
  const events = [];
  if (race.state === 'countdown') {
    const before = Math.ceil(race.countdown);
    race.countdown -= dt;
    const now = Math.ceil(race.countdown);
    if (now !== before && now >= 1) { banner(String(now), 0.9); beep(440, 0.12, 'square', 0.04); }
    if (race.countdown <= 0) {
      race.state = 'racing';
      banner('GO!', 1.1);
      beep(880, 0.35, 'square', 0.05);
    }
  }
  if (race.state === 'racing' || race.state === 'finished') {
    race.time += dt;
    const me = race.karts[0];
    const prevLap = me.lap;
    stepKart(me, playerInput(), dt, race);
    if (me.lap > prevLap) {
      banner(me.lap === race.laps ? 'FINAL LAP!' : `LAP ${me.lap}`, 1.5);
      beep(740, 0.18, 'triangle');
    }
    for (const k of race.karts.slice(1)) {
      const input = aiInput(k, race, dt);
      stepKart(k, input, dt, race);
      applyAiPace(k, input);
      if (k.item && rand() < dt * 0.35) useItem(k, race, events);
    }
    // Kart-to-kart bumps: gentle push apart, faster kart keeps momentum.
    for (let i = 0; i < race.karts.length; i++) {
      for (let j = i + 1; j < race.karts.length; j++) {
        const a = race.karts[i], b = race.karts[j];
        const dx = b.x - a.x, dy = b.y - a.y, d = Math.hypot(dx, dy);
        if (d > 0 && d < 40) {
          const push = (40 - d) / 2, ux = dx / d, uy = dy / d;
          a.x -= ux * push; a.y -= uy * push;
          b.x += ux * push; b.y += uy * push;
        }
      }
    }
    updatePickups(race, events);
    updateSlicks(race, dt, events);
    race.ranking = rankKarts(race.karts);
    if (me.finished && race.state === 'racing') {
      race.state = 'finished';
      beep(1046, 0.4, 'triangle', 0.06);
    }
    if (me.drifting && me.drift > 0.2) spawnParticles(me, me.drift > 0.9 ? '#ffd60a' : '#bfe6f5', 2, 55);
    if (me.boost > 0) spawnParticles(me, '#fb8500', 2, 70);
  }
  for (const p of race.particles) {
    p.x += p.vx * dt; p.y += p.vy * dt; p.life -= dt;
  }
  race.particles = race.particles.filter((p) => p.life > 0);
  handleEvents(events);
  updateCamera(dt);
}

function updateCamera(dt) {
  const me = race.karts[0];
  let tx = me.x + Math.cos(me.angle) * 90;
  let ty = me.y + Math.sin(me.angle) * 90;
  let scale = 1.12;
  if (race.state === 'title') { tx = WORLD.w / 2; ty = WORLD.h / 2; scale = 0.6; }
  if (shot === 'grid') scale = 0.98;
  if (shot === 'overview') { tx = WORLD.w / 2; ty = WORLD.h / 2; scale = 0.6; }
  const ease = shot ? 1 : Math.min(1, dt * 4.5);
  race.cam.x += (tx - race.cam.x) * ease;
  race.cam.y += (ty - race.cam.y) * ease;
  race.cam.scale += (scale - race.cam.scale) * ease;
}

function draw() {
  ctx.clearRect(0, 0, VIEW.w, VIEW.h);
  drawWorld(ctx, race, race.cam);
  if (race.state === 'title') drawTitle(ctx, race);
  else {
    drawHud(ctx, race);
    if (race.state === 'finished' && !shot) drawFinish(ctx, race);
    if (shot === 'finish') drawFinish(ctx, race);
  }
}

// Deterministic staging so screenshots show real gameplay states.
function stageShot(name) {
  resetRace();
  race.state = 'racing';
  if (name === 'grid') {
    race.state = 'countdown';
    race.countdown = 2.4;
    race.time = 0;
    banner('READY…', 99);
    const p = pointAt(race.karts[0].index + 26, 0);
    race.cam = { x: p.x, y: p.y, scale: 0.98 };
  } else if (name === 'play' || name === 'overview') {
    race.time = 47.3;
    const spots = [0.43, 0.416, 0.404, 0.393, 0.381, 0.368, 0.356, 0.343];
    race.karts.forEach((k, i) => {
      const idx = Math.floor(spots[i] * N);
      const p = pointAt(idx, [-24, 22, -8, 30, -30, 6, -16, 26][i]);
      k.x = p.x; k.y = p.y; k.angle = p.angle; k.index = idx;
      k.progress = N + idx; k.lap = 2; k.speed = 300;
    });
    const me = race.karts[0];
    me.item = 'comet';
    me.boost = 1.1;
    race.karts[1].shield = 6;
    race.karts[2].item = 'ink';
    race.slicks.push({ x: race.karts[3].x - 60, y: race.karts[3].y + 26, owner: 2, age: 2 });
    for (const k of race.karts.slice(0, 4)) spawnParticles(k, '#ffd60a', 10, 80);
    banner('LAP 2', 99);
    race.cam = { x: me.x + 70, y: me.y, scale: name === 'overview' ? 0.6 : 1.12 };
    if (name === 'overview') { race.cam.x = WORLD.w / 2; race.cam.y = WORLD.h / 2; }
  } else if (name === 'finish') {
    race.time = 132.6;
    race.state = 'finished';
    race.karts.forEach((k, i) => {
      const idx = 30 - i * 9;
      const p = pointAt(idx, (i % 2 ? 24 : -24));
      k.x = p.x; k.y = p.y; k.angle = p.angle; k.index = ((idx % N) + N) % N;
      k.progress = race.laps * N + (8 - i) * 10;
      k.lap = 3;
      k.finished = 128.4 + i * 1.7;
      k.speed = 240;
    });
    race.karts[0].finished = 128.4;
    race.cam = { x: race.karts[0].x, y: race.karts[0].y, scale: 1.05 };
  }
  race.ranking = rankKarts(race.karts);
  updateCamera(1);
  draw();
}

addEventListener('keydown', (e) => {
  const key = e.key.toLowerCase();
  keys.add(key);
  if (['arrowup', 'arrowdown', 'arrowleft', 'arrowright', ' '].includes(key)) e.preventDefault();
  if (key === 'enter' && (race.state === 'title' || race.state === 'finished')) startCountdown();
  if (key === 'r' && race.state !== 'title') startCountdown();
  if (key === 'm') banner('COMET COVE KART CUP', 1.2);
  if (key === ' ' && race.state === 'racing') {
    const events = [];
    useItem(race.karts[0], race, events);
    handleEvents(events);
  }
});
addEventListener('keyup', (e) => keys.delete(e.key.toLowerCase()));

function canvasPos(e) {
  const r = canvas.getBoundingClientRect();
  mouse.x = (e.clientX - r.left) * VIEW.w / r.width;
  mouse.y = (e.clientY - r.top) * VIEW.h / r.height;
}
canvas.addEventListener('pointermove', canvasPos);
canvas.addEventListener('pointerdown', (e) => {
  canvasPos(e);
  mouse.down = true;
  if (race.state === 'title' || race.state === 'finished') startCountdown();
  else if (race.state === 'racing' && race.karts[0].item) {
    const events = [];
    useItem(race.karts[0], race, events);
    handleEvents(events);
    mouse.down = false;
  }
});
addEventListener('pointerup', () => { mouse.down = false; });

if (shot) {
  stageShot(shot);
} else {
  let last = performance.now();
  const frame = (now) => {
    const dt = Math.min(0.033, (now - last) / 1000);
    last = now;
    step(dt);
    draw();
    requestAnimationFrame(frame);
  };
  requestAnimationFrame(frame);
}
