.DEFAULT_GOAL := app
CXX := clang++
CXXFLAGS := -Isrc -std=c++20 -O3 -ffast-math -mcpu=native -Wall -Wextra -Wno-unused-parameter -DNDEBUG
HEADERS := $(wildcard src/*.h src/*.inl)
BUILD := .build
APP := Rushmore.app/Contents

$(BUILD):
	mkdir -p $@
$(BUILD)/Rushmore: src/main.mm $(HEADERS) Makefile | $(BUILD)
	$(CXX) $(CXXFLAGS) -fobjc-arc $< -framework AppKit -framework QuartzCore -o $@
$(BUILD)/icon: utilities/icon.cpp $(HEADERS) Makefile | $(BUILD)
	$(CXX) $(CXXFLAGS) $< -framework CoreGraphics -framework CoreFoundation -framework ImageIO -o $@
$(BUILD)/Rushmore.icns: $(BUILD)/icon
	mkdir -p $(BUILD)/Rushmore.iconset
	$(BUILD)/icon $(BUILD)/Rushmore.iconset
	iconutil -c icns -o $@ $(BUILD)/Rushmore.iconset
$(BUILD)/inspect: utilities/inspect.cpp $(HEADERS) Makefile | $(BUILD)
	$(CXX) $(CXXFLAGS) $< -o $@
$(BUILD)/checks: tests/checks.cpp $(HEADERS) Makefile | $(BUILD)
	$(CXX) $(CXXFLAGS) $< -o $@

.PHONY: app check full-check inspect
app: $(BUILD)/Rushmore $(BUILD)/Rushmore.icns Info.plist
	mkdir -p $(APP)/MacOS $(APP)/Resources
	cp Info.plist $(APP)/
	cp $(BUILD)/Rushmore $(APP)/MacOS/
	cp $(BUILD)/Rushmore.icns $(APP)/Resources/
	codesign --force --sign - Rushmore.app
check: $(BUILD)/checks
	$(BUILD)/checks
full-check: $(BUILD)/checks
	$(BUILD)/checks --full
inspect: $(BUILD)/inspect
