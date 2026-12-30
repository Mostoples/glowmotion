#!/bin/sh
# Full build: sh 3d/coach/make.sh <work folder>
set -e; H="$(cd "$(dirname "$0")" && pwd)"; W="$1"; export PYTHONDONTWRITEBYTECODE=1
python "$H/body.py" "$W/coach_hi.npz" ${2:-1} $3
"C:/Program Files/Blender Foundation/Blender 5.2/blender.exe" -b --factory-startup -P "$H/decimate.py" -- "$W/coach_hi.npz" "$W/coach_dec.npz" head=4400,1500 handL=1900,650 handR=1900,650 hair=4800,1900 top=5200,2300 legs=4400,1900 shoe=1700,600 sole=900,380 | grep -E "hi|lo|Error" 
python "$H/build.py" "$W/coach_dec.npz" "$H/../../web/play/assets/dancer/coach.glb"
