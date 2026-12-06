#!/usr/bin/env python3
"""Hüdhüd'ün 2B hareket karelerini hazırlar (bir kez çalıştırılır; çıktılar depoya konur).

Girdi: model-kaynak/hudhud/ (Canva'dan, arka planı silinmiş PNG'ler)
  dur.png, konus.png, kirp.png : dört görünüşlü tasarım sayfası (1680x944). Oyunda soldan 3. (çapraz duran) kuş.
                                 konus/kirp aynı sayfanın düzenlenmişi; gövdede küçük farklar olduğu için
                                 bunlardan yalnız gaga / göz bölgesi alınıp duruş resminin üstüne konur
                                 (konuşurken gövde titremesin).
  uc1.png, uc2.png             : tek kuş, uçarken kanat yukarı / aşağı (1264x1264).
Çıktı: src/assets/hudhud/*.webp ve src/assets/hudhud/olcu.json (uçuş karelerinin duruşa göre yeri).

Gerekenler: pip install pillow numpy scipy
"""
import json
from pathlib import Path

import numpy as np
from PIL import Image
from scipy import ndimage as ndi

ROOT = Path(__file__).resolve().parent.parent
SRC = ROOT / 'model-kaynak' / 'hudhud'
OUT = ROOT / 'src' / 'assets' / 'hudhud'
H_DUR = 680  # duruş karelerinin yüksekliği (en büyük kuş telefonda ~250 css px x 2.75)
FLY_SCALE = 1.4  # uçuş resimlerinde kuş, duruştakinden bu kadar büyük çizilmiş (göz-tepelik uzaklığı)
Q = 82


def load(name):
    return np.asarray(Image.open(SRC / name).convert('RGBA')).astype(np.float32)


def bird_mask(img, near):
    """Sayfadaki kuşlardan `near` noktasına en yakın olanın maskesi (komşu kuşun gagası girmesin)."""
    a = img[..., 3] > 20
    lab, n = ndi.label(a)
    sizes = ndi.sum(a, lab, range(1, n + 1))
    best, bd = None, 1e18
    for i, s in enumerate(sizes):
        if s < 20000:
            continue
        ys, xs = np.where(lab == i + 1)
        d = (xs.mean() - near[0]) ** 2 + (ys.mean() - near[1]) ** 2
        if d < bd:
            best, bd = i + 1, d
    m = lab == best
    # kuşa yapışık küçük parçalar (tepelik ucu vb.) ve yumuşak kenarlar
    small = (lab > 0) & ~np.isin(lab, [i + 1 for i, s in enumerate(sizes) if s >= 20000])
    near_small = small & ndi.binary_dilation(m, iterations=12)
    return ndi.binary_dilation(m | near_small, iterations=4)


def patch(base, var, box, thr=55, grow=10, soft=3.0):
    """var'ın box içinde base'den belirgin farklı olduğu yeri yumuşak kenarlı maske olarak döndürür."""
    d = np.abs(var - base).sum(axis=2)
    d = ndi.gaussian_filter(d, 2.5)
    x0, y0, x1, y1 = box
    m = np.zeros(d.shape, bool)
    m[y0:y1, x0:x1] = d[y0:y1, x0:x1] > thr
    m = ndi.binary_opening(m, iterations=2)
    m = ndi.binary_fill_holes(ndi.binary_dilation(m, iterations=grow))
    w = ndi.gaussian_filter(m.astype(np.float32), soft)
    return np.clip(w, 0, 1)[..., None]


def save(arr, name, h=None):
    im = Image.fromarray(np.clip(arr + 0.5, 0, 255).astype(np.uint8), 'RGBA')
    if h:
        im = im.resize((round(im.width * h / im.height), h), Image.LANCZOS)
    im.save(OUT / name, 'WEBP', quality=Q, method=6, alpha_quality=90)
    print(f'{name}: {im.width}x{im.height}, {(OUT / name).stat().st_size // 1024} KB')
    return im.size


def main():
    OUT.mkdir(parents=True, exist_ok=True)
    dur, konus, kirp = load('dur.png'), load('konus.png'), load('kirp.png')
    keep = bird_mask(dur, (1030, 470))
    ys, xs = np.where(keep)
    box = (xs.min() - 4, ys.min() - 4, xs.max() + 5, ys.max() + 5)  # kırpma (x0, y0, x1, y1)

    frames = {}
    # konuşma: gaga ve ağız; göz kırpma: iki göz (kafa bölgesi dışındaki küçük farklar alınmaz)
    for name, var, region in (('konus', konus, (1060, 320, 1242, 528)), ('kirp', kirp, (1030, 315, 1195, 410))):
        w = patch(dur, var, region)
        frames[name] = dur * (1 - w) + var * w
        frames[name][..., 3] *= keep | (w[..., 0] > 0.02)
    frames['dur'] = dur.copy()
    frames['dur'][..., 3] *= keep
    x0, y0, x1, y1 = box
    for k, v in frames.items():
        save(v[y0:y1, x0:x1], f'{k}.webp', H_DUR)

    # uçuş kareleri: ikisinin ortak kutusu; ölçü duruş karesine göre (göz aynı yerde kalsın)
    uc = [load('uc1.png'), load('uc2.png')]
    a = (uc[0][..., 3] > 8) | (uc[1][..., 3] > 8)
    ys, xs = np.where(a)
    fb = (xs.min() - 4, ys.min() - 4, xs.max() + 5, ys.max() + 5)
    sc = H_DUR / (y1 - y0)  # duruş karesinin küçültme oranı
    fh = round((fb[3] - fb[1]) * sc / FLY_SCALE)
    for i, v in enumerate(uc):
        save(v[fb[1]:fb[3], fb[0]:fb[2]], f'uc{i + 1}.webp', fh)
    eye_dur = (1074 - x0, 367 - y0)  # sayfadaki göz merkezi (ölçüldü)
    eye_uc = (717 - fb[0], 463 - fb[1])
    W, H = x1 - x0, y1 - y0
    k = 1 / FLY_SCALE
    olcu = {
        'oran': round(W / H, 4),  # duruş karesi genişlik / yükseklik
        # uçuş karesinin duruş kutusuna göre yeri ve boyu (yüzde)
        'uc': {
            'sol': round((eye_dur[0] - eye_uc[0] * k) / W * 100, 2),
            'ust': round((eye_dur[1] - eye_uc[1] * k) / H * 100, 2),
            'gen': round((fb[2] - fb[0]) * k / W * 100, 2),
            'yuk': round((fb[3] - fb[1]) * k / H * 100, 2),
        },
        'goz': [round(eye_dur[0] / W, 3), round(eye_dur[1] / H, 3)],
    }
    (OUT / 'olcu.json').write_text(json.dumps(olcu, indent=2) + '\n')
    print(olcu)


if __name__ == '__main__':
    main()
