// The garden's state and rules, with no DOM and no canvas in it: the same module
// runs in the browser and in a Node determinism test. Every random choice comes
// from the world's own seeded stream, so a fresh world plus the same actions
// always reaches the same state.

import {
  BEDS, CAN_CAPACITY, CROPS, DAYS_PER_SEASON, DAYS_PER_YEAR, PLOT_COUNT,
  PLOTS_PER_BED, SEASON_BONUS_YIELD, SEASONS, START_COINS, START_SEEDS,
  WEATHER, WEATHER_ODDS, WINTER_GROW_CROP,
} from './config.js';
import { mulberry32, pickWeighted } from './random.js';

export const EVENT_NONE = 0;
export const EVENT_YEAR_OVER = 1;

export function cropById(id) {
  return CROPS.find((c) => c.id === id) ?? null;
}

export function seasonOf(day) {
  return SEASONS[Math.min(SEASONS.length - 1, Math.floor((day - 1) / DAYS_PER_SEASON))];
}

export function seasonDay(day) {
  return ((day - 1) % DAYS_PER_SEASON) + 1;
}

/** A fresh world. `seed` fixes the weather of all twenty days up front. */
export function createWorld(seed = 1) {
  const state = {
    seed,
    day: 1,
    coins: START_COINS,
    seeds: { ...START_SEEDS },
    basket: { sunpetal: 0, moonmelon: 0, emberpepper: 0, frostberry: 0 },
    canWater: CAN_CAPACITY,
    plots: Array.from({ length: PLOT_COUNT }, () => null),
    weather: [],
    harvested: 0,
    earned: 0,
    spent: 0,
    over: false,
    message: 'Welcome to Sprout Seasons! Plant a seed, water it, harvest it.',
  };
  resetWorld(state, seed);
  return state;
}

/** Rebuild a world in place from its seed (weather included). */
export function resetWorld(state, seed = state.seed) {
  const rand = mulberry32(seed);
  state.seed = seed;
  state.day = 1;
  state.coins = START_COINS;
  state.seeds = { ...START_SEEDS };
  state.basket = { sunpetal: 0, moonmelon: 0, emberpepper: 0, frostberry: 0 };
  state.canWater = CAN_CAPACITY;
  state.plots = Array.from({ length: PLOT_COUNT }, () => null);
  state.weather = [];
  for (let day = 1; day <= DAYS_PER_YEAR; day += 1) {
    const season = seasonOf(day);
    state.weather.push(WEATHER[pickWeighted(rand, WEATHER_ODDS[season.id])]);
  }
  state.harvested = 0;
  state.earned = 0;
  state.spent = 0;
  state.over = false;
  state.message = 'Welcome to Sprout Seasons! Plant a seed, water it, harvest it.';
  return state;
}

export function weatherToday(state) {
  return state.weather[state.day - 1];
}

export function basketValue(state) {
  return CROPS.reduce((sum, c) => sum + state.basket[c.id] * c.sell, 0);
}

export function score(state) {
  return state.coins + basketValue(state);
}

export function bedOf(plot) {
  return Math.floor(plot / PLOTS_PER_BED);
}

/** Plant one owned seed of `cropId` in an empty plot. */
export function plantAt(state, plot, cropId) {
  if (state.over) return false;
  if (plot < 0 || plot >= PLOT_COUNT || state.plots[plot] !== null) return false;
  const crop = cropById(cropId);
  if (!crop || (state.seeds[cropId] ?? 0) <= 0) return false;
  state.seeds[cropId] -= 1;
  state.plots[plot] = { crop: cropId, stage: 0, watered: false, growth: 0 };
  state.message = `Planted ${crop.name}. Water it every day so it grows.`;
  return true;
}

/** Buy one seed of `cropId` with coins. */
export function buySeed(state, cropId) {
  if (state.over) return false;
  const crop = cropById(cropId);
  if (!crop || state.coins < crop.seedCost) return false;
  state.coins -= crop.seedCost;
  state.spent += crop.seedCost;
  state.seeds[cropId] = (state.seeds[cropId] ?? 0) + 1;
  state.message = `Bought a ${crop.name} seed for ${crop.seedCost} coins.`;
  return true;
}

/** Water a planted plot: one unit from the can, and the plot counts as watered today. */
export function waterAt(state, plot) {
  if (state.over) return false;
  if (plot < 0 || plot >= PLOT_COUNT) return false;
  const p = state.plots[plot];
  if (!p || p.watered || state.canWater <= 0) return false;
  state.canWater -= 1;
  p.watered = true;
  state.message = state.canWater === 0
    ? 'The can is empty! Refill it at the well (R).'
    : 'Watered. A watered plant grows one stage overnight.';
  return true;
}

/** Refill the watering can at the well: free, and it holds eight waters. */
export function refillCan(state) {
  if (state.over || state.canWater === CAN_CAPACITY) return false;
  state.canWater = CAN_CAPACITY;
  state.message = 'Can refilled at the well. Eight fresh waters.';
  return true;
}

/** Harvest a mature plot. In-season crops yield one extra. */
export function harvestAt(state, plot) {
  if (state.over) return false;
  if (plot < 0 || plot >= PLOT_COUNT) return false;
  const p = state.plots[plot];
  if (!p || p.stage < 3) return false;
  const crop = cropById(p.crop);
  const bonus = crop.season === seasonOf(state.day).id ? SEASON_BONUS_YIELD : 0;
  const amount = 1 + bonus;
  state.basket[p.crop] += amount;
  state.harvested += amount;
  state.plots[plot] = null;
  state.message = bonus > 0
    ? `Harvested ${amount} ${crop.name} — in-season bonus! Sell them with S.`
    : `Harvested ${crop.name}. Sell the basket with S.`;
  return true;
}

/** Sell everything in the harvest basket for coins. */
export function sellAll(state) {
  if (state.over) return 0;
  const value = basketValue(state);
  if (value === 0) {
    state.message = 'The basket is empty — nothing to sell yet.';
    return 0;
  }
  state.coins += value;
  state.earned += value;
  for (const c of CROPS) state.basket[c.id] = 0;
  state.message = `Sold the harvest for ${value} coins!`;
  return value;
}

function growthToday(state, plot) {
  const season = seasonOf(state.day);
  if (season.id === 'winter' && plot.crop !== WINTER_GROW_CROP) return false;
  return plot.watered;
}

/**
 * End the day: watered plants grow one stage, rain waters every plot first,
 * the calendar moves on, and after day twenty the year is over.
 */
export function nextDay(state) {
  if (state.over) return EVENT_NONE;
  const weather = weatherToday(state);
  if (weather === 'rain') {
    for (const p of state.plots) if (p) p.watered = true;
  }
  for (const p of state.plots) {
    if (!p) continue;
    if (growthToday(state, p)) p.growth += 1;
    // Stage follows the crop's own schedule: growth 0..days maps to stages 0..3.
    p.stage = Math.min(3, Math.floor((p.growth * 3) / cropById(p.crop).days));
    p.watered = false;
  }
  state.canWater = CAN_CAPACITY;
  if (state.day >= DAYS_PER_YEAR) {
    state.over = true;
    state.message = `The year is over! Final score ${score(state)}. Press Enter to play again.`;
    return EVENT_YEAR_OVER;
  }
  state.day += 1;
  const next = seasonOf(state.day);
  const today = weatherToday(state);
  state.message = today === 'rain'
    ? `Day ${state.day} — ${next.name}: rain waters every plot for free today!`
    : `Day ${state.day} — ${next.name} ${seasonDay(state.day)}/${DAYS_PER_SEASON}. ${today === 'sunny' ? 'A sunny day.' : today === 'snow' ? 'Snow falls; only Frostberry grows.' : 'A cloudy day.'}`;
  return EVENT_NONE;
}

/** A small JSON snapshot for the determinism test: nothing cosmetic, only rules state. */
export function snapshot(state) {
  return JSON.stringify({
    day: state.day, coins: state.coins, seeds: state.seeds, basket: state.basket,
    canWater: state.canWater, plots: state.plots, weather: state.weather,
    harvested: state.harvested, earned: state.earned, spent: state.spent, over: state.over,
  });
}

export { BEDS, PLOTS_PER_BED };
