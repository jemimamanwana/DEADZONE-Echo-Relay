# LEAF and game events from Preview 1, newest last. Usage: sh tools/leaf.sh [count]
L=$(ls -t "$LOCALAPPDATA/Snap/Lens Studio/logs"/LensStudioLog* | head -1)
grep -aE "LeafPlugin|\[Preview 1\]" "$L" | grep -avE " palm |fps |Register scenario|runner config|deprecated|native|InternalBytecode|FrameCache|InteractionRuntime|IK Version" | sed -E 's/[A-Z]:.*operator\(\)\] //; s/\[Packages[^]]*\] //' | cut -c1-300 | tail -${1:-40}
