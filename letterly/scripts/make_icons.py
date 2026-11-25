"""Draws the Letterly app icon, round icon, adaptive foreground and splash images for Android.
Run once after `npx cap add android`:   python scripts/make_icons.py
Needs Pillow (pip install pillow)."""
import glob
import os
from PIL import Image, ImageDraw

ROOT = os.path.join(os.path.dirname(__file__), '..', 'android', 'app', 'src', 'main', 'res')
TEAL = (14, 107, 98, 255)
PAPER = (238, 242, 241, 255)
INK = (20, 33, 43, 255)
RED = (180, 35, 24, 255)
BLUE = (47, 79, 158, 255)
WHITE = (255, 255, 255, 255)
DENSITIES = {'mdpi': 1, 'hdpi': 1.5, 'xhdpi': 2, 'xxhdpi': 3, 'xxxhdpi': 4}


def envelope(draw, cx, cy, w):
    """Envelope with an airmail border, centred at (cx, cy), width w."""
    h = w * 0.66
    x0, y0, x1, y1 = cx - w / 2, cy - h / 2, cx + w / 2, cy + h / 2
    r = w * 0.06
    draw.rounded_rectangle([x0, y0, x1, y1], radius=r, fill=WHITE)
    # airmail stripes along the bottom edge
    stripe = w * 0.09
    band = h * 0.12
    x = x0
    i = 0
    while x < x1:
        col = RED if i % 2 == 0 else BLUE
        draw.polygon([(x, y1), (x + stripe * 0.6, y1 - band), (x + stripe * 1.2, y1 - band), (x + stripe * 0.6, y1)], fill=col)
        x += stripe
        i += 1
    draw.rounded_rectangle([x0, y0, x1, y1], radius=r, outline=INK, width=max(2, int(w * 0.045)))
    lw = max(2, int(w * 0.05))
    draw.line([(x0 + w * 0.06, y0 + h * 0.1), (cx, cy + h * 0.08), (x1 - w * 0.06, y0 + h * 0.1)], fill=INK, width=lw, joint='curve')


def stamp(draw, cx, cy, r):
    """Red "letter in" stamp with a white check, as in public/logo.svg."""
    draw.ellipse([cx - r, cy - r, cx + r, cy + r], fill=RED, outline=WHITE, width=max(2, int(r * 0.2)))
    w = max(2, int(r * 0.26))
    draw.line([(cx - r * 0.48, cy + r * 0.02), (cx - r * 0.14, cy + r * 0.36), (cx + r * 0.52, cy - r * 0.36)], fill=WHITE, width=w, joint='curve')


def render(size, kind):
    s = size * 4  # draw large, then scale down for smooth edges
    img = Image.new('RGBA', (s, s), (0, 0, 0, 0))
    d = ImageDraw.Draw(img)
    if kind == 'square':
        d.rounded_rectangle([0, 0, s - 1, s - 1], radius=s * 0.2, fill=TEAL)
        envelope(d, s / 2, s * 0.52, s * 0.62)
        stamp(d, s * 0.76, s * 0.27, s * 0.13)
    elif kind == 'round':
        d.ellipse([0, 0, s - 1, s - 1], fill=TEAL)
        envelope(d, s / 2, s * 0.52, s * 0.54)
        stamp(d, s * 0.72, s * 0.31, s * 0.115)
    elif kind == 'foreground':  # adaptive icon: keep inside the 66/108 safe zone
        envelope(d, s / 2, s * 0.52, s * 0.44)
        stamp(d, s * 0.66, s * 0.37, s * 0.09)
    return img.resize((size, size), Image.LANCZOS)


def splash(w, h):
    img = Image.new('RGBA', (w, h), PAPER)
    icon = render(int(min(w, h) * 0.28), 'square')
    img.paste(icon, ((w - icon.width) // 2, (h - icon.height) // 2), icon)
    return img.convert('RGB')


for name, f in DENSITIES.items():
    folder = os.path.join(ROOT, f'mipmap-{name}')
    os.makedirs(folder, exist_ok=True)
    render(int(48 * f), 'square').save(os.path.join(folder, 'ic_launcher.png'))
    render(int(48 * f), 'round').save(os.path.join(folder, 'ic_launcher_round.png'))
    render(int(108 * f), 'foreground').save(os.path.join(folder, 'ic_launcher_foreground.png'))

for path in glob.glob(os.path.join(ROOT, 'drawable*', 'splash.png')):
    with Image.open(path) as old:
        size = old.size
    splash(*size).save(path)

# Adaptive icon background colour
values = os.path.join(ROOT, 'values', 'ic_launcher_background.xml')
with open(values, 'w', encoding='utf8') as fh:
    fh.write('<?xml version="1.0" encoding="utf-8"?>\n<resources>\n    <color name="ic_launcher_background">#0E6B62</color>\n</resources>\n')

# Small monochrome notification icon (white envelope)
with open(os.path.join(ROOT, 'drawable', 'ic_stat_letterly.xml'), 'w', encoding='utf8') as fh:
    fh.write('''<vector xmlns:android="http://schemas.android.com/apk/res/android"
    android:width="24dp" android:height="24dp" android:viewportWidth="24" android:viewportHeight="24">
    <path android:fillColor="#FFFFFFFF"
        android:pathData="M4,5h16a2,2 0,0 1,2 2v10a2,2 0,0 1,-2 2H4a2,2 0,0 1,-2 -2V7a2,2 0,0 1,2 -2zM4.4,7.2L12,12.6l7.6,-5.4L19.4,7H4.6zM4,9.6V17h16V9.6l-8,5.7z"/>
</vector>
''')
print('Icons and splash images written to', os.path.abspath(ROOT))
