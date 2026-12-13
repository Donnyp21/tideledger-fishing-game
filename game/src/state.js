// state.js — the tide ledger: season state, catch rolling, keep/release
// economics, 144 market orders, and the end-of-day reckoning.
// The twist: KEEP pays coins today but thins the shoal; RELEASE fattens the
// shoal and raises tomorrow's tide, which lifts rare fish into reach.

import { SPECIES, RARITIES, catchValue, catchWeightKg } from './species.js';
import { SPOTS } from './spots.js';
import { statsFor } from './shop.js';

/** Deterministic RNG so screenshot scenes and tests are reproducible. */
export function mulberry32(seed) {
  let a = seed >>> 0;
  return function () {
    a |= 0; a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export const SEASON_DAYS = 12;
const WEATHERS = ['Calm', 'Breeze', 'Overcast', 'Rain', 'Golden', 'Mist'];
const TIMES = ['Dawn', 'Morning', 'Noon', 'Dusk', 'Night'];

export function createSeason(seed = 1) {
  const rng = mulberry32(seed);
  const state = {
    seed, day: 1, coins: 140, tide: 0, // tide -3..+5, moves the waterline
    spotIndex: 0, depth: 0,
    shoals: SPOTS.map(() => 0.85 + rng() * 0.3), // per-spot shoal health 0.25..1.6
    owned: [0, 24, 44, 64], // starter rod/reel/line/lure (first of each bench)
    caught: 0, released: 0, kept: 0, escaped: 0,
    dayKeptValue: 0, dayReleased: 0, dayKept: 0, seasonEarnings: 0,
    almanac: {}, // speciesId -> {count, bestCm, released}
    recent: [],  // last catches for the log strip
    ordersDone: 0, orders: generateOrders(rng),
    weather: WEATHERS[Math.floor(rng() * WEATHERS.length)],
    timeOfDay: 'Dawn',
    ledger: null, finished: false,
  };
  state.castsLeft = statsFor(state.owned).castsPerDay;
  return state;
}

/** 144 market orders: species + minimum size -> bonus coins, 3 live at a time. */
export function generateOrders(rng) {
  const orders = [];
  for (let i = 0; i < 144; i++) {
    // Bias orders toward fish a player can plausibly meet early, richer later.
    const pool = SPECIES.filter((s) => s.rarity <= (i < 48 ? 1 : i < 108 ? 2 : 4));
    const sp = pool[Math.floor(rng() * pool.length)];
    const minCm = Math.round(sp.minCm + (sp.maxCm - sp.minCm) * (0.35 + rng() * 0.5));
    orders.push({
      id: i, speciesId: sp.id, minCm,
      bonus: Math.round(catchValue(sp, minCm) * (0.8 + rng() * 0.9)) + 15,
      buyer: ['Innkeeper', 'Smokery', 'Koi Collector', 'Ferry Cook', 'Bell Keeper', 'Market Auntie'][i % 6],
    });
  }
  return orders;
}

export const activeOrders = (state) => state.orders.slice(state.ordersDone, state.ordersDone + 3);

/**
 * Roll which fish takes the lure. Weights fold in rarity, spot bias, shoal
 * health, tide, depth match, weather, time of day and lure quality.
 */
export function rollCatch(state, rng, hookGrade = 'good') {
  const spot = SPOTS[state.spotIndex];
  const stats = statsFor(state.owned);
  const shoal = state.shoals[state.spotIndex];
  const tideBoost = 1 + Math.max(0, state.tide) * 0.11 * spot.tideLove;
  const weights = SPECIES.map((sp) => {
    let w = RARITIES[sp.rarity].weight;
    if (sp.depth > spot.maxDepth) w *= 0.04;                 // deep fish barely visit shallows
    w *= sp.depth === state.depth ? 2.6 : 0.45;              // fish the right layer
    if (sp.rarity >= 2) w *= spot.rareBias * stats.rareBonus * tideBoost;
    if (sp.rarity >= 3) w *= Math.pow(shoal, 1.6);          // fat shoals breed giants
    if (sp.rarity === 4 && state.day < 4) w *= 0.15;        // legends wake late
    if (state.weather === 'Rain' && sp.depth === 0) w *= 1.5;
    if (state.timeOfDay === 'Night' && sp.depth === 2) w *= 1.8;
    if (state.timeOfDay === 'Dawn' && sp.depth === 0) w *= 1.4;
    if (hookGrade === 'perfect' && sp.rarity >= 2) w *= 1.7;
    return w;
  });
  const total = weights.reduce((a, b) => a + b, 0);
  let roll = rng() * total, sp = SPECIES[0];
  for (let i = 0; i < SPECIES.length; i++) { roll -= weights[i]; if (roll <= 0) { sp = SPECIES[i]; break; } }
  // Size: shoal health and tide push fish bigger; perfect hooks land the fat ones.
  const sizeT = Math.min(1, Math.pow(rng(), 1.6) * (0.85 + shoal * 0.18) * (hookGrade === 'perfect' ? 1.18 : 1));
  const cm = Math.round(sp.minCm + (sp.maxCm - sp.minCm) * sizeT);
  return {
    speciesId: sp.id, cm, kg: catchWeightKg(sp, cm),
    value: catchValue(sp, cm), rarity: sp.rarity, isNew: !state.almanac[sp.id],
  };
}

/** Apply KEEP or RELEASE. Returns a receipt describing every ledger movement. */
export function applyDecision(state, caught, keep) {
  const sp = SPECIES[caught.speciesId];
  const receipt = { keep, coins: 0, orderBonus: 0, order: null, shoalDelta: 0, tideDelta: 0 };
  state.caught++;
  const entry = state.almanac[sp.id] || { count: 0, bestCm: 0, released: 0 };
  entry.count++; entry.bestCm = Math.max(entry.bestCm, caught.cm);
  state.almanac[sp.id] = entry;
  state.recent.unshift({ speciesId: sp.id, cm: caught.cm, value: caught.value, keep, rarity: sp.rarity });
  state.recent = state.recent.slice(0, 8);

  if (keep) {
    receipt.coins = caught.value;
    state.coins += caught.value;
    state.dayKeptValue += caught.value; state.seasonEarnings += caught.value;
    state.kept++; state.dayKept++;
    // Keeping thins the shoal; big/rare fish thin it more.
    receipt.shoalDelta = -(0.03 + caught.rarity * 0.018);
    // Market order fulfilment.
    const order = activeOrders(state).find((o) => o.speciesId === sp.id && caught.cm >= o.minCm);
    if (order) {
      receipt.order = order; receipt.orderBonus = order.bonus;
      state.coins += order.bonus; state.dayKeptValue += order.bonus; state.seasonEarnings += order.bonus;
      state.ordersDone++;
    }
  } else {
    entry.released++;
    state.released++; state.dayReleased++;
    // Releasing fattens the shoal and banks tide for tomorrow.
    receipt.shoalDelta = 0.05 + caught.rarity * 0.03;
    receipt.tideDelta = 0.34 + caught.rarity * 0.22;
    state.tideBank = (state.tideBank || 0) + receipt.tideDelta;
  }
  const i = state.spotIndex;
  state.shoals[i] = clamp(state.shoals[i] + receipt.shoalDelta, 0.25, 1.6);
  return receipt;
}

/** Close the day: banked releases become tide, shoals drift, weather turns. */
export function endDay(state, rng) {
  const keptDrag = state.dayKept * 0.12;
  const newTide = clamp(Math.round((state.tideBank || 0) - keptDrag + state.tide * 0.35), -3, 5);
  const ledger = {
    day: state.day, keptValue: state.dayKeptValue, kept: state.dayKept,
    released: state.dayReleased, tideFrom: state.tide, tideTo: newTide,
    shoals: state.shoals.slice(), coins: state.coins,
    verdict: state.dayReleased > state.dayKept ? 'The estuary breathes easier tonight.'
      : state.dayKept > state.dayReleased + 3 ? 'The shoals feel thinner. The tide notices.'
      : 'A balanced page in the ledger.',
  };
  state.tide = newTide; state.tideBank = 0;
  // Shoals recover toward 1 overnight, faster under a high tide.
  state.shoals = state.shoals.map((s) => clamp(s + (1 - s) * (0.16 + Math.max(0, newTide) * 0.05), 0.25, 1.6));
  state.day++; state.dayKeptValue = 0; state.dayKept = 0; state.dayReleased = 0;
  state.weather = WEATHERS[Math.floor(rng() * WEATHERS.length)];
  state.timeOfDay = TIMES[Math.floor(rng() * TIMES.length)];
  state.castsLeft = statsFor(state.owned).castsPerDay;
  state.ledger = ledger;
  if (state.day > SEASON_DAYS) state.finished = true;
  return ledger;
}

/** Season grade from earnings, almanac breadth and stewardship. */
export function seasonGrade(state) {
  const species = Object.keys(state.almanac).length;
  const score = state.seasonEarnings + species * 110 + state.released * 35 + Math.max(0, state.tide) * 300;
  const grade = score > 12000 ? 'S' : score > 8000 ? 'A' : score > 5000 ? 'B' : score > 2800 ? 'C' : 'D';
  return { score, grade, species };
}

export const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
export const unlockedSpots = (state) => SPOTS.filter((s) => state.day >= s.unlockDay);
