// ui.js — HUD, spot tabs, log strip, catch card, 96-item shop, 48-species
// almanac, day ledger, title and season-end screens. Clickable zones are
// pushed into V.zones each frame for main.js to hit-test.

import { SPECIES, RARITIES } from './species.js';
import { SPOTS, DEPTH_NAMES } from './spots.js';
import { SHOP_ITEMS, CATEGORIES, statsFor } from './shop.js';
import { activeOrders, seasonGrade, clamp } from './state.js';
import { rr, txt, drawFish, W, H } from './render.js';

const PANEL = 'rgba(7,22,36,0.90)', PANEL2 = 'rgba(13,38,58,0.92)';
const GOLD = '#ffc94d', INK = '#eaf4f8', DIM = '#9fc3d4';
const CAT_COLORS = { Rod: '#e0a458', Reel: '#5ab0e6', Line: '#7fd08a', Lure: '#e07fb0', Boat: '#c07fe0' };

function panel(ctx, x, y, w, h, r = 14) {
  ctx.fillStyle = PANEL; rr(ctx, x, y, w, h, r); ctx.fill();
  ctx.strokeStyle = 'rgba(140,200,230,0.35)'; ctx.lineWidth = 1.6; ctx.stroke();
}
function button(ctx, V, x, y, w, h, label, action, opts = {}) {
  const { fill = '#1d5f7a', color = '#fff', size = 19, data = null, disabled = false } = opts;
  ctx.fillStyle = disabled ? 'rgba(70,90,105,0.8)' : fill;
  rr(ctx, x, y, w, h, 10); ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.35)'; ctx.lineWidth = 1.4; ctx.stroke();
  txt(ctx, label, x + w / 2, y + h / 2 + 1, size, disabled ? '#aebfca' : color, 'center', 800);
  if (!disabled) V.zones.push({ x, y, w, h, action, data });
}
const tideStr = (tide) => (tide > 0 ? `+${tide}` : `${tide}`);

export function drawHUD(ctx, V) {
  const s = V.state;
  ctx.fillStyle = 'rgba(5,17,28,0.88)'; ctx.fillRect(0, 0, W, 58);
  ctx.fillStyle = GOLD; ctx.fillRect(0, 58, W, 3);
  txt(ctx, 'TIDELEDGER', 18, 30, 25, GOLD, 'left', 900);
  txt(ctx, `Day ${Math.min(s.day, 12)}/12`, 196, 30, 21, INK, 'left', 800);
  txt(ctx, `${s.weather} · ${s.timeOfDay}`, 292, 30, 17, DIM);
  const stats = [
    [`🪙 ${s.coins}`, GOLD], [`🎣 Caught ${s.caught}`, INK],
    [`🌊 Released ${s.released}`, '#8fd8f2'], [`Tide ${tideStr(s.tide)}`, '#8fd8f2'],
    [`Casts ${s.castsLeft}`, s.castsLeft <= 2 ? '#ff9d7a' : INK],
  ];
  let x = 438;
  for (const [label, color] of stats) { txt(ctx, label, x, 30, 17.5, color, 'left', 800); x += ctx.measureText(label).width + 17; }
  button(ctx, V, 1006, 10, 82, 38, 'Shop B', 'shop', { size: 16 });
  button(ctx, V, 1096, 10, 92, 38, 'Almanac A', 'almanac', { size: 16 });
  button(ctx, V, 1196, 10, 72, 38, 'End Day', 'endday', { size: 15, fill: '#7a4a1d' });
  // 12 spot tabs
  SPOTS.forEach((spot, i) => {
    const tx = 10 + i * 105, ty = 68, tw = 100, th = 34;
    const unlocked = s.day >= spot.unlockDay, current = i === s.spotIndex;
    ctx.fillStyle = current ? 'rgba(255,201,77,0.94)' : unlocked ? 'rgba(9,32,50,0.82)' : 'rgba(40,52,62,0.72)';
    rr(ctx, tx, ty, tw, th, 9); ctx.fill();
    const label = unlocked ? spot.name : `🔒 Day ${spot.unlockDay}`;
    let fs = 13.5;
    ctx.font = `800 ${fs}px "Segoe UI", system-ui, sans-serif`;
    while (ctx.measureText(label).width > tw - 8 && fs > 9) { fs -= 0.5; ctx.font = `800 ${fs}px "Segoe UI", system-ui, sans-serif`; }
    txt(ctx, label, tx + tw / 2, ty + th / 2 + 1, fs,
      current ? '#3a2a00' : unlocked ? INK : '#8aa2b0', 'center', 800);
    if (unlocked && !current) V.zones.push({ x: tx, y: ty, w: tw, h: th, action: 'spot', data: i });
  });
  // shoal health + depth selector, bottom-left over the shallows
  const shoal = s.shoals[s.spotIndex];
  panel(ctx, 10, 540, 252, 104, 12);
  txt(ctx, SPOTS[s.spotIndex].name, 24, 562, 18, GOLD, 'left', 800);
  txt(ctx, 'Shoal', 24, 588, 14, DIM);
  ctx.fillStyle = 'rgba(255,255,255,0.15)'; rr(ctx, 76, 580, 118, 13, 6); ctx.fill();
  ctx.fillStyle = shoal > 1 ? '#7fd08a' : shoal > 0.6 ? '#ffc94d' : '#ff7a5c';
  rr(ctx, 76, 580, 118 * clamp(shoal / 1.6, 0, 1), 13, 6); ctx.fill();
  txt(ctx, shoal > 1.15 ? 'fat' : shoal > 0.75 ? 'healthy' : shoal > 0.45 ? 'thin' : 'starved', 202, 587, 14, INK);
  ['Shallows', 'Mid', 'Deep'].forEach((name, d) => {
    const bx = 20 + d * 80, disabled = d > SPOTS[s.spotIndex].maxDepth;
    button(ctx, V, bx, 604, 74, 28, name, 'depth',
      { size: 13.5, data: d, disabled, fill: s.depth === d ? '#b8860b' : '#1d5f7a' });
  });
}

export function drawLogStrip(ctx, V) {
  const s = V.state;
  ctx.fillStyle = 'rgba(5,17,28,0.90)'; ctx.fillRect(0, H - 66, W, 66);
  ctx.fillStyle = GOLD; ctx.fillRect(0, H - 69, W, 3);
  txt(ctx, 'DAY LEDGER', 16, H - 46, 15, GOLD, 'left', 900);
  txt(ctx, `kept ${s.dayKeptValue}🪙 · released ${s.dayReleased} · tide bank +${(s.tideBank || 0).toFixed(1)}`,
    16, H - 20, 16, INK, 'left', 700);
  // recent catch chips
  let x = 330;
  for (const r of s.recent.slice(0, 4)) {
    const sp = SPECIES[r.speciesId];
    ctx.fillStyle = 'rgba(20,50,72,0.95)'; rr(ctx, x, H - 58, 172, 50, 10); ctx.fill();
    ctx.strokeStyle = RARITIES[r.rarity].color; ctx.lineWidth = 1.6; ctx.stroke();
    drawFish(ctx, x + 30, H - 33, 46, sp.hue, sp.shape, 1, { wiggle: V.t * 5, rarity: r.rarity });
    let name = sp.name;
    ctx.font = '800 13px "Segoe UI", system-ui, sans-serif';
    while (ctx.measureText(name).width > 108 && name.length > 4) name = name.slice(0, -2);
    if (name !== sp.name) name = name.trim() + '…';
    txt(ctx, name, x + 58, H - 44, 13, INK, 'left', 800);
    txt(ctx, `${r.cm}cm · ${r.keep ? `kept ${r.value}🪙` : 'released 🌊'}`, x + 58, H - 24, 12, DIM);
    x += 182;
  }
  // live market orders
  const orders = activeOrders(s);
  txt(ctx, 'NEXT ORDER', 1078, H - 46, 14, GOLD, 'left', 900);
  if (orders[0]) {
    const o = orders[0], sp = SPECIES[o.speciesId];
    txt(ctx, `${sp.name} ≥${o.minCm}cm`, 1078, H - 27, 14.5, INK, 'left', 700);
    txt(ctx, `+${o.bonus}🪙 ${o.buyer}`, 1078, H - 11, 13, '#7fd08a');
  }
}

export function drawPrompt(ctx, V, text, sub = '') {
  const w = Math.max(430, ctx.measureText(text).width + 90);
  panel(ctx, W / 2 - w / 2, H - 142, w, sub ? 62 : 46, 23);
  txt(ctx, text, W / 2, H - 142 + (sub ? 22 : 24), 21, INK, 'center', 800);
  if (sub) txt(ctx, sub, W / 2, H - 142 + 46, 15, DIM, 'center', 600);
}

export function drawPowerMeter(ctx, V) {
  const { power, angle } = V;
  panel(ctx, 14, 292, 64, 236, 12);
  txt(ctx, 'POWER', 46, 312, 13, GOLD, 'center', 900);
  ctx.fillStyle = 'rgba(255,255,255,0.14)'; rr(ctx, 34, 326, 24, 146, 8); ctx.fill();
  const h = 146 * power;
  const g = ctx.createLinearGradient(0, 472, 0, 326);
  g.addColorStop(0, '#5ab0e6'); g.addColorStop(0.7, '#ffc94d'); g.addColorStop(1, '#ff5c3a');
  ctx.fillStyle = g; rr(ctx, 34, 472 - h, 24, h, 8); ctx.fill();
  txt(ctx, `${Math.round(power * 100)}%`, 46, 490, 16, INK, 'center', 800);
  txt(ctx, `aim ${Math.round(angle)}°`, 46, 514, 13, DIM, 'center', 700);
}

export function drawFightMeters(ctx, V) {
  const f = V.fight;
  // tension bar, top centre
  panel(ctx, 390, 112, 500, 86, 14);
  txt(ctx, 'LINE TENSION', 640, 132, 16, GOLD, 'center', 900);
  ctx.fillStyle = 'rgba(255,255,255,0.14)'; rr(ctx, 420, 146, 440, 20, 9); ctx.fill();
  const frac = clamp(f.tension / f.tensionCap, 0, 1);
  ctx.fillStyle = frac > 0.85 ? (Math.sin(V.t * 14) > 0 ? '#ff3b30' : '#ff8a5c') : frac > 0.6 ? '#ffb03a' : '#7fd08a';
  rr(ctx, 420, 146, 440 * frac, 20, 9); ctx.fill();
  txt(ctx, f.telegraph > 0 ? '⚠ IT IS ABOUT TO SURGE — LET GO!' : f.surging > 0 ? 'SURGING! GIVE LINE!' : 'HOLD to reel · RELEASE to give line',
    640, 184, 16, f.telegraph > 0 || f.surging > 0 ? '#ff9d7a' : INK, 'center', 800);
  // distance + stamina, right
  panel(ctx, 1010, 112, 256, 86, 14);
  txt(ctx, `🎣 ${Math.max(0, f.distance).toFixed(0)} m out`, 1138, 134, 20, INK, 'center', 900);
  ctx.fillStyle = 'rgba(255,255,255,0.14)'; rr(ctx, 1030, 150, 216, 12, 6); ctx.fill();
  ctx.fillStyle = '#5ab0e6'; rr(ctx, 1030, 150, 216 * (1 - f.distance / f.maxDistance), 12, 6); ctx.fill();
  txt(ctx, 'fish stamina', 1030, 180, 13, DIM);
  ctx.fillStyle = 'rgba(255,255,255,0.14)'; rr(ctx, 1130, 174, 116, 11, 5); ctx.fill();
  ctx.fillStyle = '#e07fb0'; rr(ctx, 1130, 174, 116 * clamp(f.stamina / f.maxStamina, 0, 1), 11, 5); ctx.fill();
}

export function drawCatchCard(ctx, V, withLedger = false) {
  const c = V.caught, sp = SPECIES[c.speciesId], rar = RARITIES[c.rarity];
  ctx.fillStyle = 'rgba(3,10,18,0.45)'; ctx.fillRect(0, 0, W, H);
  const x = withLedger ? 150 : 360, y = 108, w = 560, h = 470;
  panel(ctx, x, y, w, h, 20);
  ctx.strokeStyle = rar.color; ctx.lineWidth = 3.4; rr(ctx, x, y, w, h, 20); ctx.stroke();
  txt(ctx, c.rarity >= 4 ? '✦ LEGENDARY CATCH ✦' : rar.name.toUpperCase() + ' CATCH', x + w / 2, y + 38, 21, rar.color, 'center', 900);
  if (c.isNew) { ctx.fillStyle = GOLD; rr(ctx, x + w - 128, y + 18, 104, 34, 17); ctx.fill();
    txt(ctx, 'NEW! 📖', x + w - 76, y + 36, 17, '#3a2a00', 'center', 900); }
  // fish portrait over water disc
  const cx = x + w / 2, cy = y + 168;
  const g = ctx.createRadialGradient(cx, cy, 10, cx, cy, 190);
  g.addColorStop(0, 'rgba(90,176,230,0.5)'); g.addColorStop(1, 'rgba(90,176,230,0)');
  ctx.fillStyle = g; ctx.beginPath(); ctx.arc(cx, cy, 190, 0, 7); ctx.fill();
  drawFish(ctx, cx, cy, clamp(170 + c.cm * 0.85, 200, 440), sp.hue, sp.shape, 1,
    { glow: c.rarity >= 2, wiggle: V.t * 4, rarity: c.rarity });
  txt(ctx, sp.name, cx, y + 292, 40, INK, 'center', 900);
  txt(ctx, `${c.cm} cm · ${c.kg} kg · ${DEPTH_NAMES[sp.depth]}`, cx, y + 330, 20, DIM, 'center', 700);
  const order = activeOrders(V.state).find((o) => o.speciesId === sp.id && c.cm >= o.minCm);
  if (order) txt(ctx, `📜 Order match: +${order.bonus}🪙 from the ${order.buyer}!`, cx, y + 360, 17, '#7fd08a', 'center', 800);
  button(ctx, V, x + 34, y + h - 96, 238, 66, `KEEP  +${c.value}🪙`, 'keep',
    { fill: '#2e7d46', size: 22 });
  txt(ctx, 'coins today · shoal thins', x + 153, y + h - 18, 13.5, DIM, 'center', 600);
  button(ctx, V, x + w - 272, y + h - 96, 238, 66, 'RELEASE 🌊', 'release',
    { fill: '#1d6f9e', size: 22 });
  txt(ctx, 'tide rises · shoal fattens', x + w - 153, y + h - 18, 13.5, DIM, 'center', 600);
  txt(ctx, 'K = keep · R = release', cx, y + h - 112, 14, DIM, 'center', 600);
  if (withLedger) drawLedgerPanel(ctx, V, 760, 108, 400, 470, true);
}

function drawLedgerPanel(ctx, V, x, y, w, h, compact = false) {
  const s = V.state, L = V.ledgerPreview || s.ledger;
  panel(ctx, x, y, w, h, 18);
  txt(ctx, `📒 DAY ${L ? L.day : s.day} LEDGER`, x + w / 2, y + 36, 24, GOLD, 'center', 900);
  const rows = L ? [
    ['Kept & sold', `${L.kept} fish · ${L.keptValue}🪙`],
    ['Released', `${L.released} fish 🌊`],
    ['Tide', `${tideStr(L.tideFrom)} → ${tideStr(L.tideTo)}`],
    ['Purse', `${L.coins}🪙`],
  ] : [
    ['Kept & sold', `${s.dayKept} fish · ${s.dayKeptValue}🪙`],
    ['Released', `${s.dayReleased} fish 🌊`],
    ['Tide bank', `+${(s.tideBank || 0).toFixed(1)} for tomorrow`],
    ['Purse', `${s.coins}🪙`],
  ];
  rows.forEach(([k, v], i) => {
    txt(ctx, k, x + 28, y + 82 + i * 34, 18, DIM);
    txt(ctx, v, x + w - 28, y + 82 + i * 34, 18, INK, 'right', 800);
  });
  txt(ctx, 'SHOAL HEALTH BY SPOT', x + 28, y + 232, 14, GOLD, 'left', 900);
  SPOTS.forEach((spot, i) => {
    const by = y + (compact ? 248 : 254) + i * (compact ? 15 : 19);
    const unlocked = s.day >= spot.unlockDay || (L && L.day >= spot.unlockDay);
    txt(ctx, spot.name, x + 28, by, 13, unlocked ? INK : '#6d8798');
    ctx.fillStyle = 'rgba(255,255,255,0.13)'; rr(ctx, x + 196, by - 6, w - 240, 11, 5); ctx.fill();
    const shoal = (L ? L.shoals[i] : s.shoals[i]);
    ctx.fillStyle = shoal > 1 ? '#7fd08a' : shoal > 0.6 ? '#ffc94d' : '#ff7a5c';
    rr(ctx, x + 196, by - 6, (w - 240) * clamp(shoal / 1.6, 0, 1), 11, 5); ctx.fill();
  });
  if (L) txt(ctx, L.verdict, x + w / 2, y + h - 24, 15.5, '#8fd8f2', 'center', 700);
}

export function drawLedger(ctx, V) {
  ctx.fillStyle = 'rgba(3,10,18,0.55)'; ctx.fillRect(0, 0, W, H);
  drawLedgerPanel(ctx, V, 390, 84, 500, 520);
  button(ctx, V, 520, 616, 240, 54, V.state.finished ? 'Season results →' : `Start Day ${V.state.day} →`,
    'ledger-continue', { fill: '#2e7d46', size: 20 });
}

export function drawShop(ctx, V) {
  const s = V.state, stats = statsFor(s.owned);
  ctx.fillStyle = 'rgba(4,14,24,0.985)'; ctx.fillRect(0, 0, W, H);
  txt(ctx, '🛠 TACKLE SHOP — 96 upgrades', 28, 40, 30, GOLD, 'left', 900);
  txt(ctx, `🪙 ${s.coins}    owned ${s.owned.length}/96`, 28, 74, 19, INK, 'left', 800);
  CATEGORIES.forEach((c, i) => {
    txt(ctx, `${c.icon} ${c.cat} ×${c.count}`, 330 + i * 128, 74, 15, CAT_COLORS[c.cat], 'left', 800);
  });
  button(ctx, V, 1146, 18, 110, 42, 'Close ✕', 'close-overlay', { size: 17 });
  // 96-cell grid: 12 x 8
  const gx = 28, gy = 98, cell = 61, gap = 5;
  SHOP_ITEMS.forEach((item, i) => {
    const cx = gx + (i % 12) * (cell + gap), cy = gy + Math.floor(i / 12) * (cell + gap);
    const owned = s.owned.includes(item.id);
    const equipped = stats.best[item.stat] === item.power && owned;
    const selected = V.shopSel === item.id;
    ctx.fillStyle = owned ? 'rgba(46,125,70,0.55)' : 'rgba(18,44,66,0.95)';
    rr(ctx, cx, cy, cell, cell, 9); ctx.fill();
    ctx.fillStyle = CAT_COLORS[item.cat]; ctx.fillRect(cx, cy, cell, 5);
    ctx.strokeStyle = selected ? GOLD : equipped ? '#7fd08a' : 'rgba(140,200,230,0.25)';
    ctx.lineWidth = selected ? 3 : 1.4; rr(ctx, cx, cy, cell, cell, 9); ctx.stroke();
    txt(ctx, item.icon, cx + cell / 2, cy + 24, 21, INK, 'center', 400);
    txt(ctx, owned ? (equipped ? '★ in use' : 'owned') : `${item.price}🪙`, cx + cell / 2, cy + 48, 12.5,
      owned ? '#a8e6b0' : s.coins >= item.price ? GOLD : '#7d97a8', 'center', 800);
    V.zones.push({ x: cx, y: cy, w: cell, h: cell, action: 'shop-select', data: item.id });
  });
  // right rail: selected item, stats, almanac mini, orders
  const rx = 846, rw = 406;
  panel(ctx, rx, 98, rw, 196, 14);
  const item = SHOP_ITEMS[V.shopSel ?? 0];
  const owned = s.owned.includes(item.id);
  txt(ctx, `${item.icon} ${item.name}`, rx + 20, 128, 23, INK, 'left', 900);
  txt(ctx, `${item.cat} · tier ${item.tier} · +${item.power}${item.unit}`, rx + 20, 158, 16, CAT_COLORS[item.cat], 'left', 700);
  txt(ctx, owned ? 'Already in your tackle box.' : `Price ${item.price}🪙 — best piece per bench fishes.`,
    rx + 20, 186, 15, DIM);
  if (!owned) button(ctx, V, rx + 20, 208, 200, 48, `BUY ${item.price}🪙`, 'shop-buy',
    { fill: s.coins >= item.price ? '#2e7d46' : '#5a6b76', size: 19, data: item.id });
  else txt(ctx, '✓ owned', rx + 20, 232, 19, '#7fd08a', 'left', 900);
  txt(ctx, `cast ×${stats.castReach.toFixed(2)} · reel ×${stats.reelSpeed.toFixed(2)} · line ${stats.tensionCap} · rare ×${stats.rareBonus.toFixed(2)}`,
    rx + 20, 268, 14.5, DIM);
  txt(ctx, `${stats.castsPerDay} casts/day · bite rate ×${stats.biteRate.toFixed(2)}`, rx + 20, 288, 14.5, DIM);
  panel(ctx, rx, 306, rw, 210, 14);
  const found = Object.keys(s.almanac).length;
  txt(ctx, `📖 ALMANAC ${found}/48 species`, rx + 20, 332, 18, GOLD, 'left', 900);
  SPECIES.forEach((sp, i) => {
    const fx = rx + 34 + (i % 8) * 47, fy = 366 + Math.floor(i / 8) * 26;
    const got = !!s.almanac[sp.id];
    drawFish(ctx, fx, fy, 38, sp.hue, sp.shape, 1, { silhouette: !got, alpha: got ? 1 : 0.55, rarity: sp.rarity });
  });
  panel(ctx, rx, 528, rw, 160, 14);
  txt(ctx, '📜 MARKET ORDERS (144 in the book)', rx + 20, 554, 17, GOLD, 'left', 900);
  activeOrders(s).forEach((o, i) => {
    const sp = SPECIES[o.speciesId];
    txt(ctx, `${o.buyer}: ${sp.name} ≥${o.minCm}cm`, rx + 20, 586 + i * 32, 15.5, INK);
    txt(ctx, `+${o.bonus}🪙`, rx + rw - 20, 586 + i * 32, 15.5, '#7fd08a', 'right', 800);
  });
  txt(ctx, 'Click a cell to inspect · Enter buys · B/Esc closes', 28, 652, 15, DIM);
  txt(ctx, 'Boats add casts per day. Lures hurry bites and tempt rare fish.', 28, 680, 15, DIM);
}

export function drawAlmanac(ctx, V) {
  const s = V.state, found = Object.keys(s.almanac).length;
  ctx.fillStyle = 'rgba(4,14,24,0.985)'; ctx.fillRect(0, 0, W, H);
  txt(ctx, `📖 FISH ALMANAC — ${found}/48 species logged`, 28, 42, 30, GOLD, 'left', 900);
  txt(ctx, 'Silhouettes fill in when you land a species. Released fish are marked 🌊.', 28, 74, 16, DIM);
  button(ctx, V, 1146, 18, 110, 42, 'Close ✕', 'close-overlay', { size: 17 });
  SPECIES.forEach((sp, i) => {
    const cx = 28 + (i % 8) * 154, cy = 96 + Math.floor(i / 8) * 98, cw = 146, ch = 90;
    const entry = s.almanac[sp.id];
    ctx.fillStyle = entry ? 'rgba(18,50,74,0.95)' : 'rgba(22,34,46,0.9)';
    rr(ctx, cx, cy, cw, ch, 11); ctx.fill();
    ctx.strokeStyle = RARITIES[sp.rarity].color; ctx.lineWidth = entry ? 2 : 1; ctx.stroke();
    drawFish(ctx, cx + cw / 2, cy + 32, 86, sp.hue, sp.shape, 1,
      { silhouette: !entry, alpha: entry ? 1 : 0.6, wiggle: V.t * 3 + i, rarity: sp.rarity });
    txt(ctx, entry ? sp.name : '???', cx + cw / 2, cy + 62, 13.5, entry ? INK : '#7d97a8', 'center', 800);
    txt(ctx, entry ? `best ${entry.bestCm}cm · ×${entry.count}${entry.released ? ` · 🌊${entry.released}` : ''}` : RARITIES[sp.rarity].name,
      cx + cw / 2, cy + 79, 12, entry ? DIM : RARITIES[sp.rarity].color, 'center', 600);
  });
}

export function drawTitle(ctx, V) {
  ctx.fillStyle = 'rgba(3,12,22,0.38)'; ctx.fillRect(0, 0, W, H);
  txt(ctx, 'TIDELEDGER', W / 2, 128, 96, GOLD, 'center', 900);
  txt(ctx, 'Release today. Reap tomorrow.', W / 2, 192, 31, '#dff3fb', 'center', 700);
  txt(ctx, 'Every fish you release raises tomorrow\u2019s tide and fattens the shoals. Every fish you keep pays today — and thins them.',
    W / 2, 232, 18.5, '#cfe8f2', 'center', 600);
  panel(ctx, 340, 268, 600, 252, 18);
  const lines = [
    '🎣  HOLD Space / mouse to charge, release to cast',
    '❗  Press Space the instant the bite flashes',
    '💪  HOLD to reel — but let go when it surges!',
    '🪙  KEEP for coins   ·   🌊 RELEASE for tide',
    '📒  Balance the ledger across a 12-day season',
  ];
  lines.forEach((l, i) => txt(ctx, l, 384, 306 + i * 42, 20, INK, 'left', 700));
  button(ctx, V, 490, 544, 300, 62, '▶  START FISHING', 'start', { fill: '#2e7d46', size: 25 });
  txt(ctx, '48 species × 5 rarities · 12 spots · 96 tackle upgrades · 144 market orders',
    W / 2, 644, 18, GOLD, 'center', 800);
  txt(ctx, '←/→ spots · W/S depth · B shop · A almanac · P pause · M mute', W / 2, 674, 15, DIM, 'center', 600);
}

export function drawSeasonEnd(ctx, V) {
  const s = V.state, g = seasonGrade(s);
  ctx.fillStyle = 'rgba(3,10,18,0.62)'; ctx.fillRect(0, 0, W, H);
  panel(ctx, 340, 90, 600, 500, 20);
  txt(ctx, '📒 THE SEASON LEDGER CLOSES', W / 2, 140, 28, GOLD, 'center', 900);
  txt(ctx, g.grade, W / 2, 238, 120, GOLD, 'center', 900);
  txt(ctx, `keeper of the tide · score ${g.score}`, W / 2, 308, 19, DIM, 'center', 700);
  const rows = [
    ['Season earnings', `${s.seasonEarnings}🪙`], ['Fish caught', `${s.caught}`],
    ['Kept / released', `${s.kept} / ${s.released}`], ['Species logged', `${g.species}/48`],
    ['Orders filled', `${s.ordersDone}/144`], ['Final tide', tideStr(s.tide)],
  ];
  rows.forEach(([k, v], i) => {
    txt(ctx, k, 420, 352 + i * 34, 18, DIM);
    txt(ctx, v, 860, 352 + i * 34, 18, INK, 'right', 800);
  });
  button(ctx, V, 490, 610, 300, 56, '↻  NEW SEASON', 'restart', { fill: '#2e7d46', size: 22 });
}

export function drawPause(ctx, V) {
  ctx.fillStyle = 'rgba(3,10,18,0.6)'; ctx.fillRect(0, 0, W, H);
  panel(ctx, 390, 170, 500, 360, 18);
  txt(ctx, '⏸ PAUSED', W / 2, 222, 36, GOLD, 'center', 900);
  const lines = ['Hold Space/mouse — charge & cast', 'Space on the ❗ — hook the bite',
    'Hold — reel · Release — give line', 'K keep · R release · ←/→ spots · W/S depth',
    'B shop · A almanac · N end day · M mute'];
  lines.forEach((l, i) => txt(ctx, l, W / 2, 282 + i * 40, 19, INK, 'center', 700));
  button(ctx, V, 520, 452, 240, 52, 'Resume', 'pause', { fill: '#2e7d46', size: 21 });
}
