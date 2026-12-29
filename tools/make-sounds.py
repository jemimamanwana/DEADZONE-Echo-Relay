"""Synthesises every DEADZONE sound from scratch. Run: python tools/make-sounds.py"""
import wave, pathlib
import numpy as np
SR = 44100
OUT = pathlib.Path(__file__).resolve().parent.parent / "Assets" / "Audio"
rng = np.random.default_rng(27)
t = lambda s: np.arange(int(SR * s)) / SR
def env(x, attack, decay): return np.minimum(1, x / attack) * np.exp(-x / decay)
def bell(f, s, decay, bright=0.35):
    x = t(s); return (np.sin(2*np.pi*f*x) + bright*np.sin(2*np.pi*f*2.76*x)*np.exp(-x/(decay*.3)) + .3*np.sin(2*np.pi*f*2*x)) * env(x, .004, decay)
def low(x, cutoff):
    k = 1 - np.exp(-2*np.pi*cutoff/SR); y = np.empty_like(x); s = 0.0
    for i, v in enumerate(x): s += k*(v-s); y[i] = s
    return y
def mix(length, *parts):
    out = np.zeros(int(SR*length))
    for at, x in parts:
        i = int(at*SR); n = min(len(x), len(out)-i); out[i:i+n] += x[:n]
    return out
def save(name, x, peak, fade=.02):
    n = int(SR*fade)
    if n: x[-n:] *= np.linspace(1, 0, n)
    x = x/np.max(np.abs(x))*peak
    with wave.open(str(OUT/f"{name}.wav"), "wb") as w:
        w.setnchannels(1); w.setsampwidth(2); w.setframerate(SR); w.writeframes((x*32767).astype("<i2").tobytes())
    print(f"{name}: {len(x)/SR:.2f}s peak {np.max(np.abs(x)):.2f}")
save("touch", bell(660, .35, .07, .2), .5)
save("record", mix(.7, (0, bell(392, .6, .16)), (.11, bell(523.25, .55, .2))), .55)
x = t(1.6); sweep = np.sin(2*np.pi*(300*x + 260*x*x)) * env(x, .5, .5)
save("saved", mix(2, (0, .4*sweep), (.25, bell(587.33, 1.4, .5)), (.4, bell(880, 1.4, .55)), (.72, .4*bell(880, 1.2, .5))), .55)
save("linked", mix(1.4, *[(i*.09, bell(f, 1, .28)) for i, f in enumerate([440, 554.37, 659.25, 880])]), .5)
x = t(.6); save("lost", np.sin(2*np.pi*(330*x - 170*x*x)) * env(x, .01, .16) + .3*np.sin(2*np.pi*155*x)*env(x, .01, .2), .5)
x = t(4.2); rumble = low(low(rng.standard_normal(len(x)), 160), 120)
swell = lambda at, d: np.where(x > at, np.exp(-(x-at)/d), 0)
crack = low(rng.standard_normal(len(x)), 5200) * (.5*swell(.9, .07) + 1.0*swell(1.4, .13))
rumble = rumble/np.max(np.abs(rumble)) * (.25*np.minimum(1, x/.8)*np.exp(-x/3) + 1.0*swell(1.42, .9))
down = np.sin(2*np.pi*np.cumsum(180*np.exp(-np.maximum(0, x-1.6)*1.2)+28)/SR) * np.where(x > 1.6, np.exp(-(x-1.6)/.8), 0) * .3
save("storm", 1.1*rumble + .5*crack + down, .85, .3)
chord = [(0, 220), (.18, 277.18), (.36, 329.63), (.54, 440), (.9, 554.37), (1.3, 659.25), (1.8, 880)]
x = t(6); pad = sum(np.sin(2*np.pi*f*x + i)*(1+.2*np.sin(2*np.pi*.4*x+i)) for i, f in enumerate([110, 164.81, 220, 277.18, 329.63]))
pad *= np.minimum(1, x/2) * np.minimum(1, (6-x)/2.5)
save("restored", mix(6, (0, .16*pad), *[(a, .55*bell(f, 3.5, 1.1)) for a, f in chord]), .7, .3)
# Seamless loop: every partial completes whole cycles in 8 seconds.
x = t(8); hum = sum(a*np.sin(2*np.pi*f*x + p)*(1 + .35*np.sin(2*np.pi*m*x + p)) for f, a, p, m in
  [(55, 1, 0, .125), (110, .6, 1, .25), (165, .3, 2, .375), (220, .22, 3, .125), (329.625, .1, 4, .25), (440, .05, 5, .5)])
save("city-hum", hum, .6, 0)
