// Verdant Acres — the garden itself: what is planted where, how wet the soil
// is, what the player owns, and what happens when a day ends. The renderer
// only reads this state; it never changes it.
import {
  CROPS, CROP_BY_ID, DAYS_PER_SEASON, MOISTURE_DAILY_LOSS, MOISTURE_START,
  MOISTURE_WATERED, PLOT_COUNT, RAIN_CHANCE, SEASON_BONUS, SEASON_KEYS,
  START_COINS, START_SEEDS,
} from './config.js';

export const TOOL_PLANT = 'plant';
export const TOOL_WATER = 'water';
export const TOOL_HARVEST = 'harvest';

export const EVENT_NONE = 0;
export const EVENT_PLANTED = 1;
export const EVENT_WATERED = 2;
export const EVENT_HARVESTED = 4;
export const EVENT_SOLD = 8;
export const EVENT_BOUGHT = 16;
export const EVENT_DAY = 32;
export const EVENT_SEASON_END = 64;

/** A plot's crop and how far along it is: progress 0..days, moisture 0..100. */
function emptyPlot() {
  return { crop: null, progress: 0, moisture: MOISTURE_START, wateredToday: false };
}

export function seasonOfDay(day) {
  return SEASON_KEYS[Math.floor((day - 1) / DAYS_PER_SEASON) % SEASON_KEYS.length];
}

export function dayInSeason(day) {
  return ((day - 1) % DAYS_PER_SEASON) + 1;
}

export function cropInSeason(crop, season) {
  return crop.seasons.includes(season);
}

/** What one harvested crop sells for today: the season bonus when in season. */
export function sellPrice(crop, season) {
  return cropInSeason(crop, season) ? Math.round(crop.sell * (1 + SEASON_BONUS)) : crop.sell;
}

/** Growth stage 0..3 from progress: seed, sprout, growing, mature. */
export function growthStage(plot) {
  if (!plot.crop) return 0;
  const crop = CROP_BY_ID[plot.crop];
  if (plot.progress >= crop.days) return 3;
  if (plot.progress >= crop.days * 0.66) return 2;
  if (plot.progress > 0) return 1;
  return 0;
}

export function createWorld(random) {
  const state = {
    day: 1,
    coins: START_COINS,
    earned: 0,
    harvestedTotal: 0,
    plantedTotal: 0,
    selectedCrop: 'radish',
    tool: TOOL_PLANT,
    plots: Array.from({ length: PLOT_COUNT }, () => emptyPlot()),
    seeds: { ...START_SEEDS },
    harvest: Object.fromEntries(CROPS.map((crop) => [crop.id, 0])),
    weather: [],
    message: '',
    messageAt: 0,
    lastSummary: null,
    gameOver: false,
    rainToday: false,
  };
  // Deal the whole year's weather up front so the calendar can show it.
  for (let day = 1; day <= DAYS_PER_SEASON * SEASON_KEYS.length; day += 1) {
    state.weather.push(random.next() < RAIN_CHANCE ? 'rain' : 'sun');
  }
  state.rainToday = state.weather[0] === 'rain';

  function season() {
    return seasonOfDay(state.day);
  }

  function say(text) {
    state.message = text;
    state.messageAt = performance.now();
  }

  /** Plant the selected seed in an empty plot. */
  function plant(index) {
    const plot = state.plots[index];
    if (plot.crop) {
      say('Something is already growing there.');
      return EVENT_NONE;
    }
    if (state.seeds[state.selectedCrop] <= 0) {
      say(`No ${CROP_BY_ID[state.selectedCrop].name} seeds left — buy more in the shop (B).`);
      return EVENT_NONE;
    }
    plot.crop = state.selectedCrop;
    plot.progress = 0;
    state.seeds[state.selectedCrop] -= 1;
    state.plantedTotal += 1;
    say(`Planted ${CROP_BY_ID[state.selectedCrop].name}. Water it to help it grow.`);
    return EVENT_PLANTED;
  }

  /** Water a plot: soil to full moisture, and it counts as watered today. */
  function water(index) {
    const plot = state.plots[index];
    if (plot.moisture >= MOISTURE_WATERED && plot.wateredToday) {
      say('That soil is already soaked.');
      return EVENT_NONE;
    }
    plot.moisture = MOISTURE_WATERED;
    plot.wateredToday = true;
    return EVENT_WATERED;
  }

  /** Pick a mature crop into the harvest basket. */
  function harvest(index) {
    const plot = state.plots[index];
    if (!plot.crop) return EVENT_NONE;
    if (growthStage(plot) < 3) {
      say(`${CROP_BY_ID[plot.crop].name} is not ripe yet — ${CROP_BY_ID[plot.crop].name} needs ${CROP_BY_ID[plot.crop].days} watered days.`);
      return EVENT_NONE;
    }
    state.harvest[plot.crop] += 1;
    state.harvestedTotal += 1;
    say(`Harvested a ${CROP_BY_ID[plot.crop].name}! Sell it from the basket (S).`);
    state.plots[index] = { ...emptyPlot(), moisture: plot.moisture };
    return EVENT_HARVESTED;
  }

  /** Use the current tool on a plot: plant, water or harvest. */
  function useTool(index) {
    if (state.tool === TOOL_WATER) return water(index);
    if (state.tool === TOOL_HARVEST) return harvest(index);
    return plant(index);
  }

  /** Sell everything in the harvest basket at today's prices. */
  function sellAll() {
    let total = 0;
    let count = 0;
    for (const crop of CROPS) {
      const n = state.harvest[crop.id];
      if (n > 0) {
        total += n * sellPrice(crop, season());
        count += n;
        state.harvest[crop.id] = 0;
      }
    }
    if (count === 0) {
      say('Nothing to sell — harvest a ripe crop first.');
      return EVENT_NONE;
    }
    state.coins += total;
    state.earned += total;
    say(`Sold ${count} crop${count > 1 ? 's' : ''} for ${total} coins.`);
    return EVENT_SOLD;
  }

  /** Buy one seed of a crop from the shop, if the player can afford it. */
  function buySeed(cropId) {
    const crop = CROP_BY_ID[cropId];
    if (state.coins < crop.cost) {
      say(`Not enough coins for ${crop.name} seeds (${crop.cost} coins).`);
      return EVENT_NONE;
    }
    state.coins -= crop.cost;
    state.seeds[cropId] += 1;
    say(`Bought a ${crop.name} seed for ${crop.cost} coins.`);
    return EVENT_BOUGHT;
  }

  /** Sleep: crops grow overnight on wet soil, the soil dries, the day turns. */
  function endDay() {
    const todaySeason = season();
    const rain = state.weather[state.day - 1] === 'rain';
    let grew = 0;
    let matured = 0;
    for (const plot of state.plots) {
      if (!plot.crop) continue;
      const crop = CROP_BY_ID[plot.crop];
      const wet = plot.wateredToday || rain || plot.moisture > 0;
      const wasMature = growthStage(plot) === 3;
      if (wet && todaySeason !== 'winter') {
        plot.progress += cropInSeason(crop, todaySeason) ? 1 : 0.5;
        grew += 1;
      }
      if (!wasMature && growthStage(plot) === 3) matured += 1;
      plot.moisture = rain ? MOISTURE_WATERED : Math.max(0, plot.moisture - MOISTURE_DAILY_LOSS);
      plot.wateredToday = false;
    }
    state.day += 1;
    const lastDay = DAYS_PER_SEASON * SEASON_KEYS.length;
    if (state.day > lastDay) {
      state.gameOver = true;
      state.lastSummary = { grew, matured, rain, seasonEnd: true, final: true };
      return EVENT_DAY | EVENT_SEASON_END;
    }
    state.rainToday = state.weather[state.day - 1] === 'rain';
    if (state.rainToday) {
      for (const plot of state.plots) {
        plot.moisture = MOISTURE_WATERED;
        plot.wateredToday = true;
      }
    }
    const newSeason = season();
    state.lastSummary = {
      grew, matured, rain, seasonEnd: newSeason !== todaySeason, final: false, season: newSeason,
    };
    return EVENT_DAY | (newSeason !== todaySeason ? EVENT_SEASON_END : EVENT_NONE);
  }

  function reset() {
    const fresh = createWorld(random);
    Object.assign(state, fresh.state);
  }

  return { state, season, say, plant, water, harvest, useTool, sellAll, buySeed, endDay, reset };
}
