// The staged scenes behind ?shot=start|play|mid|end. Each one plays the real
// rules forward from a fresh world — planting, watering and sleeping through
// real days — so the frame is what a genuine game looks like at that point,
// and the same seed always gives the same frame.
import { CROPS } from './config.js';
import { EVENT_DAY, TOOL_HARVEST, TOOL_PLANT, TOOL_WATER } from './world.js';
import { SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE } from './render.js';

/** Plant a pattern of crops and water them, the way a player would. */
function tendGarden(world, plan) {
  const state = world.state;
  // Staged scenes are not bound by the opening seed pouch.
  state.seeds = { radish: 20, lettuce: 20, carrot: 20, sunflower: 20, pumpkin: 20 };
  for (const [index, cropId] of plan) {
    state.selectedCrop = cropId;
    state.tool = TOOL_PLANT;
    world.plant(index);
    state.tool = TOOL_WATER;
    world.water(index);
  }
  state.tool = TOOL_WATER;
}

/** Sleep through `days` days, watering everything wet each morning. */
function sleepDays(world, days) {
  for (let day = 0; day < days; day += 1) {
    for (let index = 0; index < world.state.plots.length; index += 1) {
      const plot = world.state.plots[index];
      if (plot.crop) world.water(index);
    }
    world.endDay();
    if (world.state.gameOver) break;
  }
}

/**
 * Set `world` to the named scene and return the screen to draw and whether
 * the shop or the night summary should be open over it.
 */
export function stageShot(name, world) {
  world.reset();
  if (name === 'start') {
    // A title screen over a garden already in full leaf.
    tendGarden(world, [
      [0, 'radish'], [1, 'radish'], [2, 'lettuce'], [3, 'carrot'], [4, 'sunflower'], [5, 'pumpkin'],
      [6, 'lettuce'], [7, 'carrot'], [8, 'carrot'], [9, 'radish'], [10, 'sunflower'], [11, 'lettuce'],
    ]);
    sleepDays(world, 2);
    world.state.tool = TOOL_WATER;
    world.state.seeds = { radish: 3, lettuce: 2, carrot: 2, sunflower: 1, pumpkin: 1 };
    world.state.message = '';
    world.state.messageAt = 0;
    return { screen: SCREEN_TITLE, shopOpen: false, summaryOpen: false, best: 0 };
  }
  if (name === 'mid') {
    // A later day in summer: sunflowers and carrots mid-growth, a few ripe.
    tendGarden(world, [
      [0, 'radish'], [1, 'lettuce'], [2, 'carrot'], [3, 'sunflower'], [4, 'pumpkin'], [5, 'radish'],
      [6, 'carrot'], [7, 'sunflower'], [8, 'lettuce'], [9, 'pumpkin'], [10, 'carrot'], [11, 'sunflower'],
      [12, 'radish'], [13, 'lettuce'], [14, 'carrot'], [15, 'sunflower'],
    ]);
    sleepDays(world, 8);
    world.state.tool = TOOL_WATER;
    world.state.selectedCrop = 'sunflower';
    world.state.coins = 87;
    world.state.seeds = { radish: 3, lettuce: 2, carrot: 4, sunflower: 2, pumpkin: 1 };
    world.state.message = '';
    world.state.messageAt = 0;
    world.state.harvest = { radish: 3, lettuce: 2, carrot: 1, sunflower: 0, pumpkin: 0 };
    return { screen: SCREEN_PLAY, shopOpen: false, summaryOpen: false, best: 142 };
  }
  if (name === 'end') {
    // The last night of the year: a full basket, a big haul, the final grade.
    tendGarden(world, [
      [0, 'pumpkin'], [1, 'sunflower'], [2, 'carrot'], [3, 'lettuce'], [4, 'radish'], [5, 'pumpkin'],
      [6, 'sunflower'], [7, 'carrot'], [8, 'carrot'], [9, 'lettuce'], [10, 'radish'], [11, 'sunflower'],
    ]);
    sleepDays(world, 28);
    world.state.coins = 214;
    world.state.earned = 486;
    world.state.harvestedTotal = 41;
    world.state.plantedTotal = 52;
    world.state.seeds = { radish: 2, lettuce: 1, carrot: 3, sunflower: 0, pumpkin: 0 };
    world.state.message = '';
    world.state.messageAt = 0;
    return { screen: SCREEN_OVER, shopOpen: false, summaryOpen: false, best: 486 };
  }
  // 'play': the cover — spring, day 4, beds at every stage, can in hand.
  tendGarden(world, [
    [0, 'radish'], [1, 'radish'], [2, 'lettuce'], [3, 'carrot'], [4, 'sunflower'], [5, 'pumpkin'],
    [6, 'lettuce'], [7, 'carrot'], [8, 'radish'], [9, 'sunflower'], [10, 'carrot'], [11, 'lettuce'],
    [12, 'pumpkin'], [13, 'carrot'], [14, 'radish'],
  ]);
  sleepDays(world, 1);
  // A second sowing the next morning, so the beds hold seeds, sprouts,
  // growing plants and ripe crops all at once.
  tendGarden(world, [
    [15, 'lettuce'], [16, 'radish'], [18, 'carrot'], [19, 'sunflower'], [20, 'pumpkin'],
    [21, 'lettuce'], [22, 'radish'], [23, 'carrot'],
  ]);
  sleepDays(world, 2);
  // One seed sown just now, still in the soil, for the earliest stage.
  world.state.selectedCrop = 'lettuce';
  world.state.tool = TOOL_PLANT;
  world.plant(17);
  world.state.tool = TOOL_WATER;
  world.state.selectedCrop = 'carrot';
  world.state.harvest = { radish: 2, lettuce: 1, carrot: 0, sunflower: 0, pumpkin: 0 };
  world.state.coins = 41;
  world.state.seeds = { radish: 4, lettuce: 3, carrot: 2, sunflower: 1, pumpkin: 1 };
  world.state.message = '';
  world.state.messageAt = 0;
  return { screen: SCREEN_PLAY, shopOpen: false, summaryOpen: false, best: 96 };
}
