#!/usr/bin/env python3
"""Generates data/stage02.json (THE HOLLOW, M9 rebuild). Run: python3 tools/gen_hollow.py
Grid based: start full of rock, carve rooms, add ledges. Six areas: Shaft, Sunken Nave, Fallen King's Chasm,
Crimson Archive, Drowned Vault, Regent's Antechamber + arena. Old ids kept for save compatibility: frag1..frag5, ves2, cp0..cp5."""
import json
W, H = 360, 52
G = [[1] * W for _ in range(H)]          # 0 empty, 1 rock (hollow), 2 masonry (crypt)
O, HZ, BR, EN, PK, CP, DC, LO, PR = [], [], [], [], [], [], [], [], []
def carve(x0, y0, x1, y1):
    for y in range(y0, y1 + 1):
        for x in range(x0, x1 + 1): G[y][x] = 0
def fill(x0, y0, x1, y1, v=1):
    for y in range(y0, y1 + 1):
        for x in range(x0, x1 + 1): G[y][x] = v
def one(x, y, w): O.append({"r": [x, y, w], "theme": "crypt"})
def spikes(x, y, w): HZ.append({"type": "spikes", "r": [x, y, w, 1]})
def fire(x, y, w): HZ.append({"type": "fire", "r": [x, y, w, 1]})
def enemy(t, x, y, pat=None):
    e = {"type": t, "x": x, "y": y}
    if pat: e["patrol"] = pat
    EN.append(e)
def deco(t, x, y, **k): DC.append({"t": t, "x": x, "y": y, **k})
def secret(id, x, y, w, h, hp=3): BR.append({"id": id, "r": [x, y, w, h], "hp": hp, "secret": True})
def brk(id, x, y, w, h, hp=3): BR.append({"id": id, "r": [x, y, w, h], "hp": hp})


# ============ A. THE SHAFT (x0..50): dangerous descent, spikes below, a gargoyle in the dark
carve(1, 4, 29, 31)
fill(1, 10, 9, 11); fill(0, 12, 9, 31)
for (x, y) in [(11, 13), (18, 16), (11, 19), (18, 22), (11, 25), (18, 28)]: one(x, y, 4)
spikes(12, 31, 12)
carve(30, 28, 51, 31)                      # corridor (floor row 32)
fill(52, 33, 53, 33, 2)

# ============ B. THE SUNKEN NAVE (x54..113): tall hall, one gallery, altar dais, hidden cell
carve(54, 14, 113, 33)
carve(52, 28, 53, 32)
fill(80, 32, 93, 33, 2); fill(78, 33, 79, 33, 2)
one(54, 32, 3); one(58, 30, 3)
one(61, 28, 53)                            # gallery x61..113 (floor row 28)
secret("cell_wall", 114, 24, 1, 4)
carve(115, 24, 122, 27); fill(114, 28, 123, 29, 2)       # hidden cell (floor row 28)
carve(114, 30, 121, 33); fill(114, 34, 121, 51, 2)       # door to the chasm (floor row 34)

# ============ C. THE FALLEN KING'S CHASM (x122..178): bridges over a void, island arena, overlook
carve(122, 4, 178, 51)
fill(117, 34, 121, 51, 2)
for (x, y, w) in [(122, 35, 3), (127, 36, 2), (131, 36, 2)]: one(x, y, w)
fill(134, 36, 157, 40); fill(137, 41, 154, 43)           # island floor row 36
for (x, y, w) in [(160, 35, 2), (165, 34, 2)]: one(x, y, w)
fill(169, 34, 181, 51, 2)                  # east rim (top row 34)
carve(179, 30, 181, 33)                    # door into the archive
for (x, y) in [(122, 32), (126, 30), (122, 28), (126, 26), (122, 24), (126, 22), (122, 20), (126, 18)]: one(x, y, 3)
one(122, 16, 10)                           # overlook platform (row 16)
carve(116, 12, 121, 15)                    # overlook recess: broken kings
brk("shortcut_wall", 115, 14, 1, 2, 2)     # cracked wall: opens a drop into the nave roof; visible, not secret
carve(105, 14, 114, 15)                    # tunnel (joins the nave cavity)

# ============ D. THE CRIMSON ARCHIVE (x182..236)
carve(182, 10, 236, 33)
fill(182, 34, 236, 51, 2)
one(184, 32, 3); one(189, 30, 3); one(194, 28, 3)
one(197, 26, 30)                           # stack 1 (row 26)
one(200, 24, 3)
one(204, 22, 32)                           # stack 2 (row 22) x204..235
carve(237, 18, 246, 21); fill(237, 22, 246, 23, 2)
secret("archive_wall", 236, 18, 1, 4)      # hidden reading room
# stairs down to the vault
carve(230, 34, 241, 41)
fill(232, 36, 233, 47, 2); fill(234, 38, 235, 47, 2); fill(236, 40, 237, 47, 2)

# ============ E. THE DROWNED VAULT (x238..292)
carve(238, 34, 292, 41); fill(238, 42, 292, 51, 2)
carve(256, 42, 259, 46)                    # flooded pit
fill(256, 47, 259, 47, 2); spikes(256, 46, 4)
carve(268, 42, 270, 46); fill(268, 47, 270, 47, 2)       # secret-pit
secret("vault_wall", 271, 44, 1, 3)
carve(272, 44, 279, 46)
one(244, 39, 6); one(262, 38, 10); one(278, 38, 6)

# ============ F. ANTECHAMBER + ARENA (x293..359)
carve(293, 18, 359, 41); fill(293, 42, 299, 47, 2)
for (x, y) in [(294, 40), (298, 38), (294, 36), (298, 34), (294, 32), (298, 30), (294, 28), (298, 26), (300, 24)]: one(x, y, 3)
fill(303, 22, 359, 51, 2)
carve(293, 4, 359, 21); fill(293, 0, 359, 3, 2)
fill(0, 0, 0, H - 1); fill(W - 1, 0, W - 1, H - 1, 2)
fill(0, 0, W - 1, 3)


# ============================================================ CONTENT
GATE = {"id": "bossgate", "r": [321, 17, 1, 5]}
MINIGATE = {"id": "minigate", "r": [157, 31, 1, 5]}
# ---- checkpoints (6, same order and ids as before: old saves resume sensibly)
CP += [{"id": "cp0", "x": 4, "y": 10, "name": "THE SHAFT"}, {"id": "cp1", "x": 86, "y": 32, "name": "NAVE ALTAR"},
       {"id": "cp2", "x": 137, "y": 36, "name": "THE KING'S ISLE"}, {"id": "cp3", "x": 186, "y": 34, "name": "ARCHIVE DESK"},
       {"id": "cp4", "x": 241, "y": 42, "name": "THE DROWNED VAULT"}, {"id": "cp5", "x": 305, "y": 22, "name": "ANTECHAMBER"}]
# ---- enemies: few, each placed for a reason
enemy('gargoyle', 18, 4)                       # the shaft: hangs over the spike carpet, drops when you pass under
enemy('penitent', 40, 32, [34, 48])            # corridor guard: first taste of the chain flail
enemy('penitent', 68, 34, [63, 76])            # nave: a lash that reaches under the gallery ...
enemy('archer', 71, 28)                        # ... covered by an archer on the gallery
enemy('bulwark', 104, 34)                      # shield wall at the nave door: the flank lesson
enemy('gargoyle', 97, 14)                      # leaves the altar behind you: look up
enemy('archer', 173, 34)                       # east rim: covers the last bridge
enemy('chainwarden', 151, 36)                  # MINIBOSS
enemy('bulwark', 211, 34)                      # archive: floor guard
enemy('archer', 214, 26)                       # stack 1 overlook
enemy('archer', 222, 22)                       # stack 2 overlook
enemy('gargoyle', 226, 10)                     # ceiling of the reading wing
enemy('penitent', 250, 42, [246, 255])         # vault: the drowned congregation
enemy('gargoyle', 262, 34)
enemy('gargoyle', 276, 34)
enemy('bulwark', 285, 42)                      # the last wall before the climb
# ---- pickups
for x, y in ((4, 32), (66, 28), (131, 16), (170, 34), (216, 26), (244, 22), (284, 46), (310, 22)): PK.append({"type": "heal", "x": x, "y": y})
PK += [
 {"type": "fragment", "id": "frag1", "x": 8, "y": 32, "lines": ["THE SHAFT WAS DUG TO BURY A KING.", "THE KINGS LOOKED UP. THEN THEY LOOKED DOWN."]},
 {"type": "fragment", "id": "frag2", "x": 63, "y": 28, "lines": ["A PENITENT'S LETTER, STAINED:", "I CARRY THE CHAIN FOR THE KING WHO COULD NOT."]},
 {"type": "fragment", "id": "frag3", "x": 128, "y": 16, "lines": ["CARVED INTO SIX BROKEN THRONES: ONE KING PER THRONE.", "SIX ABOVE. ONE BELOW. THE SEAL NEEDS SEVEN."]},
 {"type": "fragment", "id": "frag4", "x": 243, "y": 22, "lines": ["THE ARCHIVIST'S LAST ENTRY:", "THE REGENT TORE HIS VEIL. HE SAW THE SEAL. HE KEPT IT."]},
 {"type": "fragment", "id": "frag5", "x": 309, "y": 22, "lines": ["WRITTEN ON THE DOOR, IN ASH:", "HE WAITS FOR HIS CROWN. HE WILL TAKE YOURS."]},
 {"type": "fragment", "id": "frag6", "x": 118, "y": 28, "lines": ["SCRATCHED INTO THE CELL WALL:", "THE KINGS BURIED THEIR BROTHER. THEN THEY SWORE TO KEEP HIM BURIED."]},
 {"type": "fragment", "id": "frag7", "x": 275, "y": 46, "lines": ["A SMITH'S NOTE, WATER-SWOLLEN:", "THE SEVENTH CROWN FITS NO KING. IT WAS CAST FOR WHOEVER BREAKS THE OATH."]},
 {"type": "vessel", "id": "ves2", "x": 121, "y": 28},
 {"type": "vessel", "id": "ves2b", "x": 277, "y": 46},
]
# ---- lore signs
LO += [
 {"x": 2, "w": 4, "text": ["THE HOLLOW.  WHERE THE KINGS BURIED WHAT THEY FEARED.", "THE BELL ABOVE TOLLED FOR THIS PLACE ALONE."]},
 {"x": 33, "w": 4, "text": ["NOT A GRAVE: A LOCK.  THE KINGS DUG DOWN TO TURN A KEY.", "EACH OF THEM LEFT A LINK BEHIND."]},
 {"x": 57, "w": 4, "text": ["THE NAVE OF THE FIRST CONGREGATION.", "THEY KNELT UNTIL THE STONE REMEMBERED THEM."]},
 {"x": 106, "w": 5, "text": ["THE PENITENTS PRAYED TO THE EASTERN WALL.", "NONE WERE EVER SEEN TO LEAVE."]},
 {"x": 118, "w": 3, "text": ["THE KING FELL BEFORE THE OATH WAS SWORN.", "SIX CHAINS WERE CAST TO HOLD WHAT REMAINED OF HIM."]},
 {"x": 138, "w": 4, "text": ["HIS GAOLER KEEPS COUNT OF EVERY LINK.", "HE HAS NEVER LOST ONE.  HE WILL NOT LOSE YOU."]},
 {"x": 170, "w": 4, "text": ["SIX THRONES ABOVE, EACH A KING WHO SWORE.", "THE SEVENTH SAT HERE, AND WAS NEVER ASKED."]},
 {"x": 184, "w": 4, "text": ["THE CRIMSON ARCHIVE.  EVERY OATH IS WRITTEN HERE.", "NO OATH WAS EVER MEANT TO BE READ ALOUD."]},
 {"x": 228, "w": 5, "text": ["A SHELF WITH ONE BOOK MISSING.", "THE GAP IS SHAPED LIKE A HAND. A SMALL ONE."]},
 {"x": 246, "w": 4, "text": ["THE DROWNED VAULT.  THE WATER WAS NEVER WATER.", "THE DEEPER YOU WALK, THE WARMER IT RUNS."]},
 {"x": 305, "w": 5, "text": ["A MASK OF WEEPING STONE WATCHES THE DOOR.", "BEYOND IT, THE REGENT KEEPS HIS VIGIL."]},
]
PR += [{"x": 13, "w": 4, "text": "SOMETHING HANGS IN THE DARK.  LOOK UP."},
       {"x": 96, "w": 5, "text": "SHIELDS TURN SLOWLY.  PARRY THE BASH, OR GET BEHIND."},
       {"x": 56, "w": 4, "text": "THIS PLACE KEEPS SECRETS.  STRIKE WHAT LOOKS WHOLE."},
       {"x": 138, "w": 4, "text": "A GAOLER WAKES HERE.  GOLD FLASH: PARRY.  RED FLASH: DASH OR JUMP."}]
# ---- decor (types in world_art_hollow.js)
for x in (6, 24): deco('brazier', x, 10) if x < 10 else None
deco('statue', 4, 32, v=0); deco('banner', 26, 4, len=9); deco('chains', 15, 4, len=7); deco('chains', 26, 4, len=11)
deco('lightshaft', 14, 4, w=5, h=26); deco('column', 36, 32, h=4, v=1); deco('column', 46, 32, h=4, v=0); deco('brazier', 42, 32)
for x in (58, 66, 74, 98, 106): deco('column', x, 34, h=20, v=(x % 3))
deco('arch', 56, 34, w=9, h=12); deco('arch', 100, 34, w=9, h=12)
deco('altar', 84, 32); deco('brazier', 80, 32); deco('brazier', 91, 32); deco('banner', 84, 14, len=14); deco('banner', 70, 14, len=10)
deco('chains', 62, 14, len=8); deco('chains', 104, 14, len=9); deco('sarcophagus', 72, 34, v=1); deco('bones', 66, 34); deco('bones', 108, 34)
deco('shelves', 118, 28, w=2); deco('statue', 116, 28, v=1)
deco('kingstatue', 123, 36, v=0)   # placeholder removed below
DC.pop()
# chasm
deco('colossus', 140, 30)
for i, x in enumerate((128, 134, 140, 146, 152, 158)): deco('chains', x, 4, len=19 + (i % 3) * 2)
deco('brazier', 136, 36); deco('brazier', 155, 36); deco('bones', 144, 36); deco('bones', 148, 36)
for i, x in enumerate((119, 123, 127, 131)): pass
for i, x in enumerate((117, 120, 123, 126, 129, 132)): deco('kingstatue', x, 16, v=i)
deco('brazier', 119, 34)
# archive
deco('bookwall', 188, 34, w=6, h=7); deco('bookwall', 200, 34, w=8, h=7); deco('bookwall', 214, 34, w=6, h=7)
deco('desk', 185, 34); deco('brazier', 184, 34)
deco('bookwall', 208, 26, w=6, h=5); deco('bookwall', 222, 26, w=5, h=5); deco('bookwall', 210, 22, w=7, h=4)
deco('chains', 196, 10, len=8); deco('banner', 192, 10, len=10); deco('banner', 218, 10, len=11); deco('column', 202, 34, h=14, v=2); deco('column', 232, 34, h=14, v=0)
deco('lectern', 240, 22); deco('bookwall', 244, 22, w=2, h=4); deco('brazier', 238, 22)
# vault
deco('column', 244, 42, h=8, v=2); deco('column', 262, 42, h=8, v=1); deco('column', 286, 42, h=8, v=0)
deco('arch', 248, 42, w=9, h=7); deco('arch', 272, 42, w=9, h=7); deco('brazier', 252, 42); deco('brazier', 282, 42)
deco('water', 238, 41, w=55, h=7)
deco('sarcophagus', 276, 42, v=1); deco('bones', 290, 42); deco('lectern', 274, 46)
# antechamber + arena
for x in (306, 312): deco('brazier', x, 22)
deco('giantface', 306, 22, w=10); deco('column', 324, 22, h=15, v=0); deco('column', 336, 22, h=15, v=1)
deco('throne', 352, 22); deco('brazier', 330, 22); deco('brazier', 346, 22); deco('chains', 330, 4, len=8); deco('banner', 340, 4, len=11)
NPCS = [
 {"id": "hermit", "x": 7, "y": 10, "look": "hermit", "name": "THE LAMPLIGHTER", "pages": [
   ["THE REGENT WAS THE KING'S VOICE. HIS VEIL HID A FACE", "THAT HAD LEARNED TO WEEP.", "HE READ OUT EVERY NAME THE OATH TOOK."],
   ["SIX KINGS SAT ABOVE. THE SEVENTH WAS BURIED HERE, ALIVE.", "THE OATH IS THE LOCK. THE NAMES ARE THE TEETH OF THE KEY."],
   ["GO DOWN. THE GAOLER HOLDS THE CHASM. THE REGENT HOLDS THE REST.", "ASK HIM HER NAME. HE WILL TELL YOU. HE ALWAYS DID."]],
  "after": [["THE VEIL IS TORN. HE KEPT COUNT TO THE END.", "THE ROAD NOW LEADS TO THE FOUNDRY."]]},
 {"id": "shade", "x": 241, "y": 22, "look": "pilgrim", "name": "THE ARCHIVIST'S SHADE", "hidden": True, "pages": [
   ["YOU FOUND THE ROOM. GOOD. NO ONE ELSE WAS MEANT TO.", "I WROTE EVERY NAME THE REGENT READ. I KEPT THE LAST PAGE."],
   ["IT IS NOT HERE. HE TOOK IT BACK. HE READS IT TO HIMSELF.", "A CHILD'S NAME, IN A HAND I KNEW. A HAND THAT SIGNS ORDERS."],
   ["HE WILL TELL YOU WHOSE HAND. MAKE HIM FINISH THE SENTENCE."]],
  "after": [["THEN YOU KNOW. I AM SORRY. I WROTE IT DOWN AND DID NOTHING.", "GO ON. THE SEAL IS NOT YET WHOLE."]]},
]
stage = {
 "id": "stage02", "no": 2, "name": "THE HOLLOW", "subtitle": "STAGE 02", "art": "hollow", "music": "hollow", "shadeFrom": 6,
 "width": W, "height": H, "playerStart": {"x": 4, "y": 10},
 "solids": None, "oneway": O, "hazards": HZ, "breakables": BR, "gate": GATE, "miniGate": MINIGATE, "checkpoints": CP, "pickups": PK, "enemies": EN,
 "boss": {"kind": "regent", "x": 345, "y": 22, "arena": [322, 358], "trigger": 326, "checkpoint": "cp5"},
 "miniboss": {"id": "chainwarden", "arena": [134, 157], "trigger": 143},
 "prompts": PR, "lore": LO, "decor": DC, "npcs": NPCS,
}
# ---- export solids: horizontal runs merged vertically
def export():
    S = []
    def theme(x):
        return 'crypt' if (52 <= x <= 116 or 182 <= x < W) else 'hollow'
    for th_pass in (1,):
        pass
    runs = {}
    out = []
    for y in range(H):
        x = 0
        while x < W:
            if G[y][x]:
                x0 = x
                th = theme(x)
                while x < W and G[y][x] and theme(x) == th: x += 1
                out.append((x0, y, x - x0, th))
            else: x += 1
    # merge identical runs vertically
    out.sort(key=lambda r: (r[0], r[2], r[3], r[1]))
    merged = []
    for r in out:
        if merged and merged[-1][0] == r[0] and merged[-1][2] == r[2] and merged[-1][3] == r[3] and merged[-1][1] + merged[-1][4] == r[1]:
            merged[-1][4] += 1
        else: merged.append([r[0], r[1], r[2], r[3], 1])
    return [{"r": [x, y, w, h], "theme": th} for (x, y, w, th, h) in merged]

S = export()
stage['solids'] = S
json.dump(stage, open('data/stage02.json', 'w'), indent=1)
print('ok', len(S), 'solids', len(EN), 'enemies')
import sys
if '--ascii' in sys.argv:
    for y in range(H): print(''.join('#' if G[y][x] else '.' for x in range(W)))
