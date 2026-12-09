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

10. Effects pass 2 (pixelfx): enemy deaths, Oath activation, sword slashes and boss presentation. New modules in `src/render/gamefx/` (death-organic/armored/undead, soul-rise, oath-burst/aura/fade, slash-arc/thrust/spin, bell-toll, phase-crack, boss-death), registered in `pixelfx_bank.js` (recipes now have `anchor`, `opts`, `loop`; `pixelfx_bake.js` bakes loop effects as a seamless cycle and reports `loop`). `FxSystem.play` now returns a handle and supports `delay`, held loops with `follow`/`stop()`/`fadeIn`; new `enemyDeath`, `oathBurst`, `oathFade`, `stopOathAura`, `bellToll`, `phaseCrack`, `bossDeath`; `slash()` plays clips and keeps the old sprite as fallback. Call sites: `enemies.js die()` (per-type effect and sound), `player.js` activate/deactivateOath (+0.12 s hit-stop, flash 0.5 -> 0.3), `boss.js` (intro toll, phase crack + 0.12 s hit-stop, death sequence, tolls), `ui.js` (boss bar intro fill, phase flash/shake, broken phase marker; victory rules and staggered stats), `audio.js` (enemyDieArmored, enemyDieUndead, soulRise, new oathOn/oathOff). Combat rules, damage, poise and AI untouched; only hit-stop on Oath/phase change is new gameplay-adjacent timing.

11. Milestone 3a: combat feel (no new content). Root causes found by reading the code, then fixed:
   - Presses made during hit-stop, wind-up, recovery or a cooldown were discarded (only `pressed()` existed and `endStep` wiped it). New input buffer in `core/input.js` (`consume/consumeAge/buffered/tick/clearBuffer`) ages in simulated time only, so hit-stop keeps presses alive. Windows in `player.inputBuffer`. Menu presses are cleared on entering play (`app.js`).
   - Combo only advanced after the whole recovery ended. Each attack now has a `link` point (earlier by 35% when the swing hit); light 2 starts about 0.1 s sooner, finisher can restart a combo, light can cancel into heavy, special/bolt chain from the link point.
   - Tapped heavy had a forced 0.2 s charge before its wind-up (0.27 s total). New `tapTime`: tap swings at about 0.21 s, holding still charges.
   - Failed parry locked the player for 0.62 s with no cancel. Windows are now counted in whole steps (perfect 8 / block 18, same every time), a whiff recovery can be cancelled by dash (35%) or light (60%), a non-perfect block ends the guard early, a perfect parry goes straight into a counter whose wind-up is 40% shorter. Perfect window 0.15 -> 0.14 s (King's Ruin 0.11 unchanged), block 0.34 -> 0.30. Parry can now interrupt an attack wind-up.
   - Swing sound played at the start of the wind-up; it now plays on the first active frame. New `hitHeavy` sound for finishers/heavies (never listened to).
   - Enemies in wind-up showed no reaction. Per-type `reaction` block in `game.json` (knock, hop, interrupt threshold, recoil, death weight): archers and priests are interrupted by any hit, soldiers and hounds by a finisher/heavy, the Executioner never flinches. Heavier death launch on finishers/counters.
   - Feel: floating damage numbers removed (brief says avoid); enemy bars get a pale trailing ghost; hit-stop values moved to `player.feel` and trimmed for parry/counter/hurt; 1 px tremble on a struck enemy during hit-stop; camera trauma slightly lower for parry/hurt.
   - Movement: air deceleration 420 -> 540, fall multiplier 1.5 -> 1.6, max fall 380 -> 420, dash cooldown 0.5 -> 0.45 (all buffered).
   - Sprites: 5th "settle" pose for light 1, light 2 and heavy so recovery blends back into guard.
   Not done in this pass: Parts 3 (pixel-art refinement) and 5 (UI restyle).

## Test results (latest)
- Milestone 3a: `tests/verify.mjs` 164/164 (144 old + 20 new combat-feel checks, one old bound changed: mash limit 7 -> 9 swings in 2 s because combos now cancel at the link point). `tests/playtest.mjs` 51/51. Boss bot 5/6 wins (old build: 5/6 on the same seeds, different seed lost). Full-stage skilled bot 3/3.

- `tests/verify.mjs`: 144 / 144 pass (119 before + 25 new: every recipe bakes deterministically, memory budget, slash names resolve for every weapon attack, death family per enemy, soul rules, Oath aura follows/stops, slash mirroring, boss clips, play cap).
- `tests/playtest.mjs`: 51 / 51 pass (flow, 4 viewports, corrupt save, blocked storage, missing JSON, injected crash, fps).
- Boss bot (5 seeds, after milestone 2): 4 wins, seed 4 loses; the same seed 4 loss occurs with the new hit-stop removed, so it is a bot limitation, not this milestone. Earlier 8/8 run was a different seed set.
- Full-stage skilled bot after milestone 2: 3/3 cleared. Earlier: 4/4 cleared. Runner bot cleared 1/4 (bot limitation: gets stuck in the secret house).

## Bugs found and fixed
- Boss overhead attack hitbox sat above a grounded player (never hit). Fixed offY.
- Standing inside an enemy was safe from its melee box. Box now extends 4 px behind the body.
- ESC to resume from pause instantly re-paused the game (same-step input). Fixed in `App.step`.
- Game crashed on boot when the browser blocks localStorage (even reading `localStorage` threw). Fixed in `save.js`.
- Several test and bot mistakes (not game bugs) corrected along the way.

## Measured for milestone 2 (headless Chrome)
- All clips baked in about 0.66 s total, spread by `prewarm(3 ms)` per frame; 20.8 MB of RGBA frames. JS heap 8.4 MB after prewarm (canvas memory is not in that figure).
- Effect stress (14 simultaneous plays, slashes + armoured deaths + Oath loop): average 16.6 ms, p99 19 ms, max 20 ms per frame.
- Browser suite boss-fight perf check (>= 50 fps, no frame > 120 ms) passes.

## Known issues / remaining
- Stage 2 and 3 not started.
- Stagger label overlaps damage number; boss title text crowds the boss bar slightly.
- Death screen shows the death count before the new death is added.
- Audio never human-listened; balance never human-played.
- No gamepad, mouse, touch, or rebinding.
