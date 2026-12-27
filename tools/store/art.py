# Draws the tile and taskbar pictures of the Store package from assets/icon.png. Run it only to change them: python3 tools/store/art.py
from PIL import Image
import os; here = os.path.dirname(os.path.abspath(__file__)); icon = Image.open(os.path.join(here, '../../assets/icon.png')).convert('RGBA'); icon = icon.crop(icon.getbbox()); out = os.path.join(here, 'Assets'); os.makedirs(out, exist_ok=True)
def draw(name, w, h, share):
    side = round(min(w, h) * share); pic = Image.new('RGBA', (w, h)); pic.alpha_composite(icon.resize((side, side), Image.LANCZOS), ((w - side) // 2, (h - side) // 2)); pic.save(os.path.join(out, name + '.png'))
for name, w, h, share in (('StoreLogo', 50, 50, 1), ('Square44x44Logo', 44, 44, 1), ('Square71x71Logo', 71, 71, .7), ('Square150x150Logo', 150, 150, .6), ('Wide310x150Logo', 310, 150, .6), ('Square310x310Logo', 310, 310, .5)):
    draw(name, w, h, share); draw(name + '.scale-200', w * 2, h * 2, share)
for s in (16, 24, 32, 48, 256):
    for form in ('', '_altform-unplated', '_altform-lightunplated'): draw(f'Square44x44Logo.targetsize-{s}{form}', s, s, 1)
