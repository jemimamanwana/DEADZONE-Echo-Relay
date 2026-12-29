#!/bin/sh
# Waits for the running PerfProbe to finish (at most $1 seconds, default 90) and prints its table.
L=$(ls -t "$LOCALAPPDATA/Snap/Lens Studio/logs"/LensStudioLog* | head -1)
from=$(grep -an "Lens has been reset" "$L" | tail -1 | cut -d: -f1); n=0
until tail -n +"$from" "$L" | grep -aq "\[probe\] finished" || [ $n -ge "${1:-90}" ]; do sleep 2; n=$((n+2)); done
tail -n +"$from" "$L" | grep -a "\[probe\]\|TypeError\|ReferenceError\|InternalError" | sed 's/.*\[probe\]/ /' | cut -c1-200
