#!/bin/zsh
set -eu
cd "${0:A:h}"
blender=/Applications/Blender.app/Contents/MacOS/Blender
mkdir -p .build
"$blender" --factory-startup -b -t 8 --python-exit-code 1 -P build.py -- cpu fine
"$blender" --factory-startup -b .build/Mountain.blend -t 8 --python-exit-code 1 -P finish.py
