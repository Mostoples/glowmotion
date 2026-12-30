"""Bind-pose skeleton of the coach. Metres, y up, z forward, +x = character left (= screen right)."""
import numpy as np
D = np.array([.819, -.574, 0.])              # arm direction in the bind pose
SH = np.array([.168, 1.392, -.012]); EL = SH + .268 * D; WR = EL + .243 * D
J = [('hips', None, (0, .93, 0)), ('spine1', 'hips', (0, 1.03, -.004)), ('spine2', 'spine1', (0, 1.15, -.010)),
     ('chest', 'spine2', (0, 1.27, -.014)), ('neck', 'chest', (0, 1.435, -.018)), ('head', 'neck', (0, 1.515, -.002)),
     ('hairB', 'head', (0, 1.60, -.075)), ('hairF', 'head', (.02, 1.70, .055)), ('hairL', 'head', (.075, 1.62, 0)), ('hairR', 'head', (-.075, 1.62, 0))]
for s, S in ((1, 'L'), (-1, 'R')):
    m = np.array([s, 1, 1])
    J += [('clav' + S, 'chest', m * (.022, 1.405, .01)), ('uarm' + S, 'clav' + S, m * SH), ('uarmT' + S, 'uarm' + S, m * (SH + .12 * D)),
          ('elb' + S, 'uarmT' + S, m * EL), ('farm' + S, 'uarmT' + S, m * EL), ('farmT' + S, 'farm' + S, m * (EL + .12 * D)), ('hand' + S, 'farmT' + S, m * WR),
          ('fing' + S, 'hand' + S, m * (WR + .088 * D)), ('fingB' + S, 'fing' + S, m * (WR + .124 * D)), ('fingC' + S, 'fingB' + S, m * (WR + .149 * D)), ('thumb' + S, 'hand' + S, m * (WR + .035 * D + (0, 0, .024))),
          ('thigh' + S, 'hips', m * (.088, .90, 0)), ('hipH' + S, 'hips', m * (.088, .90, 0)), ('shin' + S, 'thigh' + S, m * (.10, .49, .008)), ('kneeH' + S, 'thigh' + S, m * (.10, .49, .008)),
          ('foot' + S, 'shin' + S, m * (.105, .085, -.015)), ('toe' + S, 'foot' + S, m * (.112, .024, .105))]
NAMES = [j[0] for j in J]; IDX = {n: i for i, n in enumerate(NAMES)}
POS = np.array([j[2] for j in J], float); PAR = [None if j[1] is None else IDX[j[1]] for j in J]
def P(n): return POS[IDX[n]]
