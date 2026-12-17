# THE HOLLOW OATH

An original dark-fantasy 2D pixel-art action platformer that runs in the browser.
HTML5 Canvas, vanilla ES6 modules, CSS3, Web Audio API, JSON data, LocalStorage. No dependencies, no build step.

You are **The Oathbreaker**. Walk a dying world of folded-away kingdoms. Beat each region's guardian, take what it leaves, step through its portal.
**Milestone 10 (Soulslike overhaul, not playtested):** Village -> Hollow -> Ashen Foundry -> Last Sanctuary, a portal after every boss. E rests at a lit flame (health and flasks return, so do the dead). Blocks fill a posture meter; a full guard breaks. Flasks are spent on the first sip and can be knocked away. Read `docs/OVERHAUL_PLAN.md` for what is and is not built (the Winter Muster region is NOT built).

## Run it

Needs Node 18+ (only for the tiny static server; ES modules cannot load from `file://`).

```
node server.js        # or: npm start
# open http://localhost:8080
```

Desktop browser, keyboard only. Best at 1280x720 or larger; the 426x240 canvas scales by whole-number factors.

## Controls

| Key | Action | Key | Action |
|---|---|---|---|
| A / D | Move | K (hold) | Heavy attack (charge) |
| SPACE | Jump (hold = higher) | L | Special |
| SHIFT | Dash (i-frames) | I | Soul bolt (ranged) |
| J | Light attack, 3-hit combo | O | Parry |
| Q / Tab | Swap weapon (after the boss) | S + SPACE | Drop through wooden platforms |
| ESC / P | Pause | F3 | Debug overlay |
| E | Rest at a lit flame / talk / enter a portal | R | Healing flask (spent at once, uncancellable) |

**Telegraphs:** a GOLD flash means the attack can be parried; a RED flash means dodge it.
A perfect parry is a short window right as the hit lands; early presses only block (reduced damage).
Perfect parries and counters fill the **Oath** meter; at 100 you enter Oathbreaker mode for a while.

## What is implemented (verified by tests)

- Input buffer (milestone 3): presses are kept for 0.14-0.22 s of simulated time, including through hit-stop. Combo link points, light-to-heavy cancel, parry out of wind-up, dash-cancelled whiffed parries, instant counters.
- Movement: acceleration, variable jump, coyote time, jump buffer, dash with i-frames, one-way platforms, drop-through.
- Combat: 3-hit combo, charged heavy, air attack, dash attack, soul bolt, special, perfect parry / block, counterattack (x2), poise and stagger, armor (Executioner), hit-stop and knockback.
- Oath meter and Oathbreaker mode.
- Weapons: Gravekeeper (balanced) and King's Ruin (boss reward: slow, armor-breaking, ground shockwave).
- Enemies: Hollow Soldier, Grave Archer, Plague Hound, Fallen Priest, Iron Executioner. Telegraphed attacks, an attack-token cap of 3, no contact damage.
- Stage 01 The Forgotten Village: 14 enemies, hazards (spikes, fire), checkpoints, healing flasks, tutorial prompts, lore, a hidden relic behind a breakable wall, boss arena with gate.
- Boss THE BELLKEEPER: 2 phases, Bell Shockwave, Iron Slam, Resonance, heavy overhead, poise, death sequence, King's Ruin reward, victory screen.
- UI: title, settings (volumes, shake), pause, HUD (health, Oath, soul, weapon, boss bar), death screen, victory screen, intro.
- Impact effects via [pixelfx](https://github.com/patch-gg/pixelfx) (vendored in `src/vendor/pixelfx`, MIT): crimson flesh hits, heavy hits, gold armour hits, pale-blue soul-bolt deflects, steel block sparks, the perfect-parry clash, counterattack burst and the Bellkeeper's ground-slam shockwave. Baked to canvas frames in the background after start-up, mirrored at draw time, `light` kept low so glow stays restrained.
- Milestone 2 effects, all original pixelfx-style modules in `src/render/gamefx/` baked by the same bank (about 0.7 s of CPU spread over the first seconds, about 21 MB of RGBA frames in total for all effects): **enemy deaths** (organic blood for archer/hound, armoured plate for the Executioner, undead dust for soldier/priest, a rising soul for the humanoids, a few heavy debris bits); **Oath** (crimson burst at the feet, a looping aura that follows the hero and fades out, a fade effect on deactivation, 0.12 s hit-stop, a lighter screen flash, reworked activation/deactivation sounds); **sword slashes** (separate clips for combo 1/2/3, heavy, air, dash thrust and the Grave Sweep spin, each in frost-steel, Oath-crimson and, for King's Ruin, gold); **boss presentation** (bell-toll bands at the intro and every toll, a crack through the bell on phase 2 with hit-stop, a death sequence with cracks and tolls, a boss bar that writes itself in during the intro, shakes and flashes on the phase change and shows a broken marker afterwards, a staggered victory stats panel with gold rules).

- Procedural pixel art (all sprites are generated in code at start-up) and procedural audio (about 70 synthesized sounds and 2 music tracks).
- LocalStorage save: checkpoints, relic, weapons, settings. Corrupt or blocked storage is handled.

## Stage 03 - THE LAST SANCTUARY and the ending (milestone 6, UNTESTED)
Unlocked after the Veiled Regent falls: Stage 02 victory screen -> ENTER THE LAST SANCTUARY, or the title menu. Three new enemies (Sanctum Warden, Weeping Mourner, Chorister), five lore fragments, two secret walls and the three-phase final boss THE HOLLOW KING. His reward (the First Crown, +25 max HP) leads to the ending, credits and THE END, then back to the main menu; the ending is saved as completed. Written without running the game: see DEVELOPMENT_LOG.md entry 14 for what was and was not checked.

## Stage 02 - THE HOLLOW (milestone 5, UNTESTED)
Unlocked after the Bellkeeper falls: victory screen -> ENTER THE HOLLOW, or title menu STAGE 02 when no run is in progress. Three new enemies, the Veiled Regent boss, hidden chambers, lore fragments, Regent's Seal (+30 max HP). Written without running the game: see DEVELOPMENT_LOG.md entry 13.

## Milestone 8 additions (played in Chrome by bot + scripted checks, see DEVELOPMENT_LOG 19)
- R drinks a healing flask, E talks to NPCs. Stages in play order: Village, Hollow, **Ashen Foundry (new, boss: The Crownsmith)**, Last Sanctuary.
- Stage 01 now has an underground catacomb branch and a rooftop route; permanent health vessels (+10 HP) hide in secrets.
- Regenerate stages: `python3 tools/gen_village.py`, `python3 tools/gen_foundry.py`.
- Placeholders: Foundry art is a recolour of the Sanctuary set; Forgehand and Slagbrute are recoloured bodies; Stage 02/03 layouts unchanged.

## Settings
Master, effects and music volume, screen shake, SCREEN FLASHES (full or reduced) and erase save.

## Placeholders and gaps (honest list)

- Still on the old procedural effects: dust puffs, bouncing debris, ring flashes (stage zones, special attacks), muzzle flashes, tell flashes, soul-bolt trails and the screen flashes. The old procedural slash sprites remain only as a fallback.
- All pixelfx effects (milestone 1 and 2) were checked by eye in headless screenshots at 1280x720 only; hit timing, feel and how long they stay readable in real play have not been human-played.
- The new Oath, death, soul and boss sounds were never listened to (no audio device here); they only run without errors.
- The boss death clip (`boss.death`) is the largest at about 4 MB; the corpse sprites themselves are unchanged.
- Milestone 3 combat/feel changes were verified by tests and bots only; no human has played them.
- Milestone 4 (pixel art + UI restyle) is implemented but was written without running the game, tests or screenshots. It is visually UNVERIFIED. See DEVELOPMENT_LOG.md entry 12 for what changed and what is still old art.
- **Only Stage 01 exists.** Stages 2 and 3 are not built.
- Art is generated procedurally. It is original but not hand-drawn; sprite animation is limited to a modest frame count.
- Audio is synthesized and has **not been listened to by a human**; it runs without errors but balance and taste are unchecked.
- Keyboard only: no gamepad, no mouse, no touch, no key rebinding.
- No hand-played playtest by a human yet; balance was tuned with scripted bots (see below).

## Tests

```
node tests/verify.mjs         # 164 deterministic rule checks, headless Node, no browser
node tests/playtest.mjs [dir] # 51 browser checks with Playwright + Chrome; starts its own server; screenshots to dir
node tests/bossfight.mjs skilled 8   # bot vs boss
node tests/playthrough.mjs skilled 4 # bot clears the whole stage
```

The Playwright tests expect Playwright at `/opt/npm-tools/node_modules` and Chrome at `/usr/bin/google-chrome` (edit the top of `tests/playtest.mjs` for your machine).
Add `?qa=1` to the URL to expose `window.__hollow` (QA hooks).

## Layout

```
index.html, css/style.css, server.js
data/        game.json (all tuning), stage01.json (level, enemies, prompts)
src/core/    util, input
src/game/    collision, level, camera, player, combat, projectiles, enemies, boss, world  (pure logic, no DOM)
src/render/  pix, font, sprites*, rigs (character drawing), world_art, particles, renderer, pixelfx_bake (pure baker), pixelfx_bank (recipes + palettes)
src/vendor/  pixelfx (unmodified upstream subset, see its README)
src/audio/   audio.js (Web Audio synth + music)
src/save/    save.js
src/ui/      ui.js
src/app.js, src/main.js
tests/, tools/
```
Game logic never touches the DOM, which is why it can be tested headlessly in Node.

## M9 additions
Rebuilt Hollow (6 areas), Chainwarden miniboss + Warden's Link, reworked Veiled Regent, 4 secret walls, 2 new vessels. See DEVELOPMENT_LOG.md for what was played vs only code-checked.
