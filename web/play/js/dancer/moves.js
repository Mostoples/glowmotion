// Choreography data. Everything is written for one side and mirrored at build time.
// Arm key: hand [out, up, forward] in arm lengths from the shoulder, then stick direction [out, up, forward].
const A = {
  low: [.34, -.62, .40, .45, .62, .62], hip: [.30, -.50, .52, .30, .88, .36], guard: [.34, -.30, .58, .58, .80, .14],
  out: [.72, .10, .38, .74, .66, .10], outLow: [.64, -.42, .36, .95, -.10, .28], outHigh: [.60, .56, .30, .55, .83, .02],
  v: [.42, .72, .28, .42, .90, .06], high: [.20, .84, .28, .16, .98, .08], back: [.42, -.80, -.22, .70, -.30, -.62],
  cross: [-.40, -.12, .74, -.45, .88, .15], crossLow: [-.26, -.56, .66, -.50, -.72, .48], push: [.30, -.04, .88, .52, .84, .16],
  chest: [.44, -.08, .48, .38, .92, .10], round: [.62, .30, .50, -.20, .97, .12], fold: [.44, -.34, .48, .62, .76, .16],
};
export const ARM = A;
const H = .155; // half stance

/* A move: 8 counts.
 steps: [count, foot 'L'|'R', x, z, yaw, type]  type: 'f' full step, 't' ball touch, 'h' heel dig, 'p' pivot in place, 'k' low knee lift
        x is the ankle position (character left is +). Every move starts and ends in the home stance.
 sway:  weight keys [count, -1 (R) .. 1 (L)] for planted moves (otherwise derived from the steps)
 arms:  { period, L: [[count, shape]...], R | alt: shift in counts | sym }
 b: bounce depth (m); body(c): extras {yaw, cy, cr, cp, hr, hy, shL, shR, pr, pz} */
const pi = Math.PI, sin = Math.sin, cos = Math.cos, home = [['L', H, 0], ['R', -H, 0]];
export const MOVES = {
  sway: { sets: 'calm groove tutorial', b: .032, sway: [[0, -.9], [2, .9], [4, -.9], [6, .9], [7.4, -.95], [8.5, 0]], steps: [[1, 'L', .25, 0, .32, 'f'], [8, 'L', H, 0, .2, 'f']],
    arms: { period: 4, L: [[1, 'hip'], [3, 'outLow']], alt: 2 }, body: (c) => ({ pr: .07 * sin(c * pi / 2), cr: -.10 * sin(c * pi / 2) }) },
  stepTouch: { sets: 'calm groove bright tutorial', b: .050, steps: [[1, 'R', -.36, 0, -.2, 'f'], [2, 'L', -.12, .02, .1, 't'], [3, 'L', .36, 0, .2, 'f'], [4, 'R', .12, .02, -.1, 't'], [5, 'R', -.36, 0, -.2, 'f'], [6, 'L', -.12, .02, .1, 't'], [7, 'L', H, 0, .2, 'f'], [8, 'R', -H, 0, -.2, 'f']],
    arms: { period: 2, L: [[0, 'guard'], [1, 'fold']], sym: 1 }, body: (c) => ({ cy: .10 * sin(c * pi / 2), shL: .3 * Math.max(0, cos(c * pi)), shR: .3 * Math.max(0, cos(c * pi)) }) },
  reachUp: { sets: 'calm groove tutorial', b: .034, sway: [[0, -.9], [2, .85], [4, -.85], [6, .85], [7.4, -.95], [8.5, 0]], steps: [[1, 'L', .25, 0, .32, 'f'], [8, 'L', H, 0, .2, 'f']],
    arms: { period: 4, L: [[1, 'high'], [3, 'hip']], alt: 2 }, body: (c) => ({ cr: .12 * sin(c * pi / 2), pr: .06 * sin(c * pi / 2), hr: -.05 * sin(c * pi / 2) }) },
  lowSweep: { sets: 'calm groove bright', b: .070, steps: [[1, 'L', .30, 0, .35, 'f'], [8, 'L', H, 0, .2, 'f']], sway: [[0, -.8], [2, .55], [4, -.55], [6, .55], [7.3, -.9], [8.4, 0]],
    arms: { period: 4, L: [[0, 'outLow'], [1, 'crossLow'], [2, 'outLow'], [3, 'fold']], alt: 2 }, body: (c) => ({ cp: .10, cy: .22 * sin(c * pi / 2), yaw: .08 * sin(c * pi / 2) }) },
  crossStep: { sets: 'groove bright', b: .050, steps: [[1, 'L', -.10, .20, -.15, 'f'], [2, 'R', -.34, 0, -.2, 'f'], [3, 'L', .16, 0, .2, 'f'], [4, 'R', -.12, 0, -.2, 'f'], [5, 'R', .10, .20, .15, 'f'], [6, 'L', .34, 0, .2, 'f'], [7, 'R', -.16, 0, -.2, 'f'], [8, 'L', H, 0, .2, 'f']],
    arms: { period: 4, L: [[1, 'fold'], [2, 'out'], [3, 'cross'], [4, 'out']], alt: 2 }, body: (c) => ({ cy: -.24 * sin(c * pi / 4), yaw: -.10 * sin(c * pi / 4) }) },
  grapevine: { sets: 'calm groove bright', b: .044, steps: [[1, 'R', -.32, .04, -.2, 'f'], [2, 'L', -.36, -.20, .1, 'f'], [3, 'R', -.52, .02, -.2, 'f'], [4, 'L', -.28, .02, .1, 't'], [5, 'L', -.06, .04, .2, 'f'], [6, 'R', -.02, -.20, -.1, 'f'], [7, 'L', H, 0, .2, 'f'], [8, 'R', -H, 0, -.2, 'f']],
    arms: { period: 4, L: [[0, 'fold'], [1, 'out'], [2, 'round'], [3, 'out']], sym: 1 }, body: (c) => ({ cy: .12 * sin(c * pi) }) },
  armWave: { sets: 'calm groove tutorial', b: .032, sway: [[0, -.9], [2, .7], [4, -.7], [6, .7], [7.4, -.95], [8.5, 0]], steps: [[1, 'L', .25, 0, .32, 'f'], [8, 'L', H, 0, .2, 'f']], wave: 1,
    arms: { period: 4, L: [[0, 'out'], [2, 'out']], sym: 1 }, body: (c) => ({ cr: .09 * sin(c * pi / 2 + 2.2), shL: .5 * sin(c * pi / 2), shR: -.5 * sin(c * pi / 2) }) },
  pivot: { sets: 'groove bright', b: .050, steps: [[1.5, 'L', H, 0, .75, 'p'], [1.5, 'R', -H, 0, .25, 'p'], [3.5, 'L', H, 0, -.25, 'p'], [3.5, 'R', -H, 0, -.75, 'p'], [5.5, 'L', H, 0, .75, 'p'], [5.5, 'R', -H, 0, .25, 'p'], [7.5, 'L', H, 0, .2, 'p'], [7.5, 'R', -H, 0, -.2, 'p']], sway: [[1.5, .4], [3.5, -.4], [5.5, .4], [7.5, 0]],
    arms: { period: 4, L: [[1.5, 'push'], [3.5, 'fold']], alt: 2 }, body: (c) => ({ yaw: .42 * sin((c - .5) * pi / 2) * sin(Math.min(1, c / 8) * pi) ** .5, cy: -.12 * sin((c - .5) * pi / 2) }) },
  groove: { sets: 'groove bright tutorial', b: .070, sway: [[0, -.9], [2, .6], [4, -.6], [6, .6], [7.4, -.95], [8.5, 0]], steps: [[1, 'L', .25, 0, .32, 'f'], [8, 'L', H, 0, .2, 'f']],
    arms: { period: 2, L: [[0, 'hip'], [1, 'chest']], alt: 1 }, body: (c) => ({ cy: .16 * sin(c * pi), cp: .05 + .05 * cos(c * 2 * pi), shL: .4 * sin(c * pi), shR: -.4 * sin(c * pi) }) },
  heelDig: { sets: 'calm groove bright tutorial', b: .058, steps: [[1, 'R', -.16, .20, -.25, 'h'], [2, 'R', -H, 0, -.2, 'f'], [3, 'L', .16, .20, .25, 'h'], [4, 'L', H, 0, .2, 'f'], [5, 'R', -.16, .20, -.25, 'h'], [6, 'R', -H, 0, -.2, 'f'], [7, 'L', .16, .20, .25, 'h'], [8, 'L', H, 0, .2, 'f']],
    arms: { period: 2, L: [[0, 'hip'], [1, 'push']], sym: 1 }, body: (c) => ({ cp: -.05 * (1 - cos(c * pi)) / 2, cy: .10 * sin(c * pi / 2) }) },
  boxStep: { sets: 'calm groove bright', b: .058, steps: [[1, 'R', -.12, .22, -.15, 'f'], [2, 'L', .16, .22, .2, 'f'], [3, 'R', -.14, -.10, -.2, 'f'], [4, 'L', H, -.10, .2, 'f'], [5, 'R', -.12, .22, -.15, 'f'], [6, 'L', .16, .22, .2, 'f'], [7, 'R', -H, 0, -.2, 'f'], [8, 'L', H, 0, .2, 'f']],
    arms: { period: 4, L: [[0, 'low'], [1, 'push'], [2, 'v'], [3, 'out']], sym: 1 }, body: (c) => ({ cp: .06 * cos(c * pi / 2) }) },
  kneeLift: { sets: 'bright', b: .055, steps: [[1, 'R', -H, .08, -.1, 'k'], [2, 'R', -H, 0, -.2, 'f'], [3, 'L', H, .08, .1, 'k'], [4, 'L', H, 0, .2, 'f'], [5, 'R', -H, .08, -.1, 'k'], [6, 'R', -H, 0, -.2, 'f'], [7, 'L', H, .08, .1, 'k'], [8, 'L', H, 0, .2, 'f']],
    arms: { period: 4, L: [[1, 'high'], [2, 'chest'], [3, 'hip'], [4, 'chest']], alt: 2 }, body: (c) => ({ cy: -.16 * sin(c * pi / 2) }) },
  chestCircle: { sets: 'calm groove', b: .03, sway: [[0, -.9], [2, .6], [4, -.6], [6, .6], [7.4, -.95], [8.5, 0]], steps: [[1, 'L', .25, 0, .32, 'f'], [8, 'L', H, 0, .2, 'f']],
    arms: { period: 4, L: [[0, 'fold'], [2, 'round']], sym: 1 }, body: (c) => ({ cr: .12 * sin(c * pi / 2), cp: .10 * cos(c * pi / 2), pz: -.02 * cos(c * pi / 2) }) },
  sideLunge: { sets: 'bright groove', b: .05, steps: [[1, 'L', .44, 0, .4, 'f'], [2, 'L', H, 0, .2, 'f'], [3, 'R', -.44, 0, -.4, 'f'], [4, 'R', -H, 0, -.2, 'f'], [5, 'L', .44, 0, .4, 'f'], [6, 'L', H, 0, .2, 'f'], [7, 'R', -.44, 0, -.4, 'f'], [8, 'R', -H, 0, -.2, 'f']],
    arms: { period: 4, L: [[0, 'chest'], [1, 'outHigh'], [2, 'chest'], [3, 'crossLow']], alt: 2 }, body: (c) => ({ cr: .10 * sin(c * pi / 2), cy: .12 * sin(c * pi / 2) }) },
  twist: { sets: 'bright', b: .058, steps: [1, 2, 3, 4, 5, 6, 7, 8].flatMap((c) => [[c, 'L', H, 0, c === 8 ? .2 : c % 2 ? .55 : -.15, 'p'], [c, 'R', -H, 0, c === 8 ? -.2 : c % 2 ? .15 : -.55, 'p']]), sway: [[0, 0], [4, 0]],
    arms: { period: 2, L: [[0, 'fold'], [1, 'hip']], alt: 1 }, body: (c) => ({ yaw: .22 * sin((c - .5) * pi), cy: -.34 * sin((c - .5) * pi) }) },
  rockStep: { sets: 'groove bright', b: .050, steps: [[1, 'R', -.12, -.24, -.3, 't'], [2, 'R', -H, 0, -.2, 'f'], [3, 'L', .12, -.24, .3, 't'], [4, 'L', H, 0, .2, 'f'], [5, 'R', -.12, -.24, -.3, 't'], [6, 'R', -H, 0, -.2, 'f'], [7, 'L', .12, -.24, .3, 't'], [8, 'L', H, 0, .2, 'f']],
    arms: { period: 4, L: [[1, 'push'], [2, 'hip'], [3, 'back'], [4, 'hip']], alt: 2 }, body: (c) => ({ cp: .10 * (1 - cos(c * pi)) / 2, cy: -.14 * sin(c * pi / 2) }) },
};
export const HOME = { L: [H, 0, .2], R: [-H, 0, -.2], list: home };

/* Swing accents. lead = stick that shows the direction, follow = the other arm (variants change per phrase). Hit first, then preparation. */
export const HIT = {
  side: { lead: [[.78, .10, .34, .90, .42, .10], [.70, .38, .28, .78, .62, .04], [.80, -.14, .32, .97, .16, .16]], prep: [[-.28, .06, .72, -.30, .94, .16], [-.10, -.52, .66, -.42, .30, .85], [.10, .55, .62, -.15, .98, .10]],
    follow: [A.guard, [.40, -.36, .44, -.25, .95, .15], [.30, .66, .50, -.62, .78, .05]], followPrep: [[.55, -.30, .40, .60, .78, .18], A.outLow, [.72, -.10, .36, .65, .75, .10]] },
  up: { lead: [[.40, .74, .28, .42, .90, .06], [.24, .82, .28, .10, .99, .08], [.56, .62, .26, .62, .78, .04]], prep: [[-.24, -.50, .68, -.46, -.62, .60], [.28, -.66, .46, .25, .10, .96], [.52, -.62, .30, .86, -.35, .36]] },
  down: { lead: [[.56, -.58, .36, .74, -.60, .30], [.34, -.62, .50, .36, -.76, .54], [.66, -.46, .34, .92, -.34, .22]], prep: [[.34, .70, .44, .25, .96, .02], [.70, .46, .30, .60, .80, .02], [.16, .40, .72, .20, .97, .10]] },
  // one stick shows all directions
  across: { lead: [[-.72, .06, .60, -.90, .40, .14]], prep: [[.72, .16, .34, .62, .78, .06]], follow: [[.42, -.60, .02, .50, -.70, .50]], followPrep: [[.34, -.62, .30, .30, -.60, .74]] },
};
