#!/bin/zsh
# C++ simulation -> public/assets/sim/sim.wasm (reactor module, no JS glue needed)
cd "$(dirname "$0")/.."; mkdir -p public/assets/sim sim/bin
tools/env/geo/bin/python -m ziglang c++ -target wasm32-wasi -mexec-model=reactor -std=c++20 -O3 -ffast-math -msimd128 -mbulk-memory -mnontrapping-fptoint -fno-exceptions -fno-rtti -Wno-unused -Wno-unknown-attributes -Wl,--export-dynamic -Wl,-z,stack-size=1048576 -Wl,--strip-all -o sim/bin/sim_raw.wasm sim/src/api.cpp || exit 1
node_modules/.bin/wasm-opt -O3 --enable-simd --enable-bulk-memory --enable-nontrapping-float-to-int --enable-sign-ext --enable-mutable-globals -o public/assets/sim/sim.wasm sim/bin/sim_raw.wasm && ls -la public/assets/sim/sim.wasm
