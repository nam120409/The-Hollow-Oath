#!/usr/bin/env python3
"""Generates data/stage04.json (THE ASHEN FOUNDRY, play-order stage 03). Run: python3 tools/gen_foundry.py"""
import json
W, H = 262, 40
U, L = 20, 32                      # upper floor row, lower floor row
S, O, HZ, BR, EN, PK, CP, DC, LO, PR = [], [], [], [], [], [], [], [], [], []
def solid(x, y, w, h, th='sanctum'): S.append({"r": [x, y, w, h], "theme": th})
def one(x, y, w): O.append({"r": [x, y, w], "theme": "wood"})
def fire(x, y, w, h=1): HZ.append({"type": "fire", "r": [x, y, w, h]})
def spikes(x, y, w): HZ.append({"type": "spikes", "r": [x, y, w, 1]})
def enemy(t, x, y, pat=None):
    e = {"type": t, "x": x, "y": y}
    if pat: e["patrol"] = pat
    EN.append(e)
def deco(t, x, y, **k): DC.append({"t": t, "x": x, "y": y, **k})

# ---- Z1: the slag road (upper floor), a fire pit to jump
solid(0, 0, 2, H, 'basalt')
solid(2, U, 28, H - U); solid(33, U, 20, H - U)          # pit x30..32 (3 wide)
fire(30, H - 2, 3, 2)
# ---- Z2: the descent: stepped ledges down a furnace shaft; high catwalk is the alternate route
tops = [22, 24, 26, 28, 30]
for i, t in enumerate(tops): solid(53 + i * 8, t, 8, H - t)
solid(93, L, 31, H - L)                                   # lower slag hall floor x93..123
solid(124, 35, 11, H - 35)                                # pit floor (x124..125) and the secret cavity floor (x126..134)
solid(126, L, 9, 1)                                       # roof of the cavity: ordinary hall floor to walk on
solid(135, L, 88, H - L)                                  # hall continues x135..222
one(58, 19, 7)                           # catwalk over the stairs (reach by jumping from the step)
fire(79, 38, 2, 2)
# ---- Z3: lower slag hall: pillars for cover, vent fires, elite, secret nook
for x in (101, 119, 147): solid(x, L - 2, 3, 2, 'basalt')
fire(112, L - 1, 3); fire(128, L - 1, 3)
BR.append({"id": "nook_wall", "r": [126, 33, 1, 2], "hp": 3, "secret": True})   # cracked wall at the bottom of the pit
# ---- Z4: the climb: alternating ledges up the shaft x163..190
one(164, 30, 5); one(170, 28, 5); one(164, 26, 5); one(170, 24, 5); one(164, 22, 5); one(170, 20, 14)
spikes(170, L - 1, 6)
solid(184, U, 100 - 0, H - U)                              # upper gallery floor x184..283 clipped to level width below
# ---- Z5: upper gallery, then the boss arena
solid(W - 2, 0, 2, U, 'basalt'); solid(W - 2, U, 2, H - U, 'basalt')
solid(206, U - 5, 6, 1, 'basalt'); one(205, U - 4, 8)    # archer perch
fire(214, U - 1, 2)
GATE = {"id": "bossgate", "r": [231, U - 5, 1, 5]}
PR.append({"x": 5, "w": 5, "text": "FORGEHANDS STRIKE FAST.  PARRY THE GOLD FLASH.  DASH THROUGH THE RED."})
PR.append({"x": 96, "w": 5, "text": "R DRINKS A FLASK. IT TAKES A MOMENT. DO NOT DRINK IN REACH."})
# ---- checkpoints
CP += [{"id": "cp0", "x": 4, "y": U, "name": "THE SLAG ROAD"}, {"id": "cp1", "x": 96, "y": L, "name": "THE SLAG HALL"},
       {"id": "cp2", "x": 187, "y": U, "name": "THE BELLOWS GALLERY"}, {"id": "cp3", "x": 226, "y": U, "name": "THE CROWNSMITH'S DOOR"}]
# ---- enemies (few, placed on purpose)
enemy('forgehand', 20, U, [12, 28]); enemy('forgehand', 42, U, [36, 50])
enemy('archer', 81, 28 - 0)                                # on the fourth step (top 28)
enemy('forgehand', 111, L, [105, 117]); enemy('slagbrute', 142, L); enemy('forgehand', 131, L, [128, 134])
enemy('forgehand', 198, U, [190, 204]); enemy('archer', 209, U - 6); enemy('forgehand', 218, U, [212, 224])
# ---- pickups
for x, y in ((30, U), (60, 19), (102, L), (166, L), (196, U), (133, 35)): PK.append({"type": "heal", "x": x, "y": y})
PK.append({"type": "fragment", "id": "s4f1", "x": 129, "y": 35, "lines": ["THE FIRST CROWN WAS CAST HERE, FROM THE KING'S OWN WEDDING RING.", "HE CALLED IT A GIFT TO HIS PEOPLE."]})
PK.append({"type": "fragment", "id": "s4f2", "x": 62, "y": 19, "lines": ["A SMITH'S LEDGER: SEVEN CROWNS, SEVEN CHAINS.", "NEXT TO EACH NAME A SECOND ENTRY: 'PAID IN FULL: ONE SOUL.'"]})
PK.append({"type": "fragment", "id": "s4f3", "x": 222, "y": U, "lines": ["THE OATHBREAKER'S AXE WAS QUENCHED IN THIS WATER.", "THE SMITH WEPT WHEN HE TEMPERED IT."]})
# ---- lore (walk-by signs)
LO += [
 {"x": 6, "w": 4, "text": ["THE ASHEN FOUNDRY.", "WHERE THE KINGDOM MADE ITS CROWNS, ITS CHAINS, AND ITS AXE."]},
 {"x": 56, "w": 4, "text": ["THE FURNACES RUN ON SOMETHING THAT WAS ONCE PEOPLE.", "THE SMITH CALLED IT FUEL."]},
 {"x": 100, "w": 4, "text": ["CHAINS HANG FROM EVERY BEAM.", "EACH LINK STAMPED WITH A NAME. NONE OF THE NAMES ARE KINGS."]},
 {"x": 192, "w": 4, "text": ["A HAMMER SCARRED INTO EVERY DOOR. THE SAME FIST, SEVEN TIMES.", "THE CROWNSMITH IS NOT A GUARD. HE IS THE MAKER. HE WILL NOT LET YOU PASS."]},
 {"x": 222, "w": 4, "text": ["A SMITH WORKS HEAT, THEN QUENCH.", "WHEN HIS APRON BURNS, HE STOPS HIDING THE FORGE IN HIS CHEST."]},
]
# ---- decor
for x in (8, 22, 40): deco('brazier', x, U)
deco('column', 14, U, h=9, v=1); deco('column', 46, U, h=9, v=1); deco('chains', 24, 2, len=9); deco('chains', 60, 2, len=8); deco('banner', 36, 3, len=8)
deco('buttress', 52, 22, h=8); deco('rubble', 88, 28, w=3); deco('bones', 74, 28)
for x in (98, 114, 146, 168): deco('brazier', x, L)
deco('column', 100, L, h=10, v=1); deco('column', 140, L, h=10, v=1); deco('chains', 108, 2, len=14); deco('chains', 132, 2, len=16); deco('statue', 148, L, v=0)
deco('lightshaft', 172, 8, w=4, h=12); deco('pedestal', 158, L, v=2)
for x in (190, 200, 216): deco('brazier', x, U)
deco('column', 194, U, h=9, v=1); deco('column', 222, U, h=9, v=1); deco('banner', 204, 3, len=9); deco('chains', 212, 2, len=9); deco('bones', 214, U)
deco('giantdoor', 233, U, w=4, h=9); deco('pedestal', 255, U, v=2); deco('brazier', 242, U); deco('brazier', 250, U)

stage = {
 "id": "foundry", "no": 4, "name": "THE ASHEN FOUNDRY", "subtitle": "STAGE 03", "art": "foundry", "music": "foundry", "shadeFrom": 4,
 "width": W, "height": H, "playerStart": {"x": 4, "y": U},
 "solids": S, "oneway": O, "hazards": HZ, "breakables": BR, "gate": GATE, "checkpoints": CP, "pickups": PK, "enemies": EN,
 "boss": {"kind": "smith", "x": 254, "y": U, "arena": [232, 260], "trigger": 235, "checkpoint": "cp3"},
 "prompts": PR, "lore": LO, "decor": DC,
 "npcs": [{"id": "smithboy", "x": 12, "y": U, "look": "apprentice", "name": "THE APPRENTICE", "pages": [
  ["MASTER MADE THEM ALL. THE CROWNS. THE CHAINS.", "THE AXE ON YOUR BACK. HE WEPT QUENCHING IT."],
  ["HE CANNOT STOP. THE FORGE IS HIS HEART NOW.", "WHEN HIS APRON BURNS, KEEP MOVING. HE GETS ANGRY."],
  ["GO DOWN THE SLAG STAIR, THEN CLIMB THE SHAFT.", "THE GALLERY IS BEYOND. HIS DOOR IS BEYOND THAT."]],
  "after": [["THE HAMMER IS DOWN. I HEARD IT HIT THE FLOOR.", "THE LAST CROWN IS ON THE KING'S HEAD. GO."]]}],
}
json.dump(stage, open('data/stage04.json', 'w'), indent=1)
print('ok', len(S), 'solids', len(EN), 'enemies')
