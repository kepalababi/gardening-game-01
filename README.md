# Sunroot Garden

[![make.fun · best-gardening-game-20261201-2200](https://make.fun/badge/best-gardening-game-20261201-2200.svg)](https://make.fun/bounty/best-gardening-game-20261201-2200?utm_source=github&utm_medium=readme&utm_campaign=best-gardening-game-20261201-2200)
[![rank](https://make.fun/badge/best-gardening-game-20261201-2200/kepalababi/gardening-game-01/rank.svg)](https://make.fun/bounty/best-gardening-game-20261201-2200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-gardening-game-20261201-2200)
[![reward](https://make.fun/badge/best-gardening-game-20261201-2200/kepalababi/gardening-game-01/reward.svg)](https://make.fun/bounty/best-gardening-game-20261201-2200?utm_source=github&utm_medium=readme&utm_campaign=best-gardening-game-20261201-2200)

A gardening game in plain static files: plant seeds, water the beds, harvest
when ripe, and grow a garden through Spring, Summer and Autumn.

## How it plays

Open `game/index.html` in desktop Chrome (or `node serve.ts`, then
http://localhost:8080). No network request, no build step.

- **Beds:** 24 plots in 6 × 4. Click a bed with a tool to use it.
- **Seeds (1–4):** radish (2 days), carrot (3), tomato (4), pumpkin (6).
  Planting costs one seed from your pouch; buy 5 more for the price of 4.
- **Water (W):** click or drag the watering can over the beds. Wet soil
  grows, dry soil wilts after 2 dry days, and moisture carries between days.
- **Harvest (H):** click a ripe crop. Ripe crops also harvest on click with
  any tool but the hoe.
- **Hoe (X):** squash pests, pull weeds, clear wilted crops.
- **Days:** a day lasts 40 seconds, or press N / End Day to grow the garden
  now. Crops grow half again as fast in their favourite season (radish loves
  Spring, carrot and tomato love Summer, pumpkin loves Autumn).
- **The season:** 24 days across three seasons. The game ends when Autumn
  ends; the score is the coins earned.

## Engine

- `game/src/config.js` — every tuning number, crop and season
- `game/src/random.js` — seeded RNG (mulberry32) for repeatable scenes
- `game/src/input.js` — keyboard + pointer, queued one-shot actions
- `game/src/audio.js` — WebAudio synth sound effects, no audio files
- `game/src/world.js` — the garden rules: growth, water, pests, weeds, days
- `game/src/render.js` — everything the player sees, in one canvas
- `game/src/shots.js` — deterministic screenshot scenes through real play
- `game/src/main.js` — boot, the fixed-step loop, screens, shot mode

## Files

- `game/` — the game (static files, no build step)
- `screenshots/` — 4 real renders of the game in a browser
- `main.ts` — the hand-in program (copies game/ + screenshots/, writes dossier.json)
- `LICENSE` — MIT
