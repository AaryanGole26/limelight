# Draws the two pictures the installer shows. Run it only to change them: python3 tools/installer/art.py
from PIL import Image, ImageDraw, ImageFilter
import os; here = os.path.dirname(os.path.abspath(__file__)); icon = Image.open(os.path.join(here, '../../assets/icon.png')).convert('RGBA'); LIME, SKY = (216, 255, 94), (94, 200, 255)
def frame(w, h, inset, width, radius):
    grad = Image.new('RGB', (w, h)); px = grad.load()
    for y in range(h):
        for x in range(w): t = min(1, max(0, (x / w * .45 + (1 - y / h) * .55))); px[x, y] = tuple(round(a + (b - a) * t) for a, b in zip(LIME, SKY))
    line = Image.new('L', (w, h)); ImageDraw.Draw(line).rounded_rectangle((inset, inset, w - inset, h - inset), radius, outline=255, width=width); out = Image.new('RGB', (w, h), (16, 15, 22))
    for blur, k in ((34, .55), (12, .6), (0, 1)): m = line.filter(ImageFilter.GaussianBlur(blur)) if blur else line; out.paste(grad, mask=m.point(lambda v: min(255, int(v * k * (2.2 if blur else 1)))))
    return out
side = frame(328, 628, 22, 9, 40); d = ImageDraw.Draw(side)
for y, w, a in ((210, 120, 90), (254, 190, 140), (298, 160, 255), (342, 200, 140), (386, 96, 90)): d.rounded_rectangle((64, y, 64 + w, y + 20), 10, fill=(a, a, min(255, a + 6)))
side.save(os.path.join(here, 'side.bmp'))
head = Image.new('RGB', (300, 114), (255, 255, 255)); i = icon.resize((92, 92), 3); head.paste(i, (198, 11), i); head.save(os.path.join(here, 'head.bmp'))
