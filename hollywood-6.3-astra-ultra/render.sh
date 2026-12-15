#!/bin/bash
# Native macOS build and print. Requires the Apple command line tools.
set -euo pipefail
cd "$(dirname "$0")"
width=${WIDTH:-3840}
height=$((width * 9 / 16))
first=${FIRST:-0}
count=${COUNT:-$((1440-first))}
samples=${SAMPLES:-4}
target=${1:-"Hollywood - Last Light.mp4"}
if (( width < 320 || width % 32 || first < 0 || count < 1 || first+count > 1440 || samples < 1 )); then
  echo "Use a width divisible by 32 and a frame interval inside 0…1439." >&2
  exit 1
fi
./compile.sh
clang++ -std=c++17 -O3 score.cpp -o build/score
clang++ -std=c++17 -O3 -fobjc-arc writer.mm -framework AVFoundation -framework Foundation \
  -framework VideoToolbox -framework CoreMedia -framework CoreVideo -framework Accelerate -o build/writer
build/score build/score.wav
tmp="build/print-$$.mp4"
SAMPLES="$samples" build/render "$width" "$first" "$count" | \
    build/writer "$width" "$height" "$count" build/score.wav "$tmp" "$first"
mv -f "$tmp" "$target"
printf 'Saved %s at %d × %d, 24 fps\n' "$target" "$width" "$height"
