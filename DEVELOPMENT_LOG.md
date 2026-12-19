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
- **Boss** (`src/game/boss_king.js`, extends `Boss`): The Hollow King, 1000 HP (M7: lowered from 1300), THREE phases (66% / 33%). Cleave (gold), Sunder (red low), Crownfall (red light pillars); phase 2 adds Crown Volley (parryable, reflectable) and Throne Slam; phase 3 adds Oath Ring (every third spark parryable) and longer chains. 3.2 s intro, phase-change flashes, 4.8 s death with crown bursts and a seal shatter. Reward: `crown` pickup, +25 max HP once (`data.king.hpBonus`).
- **Ending**: after the crown, victory screen -> SWING THE EIGHTH STROKE -> 5 story pages -> scrolling credits (K skips) -> THE END -> main menu. `meta.stage3.ended` is saved. Text in `data/sanctuary.json`.
- **Save**: `meta.stage3 {unlocked, bossDefeated, crown, ended, fragments, lore, clears, bestTime}`; `run.stage` may be 3; old saves load with defaults (Stage 03 unlocks if the Regent was already beaten). Stage 03 unlocks when the Regent falls; title shows a Stage 03 button; Stage 02 victory screen offers ENTER THE LAST SANCTUARY.
- **Art/FX** (via forks, unseen): `sprites_sanctuary.js`, `world_art_sanctuary.js`, pixelfx recipes `crown.burst`, `seal.shatter`, `pillar.light`, `king.aura`, new ramps `ivory`/`violet` (`pixelfx_bank.js`, `gamefx/`); every bake is wrapped in try/catch so a broken effect cannot stop boot. Audio: `sanctuary`, `king`, `ending` music tracks (no new SFX; existing ones reused).
- **Known / untested**: jump spacing, enemy balance, boss timings, sprite anchors (`SPRITE_CX.hk = 100`), decor placement and all colours are untuned guesses. The earlier fps retune of existing pixelfx recipes was NOT visually checked. The pixelfx render-and-look loop was not run.

## 15. Milestone 7 - targeted polish (read-only code review; NOT run, NOT played, NOT seen)
Only `node --check` on edited JS and a JSON parse were done. No tests, browser, screenshots or benchmarks (per brief).
- **Balance** (`data/sanctuary.json`, `src/game/boss_king.js`): Hollow King hp 1000 -> 900 and hitMul 0.85 -> 0.9 (effective HP about 1176 -> 1000; Bellkeeper about 970, Regent about 900). Gaps between King attacks lengthened (phase 2: 0.3-0.35 -> 0.45-0.5 s, phase 3: 0.25 -> 0.4 s); chain links cleave->sunder 0.1 -> 0.2 s and sunder->crownfall 0.15 -> 0.3 s, so each telegraph can be read. Difficulty still comes from the move set, not HP.
- **Bug: screen shake applied twice** (`src/app.js`). The shake slider scaled both `camera.shakeScale` and `renderer.shake`, so 50% gave 25%. Now only the camera scales it.
- **Accessibility**: new SCREEN FLASHES: FULL / REDUCED toggle in Settings (`ui.js`, `app.js`, `particles.js`). Reduced cuts full-screen flashes to a quarter strength. The `flashes` setting existed in the save but did nothing. Settings rows tightened (13 px) so the 7 rows clear the hint line.
- **Save** (`save.js`, `world.js`): `fullFps` is now read back on load; the Sigil's max-HP bonus adds to `save.hpBonus` instead of overwriting the Crown's (no persistent effect before, as worlds recompute it, but safe now). Reviewed: stage unlocking, crown/sigil once-only bonuses, fragment/lore merges, old-save defaults. No other defects found.
- **Perf review**: glow sprites are cached, particle/ring/play/number lists are capped, no per-frame canvas creation found in the render loop. No changes needed.
- **Not done / not checked**: other enemy values (reviewed on paper only, left as they are), level layouts, audio mix, visual consistency, hit-stop feel. No new sounds or music were added. All numbers are still untuned guesses until someone plays it.

## 16. Milestone 7.1 - ending reliability (code-read only; NOT run, NOT played)
Only `node --check` on edited JS. No tests, browser or screenshots.
- **Boss defeat saved at once**: `rewardDropped` now calls `commitMeta` (app.js), so `stage3.bossDefeated` and stage unlocks persist before the crown is touched. Rewards stay once-only (`save.crown` guard); replaying the boss adds no HP.
- **Ending is always reachable**: the title menu shows WATCH THE ENDING (boss beaten, credits not finished) or REPLAY THE ENDING (finished). No need to beat the King again.
- **Completion persists early**: `ended` is saved the moment the completion screen appears (app.js step), not when the player leaves it. `markEnded` also sets bossDefeated/unlocked; `sanitize` treats ended as bossDefeated.
- **Completion screen** (end phase of the ending): THE END, "THE JOURNEY IS COMPLETE", menu REPLAY THE ENDING / MAIN MENU (K = main menu). Title shows JOURNEY COMPLETE once ended.
- **Input**: K skips story pages to the credits; K skips credits.
- Not done: no mid-credits resume point (an interrupted ending restarts from page 1 via the title option).

## 17. Milestone 7.2 - experience polish (code-read only; NOT run, NOT played, NOT seen)
Only `node --check`. No tests, browser or screenshots.
- **Title**: menu spacing drops 14 -> 12 px when it has five entries (all stages + ending), starting at y 98; the CLEARS line follows it and is hidden at six entries, so nothing reaches the controls panel (y 168). Layout checked by arithmetic only. WATCH/REPLAY THE ENDING and JOURNEY COMPLETE conditions re-read: boss beaten and not ended -> WATCH; ended -> REPLAY plus JOURNEY COMPLETE.
- **Settings persistence**: volume, shake and flash changes now save immediately (before: only when leaving Settings). Shake (camera only) and reduced flashes (quarter strength) re-read and unchanged.
- **Audio review**: music bed levels are close between stages (0.14-0.22, boss/king slightly louder on purpose); no change without listening. No tracks or sounds added.
- **Ending**: reviewed page timing (7.5 s auto, J advances after 0.8 s, K skips), credits (16 px/s, about 25 s), THE END menu. No change needed. Resume position NOT implemented (would need a new save field for little gain).
- **Not checked**: fog density, terrain blending, lighting, boss bars, hit effects. Need eyes on a running game.

## 18. Milestone 7.3 - real playtest in Chrome (headless Chrome 1280x720 via Playwright, fresh profile per run)
Method: dev server on :8123, game loaded with ?qa=1. Menus, settings, ending and secret-wall hits were driven with real key presses. Stage runs were driven by the repo's `tests/bot.mjs` (skilled bot) hooked into the live game loop: it sets the real Input object each step while the real renderer, audio engine and save run. Saves were seeded in a throwaway browser profile; the user's own save was never touched.
- Played: Stage 1 start to Bellkeeper kill; Stage 2 start to Regent kill, sigil, victory screen (+30 HP); Stage 3 from CONTINUE at checkpoint 3 to the Hollow King (all three phases, one death and retry, crown +25 HP, victory screen); ending pages, credits, THE END, replay; refresh persistence.
- Bugs found and fixed (all UI): oath bar hidden behind weapon slot; controls panel hint overlapping its border; settings % text running over the panel edge; boss intro subtitle printed over the boss name plate; boss title line clipped by the health bar; PARRY and STAGGER numbers on top of each other; toast over boss subtitle; credits title overlapping its subtitle; K SKIP hint over credits; title stage line wider than the screen once all stages are unlocked.
- Not fixed / limits: the bot cannot climb the Stage 3 cloister ledge steps (stuck ~6 min); a scripted run proved the climb is possible (6 jumps, reached the gallery). Audio was NOT listened to. Stage 3 gallery secret cave is visible under the floor (only its entrance is sealed). Interrupted endings restart from page 1.
- Credits: all three credit lines (story/design/code, pixel art/effects, music/sound) now read NNbN (data/sanctuary.json). Not re-viewed in the browser.

## 19. Milestone 8 - fast, boss-focused soulslike direction (played in headless Chrome 1280x720, Playwright, throwaway profiles)
**Implemented and played**
- Pace: run 98->118, dash 275->300 (cooldown 0.45->0.36), attack animations 1.18x faster (`player.pace`). Not tuned by a human hand: only a bot and my reading of the numbers.
- Healing flasks (R): 2 base, +1 Regent's Seal, +1 Smith's Ember. Drinking takes 0.55 s, slow walk, heals 45; the flask is spent only when the drink completes; parry or dash cancels it. Refilled at checkpoints and on respawn. Played: 40 -> 85 HP, 2 -> 1 flask. HUD vials + R in the controls list.
- Parry risk: block (non-perfect) damage reduction 65% -> 50%. Crownsmith parry poise 36 (stagger after about 4 perfect parries) so parrying alone does not melt him; a perfect-parry bot still died to him once in a later run.
- THE ASHEN FOUNDRY (new stage, play-order 03, internal stage 4, `data/stage04.json` from `tools/gen_foundry.py`): 262x40 tiles, descent stairs, lower slag hall, a side pit with a cracked wall (secret, played: wall breaks in 3 hits, fragment + heal inside), ledge ladder up a shaft, upper gallery, 4 checkpoints, 9 enemies, NPC, 3 lore fragments, boss door. Art = Sanctuary tiles/decor/parallax recoloured with a soot/rust/ember ramp (`recolorDeep`), orange fog; NOT bespoke tiles.
- Enemies: FORGEHAND (Warden body recoloured, faster numbers), SLAGBRUTE (elite/miniboss, Mourner body recoloured, 240 HP + 90 armour, wide health bar). Reused bodies, not new silhouettes.
- THE CROWNSMITH (new boss class, new hand-drawn sprite with a hammer silhouette): Hammer (gold, parry), Furnace Rush (red, dodge), Quench (2-3 ground fire waves), Cinder Rain; phase 2 at 50% (apron burns off, hammer chains into rush, forge spits embers by itself); intro, phase, death sequence, own music track. Reward SMITH'S EMBER: +10 max HP, +1 flask, +15% damage. Played end to end by the bot (intro, parry, counter, stagger, phase 2, death, reward, victory).
- Progression: permanent HEALTH VESSELS (+10 max HP, `meta.vessels`): Stage 01 catacomb, Stage 02 relic pocket, Stage 03 gallery and choir pockets (collect verified in Stage 02 and 03 by teleport).
- Stage 01 rebuilt (`tools/gen_village.py` from `tools/stage01.base.json`): height 16 -> 28, three open graves lead down to an underground CATACOMB branch (own checkpoint "The Ossuary", soldier, hound, priest, archer, a Bulwark elite, 2 lore fragments, health vessel), ladders of ledges back up from each grave, a rooftop route over the gauntlet with a fragment and a heal. Dark masonry backdrop (`caves` stage key). Decor props accept `y`. Bot cleared the surface route; every ledge hop of the exits and the rooftop was checked with randomised-input physics runs (each hop reachable; exit A and B hops are tight).
- Story and NPCs: new `npcs` stage key, E to talk, paged dialogue screen (world frozen), different lines after the boss. Wren the Gravedigger (Stage 01), The Lamplighter (Stage 02), The Apprentice (Foundry), The Last Pilgrim (Stage 03). Protagonist motive: the Oathbreaker's daughter is the last name on the bell, bound into the seal; the Oath is a leash made of the dead; the Crownsmith cast the crowns, chains and the axe.
- Save: `meta.stage4` and `meta.vessels` added; old saves load (Sanctuary already unlocked counts the Foundry as done; stage 3 unlock now needs the Foundry boss). Checked with a Node test (old save, fresh save, Regent -> Foundry -> Sanctuary).
- Music: new `foundry` ambience and `smith` boss variants of the existing generator (never listened to).
- UI: boss lines now sit above the boss plate (y 148) instead of covering the boss.
**Not done / limits**
- Stage 02 and 03 were NOT rebuilt: only an NPC, vessels and subtitle renumbering (Sanctuary is now "STAGE 04"). No new minibosses or shortcuts there.
- Foundry has no moving steam vents or lava traps (static fire/spike tiles only). Only 2 new enemy types, both recolours.
- Smith's Ember +15% damage is applied in `combat.js`; not measured.
- No weapon upgrade system; no failed-parry penalty beyond the 50% block and the parry cooldown.
- The bot cannot climb ledge ladders, so the Foundry and catacomb climbs were checked hop by hop, not run end to end.
- Old runs saved on Stage 01 at checkpoint index 2+ now resume one checkpoint later (the new Ossuary is index 2).

## Milestone 9 - THE HOLLOW: a boss-focused region

### Implemented
- Stage 02 rebuilt (tools/gen_hollow.py -> data/stage02.json): Shaft, Sunken Nave, Fallen King's Chasm, Crimson Archive, Drowned Vault, Regent's Antechamber. 16 enemies (was far more). Same 6 checkpoint ids/order, so old saves load.
- Miniboss THE CHAINWARDEN (src/game/miniboss_warden.js, sprites_warden.js): slam (gold/parry), sweep (red), hook (red, miss = tangled punish), enrage at 50%. 560 HP. Reward: Warden's Link (+1 max flask, save.stage2.link). Gate closes island while he lives.
- Regent reworked (boss_regent.js): greed punish, feint, crossing, tide, 3-beat phase transition, veilTear SFX, reveal dialogue, stagger time 2.8 -> 2.0.
- Secrets: cell_wall (vessel ves2 + frag6), archive_wall (reading room + hidden Archivist's Shade NPC + frag4), vault_wall (vessel ves2b + frag7), shortcut_wall (Overlook -> Nave roof). Six king statues, bookwalls, desks, lectern, light shafts, flooded-water overlay, colossus + chains.
- Fix: drawMiniBar crashed every frame after the miniboss bar faded (ui.js).

### Played in Chrome (Playwright real key events, reactive key-script, throwaway profile)
- Entrance + 7 teleport screenshots, no console errors.
- Chainwarden: full fight to death, parry/counter/enrage/death/reward/linkGet events fired.
- Regent: full fight incl. intro, phase 1, transition, phase 2, death, reveal text, sigil. Key-script won 2 of 5 runs; deaths were in phase 2 (orbs/tide).
- All 4 secret walls break with J. 6 of 7 fragments + both vessels collected (teleported onto them).

### NOT verified / unfinished
- Full walk-through by human; route to each secret by real jumping (physics tests only, 21-90% random-input rates).
- frag1 (shaft bottom) not collected in my teleport test: check reachability.
- Foundry entry after Regent, flask refill at link pickup, save persistence of `link`, old-save loading: code only.
- Audio never listened to. Miniboss killed fast (about 15 s) by a clean-parry script; balance for humans unknown.
- Hidden NPC `hidden` flag is just a position. No weapon reward beyond the Warden's Link (flask).
- sanctuary credits line not renumbered.


## 20. Milestone 10 - Soulslike overhaul (NO playtest, NO screenshots, NO browser, NO test suites, per the brief)
Direction change: portal journey + harsher combat. Design doc: docs/OVERHAUL_PLAN.md. Read it for the full list.
**Checks actually run:** `node --check` on every edited JS file; JSON parse of every edited data file; one Node import smoke that builds a `World` from stage01/02/04/03 with a stub input (all four construct; portal present on 1/2/4, none on 3); one `buildLevel` ASCII skim of the Foundry hall around the new vents. Nothing else. The game was never launched, rendered or played, so every behaviour below is UNVERIFIED.
- New: `src/render/portal_art.js` (bell / drowned / slag / frost portals), `data/journey.json`, `docs/OVERHAUL_PLAN.md`.
- `world.js`: portal entity (wakes after boss reward), `enterPortal`, `afterReward`, `rest()` + new `activateCheckpoint` (first light = free rest, E rests and respawns foes), `updateEmitters`, flask capacity change. `combat.js`: posture on block, guard break, drink/vulnerable damage multiplier, greed counter. `player.js`: posture methods, flask spent at first sip and uncancellable, perfect parry relieves posture. `enemies.js`: `resolve()` anti-greed.
- `app.js`: `enterStage(no)`, `handlePortal`, `portalDone`, portal screen handling; `main.js` loads `journey.json`; `ui.js`: journey-driven boss text, portal screen, posture bar, new toasts, region menu labels; `renderer.js` draws portals.
- Data: `game.json` (flask, dash, parry, posture, recoveries, hit i-frames, extra intro line), `stage01.json` (portal, 3 new tutorial panels appended at indices 12-14 so saved panel keys stay valid), `stage02.json` / `stage04.json` (portal; Foundry 5 emitters, flask prompt text), `foundry.json` + `src/game/enemies_foundry.js` (new Foundry enemy code, from a helper that was cut off by the usage limit; reviewed only by `node --check` and an import).
- Save: no structure change. Old saves and old runs load as before; the Foundry level and checkpoint indices are unchanged.
- Not done: Region 3 (Winter Muster) and its boss, Foundry art/sprite rebuild, placement of the new Foundry enemies, new music, test/bot updates.
- Risk to look at first when someone plays: rest prompt vs lore sign overlap, `drawPortal` visuals, posture numbers (blockMul 2.4, max 100), flask now 40 hp / 0.85 s, greed counter feel, Slagbrute using Mourner frames, slag patch colour.

### 20b. Developer mode (Konami code) - code-checked only (`node --check`), never run
- On the title screen: Up Up Down Down Left Right Left Right B A (arrow keys). `Input.matchCodes` reads a short raw-key history, `UI.update` returns `devUnlock`, `App.devUnlock` calls `SaveStore.unlockAll`.
- Unlocks and saves (`meta.dev`): every region, the ending, King's Ruin, Sigil, Link, Ember, Crown, all vessels and all lore fragments (ids read from the stage data). Title shows DEV MODE, region shortcuts stay visible even with a run in progress, and a DEV GOD MODE toggle (refills health each step). Erase save data turns it off.
- Layout: title rows shrink when dev mode adds entries (9-10 px spacing). Not looked at.


## 21. Milestone 11 - THE WINTER MUSTER (NO playtest, NO screenshots, NO browser, NO test suites, per the brief)
**Checks actually run:** `node --check` on every JS/MJS file; JSON parse of every `data/*.json`; one Node script that constructs a `World` (construction only, never stepped) for stages 1-5 (stage 5 builds 18 enemies, a `Marshal` boss and a portal); a cross-check that every journey text key exists and every portal target exists; a no-op Canvas2D stub run of the sprite bank, the Muster tileset/parallax builders and `drawPortal` for all kinds, only to catch ReferenceError/TypeError (it draws nothing real). The game was never launched, rendered or played. Everything below about feel, visuals, balance, reachability and sound is UNVERIFIED.
- New data: `data/stage05.json` (`tools/gen_muster.py`: 292x40 tiles, 6 checkpoints, 18 enemies, 5 icicle emitters, 4 fragments, 1 vessel in the secret cellar, 7 lore signs, NPC, portal `muster`), `data/muster.json` (3 enemy defs, `marshal` def, 7 text keys), `data/journey.json` (order 1,2,4,5,3; region and portal 5; portal 4 now leads to 5).
- New code: `src/game/enemies_muster.js`, `src/game/boss_marshal.js`, `src/render/sprites_muster.js`, `src/render/world_art_muster.js`.
- Existing systems modified (additive): `world.js` (enemy and boss routing, `standard` reward, `onBossDefeated` mapping), `save.js` (`meta.stage5`, merge, unlock chain Foundry -> Muster -> Sanctuary, `run.stage` 5, dev unlock), `app.js` (stage 5 world, `enterMuster`, portal colour, boss music from `bossMusic`), `ui.js` (region menu, victory menu, generic phase-3 text, standard toast), `main.js` (loads new JSON), `audio.js` (`muster` ambience, `marshal` boss track), `portal_art.js` (`muster` portal), `renderer.js`, `sprites.js`, `particles.js` (snow, wind).
- Save compatibility: all new fields default; old saves load. A save whose Foundry boss was beaten keeps the Sanctuary open (its raw `stage3.unlocked` flag is kept) and also unlocks the Muster for visiting.
- Not done / known gaps: no sliding-ice physics; Foundry art still recoloured Sanctuary; Cinderbearer and Thrall still unplaced; Marshal reward is only +10 health, heal and flasks; no test or bot scripts updated for stage 5; boss difficulty numbers, jump gaps (checked only on an ASCII dump) and the secret route are untested.
- Look at first when someone plays: stage 5 jump distances, the well and cellar route, frozen soldiers' wake trigger, ice-wall spawn near walls and the player, charge crash into the arena wall, snow density and fog readability, whether the Marshal sprite is clipped.
