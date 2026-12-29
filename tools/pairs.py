"""Before and after, side by side: Grand City (before) against the realism pass (after), same camera, room and state. Works on local captures that are not in the repository."""
import os
from PIL import Image, ImageDraw, ImageFont
B, A, O = "devpost/media/grand-city/final/", "devpost/media/realism/final/", "devpost/media/realism/pairs/"
font = ImageFont.truetype("arial.ttf", 34)
for f in sorted(os.listdir(A)):
    if not os.path.exists(B + f): continue
    a, b = Image.open(B + f).convert("RGB"), Image.open(A + f).convert("RGB")
    w, h = 1392, 1590  # the part of the frame both pictures share, at the same scale
    a, b = [i.crop(((i.width - w) // 2, (i.height - h) // 2, (i.width + w) // 2, (i.height + h) // 2)) for i in (a, b)]
    im = Image.new("RGB", (w * 2 + 20, h + 60), (18, 18, 20)); im.paste(a, (0, 60)); im.paste(b, (w + 20, 60)); d = ImageDraw.Draw(im)
    d.text((16, 10), "Before: Grand City", (220, 220, 220), font); d.text((w + 36, 10), "After: realism pass", (220, 220, 220), font); im.save(O + f, quality=88); print(f)
