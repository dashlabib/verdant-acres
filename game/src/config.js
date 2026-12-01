// Verdant Acres — every number that tunes the game lives here: the crops, the
// seasons, the shop prices and the garden's shape. Nothing else in the game
// hard-codes a crop or a season; it reads this file.
export const CANVAS_W = 1280;
export const CANVAS_H = 720;
export const STEP = 1 / 60;

export const DAYS_PER_SEASON = 7;
export const SEASONS = ['Spring', 'Summer', 'Autumn', 'Winter'];
export const SEASON_KEYS = ['spring', 'summer', 'autumn', 'winter'];
export const SEASON_COLORS = {
  spring: '#7ec850',
  summer: '#f2c14e',
  autumn: '#e07b39',
  winter: '#9fc3e8',
};

// A crop pays off on its own schedule: radish is fast and cheap, pumpkin is
// slow and rich. `seasons` is where it thrives: planted in season it grows a
// full step a watered day and sells for half again; out of season it grows
// half a step and sells at face value. Winter is dormant for every crop.
export const CROPS = [
  { id: 'radish', name: 'Radish', days: 2, cost: 2, sell: 6, seasons: ['spring', 'summer'], leaf: '#3fae5a', fruit: '#e2455a', key: '1' },
  { id: 'lettuce', name: 'Lettuce', days: 3, cost: 3, sell: 10, seasons: ['spring', 'summer'], leaf: '#6fc24a', fruit: '#8fd45e', key: '2' },
  { id: 'carrot', name: 'Carrot', days: 4, cost: 4, sell: 14, seasons: ['spring', 'summer', 'autumn', 'winter'], leaf: '#2f9e4f', fruit: '#f07f2e', key: '3' },
  { id: 'sunflower', name: 'Sunflower', days: 5, cost: 6, sell: 22, seasons: ['summer', 'autumn'], leaf: '#3d9950', fruit: '#f7c948', key: '4' },
  { id: 'pumpkin', name: 'Pumpkin', days: 7, cost: 10, sell: 36, seasons: ['autumn'], leaf: '#2e7d46', fruit: '#e8732a', key: '5' },
];

export const CROP_BY_ID = Object.fromEntries(CROPS.map((crop) => [crop.id, crop]));

// Four beds of six plots each, drawn as a 6 by 4 grid with a fence gap
// between beds. Plot (col, row) belongs to bed floor(col/3) + 2*floor(row/2).
export const PLOT_COLS = 6;
export const PLOT_ROWS = 4;
export const PLOT_COUNT = PLOT_COLS * PLOT_ROWS;

export const START_COINS = 24;
export const START_SEEDS = { radish: 6, lettuce: 4, carrot: 4, sunflower: 2, pumpkin: 2 };
export const MOISTURE_START = 35;
export const MOISTURE_WATERED = 100;
export const MOISTURE_DAILY_LOSS = 45;
export const RAIN_CHANCE = 0.28;
export const SEASON_BONUS = 0.5;

export const BEST_KEY = 'verdant-acres-best-coins';
