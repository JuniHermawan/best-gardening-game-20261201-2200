// Boot: read ?shot= and ?seed=, build the world, wire input and sound, and run
// the render loop. A staged screenshot (?shot=…) renders one fixed frame and
// raises window.__shotReady, so the shot is reproducible; live play animates.

import { BEST_KEY, STEP } from './config.js';
import { createWorld, resetWorld, score } from './world.js';
import { SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE, draw } from './render.js';
import { attachInput } from './input.js';
import { playSound } from './audio.js';
import { stageShot } from './shots.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const params = new URLSearchParams(window.location.search);
const seed = Number(params.get('seed') ?? '1') || 1;
const shot = params.get('shot') ?? '';

const world = createWorld(seed);

function loadBest() {
  try {
    return Number(window.localStorage.getItem(BEST_KEY) ?? '0') || 0;
  } catch {
    return 0;
  }
}

function saveBest(value) {
  try {
    window.localStorage.setItem(BEST_KEY, String(value));
  } catch {
    // Private mode or no storage: the best score just does not persist.
  }
}

const ui = {
  screen: SCREEN_TITLE,
  tool: { kind: 'seed', crop: 'sunpetal' },
  cursorPlot: -1,
  mouse: { x: 0, y: 0, inside: false },
  paused: false,
  muted: false,
  best: loadBest(),
  sfx(name) {
    playSound(ui, name);
  },
  restart() {
    resetWorld(world, world.seed);
    ui.screen = SCREEN_PLAY;
    ui.tool = { kind: 'seed', crop: 'sunpetal' };
    ui.cursorPlot = -1;
  },
};

/** After a day ends: the year may be over, and a new best is recorded. */
function afterDay() {
  if (world.over) {
    ui.screen = SCREEN_OVER;
    if (score(world) > ui.best) {
      ui.best = score(world);
      saveBest(ui.best);
    }
  }
}

window.__errors = [];
window.addEventListener('error', (event) => {
  window.__errors.push(String(event.message ?? event.error ?? 'error'));
});

attachInput(canvas, world, ui, afterDay);

function sproutState() {
  return { phase: ui.screen, score: score(world), day: world.day, coins: world.coins };
}

if (shot !== '') {
  const staged = stageShot(shot, world, ui);
  ui.screen = staged.screen;
  ui.best = Math.max(ui.best, staged.best);
  draw(ctx, world, ui, 1.0);
  window.__sprout = sproutState();
  window.__shotReady = true;
  // Keep redrawing at the same fixed clock so a moved mouse (the tool in hand)
  // shows up, while the frame itself stays reproducible.
  const loop = () => {
    draw(ctx, world, ui, 1.0);
    window.__sprout = sproutState();
    requestAnimationFrame(loop);
  };
  requestAnimationFrame(loop);
} else {
  let last = performance.now();
  let acc = 0;
  function frame(now) {
    const dt = Math.min(0.25, (now - last) / 1000);
    last = now;
    acc += dt;
    while (acc >= STEP) acc -= STEP;
    const t = now / 1000;
    if (!ui.paused) draw(ctx, world, ui, t);
    else draw(ctx, world, ui, t);
    window.__sprout = sproutState();
    requestAnimationFrame(frame);
  }
  draw(ctx, world, ui, 0);
  window.__sprout = sproutState();
  window.__shotReady = true;
  requestAnimationFrame(frame);
}
