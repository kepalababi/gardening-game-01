// Boot and the one loop: input is read every frame, the world advances in fixed
// 1/60 s steps (several in a slow frame, none in a fast one), and the renderer
// paints what is there. The game moves between four screens: title, play, paused
// and season complete. Clicks land on beds, seed rows, buy buttons, tool buttons
// and the End Day button; the water tool also paints while the pointer is held.
//
// ?seed=N fixes the garden's luck. ?shot=start|play|harvest|end (with &seed=N)
// stages that scene instead of running the loop, paints it twice and sets
// window.__shotReady for a screenshot.

import { BEST_KEY, CROP_ORDER, CROPS, FIELD, STEP, TOOLS } from './config.js';
import { createRandom } from './random.js';
import { createAudio } from './audio.js';
import { createWorld, EVENT_BUY, EVENT_CLEAR, EVENT_DAY, EVENT_ERROR, EVENT_HARVEST, EVENT_OVER, EVENT_PLANT, EVENT_WATER } from './world.js';
import { ACTION_CONFIRM, ACTION_END_DAY, ACTION_PAUSE, ACTION_TOOL_CARROT, ACTION_TOOL_HARVEST, ACTION_TOOL_HOE, ACTION_TOOL_PUMPKIN, ACTION_TOOL_RADISH, ACTION_TOOL_TOMATO, ACTION_TOOL_WATER, createInput } from './input.js';
import { LAYOUT, SCREEN_OVER, SCREEN_PAUSED, SCREEN_PLAY, SCREEN_TITLE, createRenderer } from './render.js';
import { stageShot } from './shots.js';

/** The longest frame the loop catches up on; a longer stall (a hidden tab) is dropped, not replayed. */
const MAX_FRAME = 0.25;

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const ctx = canvas.getContext('2d');
const world = createWorld(createRandom(seed));
const renderer = createRenderer(canvas);
const audio = createAudio();

let view = { scale: 1, ox: 0, oy: 0 };

function fit() {
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  const w = window.innerWidth;
  const h = window.innerHeight;
  if (canvas.width !== Math.round(w * dpr) || canvas.height !== Math.round(h * dpr)) {
    canvas.width = Math.round(w * dpr);
    canvas.height = Math.round(h * dpr);
    canvas.style.width = `${w}px`;
    canvas.style.height = `${h}px`;
  }
  const scale = Math.min(w / FIELD.width, h / FIELD.height);
  view = { scale, ox: (w - FIELD.width * scale) / 2, oy: (h - FIELD.height * scale) / 2, dpr };
}

function toLogical(p) {
  return { x: (p.x - view.ox) / view.scale, y: (p.y - view.oy) / view.scale, down: p.down };
}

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

function inside(p, r) {
  return p.x >= r.x && p.x <= r.x + r.w && p.y >= r.y && p.y <= r.y + r.h;
}

function runShot(name) {
  fit();
  const scene = stageShot(name, world);
  let painted = 0;
  function paint() {
    ctx.setTransform(view.scale * view.dpr, 0, 0, view.scale * view.dpr, view.ox * view.dpr, view.oy * view.dpr);
    renderer.draw(world, scene.screen, scene.best, null, 1.0, null);
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paint);
}

function runGame() {
  const input = createInput(canvas);
  let screen = SCREEN_TITLE;
  let best = readBest();
  let accumulator = 0;
  let last = performance.now();
  let time = 0;
  let toast = null;
  let toastUntil = 0;
  let lastWaterPlot = -1;
  let lastWaterAt = 0;

  // The title screen shows a garden already growing, staged from this session's seed.
  stageShot('start', world);

  function say(message) {
    toast = message;
    toastUntil = time + 3;
    status.textContent = message;
  }

  function startGame() {
    world.reset();
    accumulator = 0;
    screen = SCREEN_PLAY;
    say('Plant seeds, water the beds, harvest when ripe.');
  }

  function endGame() {
    screen = SCREEN_OVER;
    if (world.state.earned > best) {
      best = world.state.earned;
      saveBest(best);
    }
    audio.seasonEnd();
    say(`Season complete — ${world.state.earned} coins earned.`);
  }

  function endDay(events) {
    if (events & EVENT_OVER) {
      endGame();
      return;
    }
    if (events & EVENT_DAY) {
      audio.dayEnd();
      say(`Day ${world.state.day} — the garden grew.`);
    }
  }

  function playSound(events) {
    if (events & EVENT_PLANT) audio.plant();
    if (events & EVENT_WATER) audio.water();
    if (events & EVENT_HARVEST) {
      audio.harvest();
      audio.coin();
    }
    if (events & EVENT_CLEAR) audio.clear();
    if (events & EVENT_BUY) audio.coin();
    if (events & EVENT_ERROR) audio.error();
  }

  function describeAction(events) {
    const a = world.state.lastAction;
    if (!a) return;
    if (events & EVENT_HARVEST) say(`Harvested ${CROPS[a.type].name} — +${a.coins} coins!`);
    else if (events & EVENT_PLANT) say(`Planted ${CROPS[a.type].name}. Water it!`);
    else if (events & EVENT_BUY) say(`Bought 5 ${CROPS[a.type].name} seeds for ${a.coins} coins.`);
    else if (events & EVENT_CLEAR) say(a.type === 'pest' ? 'Squashed a pest!' : a.type === 'weed' ? 'Pulled a weed.' : 'Cleared a wilted crop.');
    else if (events & EVENT_ERROR) say('Nothing to do there — buy seeds first, or pick another tool.');
  }

  function applyTool(col, row) {
    const events = world.useTool(world.state.tool, col, row);
    playSound(events);
    describeAction(events);
    return events;
  }

  function handleClick(p) {
    const s = world.state;
    if (inside(p, LAYOUT.endDay)) {
      endDay(world.endDayNow());
      return;
    }
    for (let i = 0; i < CROP_ORDER.length; i += 1) {
      if (inside(p, LAYOUT.buyButtons[i])) {
        const events = world.buySeeds(CROP_ORDER[i]);
        playSound(events);
        describeAction(events);
        return;
      }
      if (inside(p, LAYOUT.seedRows[i])) {
        s.tool = CROP_ORDER[i];
        say(`${CROPS[CROP_ORDER[i]].name} seeds in hand — click an empty bed.`);
        return;
      }
    }
    for (const [tool, box] of Object.entries(LAYOUT.tools)) {
      if (inside(p, box)) {
        s.tool = tool;
        say(tool === TOOLS.WATER ? 'Watering can in hand — click or drag over the beds.' : tool === TOOLS.HOE ? 'Hoe in hand — click pests, weeds and wilted crops.' : 'Harvest in hand — click a ripe crop.');
        return;
      }
    }
    const plot = world.plotAt(p.x, p.y);
    if (plot) applyTool(plot.col, plot.row);
  }

  function handleActions() {
    const actions = input.takeActions();
    if (actions & ACTION_CONFIRM && (screen === SCREEN_TITLE || screen === SCREEN_OVER)) {
      startGame();
      return;
    }
    if (actions & ACTION_PAUSE && screen === SCREEN_PLAY) {
      screen = SCREEN_PAUSED;
      say('Paused.');
      return;
    }
    if (actions & (ACTION_PAUSE | ACTION_CONFIRM) && screen === SCREEN_PAUSED) {
      screen = SCREEN_PLAY;
      say('Back to the garden.');
      return;
    }
    if (screen !== SCREEN_PLAY) return;
    if (actions & ACTION_END_DAY) {
      endDay(world.endDayNow());
      return;
    }
    const toolPick = [
      [ACTION_TOOL_RADISH, TOOLS.RADISH],
      [ACTION_TOOL_CARROT, TOOLS.CARROT],
      [ACTION_TOOL_TOMATO, TOOLS.TOMATO],
      [ACTION_TOOL_PUMPKIN, TOOLS.PUMPKIN],
      [ACTION_TOOL_WATER, TOOLS.WATER],
      [ACTION_TOOL_HOE, TOOLS.HOE],
      [ACTION_TOOL_HARVEST, TOOLS.HARVEST],
    ];
    for (const [flag, tool] of toolPick) {
      if (actions & flag) {
        world.state.tool = tool;
        say(tool === TOOLS.WATER ? 'Watering can in hand.' : CROP_ORDER.includes(tool) ? `${CROPS[tool].name} seeds in hand.` : tool === TOOLS.HOE ? 'Hoe in hand.' : 'Harvest in hand.');
      }
    }
  }

  function step() {
    if (screen === SCREEN_TITLE) return;
    const events = world.step(STEP);
    if (events & (EVENT_DAY | EVENT_OVER)) endDay(events);
  }

  function frame(now) {
    requestAnimationFrame(frame);
    const dt = Math.min((now - last) / 1000, MAX_FRAME);
    last = now;
    time += dt;
    fit();
    handleActions();
    for (const click of input.takeClicks()) {
      audio.unlock();
      const p = toLogical(click);
      if (screen === SCREEN_TITLE || screen === SCREEN_OVER) {
        startGame();
      } else if (screen === SCREEN_PAUSED) {
        screen = SCREEN_PLAY;
      } else {
        handleClick(p);
      }
    }
    if (screen === SCREEN_PLAY) {
      const pointer = toLogical(input.pointer());
      if (pointer.down && world.state.tool === TOOLS.WATER && time - lastWaterAt > 0.15) {
        const plot = world.plotAt(pointer.x, pointer.y);
        if (plot && plot.index !== lastWaterPlot) {
          lastWaterPlot = plot.index;
          lastWaterAt = time;
          applyTool(plot.col, plot.row);
        }
      }
      while (accumulator >= STEP && screen === SCREEN_PLAY) {
        step();
        accumulator -= STEP;
      }
      accumulator += dt;
    } else {
      accumulator = 0;
    }
    const message = toast && time < toastUntil ? toast : null;
    ctx.setTransform(view.scale * view.dpr, 0, 0, view.scale * view.dpr, view.ox * view.dpr, view.oy * view.dpr);
    renderer.draw(world, screen, best, screen === SCREEN_PLAY ? toLogical(input.pointer()) : null, time, message);
  }

  // Leaving the tab pauses a running game rather than letting the day run out unseen.
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && screen === SCREEN_PLAY) {
      screen = SCREEN_PAUSED;
      say('Paused.');
    }
  });

  window.addEventListener('keydown', (event) => {
    if (event.code === 'KeyR' && screen === SCREEN_OVER) startGame();
  });

  status.textContent = 'Sunroot Garden. Press Space or click to start.';
  fit();
  requestAnimationFrame(frame);
}

if (shot) runShot(shot);
else runGame();
