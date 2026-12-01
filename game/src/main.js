// Verdant Acres — boot and the one loop: input is read every frame, the
// renderer paints what is there, and clicks and keys drive the garden.
// Screens: title, play (with shop and night-summary overlays), game over.
//
// ?seed=N fixes the year's weather. ?shot=start|play|mid|end (with &seed=N)
// stages that scene instead of running the loop, paints it twice and sets
// window.__shotReady for a screenshot.
import { BEST_KEY, CROPS, CROP_BY_ID } from './config.js';
import { createRandom } from './random.js';
import {
  createWorld, EVENT_BOUGHT, EVENT_DAY, EVENT_HARVESTED, EVENT_NONE,
  EVENT_PLANTED, EVENT_SEASON_END, EVENT_SOLD, EVENT_WATERED,
  TOOL_HARVEST, TOOL_PLANT, TOOL_WATER,
} from './world.js';
import {
  ACTION_CONFIRM, ACTION_MUTE, ACTION_SELL, ACTION_SHOP, createInput,
} from './input.js';
import { createRenderer, hitTest, plotAt, SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE } from './render.js';
import { createAudio } from './audio.js';
import { stageShot } from './shots.js';

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const world = createWorld(createRandom(seed));
const renderer = createRenderer(canvas);
const audio = createAudio();

function readBest() {
  try {
    return Number.parseInt(window.localStorage.getItem(BEST_KEY) ?? '0', 10) || 0;
  } catch {
    return 0;
  }
}

function saveBest(value) {
  try {
    window.localStorage.setItem(BEST_KEY, String(value));
  } catch {
    // Storage can be off (private windows): the best score then lasts this visit only.
  }
}

function runShot(name) {
  const scene = stageShot(name, world);
  let painted = 0;
  function paint() {
    renderer.draw(world.state, {
      screen: scene.screen, best: scene.best, mouse: { x: 700, y: 380 },
      hoverPlot: 7, shopOpen: scene.shopOpen, summaryOpen: scene.summaryOpen,
    });
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paint);
}

function runGame() {
  const input = createInput(canvas);
  let screen = SCREEN_TITLE;
  let shopOpen = false;
  let summaryOpen = false;
  let best = readBest();
  // A handle for automated playtesting; the game never needs it to play.
  window.__verdant = world;

  function announce(message) {
    status.textContent = message;
  }

  function startGame() {
    world.reset();
    screen = SCREEN_PLAY;
    shopOpen = false;
    summaryOpen = false;
    audio.startMusic();
    announce('Playing. Plant seeds, water them, and sleep to grow overnight.');
  }

  function endYear() {
    screen = SCREEN_OVER;
    if (world.state.earned > best) {
      best = world.state.earned;
      saveBest(best);
    }
    announce(`The year is done. You earned ${world.state.earned} coins.`);
  }

  function playSound(events) {
    if (events & EVENT_PLANTED) audio.plant();
    else if (events & EVENT_WATERED) audio.water();
    else if (events & EVENT_HARVESTED) audio.harvest();
    else if (events & EVENT_SOLD) audio.coin();
    else if (events & EVENT_BOUGHT) audio.coin();
    else if (events & EVENT_DAY) audio.sleep();
    else if (events === EVENT_NONE) audio.error();
  }

  function sleep() {
    const events = world.endDay();
    playSound(events);
    if (world.state.gameOver) {
      endYear();
      return;
    }
    summaryOpen = true;
    if (events & EVENT_SEASON_END) announce(`A new season begins: ${world.state.lastSummary.season}.`);
    else announce(`Day ${world.state.day}. ${world.state.lastSummary.grew} crops grew overnight.`);
  }

  function handleClick() {
    const click = input.takeClick();
    if (!click) return;
    audio.unlock();
    if (screen === SCREEN_TITLE) {
      startGame();
      return;
    }
    if (screen === SCREEN_OVER) {
      startGame();
      return;
    }
    if (summaryOpen) {
      summaryOpen = false;
      return;
    }
    const hit = hitTest(click.x, click.y, world.state, shopOpen);
    if (hit.kind === 'plot') {
      const events = world.useTool(hit.index);
      playSound(events);
    } else if (hit.kind === 'seed') {
      world.state.selectedCrop = hit.id;
      world.state.tool = TOOL_PLANT;
      world.say(`${CROP_BY_ID[hit.id].name} seeds picked — click a bed to plant.`);
    } else if (hit.kind === 'tool') {
      world.state.tool = hit.id;
    } else if (hit.kind === 'sleep') {
      sleep();
    } else if (hit.kind === 'sell') {
      playSound(world.sellAll());
    } else if (hit.kind === 'shop') {
      shopOpen = true;
    } else if (hit.kind === 'shopBuy') {
      playSound(world.buySeed(hit.id));
    } else if (hit.kind === 'close') {
      shopOpen = false;
    }
  }

  function handleKeys() {
    const actions = input.takeActions();
    if (actions & ACTION_MUTE) {
      const muted = audio.toggleMute();
      world.say(muted ? 'Sound off.' : 'Sound on.');
    }
    if (screen === SCREEN_TITLE || screen === SCREEN_OVER) {
      if (actions & ACTION_CONFIRM) {
        audio.unlock();
        startGame();
      }
      return;
    }
    if (summaryOpen) {
      if (actions & ACTION_CONFIRM) summaryOpen = false;
      return;
    }
    if (actions & ACTION_CONFIRM) {
      audio.unlock();
      sleep();
      return;
    }
    if (actions & ACTION_SELL) playSound(world.sellAll());
    if (actions & ACTION_SHOP) shopOpen = !shopOpen;
    if (shopOpen) return;
    const taps = input.takeTaps();
    for (const crop of CROPS) {
      if (taps.has(crop.key)) {
        world.state.selectedCrop = crop.id;
        world.state.tool = TOOL_PLANT;
      }
    }
    if (taps.has('q')) world.state.tool = TOOL_PLANT;
    if (taps.has('w')) world.state.tool = TOOL_WATER;
    if (taps.has('e')) world.state.tool = TOOL_HARVEST;
  }

  function frame() {
    requestAnimationFrame(frame);
    handleKeys();
    handleClick();
    const hover = screen === SCREEN_PLAY && !shopOpen && !summaryOpen
      ? plotAt(input.mouse.x, input.mouse.y) : -1;
    renderer.draw(world.state, {
      screen, best, mouse: input.mouse, hoverPlot: hover, shopOpen, summaryOpen,
    });
  }

  announce('Verdant Acres. Press Space or click to start.');
  requestAnimationFrame(frame);
}

if (shot) runShot(shot);
else runGame();
