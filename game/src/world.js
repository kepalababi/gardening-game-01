// The garden itself: beds, crops, water, pests, weeds, coins and days. Pure logic —
// no DOM, no canvas — so the rules can be tested headlessly and the screenshot
// scenes can be staged through the same calls a player makes.

import { BUY_COUNT, CROP_ORDER, CROPS, DAY_LENGTH, MAX_PESTS, PEST_CHANCE, PLOTS, SEASON_DAYS, SEASONS, START, TOTAL_DAYS, TOOLS, WATER, WEED_CHANCE, WILT_DAYS } from './config.js';

export const EVENT_PLANT = 1;
export const EVENT_WATER = 2;
export const EVENT_HARVEST = 4;
export const EVENT_CLEAR = 8;
export const EVENT_DAY = 16;
export const EVENT_OVER = 32;
export const EVENT_ERROR = 64;
export const EVENT_BUY = 128;

const PLOT_COUNT = PLOTS.cols * PLOTS.rows;

function emptyPlot() {
  return { crop: null, moisture: 0, pest: false, weed: false };
}

export function createWorld(random) {
  const state = {
    day: 1,
    dayTime: 0,
    coins: START.coins,
    earned: 0,
    harvested: 0,
    seeds: { ...START.seeds },
    harvest: { radish: 0, carrot: 0, tomato: 0, pumpkin: 0 },
    plots: [],
    tool: TOOLS.WATER,
    over: false,
    lastAction: null,
  };
  for (let i = 0; i < PLOT_COUNT; i += 1) state.plots.push(emptyPlot());

  function seasonIndex() {
    return Math.min(SEASONS.length - 1, Math.floor((state.day - 1) / SEASON_DAYS));
  }

  function seasonDay() {
    return ((state.day - 1) % SEASON_DAYS) + 1;
  }

  function growthRate(type) {
    const crop = CROPS[type];
    const favoured = crop.fav === seasonIndex();
    return (100 / crop.growDays) * (favoured ? 1.5 : 0.8);
  }

  function harvestPlot(plot) {
    const type = plot.crop.type;
    const price = CROPS[type].sell;
    plot.crop = null;
    state.coins += price;
    state.earned += price;
    state.harvested += 1;
    state.harvest[type] += 1;
    state.lastAction = { kind: 'harvest', type, coins: price };
    return EVENT_HARVEST;
  }

  function endDay() {
    for (const plot of state.plots) {
      if (plot.crop && !plot.crop.wilted) {
        if (plot.moisture >= WATER.need) {
          if (!plot.pest) plot.crop.growth = Math.min(100, plot.crop.growth + growthRate(plot.crop.type));
          plot.crop.dryDays = 0;
        } else {
          plot.crop.dryDays += 1;
          if (plot.crop.dryDays >= WILT_DAYS) plot.crop.wilted = true;
        }
      }
      plot.moisture = Math.max(0, plot.moisture - WATER.perDay);
    }
    const planted = state.plots.filter((p) => p.crop && !p.pest);
    const pests = state.plots.filter((p) => p.pest).length;
    if (planted.length > 0 && pests < MAX_PESTS && random() < PEST_CHANCE) {
      planted[Math.floor(random() * planted.length)].pest = true;
    }
    const empty = state.plots.filter((p) => !p.crop && !p.weed);
    if (empty.length > 0 && random() < WEED_CHANCE) {
      empty[Math.floor(random() * empty.length)].weed = true;
    }
    state.day += 1;
    if (state.day > TOTAL_DAYS) {
      state.over = true;
      return EVENT_DAY | EVENT_OVER;
    }
    return EVENT_DAY;
  }

  return {
    state,

    reset() {
      state.day = 1;
      state.dayTime = 0;
      state.coins = START.coins;
      state.earned = 0;
      state.harvested = 0;
      state.seeds = { ...START.seeds };
      state.harvest = { radish: 0, carrot: 0, tomato: 0, pumpkin: 0 };
      state.plots = [];
      for (let i = 0; i < PLOT_COUNT; i += 1) state.plots.push(emptyPlot());
      state.tool = TOOLS.WATER;
      state.over = false;
      state.lastAction = null;
    },

    seasonIndex,
    seasonDay,

    /** The plot at logical coordinates, or null when the point is not on a bed. */
    plotAt(x, y) {
      const col = Math.floor((x - PLOTS.x + PLOTS.gap / 2) / (PLOTS.cell + PLOTS.gap));
      const row = Math.floor((y - PLOTS.y + PLOTS.gap / 2) / (PLOTS.rowH + PLOTS.gap));
      if (col < 0 || col >= PLOTS.cols || row < 0 || row >= PLOTS.rows) return null;
      const px = PLOTS.x + col * (PLOTS.cell + PLOTS.gap);
      const py = PLOTS.y + row * (PLOTS.rowH + PLOTS.gap);
      if (x < px || x > px + PLOTS.cell || y < py || y > py + PLOTS.rowH) return null;
      return { col, row, index: row * PLOTS.cols + col };
    },

    /** A plot's rectangle in logical coordinates, for drawing and hit-testing. */
    plotRect(col, row) {
      return {
        x: PLOTS.x + col * (PLOTS.cell + PLOTS.gap),
        y: PLOTS.y + row * (PLOTS.rowH + PLOTS.gap),
        w: PLOTS.cell,
        h: PLOTS.rowH,
      };
    },

    /** Growth stage 0-3 (sprout, young, growing, mature), or -1 when nothing grows. */
    stageOf(plot) {
      if (!plot.crop) return -1;
      if (plot.crop.wilted) return 4;
      if (plot.crop.growth >= 100) return 3;
      if (plot.crop.growth >= 55) return 2;
      if (plot.crop.growth >= 25) return 1;
      return 0;
    },

    isMature(plot) {
      return Boolean(plot.crop && !plot.crop.wilted && plot.crop.growth >= 100);
    },

    /**
     * Use the current tool on a plot. A mature crop is harvested by any tool but
     * the hoe, which clears pests, weeds and wilted crops instead.
     */
    useTool(tool, col, row) {
      const plot = state.plots[row * PLOTS.cols + col];
      if (!plot) return 0;
      state.lastAction = null;
      if (this.isMature(plot) && tool !== TOOLS.HOE) return harvestPlot(plot);
      if (tool === TOOLS.HOE) {
        if (plot.pest) {
          plot.pest = false;
          state.lastAction = { kind: 'clear', type: 'pest' };
          return EVENT_CLEAR;
        }
        if (plot.weed) {
          plot.weed = false;
          state.lastAction = { kind: 'clear', type: 'weed' };
          return EVENT_CLEAR;
        }
        if (plot.crop && plot.crop.wilted) {
          plot.crop = null;
          state.lastAction = { kind: 'clear', type: 'wilted' };
          return EVENT_CLEAR;
        }
        return 0;
      }
      if (tool === TOOLS.WATER) {
        plot.moisture = Math.min(100, plot.moisture + WATER.perWater);
        state.lastAction = { kind: 'water' };
        return EVENT_WATER;
      }
      if (CROP_ORDER.includes(tool)) {
        if (plot.crop || plot.weed) return EVENT_ERROR;
        if (state.seeds[tool] <= 0) return EVENT_ERROR;
        state.seeds[tool] -= 1;
        plot.crop = { type: tool, growth: 0, dryDays: 0, wilted: false };
        state.lastAction = { kind: 'plant', type: tool };
        return EVENT_PLANT;
      }
      return 0;
    },

    /** Buy five seeds of a crop for the price of four. */
    buySeeds(type) {
      const price = CROPS[type].cost * (BUY_COUNT - 1);
      if (state.coins < price) return EVENT_ERROR;
      state.coins -= price;
      state.seeds[type] += BUY_COUNT;
      state.lastAction = { kind: 'buy', type, coins: price };
      return EVENT_BUY;
    },

    /** Advance the day timer; ends the day (and maybe the season) when it runs out. */
    step(dt) {
      if (state.over) return 0;
      state.dayTime += dt;
      if (state.dayTime >= DAY_LENGTH) {
        state.dayTime = 0;
        return endDay();
      }
      return 0;
    },

    /** End the day now, whatever the timer says. */
    endDayNow() {
      if (state.over) return 0;
      state.dayTime = 0;
      return endDay();
    },
  };
}
