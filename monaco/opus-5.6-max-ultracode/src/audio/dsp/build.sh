#!/bin/bash
# C++ -> wasm (SIMD). Output goes to public/assets/audio/dsp/race-dsp.wasm
set -e; H="$(cd "$(dirname "$0")" && pwd)"; R="$H/../../.."; OUT="$R/public/assets/audio/dsp"; mkdir -p "$OUT"
"$R/tools/env/geo/bin/python" -m ziglang c++ -target wasm32-wasi -mexec-model=reactor -O3 -ffast-math -fno-exceptions -fno-rtti -msimd128 -mbulk-memory -std=c++17 -Wall -Wno-unused-function \
  -Wl,--strip-all -Wl,--initial-memory=50331648 -Wl,-z,stack-size=262144 "$H/race_dsp.cpp" -o "$OUT/race-dsp.wasm"
ls -la "$OUT/race-dsp.wasm"
