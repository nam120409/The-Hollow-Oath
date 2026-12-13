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
   Pixel-art refinement and the UI restyle were done afterwards in entry 12 (milestone 4).
12. Milestone 4: pixel-art overhaul (art and UI only; combat, hitboxes, timings, AI and physics untouched). **Written blind: no browser, no tests, no screenshots were run (usage limit). Only `node --check` on each edited file.** Treat every visual below as unseen until a human opens the game.
   - Audit findings (before the change): all humanoids (hero and 4 enemies) shared ONE `drawHuman` body with different head/colour tables, so enemies read as recolours; arms were 2 straight segments, legs a fixed knee offset (stiff, feet hovered at wide strides); run bob was inverted (body highest at contact); idle was 4 frames of a 1 px bob; tiles were uniform 8 px brick / noise soil; parallax silhouettes had no gothic vocabulary; UI was flat rectangles with `> <` cursors; the Bellkeeper uses its own drawer (not changed this milestone).
   - New `src/render/rigs.js`: two-bone IK for legs and arms, plus one drawing routine per character, all reading the SAME pose fields so animation tables, frame counts per state and the renderer's frame picking are unchanged. **Oathbreaker**: Hollow Crown (king's crown fused to a cross-visored helm, spikes snapped), burning single eye, spiked pauldron, torn cloak, tapered scarf with a split tail, broken-ring chest sigil, swaying belt chain, tabard; broken blade with fuller and curled quillons, greatsword with inlay and teeth. **Hollow Soldier**: wide-brim kettle hat, hunched, open ribcage with an ember, round shield, rag strips. **Grave Archer**: tall bird-skull mask with a long beak, crow-feather cloak, quiver, bone bow. **Fallen Priest**: twin-peaked mitre, broken halo, bell-shaped robe with gold hem, rosary, reliquary staff. **Iron Executioner**: bucket helm with T-slit, spiked pauldrons, chains, blood apron, notched cleaver. **Plague Hound**: gaunt body with exposed ribs/spine, hinged jaw, pustules, torn ear, vertebrae tail, IK legs.
   - `sprites_actors.js`: palettes re-tuned (muted), `rig` field per style, `drawHuman` dispatches to the rigs (old rig kept as fallback), hound drawer swapped. Hero idle is now 6 frames (renderer loops by frame count); run bob fixed (low at contact); attack poses add a small forward hip shift and cloak drag; hurt has a harder recoil. Frame counts of every attack/hurt/dead set are unchanged.
   - `world_art.js`: ashlar masonry tiles (irregular seamless blocks, chips, cracks, moss), soil with strata, buried stones, roots and bones; new decor `statue` (headless, faceless, winged), `cross`, `gibbet`, `shrine` (candle glow), `ruin` (broken arch), `rubble`; church and chapel get banners with the broken-ring sigil and cross finials; new foreground layer (`renderForeground`, brambles, leaning crosses, snapped spears, never in the boss arena); parallax gets a ruined cathedral with flying buttresses (far), gothic facades with lancets (mid), gibbets and leaning crosses (near).
   - `data/stage01.json`: 16 decor entries added (visual only). `renderer.js`: draws the foreground layer after projectiles.
   - `ui.js`: gothic panel frame (iron rim, oxblood inner line, gold corner brackets), `diamond`/`gem`/`sigil`/`rule`/`lancet` helpers, title with lancet window and sigil, diamond menu cursors, HUD: framed health bar with ticks and sigil, segmented Oath meter, gem soul bolts, framed weapon slot, boss bar with brass rails and finials, pause/death/victory headings with rules and sigil. No UI logic or commands changed.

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
- Milestone 4 art/UI is UNSEEN and UNTESTED (entry 12): open the game and look at hero, five enemies, village, title and HUD first; expect pixel-coordinate tuning (heads, hands, weapons) and some decor overlaps.
- Milestone 4 unfinished visuals: Bellkeeper sprite, projectiles, pickups, checkpoint lantern, item icons and sky are old art; no new hurt/death poses beyond a harder recoil; foreground has no wind sway; intro screen text-only; settings only got a rule; sprite-preview tool not updated; `tests/verify.mjs` may assert old frame counts (hero idle was 4, now 6) and was not run.
- Stage 2 and 3 not started.
- Stagger label overlaps damage number; boss title text crowds the boss bar slightly.
- Death screen shows the death count before the new death is added.
- Audio never human-listened; balance never human-played.
- No gamepad, mouse, touch, or rebinding.

## 13. Milestone 5 - Stage 02: THE HOLLOW (written blind: NOT run, NOT seen, NOT tested)
Only `node --check` on edited files and one ASCII dump of the level layout were done. No browser, no tests, no screenshots.
- **Stage switching**: `data/stage02.json` loaded in `main.js`; `App.stages`, `makeWorld(run, stageNo)`, new command `enterHollow`. Save `run.stage` (default 1) and `meta.stage2` (unlocked, fragments, lore, sigil, bossDefeated, clears, bestTime) are additive and sanitized; old saves load unchanged (a save with the Bellkeeper beaten counts as Stage 02 unlocked).
- **Level**: 294x34 tiles, six areas (Shaft, Sunken Nave, Chasm of the Fallen King, Crimson Archive, Drowned Vault, Antechamber + arena), 6 checkpoints, 2 hidden chambers (cracked walls), 5 lore fragments, 5 lore zones, spikes, fire, open pits.
- **Enemies** (`src/game/enemies_hollow.js`, defs in `game.json`): Ashen Penitent (lash/spin), Crypt Gargoyle (ceiling drop, pounce, rake), Hollow Bulwark (guard, slow turn, bash/crush).
- **Boss** (`src/game/boss_regent.js`, extends `Boss`; `boss.js` only got optional constructor params): The Veiled Regent, two phases, thrust/sweep/veilstep+rend/blood rain, phase 2 adds parryable thorn orbs and chains. Reward: Regent's Seal, +30 max HP, permanent.
- **Art**: `sprites_hollow.js`, `world_art_hollow.js`; renderer routes by `stage.art`. Audio: `hollow` and `regent` music tracks.
- **Known**: balance, jump spacing, sprite coordinates and fx colours are untuned guesses; expect fixes after first play.

## Tutorial panels pause once (M5 follow-up)
- Stage prompts now open a paused TUTORIAL panel on first entry (J/Space/Enter to close, Esc/K also close). Read panels persist in save as meta.tutorial ("stage:index"), so they never return.
- Files: src/game/world.js (trigger, tutSeen, pendingTutorial), src/app.js (open/freeze, closeTutorial, save commit), src/ui/ui.js (tutorial screen, wrap), src/save/save.js (meta.tutorial, commitTutorial).
- Verified: node --check on edited files; headless World smoke (first entry pends once, re-entry silent). Not yet played in a browser. tests/ not updated.

## Visual polish: secret walls, terrain blending, layered fog (M5 follow-up)
- Secret walls: breakables flagged `"secret": true` (all three: stage01 `secretwall`, stage02 `nave_wall`, `relic_wall`) are built from the surrounding wall's theme and drawn as plain rock (no glow, no cracks, no palette patch). First hit reveals them: wall-coloured chips + dust, hairline cracks that grow per hit. Collision/hp/break logic unchanged; walls without the flag keep the old look.
- Spoiler text removed: Stage 02 prompt "A CRACKED WALL GLINTS" and Stage 01 lore line "STRIKE THE CRACKED STONE" reworded to vague hints.
- Terrain (baked into the tile layer, visual only): dithered contact shadows beside floors/ceilings/walls, ragged seams where wall materials meet, rounded corners, rubble where walls meet floors, chipped ceilings, sparse roots/moss/stalactites.
- Fog: far + back + front bands (different speeds, breathing alpha), ground mist that follows the floor and pools over gaps (drawn behind terrain and actors), rare foreground wisps, density rising with enclosure. Fog textures are dithered to 5 alpha steps. Hollow palette is purple/burgundy/grey.
- NOT TESTED: no browser run, no screenshots. Syntax-checked only (node --check). All art values untuned.

## 14. Milestone 6 - Stage 03: THE LAST SANCTUARY, final boss, ending (written blind: NOT run, NOT seen, NOT tested)
Only `node --check` on every `src/**/*.js`, JSON parse of `data/*.json`, and one ASCII dump / `buildLevel` call on `stage03.json` were done. No browser, tests, screenshots or play.
- **Stage 03** (`data/stage03.json`, 300x34): Pilgrim Stair, Broken Nave, Cloister of Ash (one-way ledge climb), Gallery of Crowns, Sunken Choir, Antechamber + Hollow King arena. 6 checkpoints, 12 heals, 5 lore fragments (`s3f1..5`), 6 lore triggers, 3 tutorial prompts, 2 secret walls (hidden caves holding fragments 2 and 5), spikes/fire hazards, 3 real pits. Art key `sanctuary`; new themes `sanctum`(8) and `basalt`(9) in `collision.js` / `level.js`.
- **Enemies** (`src/game/enemies_sanctum.js`, defs in `data/sanctuary.json`, merged in `main.js`): Sanctum Warden (parry thrust / red sweep), Weeping Mourner (statue that wakes, armoured, red slam / gold backhand), Chorister (hovering, 3-shard parryable fan, light pillars, blink).
- **Boss** (`src/game/boss_king.js`, extends `Boss`): The Hollow King, 1300 HP, THREE phases (66% / 33%). Cleave (gold), Sunder (red low), Crownfall (red light pillars); phase 2 adds Crown Volley (parryable, reflectable) and Throne Slam; phase 3 adds Oath Ring (every third spark parryable) and longer chains. 3.2 s intro, phase-change flashes, 4.8 s death with crown bursts and a seal shatter. Reward: `crown` pickup, +25 max HP once (`data.king.hpBonus`).
- **Ending**: after the crown, victory screen -> SWING THE EIGHTH STROKE -> 5 story pages -> scrolling credits (K skips) -> THE END -> main menu. `meta.stage3.ended` is saved. Text in `data/sanctuary.json`.
- **Save**: `meta.stage3 {unlocked, bossDefeated, crown, ended, fragments, lore, clears, bestTime}`; `run.stage` may be 3; old saves load with defaults (Stage 03 unlocks if the Regent was already beaten). Stage 03 unlocks when the Regent falls; title shows a Stage 03 button; Stage 02 victory screen offers ENTER THE LAST SANCTUARY.
- **Art/FX** (via forks, unseen): `sprites_sanctuary.js`, `world_art_sanctuary.js`, pixelfx recipes `crown.burst`, `seal.shatter`, `pillar.light`, `king.aura`, new ramps `ivory`/`violet` (`pixelfx_bank.js`, `gamefx/`); every bake is wrapped in try/catch so a broken effect cannot stop boot. Audio: `sanctuary`, `king`, `ending` music tracks (no new SFX; existing ones reused).
- **Known / untested**: jump spacing, enemy balance, boss timings, sprite anchors (`SPRITE_CX.hk = 100`), decor placement and all colours are untuned guesses. The earlier fps retune of existing pixelfx recipes was NOT visually checked. The pixelfx render-and-look loop was not run.
