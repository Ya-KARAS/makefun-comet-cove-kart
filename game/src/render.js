// All drawing: lagoon, circuit, karts, items, HUD, minimap and banners.
import { BOOST_PADS, N, ROAD_HALF, SAMPLES, START_INDEX, WORLD } from './track.js';
import { ITEMS } from './items.js';

export const VIEW = { w: 1280, h: 800 };

function path(ctx, width, style, dash) {
  ctx.beginPath();
  SAMPLES.forEach((s, i) => (i === 0 ? ctx.moveTo(s.x, s.y) : ctx.lineTo(s.x, s.y)));
  ctx.closePath();
  ctx.lineWidth = width;
  ctx.strokeStyle = style;
  ctx.lineJoin = 'round';
  ctx.setLineDash(dash || []);
  ctx.stroke();
  ctx.setLineDash([]);
}

const TREES = (() => {
  const out = [];
  let seed = 1234567;
  const rnd = () => (seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648;
  for (let i = 0; i < 260; i++) {
    const x = rnd() * WORLD.w, y = rnd() * WORLD.h;
    let d = Infinity;
    for (let j = 0; j < N; j += 4) d = Math.min(d, Math.hypot(SAMPLES[j].x - x, SAMPLES[j].y - y));
    if (d > ROAD_HALF + 42) out.push({ x, y, r: 9 + rnd() * 15, hue: rnd() });
  }
  return out;
})();

export function drawWorld(ctx, race, cam) {
  const { scale } = cam;
  ctx.save();
  ctx.translate(VIEW.w / 2, VIEW.h / 2);
  ctx.scale(scale, scale);
  ctx.translate(-cam.x, -cam.y);

  // Lagoon water with drifting sparkle bands.
  const water = ctx.createLinearGradient(0, 0, WORLD.w, WORLD.h);
  water.addColorStop(0, '#0e7fa8');
  water.addColorStop(0.55, '#0a5f86');
  water.addColorStop(1, '#084a6e');
  ctx.fillStyle = water;
  ctx.fillRect(cam.x - VIEW.w / scale, cam.y - VIEW.h / scale, VIEW.w * 2 / scale, VIEW.h * 2 / scale);
  ctx.strokeStyle = 'rgba(255,255,255,0.10)';
  ctx.lineWidth = 3;
  for (let i = 0; i < 26; i++) {
    const y = ((i * 173 + race.time * 14) % (WORLD.h + 200)) - 100;
    ctx.beginPath();
    ctx.moveTo(-80, y);
    ctx.bezierCurveTo(500, y - 34, 1200, y + 34, WORLD.w + 80, y - 12);
    ctx.stroke();
  }

  // Sandy island under the circuit.
  path(ctx, ROAD_HALF * 2 + 150, '#e9d8a6');
  path(ctx, ROAD_HALF * 2 + 104, '#94d2a0');
  // Kerbs, asphalt, edge lines and the dashed centre line.
  path(ctx, ROAD_HALF * 2 + 18, '#e63946');
  path(ctx, ROAD_HALF * 2 + 18, '#f8f9fa', [46, 46]);
  path(ctx, ROAD_HALF * 2, '#333a45');
  path(ctx, ROAD_HALF * 2 - 14, '#3d4654');
  path(ctx, 5, 'rgba(255,255,255,0.75)', [30, 34]);

  // Shortcut spit: pale sand cutting the infield, slower but shorter.
  ctx.strokeStyle = 'rgba(233,216,166,0.85)';
  ctx.lineWidth = 54;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(760, 430);
  ctx.quadraticCurveTo(1010, 560, 1290, 560);
  ctx.stroke();

  for (const t of TREES) {
    ctx.fillStyle = t.hue > 0.5 ? '#2d6a4f' : '#40916c';
    ctx.beginPath(); ctx.arc(t.x, t.y, t.r, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.16)';
    ctx.beginPath(); ctx.arc(t.x - t.r * 0.3, t.y - t.r * 0.3, t.r * 0.45, 0, Math.PI * 2); ctx.fill();
  }

  drawStartLine(ctx);
  for (const pad of BOOST_PADS) drawBoostPad(ctx, pad, race.time);
  for (const s of race.slicks) drawSlick(ctx, s);
  for (const b of race.boxes) if (b.taken <= 0) drawItemBox(ctx, b, race.time);
  for (const p of race.particles) drawParticle(ctx, p);
  const order = [...race.karts].sort((a, b) => a.y - b.y);
  for (const k of order) drawKart(ctx, k, race.time);
  ctx.restore();
}

function drawStartLine(ctx) {
  const s = SAMPLES[START_INDEX];
  ctx.save();
  ctx.translate(s.x, s.y);
  ctx.rotate(Math.atan2(s.ty, s.tx));
  const sq = 15.5;
  for (let r = 0; r < 8; r++) for (let c = 0; c < 2; c++) {
    ctx.fillStyle = (r + c) % 2 ? '#14161c' : '#f8f9fa';
    ctx.fillRect(-sq + c * sq, -ROAD_HALF + r * sq, sq, sq);
  }
  // Start gantry posts.
  ctx.fillStyle = '#e4572e';
  ctx.fillRect(-7, -ROAD_HALF - 30, 14, 26);
  ctx.fillRect(-7, ROAD_HALF + 4, 14, 26);
  ctx.restore();
}

function drawBoostPad(ctx, pad, time) {
  ctx.save();
  ctx.translate(pad.x, pad.y);
  ctx.rotate(pad.angle);
  const pulse = 0.75 + Math.sin(time * 6) * 0.25;
  ctx.fillStyle = `rgba(255,183,3,${0.8 * pulse})`;
  for (let i = -1; i <= 1; i++) {
    ctx.beginPath();
    ctx.moveTo(i * 26 - 12, -26);
    ctx.lineTo(i * 26 + 14, 0);
    ctx.lineTo(i * 26 - 12, 26);
    ctx.lineTo(i * 26 - 2, 0);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();
}

function drawSlick(ctx, s) {
  ctx.save();
  ctx.translate(s.x, s.y);
  ctx.fillStyle = 'rgba(24,24,40,0.88)';
  ctx.beginPath(); ctx.ellipse(0, 0, 27, 19, 0.4, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = 'rgba(120,90,200,0.55)';
  ctx.beginPath(); ctx.ellipse(-7, -5, 12, 7, 0.4, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
}

function drawItemBox(ctx, b, time) {
  const bob = Math.sin(time * 3.4 + b.x * 0.02) * 4;
  ctx.save();
  ctx.translate(b.x, b.y + bob);
  ctx.rotate(Math.sin(time * 2 + b.y * 0.01) * 0.22);
  ctx.shadowColor = '#ffd60a';
  ctx.shadowBlur = 18;
  const g = ctx.createLinearGradient(-17, -17, 17, 17);
  g.addColorStop(0, '#ffe66d');
  g.addColorStop(0.5, '#ffb703');
  g.addColorStop(1, '#fb8500');
  ctx.fillStyle = g;
  ctx.beginPath(); ctx.roundRect(-17, -17, 34, 34, 8); ctx.fill();
  ctx.shadowBlur = 0;
  ctx.strokeStyle = '#fff3b0';
  ctx.lineWidth = 3;
  ctx.stroke();
  ctx.fillStyle = '#7a3b00';
  ctx.font = 'bold 24px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('?', 0, 1);
  ctx.restore();
}

function drawParticle(ctx, p) {
  ctx.save();
  ctx.globalAlpha = Math.max(0, p.life / p.maxLife);
  ctx.fillStyle = p.color;
  ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
}

export function drawKart(ctx, k, time) {
  ctx.save();
  ctx.translate(k.x, k.y);
  // Soft shadow.
  ctx.fillStyle = 'rgba(0,0,0,0.30)';
  ctx.beginPath(); ctx.ellipse(3, 6, 26, 16, k.angle, 0, Math.PI * 2); ctx.fill();
  ctx.rotate(k.angle);
  if (k.boost > 0) {
    const flame = 26 + Math.sin(time * 40 + k.id) * 9;
    const g = ctx.createLinearGradient(-20, 0, -20 - flame, 0);
    g.addColorStop(0, 'rgba(255,214,10,0.95)');
    g.addColorStop(0.6, 'rgba(251,133,0,0.8)');
    g.addColorStop(1, 'rgba(230,57,70,0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.moveTo(-18, -9); ctx.lineTo(-20 - flame, 0); ctx.lineTo(-18, 9);
    ctx.closePath(); ctx.fill();
  }
  // Wheels.
  ctx.fillStyle = '#17191f';
  for (const [wx, wy] of [[13, -15], [13, 15], [-14, -16], [-14, 16]]) {
    ctx.beginPath(); ctx.roundRect(wx - 8, wy - 5, 16, 10, 4); ctx.fill();
  }
  // Body and nose.
  ctx.fillStyle = k.color;
  ctx.beginPath(); ctx.roundRect(-20, -14, 42, 28, 10); ctx.fill();
  ctx.fillStyle = k.trim;
  ctx.beginPath(); ctx.roundRect(8, -11, 17, 22, 8); ctx.fill();
  ctx.beginPath(); ctx.roundRect(-22, -15, 9, 30, 4); ctx.fill();
  // Seat and helmet.
  ctx.fillStyle = '#23232e';
  ctx.beginPath(); ctx.roundRect(-13, -10, 18, 20, 7); ctx.fill();
  ctx.fillStyle = k.trim;
  ctx.beginPath(); ctx.arc(-3, 0, 9.5, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.85)';
  ctx.beginPath(); ctx.arc(1, 0, 5.5, -1.1, 1.1); ctx.fill();
  if (k.shield > 0) {
    ctx.strokeStyle = 'rgba(76,201,240,0.9)';
    ctx.lineWidth = 3.5;
    ctx.fillStyle = 'rgba(76,201,240,0.16)';
    ctx.beginPath(); ctx.arc(0, 0, 33, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
  }
  ctx.restore();
  if (k.id === 0) {
    ctx.save();
    ctx.translate(k.x, k.y - 44 + Math.sin(time * 5) * 3);
    ctx.fillStyle = '#ffd60a';
    ctx.beginPath();
    ctx.moveTo(0, 12); ctx.lineTo(-10, -4); ctx.lineTo(10, -4);
    ctx.closePath(); ctx.fill();
    ctx.restore();
  }
}

function panel(ctx, x, y, w, h) {
  ctx.fillStyle = 'rgba(6,32,48,0.78)';
  ctx.beginPath(); ctx.roundRect(x, y, w, h, 14); ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.22)';
  ctx.lineWidth = 1.5;
  ctx.stroke();
}

export function drawHud(ctx, race) {
  const me = race.karts[0];
  const place = race.ranking.indexOf(me) + 1;
  ctx.save();
  ctx.textBaseline = 'middle';

  panel(ctx, 22, 20, 252, 104);
  ctx.fillStyle = '#ffd60a';
  ctx.font = '900 54px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText(`${place}${['st', 'nd', 'rd'][place - 1] || 'th'}`, 42, 62);
  ctx.fillStyle = '#ffffff';
  ctx.font = '700 25px system-ui, sans-serif';
  ctx.fillText(`LAP ${me.lap}/${race.laps}`, 150, 48);
  ctx.font = '600 19px system-ui, sans-serif';
  ctx.fillStyle = '#bfe6f5';
  ctx.fillText(fmtTime(race.time), 150, 82);
  ctx.fillText(`${Math.round(Math.abs(me.speed) * 0.62)} km/h`, 42, 104);

  // Held item slot.
  panel(ctx, VIEW.w - 274, 20, 252, 104);
  ctx.textAlign = 'center';
  if (me.item) {
    const it = ITEMS[me.item];
    ctx.fillStyle = it.color === '#2b2d42' ? '#cdb4f6' : it.color;
    ctx.font = '900 40px system-ui, sans-serif';
    ctx.fillText(it.icon, VIEW.w - 222, 58);
    ctx.fillStyle = '#ffffff';
    ctx.font = '800 21px system-ui, sans-serif';
    ctx.fillText(it.label, VIEW.w - 128, 50);
    ctx.font = '600 16px system-ui, sans-serif';
    ctx.fillStyle = '#bfe6f5';
    ctx.fillText('SPACE / CLICK to use', VIEW.w - 128, 82);
  } else {
    ctx.fillStyle = 'rgba(255,255,255,0.55)';
    ctx.font = '800 20px system-ui, sans-serif';
    ctx.fillText('NO ITEM', VIEW.w - 148, 52);
    ctx.font = '600 16px system-ui, sans-serif';
    ctx.fillText('drive through a ? box', VIEW.w - 148, 82);
  }

  drawMinimap(ctx, race);
  drawStandings(ctx, race);

  if (race.banner && race.banner.until > race.time) {
    ctx.textAlign = 'center';
    ctx.font = '900 64px system-ui, sans-serif';
    ctx.lineWidth = 10;
    ctx.strokeStyle = 'rgba(6,32,48,0.85)';
    ctx.strokeText(race.banner.text, VIEW.w / 2, 150);
    ctx.fillStyle = '#ffd60a';
    ctx.fillText(race.banner.text, VIEW.w / 2, 150);
  }
  ctx.restore();
}

function drawMinimap(ctx, race) {
  const x = 22, y = VIEW.h - 196, w = 252, h = 174;
  panel(ctx, x, y, w, h);
  const sx = (w - 28) / WORLD.w, sy = (h - 28) / WORLD.h;
  const s = Math.min(sx, sy);
  const ox = x + (w - WORLD.w * s) / 2, oy = y + (h - WORLD.h * s) / 2;
  ctx.beginPath();
  SAMPLES.forEach((p, i) => (i === 0 ? ctx.moveTo(ox + p.x * s, oy + p.y * s) : ctx.lineTo(ox + p.x * s, oy + p.y * s)));
  ctx.closePath();
  ctx.lineWidth = 9;
  ctx.strokeStyle = '#e9d8a6';
  ctx.stroke();
  ctx.lineWidth = 5;
  ctx.strokeStyle = '#3d4654';
  ctx.stroke();
  for (const k of race.karts) {
    ctx.fillStyle = k.color;
    ctx.strokeStyle = k.id === 0 ? '#ffffff' : 'rgba(0,0,0,0.4)';
    ctx.lineWidth = k.id === 0 ? 2.5 : 1;
    ctx.beginPath();
    ctx.arc(ox + k.x * s, oy + k.y * s, k.id === 0 ? 7 : 5, 0, Math.PI * 2);
    ctx.fill(); ctx.stroke();
  }
}

function drawStandings(ctx, race) {
  const x = VIEW.w - 274, y = VIEW.h - 292, w = 252, h = 270;
  panel(ctx, x, y, w, h);
  ctx.textAlign = 'left';
  ctx.font = '800 17px system-ui, sans-serif';
  ctx.fillStyle = '#ffd60a';
  ctx.fillText('STANDINGS', x + 18, y + 26);
  race.ranking.forEach((k, i) => {
    const yy = y + 58 + i * 26;
    ctx.fillStyle = k.color;
    ctx.beginPath(); ctx.roundRect(x + 18, yy - 9, 18, 18, 5); ctx.fill();
    ctx.fillStyle = k.id === 0 ? '#ffd60a' : '#ffffff';
    ctx.font = `${k.id === 0 ? '800' : '600'} 18px system-ui, sans-serif`;
    ctx.fillText(`${i + 1}. ${k.name}`, x + 46, yy);
    ctx.textAlign = 'right';
    ctx.fillStyle = '#bfe6f5';
    ctx.fillText(k.finished ? fmtTime(k.finished) : `L${k.lap}`, x + w - 16, yy);
    ctx.textAlign = 'left';
  });
}

export function fmtTime(t) {
  const m = Math.floor(t / 60);
  const s = t - m * 60;
  return `${m}:${s.toFixed(1).padStart(4, '0')}`;
}

export function drawTitle(ctx, race) {
  ctx.save();
  ctx.fillStyle = 'rgba(4,26,40,0.42)';
  ctx.fillRect(0, 0, VIEW.w, VIEW.h);
  ctx.textAlign = 'center';
  ctx.font = '900 86px system-ui, sans-serif';
  ctx.lineWidth = 14;
  ctx.strokeStyle = 'rgba(6,32,48,0.9)';
  ctx.strokeText('COMET COVE', VIEW.w / 2, 196);
  ctx.fillStyle = '#ffd60a';
  ctx.fillText('COMET COVE', VIEW.w / 2, 196);
  ctx.font = '900 54px system-ui, sans-serif';
  ctx.strokeText('KART CUP', VIEW.w / 2, 262);
  ctx.fillStyle = '#ffffff';
  ctx.fillText('KART CUP', VIEW.w / 2, 262);
  ctx.font = '700 24px system-ui, sans-serif';
  ctx.fillStyle = '#dff4fc';
  ctx.fillText('8 karts · 3 laps · items, drifts and one sandy shortcut', VIEW.w / 2, 318);
  panel(ctx, VIEW.w / 2 - 330, 548, 660, 150);
  ctx.font = '700 23px system-ui, sans-serif';
  ctx.fillStyle = '#ffffff';
  ctx.fillText('WASD / arrows drive · SHIFT drift for boost', VIEW.w / 2, 592);
  ctx.fillText('SPACE or click uses your item · hold mouse to steer', VIEW.w / 2, 630);
  ctx.font = '900 30px system-ui, sans-serif';
  ctx.fillStyle = '#ffd60a';
  ctx.fillText('CLICK OR PRESS ENTER TO RACE', VIEW.w / 2, 672);
  ctx.restore();
}

export function drawFinish(ctx, race) {
  ctx.save();
  ctx.fillStyle = 'rgba(4,26,40,0.55)';
  ctx.fillRect(0, 0, VIEW.w, VIEW.h);
  const me = race.karts[0];
  const place = race.ranking.indexOf(me) + 1;
  ctx.textAlign = 'center';
  ctx.font = '900 78px system-ui, sans-serif';
  ctx.lineWidth = 13;
  ctx.strokeStyle = 'rgba(6,32,48,0.9)';
  const headline = place === 1 ? 'YOU WIN THE CUP!' : `FINISHED ${place}${['st', 'nd', 'rd'][place - 1] || 'th'}`;
  ctx.strokeText(headline, VIEW.w / 2, 150);
  ctx.fillStyle = '#ffd60a';
  ctx.fillText(headline, VIEW.w / 2, 150);
  panel(ctx, VIEW.w / 2 - 270, 206, 540, 360);
  race.ranking.forEach((k, i) => {
    const yy = 252 + i * 39;
    ctx.fillStyle = k.color;
    ctx.beginPath(); ctx.roundRect(VIEW.w / 2 - 222, yy - 13, 26, 26, 7); ctx.fill();
    ctx.textAlign = 'left';
    ctx.fillStyle = k.id === 0 ? '#ffd60a' : '#ffffff';
    ctx.font = `${k.id === 0 ? '900' : '700'} 26px system-ui, sans-serif`;
    ctx.fillText(`${i + 1}. ${k.name}`, VIEW.w / 2 - 182, yy);
    ctx.textAlign = 'right';
    ctx.fillStyle = '#bfe6f5';
    ctx.fillText(k.finished ? fmtTime(k.finished) : 'racing…', VIEW.w / 2 + 222, yy);
    ctx.textAlign = 'center';
  });
  ctx.font = '900 28px system-ui, sans-serif';
  ctx.fillStyle = '#ffffff';
  ctx.fillText('CLICK OR PRESS ENTER TO RACE AGAIN', VIEW.w / 2, 640);
  ctx.restore();
}
