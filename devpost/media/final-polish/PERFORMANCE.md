# Performance
29 December 2026. Lens Studio Preview on one laptop, SPECS 27, 2306 x 1590, Evening Room, looping outage replay. All looks were measured in the same session, taking turns, 5 rounds each. The whole test was run twice. Middle values:

| Look | Run 1 | Run 2 | Against current |
|---|---|---|---|
| Current | 35.7 ms (28.0 fps) | 36.6 ms (27.4 fps) | |
| Antialiasing x2 | 33.5 ms (29.8 fps) | 33.2 ms (30.1 fps) | **saves 2.2 and 3.4 ms** |
| Thicker, brighter lines | 37.1 ms (27.0 fps) | 35.9 ms (27.9 fps) | +1.4 and -0.7 ms |
| More visible packets | 36.3 ms (27.5 fps) | 35.8 ms (27.9 fps) | +0.6 and -0.8 ms |
| Prototype | 37.0 ms (27.1 fps) | 36.4 ms (27.5 fps) | +1.3 and -0.2 ms |
| Prototype with antialiasing x2 | 35.2 ms (28.4 fps) | 34.2 ms (29.3 fps) | saves 0.5 and 2.4 ms |

- **The network changes cost too little to measure.** The two runs disagree on direction, by about 1 ms.
- **Antialiasing x2 is a real saving**, but it lands right at 30 fps, not safely above it. An earlier single run gave 31.8 fps, on the first level instead of the replay.
- Preview speed on a laptop does not predict speed on glasses.
