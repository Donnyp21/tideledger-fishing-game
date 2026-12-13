// cast.js — charging, trajectory, splash-down and the bite window.

import { DEPTH_Y, SURFACE_Y } from './spots.js';
import { clamp } from './state.js';

export const ROD_TIP = { x: 238, y: 196 }; // where the line leaves the rod

/** Power sweeps 0..1..0 while held; stopping near the top casts farthest. */
export function chargePower(heldSeconds) {
  const cycle = (heldSeconds * 0.85) % 2;
  return cycle < 1 ? cycle : 2 - cycle;
}

/** Landing point for a cast: power and rod reach set distance, angle sets arc. */
export function castTarget(power, angleDeg, castReach, tide) {
  const dist = (240 + power * 700) * Math.min(1.35, castReach);
  const x = clamp(ROD_TIP.x + dist, 360, 1210);
  const arc = 90 + Math.sin((angleDeg * Math.PI) / 180) * 240 * (0.4 + power);
  return { x, y: SURFACE_Y - tide * 7, arc };
}

/** Point along the cast parabola, t in 0..1. */
export function castPoint(from, target, t) {
  return {
    x: from.x + (target.x - from.x) * t,
    y: from.y + (target.y - from.y) * t - Math.sin(t * Math.PI) * target.arc,
  };
}

/** Seconds until a bite: shoal, lure and depth match all hurry it along. */
export function biteDelay(rng, shoal, biteRate) {
  return clamp((2.2 + rng() * 4.5) / (shoal * biteRate), 0.9, 9);
}

/** Grade a hook press by reaction time inside the bite window. */
export function hookGrade(reactionSeconds) {
  if (reactionSeconds <= 0.28) return 'perfect';
  if (reactionSeconds <= 0.95) return 'good';
  return 'missed';
}

export const lureRestY = (depth, tide) => DEPTH_Y[depth] - tide * 5;
