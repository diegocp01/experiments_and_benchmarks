#!/bin/zsh
set -eu
cd "${0:A:h:h}"
mkdir -p .build
swiftc -whole-module-optimization -O -module-cache-path .build/ModuleCache Sources/{Types,Camera,Mountain,Intersection,Sculpture,Scree,Forest}.swift Tests/CameraChecks.swift -o .build/CameraChecks
.build/CameraChecks
