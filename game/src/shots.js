// The screenshot scenes behind ?shot=start|play|harvest|end. Each one plays the
// real rules forward from a fresh world with a fixed, scripted plan — plant,
// water, harvest, sell, next day — so every frame is what a real game looks
// like after those moves, and the same seed always gives the same frame.

import { CROPS } from './config.js';
import { SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE } from './render.js';
import {
  buySeed, createWorld, harvestAt, nextDay, plantAt, sellAll, waterAt,
} from './world.js';

const START_DAY = 1;

/** Water every planted plot that is not watered yet. */
function waterAll(world) {
  for (let i = 0; i < world.plots.length; i += 1) {
    if (world.plots[i] && !world.plots[i].watered) waterAt(world, i);
  }
}

/** Harvest every mature plot. */
function harvestAll(world) {
  for (let i = 0; i < world.plots.length; i += 1) {
    if (world.plots[i] && world.plots[i].stage === 3) harvestAt(world, i);
  }
}

/** Plant the named crop in the first empty plots, buying seeds if needed. */
function plantCrop(world, cropId, count) {
  let planted = 0;
  for (let i = 0; i < world.plots.length && planted < count; i += 1) {
    if (world.plots[i] !== null) continue;
    if ((world.seeds[cropId] ?? 0) <= 0) buySeed(world, cropId);
    if (plantAt(world, i, cropId)) planted += 1;
  }
  return planted;
}

/**
 * One day of the autopilot: harvest what is ready, sell, plant by the plan for
 * this day, water everything, then end the day.
 */
function playDay(world, plan) {
  harvestAll(world);
  sellAll(world);
  for (const [cropId, count] of plan) plantCrop(world, cropId, count);
  waterAll(world);
  return nextDay(world);
}

/** A greedy full-year autopilot: in-season crops first, cheapest first. */
function greedyPlan(world) {
  const season = world.day <= 5 ? 'spring' : world.day <= 10 ? 'summer' : world.day <= 15 ? 'autumn' : 'winter';
  const order = [...CROPS].sort((a, b) => {
    const sa = a.season === season ? 0 : 1;
    const sb = b.season === season ? 0 : 1;
    return sa - sb || a.seedCost - b.seedCost;
  });
  return order.map((c) => [c.id, 3]);
}

/**
 * Set `world` to the named scene and return the screen to draw over it, the
 * tool to hold, and the plot the cursor rests on. Any other name is start.
 */
export function stageShot(name, world, ui) {
  const fresh = createWorld(world.seed);
  Object.assign(world, fresh);
  ui.tool = { kind: 'can' };
  ui.cursorPlot = 4;
  ui.screen = SCREEN_PLAY;
  if (name !== 'play' && name !== 'harvest' && name !== 'end') {
    ui.screen = SCREEN_TITLE;
    return { screen: SCREEN_TITLE, best: 0 };
  }
  if (name === 'play') {
    // Six days in: a mixed garden at every stage, the can in hand. Slow crops
    // planted early mature just as the frame lands, so nothing is harvested yet.
    playDay(world, [['sunpetal', 3], ['moonmelon', 2]]);
    playDay(world, [['sunpetal', 2]]);
    playDay(world, [['frostberry', 2], ['moonmelon', 1]]);
    playDay(world, [['moonmelon', 2]]);
    playDay(world, [['emberpepper', 2]]);
    playDay(world, [['sunpetal', 1]]);
    plantCrop(world, 'sunpetal', 1);
    ui.tool = { kind: 'can' };
    ui.cursorPlot = 4;
    return { screen: SCREEN_PLAY, best: 0 };
  }
  if (name === 'harvest') {
    // Nine days in: mature crops still standing, one basket already full.
    playDay(world, [['sunpetal', 4], ['moonmelon', 2]]);
    playDay(world, [['sunpetal', 2]]);
    playDay(world, [['moonmelon', 3]]);
    playDay(world, [['sunpetal', 3], ['emberpepper', 1]]);
    playDay(world, [['moonmelon', 2]]);
    playDay(world, [['emberpepper', 2]]);
    playDay(world, [['moonmelon', 2]]);
    playDay(world, [['sunpetal', 2]]);
    plantCrop(world, 'sunpetal', 2);
    waterAll(world);
    nextDay(world);
    // Pick two mature plots for the basket, leave the rest standing.
    let taken = 0;
    for (let i = 0; i < world.plots.length && taken < 2; i += 1) {
      if (world.plots[i] && world.plots[i].stage === 3) { harvestAt(world, i); taken += 1; }
    }
    ui.tool = { kind: 'seed', crop: 'moonmelon' };
    ui.cursorPlot = 7;
    return { screen: SCREEN_PLAY, best: 0 };
  }
  // end: the whole year, played greedily, ending on the results screen.
  for (let day = START_DAY; day <= 20; day += 1) {
    if (playDay(world, greedyPlan(world)) === 1) break;
  }
  sellAll(world);
  ui.screen = SCREEN_OVER;
  return { screen: SCREEN_OVER, best: 0 };
}
