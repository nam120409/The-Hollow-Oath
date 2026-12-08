# DEVELOPMENT LOG: THE HOLLOW OATH

## Milestones completed
1. Foundation: modular layout, fixed 60 Hz timestep, input, collision, camera.
2. Player: movement and state machine.
3. Combat and Oath: combo, heavy, parry/counter, poise, Oath mode, two weapons.
4. Enemies: five types with telegraphs and attack tokens.
5. Stage 01 level data, hazards, checkpoints, pickups, secret.
6. Boss: The Bellkeeper, 2 phases, reward, victory.
7. Rendering, particles, audio, UI, save.
8. Tests, bug fixing, docs (this milestone).

9. Effects pass (pixelfx): replaced the `fillRect` spark + radial-glow impacts with baked pixelfx clips. New: `src/vendor/pixelfx/`, `src/render/pixelfx_bake.js`, `src/render/pixelfx_bank.js`. `FxSystem` gained `play`, `prewarm`, `counterBurst`, `slamImpact` and a `dirX` argument on `parryFlash`; `hitSpark` maps its legacy colour argument to a recipe and falls back to the old sparks. Call sites touched: `combat.js` (counter, parry, block), `boss.js` (slam), `main.js` (prewarm). Game rules untouched.

## Test results (latest)
- `tests/verify.mjs`: 119 / 119 pass (3 new pixelfx bake checks).
- `tests/playtest.mjs`: 51 / 51 pass (flow, 4 viewports, corrupt save, blocked storage, missing JSON, injected crash, fps).
- Boss bot: skilled 8/8 wins (0-3 deaths); button-mashing bot 0/8 wins.
- Full-stage skilled bot: 4/4 cleared. Runner bot cleared 1/4 (bot limitation: gets stuck in the secret house).

## Bugs found and fixed
- Boss overhead attack hitbox sat above a grounded player (never hit). Fixed offY.
- Standing inside an enemy was safe from its melee box. Box now extends 4 px behind the body.
- ESC to resume from pause instantly re-paused the game (same-step input). Fixed in `App.step`.
- Game crashed on boot when the browser blocks localStorage (even reading `localStorage` threw). Fixed in `save.js`.
- Several test and bot mistakes (not game bugs) corrected along the way.

## Known issues / remaining
- Stage 2 and 3 not started.
- Stagger label overlaps damage number; boss title text crowds the boss bar slightly.
- Death screen shows the death count before the new death is added.
- Audio never human-listened; balance never human-played.
- No gamepad, mouse, touch, or rebinding.
