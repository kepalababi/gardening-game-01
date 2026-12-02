// Everything the player sees: the garden beds, the crops at every stage, the
// gardener with his watering can, the seed and harvest inventories, the season
// calendar, and the title, pause and season-end screens. One file, one job:
// turn a world state into a picture. The layout rectangles are exported so the
// loop can hit-test clicks against the same boxes it draws.

import { CROP_ORDER, CROPS, DAY_LENGTH, FIELD, FONT, PALETTE, PLOTS, SEASON_DAYS, SEASONS, TOOLS, TOTAL_DAYS } from './config.js';

export const SCREEN_TITLE = 0;
export const SCREEN_PLAY = 1;
export const SCREEN_PAUSED = 2;
export const SCREEN_OVER = 3;

/** Clickable boxes, in logical coordinates: the loop hit-tests against these. */
export const LAYOUT = {
  endDay: { x: 1090, y: 10, w: 166, h: 36 },
  seeds: { x: 782, y: 108, w: 458, h: 328 },
  seedRows: CROP_ORDER.map((_, i) => ({ x: 794, y: 140 + i * 74, w: 434, h: 68 })),
  buyButtons: CROP_ORDER.map((_, i) => ({ x: 1128, y: 156 + i * 74, w: 88, h: 36 })),
  tools: {
    water: { x: 210, y: 548, w: 120, h: 48 },
    hoe: { x: 340, y: 548, w: 120, h: 48 },
    harvest: { x: 470, y: 548, w: 120, h: 48 },
  },
};

const SIDEBAR_X = 782;
const SIDEBAR_W = 458;

function rr(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function lerpColor(a, b, t) {
  const pa = parseInt(a.slice(1), 16);
  const pb = parseInt(b.slice(1), 16);
  const r = Math.round(((pa >> 16) & 255) + (((pb >> 16) & 255) - ((pa >> 16) & 255)) * t);
  const g = Math.round(((pa >> 8) & 255) + (((pb >> 8) & 255) - ((pa >> 8) & 255)) * t);
  const bl = Math.round((pa & 255) + ((pb & 255) - (pa & 255)) * t);
  return `rgb(${r},${g},${bl})`;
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

/** A crop at a growth stage, drawn inside its plot. Stage 0 sprout, 1 young, 2 growing, 3 ripe, 4 wilted. */
function drawCrop(ctx, crop, stage, cx, baseY, scale, time) {
  const def = CROPS[crop.type];
  const sway = Math.sin(time * 1.4 + cx * 0.05) * 2 * scale;
  ctx.save();
  ctx.translate(cx + sway * 0.3, baseY);
  ctx.scale(scale, scale);
  if (stage === 4) {
    ctx.strokeStyle = '#8a6d3b';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.quadraticCurveTo(6, -14, 14, -10);
    ctx.moveTo(0, 0);
    ctx.quadraticCurveTo(-6, -12, -14, -8);
    ctx.stroke();
    ctx.restore();
    return;
  }
  const height = [16, 26, 38, 46][stage];
  ctx.strokeStyle = def.leaf;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.quadraticCurveTo(2, -height * 0.6, 0, -height);
  ctx.stroke();
  leaf(ctx, 0, -height * 0.45, 16, -0.7, def.leaf);
  leaf(ctx, 0, -height * 0.6, 16, 0.7, def.leaf);
  if (stage >= 1) leaf(ctx, 0, -height * 0.8, 14, -1.2, def.leaf);
  if (stage >= 2) {
    leaf(ctx, 0, -height * 0.75, 14, 1.2, def.leaf);
    ctx.fillStyle = def.sprout;
    ctx.beginPath();
    ctx.arc(-6, -height - 2, 3.5, 0, Math.PI * 2);
    ctx.arc(6, -height - 4, 3.5, 0, Math.PI * 2);
    ctx.fill();
  }
  if (stage === 3) {
    ctx.fillStyle = def.ripe;
    if (crop.type === 'pumpkin') {
      ctx.beginPath();
      ctx.ellipse(0, -8, 17, 12, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#b85c14';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(0, -20);
      ctx.quadraticCurveTo(2, -26, 6, -26);
      ctx.stroke();
    } else if (crop.type === 'radish') {
      ctx.beginPath();
      ctx.arc(0, -4, 9, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#fff';
      ctx.beginPath();
      ctx.arc(-3, -6, 2.5, 0, Math.PI * 2);
      ctx.fill();
    } else if (crop.type === 'carrot') {
      ctx.beginPath();
      ctx.moveTo(-7, -2);
      ctx.lineTo(7, -2);
      ctx.lineTo(0, 12);
      ctx.closePath();
      ctx.fill();
    } else {
      ctx.beginPath();
      ctx.arc(-8, -8, 7, 0, Math.PI * 2);
      ctx.arc(8, -12, 7, 0, Math.PI * 2);
      ctx.arc(0, -20, 6, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,0.35)';
      ctx.beginPath();
      ctx.arc(-10, -10, 2, 0, Math.PI * 2);
      ctx.arc(6, -14, 2, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  ctx.restore();
}

function drawPest(ctx, x, y, time) {
  const wiggle = Math.sin(time * 6 + x) * 1.5;
  ctx.save();
  ctx.translate(x + wiggle, y);
  ctx.strokeStyle = '#3a5c22';
  ctx.lineWidth = 1.5;
  for (let i = -1; i <= 1; i += 1) {
    ctx.beginPath();
    ctx.moveTo(i * 4, 0);
    ctx.lineTo(i * 6, 7);
    ctx.stroke();
  }
  ctx.fillStyle = PALETTE.pest;
  ctx.beginPath();
  ctx.ellipse(0, 0, 7, 5, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#1d3312';
  ctx.beginPath();
  ctx.arc(3, -1, 1.2, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawWeed(ctx, x, y) {
  ctx.strokeStyle = PALETTE.weed;
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  for (let i = -2; i <= 2; i += 1) {
    ctx.moveTo(x + i * 4, y);
    ctx.quadraticCurveTo(x + i * 6, y - 12, x + i * 9, y - 16 - Math.abs(i) * 2);
  }
  ctx.stroke();
}

/** A watering can, drawn at (x, y) pointing right, tilted by `tilt` radians. */
function drawCan(ctx, x, y, scale, tilt) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(tilt);
  ctx.scale(scale, scale);
  ctx.fillStyle = '#7fae9e';
  ctx.beginPath();
  ctx.moveTo(-14, -8);
  ctx.lineTo(10, -8);
  ctx.lineTo(14, 8);
  ctx.lineTo(-10, 8);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = '#5d8a7c';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(10, -4);
  ctx.lineTo(24, -14);
  ctx.lineTo(30, -8);
  ctx.stroke();
  ctx.fillStyle = '#4fc3f7';
  ctx.beginPath();
  ctx.arc(31, -7, 3, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.arc(-14, -2, 5, Math.PI * 0.5, Math.PI * 1.5);
  ctx.stroke();
  ctx.restore();
}

/** The gardener, standing at the foot of the beds with his watering can in hand. */
function drawGardener(ctx, x, y, watering, time) {
  const bob = watering ? Math.sin(time * 8) * 2 : Math.sin(time * 1.2) * 1;
  ctx.save();
  ctx.translate(x, y + bob);
  ctx.fillStyle = '#5d8a4a';
  rr(ctx, -16, -34, 32, 34, 8);
  ctx.fill();
  ctx.fillStyle = '#e8c39a';
  ctx.beginPath();
  ctx.arc(0, -44, 12, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#d9a441';
  ctx.beginPath();
  ctx.ellipse(0, -52, 18, 5, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillRect(-8, -64, 16, 12);
  ctx.fillStyle = '#4a3220';
  ctx.beginPath();
  ctx.arc(-4, -45, 1.5, 0, Math.PI * 2);
  ctx.arc(4, -45, 1.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#4a3220';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.arc(0, -40, 4, 0.15 * Math.PI, 0.85 * Math.PI);
  ctx.stroke();
  drawCan(ctx, 26, -22, 1.1, watering ? -0.5 : -0.15);
  ctx.restore();
}

function drawMiniCrop(ctx, type, x, y, scale) {
  const def = CROPS[type];
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(scale, scale);
  ctx.strokeStyle = def.leaf;
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.quadraticCurveTo(2, -12, 0, -18);
  ctx.stroke();
  leaf(ctx, 0, -8, 10, -0.7, def.leaf);
  leaf(ctx, 0, -10, 10, 0.7, def.leaf);
  ctx.fillStyle = def.ripe;
  if (type === 'pumpkin') {
    ctx.beginPath();
    ctx.ellipse(0, -2, 9, 6.5, 0, 0, Math.PI * 2);
    ctx.fill();
  } else if (type === 'radish') {
    ctx.beginPath();
    ctx.arc(0, 0, 6, 0, Math.PI * 2);
    ctx.fill();
  } else if (type === 'carrot') {
    ctx.beginPath();
    ctx.moveTo(-5, -2);
    ctx.lineTo(5, -2);
    ctx.lineTo(0, 8);
    ctx.closePath();
    ctx.fill();
  } else {
    ctx.beginPath();
    ctx.arc(-4, -4, 4.5, 0, Math.PI * 2);
    ctx.arc(4, -6, 4.5, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

export function createRenderer(canvas) {
  const ctx = canvas.getContext('2d');

  function drawBackground(time) {
    const grad = ctx.createLinearGradient(0, 0, 0, FIELD.height);
    grad.addColorStop(0, PALETTE.sky);
    grad.addColorStop(0.45, '#cfe8c0');
    grad.addColorStop(1, PALETTE.grass);
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, FIELD.width, FIELD.height);
    ctx.fillStyle = PALETTE.grassDark;
    for (let i = 0; i < 40; i += 1) {
      const x = ((i * 173) % 1280) + Math.sin(time * 0.5 + i) * 3;
      const y = 100 + ((i * 97) % 560);
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x + 3, y - 7);
      ctx.lineTo(x + 6, y);
      ctx.fill();
    }
  }

  function drawTopBar(world, screen) {
    const s = world.state;
    ctx.fillStyle = 'rgba(255, 248, 231, 0.92)';
    ctx.fillRect(0, 0, FIELD.width, 56);
    ctx.fillStyle = PALETTE.accent;
    ctx.fillRect(0, 56, FIELD.width, 3);
    ctx.fillStyle = PALETTE.text;
    ctx.font = `800 26px ${FONT}`;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText('🌱 Sunroot Garden', 24, 30);
    ctx.font = `700 20px ${FONT}`;
    ctx.fillStyle = '#b8860b';
    ctx.fillText(`◉ ${s.coins}`, 320, 30);
    ctx.fillStyle = PALETTE.text;
    ctx.font = `600 18px ${FONT}`;
    ctx.textAlign = 'center';
    const showDay = Math.min(s.day, TOTAL_DAYS);
    const showSeason = Math.min(SEASONS.length - 1, Math.floor((showDay - 1) / SEASON_DAYS));
    ctx.fillText(`Day ${showDay} of ${SEASON_DAYS * SEASONS.length} — ${SEASONS[showSeason]}, day ${((showDay - 1) % SEASON_DAYS) + 1}`, 640, 22);
    ctx.font = `500 13px ${FONT}`;
    ctx.fillStyle = PALETTE.muted;
    ctx.fillText(s.over ? 'Season complete' : 'Press N or End Day to grow the garden', 640, 44);
    const barX = 820;
    const barW = 240;
    ctx.fillStyle = '#e3d3ae';
    rr(ctx, barX, 20, barW, 14, 7);
    ctx.fill();
    ctx.fillStyle = PALETTE.water;
    rr(ctx, barX, 20, barW * (1 - s.dayTime / DAY_LENGTH), 14, 7);
    ctx.fill();
    ctx.fillStyle = PALETTE.text;
    ctx.font = `600 12px ${FONT}`;
    ctx.textAlign = 'left';
    ctx.fillText('daylight', barX, 46);
    const b = LAYOUT.endDay;
    ctx.fillStyle = PALETTE.accent;
    rr(ctx, b.x, b.y, b.w, b.h, 8);
    ctx.fill();
    ctx.fillStyle = '#fff';
    ctx.font = `700 16px ${FONT}`;
    ctx.textAlign = 'center';
    ctx.fillText('End Day  (N)', b.x + b.w / 2, b.y + b.h / 2 + 1);
  }

  function drawCalendar(world) {
    const s = world.state;
    const day = Math.min(s.day, TOTAL_DAYS);
    const y = 62;
    ctx.fillStyle = 'rgba(255, 248, 231, 0.85)';
    rr(ctx, 40, y, 1200, 30, 8);
    ctx.fill();
    const groupW = 380;
    const cellW = 36;
    const gap = 3;
    for (let season = 0; season < SEASONS.length; season += 1) {
      const gx = 52 + season * groupW;
      ctx.fillStyle = PALETTE.text;
      ctx.font = `700 12px ${FONT}`;
      ctx.textAlign = 'left';
      ctx.textBaseline = 'middle';
      ctx.fillText(SEASONS[season], gx, y + 15);
      for (let d = 0; d < SEASON_DAYS; d += 1) {
        const dayNum = season * SEASON_DAYS + d + 1;
        const cx = gx + 58 + d * (cellW + gap);
        const current = dayNum === day;
        const past = dayNum < day;
        ctx.fillStyle = current ? PALETTE.accent : past ? '#c9b98a' : '#efe3c2';
        rr(ctx, cx, y + 5, cellW, 20, 4);
        ctx.fill();
        ctx.fillStyle = current ? '#fff' : PALETTE.text;
        ctx.font = `700 11px ${FONT}`;
        ctx.textAlign = 'center';
        ctx.fillText(String(d + 1), cx + cellW / 2, y + 15);
      }
    }
  }

  function drawPlots(world, hover, time) {
    const s = world.state;
    for (let row = 0; row < PLOTS.rows; row += 1) {
      for (let col = 0; col < PLOTS.cols; col += 1) {
        const plot = s.plots[row * PLOTS.cols + col];
        const r = world.plotRect(col, row);
        const wet = plot.moisture / 100;
        ctx.fillStyle = lerpColor(PALETTE.soilDry, PALETTE.soilWet, wet);
        rr(ctx, r.x, r.y, r.w, r.h, 10);
        ctx.fill();
        ctx.strokeStyle = PALETTE.soilEdge;
        ctx.lineWidth = 2;
        ctx.stroke();
        ctx.fillStyle = 'rgba(0,0,0,0.12)';
        for (let i = 0; i < 3; i += 1) {
          ctx.beginPath();
          ctx.ellipse(r.x + 22 + i * 34, r.y + r.h - 14, 12, 3, 0, 0, Math.PI * 2);
          ctx.fill();
        }
        if (plot.crop) {
          const stage = world.stageOf(plot);
          drawCrop(ctx, plot.crop, stage, r.x + r.w / 2, r.y + r.h - 16, 1, time);
          if (!plot.crop.wilted && plot.crop.growth < 100) {
            ctx.fillStyle = 'rgba(0,0,0,0.25)';
            rr(ctx, r.x + 14, r.y + 8, r.w - 28, 5, 2);
            ctx.fill();
            ctx.fillStyle = '#8fce62';
            rr(ctx, r.x + 14, r.y + 8, (r.w - 28) * (plot.crop.growth / 100), 5, 2);
            ctx.fill();
          }
          if (plot.crop.wilted) {
            ctx.fillStyle = PALETTE.danger;
            ctx.font = `700 11px ${FONT}`;
            ctx.textAlign = 'center';
            ctx.fillText('WILTED — hoe it', r.x + r.w / 2, r.y + 16);
          }
        }
        if (plot.pest) drawPest(ctx, r.x + r.w - 22, r.y + 26, time);
        if (plot.weed) drawWeed(ctx, r.x + 18, r.y + r.h - 22);
        if (plot.moisture > 0) {
          ctx.fillStyle = 'rgba(79, 195, 247, 0.85)';
          rr(ctx, r.x + 6, r.y + r.h - 8, (r.w - 12) * (plot.moisture / 100), 4, 2);
          ctx.fill();
        }
        if (hover && hover.col === col && hover.row === row) {
          ctx.strokeStyle = s.tool === TOOLS.WATER ? PALETTE.water : '#fff';
          ctx.lineWidth = 3;
          rr(ctx, r.x - 2, r.y - 2, r.w + 4, r.h + 4, 12);
          ctx.stroke();
        }
      }
    }
  }

  function drawSidebar(world) {
    const s = world.state;
    const p = LAYOUT.seeds;
    ctx.fillStyle = PALETTE.panel;
    rr(ctx, p.x, p.y, p.w, p.h, 12);
    ctx.fill();
    ctx.strokeStyle = PALETTE.panelEdge;
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.fillStyle = PALETTE.text;
    ctx.font = `800 16px ${FONT}`;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText('SEEDS — click a row to plant, +5 to buy', p.x + 14, p.y + 22);
    CROP_ORDER.forEach((type, i) => {
      const def = CROPS[type];
      const row = LAYOUT.seedRows[i];
      const selected = s.tool === type;
      ctx.fillStyle = selected ? '#e8f5d8' : '#fdf3d8';
      rr(ctx, row.x, row.y, row.w, row.h, 8);
      ctx.fill();
      if (selected) {
        ctx.strokeStyle = PALETTE.accent;
        ctx.lineWidth = 2;
        ctx.stroke();
      }
      drawMiniCrop(ctx, type, row.x + 26, row.y + 46, 1.4);
      ctx.fillStyle = PALETTE.text;
      ctx.font = `700 15px ${FONT}`;
      ctx.textAlign = 'left';
      ctx.fillText(`${def.name}  [${def.key}]`, row.x + 52, row.y + 20);
      ctx.font = `500 12px ${FONT}`;
      ctx.fillStyle = PALETTE.muted;
      ctx.fillText(`${def.growDays}d · sells ${def.sell}c · loves ${SEASONS[def.fav]}`, row.x + 52, row.y + 42);
      ctx.font = `700 15px ${FONT}`;
      ctx.fillStyle = s.seeds[type] === 0 ? PALETTE.danger : PALETTE.text;
      ctx.fillText(`×${s.seeds[type]}`, row.x + 250, row.y + 34);
      const buy = LAYOUT.buyButtons[i];
      ctx.fillStyle = s.coins >= def.cost * 4 ? PALETTE.accent : '#b9a67e';
      rr(ctx, buy.x, buy.y, buy.w, buy.h, 6);
      ctx.fill();
      ctx.fillStyle = '#fff';
      ctx.font = `700 13px ${FONT}`;
      ctx.textAlign = 'center';
      ctx.fillText(`+5 · ${def.cost * 4}c`, buy.x + buy.w / 2, buy.y + buy.h / 2 + 1);
    });

    const hp = { x: SIDEBAR_X, y: 448, w: SIDEBAR_W, h: 252 };
    ctx.fillStyle = PALETTE.panel;
    rr(ctx, hp.x, hp.y, hp.w, hp.h, 12);
    ctx.fill();
    ctx.strokeStyle = PALETTE.panelEdge;
    ctx.stroke();
    ctx.fillStyle = PALETTE.text;
    ctx.font = `800 16px ${FONT}`;
    ctx.textAlign = 'left';
    ctx.fillText('HARVEST', hp.x + 14, hp.y + 24);
    CROP_ORDER.forEach((type, i) => {
      const def = CROPS[type];
      const y = hp.y + 58 + i * 34;
      drawMiniCrop(ctx, type, hp.x + 30, y + 10, 1);
      ctx.fillStyle = PALETTE.text;
      ctx.font = `600 14px ${FONT}`;
      ctx.fillText(def.name, hp.x + 52, y + 6);
      ctx.textAlign = 'right';
      ctx.fillText(`${s.harvest[type]}  ·  ${s.harvest[type] * def.sell}c`, hp.x + hp.w - 16, y + 6);
      ctx.textAlign = 'left';
    });
    ctx.strokeStyle = PALETTE.panelEdge;
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(hp.x + 14, hp.y + 196);
    ctx.lineTo(hp.x + hp.w - 14, hp.y + 196);
    ctx.stroke();
    ctx.fillStyle = PALETTE.text;
    ctx.font = `700 15px ${FONT}`;
    ctx.fillText(`Coins earned: ${s.earned}c   ·   Harvests: ${s.harvested}`, hp.x + 14, hp.y + 222);
  }

  function drawToolBar(world, time) {
    const s = world.state;
    drawGardener(ctx, 118, 648, s.tool === TOOLS.WATER, time);
    ctx.fillStyle = PALETTE.text;
    ctx.font = `600 12px ${FONT}`;
    ctx.textAlign = 'center';
    ctx.fillText('Gus the gardener', 118, 668);
    const tools = [
      { id: TOOLS.WATER, label: 'Water  [W]', icon: 'can' },
      { id: TOOLS.HOE, label: 'Hoe  [X]', icon: 'hoe' },
      { id: TOOLS.HARVEST, label: 'Harvest  [H]', icon: 'basket' },
    ];
    tools.forEach((t) => {
      const b = LAYOUT.tools[t.id];
      const selected = s.tool === t.id;
      ctx.fillStyle = selected ? '#dcefc6' : PALETTE.panel;
      rr(ctx, b.x, b.y, b.w, b.h, 10);
      ctx.fill();
      ctx.strokeStyle = selected ? PALETTE.accent : PALETTE.panelEdge;
      ctx.lineWidth = selected ? 3 : 2;
      ctx.stroke();
      if (t.icon === 'can') drawCan(ctx, b.x + 26, b.y + 26, 0.9, -0.2);
      else if (t.icon === 'hoe') {
        ctx.strokeStyle = '#7d5a38';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.moveTo(b.x + 18, b.y + 38);
        ctx.lineTo(b.x + 30, b.y + 14);
        ctx.stroke();
        ctx.fillStyle = '#9aa0a6';
        ctx.beginPath();
        ctx.moveTo(b.x + 30, b.y + 14);
        ctx.lineTo(b.x + 40, b.y + 20);
        ctx.lineTo(b.x + 34, b.y + 26);
        ctx.lineTo(b.x + 26, b.y + 20);
        ctx.closePath();
        ctx.fill();
      } else {
        ctx.strokeStyle = '#a07850';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(b.x + 26, b.y + 26, 11, 0, Math.PI, false);
        ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(b.x + 15, b.y + 26);
        ctx.lineTo(b.x + 37, b.y + 26);
        ctx.stroke();
        ctx.fillStyle = CROPS.tomato.ripe;
        ctx.beginPath();
        ctx.arc(b.x + 22, b.y + 20, 4, 0, Math.PI * 2);
        ctx.arc(b.x + 30, b.y + 22, 4, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.fillStyle = PALETTE.text;
      ctx.font = `700 14px ${FONT}`;
      ctx.textAlign = 'left';
      ctx.fillText(t.label, b.x + 46, b.y + 26);
    });
    ctx.fillStyle = PALETTE.muted;
    ctx.font = `500 13px ${FONT}`;
    ctx.textAlign = 'left';
    ctx.fillText('Click a bed to use the tool · mature crops harvest on click · 1-4 pick seeds', 210, 626);
    ctx.fillText('Water carries between days — wet soil grows, dry soil wilts after 2 days.', 210, 648);
  }

  function drawToast(message, time) {
    if (!message) return;
    ctx.fillStyle = 'rgba(74, 50, 32, 0.9)';
    rr(ctx, 210, 664, 552, 26, 8);
    ctx.fill();
    ctx.fillStyle = '#fff8e7';
    ctx.font = `600 13px ${FONT}`;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText(message, 224, 678);
  }

  function panel(ctx, x, y, w, h) {
    ctx.fillStyle = PALETTE.panel;
    rr(ctx, x, y, w, h, 16);
    ctx.fill();
    ctx.strokeStyle = PALETTE.wood;
    ctx.lineWidth = 3;
    ctx.stroke();
  }

  function drawTitle(world, best) {
    // A side panel over the sidebar, so the beds, the gardener and the calendar
    // stay visible behind it: the cover screenshot shows the whole game.
    panel(ctx, 782, 108, 458, 414);
    ctx.fillStyle = PALETTE.accent;
    ctx.font = `800 34px ${FONT}`;
    ctx.textAlign = 'center';
    ctx.fillText('🌱 Sunroot Garden', 1011, 168);
    ctx.fillStyle = PALETTE.text;
    ctx.font = `600 17px ${FONT}`;
    ctx.fillText('Grow a garden through Spring,', 1011, 212);
    ctx.fillText('Summer and Autumn.', 1011, 236);
    ctx.font = `500 15px ${FONT}`;
    ctx.fillStyle = PALETTE.muted;
    ctx.fillText('Plant seeds · water the beds', 1011, 272);
    ctx.fillText('harvest when ripe.', 1011, 294);
    ctx.fillText('Crops love their season —', 1011, 322);
    ctx.fillText('pumpkin pays best in Autumn.', 1011, 344);
    ctx.fillText('Squash pests, pull weeds,', 1011, 372);
    ctx.fillText('never let a bed go dry twice.', 1011, 394);
    ctx.fillStyle = PALETTE.text;
    ctx.font = `700 18px ${FONT}`;
    ctx.fillText('Click or press Space to start', 1011, 438);
    ctx.font = `600 14px ${FONT}`;
    ctx.fillStyle = PALETTE.muted;
    ctx.fillText(`Best season: ${best} coins earned`, 1011, 466);
    ctx.fillText('1-4 seeds · W water · X hoe · H harvest', 1011, 490);
    ctx.fillText('N end day · P pause', 1011, 512);
  }

  function drawPaused() {
    ctx.fillStyle = PALETTE.overlay;
    ctx.fillRect(0, 0, FIELD.width, FIELD.height);
    panel(ctx, 440, 280, 400, 160);
    ctx.fillStyle = PALETTE.text;
    ctx.font = `800 32px ${FONT}`;
    ctx.textAlign = 'center';
    ctx.fillText('Paused', 640, 340);
    ctx.font = `600 16px ${FONT}`;
    ctx.fillStyle = PALETTE.muted;
    ctx.fillText('Press P or click to keep gardening', 640, 380);
  }

  function drawOver(world, best) {
    const s = world.state;
    ctx.fillStyle = PALETTE.overlay;
    ctx.fillRect(0, 0, FIELD.width, FIELD.height);
    panel(ctx, 380, 130, 520, 460);
    ctx.fillStyle = PALETTE.accent;
    ctx.font = `800 38px ${FONT}`;
    ctx.textAlign = 'center';
    ctx.fillText('🌻 Season Complete!', 640, 200);
    ctx.fillStyle = PALETTE.text;
    ctx.font = `700 22px ${FONT}`;
    ctx.fillText(`${s.earned} coins earned`, 640, 252);
    ctx.font = `600 18px ${FONT}`;
    ctx.fillText(`${s.harvested} harvests across ${TOTAL_DAYS} days`, 640, 288);
    ctx.fillStyle = PALETTE.muted;
    ctx.font = `500 16px ${FONT}`;
    CROP_ORDER.forEach((type, i) => {
      ctx.fillText(`${CROPS[type].name}: ${s.harvest[type]} harvested`, 640, 326 + i * 28);
    });
    ctx.fillStyle = PALETTE.text;
    ctx.font = `700 18px ${FONT}`;
    ctx.fillText(s.earned >= best ? 'A new best season! 🎉' : `Best season: ${best} coins`, 640, 470);
    ctx.font = `600 16px ${FONT}`;
    ctx.fillStyle = PALETTE.muted;
    ctx.fillText('Press R or click to plant again', 640, 512);
  }

  function drawCursor(world, pointer) {
    if (!pointer || world.state.tool !== TOOLS.WATER) return;
    drawCan(ctx, pointer.x, pointer.y - 6, 1, -0.35);
    ctx.fillStyle = PALETTE.water;
    ctx.beginPath();
    ctx.arc(pointer.x + 16, pointer.y + 8, 2.5, 0, Math.PI * 2);
    ctx.arc(pointer.x + 20, pointer.y + 14, 2, 0, Math.PI * 2);
    ctx.fill();
  }

  return {
    draw(world, screen, best, pointer, time, message) {
      const s = world.state;
      const hover = pointer ? world.plotAt(pointer.x, pointer.y) : null;
      drawBackground(time);
      drawPlots(world, screen === SCREEN_PLAY ? hover : null, time);
      drawTopBar(world, screen);
      drawCalendar(world);
      drawSidebar(world);
      drawToolBar(world, time);
      drawToast(message, time);
      if (screen === SCREEN_TITLE) drawTitle(world, best);
      else if (screen === SCREEN_PAUSED) drawPaused();
      else if (screen === SCREEN_OVER) drawOver(world, best);
      if (screen === SCREEN_PLAY) drawCursor(world, pointer);
      void s;
    },
  };
}
