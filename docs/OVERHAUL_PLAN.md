# THE HOLLOW OATH - Soulslike overhaul (Milestone 10)

Direction: a pure, punishing 2D Soulslike action platformer. A lonely journey through dead kingdoms, linked by portals.
No playtesting was done for this milestone (see DEVELOPMENT_LOG entry 20 for exactly what was checked).

## Journey (data/journey.json)
| Order | Region | Internal stage id | Boss | Exit portal |
|---|---|---|---|---|
| Start | The Forgotten Village | 1 | The Bellkeeper | The Toll Gate (bell) |
| Region 1 | The Hollow (cathedral under a blood sea, crypts, chasm) | 2 | The Veiled Regent | The Drowned Door (a wound in the stone) |
| Region 2 | The Ashen Foundry (underground civilisation round a dying furnace) | 4 | The Crownsmith | The Slag Mouth (furnace throat) |
| Region 3 | THE WINTER MUSTER (frozen battlefield, colossal weapons) | 5 | The Standing Marshal | The Frozen Standard |
| Final | The Last Sanctuary (royal sanctuary over the abyss) | 3 | The Hollow King | none, the ending |

**Region 3 is NOT BUILT.** It was planned and delegated, but the work was cut off before any file was written (usage limit).
`journey.json` lists it under `planned`; the Foundry portal currently leads straight to the Last Sanctuary. `portal_art.js` already has a `frost` look for it.
Stage ids are unchanged (old saves keep working); play order lives only in `journey.json`.

## Story spine (what each region and portal reveals)
- Intro: the kingdoms were folded apart, each behind its own door; you carry the mark that opens them.
- Village / Toll Gate: the bell kept the first door shut. Every kingdom sits behind a door like it.
- Hollow / Drowned Door: the Regent read the names aloud; the Seal swallowed the kingdoms. You signed it (existing reveal kept).
- Foundry / Slag Mouth: the Oath is a physical thing: crowns and chains cast here, and your axe, made in secret to cut it.
- Final: the Hollow King is the one king under seven crowns. The Oath was a leash. The eighth stroke cuts it (existing ending kept).

## Core systems added or changed
- **Portals**: `stage.portal {x,y,kind,name}`. Dormant until the boss falls AND its reward is taken, then E to enter. Portal story card, then the next region. Final region has none and goes to the ending.
- **Rest** (E at a lit flame): full health, flasks and soul; every ordinary foe you killed comes back; bosses and minibosses stay dead; taken pickups stay taken. First lighting is a free rest (nothing respawns). Touching a lit flame no longer heals again for free.
- **Flasks**: spent on the first sip, a hit wastes it, nothing cancels the drink, slow walk, 0.2 s exposed tail, 1.25x damage while drinking. Heal 40, 0.85 s. Capacity 2, +1 Regent's Seal, +1 Chainwarden's Link (max 4; the Smith's Ember no longer adds one).
- **Posture** (Sekiro style): non-perfect blocks fill a guard meter (2.4x the hit's damage, 100 max, regen after 1.4 s). Full = GUARD BREAK: 0.8 s stun, then 1 s of 1.5x damage taken. Perfect parries relieve 30. Thin bar above the health bar.
- **Parry risk**: whiffed-parry cancels removed, parry recovery 0.26 -> 0.40 s (King's Ruin 0.54), cooldown 0.34 -> 0.50 s.
- **Commitment**: light recoveries x1.15, heavy x1.2. Dash i-frames 0.14 -> 0.11 s, dash cooldown 0.36 -> 0.5 s. Hit i-frames 0.9 -> 0.6 s.
- **Greed punish**: three unbroken hits (under 1.6 s) on an ordinary foe and it RESOLVES: no flinch for 0.7 s and an instant snap attack (still telegraphed). Bosses excluded. Opt out per enemy with `greedy:false`.
- **Emitters** (`stage.emitters`): periodic telegraphed hazard zones. Foundry now has 5 slag vents.
- **Foundry enemies** (code only, unseen): Forgehand rewritten as a chain-hook dragger, Slagbrute leaves molten patches; Cinderbearer and Bellows-Thrall classes exist but are not placed and have no sprites yet.

## Unfinished (honest list)
1. Region 3 (Winter Muster, Standing Marshal, 3 enemies, art, music) - not started in files.
2. Foundry still uses recoloured Sanctuary art and sprites; Forgehand/Slagbrute reuse Warden/Mourner frames, so new attack names fall back to the old poses. Cinderbearer/Thrall have no sprites and are not spawned.
3. Village has no root-swallowed look; Hollow keeps its M9 art. No new region art was made.
4. No new music; slag patch zones draw with the default zone colour.
5. Nothing was played, seen or heard. All balance numbers are guesses. `tests/` and the bots were not updated and will fail on the new rules (flask, parry cancel, checkpoint heal).

## M11 update
Region 3, THE WINTER MUSTER, is built (code and data only, never run). See DEVELOPMENT_LOG 21. Still open: Foundry art rebuild, Cinderbearer/Thrall placement, sliding-ice physics, any playtest.
