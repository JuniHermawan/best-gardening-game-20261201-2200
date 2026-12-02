// Mouse and keyboard: every click and key becomes one call into the world, and
// the renderer only ever shows the result. Hit regions come from render's
// layout, so what you see is what you click.

import { CROPS } from './config.js';
import { computeLayout, SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE } from './render.js';
import {
  buySeed, harvestAt, nextDay, plantAt, refillCan, sellAll, waterAt,
} from './world.js';

function inside(r, x, y) {
  return x >= r.x && x < r.x + r.w && y >= r.y && y < r.y + r.h;
}

function plotAt(L, x, y) {
  for (let b = 0; b < L.beds.length; b += 1) {
    for (let p = 0; p < L.beds[b].plots.length; p += 1) {
      if (inside(L.beds[b].plots[p], x, y)) return b * 3 + p;
    }
  }
  return -1;
}

/** Apply the selected tool to a plot: a mature crop is always harvested. */
function useToolOnPlot(world, ui, plot) {
  const current = world.plots[plot];
  if (current && current.stage === 3) {
    if (harvestAt(world, plot)) ui.sfx('harvest');
    return;
  }
  if (ui.tool.kind === 'seed') {
    if (plantAt(world, plot, ui.tool.crop)) ui.sfx('plant');
  } else if (waterAt(world, plot)) {
    ui.sfx('water');
  }
}

/** Wire a canvas to a world and its ui state. Returns a detach function. */
export function attachInput(canvas, world, ui, onEvent) {
  const L = computeLayout();

  function toLogical(event) {
    const rect = canvas.getBoundingClientRect();
    return {
      x: ((event.clientX - rect.left) / rect.width) * 1280,
      y: ((event.clientY - rect.top) / rect.height) * 720,
    };
  }

  function startGame() {
    if (ui.screen === SCREEN_TITLE) {
      ui.screen = SCREEN_PLAY;
      ui.sfx('start');
    } else if (ui.screen === SCREEN_OVER) {
      ui.restart();
    }
  }

  function onMouseMove(event) {
    const p = toLogical(event);
    ui.mouse = { x: p.x, y: p.y, inside: true };
    ui.cursorPlot = plotAt(L, p.x, p.y);
  }

  function onMouseLeave() {
    ui.mouse.inside = false;
    ui.cursorPlot = -1;
  }

  function onClick(event) {
    const p = toLogical(event);
    if (ui.screen === SCREEN_TITLE || ui.screen === SCREEN_OVER) {
      startGame();
      return;
    }
    if (ui.screen !== SCREEN_PLAY) return;
    for (let i = 0; i < CROPS.length; i += 1) {
      if (inside(L.seedCards[i].buy, p.x, p.y)) {
        if (buySeed(world, CROPS[i].id)) ui.sfx('buy');
        return;
      }
      if (inside(L.seedCards[i], p.x, p.y)) {
        ui.tool = { kind: 'seed', crop: CROPS[i].id };
        ui.sfx('pick');
        return;
      }
    }
    if (inside(L.canCard, p.x, p.y)) {
      ui.tool = { kind: 'can' };
      ui.sfx('pick');
      return;
    }
    if (inside(L.basketCard, p.x, p.y)) {
      if (sellAll(world) > 0) ui.sfx('sell');
      return;
    }
    if (inside(L.nextDay, p.x, p.y)) {
      if (nextDay(world) === 1) ui.screen = SCREEN_OVER;
      ui.sfx('day');
      onEvent();
      return;
    }
    const plot = plotAt(L, p.x, p.y);
    if (plot >= 0) useToolOnPlot(world, ui, plot);
  }

  function onKey(event) {
    if (event.repeat) return;
    const key = event.key.toLowerCase();
    if (key === 'enter' || key === ' ') {
      if (ui.screen !== SCREEN_PLAY) {
        startGame();
        event.preventDefault();
        return;
      }
      if (ui.cursorPlot >= 0) useToolOnPlot(world, ui, ui.cursorPlot);
      event.preventDefault();
      return;
    }
    if (ui.screen !== SCREEN_PLAY) return;
    if (key >= '1' && key <= '4') {
      ui.tool = { kind: 'seed', crop: CROPS[Number(key) - 1].id };
      ui.sfx('pick');
    } else if (key === '5' || key === 'c') {
      ui.tool = { kind: 'can' };
      ui.sfx('pick');
    } else if (key === 'n') {
      if (nextDay(world) === 1) ui.screen = SCREEN_OVER;
      ui.sfx('day');
      onEvent();
    } else if (key === 'r') {
      if (refillCan(world)) ui.sfx('refill');
    } else if (key === 's') {
      if (sellAll(world) > 0) ui.sfx('sell');
    } else if (key === 'p') {
      ui.paused = !ui.paused;
    } else if (key === 'm') {
      ui.muted = !ui.muted;
    } else if (key.startsWith('arrow') || key === 'w' || key === 'a' || key === 'd') {
      const col = ui.cursorPlot < 0 ? 0 : ui.cursorPlot % 3;
      const row = ui.cursorPlot < 0 ? 0 : Math.floor(ui.cursorPlot / 3);
      let nextCol = col;
      let nextRow = row;
      if (key === 'arrowleft' || key === 'a') nextCol = Math.max(0, col - 1);
      if (key === 'arrowright' || key === 'd') nextCol = Math.min(2, col + 1);
      if (key === 'arrowup' || key === 'w') nextRow = Math.max(0, row - 1);
      if (key === 'arrowdown') nextRow = Math.min(3, row + 1);
      ui.cursorPlot = nextRow * 3 + nextCol;
      event.preventDefault();
    }
  }

  canvas.addEventListener('mousemove', onMouseMove);
  canvas.addEventListener('mouseleave', onMouseLeave);
  canvas.addEventListener('click', onClick);
  window.addEventListener('keydown', onKey);
  return () => {
    canvas.removeEventListener('mousemove', onMouseMove);
    canvas.removeEventListener('mouseleave', onMouseLeave);
    canvas.removeEventListener('click', onClick);
    window.removeEventListener('keydown', onKey);
  };
}
