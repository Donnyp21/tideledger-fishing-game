// main.js — TIDELEDGER game loop, input, mode machine and screenshot scenes.
// Modes: title → idle → charging → flying → waiting → bite → fight → catch,
// with shop / almanac / pause overlays, a day ledger and a season end.

import { SPECIES } from './species.js';
import { SPOTS, DEPTH_Y } from './spots.js';
import { SHOP_ITEMS, statsFor } from './shop.js';
import { createSeason, rollCatch, applyDecision, endDay, mulberry32, clamp } from './state.js';
import { chargePower, castTarget, castPoint, biteDelay, hookGrade, lureRestY, ROD_TIP } from './cast.js';
import { createFight, stepFight, fightFishPos } from './fight.js';
import { drawScene, surfaceY, W, H } from './render.js';
import * as ui from './ui.js';
import { ensureAudio, sfx, toggleMute } from './audio.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const params = new URLSearchParams(location.search);
const shot = params.get('shot');
const seed = parseInt(params.get('seed') || '7', 10);
let rng = mulberry32(seed * 7919 + 13);

const V = {
  state: createSeason(seed), mode: 'title', overlay: null, t: 0, zones: [],
  school: [], particles: [], power: 0, angle: 42, holding: false,
  bobber: null, lure: null, lineEnd: null, fight: null, fightFish: null,
  caught: null, shopSel: 72, message: null, rodBend: 0, aimDots: null, biteAt: null,
  catchWithLedger: false, ledgerPreview: null, frozen: false,
};
let heldSince = 0, flyT = 0, flyTarget = null, biteTimer = 0, biteStart = 0, curious = null;
let reelClickT = 0, saveExists = false;

function makeSchool() {
  const s = V.state, shoal = s.shoals[s.spotIndex];
  const n = Math.round(9 + shoal * 7);
  V.school = Array.from({ length: n }, () => {
    const sp = SPECIES[Math.floor(rng() * 36)]; // mostly common/uncommon cruisers
    const depth = Math.min(SPOTS[s.spotIndex].maxDepth, sp.depth);
    return {
      x: 360 + rng() * 860, y: DEPTH_Y[depth] - s.tide * 5 + (rng() - 0.5) * 56,
      len: 44 + rng() * 74, hue: sp.hue, shape: sp.shape, rarity: sp.rarity,
      dir: rng() > 0.5 ? 1 : -1, speed: 14 + rng() * 30, phase: rng() * 9,
      colored: rng() > 0.55, depth,
    };
  });
}
function say(text, sub = '', seconds = 2.6) { V.message = { text, sub, until: V.t + seconds }; }
function burst(x, y, n, color, speed = 130, grav = 260) {
  for (let i = 0; i < n; i++) {
    const a = rng() * Math.PI * 2, v = speed * (0.3 + rng());
    V.particles.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 70, life: 0.7 + rng() * 0.7, color, size: 2 + rng() * 3.4, grav });
  }
}
function save() {
  if (shot) return;
  try { localStorage.setItem('tideledger-save-v1', JSON.stringify(V.state)); } catch { /* private mode */ }
}
function load() {
  try {
    const raw = localStorage.getItem('tideledger-save-v1');
    if (raw) { V.state = JSON.parse(raw); saveExists = true; }
  } catch { /* fresh season */ }
}

function toIdle() {
  V.mode = 'idle'; V.bobber = null; V.lure = null; V.lineEnd = null;
  V.fight = null; V.fightFish = null; V.biteAt = null; curious = null;
  if (V.state.castsLeft <= 0 && !V.state.finished) { closeDay(); return; }
  save();
}
function closeDay() {
  endDay(V.state, rng);
  V.mode = 'ledger'; V.bobber = null; V.lure = null; V.lineEnd = null; V.fight = null;
  makeSchool(); save();
}
function startCast(power) {
  const s = V.state, stats = statsFor(s.owned);
  flyTarget = castTarget(power, V.angle, stats.castReach, s.tide);
  flyT = 0; V.mode = 'flying'; V.power = power; s.castsLeft--;
  sfx.cast();
}
function landBobber() {
  const s = V.state;
  V.bobber = { x: flyTarget.x, y: surfaceY(s.tide) };
  V.lure = { x: flyTarget.x, y: surfaceY(s.tide) + 14 };
  V.mode = 'waiting';
  biteTimer = biteDelay(rng, s.shoals[s.spotIndex], statsFor(s.owned).biteRate);
  curious = V.school.filter((f) => f.depth === s.depth)[0] || V.school[0] || null;
  burst(flyTarget.x, surfaceY(s.tide), 22, 'rgba(230,248,255,0.95)', 110);
  sfx.plip();
}
function hook() {
  const grade = hookGrade(V.t - biteStart);
  V.biteAt = null;
  if (grade === 'missed') {
    say('Too slow — it spat the lure!', 'Wait for the next bite, or reel in with Backspace.');
    V.mode = 'waiting'; biteTimer = 1.6 + rng() * 2.4; sfx.splash();
    return;
  }
  const caught = rollCatch(V.state, rng, grade);
  V.caught = caught;
  V.fight = createFight(caught, statsFor(V.state.owned), grade);
  V.mode = 'fight'; V.bobber = null;
  say(grade === 'perfect' ? 'PERFECT HOOK! 🎯' : 'Hooked! Hold to reel!', 'Let go when it surges — watch the tension!', 2.2);
  sfx.hook();
}
function decide(keep) {
  const receipt = applyDecision(V.state, V.caught, keep);
  const sp = SPECIES[V.caught.speciesId];
  if (keep) {
    say(`Kept ${sp.name} +${receipt.coins}🪙${receipt.order ? ` · order bonus +${receipt.orderBonus}🪙!` : ''}`,
      'The shoal thins a little. The ledger remembers.');
    sfx.coin(); burst(640, 300, 26, '#ffc94d', 150, 200);
  } else {
    say(`Released ${sp.name} 🌊`, `Shoal fattens · +${receipt.tideDelta.toFixed(1)} tide banked for tomorrow.`);
    sfx.release(); burst(640, 380, 26, '#8fd8f2', 120, 120);
  }
  V.caught = null; V.catchWithLedger = false;
  makeSchool(); toIdle();
}
function buyItem(id) {
  const item = SHOP_ITEMS[id], s = V.state;
  if (s.owned.includes(id)) return false;
  if (s.coins < item.price) { say(`Not enough coins for ${item.name}`, `Need ${item.price}🪙 — keep a few more fish.`); sfx.deny(); return false; }
  s.coins -= item.price; s.owned.push(id);
  if (item.stat === 'casts') s.castsLeft += 1;
  say(`Bought ${item.icon} ${item.name}!`, `+${item.power}${item.unit}`);
  sfx.buy(); save();
  return true;
}

function pressDown() {
  ensureAudio();
  if (V.overlay || V.mode === 'title' || V.mode === 'catch' || V.mode === 'ledger' || V.mode === 'seasonEnd') return;
  if (V.mode === 'idle') { V.mode = 'charging'; heldSince = V.t; V.holding = true; }
  else if (V.mode === 'bite') hook();
  else if (V.mode === 'fight') V.holding = true;
}
function pressUp() {
  if (V.mode === 'charging') { V.holding = false; startCast(Math.max(0.12, V.power)); }
  else if (V.mode === 'fight') V.holding = false;
}

function zoneAction(z) {
  ensureAudio();
  const s = V.state;
  switch (z.action) {
    case 'start': V.mode = 'idle'; makeSchool(); say(`Day ${s.day} — ${SPOTS[s.spotIndex].name}`, SPOTS[s.spotIndex].blurb + ' Hold Space to cast.'); break;
    case 'restart': localStorage.removeItem('tideledger-save-v1'); V.state = createSeason((Math.random() * 1e9) | 0); rng = mulberry32(V.state.seed); V.mode = 'idle'; makeSchool(); save(); break;
    case 'shop': if (V.mode === 'idle') V.overlay = 'shop'; break;
    case 'almanac': if (V.mode === 'idle' || V.mode === 'title') V.overlay = 'almanac'; break;
    case 'close-overlay': V.overlay = null; break;
    case 'pause': V.overlay = V.overlay === 'pause' ? null : 'pause'; break;
    case 'endday': if (V.mode === 'idle') closeDay(); break;
    case 'spot': s.spotIndex = z.data; makeSchool(); say(SPOTS[z.data].name, SPOTS[z.data].blurb); save(); break;
    case 'depth': s.depth = z.data; break;
    case 'keep': decide(true); break;
    case 'release': decide(false); break;
    case 'shop-select': V.shopSel = z.data; break;
    case 'shop-buy': buyItem(z.data); break;
    case 'ledger-continue':
      if (s.finished) V.mode = 'seasonEnd';
      else { V.mode = 'idle'; say(`Day ${s.day} — tide ${s.tide > 0 ? '+' : ''}${s.tide}`, 'New spots may have opened. Check the tabs!'); }
      break;
  }
}

function update(dt) {
  V.t += dt;
  const s = V.state;
  // school cruising
  for (const f of V.school) {
    let targetY = DEPTH_Y[f.depth] - s.tide * 5 + Math.sin(V.t * 0.9 + f.phase) * 18;
    if (V.mode === 'waiting' && f === curious && V.lure) {
      const dx = V.lure.x - f.x;
      f.dir = dx > 0 ? 1 : -1;
      f.x += clamp(dx, -1, 1) * dt * 46;
      targetY = V.lure.y + Math.sin(V.t * 3 + f.phase) * 10;
      f.y += (targetY - f.y) * dt * 2.2;
    } else {
      f.x += f.dir * f.speed * dt;
      if (f.x > 1245) f.dir = -1; if (f.x < 335) f.dir = 1;
      f.y += (targetY - f.y) * dt * 1.4;
    }
  }
  for (const p of V.particles) { p.x += p.vx * dt; p.y += p.vy * dt; p.vy += p.grav * dt; p.life -= dt * 0.9; }
  V.particles = V.particles.filter((p) => p.life > 0);

  if (V.overlay) return;
  if (V.mode === 'charging') {
    V.power = chargePower(V.t - heldSince);
    V.rodBend = V.power * 0.5;
  } else if (V.mode === 'flying') {
    flyT += dt / 0.85;
    const pt = castPoint(ROD_TIP, flyTarget, Math.min(1, flyT));
    V.lineEnd = pt; V.rodBend *= 0.9;
    if (flyT >= 1) landBobber();
  } else if (V.mode === 'waiting') {
    V.lure.y += (lureRestY(s.depth, s.tide) - V.lure.y) * dt * 2.4;
    V.lure.x = V.bobber.x + Math.sin(V.t * 1.7) * 7;
    V.bobber.y = surfaceY(s.tide) + Math.sin(V.t * 2.6) * 3;
    V.lineEnd = V.lure; V.rodBend = 0.08;
    biteTimer -= dt;
    if (biteTimer <= 0) {
      V.mode = 'bite'; biteStart = V.t;
      V.biteAt = { x: V.bobber.x, y: surfaceY(s.tide) };
      burst(V.bobber.x, surfaceY(s.tide), 14, 'rgba(230,248,255,0.95)', 90);
      sfx.bite();
    }
  } else if (V.mode === 'bite') {
    V.bobber.y = surfaceY(s.tide) + 9 + Math.sin(V.t * 22) * 4; // dragged under
    V.lineEnd = V.lure; V.rodBend = 0.3;
    if (V.t - biteStart > 1.15) hook(); // window closed -> missed
  } else if (V.mode === 'fight' && V.fight) {
    const f = V.fight;
    const events = stepFight(f, V.holding, dt, rng);
    const pos = fightFishPos(f, surfaceY(s.tide), V.t);
    const sp = SPECIES[f.caught.speciesId];
    V.fightFish = { x: pos.x, y: pos.y, leap: pos.leap, dir: -1, hue: sp.hue, shape: sp.shape,
      rarity: sp.rarity, len: clamp(96 + f.caught.cm * 0.72, 110, 360) };
    V.lineEnd = { x: pos.x + V.fightFish.len * 0.42, y: pos.y };
    V.rodBend = clamp(f.tension / f.tensionCap, 0, 1);
    if (V.holding) { reelClickT -= dt; if (reelClickT <= 0) { sfx.reelClick(); reelClickT = 0.09; } }
    for (const e of events) {
      if (e === 'surge-start') { sfx.surge(); burst(pos.x, surfaceY(s.tide), 18, 'rgba(230,248,255,0.9)', 120); }
      if (e === 'landed') {
        V.mode = 'catch'; V.fightFish = null; V.lineEnd = null; V.holding = false;
        sfx.jingle(V.caught.rarity); burst(640, 280, V.caught.rarity >= 3 ? 60 : 26,
          V.caught.rarity >= 4 ? '#ffc94d' : '#aee6ff', 170, 150);
        save();
      }
      if (e === 'snapped') { say('💥 The line snapped!', 'Ease off before tension maxes out. Upgrade your line in the shop (B).'); sfx.snap(); s.escaped++; toIdle(); }
      if (e === 'escaped') { say('It ran too far and shook free…', 'Reel in bursts; never let it take all the line.'); sfx.splash(); s.escaped++; toIdle(); }
    }
  } else V.rodBend *= 0.92;

  // aim preview dots
  if ((V.mode === 'idle' || V.mode === 'charging') && !V.overlay) {
    const stats = statsFor(s.owned);
    const target = castTarget(V.mode === 'charging' ? V.power : 0.55, V.angle, stats.castReach, s.tide);
    V.aimDots = Array.from({ length: 15 }, (_, i) => castPoint(ROD_TIP, target, (i + 1) / 15));
  } else V.aimDots = null;
}

function contextualPrompt() {
  if (V.message && V.t < V.message.until) return V.message;
  switch (V.mode) {
    case 'idle': return { text: 'Hold SPACE / mouse to charge your cast', sub: `←/→ spot · W/S depth (${['Shallows', 'Mid-water', 'The Deep'][V.state.depth]}) · ↑/↓ aim · B shop` };
    case 'charging': return { text: 'Release to cast!', sub: 'Full power reaches the far, deep water.' };
    case 'waiting': return { text: 'Waiting for a bite…', sub: 'Watch the bobber. W/S changes depth.' };
    case 'bite': return { text: '❗ BITE — press SPACE NOW!', sub: '' };
    default: return null;
  }
}

function frame(now) {
  requestAnimationFrame(frame);
  const dt = Math.min(0.05, (now - (frame.last || now)) / 1000 || 0.016);
  frame.last = now;
  if (!V.frozen && V.overlay !== 'pause') update(dt);
  V.zones = [];
  drawScene(ctx, V);
  if (V.mode === 'title') { ui.drawTitle(ctx, V); }
  else {
    ui.drawHUD(ctx, V);
    ui.drawLogStrip(ctx, V);
    if (V.mode === 'charging' || V.mode === 'idle') ui.drawPowerMeter(ctx, V);
    if (V.mode === 'fight' && V.fight) ui.drawFightMeters(ctx, V);
    const prompt = contextualPrompt();
    if (prompt && !V.overlay && V.mode !== 'catch' && V.mode !== 'ledger' && V.mode !== 'seasonEnd')
      ui.drawPrompt(ctx, V, prompt.text, prompt.sub);
    if (V.mode === 'catch' && V.caught) ui.drawCatchCard(ctx, V, V.catchWithLedger);
    if (V.mode === 'ledger') ui.drawLedger(ctx, V);
    if (V.mode === 'seasonEnd') ui.drawSeasonEnd(ctx, V);
  }
  if (V.overlay === 'shop') ui.drawShop(ctx, V);
  if (V.overlay === 'almanac') ui.drawAlmanac(ctx, V);
  if (V.overlay === 'pause') ui.drawPause(ctx, V);
}

// ---- input ----
function canvasPos(e) {
  const r = canvas.getBoundingClientRect();
  return { x: (e.clientX - r.left) * W / r.width, y: (e.clientY - r.top) * H / r.height };
}
canvas.addEventListener('pointerdown', (e) => {
  const p = canvasPos(e);
  const z = [...V.zones].reverse().find((zz) => p.x >= zz.x && p.x <= zz.x + zz.w && p.y >= zz.y && p.y <= zz.y + zz.h);
  if (z) { zoneAction(z); return; }
  pressDown();
});
window.addEventListener('pointerup', pressUp);
canvas.addEventListener('pointermove', (e) => {
  if (V.mode === 'idle' || V.mode === 'charging') {
    const p = canvasPos(e);
    V.angle = clamp(68 - (p.y / H) * 46, 24, 68);
  }
});
window.addEventListener('keydown', (e) => {
  if (e.repeat) return;
  const k = e.key.toLowerCase();
  if (k === ' ') { e.preventDefault(); pressDown(); }
  else if (k === 'm') say(toggleMute() ? '🔇 Muted' : '🔊 Sound on');
  else if (k === 'p' || k === 'escape') {
    if (V.overlay === 'shop' || V.overlay === 'almanac') V.overlay = null;
    else if (V.mode !== 'title') V.overlay = V.overlay === 'pause' ? null : 'pause';
  }
  else if (V.overlay === 'shop' && k === 'enter') buyItem(V.shopSel);
  else if (V.overlay) { if (k === 'b' || k === 'a') V.overlay = null; }
  else if (V.mode === 'title' && k === 'enter') zoneAction({ action: 'start' });
  else if (V.mode === 'catch' && k === 'k') decide(true);
  else if (V.mode === 'catch' && k === 'r') decide(false);
  else if (V.mode === 'ledger' && k === 'enter') zoneAction({ action: 'ledger-continue' });
  else if (V.mode === 'seasonEnd' && k === 'enter') zoneAction({ action: 'restart' });
  else if (V.mode === 'idle' && k === 'b') V.overlay = 'shop';
  else if (V.mode === 'idle' && k === 'a') V.overlay = 'almanac';
  else if (V.mode === 'idle' && k === 'n') closeDay();
  else if ((V.mode === 'idle') && (k === 'arrowright' || k === 'arrowleft')) {
    const dir = k === 'arrowright' ? 1 : -1;
    let i = V.state.spotIndex;
    do { i = (i + dir + SPOTS.length) % SPOTS.length; } while (V.state.day < SPOTS[i].unlockDay);
    V.state.spotIndex = i; makeSchool(); say(SPOTS[i].name, SPOTS[i].blurb); save();
  }
  else if ((V.mode === 'idle' || V.mode === 'waiting') && (k === 'w' || k === 's')) {
    const max = SPOTS[V.state.spotIndex].maxDepth;
    V.state.depth = clamp(V.state.depth + (k === 's' ? 1 : -1), 0, max);
  }
  else if (k === 'arrowup') V.angle = clamp(V.angle + 3, 24, 68);
  else if (k === 'arrowdown') V.angle = clamp(V.angle - 3, 24, 68);
  else if (V.mode === 'waiting' && k === 'backspace') { say('Reeled in.', 'Cast again when ready.'); toIdle(); }
});
window.addEventListener('keyup', (e) => { if (e.key === ' ') pressUp(); });

function fitCanvas() {
  const scale = Math.min(innerWidth / W, innerHeight / H);
  canvas.style.width = `${Math.floor(W * scale)}px`;
  canvas.style.height = `${Math.floor(H * scale)}px`;
}
window.addEventListener('resize', fitCanvas);
fitCanvas();

// ---- deterministic screenshot scenes (?shot=cover|title|shop|legendary) ----
function richState() {
  const s = createSeason(seed);
  s.day = 7; s.coins = 1840; s.tide = 2; s.tideBank = 1.2;
  s.caught = 23; s.kept = 14; s.released = 14; s.dayKept = 5; s.dayKeptValue = 642; s.dayReleased = 3;
  s.castsLeft = 6; s.ordersDone = 17; s.weather = 'Golden'; s.timeOfDay = 'Dusk';
  s.owned = [...Array(9).keys(), ...Array.from({ length: 7 }, (_, i) => 24 + i),
    ...Array.from({ length: 7 }, (_, i) => 44 + i), ...Array.from({ length: 8 }, (_, i) => 64 + i), 84, 85];
  s.shoals = s.shoals.map((_, i) => 0.55 + ((i * 37) % 90) / 80);
  const recentIds = [41, 33, 27, 18];
  s.recent = recentIds.map((id, i) => ({ speciesId: id, cm: [188, 142, 96, 58][i], value: [610, 188, 64, 34][i], keep: i !== 2, rarity: SPECIES[id].rarity }));
  for (let i = 0; i < 31; i++) s.almanac[i] = { count: 1 + (i % 4), bestCm: SPECIES[i].minCm + 20, released: i % 3 };
  return s;
}
function setupShot(name) {
  V.state = richState(); V.frozen = true; V.t = 3.7;
  const s = V.state;
  if (name === 'title') {
    s.spotIndex = 1; s.timeOfDay = 'Dawn'; s.weather = 'Calm'; V.mode = 'title'; makeSchool();
  } else if (name === 'shop') {
    s.spotIndex = 4; s.coins = 2640; V.mode = 'idle'; V.overlay = 'shop'; V.shopSel = 72; makeSchool();
  } else if (name === 'legendary') {
    s.spotIndex = 7; s.timeOfDay = 'Night'; s.weather = 'Calm';
    V.mode = 'catch'; V.catchWithLedger = true;
    V.caught = { speciesId: 44, cm: 386, kg: 58.4, value: 3410, rarity: 4, isNew: true };
    V.ledgerPreview = { day: 7, kept: 5, keptValue: 642, released: 3, tideFrom: 1, tideTo: 2, coins: 1840, shoals: s.shoals, verdict: 'The estuary breathes easier tonight.' };
    makeSchool();
  } else { // cover: mid-fight, big fish leaping on a taut line
    s.spotIndex = 4; V.mode = 'fight'; makeSchool();
    V.caught = { speciesId: 41, cm: 214, kg: 11.8, value: 742, rarity: 3, isNew: false };
    V.fight = createFight(V.caught, statsFor(s.owned), 'perfect');
    V.fight.distance = 27; V.fight.tension = V.fight.tensionCap * 0.72;
    V.fight.stamina = V.fight.maxStamina * 0.42; V.fight.surging = 0.45;
    const sy = surfaceY(s.tide);
    V.fightFish = { x: 872, y: sy - 54, leap: 0.92, dir: -1, hue: SPECIES[41].hue, shape: SPECIES[41].shape, rarity: 3, len: 332 };
    V.lineEnd = { x: 872 - 140, y: sy - 54 };
    V.rodBend = 0.78; V.holding = true;
    V.message = { text: 'Aurora Salmon on the line — 214 cm!', sub: 'Hold to reel · release when it surges', until: 1e9 };
  }
}

if (shot) setupShot(shot);
else { load(); makeSchool(); }
requestAnimationFrame(frame);

// Headless test hooks: drive the real mode machine without a human.
window.__tide = {
  view: V,
  start: () => zoneAction({ action: 'start' }),
  castNow: (power = 0.8) => { V.mode = 'idle'; startCast(power); for (let i = 0; i < 80 && V.mode === 'flying'; i++) update(0.05); },
  forceBite: () => { biteTimer = 0; update(0.05); },
  hookNow: () => hook(),
  autoFight: () => {
    let steps = 0;
    while (V.mode === 'fight' && steps++ < 4000) {
      V.holding = V.fight.tension < V.fight.tensionCap * 0.62 && V.fight.surging <= 0;
      update(0.05);
    }
    return { mode: V.mode, steps, caught: V.caught };
  },
  decide, buyItem, closeDay,
  continueDay: () => zoneAction({ action: 'ledger-continue' }),
};
