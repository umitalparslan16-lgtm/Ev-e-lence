#!/usr/bin/env python3
"""Kârinin ayeti okumayı bitirdiği an (ms), her ayet dosyası için.

Husarî muallim ve Minşâvî öğretici kayıtlarında kârinin okuyuşundan sonra bir kuyruk var (tekrar için bekleme ya da
çocukların tekrarı). Dinle ekranı ayeti kâri bitirince "dinlendi" sayar ve son ayette kuyruğu beklemeden kutlar;
bu betik o anı ölçer.

İki adım:
  python3 scripts/kari-bitis.py --zarf   sesleri everyayah'tan indirir, her dosyanın zarfını (ses yüksekliği + perde,
                                         40 ms'de bir) model-kaynak/kari-analiz/zarf.json'a yazar.
                                         Bulut ortamından everyayah kapalı: bu adım GitHub Actions'ta çalışır
                                         (.github/workflows/kari-bitis.yml).
  python3 scripts/kari-bitis.py          zarftan kârinin bitişini hesaplar, src/data/kari-bitis.json'a yazar
                                         (her yerde çalışır; uygulama bunu kullanır).
"""
import json
import pathlib
import subprocess
import sys
import tempfile
import time
import urllib.request

import numpy as np

KOK = pathlib.Path(__file__).resolve().parent.parent
QURAN = KOK / 'src/data/quran.json'
ZARF = KOK / 'model-kaynak/kari-analiz/zarf.json'
CIKTI = KOK / 'src/data/kari-bitis.json'

KAYNAK = {
    'husary': 'https://everyayah.com/data/Husary_Muallim_128kbps/',
    'minshawy': 'https://everyayah.com/data/Minshawy_Teacher_128kbps/',
}
SR = 16000
HOP = 0.04  # zarf adımı (sn)


def dosyalar():
    q = json.loads(QURAN.read_text())
    ad = []
    for p in q['pages']:
        for it in p['items']:
            if it.get('words') and it['audio'] not in ad:
                ad.append(it['audio'])
    return ad


def indir(url, yol):
    for deneme in range(5):
        try:
            with urllib.request.urlopen(url, timeout=60) as r:
                veri = r.read()
            if len(veri) < 1000:
                raise ValueError('çok küçük')
            yol.write_bytes(veri)
            return
        except Exception as e:  # noqa: BLE001
            if deneme == 4:
                raise
            print(f'  yeniden: {url} ({e})', flush=True)
            time.sleep(2 * 2**deneme)


def coz(yol):
    ham = subprocess.run(
        ['ffmpeg', '-v', 'error', '-i', str(yol), '-ac', '1', '-ar', str(SR), '-f', 's16le', '-'],
        check=True, capture_output=True,
    ).stdout
    return np.frombuffer(ham, dtype=np.int16).astype(np.float32) / 32768


def zarf_cikar(x):
    """40 ms'de bir: ses yüksekliği (dBFS, tam sayı) ve perde (Hz; sessiz/perdesizse 0)."""
    H = int(SR * HOP)
    W = 1024
    pen = np.hanning(W).astype(np.float32)
    n = max(1, (len(x) - W) // H + 1)
    db, f0 = [], []
    lo, hi = SR // 500, SR // 70
    for i in range(n):
        s = x[i * H : i * H + W]
        if len(s) < W:
            s = np.pad(s, (0, W - len(s)))
        rms = float(np.sqrt(np.mean(s * s)) + 1e-9)
        d = 20 * np.log10(rms)
        db.append(int(round(max(d, -99))))
        if d < -45:
            f0.append(0)
            continue
        w = (s - s.mean()) * pen
        spec = np.fft.rfft(w, 2 * W)
        r = np.fft.irfft(np.abs(spec) ** 2)[:W]
        if r[0] <= 0:
            f0.append(0)
            continue
        r = r / r[0]
        k = lo + int(np.argmax(r[lo:hi]))
        f0.append(int(round(SR / k)) if r[k] > 0.45 else 0)
    return {'db': db, 'f0': f0, 'ms': int(round(len(x) / SR * 1000))}


def zarf_adimi():
    ad = dosyalar()
    sonuc = {'hop': int(HOP * 1000), 'kaynak': KAYNAK}
    with tempfile.TemporaryDirectory() as tmp:
        for kari, url in KAYNAK.items():
            sonuc[kari] = {}
            for f in ad:
                yol = pathlib.Path(tmp) / f'{kari}-{f}.mp3'
                indir(f'{url}{f}.mp3', yol)
                z = zarf_cikar(coz(yol))
                sonuc[kari][f] = z
                print(f'{kari} {f}: {z["ms"]} ms', flush=True)
    ZARF.parent.mkdir(parents=True, exist_ok=True)
    ZARF.write_text(json.dumps(sonuc, separators=(',', ':')))


def bolumler(z, hop):
    """Sesli bölümler: [baş, son) kare aralığı; 250 ms'den kısa boşluklar birleştirilir."""
    db = np.array(z['db'], dtype=float)
    taban = np.percentile(db, 10)
    tepe = np.percentile(db, 98)
    esik = max(taban + 12, tepe - 35)
    ses = db > esik
    b = []
    i = 0
    n = len(db)
    while i < n:
        if ses[i]:
            j = i
            while j < n and ses[j]:
                j += 1
            if b and (i - b[-1][1]) * hop < 250:
                b[-1][1] = j
            else:
                b.append([i, j])
            i = j
        else:
            i += 1
    return [x for x in b if (x[1] - x[0]) * hop >= 150]


def bitis_hesapla():
    zarf = json.loads(ZARF.read_text())
    hop = zarf['hop']
    sonuc = {'not': 'Kârinin okumayı bitirdiği an (ms). scripts/kari-bitis.py üretir.'}
    for kari in KAYNAK:
        sonuc[kari] = {}
        for f, z in zarf[kari].items():
            b = bolumler(z, hop)
            if not b:
                continue
            sonuc[kari][f] = b[-1][1] * hop
    CIKTI.write_text(json.dumps(sonuc, ensure_ascii=False, indent=1) + '\n')


if __name__ == '__main__':
    if '--zarf' in sys.argv:
        zarf_adimi()
    else:
        bitis_hesapla()
