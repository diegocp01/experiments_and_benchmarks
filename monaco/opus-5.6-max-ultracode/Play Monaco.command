#!/bin/zsh
# Double-click to play. Starts the small local server the game needs and opens it in Google Chrome. Close this window to stop the server.
cd "$(dirname "$0")" || exit 1
URL="http://localhost:5200"
show() { open -a "Google Chrome" "$URL" 2>/dev/null || open "$URL"; }
if curl -s -o /dev/null --max-time 1 "$URL"; then show; echo "Monaco Grand Prix is running at $URL"; exit 0; fi
( sleep 1; show ) &
echo "Monaco Grand Prix: $URL   (close this window to stop)"
if command -v node >/dev/null; then exec node tools/serve.mjs dist 5200; else cd dist && exec python3 -m http.server 5200 --bind 127.0.0.1; fi
