// Three original tracks + tutorial as data. The chart is derived from the lead melody, so what you swing is what you hear.
// lead: [step (16ths inside the phrase), scale degree, length in steps]
const MAJ = [0, 2, 4, 5, 7, 9, 11], DOR = [0, 2, 3, 5, 7, 9, 10], LYD = [0, 2, 4, 6, 7, 9, 11];

export const SONGS = {
  calm: {
    id: 'calm', title: 'Tidelight', mood: 'Calm', bpm: 90, root: 62, scale: MAJ, kit: 'soft', leadVoice: 'bell',
    prog: [0, 5, 3, 4], // I vi IV V, one chord per bar
    leads: {
      intro: [[0, 4, 8], [16, 2, 8], [32, 4, 8], [40, 5, 8], [48, 4, 8], [56, 1, 8]],
      a: [[0, 4, 4], [4, 5, 4], [8, 7, 8], [16, 5, 4], [24, 4, 8], [32, 2, 4], [36, 4, 4], [40, 5, 8], [48, 4, 4], [56, 1, 8]],
      b: [[0, 7, 4], [4, 9, 4], [8, 8, 4], [12, 7, 4], [16, 5, 6], [22, 7, 2], [24, 4, 8], [32, 5, 4], [36, 7, 4], [40, 9, 4], [44, 7, 4], [48, 8, 8], [56, 4, 4], [60, 6, 4]],
      outro: [[0, 7, 8], [16, 5, 8], [32, 4, 8], [48, 4, 8], [56, 0, 8]],
    },
    sections: [
      { bars: 4, lead: 'intro', on: 'pad' }, { bars: 8, lead: 'a', on: 'pad bass kick hat arp' },
      { bars: 8, lead: 'b', on: 'pad bass kick snare hat arp' }, { bars: 4, lead: 'a', on: 'pad bass arp' },
      { bars: 4, lead: 'outro', on: 'pad bass' },
    ],
    kick: [0, 10], snare: [8], hat: [4, 12], bass: [[0, 0, 7], [10, 4, 5]], arp: [0, 2, 4, 6, 8, 10, 12, 14],
  },
  groove: {
    id: 'groove', title: 'Lantern Street', mood: 'Groove', bpm: 110, root: 57, scale: DOR, kit: 'funk', leadVoice: 'keys',
    prog: [0, 3, 0, 6], swing: 0.16, doubles: 8,
    leads: {
      intro: [[0, 4, 4], [8, 7, 4], [16, 6, 4], [24, 4, 4], [32, 4, 4], [40, 7, 4], [48, 8, 4], [56, 6, 4]],
      a: [[0, 7, 3], [4, 7, 3], [10, 6, 2], [12, 4, 4], [16, 5, 3], [20, 4, 3], [24, 2, 6], [32, 7, 3], [36, 7, 3], [42, 8, 2], [44, 9, 4], [48, 8, 3], [52, 6, 3], [56, 4, 6]],
      b: [[0, 9, 3], [4, 8, 3], [6, 7, 2], [8, 9, 4], [12, 11, 4], [16, 10, 3], [20, 9, 3], [24, 7, 6], [32, 9, 3], [36, 8, 3], [38, 7, 2], [40, 6, 4], [44, 7, 4], [48, 8, 3], [52, 6, 3], [54, 5, 2], [56, 4, 6]],
      brk: [[0, 7, 8], [8, 4, 8], [16, 8, 8], [24, 5, 8], [32, 9, 8], [40, 7, 8], [48, 8, 4], [52, 8, 4], [56, 6, 4], [60, 4, 4]],
    },
    sections: [
      { bars: 4, lead: 'intro', on: 'pad kick hat' }, { bars: 8, lead: 'a', on: 'bass kick snare hat stab' },
      { bars: 8, lead: 'b', on: 'pad bass kick snare hat stab' }, { bars: 4, lead: 'brk', on: 'pad arp hat' },
      { bars: 8, lead: 'b', on: 'pad bass kick snare hat stab arp' }, { bars: 4, lead: 'a', on: 'pad bass kick snare hat' },
    ],
    kick: [0, 6, 10], snare: [4, 12], hat: [0, 2, 3, 4, 6, 8, 10, 11, 12, 14],
    bass: [[0, 0, 3], [3, 0, 1], [6, 4, 2], [8, 7, 2], [10, 0, 2], [13, 6, 1], [14, 4, 2]], arp: [0, 3, 6, 9, 12, 14], stab: [2, 7, 10],
  },
  bright: {
    id: 'bright', title: 'Firefly Parade', mood: 'Bright', bpm: 126, root: 64, scale: LYD, kit: 'dance', leadVoice: 'pluck',
    prog: [0, 4, 5, 1], duck: true, doubles: 4,
    leads: {
      intro: [[0, 4, 4], [8, 4, 4], [16, 6, 4], [24, 4, 4], [32, 7, 4], [40, 6, 4], [48, 5, 4], [56, 8, 4]],
      a: [[0, 4, 3], [4, 6, 3], [8, 7, 4], [12, 9, 4], [16, 8, 3], [20, 6, 3], [24, 4, 6], [32, 5, 3], [36, 7, 3], [40, 9, 4], [44, 7, 4], [48, 8, 3], [52, 5, 3], [56, 8, 6]],
      b: [[0, 11, 3], [4, 9, 3], [6, 8, 2], [8, 7, 4], [12, 9, 4], [16, 8, 3], [20, 6, 3], [24, 8, 3], [28, 6, 3], [32, 7, 3], [36, 9, 3], [38, 10, 2], [40, 11, 4], [44, 9, 4], [48, 8, 3], [52, 10, 3], [56, 8, 3], [60, 5, 3]],
      brk: [[0, 4, 8], [8, 7, 8], [16, 8, 8], [24, 6, 8], [32, 9, 8], [40, 7, 8], [48, 8, 4], [52, 8, 4], [56, 10, 4], [60, 11, 4]],
    },
    sections: [
      { bars: 4, lead: 'intro', on: 'pad kick arp' }, { bars: 8, lead: 'a', on: 'pad bass kick hat arp' },
      { bars: 8, lead: 'b', on: 'pad bass kick snare hat arp' }, { bars: 4, lead: 'brk', on: 'pad arp' },
      { bars: 12, lead: 'b', on: 'pad bass kick snare hat arp' }, { bars: 4, lead: 'intro', on: 'pad kick arp' },
    ],
    kick: [0, 4, 8, 12], snare: [4, 12], hat: [2, 6, 10, 14], bass: [[2, 0, 2], [6, 0, 2], [10, 0, 2], [14, 4, 2]], arp: [0, 2, 3, 5, 6, 8, 10, 11, 13, 14],
  },
  tutorial: {
    id: 'tutorial', title: 'Meet Glimo', mood: 'Tutorial', bpm: 96, root: 62, scale: MAJ, kit: 'soft', leadVoice: 'bell', prog: [0, 3, 5, 4],
    leads: { x: [[0, 4, 8], [16, 5, 8], [32, 7, 8], [48, 8, 8]] },
    sections: [{ bars: 2, lead: 'x', on: 'pad' }, { bars: 8, lead: 'x', on: 'pad bass kick hat arp' }, { bars: 2, lead: 'x', on: 'pad bass kick snare hat arp' }],
    kick: [0, 8], snare: [8], hat: [4, 12], bass: [[0, 0, 7], [8, 4, 6]], arp: [0, 4, 6, 8, 12, 14],
    // beat, lane
    fixed: [[10, 0], [12, 2], [14, 0], [16, 1], [18, 3], [20, 1], [22, 0, 1], [26, 0], [28, 2], [30, 1], [34, 2], [36, 0], [38, 3], [40, 0], [41, 1], [42, 2], [43, 3], [44, 0, 1], [46, 1]],
    captions: [
      [-4, 'Hi, I am Glimo. Here is GlowMotion in 30 seconds.'],
      [1, 'This is Nara, your dance coach. Move like a mirror: when Nara swings to your left, you swing left.'],
      // beat, two hands, one hand, phone
      [7, 'You have two GlowSticks. Swing the left one left and the right one right when a light reaches its ring.', 'This is your GlowStick. When a light reaches its ring, swing left or right.', 'Your phone moves both GlowSticks on screen. When a light reaches its ring, swing left or right.'],
      [15, 'Up and down use both sticks. Joined lights mean left and right together.', 'Now up and down. Move with the beat, not faster.', 'Now up and down. For joined lights, one swing is enough.'],
      [23, 'Your smartwatch reads digital biomarkers: heart rate, HRV, sleep and activity. Here they are simulated.'],
      [31, 'If your heart rate climbs above the zone, I slow the music for you.'],
      [39, 'I learn your own rhythm. If it changes, I suggest reaching out to someone you trust.'],
    ],
  },
};
export const TRACKS = ['calm', 'groove', 'bright'];

for (const s of Object.values(SONGS)) {
  s.bars = s.sections.reduce((a, x) => a + x.bars, 0);
  s.beats = s.bars * 4;
  s.seconds = s.beats * 60 / s.bpm;
}

export function sectionAt(song, bar) {
  let b = 0;
  for (const s of song.sections) { if (bar < b + s.bars) return { ...s, start: b }; b += s.bars; }
  return null;
}
export function degToMidi(song, deg, oct = 0) {
  const n = song.scale.length;
  return song.root + 12 * (oct + Math.floor(deg / n)) + song.scale[((deg % n) + n) % n];
}
/** Lead notes starting at an absolute 16th step. */
export function leadAt(song, step) {
  const bar = Math.floor(step / 16), sec = sectionAt(song, bar);
  if (!sec) return [];
  const local = (step - sec.start * 16) % 64;
  return song.leads[sec.lead].filter((n) => n[0] === local);
}

/** Deterministic chart. tier 0 = strong beats (always kept), 1 = other beats, 2 = off-beats. */
export function buildChart(song) {
  if (song.fixed) return addDoubles(song.fixed.map(([beat, lane, both], i) => ({ id: i, beat, lane, tier: beat % 2 ? 1 : 0, deg: 4 + lane, state: 'pending', both })), (n) => n.both);
  const notes = [];
  let prevDeg = 4, prevLane = 3, run = 0, lastBeat = -9;
  for (let step = 0; step < song.beats * 4; step++) {
    for (const [local, deg] of leadAt(song, step)) {
      if (step % 2 || step < 8) continue;                    // eighths only; two free beats to settle in
      if (step / 4 - lastBeat < 0.5) continue;
      const up = deg > prevDeg, down = deg < prevDeg;
      const h = (local * 7 + deg * 13 + (local >> 4) * 5) % 4; // depends on the phrase, so repeats are learnable
      let lane = up ? (h < 2 ? 1 : 2) : down ? (h < 2 ? 3 : 0) : (prevLane + 2) % 4;
      run = lane === prevLane ? run + 1 : 0;
      if (run > 0 && (run > 1 || step / 4 - lastBeat < 1)) { lane = (lane + (h % 2 ? 1 : 3)) % 4; run = 0; }
      const tier = step % 8 === 0 ? 0 : step % 4 === 0 ? 1 : 2;
      notes.push({ id: notes.length, beat: step / 4, lane, tier, deg, state: 'pending' });
      prevDeg = deg; prevLane = lane; lastBeat = step / 4;
    }
  }
  return song.doubles ? addDoubles(notes, (n) => n.beat >= 16 && n.beat % song.doubles === 0) : notes;
}
/** Double notes: left and right at the same time, one per hand. Only where both neighbours are at least one beat away,
    so they are fair on a keyboard and with two thumbs. The added note follows its partner directly (`extra`). */
function addDoubles(notes, want) {
  const out = [];
  notes.forEach((n, i) => {
    out.push(n);
    const free = n.beat - (notes[i - 1]?.beat ?? -9) >= 1 && (notes[i + 1]?.beat ?? 1e9) - n.beat >= 1;
    if (!free || !want(n)) return;
    if (n.lane % 2) n.lane = (n.beat / 4) % 2 ? 0 : 2; // up and down already use both sticks
    n.pair = n.id; out.push({ ...n, id: n.id + 0.5, lane: 2 - n.lane, extra: true });
  });
  return out;
}
/** One hand: a double becomes a single that counts for both, so the highest possible score stays the same. */
export function oneHand(notes, count = true) {
  return notes.filter((n) => !n.extra).map((n) => (n.pair != null ? { ...n, pair: undefined, worth: count ? 2 : 1 } : n));
}
