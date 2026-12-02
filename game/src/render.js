// Everything the player sees, drawn on one canvas with plain 2D paths: the beds
// and their crops at every stage, the watering can, the seed and harvest
// inventory, the season calendar, and the title and year-end screens. Nothing
// here touches the rules; it only reads the world. Cosmetic motion reads the
// clock `t`, which staged screenshots hold fixed, so a shot is reproducible.

import {
  BEDS, CAN_CAPACITY, CROPS, DAYS_PER_YEAR, FIELD, FONT, PALETTE, PLOTS_PER_BED, SEASONS,
} from './config.js';
import { basketValue, cropById, score, seasonOf, weatherToday } from './world.js';
import { hash01 } from './random.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_OVER = 'over';

/** Geometry of every clickable region, shared by the renderer and the input. */
export function computeLayout() {
  const garden = { x: 24, y: 112, w: 856, h: 508 };
  const bedH = 118;
  const bedGap = 10;
  const beds = [];
  for (let b = 0; b < BEDS; b += 1) {
    const bed = { x: garden.x, y: garden.y + b * (bedH + bedGap), w: garden.w, h: bedH, plots: [] };
    const pad = 10;
    const gap = 8;
    const plotW = (bed.w - pad * 2 - gap * (PLOTS_PER_BED - 1)) / PLOTS_PER_BED;
    for (let p = 0; p < PLOTS_PER_BED; p += 1) {
      bed.plots.push({
        x: bed.x + pad + p * (plotW + gap), y: bed.y + pad,
        w: plotW, h: bed.h - pad * 2,
      });
    }
    beds.push(bed);
  }
  const side = { x: 896, y: 112, w: 360, h: 508 };
  const seedCards = CROPS.map((_, i) => ({
    x: side.x, y: side.y + 30 + i * 70, w: side.w, h: 64,
    buy: { x: side.x + side.w - 58, y: side.y + 30 + i * 70 + 10, w: 48, h: 44 },
  }));
  const canCard = { x: side.x, y: side.y + 318, w: side.w, h: 76 };
  const basketCard = { x: side.x, y: side.y + 402, w: side.w, h: 52 };
  const nextDay = { x: side.x, y: side.y + 462, w: side.w, h: 46 };
  const well = { x: garden.x, y: garden.y + garden.h - 0, w: 0, h: 0 };
  return {
    garden, beds, side, seedCards, canCard, basketCard, nextDay, well,
    topBar: { x: 0, y: 0, w: FIELD.width, h: 56 },
    calendar: { x: 24, y: 62, w: FIELD.width - 48, h: 42 },
    bottom: { x: 0, y: 632, w: FIELD.width, h: 88 },
  };
}

function rr(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function text(ctx, s, x, y, size, color, weight = '700', align = 'left') {
  ctx.fillStyle = color;
  ctx.font = `${weight} ${size}px ${FONT}`;
  ctx.textAlign = align;
  ctx.textBaseline = 'alphabetic';
  ctx.fillText(s, x, y);
}

/** A little sprout: two leaves on a stem, used as the game's mark. */
function drawSprout(ctx, x, y, s, leaf) {
  ctx.strokeStyle = '#2f7d32';
  ctx.lineWidth = 2.5 * s;
  ctx.beginPath();
  ctx.moveTo(x, y + 12 * s);
  ctx.quadraticCurveTo(x, y + 2 * s, x, y - 6 * s);
  ctx.stroke();
  ctx.fillStyle = leaf;
  ctx.beginPath();
  ctx.ellipse(x - 7 * s, y - 2 * s, 8 * s, 4.5 * s, -0.6, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.ellipse(x + 7 * s, y - 2 * s, 8 * s, 4.5 * s, 0.6, 0, Math.PI * 2);
  ctx.fill();
}

function drawCoin(ctx, x, y, r) {
  ctx.fillStyle = PALETTE.coin;
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#c78f1b';
  ctx.lineWidth = 2;
  ctx.stroke();
  text(ctx, 'C', x, y + r * 0.38, r, '#8a6410', '800', 'center');
}

function drawCan(ctx, x, y, s, tilt = 0) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(tilt);
  ctx.scale(s, s);
  ctx.fillStyle = '#3f8fbf';
  rr(ctx, -16, -12, 30, 24, 6);
  ctx.fill();
  ctx.strokeStyle = '#2b6a91';
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.fillStyle = '#2b6a91';
  ctx.beginPath();
  ctx.moveTo(14, -6);
  ctx.lineTo(26, -14);
  ctx.lineTo(28, -8);
  ctx.lineTo(15, 2);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#7ec8e8';
  ctx.beginPath();
  ctx.arc(29, -13, 4, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#2b6a91';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(-4, -12, 9, Math.PI, 0);
  ctx.stroke();
  ctx.restore();
}

function drawDrop(ctx, x, y, s, color = '#4da3d8') {
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(x, y - 6 * s);
  ctx.quadraticCurveTo(x + 5 * s, y + 2 * s, x, y + 5 * s);
  ctx.quadraticCurveTo(x - 5 * s, y + 2 * s, x, y - 6 * s);
  ctx.fill();
}

function drawSnowflake(ctx, x, y, r, color) {
  ctx.strokeStyle = color;
  ctx.lineWidth = 1.6;
  for (let i = 0; i < 3; i += 1) {
    const a = (i * Math.PI) / 3;
    ctx.beginPath();
    ctx.moveTo(x - Math.cos(a) * r, y - Math.sin(a) * r);
    ctx.lineTo(x + Math.cos(a) * r, y + Math.sin(a) * r);
    ctx.stroke();
  }
}

function drawSun(ctx, x, y, r) {
  ctx.fillStyle = '#f7b731';
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#f7b731';
  ctx.lineWidth = 2;
  for (let i = 0; i < 8; i += 1) {
    const a = (i * Math.PI) / 4;
    ctx.beginPath();
    ctx.moveTo(x + Math.cos(a) * (r + 2), y + Math.sin(a) * (r + 2));
    ctx.lineTo(x + Math.cos(a) * (r + 6), y + Math.sin(a) * (r + 6));
    ctx.stroke();
  }
}

function drawCloud(ctx, x, y, s, color = '#ffffff') {
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.arc(x, y, 7 * s, 0, Math.PI * 2);
  ctx.arc(x + 8 * s, y - 3 * s, 8 * s, 0, Math.PI * 2);
  ctx.arc(x + 17 * s, y, 7 * s, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillRect(x - 7 * s, y, 31 * s, 6 * s);
}

function drawWeatherGlyph(ctx, kind, x, y, s = 1) {
  if (kind === 'sunny') drawSun(ctx, x, y, 6 * s);
  else if (kind === 'cloudy') drawCloud(ctx, x - 8 * s, y + 2 * s, 0.8 * s, '#b9c4cc');
  else if (kind === 'rain') {
    drawCloud(ctx, x - 8 * s, y - 2 * s, 0.8 * s, '#8fa8bd');
    drawDrop(ctx, x - 4 * s, y + 8 * s, 0.8 * s);
    drawDrop(ctx, x + 4 * s, y + 8 * s, 0.8 * s);
  } else if (kind === 'snow') drawSnowflake(ctx, x, y, 7 * s, '#ffffff');
}

/** One plant, by growth stage 0..3, rooted at (x, baseY). */
function drawPlant(ctx, crop, stage, x, baseY, t, frozen, seed) {
  const sway = Math.sin(t * 1.6 + seed * 1.7) * (stage === 3 ? 2 : 1);
  const cx = x + sway;
  if (stage === 0) {
    ctx.fillStyle = crop.leaf;
    ctx.beginPath();
    ctx.ellipse(cx - 4, baseY - 4, 5, 3, -0.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.ellipse(cx + 4, baseY - 4, 5, 3, 0.5, 0, Math.PI * 2);
    ctx.fill();
    return;
  }
  const h = stage === 1 ? 20 : stage === 2 ? 36 : 50;
  ctx.strokeStyle = '#2f7d32';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(cx, baseY);
  ctx.quadraticCurveTo(cx + sway, baseY - h * 0.6, cx, baseY - h);
  ctx.stroke();
  const leaves = stage === 1 ? 2 : stage === 2 ? 4 : 6;
  ctx.fillStyle = crop.leaf;
  for (let i = 0; i < leaves; i += 1) {
    const ly = baseY - 8 - (i * (h - 10)) / Math.max(1, leaves - 1);
    const side = i % 2 === 0 ? -1 : 1;
    ctx.beginPath();
    ctx.ellipse(cx + side * 8, ly, 9, 4.5, side * 0.5, 0, Math.PI * 2);
    ctx.fill();
  }
  if (stage === 2) {
    ctx.fillStyle = crop.color;
    ctx.beginPath();
    ctx.arc(cx, baseY - h - 3, 5, 0, Math.PI * 2);
    ctx.fill();
  }
  if (stage === 3) {
    const fruits = [[-11, -h + 12], [11, -h + 16], [0, -h - 6]];
    for (const [fx, fy] of fruits) {
      ctx.fillStyle = crop.color;
      ctx.beginPath();
      ctx.arc(cx + fx, baseY + fy, 8, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,0.55)';
      ctx.beginPath();
      ctx.arc(cx + fx - 2.5, baseY + fy - 2.5, 2.5, 0, Math.PI * 2);
      ctx.fill();
    }
    const tw = (t * 2 + seed) % 1;
    ctx.fillStyle = `rgba(255, 240, 140, ${0.7 * (1 - tw)})`;
    ctx.beginPath();
    ctx.arc(cx + 14, baseY - h - 10 + tw * 8, 2.5, 0, Math.PI * 2);
    ctx.fill();
  }
  if (frozen) {
    ctx.fillStyle = 'rgba(190, 220, 245, 0.75)';
    ctx.beginPath();
    ctx.arc(cx, baseY - h - 2, 7, 0, Math.PI * 2);
    ctx.fill();
    drawSnowflake(ctx, cx + 12, baseY - h + 4, 5, '#dceefc');
  }
}

function drawTopBar(ctx, world) {
  const season = seasonOf(world.day);
  ctx.fillStyle = '#2e4a22';
  ctx.fillRect(0, 0, FIELD.width, 56);
  drawSprout(ctx, 40, 34, 1.1, '#8fd07a');
  text(ctx, 'SPROUT SEASONS', 62, 37, 26, '#fdf6d8', '800');
  text(ctx, `${season.name}  ·  Day ${world.day} of ${DAYS_PER_YEAR}`, 640, 37, 20, '#ffffff', '700', 'center');
  drawCoin(ctx, 1050, 30, 13);
  text(ctx, `${world.coins}`, 1070, 37, 22, '#ffffff', '800');
  text(ctx, `Score ${score(world)}`, 1150, 37, 20, '#ffe9a8', '700');
}

function drawCalendar(ctx, world) {
  const { x, y, w, h } = computeLayout().calendar;
  const cw = w / DAYS_PER_YEAR;
  for (let d = 1; d <= DAYS_PER_YEAR; d += 1) {
    const s = seasonOf(d);
    const cx = x + (d - 1) * cw;
    ctx.fillStyle = d === world.day ? s.color : s.color + '55';
    rr(ctx, cx + 1, y + 4, cw - 2, h - 4, 5);
    ctx.fill();
    if (d === world.day) {
      ctx.strokeStyle = '#7a5b00';
      ctx.lineWidth = 2.5;
      rr(ctx, cx + 1, y + 4, cw - 2, h - 4, 5);
      ctx.stroke();
    }
    const dim = d < world.day;
    text(ctx, `${d}`, cx + cw / 2, y + 17, 11, dim ? '#6b5b3f' : PALETTE.ink, '800', 'center');
    drawWeatherGlyph(ctx, world.weather[d - 1], cx + cw / 2, y + 29, 0.75);
  }
}

function drawGarden(ctx, world, ui, t) {
  const L = computeLayout();
  const season = seasonOf(world.day);
  ctx.fillStyle = '#7fbf5e';
  rr(ctx, L.garden.x - 8, L.garden.y - 8, L.garden.w + 16, L.garden.h + 16, 14);
  ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.10)';
  ctx.beginPath();
  ctx.ellipse(200, 150, 120, 26, 0, 0, Math.PI * 2);
  ctx.ellipse(700, 560, 150, 30, 0, 0, Math.PI * 2);
  ctx.fill();
  const weather = weatherToday(world);
  if (weather === 'sunny') drawSun(ctx, 820, 150, 20);
  else if (weather === 'cloudy' || weather === 'rain') drawCloud(ctx, 700, 140, 1.4, 'rgba(255,255,255,0.85)');
  if (weather === 'rain') {
    ctx.strokeStyle = 'rgba(120,180,230,0.8)';
    ctx.lineWidth = 2;
    for (let i = 0; i < 26; i += 1) {
      const rx = 40 + hash01(i * 7 + 1) * 800;
      const ry = 120 + ((hash01(i * 13 + 5) * 480 + t * 260) % 480);
      ctx.beginPath();
      ctx.moveTo(rx, ry);
      ctx.lineTo(rx - 4, ry + 12);
      ctx.stroke();
    }
  }
  if (weather === 'snow') {
    ctx.fillStyle = 'rgba(255,255,255,0.9)';
    for (let i = 0; i < 22; i += 1) {
      const sx = 40 + hash01(i * 7 + 3) * 800;
      const sy = 120 + ((hash01(i * 11 + 9) * 480 + t * 36) % 480);
      ctx.beginPath();
      ctx.arc(sx, sy, 3, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  for (let b = 0; b < BEDS; b += 1) {
    const bed = L.beds[b];
    ctx.fillStyle = PALETTE.bedWood;
    rr(ctx, bed.x, bed.y, bed.w, bed.h, 10);
    ctx.fill();
    ctx.strokeStyle = PALETTE.bedWoodEdge;
    ctx.lineWidth = 2;
    rr(ctx, bed.x, bed.y, bed.w, bed.h, 10);
    ctx.stroke();
    text(ctx, `BED ${b + 1}`, bed.x + 14, bed.y + 20, 11, 'rgba(255,248,231,0.85)', '800');
    for (let p = 0; p < PLOTS_PER_BED; p += 1) {
      const plotIndex = b * PLOTS_PER_BED + p;
      const r = bed.plots[p];
      const plot = world.plots[plotIndex];
      const hovered = ui.cursorPlot === plotIndex;
      ctx.fillStyle = plot && plot.watered ? PALETTE.soilWet : PALETTE.soil;
      rr(ctx, r.x, r.y, r.w, r.h, 8);
      ctx.fill();
      if (hovered) {
        ctx.strokeStyle = PALETTE.highlight;
        ctx.lineWidth = 3;
        rr(ctx, r.x, r.y, r.w, r.h, 8);
        ctx.stroke();
      }
      if (plot) {
        const crop = cropById(plot.crop);
        const frozen = season.id === 'winter' && plot.crop !== 'frostberry';
        drawPlant(ctx, crop, plot.stage, r.x + r.w / 2, r.y + r.h - 10, t, frozen, plotIndex);
        if (plot.stage === 3) {
          text(ctx, 'READY!', r.x + r.w / 2, r.y + 16, 12, '#ffe9a8', '800', 'center');
        }
        if (plot.watered) drawDrop(ctx, r.x + r.w - 16, r.y + 16, 1);
      } else {
        ctx.fillStyle = 'rgba(255,248,231,0.35)';
        ctx.beginPath();
        ctx.ellipse(r.x + r.w / 2 - 14, r.y + r.h - 16, 12, 4, 0, 0, Math.PI * 2);
        ctx.ellipse(r.x + r.w / 2 + 14, r.y + r.h - 16, 12, 4, 0, 0, Math.PI * 2);
        ctx.fill();
        text(ctx, 'empty', r.x + r.w / 2, r.y + r.h / 2 - 6, 13, 'rgba(255,248,231,0.55)', '700', 'center');
      }
    }
  }
}

function drawSidebar(ctx, world, ui) {
  const L = computeLayout();
  ctx.fillStyle = PALETTE.panel;
  rr(ctx, L.side.x, L.side.y - 8, L.side.w, L.side.h + 16, 12);
  ctx.fill();
  ctx.strokeStyle = PALETTE.panelEdge;
  ctx.lineWidth = 2;
  rr(ctx, L.side.x, L.side.y - 8, L.side.w, L.side.h + 16, 12);
  ctx.stroke();
  text(ctx, 'SEEDS — CLICK TO PICK  (1–4)', L.side.x + 12, L.side.y + 16, 13, PALETTE.muted, '800');
  for (let i = 0; i < CROPS.length; i += 1) {
    const crop = CROPS[i];
    const card = L.seedCards[i];
    const selected = ui.tool.kind === 'seed' && ui.tool.crop === crop.id;
    const owned = world.seeds[crop.id] ?? 0;
    ctx.fillStyle = selected ? '#fff3c4' : '#ffffff';
    rr(ctx, card.x + 6, card.y, card.w - 12, card.h, 8);
    ctx.fill();
    ctx.strokeStyle = selected ? '#c78f1b' : PALETTE.panelEdge;
    ctx.lineWidth = selected ? 3 : 1.5;
    rr(ctx, card.x + 6, card.y, card.w - 12, card.h, 8);
    ctx.stroke();
    ctx.fillStyle = crop.color;
    ctx.beginPath();
    ctx.arc(card.x + 26, card.y + 24, 11, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(0,0,0,0.25)';
    ctx.lineWidth = 1.5;
    ctx.stroke();
    text(ctx, crop.name, card.x + 44, card.y + 22, 16, PALETTE.ink, '800');
    text(ctx, `${crop.seedCost}c  ·  ${crop.days} days  ·  ${crop.blurb}`, card.x + 44, card.y + 42, 12, PALETTE.muted, '600');
    text(ctx, `×${owned}`, card.x + 44, card.y + 58, 13, owned > 0 ? '#2f7d32' : '#b0a58c', '800');
    if (crop.season === seasonOf(world.day).id) {
      text(ctx, '★ IN SEASON', card.x + 96, card.y + 58, 11, '#c78f1b', '800');
    }
    ctx.fillStyle = world.coins >= crop.seedCost ? '#e8f3df' : '#f0e9d8';
    rr(ctx, card.buy.x, card.buy.y, card.buy.w, card.buy.h, 7);
    ctx.fill();
    ctx.strokeStyle = PALETTE.panelEdge;
    ctx.lineWidth = 1.5;
    rr(ctx, card.buy.x, card.buy.y, card.buy.w, card.buy.h, 7);
    ctx.stroke();
    text(ctx, '+ BUY', card.buy.x + card.buy.w / 2, card.buy.y + 28, 13, '#356b1e', '800', 'center');
  }
  const can = L.canCard;
  const canSelected = ui.tool.kind === 'can';
  ctx.fillStyle = canSelected ? '#e3f2fb' : '#ffffff';
  rr(ctx, can.x + 6, can.y, can.w - 12, can.h, 8);
  ctx.fill();
  ctx.strokeStyle = canSelected ? '#2b6a91' : PALETTE.panelEdge;
  ctx.lineWidth = canSelected ? 3 : 1.5;
  rr(ctx, can.x + 6, can.y, can.w - 12, can.h, 8);
  ctx.stroke();
  drawCan(ctx, can.x + 34, can.y + 40, 1.1, canSelected ? -0.15 : 0);
  text(ctx, 'Watering can  (5)', can.x + 72, can.y + 26, 15, PALETTE.ink, '800');
  for (let i = 0; i < CAN_CAPACITY; i += 1) {
    drawDrop(ctx, can.x + 80 + i * 18, can.y + 52, 1.1, i < world.canWater ? '#4da3d8' : '#d8cdb4');
  }
  text(ctx, world.canWater === 0 ? 'EMPTY — refill (R)' : `${world.canWater}/${CAN_CAPACITY} waters`, can.x + 72, can.y + 68, 12, world.canWater === 0 ? PALETTE.danger : PALETTE.muted, '700');
  const basket = L.basketCard;
  ctx.fillStyle = '#fdf3d7';
  rr(ctx, basket.x + 6, basket.y, basket.w - 12, basket.h, 8);
  ctx.fill();
  ctx.strokeStyle = PALETTE.panelEdge;
  ctx.lineWidth = 1.5;
  rr(ctx, basket.x + 6, basket.y, basket.w - 12, basket.h, 8);
  ctx.stroke();
  const parts = CROPS.filter((c) => (world.basket[c.id] ?? 0) > 0)
    .map((c) => `${c.name} ×${world.basket[c.id]}`);
  text(ctx, `Harvest basket: ${parts.length ? parts.join('  ') : 'empty'}`, basket.x + 16, basket.y + 22, 14, PALETTE.ink, '700');
  text(ctx, `Sell all (S): ${basketValue(world)} coins`, basket.x + 16, basket.y + 42, 13, '#356b1e', '800');
  const nd = L.nextDay;
  ctx.fillStyle = PALETTE.button;
  rr(ctx, nd.x, nd.y, nd.w, nd.h, 9);
  ctx.fill();
  ctx.strokeStyle = PALETTE.buttonEdge;
  ctx.lineWidth = 2;
  rr(ctx, nd.x, nd.y, nd.w, nd.h, 9);
  ctx.stroke();
  text(ctx, 'END DAY  ▶  (N)', nd.x + nd.w / 2, nd.y + 30, 18, PALETTE.buttonText, '800', 'center');
}

function drawBottom(ctx, world) {
  ctx.fillStyle = '#2e4a22';
  ctx.fillRect(0, 632, FIELD.width, 88);
  text(ctx, world.message, 24, 662, 16, '#fdf6d8', '600');
  text(
    ctx,
    'Click a bed to plant / water / harvest  ·  1–4 seeds  ·  5 watering can  ·  N end day  ·  R refill can  ·  S sell harvest  ·  P pause',
    24, 694, 13, '#b9d6a4', '600',
  );
}

function drawCursorTool(ctx, world, ui) {
  if (ui.screen !== SCREEN_PLAY || !ui.mouse.inside) return;
  const { x, y } = ui.mouse;
  if (ui.tool.kind === 'can') {
    drawCan(ctx, x, y - 6, 0.9, -0.35);
    ctx.fillStyle = 'rgba(77,163,216,0.85)';
    ctx.beginPath();
    ctx.arc(x + 22, y + 4, 2.5, 0, Math.PI * 2);
    ctx.arc(x + 26, y + 12, 2.5, 0, Math.PI * 2);
    ctx.fill();
  } else if (ui.tool.kind === 'seed') {
    const crop = cropById(ui.tool.crop);
    ctx.fillStyle = '#fff8e7';
    rr(ctx, x - 12, y - 22, 24, 18, 4);
    ctx.fill();
    ctx.strokeStyle = crop.color;
    ctx.lineWidth = 2;
    rr(ctx, x - 12, y - 22, 24, 18, 4);
    ctx.stroke();
    drawSprout(ctx, x, y - 8, 0.7, crop.leaf);
  }
}

function drawTitle(ctx, world, ui, t) {
  ctx.fillStyle = 'rgba(30, 48, 22, 0.72)';
  ctx.fillRect(0, 0, FIELD.width, FIELD.height);
  ctx.fillStyle = PALETTE.panel;
  rr(ctx, 290, 110, 700, 500, 18);
  ctx.fill();
  ctx.strokeStyle = PALETTE.panelEdge;
  ctx.lineWidth = 3;
  rr(ctx, 290, 110, 700, 500, 18);
  ctx.stroke();
  drawSprout(ctx, 640, 190 + Math.sin(t * 2) * 3, 2.2, '#3f9e4d');
  text(ctx, 'SPROUT SEASONS', 640, 250, 44, PALETTE.ink, '800', 'center');
  text(ctx, 'A gardening game through four seasons', 640, 284, 18, PALETTE.muted, '600', 'center');
  const lines = [
    'Plant seeds in the beds, water them every day,',
    'and harvest when they are READY. Rain waters for free.',
    'In-season crops yield a bonus harvest. In winter only',
    'Frostberry grows. Sell your basket, buy more seeds,',
    'and finish the 20-day year with the biggest score.',
  ];
  lines.forEach((line, i) => text(ctx, line, 640, 330 + i * 26, 17, PALETTE.ink, '600', 'center'));
  text(ctx, 'Mouse or keys 1–5  ·  N ends the day  ·  S sells the harvest', 640, 486, 15, PALETTE.muted, '700', 'center');
  ctx.fillStyle = PALETTE.button;
  rr(ctx, 490, 510, 300, 52, 10);
  ctx.fill();
  text(ctx, 'CLICK OR PRESS ENTER TO START', 640, 543, 16, '#ffffff', '800', 'center');
  if (ui.best > 0) text(ctx, `Best score: ${ui.best}`, 640, 590, 16, '#356b1e', '800', 'center');
}

function drawOver(ctx, world, ui) {
  ctx.fillStyle = 'rgba(30, 48, 22, 0.72)';
  ctx.fillRect(0, 0, FIELD.width, FIELD.height);
  ctx.fillStyle = PALETTE.panel;
  rr(ctx, 330, 120, 620, 480, 18);
  ctx.fill();
  ctx.strokeStyle = PALETTE.panelEdge;
  ctx.lineWidth = 3;
  rr(ctx, 330, 120, 620, 480, 18);
  ctx.stroke();
  text(ctx, 'THE YEAR IS OVER', 640, 190, 36, PALETTE.ink, '800', 'center');
  text(ctx, `${seasonOf(20).name} has ended — the garden rests under snow.`, 640, 222, 16, PALETTE.muted, '600', 'center');
  const rows = [
    ['Crops harvested', `${world.harvested}`],
    ['Coins earned selling', `${world.earned}`],
    ['Coins spent on seeds', `${world.spent}`],
    ['Coins in hand', `${world.coins}`],
    ['Harvest still in basket', `${basketValue(world)}`],
    ['FINAL SCORE', `${score(world)}`],
  ];
  rows.forEach(([label, value], i) => {
    const y = 272 + i * 38;
    const last = i === rows.length - 1;
    text(ctx, label, 400, y, last ? 20 : 17, last ? '#356b1e' : PALETTE.ink, last ? '800' : '600');
    text(ctx, value, 880, y, last ? 22 : 17, last ? '#356b1e' : PALETTE.ink, '800', 'right');
    if (!last) {
      ctx.strokeStyle = '#e8dcc0';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(400, y + 10);
      ctx.lineTo(880, y + 10);
      ctx.stroke();
    }
  });
  if (score(world) >= ui.best && ui.best > 0) text(ctx, '★ NEW BEST SCORE! ★', 640, 520, 18, '#c78f1b', '800', 'center');
  else if (ui.best > 0) text(ctx, `Best score: ${ui.best}`, 640, 520, 16, PALETTE.muted, '700', 'center');
  ctx.fillStyle = PALETTE.button;
  rr(ctx, 490, 540, 300, 46, 10);
  ctx.fill();
  text(ctx, 'PLAY AGAIN (ENTER)', 640, 569, 16, '#ffffff', '800', 'center');
}

/** Draw the whole frame. `t` is seconds of cosmetic time; shots hold it fixed. */
export function draw(ctx, world, ui, t) {
  const season = seasonOf(world.day);
  ctx.fillStyle = season.sky;
  ctx.fillRect(0, 0, FIELD.width, FIELD.height);
  drawTopBar(ctx, world);
  drawCalendar(ctx, world);
  drawGarden(ctx, world, ui, t);
  drawSidebar(ctx, world, ui);
  drawBottom(ctx, world);
  drawCursorTool(ctx, world, ui);
  if (ui.paused && ui.screen === SCREEN_PLAY) {
    ctx.fillStyle = 'rgba(30,48,22,0.6)';
    ctx.fillRect(0, 0, FIELD.width, FIELD.height);
    text(ctx, 'PAUSED — press P to continue', 640, 360, 30, '#ffffff', '800', 'center');
  }
  if (ui.screen === SCREEN_TITLE) drawTitle(ctx, world, ui, t);
  if (ui.screen === SCREEN_OVER) drawOver(ctx, world, ui);
}

export { drawPlant };
