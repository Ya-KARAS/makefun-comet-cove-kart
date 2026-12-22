// Item boxes and the three comeback tools they hand out.
export const ITEMS = {
  comet: { label: 'COMET BOOST', icon: '»', color: '#ffb703' },
  bubble: { label: 'BUBBLE SHIELD', icon: '◎', color: '#4cc9f0' },
  ink: { label: 'INK SLICK', icon: '●', color: '#2b2d42' },
};

// Trailing racers draw stronger help, so no race is ever decided early.
export function drawItem(place, total, rand) {
  const r = rand();
  const behind = total > 1 ? place / (total - 1) : 0;
  if (r < 0.34 + behind * 0.3) return 'comet';
  if (r < 0.72) return 'bubble';
  return 'ink';
}

export function useItem(kart, race, events) {
  if (!kart.item || kart.spin > 0) return;
  const item = kart.item;
  kart.item = null;
  if (item === 'comet') {
    kart.boost = Math.max(kart.boost, 1.5);
    events.push({ type: 'boost', kart });
  } else if (item === 'bubble') {
    kart.shield = 9;
    events.push({ type: 'shield', kart });
  } else if (item === 'ink') {
    race.slicks.push({
      x: kart.x - Math.cos(kart.angle) * 34,
      y: kart.y - Math.sin(kart.angle) * 34,
      owner: kart.id, age: 0,
    });
    events.push({ type: 'ink', kart });
  }
}

export function updatePickups(race, events) {
  for (const box of race.boxes) {
    if (box.taken > 0) { box.taken -= 1 / 60; continue; }
    for (const k of race.karts) {
      if (k.item || k.finished) continue;
      if (Math.hypot(k.x - box.x, k.y - box.y) < 30) {
        const place = race.ranking.indexOf(k);
        k.item = drawItem(Math.max(0, place), race.karts.length, race.rand);
        box.taken = 6;
        events.push({ type: 'pickup', kart: k, item: k.item });
        break;
      }
    }
  }
  for (const pad of race.pads) {
    for (const k of race.karts) {
      if (Math.hypot(k.x - pad.x, k.y - pad.y) < 34 && k.boost < 0.7) {
        k.boost = 0.85;
        events.push({ type: 'pad', kart: k });
      }
    }
  }
}

export function updateSlicks(race, dt, events) {
  race.slicks = race.slicks.filter((s) => (s.age += dt) < 26);
  for (const s of race.slicks) {
    for (const k of race.karts) {
      if (k.id === s.owner && s.age < 1.2) continue;
      if (k.spin > 0 || Math.hypot(k.x - s.x, k.y - s.y) > 26) continue;
      if (k.shield > 0) {
        k.shield = 0;
        s.age = 99;
        events.push({ type: 'blocked', kart: k });
      } else {
        k.spin = 1.15;
        k.speed *= 0.35;
        s.age = 99;
        events.push({ type: 'spin', kart: k });
      }
    }
  }
  race.slicks = race.slicks.filter((s) => s.age < 26);
}
