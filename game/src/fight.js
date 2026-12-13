// fight.js — the reel fight: hold to reel (tension climbs), release to give
// line (tension falls, fish runs). Surges are telegraphed; maxed tension held
// too long snaps the line; too much line given lets the fish escape.

import { clamp } from './state.js';

export function createFight(caught, stats, hookGrade = 'good') {
  const sizeFactor = 0.6 + Math.min(caught.cm, 260) / 160;
  return {
    caught,
    distance: 60 + caught.rarity * 9,       // metres of line out
    maxDistance: 142,
    tension: 18,
    tensionCap: stats.tensionCap,
    stamina: (40 + caught.rarity * 22) * sizeFactor * (hookGrade === 'perfect' ? 0.82 : 1),
    maxStamina: (40 + caught.rarity * 22) * sizeFactor,
    strength: (0.55 + caught.rarity * 0.42) * sizeFactor,
    reelSpeed: stats.reelSpeed,
    surgeTimer: 2.4, surging: 0, telegraph: 0,
    overTension: 0, time: 0, done: null, // 'landed' | 'snapped' | 'escaped'
    fishX: 0, fishY: 0, leap: 0,
  };
}

/**
 * Advance the fight. `holding` = reel held. Returns event strings fired this
 * step ('surge-start', 'telegraph', 'landed', 'snapped', 'escaped').
 */
export function stepFight(f, holding, dt, rng) {
  const events = [];
  if (f.done) return events;
  f.time += dt;
  // Surge cycle: telegraph (fish shakes) then surge (hard run).
  f.surgeTimer -= dt;
  if (f.surgeTimer <= 0.55 && f.telegraph === 0 && f.surging === 0) { f.telegraph = 0.55; events.push('telegraph'); }
  const rootStrength = Math.sqrt(f.strength);
  if (f.telegraph > 0) { f.telegraph -= dt; if (f.telegraph <= 0) { f.surging = 0.8 + rootStrength * 0.18; events.push('surge-start'); } }
  if (f.surging > 0) { f.surging -= dt; if (f.surging <= 0) f.surgeTimer = Math.max(2.2, 4.2 - rootStrength * 0.55) * (0.75 + rng() * 0.6); }

  const pull = rootStrength * (f.surging > 0 ? 2.3 : 1) * (0.5 + f.stamina / f.maxStamina * 0.7);
  if (holding) {
    // Reeling gains line but loads the rod; a surging fish loads it brutally.
    f.distance -= dt * 15.5 * f.reelSpeed * (f.surging > 0 ? 0.22 : 1);
    f.tension += dt * (14 + pull * 13) * (f.surging > 0 ? 1.7 : 1);
    f.stamina -= dt * (8 + pull * 4);
  } else {
    f.distance += dt * (3.5 + pull * 4.2);
    f.tension -= dt * 52;
    f.stamina -= dt * 1.1;
  }
  f.tension = clamp(f.tension, 0, f.tensionCap + 30);
  f.stamina = Math.max(0, f.stamina);
  if (f.stamina <= 0) { f.distance -= dt * 20; f.tension -= dt * 30; } // spent fish comes in

  if (f.tension >= f.tensionCap) {
    f.overTension += dt;
    if (f.overTension > 0.55) { f.done = 'snapped'; events.push('snapped'); }
  } else f.overTension = Math.max(0, f.overTension - dt * 2);

  if (f.distance <= 0) { f.done = 'landed'; events.push('landed'); }
  else if (f.distance >= f.maxDistance) { f.done = 'escaped'; events.push('escaped'); }
  return events;
}

/** Where to draw the fish: distance maps to x, stamina/surge to depth & leaps. */
export function fightFishPos(f, surfaceY, t) {
  const x = 330 + (f.distance / f.maxDistance) * 830;
  const tired = 1 - f.stamina / f.maxStamina;
  let y = surfaceY + 120 - tired * 95 + Math.sin(t * 3.1) * 16;
  let leap = 0;
  if (f.surging > 0) { leap = Math.sin(Math.min(1, (0.85 - f.surging) / 0.85) * Math.PI); y -= leap * 150; }
  return { x, y, leap };
}
