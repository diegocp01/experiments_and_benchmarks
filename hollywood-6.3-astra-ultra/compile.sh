#!/bin/bash
set -eu
cd "$(dirname "$0")"
mkdir -p build previews
clang++ -std=c++17 -O3 -ffast-math -fobjc-arc -framework Foundation -framework Metal render.mm -o build/render
