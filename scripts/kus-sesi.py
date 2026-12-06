#!/usr/bin/env python3
"""Hüdhüd'ün kuş sesini ElevenLabs denemesinden temiz hâle getirir (uğultu/cızırtı yok, yalnız kuş).

Hüdhüd'ün ötüşü neredeyse saf bir tondur (~600 Hz; üst sesler 40 dB'den zayıf). Bu yüzden ses dosyası
filtrelenmez, yeniden kurulur: her ötüşün gerçek perde eğrisi ve ses yüksekliği değişimi ElevenLabs denemesinden
ölçülür, kuş yalnız bu bilgiyle yeniden çizilir. Arka plandaki uğultu ve hışırtı hiç alınmadığı için tamamen gider.
Aynı ölçümle perde yükseltilebilir (daha ince ses) ve ötüşler birbirine yaklaştırılabilir (daha sık).

  python3 scripts/kus-sesi.py <girdi.mp3> <çıktı.wav> [--perde 1.26] [--aralik 0.17] [--keskin] [--nota 3] [--bosluk 0.15]

Oyundaki ses (kullanıcı 6 Aralık 2026'da 1. örneği, "doğal"ı seçti):
  python3 scripts/kus-sesi.py model-kaynak/ses/aday/ince-2.mp3 otus.wav --bosluk 0.01
  ffmpeg -i otus.wav -af volume=-5dB -ac 1 -ar 44100 -b:a 64k src/assets/ses/hudhud-otus.mp3
  (Ötüş -16 LUFS: Hüdhüd'ün konuşmasıyla aynı yükseklikte; kullanıcı kısığı az buldu.)

Kutlamadaki neşeli seri (iki üçlü, ikincisi biraz daha tiz; ötüşler biraz daha sık):
  python3 scripts/kus-sesi.py model-kaynak/ses/aday/ince-2.mp3 neseli.wav --bosluk 0.01 --aralik 0.15 --seri 2 --yuksel 1.07
  ffmpeg -i neseli.wav -af volume=-5.3dB -ac 1 -ar 44100 -b:a 64k src/assets/ses/hudhud-neseli.mp3

Gerekenler: pip install numpy scipy; ffmpeg
"""
import argparse
import subprocess

import numpy as np
from scipy.io import wavfile
from scipy.signal import butter, hilbert, sosfiltfilt, stft
from scipy.ndimage import uniform_filter1d

FS = 44100


def load(path):
    raw = subprocess.run(['ffmpeg', '-loglevel', 'error', '-i', path, '-ac', '1', '-ar', str(FS), '-f', 'f32le', '-'],
                         check=True, capture_output=True).stdout
    return np.frombuffer(raw, np.float32).astype(np.float64)


def measure(y):
    """Her örnek için perde (Hz) ve ses yüksekliği (temel tonun zarfı)."""
    # perde: kısa pencereli STFT'de 380-1300 Hz arasındaki tepe, parabolik inceltme
    hop = 64
    f, t, Z = stft(y, FS, nperseg=1024, noverlap=1024 - hop)
    M = np.abs(Z)
    band = (f > 380) & (f < 1300)
    fb = f[band]
    Mb = M[band]
    k = Mb.argmax(axis=0)
    k = np.clip(k, 1, len(fb) - 2)
    cols = np.arange(len(k))
    a, b, c = (np.log(Mb[k + d, cols] + 1e-12) for d in (-1, 0, 1))
    den = a - 2 * b + c
    off = np.clip(np.where(np.abs(den) > 1e-9, 0.5 * (a - c) / np.where(den == 0, 1, den), 0), -0.5, 0.5)
    f0 = fb[k] + off * (fb[1] - fb[0])
    f0 = np.interp(np.arange(len(y)) / FS, t, f0)
    # ses yüksekliği: temel tonun çevresi süzülüp Hilbert zarfı (zaman çözünürlüğü iyi)
    sos = butter(4, [380, 1300], 'bandpass', fs=FS, output='sos')
    env = np.abs(hilbert(sosfiltfilt(sos, y)))
    env = uniform_filter1d(env, int(FS * 0.003))
    return f0, env


def notes(env, n_max, floor_db=-32):
    """Ötüşlerin başlangıç/bitiş örnekleri (tepeye göre floor_db üstü, en az 35 ms)."""
    on = 20 * np.log10(env / env.max() + 1e-12) > floor_db
    segs, i = [], 0
    while i < len(on):
        if on[i]:
            j = i
            while j < len(on) and on[j]:
                j += 1
            if j - i > FS * 0.035:
                if segs and i - segs[-1][1] < FS * 0.02:
                    segs[-1] = (segs[-1][0], j)
                else:
                    segs.append((i, j))
            i = j
        else:
            i += 1
    return segs[:n_max]


def synth(f0, env, factor, harm):
    ph = 2 * np.pi * np.cumsum(f0 * factor) / FS
    return env * sum(h * np.sin((i + 1) * ph) for i, h in enumerate(harm))


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('girdi')
    ap.add_argument('cikti')
    ap.add_argument('--perde', type=float, default=1.0, help='perde çarpanı (1.26 = 4 yarım ses ince)')
    ap.add_argument('--aralik', type=float, default=0.17, help='ötüşlerin başlangıçları arası (sn)')
    ap.add_argument('--keskin', action='store_true', help='daha keskin: sert başlangıç, biraz parlak tını')
    ap.add_argument('--nota', type=int, default=3)
    ap.add_argument('--bosluk', type=float, default=0.15, help='ilk ötüşten önceki sessizlik (sn)')
    ap.add_argument('--seri', type=int, default=1, help='kaç üçlü (seri) art arda')
    ap.add_argument('--seri-ara', type=float, default=0.12, help='seriler arası ek sessizlik (sn)')
    ap.add_argument('--yuksel', type=float, default=1.0, help='her yeni seride perde çarpanı (1.07 = daha heyecanlı)')
    a = ap.parse_args()

    y = load(a.girdi)
    f0, env = measure(y)
    segs = notes(env, a.nota)
    if len(segs) < a.nota:
        raise SystemExit(f'{a.girdi}: {a.nota} ötüş bulunamadı ({len(segs)})')
    harm = (1.0, 0.10, 0.04) if a.keskin else (1.0, 0.012, 0.004)
    pad = int(FS * 0.012)
    donem = a.aralik * a.nota + a.seri_ara  # bir serinin süresi
    out = np.zeros(int(FS * (a.bosluk + donem * a.seri + 0.35)))
    for k, (i, (s, e)) in ((k, x) for k in range(a.seri) for x in enumerate(segs)):
        s, e = max(0, s - pad), min(len(y), e + pad)
        # bir sonraki ötüşe binmesin (son ötüş tam boy kalır)
        if i < len(segs) - 1:
            e = min(e, s + int(FS * (a.aralik - 0.012)))
        en = env[s:e] / env.max()
        # ötüşün sessiz kenarlarında perde güvenilmez: güçlü kısımdan uzat, sonra hafifçe yumuşat
        fn = f0[s:e].copy()
        ok = en > en.max() * 0.1
        fn = np.interp(np.arange(len(fn)), np.flatnonzero(ok), fn[ok])
        fn = uniform_filter1d(fn, int(FS * 0.004))
        if a.keskin:
            en = en ** 1.5  # başlangıç ve bitiş daha dik
        part = synth(fn, en, a.perde * a.yuksel ** k, harm)
        # kenarlarda yumuşak geçiş: tık sesi olmasın; kesilen kuyruk yavaşça sönsün
        r, rr = int(FS * 0.004), int(FS * 0.015)
        part[:r] *= np.linspace(0, 1, r)
        part[-rr:] *= np.linspace(1, 0, rr) ** 2
        # üç ötüş aynı güçte duyulsun (asıl kayıtta ilki çok zayıf olabiliyor)
        part /= np.abs(part).max()
        at = int(FS * (a.bosluk + k * donem + i * a.aralik))
        out[at:at + len(part)] += part
    out = out / np.abs(out).max() * 0.89
    # sondaki sessizliği at (son ötüş bitince 30 ms kalsın)
    son = np.flatnonzero(np.abs(out) > 1e-4)
    out = out[:son[-1] + int(FS * 0.03)]
    wavfile.write(a.cikti, FS, (out * 32767).astype(np.int16))
    f_ort = [float(np.median(f0[s:e])) * a.perde for s, e in segs]
    print(f'{a.cikti}: {a.nota} ötüş, perde {", ".join(f"{x:.0f}" for x in f_ort)} Hz, '
          f'ötüş boyu {", ".join(f"{(e - s) / FS:.2f}" for s, e in segs)} sn, aralık {a.aralik} sn')


if __name__ == '__main__':
    main()
