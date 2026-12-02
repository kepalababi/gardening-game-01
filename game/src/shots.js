// The screenshot scenes behind ?shot=start|play|harvest|end. Each one plays the
// real rules forward from a fresh world for a fixed number of days, steered by a
// simple autopilot (harvest what is ripe, clear pests and weeds, plant the empty
// beds, water what is thirsty), so every frame is what a real game looks like
// and the same seed always gives the same frame.

import { CROP_ORDER, CROPS, PLOTS, TOOLS } from './config.js';
import { EVENT_PLANT } from './world.js';
import { SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE } from './render.js';

function plotPos(index) {
  return { col: index % PLOTS.cols, row: (index / PLOTS.cols) | 0 };
}

/** One full day of sensible gardening: harvest, clear, plant, water, end the day. */
function autoDay(world, harvestToo = true) {
  const s = world.state;
  for (let i = 0; i < s.plots.length; i += 1) {
    const plot = s.plots[i];
    const { col, row } = plotPos(i);
    if (harvestToo && world.isMature(plot)) {
      world.useTool(TOOLS.HARVEST, col, row);
      continue;
    }
    if (plot.pest || plot.weed || (plot.crop && plot.crop.wilted)) {
      world.useTool(TOOLS.HOE, col, row);
    }
    if (!plot.crop && !plot.weed) {
      const type = CROP_ORDER[(i + s.day) % CROP_ORDER.length];
      if (s.seeds[type] === 0 && s.coins >= CROPS[type].cost * 4) world.buySeeds(type);
      world.useTool(type, col, row);
    }
  }
  for (let i = 0; i < s.plots.length; i += 1) {
    const plot = s.plots[i];
    if (plot.crop && plot.moisture < 80) {
      const { col, row } = plotPos(i);
      world.useTool(TOOLS.WATER, col, row);
    }
  }
  return world.endDayNow();
}

/** A day part-played: a couple of harvests, a couple of plantings, watering done. */
function partialDay(world) {
  const s = world.state;
  let harvested = 0;
  for (let i = 0; i < s.plots.length && harvested < 2; i += 1) {
    if (world.isMature(s.plots[i])) {
      const { col, row } = plotPos(i);
      world.useTool(TOOLS.HARVEST, col, row);
      harvested += 1;
    }
  }
  let planted = 0;
  for (let i = 0; i < s.plots.length && planted < 2; i += 1) {
    const plot = s.plots[i];
    if (!plot.crop && !plot.weed) {
      const type = CROP_ORDER[(i + s.day) % CROP_ORDER.length];
      if (s.seeds[type] === 0 && s.coins >= CROPS[type].cost * 4) world.buySeeds(type);
      const { col, row } = plotPos(i);
      if (world.useTool(type, col, row) & EVENT_PLANT) planted += 1;
    }
  }
  for (let i = 0; i < s.plots.length; i += 1) {
    const plot = s.plots[i];
    if (plot.crop && plot.moisture < 60) {
      const { col, row } = plotPos(i);
      world.useTool(TOOLS.WATER, col, row);
    }
  }
  const pestPlot = s.plots.find((p) => p.crop && !p.pest);
  if (pestPlot) pestPlot.pest = true;
  const weedPlot = s.plots.find((p) => !p.crop && !p.weed);
  if (weedPlot) weedPlot.weed = true;
  s.dayTime = 20;
  s.tool = TOOLS.WATER;
}

/**
 * Set `world` to the named scene (start, play, harvest or end; any other name is
 * start) and return the screen to draw over it and the best score to show.
 */
export function stageShot(name, world) {
  world.reset();
  if (name === 'play') {
    for (let d = 0; d < 9; d += 1) autoDay(world);
    partialDay(world);
    return { screen: SCREEN_PLAY, best: 0 };
  }
  if (name === 'harvest') {
    for (let d = 0; d < 10; d += 1) autoDay(world);
    for (let d = 0; d < 3; d += 1) autoDay(world, false);
    const s = world.state;
    let harvested = 0;
    for (let i = 0; i < s.plots.length && harvested < 2; i += 1) {
      if (world.isMature(s.plots[i])) {
        const { col, row } = plotPos(i);
        world.useTool(TOOLS.HARVEST, col, row);
        harvested += 1;
      }
    }
    s.tool = TOOLS.HARVEST;
    s.dayTime = 12;
    return { screen: SCREEN_PLAY, best: 0 };
  }
  if (name === 'end') {
    for (let d = 0; d < 24; d += 1) autoDay(world);
    return { screen: SCREEN_OVER, best: 0 };
  }
  for (let d = 0; d < 4; d += 1) autoDay(world);
  world.state.tool = TOOLS.WATER;
  return { screen: SCREEN_TITLE, best: 0 };
}
