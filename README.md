# THE HOLLOW OATH

An original dark-fantasy 2D pixel-art action platformer that runs in the browser.
HTML5 Canvas, vanilla ES6 modules, CSS3, Web Audio API, JSON data, LocalStorage. No dependencies, no build step.

You are **The Oathbreaker**. Cross **The Forgotten Village**, parry your way through the Hollow, and face **The Bellkeeper**.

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

**Telegraphs:** a GOLD flash means the attack can be parried; a RED flash means dodge it.
A perfect parry is a short window right as the hit lands; early presses only block (reduced damage).
Perfect parries and counters fill the **Oath** meter; at 100 you enter Oathbreaker mode for a while.

## What is implemented (verified by tests)

- Movement: acceleration, variable jump, coyote time, jump buffer, dash with i-frames, one-way platforms, drop-through.
- Combat: 3-hit combo, charged heavy, air attack, dash attack, soul bolt, special, perfect parry / block, counterattack (x2), poise and stagger, armor (Executioner), hit-stop and knockback.
- Oath meter and Oathbreaker mode.
- Weapons: Gravekeeper (balanced) and King's Ruin (boss reward: slow, armor-breaking, ground shockwave).
- Enemies: Hollow Soldier, Grave Archer, Plague Hound, Fallen Priest, Iron Executioner. Telegraphed attacks, an attack-token cap of 3, no contact damage.
- Stage 01 The Forgotten Village: 14 enemies, hazards (spikes, fire), checkpoints, healing flasks, tutorial prompts, lore, a hidden relic behind a breakable wall, boss arena with gate.
- Boss THE BELLKEEPER: 2 phases, Bell Shockwave, Iron Slam, Resonance, heavy overhead, poise, death sequence, King's Ruin reward, victory screen.
- UI: title, settings (volumes, shake), pause, HUD (health, Oath, soul, weapon, boss bar), death screen, victory screen, intro.
- Impact effects via [pixelfx](https://github.com/patch-gg/pixelfx) (vendored in `src/vendor/pixelfx`, MIT): crimson flesh hits, heavy hits, gold armour hits, pale-blue soul-bolt deflects, steel block sparks, the perfect-parry clash, counterattack burst and the Bellkeeper's ground-slam shockwave. Baked to canvas frames in the background after start-up (about 0.25 s of CPU, 5.7 MB), mirrored at draw time, `light` kept low so glow stays restrained.
- Procedural pixel art (all sprites are generated in code at start-up) and procedural audio (about 70 synthesized sounds and 2 music tracks).
- LocalStorage save: checkpoints, relic, weapons, settings. Corrupt or blocked storage is handled.

## Placeholders and gaps (honest list)

- Still on the old procedural effects: dust, debris, ash, ring flashes (oath activation, boss bell tolls), `slash` arcs, muzzle flashes, tell flashes, and the screen flashes. Only impacts moved to pixelfx so far.
- The pixelfx impacts were checked by eye in headless screenshots at 1280x720 only; hit timing and feel have not been human-played.
- **Only Stage 01 exists.** Stages 2 and 3 are not built.
- Art is generated procedurally. It is original but not hand-drawn; sprite animation is limited to a modest frame count.
- Audio is synthesized and has **not been listened to by a human**; it runs without errors but balance and taste are unchecked.
- Keyboard only: no gamepad, no mouse, no touch, no key rebinding.
- No hand-played playtest by a human yet; balance was tuned with scripted bots (see below).

## Tests

```
node tests/verify.mjs         # 116 deterministic rule checks, headless Node, no browser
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
src/render/  pix, font, sprites*, world_art, particles, renderer, pixelfx_bake (pure baker), pixelfx_bank (recipes + palettes)
src/vendor/  pixelfx (unmodified upstream subset, see its README)
src/audio/   audio.js (Web Audio synth + music)
src/save/    save.js
src/ui/      ui.js
src/app.js, src/main.js
tests/, tools/
```
Game logic never touches the DOM, which is why it can be tested headlessly in Node.
