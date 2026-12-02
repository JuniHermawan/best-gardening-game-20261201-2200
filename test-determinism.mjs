// Determinism check for Sprout Seasons (run with Node, no browser needed):
// the same seed plus the same scripted moves must reach the same world twice,
// and every staged screenshot scene must stage identically twice.
// Usage: node test-determinism.mjs

import { createWorld, snapshot, buySeed, plantAt, waterAt, harvestAt, nextDay, sellAll } from './game/src/world.js';
import { stageShot } from './game/src/shots.js';

let failures = 0;
function check(name, a, b) {
  const ok = a === b;
  console.log(`${ok ? 'PASS' : 'FAIL'} ${name}`);
  if (!ok) {
    failures += 1;
    console.log('  run A:', String(a).slice(0, 400));
    console.log('  run B:', String(b).slice(0, 400));
  }
}

/** One fixed scripted game: plant, water, harvest, sell, end days. */
function scripted(seed) {
  const w = createWorld(seed);
  const moves = [
    () => { plantAt(w, 0, 'sunpetal'); plantAt(w, 1, 'sunpetal'); plantAt(w, 2, 'moonmelon'); },
    () => { for (let i = 0; i < 3; i += 1) waterAt(w, i); },
    () => nextDay(w),
    () => { buySeed(w, 'sunpetal'); plantAt(w, 3, 'sunpetal'); waterAt(w, 3); },
    () => nextDay(w),
    () => { harvestAt(w, 0); harvestAt(w, 1); sellAll(w); },
    () => nextDay(w),
    () => { plantAt(w, 4, 'moonmelon'); waterAt(w, 4); },
    () => nextDay(w),
    () => nextDay(w),
  ];
  for (const m of moves) m();
  return snapshot(w);
}

check('scripted game, seed 1, two runs identical', scripted(1), scripted(1));
check('scripted game, seed 7, two runs identical', scripted(7), scripted(7));
check('fresh worlds, seed 1, identical weather', snapshot(createWorld(1)), snapshot(createWorld(1)));

const uiStub = () => ({ tool: { kind: 'can' }, cursorPlot: 4, screen: 'play', best: 0 });
for (const scene of ['start', 'play', 'harvest', 'end']) {
  const run = () => {
    const w = createWorld(1);
    const ui = uiStub();
    const staged = stageShot(scene, w, ui);
    return JSON.stringify({ shot: staged.screen, snap: snapshot(w) });
  };
  check(`shot scene "${scene}" stages identically twice`, run(), run());
}

if (failures > 0) {
  console.error(`${failures} determinism check(s) failed`);
  process.exitCode = 1;
} else {
  console.log('All determinism checks passed.');
}
