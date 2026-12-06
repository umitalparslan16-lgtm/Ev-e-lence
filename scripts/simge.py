#!/usr/bin/env python3
"""Uygulama simgelerini (ana ekran simgesi ve telefonun açılış kapağı) Canva çizimindeki Hüdhüd'den hazırlar.

Girdi: model-kaynak/hudhud/dur.png (oyundaki kuşun kaynağı; kuşu scripts/hudhud-kareler.py'deki gibi ayırır).
Çıktı (public/):
  icon-512.png, icon-192.png : köşeleri yuvarlak yeşil kare, kuşun başı ve göğsü (tarayıcı sekmesi, eski telefonlar)
  icon-maskable-512.png      : tam kare; Android simgeyi daire/yuvarlak kare kestiği için kuş ortadaki güvenli
                               dairede (yarıçap %40) durur. Telefonun ana ekranı ve açılış kapağı bunu kullanır.

Gerekenler: pip install pillow numpy scipy
"""
import importlib.util
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw, ImageFilter

ROOT = Path(__file__).resolve().parent.parent
OUT = ROOT / 'public'

spec = importlib.util.spec_from_file_location('kareler', ROOT / 'scripts' / 'hudhud-kareler.py')
kareler = importlib.util.module_from_spec(spec)
spec.loader.exec_module(kareler)

# Uygulamanın yeşili (manifest theme_color #7cc6a4); ortası açık, kenarları koyu
CENTER = np.array([196, 236, 214], np.float32)
EDGE = np.array([96, 178, 142], np.float32)
BUST = 0.68  # kuşun üstten bu kadarı (tepelik, baş, göğüs; ayaklar ve kuyruk dışarıda)


def bird():
    img = kareler.load('dur.png')
    m = kareler.bird_mask(img, (1030, 470))
    ys, xs = np.where(m)
    a = img.copy()
    a[..., 3] *= m
    im = Image.fromarray(a.clip(0, 255).astype(np.uint8))
    return im.crop((xs.min(), ys.min(), xs.max() + 1, ys.max() + 1))


def background(n, glow_at):
    """Yumuşak ışıklı yeşil zemin; ışık kuşun başının arkasında."""
    y, x = np.mgrid[0:n, 0:n].astype(np.float32)
    gx, gy = glow_at
    d = np.sqrt((x - gx) ** 2 + (y - gy) ** 2) / (n * 0.75)
    t = np.clip(d, 0, 1)[..., None] ** 1.2
    rgb = CENTER * (1 - t) + EDGE * t
    return Image.fromarray(np.dstack([rgb, np.full((n, n), 255, np.float32)]).astype(np.uint8), 'RGBA')


def compose(n, height, top, head_x):
    """n x n simge: kuşun büstü `height` boyunda, üstü `top`'ta, başın ortası yatayda simgenin ortasında.
    Kuşun gövdesi alt kenardan taşar (kesik görünmesin); ayaklar simgenin dışında kalır."""
    b = bird()
    s = height / (b.height * BUST)
    b = b.resize((round(b.width * s), round(b.height * s)), Image.LANCZOS)
    x = round(n / 2 - head_x * b.width)
    bg = background(n, (n / 2, top + height * 0.4))
    # kuşun altına hafif gölge (zeminden ayrılsın)
    sh = Image.new('RGBA', bg.size, (0, 0, 0, 0))
    alpha = b.getchannel('A').point(lambda v: v * 0.22)
    sh.paste(Image.new('RGBA', b.size, (40, 70, 50, 255)), (x + round(n * 0.012), top + round(n * 0.02)), alpha)
    bg.alpha_composite(sh.filter(ImageFilter.GaussianBlur(n * 0.018)))
    bg.alpha_composite(b, (x, top))
    return bg


def rounded(im, r):
    m = Image.new('L', (im.width * 4, im.height * 4), 0)
    ImageDraw.Draw(m).rounded_rectangle((0, 0, m.width - 1, m.height - 1), r * 4, fill=255)
    out = im.copy()
    out.putalpha(m.resize(im.size, Image.LANCZOS))
    return out


def save(im, name):
    """256 renkli PNG (dosya ~5 kat küçük; telefon her güncellemede yeniden indirir). Köşeler saydam kalır."""
    q = im.convert('RGB').quantize(255, method=Image.Quantize.MEDIANCUT, dither=Image.Dither.FLOYDSTEINBERG)
    idx = np.array(q)
    idx[np.array(im.getchannel('A')) < 128] = 255
    out = Image.fromarray(idx, 'P')
    out.putpalette(q.getpalette()[: 255 * 3] + [0, 0, 0])
    out.save(OUT / name, optimize=True, transparency=255)


# Başın (göz ile tepeliğin) yatay yeri, büst genişliğine göre
HEAD_X = 0.62

big = rounded(compose(512, 456, 40, HEAD_X), 112)
save(big, 'icon-512.png')
save(big.resize((192, 192), Image.LANCZOS), 'icon-192.png')
# Maskeli: güvenli daire (merkezden %40) içinde kalsın diye daha küçük ve aşağıda
save(compose(512, 392, 62, HEAD_X), 'icon-maskable-512.png')
print('simgeler hazır:', ', '.join(p.name for p in sorted(OUT.glob('icon*.png'))))
