// Every tuning number, crop, season and colour in one place. The garden is a fixed
// 1280x720 logical area; the renderer scales it to the window, so no rule below
// depends on the screen size.

export const FIELD = { width: 1280, height: 720 };

/** The simulation's fixed step, in seconds: 60 updates a second whatever the display's rate. */
export const STEP = 1 / 60;

/** Seconds of real time in one garden day before it ends on its own. */
export const DAY_LENGTH = 40;

/** Days in each season, and the seasons in order. */
export const SEASON_DAYS = 8;
export const SEASONS = ['Spring', 'Summer', 'Autumn'];
export const TOTAL_DAYS = SEASON_DAYS * SEASONS.length;

/** The garden bed: 6 columns by 4 rows of plots. */
export const PLOTS = { cols: 6, rows: 4, x: 40, y: 108, cell: 112, gap: 10, rowH: 96 };

/** Tools the player can hold. Seeds are tools 1-4; water, hoe and harvest are the rest. */
export const TOOLS = { RADISH: 'radish', CARROT: 'carrot', TOMATO: 'tomato', PUMPKIN: 'pumpkin', WATER: 'water', HOE: 'hoe', HARVEST: 'harvest' };

/**
 * The four crops. cost is coins for 5 seeds when buying; growDays is how many watered
 * days a crop needs out of season; sell is the coins one harvest pays; fav is the
 * season that grows it half again as fast.
 */
export const CROPS = {
  radish: { name: 'Radish', cost: 2, growDays: 2, sell: 6, fav: 0, sprout: '#e86a6a', leaf: '#5da83c', ripe: '#d9382b', key: '1' },
  carrot: { name: 'Carrot', cost: 4, growDays: 3, sell: 12, fav: 1, sprout: '#f08a24', leaf: '#4e9b34', ripe: '#ef7d1a', key: '2' },
  tomato: { name: 'Tomato', cost: 7, growDays: 4, sell: 22, fav: 1, sprout: '#e5534b', leaf: '#3f8f3a', ripe: '#d92b1f', key: '3' },
  pumpkin: { name: 'Pumpkin', cost: 12, growDays: 6, sell: 45, fav: 2, sprout: '#e8821e', leaf: '#2f7d32', ripe: '#e8821e', key: '4' },
};
export const CROP_ORDER = ['radish', 'carrot', 'tomato', 'pumpkin'];

/** Water: what one watering adds, what a day drinks, and the level a crop needs to grow. */
export const WATER = { perWater: 55, perDay: 30, need: 25 };

/** How many dry days in a row before a crop wilts and must be cleared. */
export const WILT_DAYS = 2;

/** Daily chance a pest lands on a planted plot, and a weed sprouts on an empty one. */
export const PEST_CHANCE = 0.25;
export const WEED_CHANCE = 0.2;
export const MAX_PESTS = 3;

/** Starting purse and seed pouch. */
export const START = { coins: 20, seeds: { radish: 6, carrot: 4, tomato: 2, pumpkin: 1 } };

/** Seeds bought at a time, and the bulk price (five for the price of four). */
export const BUY_COUNT = 5;

export const PALETTE = {
  sky: '#bfe3ee',
  grass: '#8fce62',
  grassDark: '#6db84e',
  soilDry: '#a67c52',
  soilWet: '#6b4423',
  soilEdge: '#7a5230',
  wood: '#a07850',
  woodDark: '#7d5a38',
  panel: '#fff8e7',
  panelEdge: '#d9c49a',
  text: '#4a3220',
  muted: '#8a6d4b',
  accent: '#3f8f3a',
  gold: '#f2c94c',
  water: '#4fc3f7',
  pest: '#7ac74f',
  weed: '#2f7d32',
  danger: '#d9382b',
  overlay: 'rgba(40, 28, 12, 0.55)',
};

export const FONT = 'system-ui, -apple-system, "Segoe UI", sans-serif';

/** Where the best season is kept between visits (this browser only). */
export const BEST_KEY = 'sunroot-garden.best';
