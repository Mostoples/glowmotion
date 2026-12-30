// Four looks for every arcade game. A theme sets palette, backdrop finish, blending, particles and music, so each game changes completely.
// light: true draws tinted porcelain on white paper instead of light on dark.
export const THEMES = {
  neon: { id: 'neon', name: 'Neon', note: 'Electric city night', light: false, n: 0, lo: '#070414', hi: '#1d1050', a: ['#35d6ff', '#ff3f9e', '#ffc24b'], names: ['blue', 'pink', 'gold'], ink: '#ffffff', bloom: .55, rise: .5, zoom: 1,
    song: { bpm: 1, kit: 'dance', leadVoice: 'pluck', duck: true, scale: [0, 2, 3, 5, 7, 9, 10], root: 57, kick: [0, 4, 8, 12], snare: [4, 12], hat: [2, 6, 10, 14], arp: [0, 3, 6, 8, 11, 14], stab: [3, 6, 11], bass: [[0, 0, 2], [3, 0, 1], [6, 0, 2], [10, 4, 2], [14, 7, 2]] } },
  zen: { id: 'zen', name: 'Zen', note: 'White paper, still water', light: true, n: 1, lo: '#e4e4de', hi: '#fcfbf8', a: ['#3f9a96', '#d9583f', '#c2953a'], names: ['jade', 'red', 'gold'], ink: '#2b3038', bloom: 0, rise: -.35, zoom: .45,
    song: { bpm: .8, kit: 'soft', leadVoice: 'bell', scale: [0, 2, 5, 7, 9], root: 62, kick: [0], snare: [], hat: [], arp: [0, 6, 10], bass: [[0, 0, 12]] } },
  lantern: { id: 'lantern', name: 'Lantern', note: 'Warm festival dusk', light: false, n: 2, lo: '#2a0b1c', hi: '#8c2f2a', a: ['#ffd27a', '#ff6b4a', '#ffe9c4'], names: ['yellow', 'orange', 'cream'], ink: '#fff3dc', bloom: .4, rise: .35, zoom: .8,
    song: { bpm: .92, kit: 'funk', leadVoice: 'keys', swing: .14, scale: [0, 2, 4, 6, 7, 9, 11], root: 60, kick: [0, 6, 10], snare: [4, 12], hat: [0, 2, 4, 6, 8, 10, 12, 14], arp: [0, 4, 7, 11], stab: [2, 10], bass: [[0, 0, 3], [6, 4, 2], [10, 0, 2], [14, 4, 2]] } },
  sea: { id: 'sea', name: 'Deep Sea', note: 'Glowing underwater calm', light: false, n: 3, lo: '#01141f', hi: '#045062', a: ['#5dffd2', '#b08cff', '#f4ff9e'], names: ['mint', 'violet', 'lime'], ink: '#e9fffb', bloom: .5, rise: .28, zoom: .7,
    song: { bpm: .88, kit: 'soft', leadVoice: 'keys', scale: [0, 2, 3, 5, 7, 8, 10], root: 59, kick: [0, 8], snare: [], hat: [4, 12], arp: [0, 3, 6, 9, 12], bass: [[0, 0, 6], [8, 4, 6]] } },
};
const rng = (s) => () => ((s = (s * 16807) % 2147483647) / 2147483647);
/** One original piece per game and theme, from a seeded pattern. bars = total length; lead: false leaves room for the player's own notes. */
export function makeSong(g, th, bars, gentle) {
  const s = th.song, r = rng(g.seed * 97 + th.n * 13 + 5), N = s.scale.length, prog = N === 5 ? [[0, 3, 1, 2], [0, 2, 3, 1]][g.seed % 2] : [[0, 5, 2, 6], [0, 3, 5, 4], [0, 2, 5, 3]][g.seed % 3];
  const line = (dense) => { const o = []; let d = 4; for (let b = 0; b < 4; b++) { let at = 0; while (at < 16) { const len = [2, 4, 4, 6, 8][Math.min(4, (r() * 5 + (dense ? 0 : 1.4)) | 0)]; d = Math.max(0, Math.min(N + 4, d + ((r() * 5) | 0) - 2)); if (r() < (dense ? .86 : .7)) o.push([b * 16 + at, at % 8 ? d : prog[b] + 2 * ((r() * 3) | 0) + (N > 5 ? 0 : 1), Math.min(len, 16 - at)]); at += len; } } return o; };
  const bpm = Math.round((g.fixed || g.bpm * s.bpm) * (gentle && !g.fixed ? .88 : 1)), full = 'pad bass kick snare hat arp stab', sections = [{ bars: 2, lead: 'a', on: 'pad arp' }]; let left = bars - 2, i = 0;
  while (left > 0) { const n = Math.min(left, i % 3 === 2 ? 4 : 8); sections.push({ bars: n, lead: i % 3 === 1 ? 'b' : 'a', on: g.quiet ? 'pad arp' : i % 3 === 2 ? 'pad bass arp hat' : i ? full : 'pad bass kick hat arp' }); left -= n; i++; }
  return { ...s, id: g.id, bpm, root: s.root + (g.seed % 5) - 2, prog, leads: g.lead === false ? { a: [], b: [] } : { a: line(false), b: line(true) }, sections, bars, beats: bars * 4 };
}
