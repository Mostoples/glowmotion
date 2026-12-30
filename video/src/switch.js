// The single footage switch. Each slot is a folder of frames in assets/foot/ (0001.jpg, 0002.jpg ... at 30 fps, 2560x1440, or 1440x2560 for *_tall).
// Slot A: the dance game with the coach (showreel 11.25-14.06 s, or to 16.9 s when slot B is null; profile "Move" and "Where we are" scenes).
// Slot B: Neon Run (showreel 14.06-16.9 s: frames 1-28 old lane, 29-56 drop, 57+ train). null = slot A keeps playing.
// Slot B_calm: one continuous Neon Run take for the profile card.
export const FOOT={A:'dance',A_tall:'dance_tall',B:'run',B_tall:'run_tall',B_calm:'run_calm'};
