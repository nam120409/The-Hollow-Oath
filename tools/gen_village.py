#!/usr/bin/env python3
"""Rebuilds data/stage01.json from tools/stage01.base.json: height 16 -> 28, an underground CATACOMB branch under the village
(entered by dropping into the three open graves, exited by ladders of ledges), a rooftop route, a miniboss, a permanent health vessel and a new checkpoint.
Run: python3 tools/gen_village.py"""
import json
s = json.load(open('tools/stage01.base.json'))
H, F, CF = 28, 12, 22          # level height, surface floor row, catacomb floor row
s['height'] = H
# --- ground: keep ordinary shapes, but hollow out the earth under x32..152
old = [x for x in s['solids'] if not (x['r'][1] == F and x['r'][3] == 4)]      # drop the five flat ground slabs
G = lambda x, y, w, h, th='earth': {"r": [x, y, w, h], "theme": th}
ground = [
    G(0, F, 32, H - F),                    # left mass (start village)
    G(35, F, 24, 2), G(64, F, 60, 2), G(124, F, 26, 2),   # roof plates over the catacomb (surface keeps its three open graves 32-34, 59-63, 150-152)
    G(32, CF, 121, H - CF),                # catacomb floor x32..152
    G(153, F, 31, H - F), G(184, F, 68, H - F, 'stone'),
]
s['solids'] = ground + old
# --- exits: ladders of one-way ledges under each grave, so the catacomb is never a trap
ow = s['oneway']
def one(x, y, w): ow.append({"r": [x, y, w], "theme": "wood"})
one(33, 19, 2); one(32, 16, 2); one(33, 13, 2)             # grave A
one(59, 19, 3); one(62, 16, 2); one(60, 13, 3)             # grave B
one(146, 19, 4); one(150, 16, 3); one(150, 13, 3)          # grave C (lands you beside the Village Well)
# --- rooftop route (surface, over the soldier gauntlet): reached from the ruin block at x100
one(96, 8, 4); one(102, 6, 6); one(110, 4, 5); one(118, 6, 5); one(124, 8, 4)
# --- catacomb: low altars and a raised ossuary shelf to fight around
for x, w in ((54, 3), (76, 3), (108, 3)): s['solids'].append(G(x, CF - 2, w, 2, 'ruin'))
one(84, 18, 6); one(124, 18, 6)
s['hazards'].append({"type": "spikes", "r": [66, CF - 1, 3, 1]})
# --- checkpoints (ordered by route position; ids unique)
cps = s['checkpoints']
cps.insert(2, {"id": "cpO", "x": 96, "y": CF, "name": "THE OSSUARY"})
# --- enemies: few, deliberate, and one elite
E = s['enemies']
for t, x, y, pat in (('soldier', 44, CF, [38, 52]), ('hound', 66, CF, None), ('priest', 88, 18, None), ('archer', 128, 18, None), ('bulwark', 138, CF, [132, 146])):
    e = {"type": t, "x": x, "y": y}
    if pat: e["patrol"] = pat
    E.append(e)
# --- pickups
P = s['pickups']
P += [{"type": "heal", "x": 50, "y": CF}, {"type": "heal", "x": 100, "y": CF}, {"type": "heal", "x": 112, "y": 4},
      {"type": "fragment", "id": "v1f1", "x": 106, "y": 6, "lines": ["A GRAVEDIGGER'S TALLY CUT INTO THE BEAM:", "EVERY NAME ON THE BELL, AND ONE LEFT BLANK.", "THE BLANK IS HERS."]},
      {"type": "fragment", "id": "v1f2", "x": 143, "y": CF, "lines": ["THE FIRST GRAVES WERE DUG FOR THE KINGS' OWN GUARDS.", "THE OATH TOOK THEM FIRST. THEY STILL STAND WATCH."]},
      {"type": "vessel", "id": "ves1", "x": 149, "y": CF}]
# --- lore and prompts for the branch (prompts appended so existing tutorial keys 1:0..1:11 stay valid)
s['lore'] += [{"x": 38, "w": 4, "text": ["BELOW THE VILLAGE, THE CATACOMBS.", "THE DEAD OF HOLLOWMERE WALK HERE, STILL KEEPING WATCH."]},
              {"x": 94, "w": 4, "text": ["A LANTERN BURNS ON THE OSSUARY WALL.", "SOMEONE KEEPS IT LIT FOR THE LOST."]},
              {"x": 132, "w": 4, "text": ["THE BULWARK DID NOT KNEEL. HE STILL GUARDS THE WAY UP.", "BREAK HIS GUARD, THEN HIS BODY."]}]
# --- decor for the catacomb (village decor types only)
D = s['decor']
for x in (40, 70, 96, 120, 144): D.append({"t": "brazier", "x": x, "y": CF})
for x in (46, 80, 114): D.append({"t": "grave", "x": x, "y": CF})
for x, t in ((58, 'statue'), (102, 'shrine'), (134, 'statue')): D.append({"t": t, "x": x, "y": CF})
for x in (90, 126): D.append({"t": "rubble", "x": x, "y": CF})
s['caves'] = [[32, 12, 121, 10]]    # renderer draws a dark masonry backdrop here so the catacomb never shows the open sky
json.dump(s, open('data/stage01.json', 'w'), separators=(',', ':'))
print('stage01 rebuilt:', len(s['solids']), 'solids', len(E), 'enemies')
