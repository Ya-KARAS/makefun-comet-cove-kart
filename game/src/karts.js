// Kart physics, drift boost and the rival drivers' racing brains.
import { N, ROAD_HALF, SAMPLES, START_INDEX, nearestIndex, pointAt } from './track.js';

export const RACERS = [
  { name: 'You', color: '#ffcf3f', trim: '#e4572e', skill: 1 },
  { name: 'Mira', color: '#ef476f', trim: '#8e1e46', skill: 0.97 },
  { name: 'Bodhi', color: '#06d6a0', trim: '#046a50', skill: 0.95 },
  { name: 'Sable', color: '#7b61c9', trim: '#3d2c73', skill: 0.94 },
  { name: 'Pico', color: '#4cc9f0', trim: '#1d5f7a', skill: 0.92 },
  { name: 'Juno', color: '#f78c6b', trim: '#9c4322', skill: 0.9 },
  { name: 'Orin', color: '#a7c957', trim: '#4c6b1f', skill: 0.88 },
  { name: 'Tamsin', color: '#e8e8f0', trim: '#5a5a72', skill: 0.86 },
];

export function makeGrid() {
  return RACERS.map((r, i) => {
    const row = Math.floor(i / 2), col = i % 2;
    const idx = START_INDEX - row * 7 - 4;
    const p = pointAt(idx, col === 0 ? -26 : 26);
    return {
      ...r, id: i, x: p.x, y: p.y, angle: p.angle, speed: 0,
      index: ((idx % N) + N) % N, progress: -row * 7 - 4, lap: 1,
      item: null, boost: 0, shield: 0, spin: 0, drift: 0, drifting: false,
      finished: 0, offroad: false, lane: (i % 3 - 1) * 22, wobble: i * 1.7,
    };
  });
}

const wrapAngle = (a) => Math.atan2(Math.sin(a), Math.cos(a));

export function stepKart(k, input, dt, race) {
  if (k.spin > 0) {
    k.spin -= dt;
    k.angle += dt * 11;
    k.speed = Math.max(0, k.speed - 260 * dt);
  }
  const off = k.offroad;
  let top = (k.id === 0 ? 345 : 338 * k.skill);
  if (k.boost > 0) { top += 190; k.boost -= dt; }
  if (off) top = Math.min(top, 150);
  if (k.shield > 0) k.shield -= dt;

  const accel = k.boost > 0 ? 420 : 300;
  if (input.throttle && k.spin <= 0) k.speed += accel * dt;
  else k.speed -= 130 * dt;
  if (input.brake) k.speed -= 380 * dt;
  k.speed -= k.speed * (off ? 1.15 : 0.32) * dt;
  k.speed = Math.max(-70, Math.min(top, k.speed));

  const steerPower = 2.35 * Math.min(1, Math.abs(k.speed) / 130);
  const wantDrift = input.drift && Math.abs(input.steer) > 0.1 && k.speed > 170 && k.spin <= 0;
  if (wantDrift) {
    k.drifting = true;
    k.drift = Math.min(1.6, k.drift + dt);
    k.angle += input.steer * steerPower * 1.45 * dt * Math.sign(k.speed || 1);
  } else {
    if (k.drifting && k.drift > 0.55) k.boost = Math.max(k.boost, 0.55 + k.drift * 0.45);
    k.drifting = false;
    k.drift = 0;
    k.angle += input.steer * steerPower * dt * Math.sign(k.speed || 1);
  }

  k.x += Math.cos(k.angle) * k.speed * dt;
  k.y += Math.sin(k.angle) * k.speed * dt;

  const near = nearestIndex(k.x, k.y, k.index);
  let delta = near.index - k.index;
  if (delta > N / 2) delta -= N;
  if (delta < -N / 2) delta += N;
  k.index = near.index;
  k.offroad = near.dist > ROAD_HALF;
  if (race.state === 'racing' || race.state === 'finished') {
    k.progress += delta;
    const lapsDone = Math.floor(k.progress / N);
    k.lap = Math.max(1, Math.min(race.laps, lapsDone + 1));
    if (!k.finished && k.progress >= race.laps * N) k.finished = race.time;
  }
  return near;
}

export function aiInput(k, race, dt) {
  const look = 16 + k.speed * 0.055;
  const laneNow = k.lane + Math.sin(race.time * 0.35 + k.wobble) * 13;
  const target = pointAt(k.index + look, laneNow);
  const want = Math.atan2(target.y - k.y, target.x - k.x);
  const diff = wrapAngle(want - k.angle);
  // Gentle rubber-banding keeps the pack honest but beatable.
  const gap = race.karts[0].progress - k.progress;
  const catchUp = Math.max(-0.05, Math.min(0.09, gap / 2600));
  const sharp = Math.abs(diff) > 0.62;
  return {
    steer: Math.max(-1, Math.min(1, diff * 2.4)),
    throttle: true,
    brake: sharp && k.speed > 235,
    drift: Math.abs(diff) > 0.42 && k.speed > 210,
    pace: 1 + catchUp,
  };
}

export function applyAiPace(k, input) {
  if (input.pace && input.pace !== 1) k.speed *= (1 + (input.pace - 1) * 0.012);
}

export function rankKarts(karts) {
  return [...karts].sort((a, b) => {
    if (a.finished && b.finished) return a.finished - b.finished;
    if (a.finished) return -1;
    if (b.finished) return 1;
    return b.progress - a.progress;
  });
}

export function sampleAhead(index, steps) {
  return SAMPLES[((index + steps) % N + N) % N];
}
