#!/bin/bash
# Starts EvoFrame full screen on a Raspberry Pi.
# Put the evoframe folder in your home folder (so this file is at ~/evoframe/pi/start-evoframe.sh).

DIR="$(cd "$(dirname "$0")/.." && pwd)"

# Keep the screen on
xset s off 2>/dev/null
xset -dpms 2>/dev/null
xset s noblank 2>/dev/null

# Newer Raspberry Pi OS calls it chromium, older ones chromium-browser
BROWSER=$(command -v chromium || command -v chromium-browser)

# Don't use incognito here, the town is saved in the browser and would be lost on every restart
"$BROWSER" --kiosk --noerrdialogs --disable-infobars --disable-session-crashed-bubble \
  --check-for-update-interval=31536000 --autoplay-policy=no-user-gesture-required \
  "file://$DIR/index.html"
