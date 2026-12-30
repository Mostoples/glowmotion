// The single footage switch. Each slot is a folder of frames in assets/foot/ (0001.jpg, 0002.jpg ... at 30 fps, 2560x1440, or 1440x2560 for *_tall).
// Slot A: the dance game (showreel 13.1-15.0 s, or to 16.9 s when slot B is null; profile "Move" scene). 125 frames.
// Slot B: Neon Run (showreel 15.0-16.9 s, on the giant screen during the pull-back). 60 frames. null = slot A keeps playing.
export const FOOT={A:'game',A_tall:'game_tall',B:null,B_tall:null};
