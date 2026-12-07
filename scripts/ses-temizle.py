#!/usr/bin/env python3
"""ElevenLabs ses efekti denemesini oyuna hazırlar: keser, uğultuyu süzer, baş/son sessizliği atar, yumuşak
başlatıp bitirir, ses yüksekliğini eşitler (LUFS) ve küçük bir mp3 yazar.

  python3 scripts/ses-temizle.py <girdi.mp3> <çıktı.mp3> [--lufs -17] [--bas 0] [--son 0.80] [--hp 60] [--kbps 64]

--bas/--son: denemenin yalnız bu aralığı alınır (ör. sondaki tık sesini atmak için).
Hüdhüd'ün konuşması -16 LUFS; ortam sesleri (su, kanat) biraz alçak olsun ki konuşma hep önde kalsın.

Oyundaki sesler (6 Aralık 2026, denemeler model-kaynak/ses/aday/, ölçüp spektrogramına bakarak seçildi):
  python3 scripts/ses-temizle.py model-kaynak/ses/aday/miyav-1.mp3 src/assets/ses/miyav.mp3 --lufs -17 --son 0.80
  python3 scripts/ses-temizle.py model-kaynak/ses/aday/mirr-1.mp3 src/assets/ses/mirr.mp3 --lufs -17 --son 1.11
  python3 scripts/ses-temizle.py model-kaynak/ses/aday/kanat-1.mp3 src/assets/ses/kanat.mp3 --lufs -21 --hp 80 --son 0.74
  python3 scripts/ses-temizle.py model-kaynak/ses/aday/su-2.mp3 src/assets/ses/su.mp3 --lufs -21 --kbps 80
  python3 scripts/ses-temizle.py model-kaynak/ses/aday/sicrama-1.mp3 src/assets/ses/sicrama.mp3 --lufs -20
Oyun alanı (7 Aralık 2026; boing-2 çok alçak frekanslı, telefon hoparlöründe duyulmaz):
  python3 scripts/ses-temizle.py model-kaynak/ses/aday/kay-2.mp3 src/assets/ses/kay.mp3 --lufs -22 --son 1.05
  python3 scripts/ses-temizle.py model-kaynak/ses/aday/boing-1.mp3 src/assets/ses/boing.mp3 --lufs -21 --hp 90
  python3 scripts/ses-temizle.py model-kaynak/ses/aday/toplar-2.mp3 src/assets/ses/toplar.mp3 --lufs -21 --bas 0.40

Gerekenler: pip install numpy scipy; ffmpeg
"""
import argparse
import re
import subprocess
import tempfile

import numpy as np
from scipy.io import wavfile
from scipy.ndimage import minimum_filter1d
from scipy.signal import butter, lfilter, sosfiltfilt

FS = 44100


def load(path):
    raw = subprocess.run(['ffmpeg', '-nostdin', '-loglevel', 'error', '-i', path, '-ac', '1', '-ar', str(FS), '-f', 'f32le', '-'],
                         check=True, capture_output=True).stdout
    return np.frombuffer(raw, np.float32).astype(np.float64)


def lufs(y):
    with tempfile.NamedTemporaryFile(suffix='.wav') as f:
        wavfile.write(f.name, FS, y.astype(np.float32))
        err = subprocess.run(['ffmpeg', '-nostdin', '-hide_banner', '-nostats', '-i', f.name, '-af', 'ebur128', '-f', 'null', '-'],
                             capture_output=True, text=True).stderr
    return float(re.findall(r'I:\s+(-?[\d.]+) LUFS', err)[-1])


def limit(y, tavan):
    """Önden bakan tepe sınırlayıcı: ani vuruşlar (sıçrama, kanat) tavanı geçmesin, ses yine dolgun kalsın."""
    need = np.minimum(1.0, tavan / np.maximum(np.abs(y), 1e-9))
    g = minimum_filter1d(need, int(FS * 0.005) * 2 + 1)  # 5 ms önden
    a = np.exp(-1 / (FS * 0.06))  # 60 ms'de yavaşça geri gelir
    g = np.minimum(g, lfilter([1 - a], [1, -a], g, zi=[g[0] * a])[0])
    return y * g


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('girdi')
    ap.add_argument('cikti')
    ap.add_argument('--lufs', type=float, default=-17)
    ap.add_argument('--bas', type=float, default=0.0)
    ap.add_argument('--son', type=float, default=None)
    ap.add_argument('--hp', type=float, default=60, help='bu frekansın altını süz (uğultu, gümleme)')
    ap.add_argument('--kbps', type=int, default=64)
    a = ap.parse_args()

    y = load(a.girdi)
    y = y[int(a.bas * FS):int(a.son * FS) if a.son else None]
    y = sosfiltfilt(butter(2, a.hp, 'highpass', fs=FS, output='sos'), y)

    # baş/son sessizliği: 10 ms'lik pencerelerde tepeye göre -42 dB altı sessiz sayılır
    n = int(FS * 0.01)
    rms = np.array([np.sqrt(np.mean(y[i:i + n] ** 2) + 1e-15) for i in range(0, len(y) - n, n)])
    on = np.flatnonzero(20 * np.log10(rms / rms.max()) > -42)
    s = max(0, on[0] * n - int(FS * 0.01))
    e = min(len(y), (on[-1] + 1) * n + int(FS * 0.03))
    y = y[s:e]

    # yumuşak başlangıç ve bitiş (tık sesi olmasın)
    r, rr = int(FS * 0.004), min(int(FS * 0.04), len(y) // 4)
    y[:r] *= np.linspace(0, 1, r)
    y[-rr:] *= np.linspace(1, 0, rr) ** 2

    # ses yüksekliği: hedef LUFS; tepe -1 dBFS'i geçmesin (sınırlayıcı en çok 9 dB bastırır)
    tavan = 10 ** (-1 / 20)
    y = y * 10 ** ((a.lufs - lufs(y)) / 20)
    ek = 0.0  # sınırlayıcının yuttuğu yüksekliği geri vermek için ek kazanç (dB)
    for _ in range(6):
        x = limit(y * 10 ** (ek / 20), tavan)
        fark = a.lufs - lufs(x)
        if abs(fark) < 0.3 or ek >= 9:
            break
        ek = min(9.0, ek + fark)
    y = x * min(1.0, tavan / np.abs(x).max())

    with tempfile.NamedTemporaryFile(suffix='.wav') as f:
        wavfile.write(f.name, FS, y.astype(np.float32))
        subprocess.run(['ffmpeg', '-nostdin', '-loglevel', 'error', '-y', '-i', f.name, '-ac', '1', '-ar', str(FS), '-b:a', f'{a.kbps}k', a.cikti],
                       check=True)
    son = load(a.cikti)
    print(f'{a.cikti}: {len(y) / FS:.2f} sn, {lufs(son):.1f} LUFS, tepe {20 * np.log10(np.abs(son).max()):.1f} dBFS')


if __name__ == '__main__':
    main()
