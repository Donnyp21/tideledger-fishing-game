// render.js — the estuary in cross-section: sky, spot backdrop, waterline that
// moves with the tide, underwater layers with cruising shoals, the angler,
// rod, line, bobber and fish. Everything procedural, no image assets.

import { SPOTS, SURFACE_Y } from './spots.js';
import { ROD_TIP } from './cast.js';
import { mulberry32, clamp } from './state.js';

export const W = 1280, H = 720;
export const surfaceY = (tide) => SURFACE_Y - tide * 7;

export function rr(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath();
}
export function txt(ctx, s, x, y, size, color = '#fff', align = 'left', weight = 700) {
  ctx.font = `${weight} ${size}px "Segoe UI", system-ui, sans-serif`;
  ctx.textAlign = align; ctx.textBaseline = 'middle'; ctx.fillStyle = color;
  ctx.fillText(s, x, y);
}
function grad(ctx, x0, y0, x1, y1, stops) {
  const g = ctx.createLinearGradient(x0, y0, x1, y1);
  for (const [o, c] of stops) g.addColorStop(o, c);
  return g;
}

// Fixed decoration layouts (seeded once) so the scene is stable frame to frame.
const decoRng = mulberry32(99);
const PLANTS = Array.from({ length: 46 }, () => ({ x: 40 + decoRng() * 1200, h: 40 + decoRng() * 110, sway: decoRng() * 6 }));
const ROCKS = Array.from({ length: 22 }, () => ({ x: decoRng() * 1280, r: 12 + decoRng() * 42 }));
const STARS = Array.from({ length: 110 }, () => ({ x: decoRng() * 1280, y: decoRng() * 240, r: decoRng() * 1.6 + 0.4 }));
const CLOUDS = Array.from({ length: 7 }, (_, i) => ({ x: i * 210 + decoRng() * 90, y: 34 + decoRng() * 90, s: 0.7 + decoRng() * 0.9 }));
const BUBBLES = Array.from({ length: 30 }, () => ({ x: decoRng() * 1280, y: decoRng(), r: 1.5 + decoRng() * 3.5, v: 0.02 + decoRng() * 0.05 }));

const TIME_SKY = {
  Dawn: ['#f7b267', '#f4845f', '#7d5ba6'], Morning: null, Noon: null,
  Dusk: ['#e76f51', '#9d4edd', '#2b2d5c'], Night: ['#0b1026', '#1b2a4a', '#274b73'],
};

export function drawFish(ctx, x, y, len, hue, shape = 0, dir = 1, opts = {}) {
  const { alpha = 1, silhouette = false, glow = false, wiggle = 0, rarity = 0 } = opts;
  const hgt = len * [0.42, 0.3, 0.5, 0.24][shape];
  ctx.save(); ctx.translate(x, y); ctx.scale(dir, 1); ctx.globalAlpha = alpha;
  ctx.rotate(Math.sin(wiggle) * 0.06);
  if (glow) { ctx.shadowColor = `hsl(${hue} 95% 65%)`; ctx.shadowBlur = 34; }
  const body = silhouette ? 'rgba(16,34,48,0.92)' : `hsl(${hue} 72% ${rarity >= 4 ? 62 : 52}%)`;
  const belly = silhouette ? body : `hsl(${hue} 80% 78%)`;
  const fin = silhouette ? body : `hsla(${(hue + 28) % 360} 70% 48% / 0.88)`;
  // tail
  const wag = Math.sin(wiggle * 2.2) * len * 0.09;
  ctx.fillStyle = fin; ctx.beginPath();
  ctx.moveTo(-len * 0.42, 0); ctx.lineTo(-len * 0.68, -hgt * 0.72 + wag); ctx.lineTo(-len * 0.62, wag * 0.4);
  ctx.lineTo(-len * 0.68, hgt * 0.72 + wag); ctx.closePath(); ctx.fill();
  // body
  const g = grad(ctx, 0, -hgt / 2, 0, hgt / 2, [[0, body], [0.55, body], [1, belly]]);
  ctx.fillStyle = g; ctx.beginPath();
  ctx.moveTo(-len * 0.46, 0);
  ctx.bezierCurveTo(-len * 0.2, -hgt * 0.62, len * 0.22, -hgt * 0.58, len * 0.5, -hgt * 0.08);
  ctx.bezierCurveTo(len * 0.54, 0, len * 0.54, 0, len * 0.5, hgt * 0.1);
  ctx.bezierCurveTo(len * 0.2, hgt * 0.6, -len * 0.22, hgt * 0.6, -len * 0.46, 0);
  ctx.fill();
  if (!silhouette) {
    // dorsal + pectoral fins
    ctx.fillStyle = fin; ctx.beginPath();
    ctx.moveTo(-len * 0.12, -hgt * 0.42); ctx.quadraticCurveTo(len * 0.02, -hgt * 0.78, len * 0.18, -hgt * 0.4);
    ctx.closePath(); ctx.fill();
    ctx.beginPath(); ctx.ellipse(len * 0.08, hgt * 0.3, len * 0.13, hgt * 0.2, 0.7, 0, 7); ctx.fill();
    // markings by shape: stripes / spots / band / plain sheen
    ctx.save(); ctx.clip();
    if (shape === 0) { ctx.fillStyle = 'rgba(255,255,255,0.28)'; for (let i = 0; i < 4; i++) ctx.fillRect(-len * 0.3 + i * len * 0.17, -hgt / 2, len * 0.055, hgt); }
    if (shape === 1) { ctx.fillStyle = 'rgba(10,30,50,0.30)'; for (let i = 0; i < 7; i++) { ctx.beginPath(); ctx.arc(-len * 0.32 + i * len * 0.11, Math.sin(i * 2.4) * hgt * 0.22, len * 0.035, 0, 7); ctx.fill(); } }
    if (shape === 2) { ctx.fillStyle = 'rgba(255,220,120,0.5)'; ctx.fillRect(-len * 0.05, -hgt / 2, len * 0.09, hgt); }
    if (shape === 3) { ctx.fillStyle = 'rgba(255,255,255,0.35)'; ctx.fillRect(-len * 0.45, -hgt * 0.12, len * 0.95, hgt * 0.14); }
    ctx.restore();
    // gill + eye + mouth
    ctx.strokeStyle = 'rgba(0,0,0,0.25)'; ctx.lineWidth = Math.max(1.5, len * 0.012);
    ctx.beginPath(); ctx.arc(len * 0.3, 0, hgt * 0.34, -1.1, 1.1); ctx.stroke();
    ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(len * 0.38, -hgt * 0.14, Math.max(2.2, len * 0.033), 0, 7); ctx.fill();
    ctx.fillStyle = '#10222e'; ctx.beginPath(); ctx.arc(len * 0.395, -hgt * 0.14, Math.max(1.2, len * 0.019), 0, 7); ctx.fill();
    ctx.strokeStyle = 'rgba(0,0,0,0.4)'; ctx.beginPath();
    ctx.arc(len * 0.47, hgt * 0.08, len * 0.045, 0.3, 2.4); ctx.stroke();
  }
  ctx.restore();
}

function drawBackdrop(ctx, spot, sy, t, night) {
  const sil = night ? 'rgba(10,18,36,0.85)' : 'rgba(23,64,74,0.55)';
  const sil2 = night ? 'rgba(14,26,50,0.7)' : 'rgba(35,92,92,0.4)';
  // far hills
  ctx.fillStyle = sil2; ctx.beginPath(); ctx.moveTo(0, sy);
  for (let x = 0; x <= W; x += 80) ctx.lineTo(x, sy - 46 - Math.sin(x * 0.006 + 2) * 34 - Math.cos(x * 0.013) * 14);
  ctx.lineTo(W, sy); ctx.closePath(); ctx.fill();
  ctx.fillStyle = sil;
  const f = spot.feature;
  if (f === 'reeds' || f === 'marsh') {
    for (let i = 0; i < 60; i++) { const x = 330 + i * 16 + Math.sin(i * 7) * 6; const h = 70 + (i % 5) * 16; ctx.fillRect(x, sy - h, 4, h); ctx.beginPath(); ctx.ellipse(x + 2, sy - h, 5, 12, 0, 0, 7); ctx.fill(); }
  } else if (f === 'mangrove') {
    for (const bx of [820, 980, 1140]) { ctx.beginPath(); ctx.ellipse(bx, sy - 120, 110, 62, 0, 0, 7); ctx.fill(); for (let i = -3; i <= 3; i++) { ctx.fillRect(bx + i * 22 - 3, sy - 90, 6, 90); } }
  } else if (f === 'falls') {
    ctx.fillRect(1020, sy - 210, 260, 210);
    ctx.fillStyle = night ? 'rgba(140,190,230,0.5)' : 'rgba(220,245,255,0.85)';
    for (let i = 0; i < 5; i++) ctx.fillRect(1050 + i * 42, sy - 205, 20, 205);
    ctx.fillStyle = 'rgba(255,255,255,0.35)'; ctx.beginPath(); ctx.ellipse(1140, sy - 4, 150, 16, 0, 0, 7); ctx.fill();
  } else if (f === 'mill') {
    ctx.fillRect(1010, sy - 150, 130, 150); ctx.beginPath(); ctx.moveTo(995, sy - 150); ctx.lineTo(1075, sy - 205); ctx.lineTo(1155, sy - 150); ctx.fill();
    ctx.save(); ctx.translate(1075, sy - 120); ctx.rotate(t * 0.25);
    for (let i = 0; i < 4; i++) { ctx.rotate(Math.PI / 2); ctx.fillRect(-6, -78, 12, 78); }
    ctx.restore();
  } else if (f === 'chapel' || f === 'bell') {
    ctx.fillRect(1030, sy - 120, 26, 120); ctx.beginPath(); ctx.moveTo(1018, sy - 120); ctx.lineTo(1043, sy - 185); ctx.lineTo(1068, sy - 120); ctx.fill();
    ctx.fillRect(960, sy - 62, 190, 62);
    ctx.fillStyle = 'rgba(255,201,77,0.9)'; ctx.beginPath(); ctx.arc(1043, sy - 96, 11, 0, 7); ctx.fill();
    if (f === 'bell') { ctx.strokeStyle = 'rgba(255,201,77,0.5)'; ctx.lineWidth = 3; for (let i = 1; i <= 3; i++) { ctx.beginPath(); ctx.arc(1043, sy - 96, 20 + i * 18 + Math.sin(t * 2) * 3, 0, 7); ctx.stroke(); } }
  } else if (f === 'pier') {
    for (let i = 0; i < 7; i++) ctx.fillRect(760 + i * 72, sy - 58, 10, 58);
    ctx.fillRect(740, sy - 70, 520, 12);
    for (const lx of [820, 1010, 1200]) { ctx.fillRect(lx, sy - 128, 5, 60); const g = grad(ctx, lx, sy - 140, lx, sy - 110, [[0, 'rgba(255,214,120,0.95)'], [1, 'rgba(255,214,120,0)']]); ctx.fillStyle = g; ctx.beginPath(); ctx.arc(lx + 2, sy - 134, 26, 0, 7); ctx.fill(); ctx.fillStyle = sil; }
  } else if (f === 'garden') {
    for (const bx of [880, 1060]) { ctx.beginPath(); ctx.ellipse(bx, sy - 96, 96, 54, 0, 0, 7); ctx.fill(); ctx.fillRect(bx - 5, sy - 80, 10, 80); }
    ctx.fillStyle = 'rgba(242,160,190,0.8)';
    for (let i = 0; i < 26; i++) { ctx.beginPath(); ctx.arc(800 + (i * 37) % 380, sy - 130 + (i * 23) % 80, 5, 0, 7); ctx.fill(); }
    ctx.fillRect(1080, sy - 130, 12, 130); ctx.fillRect(1180, sy - 130, 12, 130); ctx.fillRect(1062, sy - 142, 150, 12);
  } else if (f === 'storm' || f === 'channel') {
    ctx.beginPath(); ctx.moveTo(980, sy); ctx.lineTo(1080, sy - 150); ctx.lineTo(1180, sy - 60); ctx.lineTo(1280, sy - 120); ctx.lineTo(1280, sy); ctx.fill();
    if (f === 'storm') { ctx.fillRect(1120, sy - 190, 16, 60); ctx.fillStyle = 'rgba(255,230,140,0.95)'; ctx.beginPath(); ctx.arc(1128, sy - 196, 8, 0, 7); ctx.fill(); }
  }
}

function drawAngler(ctx, sy, bend, t, holding) {
  const dockY = sy - 6;
  // dock planks + posts
  ctx.fillStyle = '#6d4a2f'; ctx.fillRect(0, dockY, 300, 14);
  ctx.fillStyle = '#553a24';
  for (let x = 8; x < 300; x += 34) ctx.fillRect(x, dockY, 3, 14);
  for (const px of [36, 150, 272]) ctx.fillRect(px, dockY, 14, 90);
  // bucket + tackle box
  ctx.fillStyle = '#b0483e'; ctx.beginPath(); ctx.moveTo(52, dockY); ctx.lineTo(58, dockY - 30); ctx.lineTo(92, dockY - 30); ctx.lineTo(98, dockY); ctx.fill();
  ctx.fillStyle = '#2e6f8e'; rr(ctx, 104, dockY - 22, 46, 22, 4); ctx.fill();
  // angler: legs, coat, head, hat, arms to rod
  const ax = 196, ay = dockY;
  ctx.strokeStyle = '#274b63'; ctx.lineWidth = 13; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(ax, ay - 52); ctx.lineTo(ax - 12, ay - 2); ctx.moveTo(ax, ay - 52); ctx.lineTo(ax + 16, ay - 2); ctx.stroke();
  ctx.fillStyle = '#e0a458'; rr(ctx, ax - 17, ay - 108, 36, 62, 12); ctx.fill(); // coat
  ctx.fillStyle = '#c9853f'; rr(ctx, ax - 17, ay - 66, 36, 10, 4); ctx.fill();
  ctx.fillStyle = '#f2c49b'; ctx.beginPath(); ctx.arc(ax + 2, ay - 122, 15, 0, 7); ctx.fill(); // head
  ctx.fillStyle = '#31556e'; ctx.beginPath(); ctx.ellipse(ax + 2, ay - 134, 24, 7, 0, 0, 7); ctx.fill(); // hat brim
  rr(ctx, ax - 12, ay - 152, 28, 20, 7); ctx.fill();
  ctx.strokeStyle = '#e0a458'; ctx.lineWidth = 11;
  ctx.beginPath(); ctx.moveTo(ax + 10, ay - 96); ctx.lineTo(ax + 44, ay - 78 + (holding ? Math.sin(t * 18) * 2 : 0)); ctx.stroke();
  // rod: quadratic curve bending toward the fish under load
  const grip = { x: ax + 42, y: ay - 80 };
  const tip = { x: ROD_TIP.x + bend * 26, y: ROD_TIP.y + bend * 44 };
  ctx.strokeStyle = '#3a2c20'; ctx.lineWidth = 5;
  ctx.beginPath(); ctx.moveTo(grip.x - 26, grip.y + 16);
  ctx.quadraticCurveTo(grip.x + 60, grip.y - 66 + bend * 30, tip.x, tip.y); ctx.stroke();
  ctx.strokeStyle = 'rgba(255,255,255,0.5)'; ctx.lineWidth = 1.6;
  for (const tt of [0.45, 0.7, 0.92]) {
    const px = (1 - tt) * (1 - tt) * (grip.x - 26) + 2 * (1 - tt) * tt * (grip.x + 60) + tt * tt * tip.x;
    const py = (1 - tt) * (1 - tt) * (grip.y + 16) + 2 * (1 - tt) * tt * (grip.y - 66 + bend * 30) + tt * tt * tip.y;
    ctx.beginPath(); ctx.arc(px, py + 5, 4, 0, 7); ctx.stroke();
  }
  return tip;
}

/** Draw the whole scene. V = view model built by main.js. */
export function drawScene(ctx, V) {
  const { state, t } = V;
  const spot = SPOTS[state.spotIndex];
  const sy = surfaceY(state.tide);
  const night = state.timeOfDay === 'Night' || spot.feature === 'pier' && state.timeOfDay === 'Dusk';
  // sky
  const skyStops = TIME_SKY[state.timeOfDay]
    ? [[0, TIME_SKY[state.timeOfDay][2]], [0.55, TIME_SKY[state.timeOfDay][1]], [1, TIME_SKY[state.timeOfDay][0]]]
    : [[0, spot.sky[0]], [1, spot.sky[1]]];
  ctx.fillStyle = grad(ctx, 0, 0, 0, sy, skyStops); ctx.fillRect(0, 0, W, sy);
  if (night) { ctx.fillStyle = '#fff'; for (const s of STARS) { ctx.globalAlpha = 0.4 + 0.6 * Math.abs(Math.sin(t + s.x)); ctx.beginPath(); ctx.arc(s.x, s.y, s.r, 0, 7); ctx.fill(); } ctx.globalAlpha = 1;
    ctx.fillStyle = '#f4ecd8'; ctx.beginPath(); ctx.arc(1140, 84, 34, 0, 7); ctx.fill();
    ctx.fillStyle = TIME_SKY.Night[2]; ctx.beginPath(); ctx.arc(1124, 74, 30, 0, 7); ctx.fill(); }
  else { const sx = state.timeOfDay === 'Dawn' ? 1050 : state.timeOfDay === 'Dusk' ? 1120 : 1080;
    const syy = state.timeOfDay === 'Noon' ? 78 : 168;
    const g = grad(ctx, sx, syy - 70, sx, syy + 70, [[0, 'rgba(255,236,170,0.95)'], [0.35, 'rgba(255,205,110,0.75)'], [1, 'rgba(255,205,110,0)']]);
    ctx.fillStyle = g; ctx.beginPath(); ctx.arc(sx, syy, 74, 0, 7); ctx.fill();
    ctx.fillStyle = '#fff3c4'; ctx.beginPath(); ctx.arc(sx, syy, 30, 0, 7); ctx.fill(); }
  // clouds
  ctx.fillStyle = night ? 'rgba(40,54,88,0.8)' : state.weather === 'Overcast' || state.weather === 'Rain' ? 'rgba(120,134,148,0.85)' : 'rgba(255,255,255,0.82)';
  for (const c of CLOUDS) { const cx = ((c.x + t * 6) % 1500) - 110;
    ctx.beginPath(); ctx.ellipse(cx, c.y, 62 * c.s, 19 * c.s, 0, 0, 7); ctx.ellipse(cx + 40 * c.s, c.y + 6, 44 * c.s, 15 * c.s, 0, 0, 7); ctx.fill(); }

  drawBackdrop(ctx, spot, sy, t, night);

  // underwater
  ctx.fillStyle = grad(ctx, 0, sy, 0, H, [[0, spot.water[0]], [0.5, spot.water[0]], [1, spot.water[1]]]);
  ctx.fillRect(0, sy, W, H - sy);
  if (!night) { ctx.fillStyle = 'rgba(255,255,240,0.07)';
    for (let i = 0; i < 5; i++) { const lx = 420 + i * 190 + Math.sin(t * 0.4 + i) * 22;
      ctx.beginPath(); ctx.moveTo(lx, sy); ctx.lineTo(lx + 56, sy); ctx.lineTo(lx + 150, H); ctx.lineTo(lx + 40, H); ctx.fill(); } }
  // depth layer guides (subtle) + labels handled in UI
  ctx.strokeStyle = 'rgba(255,255,255,0.10)'; ctx.setLineDash([6, 10]); ctx.lineWidth = 1.5;
  for (const ly of [395, 500, 612]) { ctx.beginPath(); ctx.moveTo(310, ly - state.tide * 5); ctx.lineTo(W - 16, ly - state.tide * 5); ctx.stroke(); }
  ctx.setLineDash([]);
  // floor, rocks, plants
  ctx.fillStyle = 'rgba(194,168,120,0.85)'; ctx.beginPath(); ctx.moveTo(0, H);
  for (let x = 0; x <= W; x += 64) ctx.lineTo(x, H - 26 - Math.sin(x * 0.01) * 12);
  ctx.lineTo(W, H); ctx.fill();
  ctx.fillStyle = 'rgba(70,84,92,0.9)';
  for (const r of ROCKS) { ctx.beginPath(); ctx.ellipse(r.x, H - 22, r.r, r.r * 0.55, 0, Math.PI, 7); ctx.fill(); }
  ctx.strokeStyle = 'rgba(46,140,96,0.85)'; ctx.lineWidth = 4; ctx.lineCap = 'round';
  for (const p of PLANTS) { const sway = Math.sin(t * 1.3 + p.sway) * 9;
    ctx.beginPath(); ctx.moveTo(p.x, H - 18); ctx.quadraticCurveTo(p.x + sway, H - 18 - p.h * 0.6, p.x + sway * 1.7, H - 18 - p.h); ctx.stroke(); }
  // bubbles
  ctx.strokeStyle = 'rgba(255,255,255,0.4)'; ctx.lineWidth = 1.2;
  for (const b of BUBBLES) { const by = sy + 30 + ((b.y + t * b.v) % 1) * (H - sy - 70);
    ctx.beginPath(); ctx.arc(b.x + Math.sin(t * 2 + b.y * 20) * 4, H - (by - sy), b.r, 0, 7); ctx.stroke(); }

  // cruising shoal (shadows + a few coloured)
  for (const f of V.school) {
    drawFish(ctx, f.x, f.y, f.len, f.hue, f.shape, f.dir,
      { alpha: f.colored ? 0.92 : 0.34, silhouette: !f.colored, wiggle: t * 6 + f.phase, rarity: f.rarity });
  }

  // surface shimmer
  ctx.fillStyle = 'rgba(255,255,255,0.35)';
  for (let x = 0; x < W; x += 26) { const w = 12 + Math.sin(t * 2.4 + x * 0.05) * 6; ctx.fillRect(x + Math.sin(t + x) * 4, sy - 2 + Math.sin(t * 3 + x * 0.08) * 1.6, w, 2.4); }
  ctx.fillStyle = 'rgba(255,255,255,0.16)'; ctx.fillRect(0, sy, W, 5);

  const bend = V.rodBend || 0;
  const tip = drawAngler(ctx, sy, bend, t, V.holding);

  // aim arc preview while idle/charging
  if (V.aimDots) {
    ctx.fillStyle = 'rgba(255,255,255,0.75)';
    for (const d of V.aimDots) { ctx.beginPath(); ctx.arc(d.x, d.y, 3.2, 0, 7); ctx.fill(); }
    ctx.strokeStyle = 'rgba(255,120,90,0.9)'; ctx.lineWidth = 2.4;
    const last = V.aimDots[V.aimDots.length - 1];
    ctx.beginPath(); ctx.arc(last.x, sy, 13 + Math.sin(t * 5) * 2.5, 0, 7); ctx.stroke();
  }

  // line + terminal tackle
  const end = V.lineEnd; // {x,y} or null
  if (end) {
    ctx.strokeStyle = V.fight ? 'rgba(255,255,255,0.95)' : 'rgba(240,248,255,0.8)';
    ctx.lineWidth = V.fight ? 2.6 : 1.8;
    const sag = V.fight ? 6 : 34;
    ctx.beginPath(); ctx.moveTo(tip.x, tip.y);
    ctx.quadraticCurveTo((tip.x + end.x) / 2, Math.max(tip.y, end.y) + sag, end.x, end.y); ctx.stroke();
  }
  if (V.bobber) {
    const b = V.bobber;
    ctx.strokeStyle = 'rgba(255,255,255,0.55)'; ctx.lineWidth = 2;
    for (let i = 0; i < 3; i++) { const r = 12 + ((t * 26 + i * 15) % 44);
      ctx.globalAlpha = 0.55 - r / 110; ctx.beginPath(); ctx.ellipse(b.x, sy + 3, r, r * 0.3, 0, 0, 7); ctx.stroke(); }
    ctx.globalAlpha = 1;
    ctx.fillStyle = '#e23b3b'; ctx.beginPath(); ctx.arc(b.x, b.y, 10, Math.PI, 7); ctx.fill();
    ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(b.x, b.y, 10, 0, Math.PI); ctx.fill();
    ctx.fillStyle = '#ffd94d'; ctx.fillRect(b.x - 2, b.y - 20, 4, 12);
  }
  if (V.lure) { // the lure itself at depth, glinting
    const l = V.lure;
    ctx.fillStyle = '#ffd94d'; ctx.beginPath(); ctx.ellipse(l.x, l.y, 9, 4.5, 0.5, 0, 7); ctx.fill();
    ctx.strokeStyle = '#c0c8ce'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(l.x + 8, l.y + 5, 5, 0.4, 3.6); ctx.stroke();
    if (Math.sin(t * 6) > 0.55) { ctx.fillStyle = 'rgba(255,255,200,0.9)';
      ctx.beginPath(); ctx.arc(l.x - 3, l.y - 3, 2.6, 0, 7); ctx.fill(); }
  }
  // the hooked fish (fight) — big, coloured, glowing if rare+
  if (V.fightFish) {
    const ff = V.fightFish;
    drawFish(ctx, ff.x, ff.y, ff.len, ff.hue, ff.shape, ff.dir,
      { glow: ff.rarity >= 2, wiggle: t * 11, rarity: ff.rarity });
    if (ff.leap > 0.25) { // spray under a leaping fish
      ctx.fillStyle = 'rgba(255,255,255,0.8)';
      for (let i = 0; i < 16; i++) { const px = ff.x - 60 + i * 8, py = sy - Math.abs(Math.sin(i * 2.7 + t * 9)) * 34;
        ctx.beginPath(); ctx.arc(px, py, 2.6, 0, 7); ctx.fill(); }
    }
  }
  // bite flash
  if (V.biteAt) {
    const b = V.biteAt, pulse = 1 + Math.sin(t * 16) * 0.16;
    ctx.save(); ctx.translate(b.x, b.y - 58); ctx.scale(pulse, pulse);
    ctx.fillStyle = '#ffcf3f'; ctx.beginPath(); ctx.arc(0, 0, 25, 0, 7); ctx.fill();
    ctx.strokeStyle = '#8a5a00'; ctx.lineWidth = 3; ctx.stroke();
    txt(ctx, '!', 0, 2, 38, '#5c3a00', 'center', 900); ctx.restore();
  }
  // particles
  for (const p of V.particles) {
    ctx.globalAlpha = clamp(p.life, 0, 1); ctx.fillStyle = p.color;
    ctx.beginPath(); ctx.arc(p.x, p.y, p.size, 0, 7); ctx.fill();
  }
  ctx.globalAlpha = 1;
  // weather
  if (state.weather === 'Rain') {
    ctx.strokeStyle = 'rgba(190,220,245,0.55)'; ctx.lineWidth = 1.6;
    ctx.beginPath();
    for (let i = 0; i < 90; i++) { const x = (i * 149 + t * 420) % W, y = (i * 97 + t * 640) % (sy + 60);
      ctx.moveTo(x, y); ctx.lineTo(x - 5, y + 17); }
    ctx.stroke();
  }
  if (state.weather === 'Mist') { ctx.fillStyle = 'rgba(235,242,245,0.20)'; ctx.fillRect(0, sy - 90, W, 110); }
  if (night) { ctx.fillStyle = 'rgba(255,240,150,0.9)';
    for (let i = 0; i < 22; i++) { const x = (i * 173 + Math.sin(t * 0.7 + i) * 30 + W) % W, y = 190 + (i * 53) % 130 + Math.cos(t + i) * 8;
      ctx.globalAlpha = 0.35 + 0.65 * Math.abs(Math.sin(t * 1.7 + i * 2)); ctx.beginPath(); ctx.arc(x, y, 2.2, 0, 7); ctx.fill(); }
    ctx.globalAlpha = 1; }
  // vignette
  const vg = grad(ctx, W / 2, H / 2, W / 2, H, [[0, 'rgba(0,0,0,0)'], [1, 'rgba(4,12,20,0.34)']]);
  ctx.fillStyle = vg; ctx.fillRect(0, 0, W, H);
  return { sy, tip };
}
