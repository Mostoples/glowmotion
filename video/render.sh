#!/bin/bash
# full renders to near-lossless intermediates: showreel, showreel_tall (1080x1920), profile
cd "$(dirname "$0")"; mkdir -p build
for f in ${@:-showreel showreel_tall profile}; do
  case $f in showreel_tall) a=("showreel.html?tall" build/$f.mp4 all 1080 1920);; *) a=($f.html build/$f.mp4 all);; esac
  python cap.py "${a[@]}" || python cap.py "${a[@]}"
done
