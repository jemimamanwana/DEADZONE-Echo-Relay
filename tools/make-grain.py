"""Tileable noise for the city shader. r = fine grain, g and b = two independent soft clouds. Original, generated here."""
import numpy as np
from PIL import Image
N = 512
rng = np.random.default_rng(20261228)
fx = np.fft.fftfreq(N) * N
r = np.hypot(*np.meshgrid(fx, fx)); r[0, 0] = 1
def cloud(lo, hi, power):
    f = np.fft.fft2(rng.standard_normal((N, N))) * np.where((r >= lo) & (r <= hi), r ** -power, 0)
    x = np.real(np.fft.ifft2(f)); x = (x - x.mean()) / x.std()
    return np.clip(0.5 + x * 0.17, 0, 1)
img = np.stack([cloud(30, 220, 0.4), cloud(2, 120, 1.45), cloud(3, 90, 1.25)], -1)
Image.fromarray((img * 255).round().astype(np.uint8)).save("Assets/Textures/CityGrain.png", optimize=True)
