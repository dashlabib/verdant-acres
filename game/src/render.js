// Verdant Acres — everything the player sees: the top bar with coins and the
// day, the season calendar, the seed and harvest inventories, the four beds
// with crops at every stage, the watering can in hand, and the overlays for
// title, shop, night and the end of the year. It only reads state; the
// world module owns every change.
import {
  CANVAS_W, CANVAS_H, CROPS, CROP_BY_ID, DAYS_PER_SEASON, PLOT_COLS, PLOT_ROWS,
  SEASON_COLORS, SEASON_KEYS, SEASONS,
} from './config.js';
import { dayInSeason, growthStage, seasonOfDay, sellPrice } from './world.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_OVER = 'over';

const TOP_H = 58;
const LEFT_W = 196;
const GARDEN_X = LEFT_W;
const CAL_H = 44;
const BOTTOM_H = 56;

// Beds: 6 by 4 plots, with a path gap between the two beds across and down.
const PLOT_W = 148;
const PLOT_H = 104;
const GAP = 12;
const BED_GAP = 22;
const GRID_W = PLOT_COLS * PLOT_W + (PLOT_COLS - 1) * GAP + BED_GAP;
const GRID_H = PLOT_ROWS * PLOT_H + (PLOT_ROWS - 1) * GAP + BED_GAP;
const GRID_X = GARDEN_X + Math.round((CANVAS_W - GARDEN_X - GRID_W) / 2);
const GRID_Y = TOP_H + CAL_H + 14;

export function plotRect(col, row) {
  const x = GRID_X + col * (PLOT_W + GAP) + (col >= 3 ? BED_GAP : 0);
  const y = GRID_Y + row * (PLOT_H + GAP) + (row >= 2 ? BED_GAP : 0);
  return { x, y, w: PLOT_W, h: PLOT_H };
}

export function plotAt(x, y) {
  for (let row = 0; row < PLOT_ROWS; row += 1) {
    for (let col = 0; col < PLOT_COLS; col += 1) {
      const r = plotRect(col, row);
      if (x >= r.x && x < r.x + r.w && y >= r.y && y < r.y + r.h) return row * PLOT_COLS + col;
    }
  }
  return -1;
}

const BUTTONS = {
  sleep: { x: 996, y: 10, w: 132, h: 38 },
  sell: { x: 1136, y: 10, w: 60, h: 38 },
  shop: { x: 1204, y: 10, w: 64, h: 38 },
};
const SEED_ROW_H = 44;
const SEED_LIST_Y = 118;
const HARVEST_LIST_Y = 392;
const TOOL_Y = 566;
const TOOL_W = 58;

function inRect(x, y, r) {
  return x >= r.x && x < r.x + r.w && y >= r.y && y < r.y + r.h;
}

/** What a click at (x, y) means: a plot, a seed row, a tool, a button, or nothing. */
export function hitTest(x, y, state, shopOpen) {
  if (shopOpen) {
    for (let i = 0; i < CROPS.length; i += 1) {
      const r = { x: 390, y: 190 + i * 62, w: 500, h: 52 };
      if (inRect(x, y, r)) return { kind: 'shopBuy', id: CROPS[i].id };
    }
    if (inRect(x, y, { x: 840, y: 140, w: 50, h: 34 })) return { kind: 'close' };
    return { kind: 'none' };
  }
  if (inRect(x, y, BUTTONS.sleep)) return { kind: 'sleep' };
  if (inRect(x, y, BUTTONS.sell)) return { kind: 'sell' };
  if (inRect(x, y, BUTTONS.shop)) return { kind: 'shop' };
  const plot = plotAt(x, y);
  if (plot >= 0) return { kind: 'plot', index: plot };
  for (let i = 0; i < CROPS.length; i += 1) {
    if (inRect(x, y, { x: 10, y: SEED_LIST_Y + i * SEED_ROW_H, w: LEFT_W - 20, h: SEED_ROW_H - 4 })) {
      return { kind: 'seed', id: CROPS[i].id };
    }
  }
  const tools = ['plant', 'water', 'harvest'];
  for (let i = 0; i < tools.length; i += 1) {
    if (inRect(x, y, { x: 10 + i * (TOOL_W + 4), y: TOOL_Y, w: TOOL_W, h: 56 })) return { kind: 'tool', id: tools[i] };
  }
  return { kind: 'none' };
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function drawSun(ctx, x, y, r) {
  ctx.fillStyle = '#f7c948';
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#f7c948';
  ctx.lineWidth = 2;
  for (let i = 0; i < 8; i += 1) {
    const a = (i / 8) * Math.PI * 2;
    ctx.beginPath();
    ctx.moveTo(x + Math.cos(a) * (r + 3), y + Math.sin(a) * (r + 3));
    ctx.lineTo(x + Math.cos(a) * (r + 7), y + Math.sin(a) * (r + 7));
    ctx.stroke();
  }
}

function drawRain(ctx, x, y) {
  ctx.fillStyle = '#7fb3e0';
  ctx.beginPath();
  ctx.arc(x, y - 2, 7, 0, Math.PI * 2);
  ctx.arc(x - 5, y + 2, 5, 0, Math.PI * 2);
  ctx.arc(x + 5, y + 2, 5, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#5b9bd5';
  ctx.lineWidth = 2;
  for (let i = -1; i <= 1; i += 1) {
    ctx.beginPath();
    ctx.moveTo(x + i * 6, y + 8);
    ctx.lineTo(x + i * 6 - 2, y + 14);
    ctx.stroke();
  }
}

function drawCoin(ctx, x, y, r) {
  ctx.fillStyle = '#f7c948';
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#c8932a';
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.fillStyle = '#c8932a';
  ctx.font = `bold ${Math.round(r * 1.1)}px sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('¢', x, y + 1);
}

function leaf(ctx, x, y, len, angle, color) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.ellipse(0, -len / 2, len * 0.28, len / 2, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

/** One crop at one growth stage, drawn at (cx, cy) with size s. */
function drawPlant(ctx, crop, stage, cx, cy, s) {
  const soilY = cy + s * 0.42;
  if (stage === 0) {
    ctx.fillStyle = '#3a2a18';
    for (const [dx, dy] of [[-8, 0], [0, 4], [8, -2]]) {
      ctx.beginPath();
      ctx.arc(cx + dx * s / 24, soilY + dy * s / 24, 3, 0, Math.PI * 2);
      ctx.fill();
    }
    return;
  }
  if (stage === 1) {
    leaf(ctx, cx, soilY, s * 0.34, -0.6, crop.leaf);
    leaf(ctx, cx, soilY, s * 0.34, 0.6, crop.leaf);
    ctx.strokeStyle = '#2e7d46';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(cx, soilY);
    ctx.lineTo(cx, soilY - s * 0.2);
    ctx.stroke();
    return;
  }
  if (crop.id === 'sunflower') {
    ctx.strokeStyle = '#2e7d46';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(cx, soilY);
    ctx.lineTo(cx, soilY - s * (stage === 2 ? 0.55 : 0.85));
    ctx.stroke();
    leaf(ctx, cx, soilY - s * 0.3, s * 0.3, -0.7, crop.leaf);
    leaf(ctx, cx, soilY - s * 0.45, s * 0.3, 0.7, crop.leaf);
    const fy = soilY - s * (stage === 2 ? 0.55 : 0.85);
    if (stage === 2) {
      ctx.fillStyle = '#6fae4e';
      ctx.beginPath();
      ctx.arc(cx, fy, s * 0.14, 0, Math.PI * 2);
      ctx.fill();
    } else {
      ctx.fillStyle = crop.fruit;
      for (let i = 0; i < 12; i += 1) {
        const a = (i / 12) * Math.PI * 2;
        ctx.beginPath();
        ctx.ellipse(cx + Math.cos(a) * s * 0.2, fy + Math.sin(a) * s * 0.2, s * 0.09, s * 0.05, a, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.fillStyle = '#7a4a21';
      ctx.beginPath();
      ctx.arc(cx, fy, s * 0.13, 0, Math.PI * 2);
      ctx.fill();
    }
    return;
  }
  if (crop.id === 'pumpkin') {
    ctx.strokeStyle = '#2e7d46';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(cx - s * 0.3, soilY);
    ctx.quadraticCurveTo(cx, soilY - s * 0.2, cx + s * 0.3, soilY);
    ctx.stroke();
    leaf(ctx, cx - s * 0.18, soilY - s * 0.08, s * 0.34, -0.9, crop.leaf);
    leaf(ctx, cx + s * 0.18, soilY - s * 0.08, s * 0.34, 0.9, crop.leaf);
    if (stage === 3) {
      ctx.fillStyle = crop.fruit;
      ctx.beginPath();
      ctx.ellipse(cx, soilY - s * 0.08, s * 0.3, s * 0.24, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#c85a1e';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(cx, soilY - s * 0.3);
      ctx.lineTo(cx, soilY + s * 0.12);
      ctx.stroke();
    } else {
      ctx.fillStyle = '#8fd45e';
      ctx.beginPath();
      ctx.arc(cx, soilY - s * 0.12, s * 0.12, 0, Math.PI * 2);
      ctx.fill();
    }
    return;
  }
  // Radish, lettuce, carrot: a leafy top, then the crop itself when ripe.
  leaf(ctx, cx, soilY, s * 0.42, -0.7, crop.leaf);
  leaf(ctx, cx, soilY, s * 0.46, -0.25, crop.leaf);
  leaf(ctx, cx, soilY, s * 0.46, 0.25, crop.leaf);
  leaf(ctx, cx, soilY, s * 0.42, 0.7, crop.leaf);
  if (stage === 3) {
    if (crop.id === 'radish') {
      ctx.fillStyle = crop.fruit;
      ctx.beginPath();
      ctx.arc(cx, soilY - s * 0.02, s * 0.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#f7e8ea';
      ctx.beginPath();
      ctx.arc(cx - s * 0.06, soilY - s * 0.06, s * 0.07, 0, Math.PI * 2);
      ctx.fill();
    } else if (crop.id === 'lettuce') {
      ctx.fillStyle = crop.fruit;
      ctx.beginPath();
      ctx.arc(cx, soilY - s * 0.1, s * 0.26, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#a8e07a';
      ctx.beginPath();
      ctx.arc(cx, soilY - s * 0.14, s * 0.16, 0, Math.PI * 2);
      ctx.fill();
    } else {
      ctx.fillStyle = crop.fruit;
      ctx.beginPath();
      ctx.moveTo(cx - s * 0.13, soilY - s * 0.1);
      ctx.lineTo(cx + s * 0.13, soilY - s * 0.1);
      ctx.lineTo(cx, soilY + s * 0.28);
      ctx.closePath();
      ctx.fill();
    }
  }
}

/** A watering can, drawn at (x, y) pointing right, about w wide. */
function drawCan(ctx, x, y, w, tilt) {
  const h = w * 0.55;
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(tilt);
  ctx.fillStyle = '#4a90c2';
  roundRect(ctx, -w / 2, -h / 2, w * 0.72, h, 6);
  ctx.fill();
  ctx.fillStyle = '#3a78a8';
  roundRect(ctx, -w / 2 + 4, -h / 2 + 4, w * 0.72 - 8, h * 0.3, 4);
  ctx.fill();
  ctx.strokeStyle = '#3a78a8';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(w * 0.22, -h * 0.1);
  ctx.lineTo(w * 0.5, h * 0.28);
  ctx.stroke();
  ctx.fillStyle = '#6fb3dd';
  ctx.beginPath();
  ctx.arc(w * 0.5, h * 0.3, w * 0.09, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#3a78a8';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(-w * 0.32, -h * 0.1, w * 0.16, Math.PI * 0.6, Math.PI * 1.5);
  ctx.stroke();
  ctx.restore();
}

function drawGardener(ctx, x, y, s) {
  // A small gardener in a straw hat, holding the watering can.
  ctx.fillStyle = '#e8b98a';
  ctx.beginPath();
  ctx.arc(x, y - s * 0.62, s * 0.16, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#f2c14e';
  ctx.beginPath();
  ctx.ellipse(x, y - s * 0.72, s * 0.26, s * 0.07, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#f2c14e';
  ctx.beginPath();
  ctx.arc(x, y - s * 0.66, s * 0.13, Math.PI, 0);
  ctx.fill();
  ctx.fillStyle = '#5b8c3e';
  ctx.beginPath();
  ctx.moveTo(x - s * 0.2, y - s * 0.4);
  ctx.lineTo(x + s * 0.2, y - s * 0.4);
  ctx.lineTo(x + s * 0.24, y + s * 0.1);
  ctx.lineTo(x - s * 0.24, y + s * 0.1);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#7a5230';
  ctx.fillRect(x - s * 0.22, y + s * 0.1, s * 0.18, s * 0.42);
  ctx.fillRect(x + s * 0.04, y + s * 0.1, s * 0.18, s * 0.42);
  drawCan(ctx, x + s * 0.42, y - s * 0.08, s * 0.5, 0.15);
}

export function createRenderer(canvas) {
  const ctx = canvas.getContext('2d');

  function drawTopBar(state) {
    ctx.fillStyle = '#2e5d33';
    ctx.fillRect(0, 0, CANVAS_W, TOP_H);
    ctx.fillStyle = '#f5efdc';
    ctx.font = 'bold 26px sans-serif';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText('Verdant Acres', 16, TOP_H / 2);
    drawCoin(ctx, 268, TOP_H / 2, 13);
    ctx.font = 'bold 22px sans-serif';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText(String(state.coins), 288, TOP_H / 2 + 1);
    ctx.font = '15px sans-serif';
    ctx.fillStyle = '#cfe8c0';
    ctx.fillText('coins', 288 + ctx.measureText(String(state.coins)).width + 8, TOP_H / 2 + 1);
    const season = seasonOfDay(state.day);
    const seasonName = SEASONS[SEASON_KEYS.indexOf(season)];
    ctx.fillStyle = '#f5efdc';
    ctx.font = 'bold 19px sans-serif';
    ctx.textAlign = 'center';
    if (state.gameOver) {
      ctx.fillText('Year complete', 560, 20);
      ctx.font = '14px sans-serif';
      ctx.fillStyle = '#cfe8c0';
      ctx.fillText('Four seasons done — see your grade below', 560, 42);
    } else {
      ctx.fillText(`Day ${state.day} · ${seasonName}`, 560, 20);
      ctx.font = '14px sans-serif';
      ctx.fillStyle = '#cfe8c0';
      ctx.fillText(state.rainToday ? 'Rain today — the soil is watered for you' : 'Sunny today', 560, 42);
      if (state.rainToday) drawRain(ctx, 700, 22);
      else drawSun(ctx, 700, 22, 9);
    }
    // Buttons.
    const buttons = [
      { key: 'sleep', label: 'Sleep (Enter)', fill: '#f2c14e', text: '#3a2a10' },
      { key: 'sell', label: 'Sell (S)', fill: '#7ec850', text: '#17301a' },
      { key: 'shop', label: 'Shop (B)', fill: '#8ecae6', text: '#12303f' },
    ];
    for (const button of buttons) {
      const r = BUTTONS[button.key];
      ctx.fillStyle = button.fill;
      roundRect(ctx, r.x, r.y, r.w, r.h, 8);
      ctx.fill();
      ctx.fillStyle = button.text;
      ctx.font = 'bold 13px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(button.label, r.x + r.w / 2, r.y + r.h / 2 + 1);
    }
  }

  function drawCalendar(state) {
    // Once the year is over the calendar stays on its last week.
    const shownDay = Math.min(state.day, DAYS_PER_SEASON * SEASON_KEYS.length);
    const season = seasonOfDay(shownDay);
    const x0 = GRID_X;
    const y = TOP_H + 8;
    ctx.fillStyle = '#f5efdc';
    ctx.font = 'bold 15px sans-serif';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    const seasonName = SEASONS[SEASON_KEYS.indexOf(season)];
    ctx.fillText(`${seasonName} — Day ${dayInSeason(shownDay)} of ${DAYS_PER_SEASON}`, x0, y + 12);
    const cellW = 52;
    const cellX = x0 + 190;
    // The last week stays on screen once the year is over.
    const weekStart = Math.min(Math.floor((state.day - 1) / DAYS_PER_SEASON) * DAYS_PER_SEASON, (4 - 1) * DAYS_PER_SEASON);
    for (let i = 0; i < DAYS_PER_SEASON; i += 1) {
      const day = weekStart + i + 1;
      const cx = cellX + i * (cellW + 6);
      const isToday = day === state.day && !state.gameOver;
      const isPast = day < state.day;
      ctx.fillStyle = isToday ? SEASON_COLORS[season] : '#e9e2cf';
      roundRect(ctx, cx, y, cellW, 30, 6);
      ctx.fill();
      if (isToday) {
        ctx.strokeStyle = '#2e5d33';
        ctx.lineWidth = 3;
        roundRect(ctx, cx, y, cellW, 30, 6);
        ctx.stroke();
      }
      ctx.fillStyle = isPast ? '#8a8a7a' : '#3a2a18';
      ctx.font = 'bold 13px sans-serif';
      ctx.textAlign = 'left';
      ctx.fillText(`D${day}`, cx + 6, y + 15);
      if (state.weather[day - 1] === 'rain') drawRain(ctx, cx + 40, y + 8);
      else drawSun(ctx, cx + 40, y + 15, 5);
    }
    ctx.fillStyle = '#6b6b52';
    ctx.font = '13px sans-serif';
    ctx.fillText('The season rewards its own crops: +50% when you sell in season.', cellX + 7 * (cellW + 6) + 8, y + 15);
  }

  function drawLeftPanel(state, view) {
    ctx.fillStyle = '#efe7d2';
    ctx.fillRect(0, TOP_H, LEFT_W, CANVAS_H - TOP_H - BOTTOM_H);
    ctx.fillStyle = '#2e5d33';
    ctx.font = 'bold 15px sans-serif';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText('SEEDS  (click or 1–5)', 12, TOP_H + 20);
    ctx.fillText('HARVEST BASKET', 12, HARVEST_LIST_Y - 16);
    const season = seasonOfDay(state.day);
    for (let i = 0; i < CROPS.length; i += 1) {
      const crop = CROPS[i];
      const y = SEED_LIST_Y + i * SEED_ROW_H;
      const selected = state.selectedCrop === crop.id && state.tool === 'plant';
      ctx.fillStyle = selected ? '#cfe8c0' : '#f8f3e4';
      roundRect(ctx, 10, y, LEFT_W - 20, SEED_ROW_H - 4, 6);
      ctx.fill();
      if (selected) {
        ctx.strokeStyle = '#2e5d33';
        ctx.lineWidth = 2;
        roundRect(ctx, 10, y, LEFT_W - 20, SEED_ROW_H - 4, 6);
        ctx.stroke();
      }
      drawPlant(ctx, crop, 3, 30, y + 16, 26);
      ctx.fillStyle = '#3a2a18';
      ctx.font = 'bold 14px sans-serif';
      ctx.fillText(crop.name, 52, y + 12);
      ctx.font = '12px sans-serif';
      ctx.fillStyle = '#6b6b52';
      const inSeason = crop.seasons.includes(season);
      ctx.fillText(`${crop.days}d · ${crop.cost}¢ · sell ${sellPrice(crop, season)}¢${inSeason ? ' ★' : ''}`, 52, y + 29);
      ctx.fillStyle = '#2e5d33';
      ctx.font = 'bold 18px sans-serif';
      ctx.textAlign = 'right';
      ctx.fillText(`×${state.seeds[crop.id]}`, LEFT_W - 18, y + 20);
      ctx.textAlign = 'left';
    }
    for (let i = 0; i < CROPS.length; i += 1) {
      const crop = CROPS[i];
      const y = HARVEST_LIST_Y + i * 30;
      drawPlant(ctx, crop, 3, 26, y + 10, 22);
      ctx.fillStyle = '#3a2a18';
      ctx.font = '14px sans-serif';
      ctx.fillText(crop.name, 46, y + 14);
      ctx.fillStyle = '#2e5d33';
      ctx.font = 'bold 15px sans-serif';
      ctx.textAlign = 'right';
      ctx.fillText(`×${state.harvest[crop.id]}`, LEFT_W - 18, y + 14);
      ctx.textAlign = 'left';
    }
    ctx.fillStyle = '#2e5d33';
    ctx.font = 'bold 15px sans-serif';
    ctx.fillText('TOOLS', 12, TOOL_Y - 14);
    const tools = [
      { id: 'plant', label: 'Plant (Q)' },
      { id: 'water', label: 'Water (W)' },
      { id: 'harvest', label: 'Pick (E)' },
    ];
    for (let i = 0; i < tools.length; i += 1) {
      const x = 10 + i * (TOOL_W + 4);
      const active = state.tool === tools[i].id;
      ctx.fillStyle = active ? '#2e5d33' : '#f8f3e4';
      roundRect(ctx, x, TOOL_Y, TOOL_W, 56, 6);
      ctx.fill();
      if (tools[i].id === 'water') drawCan(ctx, x + TOOL_W / 2, TOOL_Y + 22, 34, -0.2);
      else if (tools[i].id === 'harvest') drawPlant(ctx, CROP_BY_ID.carrot, 3, x + TOOL_W / 2, TOOL_Y + 22, 30);
      else drawPlant(ctx, CROP_BY_ID.radish, 1, x + TOOL_W / 2, TOOL_Y + 22, 30);
      ctx.fillStyle = active ? '#f5efdc' : '#3a2a18';
      ctx.font = '11px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(tools[i].label, x + TOOL_W / 2, TOOL_Y + 48);
      ctx.textAlign = 'left';
    }
    drawCan(ctx, 34, CANVAS_H - BOTTOM_H - 22, 40, -0.15);
    ctx.fillStyle = '#6b6b52';
    ctx.font = '12px sans-serif';
    ctx.fillText("Mira's can is", 62, CANVAS_H - BOTTOM_H - 30);
    ctx.fillText('always in hand.', 62, CANVAS_H - BOTTOM_H - 14);
  }

  function drawBeds(state, view) {
    ctx.fillStyle = '#a8c686';
    ctx.fillRect(GARDEN_X, TOP_H + CAL_H, CANVAS_W - GARDEN_X, CANVAS_H - TOP_H - CAL_H - BOTTOM_H);
    // A fence along the top of the garden.
    ctx.fillStyle = '#8a6a42';
    for (let x = GRID_X - 8; x < GRID_X + GRID_W + 8; x += 26) {
      ctx.fillRect(x, GRID_Y - 16, 8, 12);
    }
    ctx.fillRect(GRID_X - 8, GRID_Y - 8, GRID_W + 16, 4);
    for (let row = 0; row < PLOT_ROWS; row += 1) {
      for (let col = 0; col < PLOT_COLS; col += 1) {
        const index = row * PLOT_COLS + col;
        const plot = state.plots[index];
        const r = plotRect(col, row);
        const wet = plot.moisture > 50;
        ctx.fillStyle = wet ? '#5b3a24' : '#8a5a34';
        roundRect(ctx, r.x, r.y, r.w, r.h, 10);
        ctx.fill();
        ctx.fillStyle = wet ? '#6b452a' : '#9c6a3e';
        for (let i = 0; i < 3; i += 1) {
          ctx.beginPath();
          ctx.ellipse(r.x + 24 + i * 50, r.y + r.h - 14, 34, 5, 0, 0, Math.PI * 2);
          ctx.fill();
        }
        if (plot.crop) {
          const stage = growthStage(plot);
          drawPlant(ctx, CROP_BY_ID[plot.crop], stage, r.x + r.w / 2, r.y + r.h / 2 - 6, 62);
          if (stage === 3) {
            ctx.strokeStyle = '#f7c948';
            ctx.lineWidth = 3;
            roundRect(ctx, r.x + 3, r.y + 3, r.w - 6, r.h - 6, 8);
            ctx.stroke();
            ctx.fillStyle = '#f7c948';
            ctx.font = 'bold 12px sans-serif';
            ctx.textAlign = 'center';
            ctx.fillText('RIPE!', r.x + r.w / 2, r.y + 16);
            ctx.textAlign = 'left';
          } else {
            ctx.fillStyle = 'rgba(245,239,220,0.9)';
            ctx.font = '11px sans-serif';
            ctx.textAlign = 'center';
            ctx.fillText(`${CROP_BY_ID[plot.crop].name} · ${Math.floor(plot.progress)}/${CROP_BY_ID[plot.crop].days}`, r.x + r.w / 2, r.y + 16);
            ctx.textAlign = 'left';
          }
        } else {
          ctx.fillStyle = 'rgba(245,239,220,0.55)';
          ctx.font = 'italic 13px sans-serif';
          ctx.textAlign = 'center';
          ctx.fillText('empty bed', r.x + r.w / 2, r.y + r.h / 2 + 4);
          ctx.textAlign = 'left';
        }
        // Moisture droplet: full when soaked, outline when dry.
        ctx.fillStyle = plot.moisture > 50 ? '#7fb3e0' : 'rgba(245,239,220,0.45)';
        ctx.beginPath();
        ctx.arc(r.x + r.w - 16, r.y + r.h - 14, 6, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = plot.moisture > 50 ? '#eaf4fb' : 'rgba(245,239,220,0.6)';
        ctx.font = 'bold 9px sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(Math.round(plot.moisture), r.x + r.w - 16, r.y + r.h - 11);
        ctx.textAlign = 'left';
        if (view.hoverPlot === index) {
          ctx.strokeStyle = '#ffffff';
          ctx.lineWidth = 3;
          roundRect(ctx, r.x, r.y, r.w, r.h, 10);
          ctx.stroke();
        }
      }
    }
  }

  function drawBottomBar(state, view) {
    ctx.fillStyle = '#2e5d33';
    ctx.fillRect(0, CANVAS_H - BOTTOM_H, CANVAS_W, BOTTOM_H);
    const toolName = state.tool === 'water' ? 'Watering can' : state.tool === 'harvest' ? 'Harvest basket' : `${CROP_BY_ID[state.selectedCrop].name} seeds`;
    ctx.fillStyle = '#f5efdc';
    ctx.font = 'bold 15px sans-serif';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText(`In hand: ${toolName}`, 16, CANVAS_H - BOTTOM_H / 2);
    if (state.tool === 'water') drawCan(ctx, 210, CANVAS_H - BOTTOM_H / 2, 44, -0.15);
    const fresh = performance.now() - state.messageAt < 6000;
    ctx.font = '15px sans-serif';
    ctx.fillStyle = fresh ? '#ffe9a8' : '#cfe8c0';
    const tip = state.message || 'Click a bed to plant · W to water · E to pick ripe crops · Enter to sleep and grow overnight.';
    ctx.fillText(tip, 280, CANVAS_H - BOTTOM_H / 2);
    ctx.textAlign = 'right';
    ctx.fillStyle = '#cfe8c0';
    ctx.font = '13px sans-serif';
    ctx.fillText('M to mute · Best season: ' + view.best + ' coins', CANVAS_W - 16, CANVAS_H - BOTTOM_H / 2);
    ctx.textAlign = 'left';
  }

  function drawCursorCan(state, view) {
    const { mouse } = view;
    if (!mouse || mouse.x < 0 || state.tool !== 'water') return;
    if (mouse.x < GARDEN_X || mouse.y < TOP_H + CAL_H || mouse.y > CANVAS_H - BOTTOM_H) return;
    drawCan(ctx, mouse.x, mouse.y - 10, 52, -0.25);
    // A few drops falling from the spout.
    ctx.fillStyle = '#7fb3e0';
    for (let i = 0; i < 3; i += 1) {
      ctx.beginPath();
      ctx.arc(mouse.x + 30 + i * 3, mouse.y + 14 + i * 9, 2.5, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  function dim() {
    ctx.fillStyle = 'rgba(20, 40, 24, 0.72)';
    ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);
  }

  function panel(x, y, w, h) {
    ctx.fillStyle = '#f8f3e4';
    roundRect(ctx, x, y, w, h, 14);
    ctx.fill();
    ctx.strokeStyle = '#2e5d33';
    ctx.lineWidth = 3;
    roundRect(ctx, x, y, w, h, 14);
    ctx.stroke();
  }

  function drawTitle(state) {
    dim();
    panel(340, 110, 600, 420);
    ctx.fillStyle = '#2e5d33';
    ctx.font = 'bold 54px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('Verdant Acres', 640, 190);
    ctx.font = '19px sans-serif';
    ctx.fillStyle = '#5b6b52';
    ctx.fillText('A year in the garden: plant, water, harvest, sell.', 640, 228);
    ctx.fillText('Spring pays radish, summer loves sunflowers,', 640, 256);
    ctx.fillText('autumn belongs to the pumpkin. Mind the rain.', 640, 284);
    drawPlant(ctx, CROP_BY_ID.pumpkin, 3, 480, 360, 70);
    drawPlant(ctx, CROP_BY_ID.sunflower, 3, 580, 360, 70);
    drawPlant(ctx, CROP_BY_ID.carrot, 3, 680, 360, 70);
    drawPlant(ctx, CROP_BY_ID.radish, 3, 780, 360, 70);
    drawGardener(ctx, 850, 420, 66);
    drawCan(ctx, 640, 420, 90, -0.1);
    ctx.fillStyle = '#2e5d33';
    ctx.font = 'bold 22px sans-serif';
    ctx.fillText('Press Space or click to start', 640, 478);
    ctx.font = '15px sans-serif';
    ctx.fillStyle = '#6b6b52';
    ctx.fillText('1–5 pick a seed · Q plant · W water · E pick · S sell · B shop · Enter sleep', 640, 506);
    ctx.textAlign = 'left';
  }

  function drawShop(state) {
    dim();
    panel(340, 120, 600, 480);
    ctx.fillStyle = '#2e5d33';
    ctx.font = 'bold 30px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('Seed Shop', 640, 168);
    ctx.font = '16px sans-serif';
    ctx.fillStyle = '#5b6b52';
    ctx.fillText(`You have ${state.coins} coins — click a row to buy one seed.`, 640, 196);
    const season = seasonOfDay(state.day);
    for (let i = 0; i < CROPS.length; i += 1) {
      const crop = CROPS[i];
      const y = 210 + i * 62;
      const afford = state.coins >= crop.cost;
      ctx.fillStyle = afford ? '#eef6df' : '#ece5d3';
      roundRect(ctx, 390, y, 500, 52, 8);
      ctx.fill();
      drawPlant(ctx, crop, 3, 420, y + 22, 34);
      ctx.fillStyle = '#3a2a18';
      ctx.font = 'bold 17px sans-serif';
      ctx.textAlign = 'left';
      ctx.fillText(crop.name, 450, y + 20);
      ctx.font = '14px sans-serif';
      ctx.fillStyle = '#6b6b52';
      ctx.fillText(`${crop.days} watered days to ripen · sells for ${sellPrice(crop, season)}¢`, 450, y + 40);
      ctx.fillStyle = afford ? '#2e5d33' : '#9a9a8a';
      ctx.font = 'bold 18px sans-serif';
      ctx.textAlign = 'right';
      ctx.fillText(`${crop.cost}¢ · own ×${state.seeds[crop.id]}`, 870, y + 28);
      ctx.textAlign = 'left';
    }
    ctx.fillStyle = '#2e5d33';
    ctx.font = 'bold 16px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('Click ✕ or press B to close', 640, 560);
    ctx.fillStyle = '#c0392b';
    ctx.font = 'bold 22px sans-serif';
    ctx.fillText('✕', 865, 157);
    ctx.textAlign = 'left';
  }

  function drawSummary(state) {
    dim();
    const summary = state.lastSummary || { grew: 0, matured: 0, rain: false, seasonEnd: false, final: false };
    panel(390, 170, 500, 330);
    ctx.fillStyle = '#2e5d33';
    ctx.font = 'bold 30px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(summary.final ? 'The year is done' : 'Night falls over the garden', 640, 222);
    ctx.font = '17px sans-serif';
    ctx.fillStyle = '#3a2a18';
    ctx.fillText(`${summary.grew} crop${summary.grew === 1 ? '' : 's'} grew overnight${summary.rain ? ' in the rain' : ''}.`, 640, 268);
    ctx.fillText(`${summary.matured} crop${summary.matured === 1 ? '' : 's'} ripened — ready to pick.`, 640, 298);
    if (summary.seasonEnd && !summary.final) {
      ctx.fillStyle = '#b3541e';
      ctx.font = 'bold 17px sans-serif';
      ctx.fillText(`A new season begins: ${SEASONS[SEASON_KEYS.indexOf(seasonOfDay(state.day))]}!`, 640, 330);
      ctx.font = '15px sans-serif';
      ctx.fillStyle = '#3a2a18';
      ctx.fillText('Plant what the new season rewards.', 640, 356);
    }
    if (!summary.final) {
      ctx.fillStyle = '#5b6b52';
      ctx.font = '15px sans-serif';
      ctx.fillText(state.rainToday ? 'Tomorrow: rain — free watering.' : 'Tomorrow: sunshine.', 640, summary.seasonEnd ? 392 : 336);
    } else {
      ctx.fillStyle = '#2e5d33';
      ctx.font = 'bold 19px sans-serif';
      ctx.fillText(`You earned ${state.earned} coins and picked ${state.harvestedTotal} crops.`, 640, 392);
    }
    ctx.fillStyle = '#2e5d33';
    ctx.font = 'bold 20px sans-serif';
    ctx.fillText(summary.final ? 'Press Space to play again' : 'Press Space or click to keep gardening', 640, 448);
    ctx.textAlign = 'left';
  }

  function drawOver(state, best) {
    dim();
    panel(340, 150, 600, 380);
    const grade = state.earned >= 400 ? 'S' : state.earned >= 250 ? 'A' : state.earned >= 150 ? 'B' : 'C';
    ctx.fillStyle = '#2e5d33';
    ctx.font = 'bold 44px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('Harvest Year Complete', 640, 220);
    ctx.font = 'bold 64px sans-serif';
    ctx.fillStyle = '#f2c14e';
    ctx.fillText(`Grade ${grade}`, 640, 300);
    ctx.fillStyle = '#3a2a18';
    ctx.font = '20px sans-serif';
    ctx.fillText(`Coins earned: ${state.earned}   ·   Crops picked: ${state.harvestedTotal}`, 640, 350);
    ctx.fillText(`Seeds planted: ${state.plantedTotal}   ·   Best season: ${best} coins`, 640, 382);
    ctx.fillStyle = '#5b6b52';
    ctx.font = '16px sans-serif';
    ctx.fillText('Four seasons, one garden. Thank you for playing Verdant Acres.', 640, 424);
    ctx.fillStyle = '#2e5d33';
    ctx.font = 'bold 20px sans-serif';
    ctx.fillText('Press Space to play another year', 640, 478);
    ctx.textAlign = 'left';
  }

  function draw(state, view) {
    ctx.clearRect(0, 0, CANVAS_W, CANVAS_H);
    ctx.fillStyle = '#a8c686';
    ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);
    drawTopBar(state);
    drawCalendar(state);
    drawLeftPanel(state, view);
    drawBeds(state, view);
    drawBottomBar(state, view);
    drawCursorCan(state, view);
    if (view.screen === SCREEN_TITLE) drawTitle(state);
    else if (view.shopOpen) drawShop(state);
    else if (view.summaryOpen) drawSummary(state);
    else if (view.screen === SCREEN_OVER) drawOver(state, view.best);
  }

  return { draw };
}
