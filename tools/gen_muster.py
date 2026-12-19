#!/usr/bin/env python3
"""Generates data/stage05.json (THE WINTER MUSTER, play-order stage 04, internal stage id 5). Run: python3 tools/gen_muster.py

Sections (x ranges, tiles):  WHITE MARCH 0-48 | BROKEN BARRICADE 51-100 | FROZEN ENCAMPMENT 100-150 | SILENT LAKE 152-205
                             LAST WATCHTOWER 205-241 | MARSHAL'S GATE 241-263 | FROZEN THRONE (arena) 264-290
Floor row F=30. Jump limits used while designing: rise <= 3 tiles, gap <= 4 tiles.
"""
import json
W, H = 292, 40
F = 30                                 # main floor row (top of the floor tiles)
LAKE = 32                              # frozen-lake floor row
S, O, HZ, BR, EN, PK, CP, DC, LO, PR, EM = [], [], [], [], [], [], [], [], [], [], []
def solid(x, y, w, h, th='rime'): S.append({"r": [x, y, w, h], "theme": th})
def one(x, y, w): O.append({"r": [x, y, w], "theme": "wood"})
def spikes(x, y, w): HZ.append({"type": "spikes", "r": [x, y, w, 1]})
def enemy(t, x, y, pat=None, **k):
    e = {"type": t, "x": x, "y": y}
    if pat: e["patrol"] = pat
    e.update(k); EN.append(e)
def deco(t, x, y, **k): DC.append({"t": t, "x": x, "y": y, **k})
def icicle(x, w, top, bottom, period, offset, tell=1.0, dmg=14): EM.append({"r": [x, top, w, bottom - top], "period": period, "offset": offset, "tell": tell, "dmg": dmg, "kind": "icicle"})

# ------------------------------------------------------------------ 1. THE WHITE MARCH (0-48): open ground, drifts, first frozen ranks
solid(0, 0, 2, H, 'frostiron')                           # west wall
solid(2, F, 46, H - F)                                   # floor x2..47
for x, w in ((12, 3), (27, 4), (40, 2)): solid(x, F - 1, w, 1)   # snow drifts (1 tile: hop them)
solid(48, H - 1, 3, 1)                                   # trench floor far below (the fall is fatal; spikes show it)
spikes(48, H - 2, 3)
solid(51, F, 49, H - F)                                  # floor x51..99 (barricade)
# ------------------------------------------------------------------ 2. THE BROKEN BARRICADE (51-100)
solid(58, F - 3, 3, 3, 'frostiron'); solid(66, F - 2, 2, 2, 'frostiron')       # palisade chunks to hop
solid(74, F - 3, 2, 3, 'frostiron'); solid(80, F - 3, 4, 3, 'frostiron')       # the second one doubles as the stair to the perch
one(84, F - 6, 8)                                                                   # archer perch (jump from the block, 3 up)
solid(93, F - 2, 3, 2, 'frostiron')                                                # a toppled ram: low cover before the fire
# ------------------------------------------------------------------ 3. THE FROZEN ENCAMPMENT (100-150): tents, a cellar, the quartermaster's well
solid(100, F, 26, H - F)                                  # floor x100..125
solid(126, 34, 3, H - 34)                                 # well floor (x126..128): the shaft is 4 deep
one(126, 32, 2)                                           # ice ledge in the well: your way back out (jump 2, then 2)
solid(129, 34, 1, H - 34)                                 # cellar wall column below the crack
BR.append({"id": "cellar_wall", "r": [129, 31, 1, 3], "hp": 3, "secret": True})   # cracked ice-wall: break it
solid(129, F, 1, 1)                                       # lip above the crack
solid(130, F, 10, 1)                                      # cellar roof = walkable floor x130..139
solid(130, 34, 10, H - 34)                                # cellar floor row 34
solid(140, F, 11, H - F)                                  # floor x140..150 (and the cellar's east wall)
solid(112, F - 2, 3, 2, 'frostiron'); solid(120, F - 1, 4, 1)    # a collapsed tent frame, snow banks
solid(142, F - 2, 2, 2, 'frostiron'); solid(146, F - 3, 2, 3, 'frostiron')       # supply crates
# ------------------------------------------------------------------ 4. THE SILENT LAKE (152-205): thin ice, a chasm of floes, falling icicles
solid(151, F, 2, H - F)                                   # last bank x151..152
solid(153, 31, 3, H - 31)                                 # step down x153..155 (top 31)
solid(156, LAKE, 6, H - LAKE)                             # ice shelf x156..161
# floes across the chasm x162..171: one-way ice, spikes below (and the fall kills anyway)
one(162, 31, 3); one(167, 29, 3); one(172, 31, 3)
spikes(162, H - 2, 14)
solid(176, LAKE, 14, H - LAKE)                            # ice shelf x176..189
solid(180, LAKE - 3, 2, 3); solid(185, LAKE - 2, 2, 2)    # ice pillars (cover from the bowman, 3 and 2 tall)
one(178, LAKE - 6, 8)                                     # bowman's ledge (jump from the pillar top)
solid(190, H - 1, 3, 1); spikes(190, H - 2, 3)            # a cracked gap x190..192 (3 wide)
solid(193, LAKE, 12, H - LAKE)                            # ice shelf x193..204
solid(203, 31, 3, H - 31)                                 # step up x203..205 (top 31)
one(164, 27, 7)                                           # OPTIONAL: high ice ledge over the chasm (2 up from the middle floe)
# ------------------------------------------------------------------ 5. THE LAST WATCHTOWER (205-241)
solid(206, F, 40, H - F)                                  # ground x206..245 (also the gate approach)
solid(209, 28, 3, 2, 'frostiron'); solid(212, 26, 3, 4, 'frostiron'); solid(215, 24, 3, 6, 'frostiron')   # stair, 2 up each
solid(218, 22, 15, H - 22, 'frostiron')                   # the watch platform x218..232 (top 22)
solid(221, 20, 2, 2, 'frostiron'); solid(225, 20, 2, 2, 'frostiron')   # cover pillar and a crate stack (2 up)
one(223, 18, 9)                                           # upper catwalk (2 up from the crate stack)
solid(214, 10, 22, 2, 'frostiron')                        # the tower's ceiling beam (rows 10..11)
solid(214, 12, 1, 4, 'frostiron')                         # a hanging strut
solid(233, 24, 3, H - 24, 'frostiron'); solid(236, 26, 3, H - 26, 'frostiron'); solid(239, 28, 3, H - 28, 'frostiron')   # steps down
# ------------------------------------------------------------------ 6. THE MARSHAL'S GATE (241-263) and 7. THE FROZEN THRONE (264-290)
solid(W - 2, 0, 2, H, 'frostiron')                        # east wall (arena right edge)
solid(246, F - 3, 2, 3, 'frostiron'); solid(252, F - 2, 2, 2, 'frostiron')       # last wreckage before the door
GATE = {"id": "bossgate", "r": [263, F - 6, 1, 6]}
# ---- prompts
PR += [
 {"x": 4, "w": 5, "text": "THE DEAD HERE STAND UP SLOWLY. WATCH THE GOLD FLASH. PARRY THE THRUST."},
 {"x": 54, "w": 5, "text": "R DRINKS A FLASK. YOU CANNOT MOVE FAR WHILE YOU DO. BREAK LINE OF SIGHT FIRST."},
 {"x": 160, "w": 5, "text": "THE ICE LIES ABOUT THE DROP. RED FLASH IS A FALLING ICICLE: LEAVE THE SHADOW."},
]
# ---- checkpoints (the boss uses cp5)
CP += [{"id": "cp0", "x": 4, "y": F, "name": "THE WHITE MARCH"},
       {"id": "cp1", "x": 96, "y": F, "name": "THE BROKEN BARRICADE"},
       {"id": "cp2", "x": 106, "y": F, "name": "THE FROZEN ENCAMPMENT"},
       {"id": "cp3", "x": 157, "y": LAKE, "name": "THE SILENT LAKE"},
       {"id": "cp4", "x": 207, "y": F, "name": "THE LAST WATCHTOWER"},
       {"id": "cp5", "x": 257, "y": F, "name": "THE MARSHAL'S GATE"}]
# ---- enemies: a few, placed on purpose. 'frozen': true = stands as a statue in the ranks until you pass.
enemy('frostsoldier', 22, F, [16, 30])
enemy('frostsoldier', 36, F, frozen=True)
enemy('frostsoldier', 44, F, frozen=True)
# barricade
enemy('frostsoldier', 63, F, [60, 72])
enemy('longbow', 88, F - 6)                                   # perch
enemy('icebound', 91, F, [85, 98])
# encampment
enemy('frostsoldier', 114, F, frozen=True); enemy('frostsoldier', 118, F, frozen=True)
enemy('longbow', 134, F)
enemy('icebound', 145, F, [141, 149])
# lake
enemy('frostsoldier', 158, LAKE, [157, 160])
enemy('longbow', 182, LAKE - 6)                               # ledge over the second shelf
enemy('frostsoldier', 186, LAKE, [183, 188])
enemy('frostsoldier', 198, LAKE, frozen=True)
# watchtower (the hard room)
enemy('icebound', 226, 22, [222, 230])
enemy('longbow', 231, 22)
enemy('longbow', 230, 18)                                 # on the catwalk (optional route sees him first)
# the last stretch
enemy('frostsoldier', 243, F, [240, 248])
# ---- pickups
for x, y in ((50, F), (96, F), (134, 34), (157, LAKE), (196, LAKE), (225, 22), (244, F)): PK.append({"type": "heal", "x": x, "y": y})
PK.append({"type": "heal", "x": 88, "y": F - 6})
PK.append({"type": "vessel", "id": "v5a", "x": 135, "y": 34})
PK.append({"type": "fragment", "id": "s5f1", "x": 61, "y": F - 3, "lines": ["A MUSTER ROLL, FROZEN OPEN. SEVEN KINGDOMS' BANNERS, ONE HAND.", "EVERY SOLDIER SWORE ON THE SAME NAME. IT WAS NOT A KING'S."]})
PK.append({"type": "fragment", "id": "s5f2", "x": 128, "y": 34, "lines": ["THE QUARTERMASTER'S WELL. THE CELLAR OPENS ON THE CRYPT OF THE OATH-ROLL.", "THE SEAL TOOK THE KINGDOMS WHOLE. IT TOOK THE ARMIES AS THEY MARCHED."]})
PK.append({"type": "fragment", "id": "s5f3", "x": 167, "y": 27, "lines": ["A SOLDIER'S LETTER, FROZEN TO THE LEDGE.", "THE MARSHAL SAYS HOLD. THE MARSHAL HAS SAID HOLD FOR A HUNDRED WINTERS."]})
PK.append({"type": "fragment", "id": "s5f4", "x": 228, "y": 18, "lines": ["THE LAST ORDER, WRITTEN BY THE KING'S OWN HAND: 'STAND UNTIL I RETURN.'", "THE KING NEVER RETURNED. THE ORDER NEVER ENDED."]})
# ---- lore signs (walk-by)
LO += [
 {"x": 6, "w": 4, "text": ["THE WINTER MUSTER.", "A WHOLE ARMY MARCHED OUT TO A WAR NO ONE REMEMBERS. THE SNOW CAME FIRST."]},
 {"x": 40, "w": 4, "text": ["THE FROZEN RANKS FACE NORTH, SPEARS LEVELLED.", "NORTH IS WHERE THE LAST KINGDOM FELL. THEY ARE STILL WAITING FOR IT TO COME."]},
 {"x": 98, "w": 4, "text": ["THE BARRICADE FACES THE WRONG WAY.", "IT WAS BUILT TO KEEP SOMETHING IN."]},
 {"x": 108, "w": 4, "text": ["THE MUSTER CAMP. EVERY TENT HAS ITS CHAIR, ITS CUP, ITS UNWRITTEN LETTER.", "A THOUSAND OATHS WERE TAKEN HERE IN ONE NIGHT."]},
 {"x": 154, "w": 4, "text": ["THE LAKE FROZE IN A SINGLE BREATH. THE FISH ARE STILL IN IT.", "THE ICE REMEMBERS WHERE THE BRIDGE WAS."]},
 {"x": 208, "w": 4, "text": ["THE LAST WATCHTOWER. THE LAMP NEVER LIT.", "THE WATCHMAN FROZE AT THE WINDOW, EYES ON THE ROAD HOME."]},
 {"x": 248, "w": 4, "text": ["THE MARSHAL'S GATE. A DOOR BUILT FOR ONE MAN AND ONE ORDER.", "THE COMMANDER NEVER LEFT HIS POST. HE WILL NOT LET YOU PASS."]},
]
# ---- decor (types handled by world_art_muster.js). y is the floor row the piece stands on.
for x in (6, 14, 24, 34, 44): deco('standard', x, F, h=7, v=x % 3)                          # planted frozen banners in violent wind
for x in (18, 32, 42): deco('rank', x, F, n=4)                                               # frozen soldiers in formation
deco('spear', 10, F, h=11); deco('spear', 29, F, h=12)                                       # colossal planted spears
deco('rubble', 20, F, w=3); deco('drift', 3, F, w=6)
deco('siege', 55, F, v=0); deco('palisade', 58, F - 3, w=3); deco('palisade', 74, F - 3, w=2); deco('palisade', 80, F - 3, w=4)
deco('rank', 68, F, n=3); deco('standard', 70, F, h=6, v=1); deco('standard', 95, F, h=8, v=0)
deco('siege', 90, F, v=1); deco('ram', 94, F - 2)
deco('tent', 104, F, v=0); deco('tent', 118, F, v=1); deco('tent', 132, F, v=0); deco('campfire', 110, F); deco('campfire', 126, F, dead=True)
deco('rank', 113, F, n=3); deco('crates', 143, F); deco('crates', 147, F - 3)
deco('well', 126, 34); deco('standard', 140, F, h=8, v=2)
deco('iceform', 157, LAKE, h=5, v=0); deco('iceform', 164, 30, h=7, v=1); deco('iceform', 186, LAKE, h=6, v=2); deco('iceform', 197, LAKE, h=8, v=1); deco('frozenlake', 156, LAKE, w=50)
deco('rank', 198, LAKE, n=3)
deco('tower', 218, 22, w=15, h=12); deco('standard', 211, 28, h=5, v=1); deco('standard', 238, 28, h=7, v=2)
deco('rank', 244, F, n=3); deco('spear', 252, F, h=13); deco('gatehall', 248, F, w=16, h=12)
deco('throne', 276, F); deco('standard', 268, F, h=10, v=0); deco('standard', 285, F, h=10, v=1)
deco('rank', 266, F, n=2, big=True)

stage = {
 "id": "muster", "no": 5, "name": "THE WINTER MUSTER", "subtitle": "STAGE 04", "art": "muster", "music": "muster", "bossMusic": "marshal", "shadeFrom": 4,
 "width": W, "height": H, "playerStart": {"x": 4, "y": F},
 "solids": S, "oneway": O, "hazards": HZ, "breakables": BR, "gate": GATE, "checkpoints": CP, "pickups": PK, "enemies": EN,
 "boss": {"kind": "marshal", "x": 284, "y": F, "arena": [264, W - 2], "trigger": 268, "checkpoint": "cp5"},
 "portal": {"x": 287, "y": F, "kind": "muster", "name": "THE STANDING STANDARD"},
 "prompts": PR, "lore": LO, "decor": DC, "emitters": EM,
 "npcs": [{"id": "musterwatch", "x": 10, "y": F, "look": "apprentice", "name": "THE LAST SENTRY", "pages": [
  ["STILL BREATHING. NOT FOR LONG. THE COLD DOES NOT KILL YOU HERE.", "IT ONLY ASKS YOU TO STAND STILL, AND STAND, AND STAND."],
  ["WE SWORE TO HOLD. THE MARSHAL TOOK THE OATH FIRST. HE WAS THE FIRST TO FREEZE.", "HE DID NOT FALL. HE IS STILL GIVING THE ORDER."],
  ["THE LAKE IS NOT SAFE. THE TOWER IS WORSE.", "AT THE GATE, DO NOT GO IN HUNGRY FOR HIS ATTENTION. HE SEES ONLY A DEFIANCE OF THE ORDER."]],
  "after": [["THE ORDER IS GONE. I CAN FEEL MY LEGS.", "THE KINGS' ARMIES WERE NEVER DEFEATED. THEY WERE ASKED TO WAIT. GO ON."]]}],
}
# ---- emitters: icicles over the lake, one near the tower ledge. (x, w, top row, floor row, period, offset)
icicle(168, 2, 20, 31, 6.5, 0.0, 1.1)                 # over the middle floe
icicle(181, 2, 22, LAKE, 5.5, 1.7, 1.0)               # between the pillars
icicle(196, 2, 22, LAKE, 5.5, 3.2, 1.0)
icicle(200, 2, 22, LAKE, 7.0, 0.8, 1.1)
icicle(226, 2, 12, 22, 6.0, 2.0, 1.1)                 # the tower roof drops its teeth
stage["emitters"] = EM
json.dump(stage, open('data/stage05.json', 'w'), indent=1)
print('ok', len(S), 'solids', len(EN), 'enemies', len(EM), 'emitters')
