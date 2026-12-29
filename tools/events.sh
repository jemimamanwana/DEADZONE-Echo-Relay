#!/bin/sh
# Show the last DEADZONE story events from the newest Lens Studio log. Usage: sh tools/events.sh [lines]
L=$(ls -t "$LOCALAPPDATA/Snap/Lens Studio/logs"/LensStudioLog* | head -1)
grep -aE "\[deadzone\]|TypeError|ReferenceError|Exception" "$L" | tail -"${1:-30}" | sed -E 's/^(. [0-9:.]+).*(\[LensPreview [^]]*\]|\[Preview[^]]*\]).*\[deadzone\]/\1 \2/' | cut -c1-240
