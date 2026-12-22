// Comet Cove circuit: a closed Catmull-Rom loop around a lagoon, with a
// hairpin, a fast S-bend and a shortcut across the sand spit.
export const ROAD_HALF = 62;
export const WORLD = { w: 1900, h: 1250 };

const CONTROL = [
  [420, 980], [300, 760], [330, 520], [520, 380], [760, 430], [900, 300],
  [1130, 250], [1330, 360], [1290, 560], [1480, 660], [1560, 860],
  [1380, 1010], [1100, 950], [880, 1060], [640, 1040],
];

function catmull(p0, p1, p2, p3, t) {
  const t2 = t * t, t3 = t2 * t;
  return [
    0.5 * ((2 * p1[0]) + (-p0[0] + p2[0]) * t + (2 * p0[0] - 5 * p1[0] + 4 * p2[0] - p3[0]) * t2 + (-p0[0] + 3 * p1[0] - 3 * p2[0] + p3[0]) * t3),
    0.5 * ((2 * p1[1]) + (-p0[1] + p2[1]) * t + (2 * p0[1] - 5 * p1[1] + 4 * p2[1] - p3[1]) * t2 + (-p0[1] + 3 * p1[1] - 3 * p2[1] + p3[1]) * t3),
  ];
}

export const SAMPLES = (() => {
  const pts = [];
  const n = CONTROL.length;
  for (let i = 0; i < n; i++) {
    const p0 = CONTROL[(i - 1 + n) % n], p1 = CONTROL[i];
    const p2 = CONTROL[(i + 1) % n], p3 = CONTROL[(i + 2) % n];
    for (let s = 0; s < 24; s++) pts.push(catmull(p0, p1, p2, p3, s / 24));
  }
  return pts.map(([x, y], i) => {
    const [nx, ny] = pts[(i + 1) % pts.length];
    const [px, py] = pts[(i - 1 + pts.length) % pts.length];
    const dx = nx - px, dy = ny - py, len = Math.hypot(dx, dy) || 1;
    return { x, y, tx: dx / len, ty: dy / len, nx: -dy / len, ny: dx / len };
  });
})();

export const N = SAMPLES.length;
export const START_INDEX = 8;

export function nearestIndex(x, y, hint) {
  let best = hint, bestD = Infinity;
  for (let off = -40; off <= 40; off++) {
    const i = ((hint + off) % N + N) % N;
    const s = SAMPLES[i];
    const d = (s.x - x) * (s.x - x) + (s.y - y) * (s.y - y);
    if (d < bestD) { bestD = d; best = i; }
  }
  return { index: best, dist: Math.sqrt(bestD) };
}

export function pointAt(indexFloat, lateral = 0) {
  const i = ((Math.floor(indexFloat) % N) + N) % N;
  const j = (i + 1) % N;
  const f = indexFloat - Math.floor(indexFloat);
  const a = SAMPLES[i], b = SAMPLES[j];
  return {
    x: a.x + (b.x - a.x) * f + a.nx * lateral,
    y: a.y + (b.y - a.y) * f + a.ny * lateral,
    angle: Math.atan2(a.ty, a.tx),
  };
}

// Item box rows sit across the road at these progress fractions.
export const ITEM_ROWS = [0.16, 0.38, 0.58, 0.8];
export function itemBoxPositions() {
  const boxes = [];
  for (const frac of ITEM_ROWS) {
    const idx = Math.floor(frac * N);
    for (const lat of [-34, 0, 34]) {
      const p = pointAt(idx, lat);
      boxes.push({ x: p.x, y: p.y, index: idx, taken: 0 });
    }
  }
  return boxes;
}

// Boost pads on the racing line reward a clean exit from the hairpin.
export const BOOST_PADS = [0.3, 0.68].map((frac) => {
  const p = pointAt(Math.floor(frac * N), 0);
  return { x: p.x, y: p.y, angle: p.angle };
});
