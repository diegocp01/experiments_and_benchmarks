#!/bin/zsh
cd "${0:A:h}"
exec /Applications/Blender.app/Contents/MacOS/Blender --factory-startup -W "$PWD/Rushmore.blend" -P "$PWD/viewer.py"
