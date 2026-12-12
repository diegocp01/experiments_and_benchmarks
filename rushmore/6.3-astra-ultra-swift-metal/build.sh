#!/bin/zsh
set -eu
cd "${0:A:h}"
base="Mount Rushmore.app/Contents"
mkdir -p "$base/MacOS" "$base/Resources/Shaders" .build
swiftc -swift-version 5 -O -whole-module-optimization -module-cache-path .build/ModuleCache Sources/*.swift -o .build/Rushmore
cp .build/Rushmore .build/Rushmore.next
mv -f .build/Rushmore.next "$base/MacOS/Rushmore"
cp Shaders/*.metal "$base/Resources/Shaders"
cp Info.plist "$base/Info.plist"
codesign --force --sign - "Mount Rushmore.app"
