#!/usr/bin/env python3
"""Hüdhüd'ün kuş sesi denemelerini ElevenLabs ses efekti API'siyle üretir (yayın akışında, gizli anahtarla).

data/kus-sesi.json içindeki her ses için `deneme_sayisi` kadar dosya üretir:
model-kaynak/ses/aday/<ad>-<n>.mp3. Var olan dosya yeniden üretilmez (kredi harcanmaz); bir sesi yeniden
denemek için tarifini değiştir ya da dosyasını sil. Temizleme ve kesme burada değil, scripts/kus-sesi.py'de.

  python3 scripts/gen-sfx.py --plan   # kaç dosya üretileceğini yazar, API'ye gitmez
"""
import json
import os
import sys
import urllib.error
import urllib.request
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
CFG = json.loads((ROOT / 'data' / 'kus-sesi.json').read_text())
OUT = ROOT / 'model-kaynak' / 'ses' / 'aday'
URL = 'https://api.elevenlabs.io/v1/sound-generation?output_format=mp3_44100_128'


def todo():
    for ad, tarif in CFG['sesler'].items():
        for n in range(1, CFG['deneme_sayisi'] + 1):
            p = OUT / f'{ad}-{n}.mp3'
            if not p.exists():
                yield ad, tarif, p


def generate(tarif, path, model):
    body = {'text': tarif, 'duration_seconds': CFG['duration_seconds'], 'prompt_influence': CFG['prompt_influence']}
    if model:
        body['model_id'] = model
    req = urllib.request.Request(
        URL,
        data=json.dumps(body).encode(),
        headers={'xi-api-key': os.environ['ELEVENLABS_API_KEY'], 'Content-Type': 'application/json', 'Accept': 'audio/mpeg'},
    )
    with urllib.request.urlopen(req, timeout=120) as r:
        data = r.read()
    if len(data) < 2000:
        raise RuntimeError(f'beklenmedik kısa yanıt ({len(data)} bayt)')
    path.write_bytes(data)


def main():
    work = list(todo())
    if '--plan' in sys.argv:
        print(len(work))
        return
    OUT.mkdir(parents=True, exist_ok=True)
    model = CFG.get('model_id')
    liste_p = OUT / 'liste.json'
    liste = json.loads(liste_p.read_text()) if liste_p.exists() else {}
    for ad, tarif, p in work:
        try:
            generate(tarif, p, model)
        except urllib.error.HTTPError as e:
            msg = e.read().decode(errors='replace')[:300]
            # Model adı API'de yoksa varsayılan modelle bir kez daha dene
            if model and e.code in (400, 422) and 'model' in msg.lower():
                print(f'{model} kullanılamadı ({e.code}): {msg}; varsayılan modelle deneniyor')
                model = None
                generate(tarif, p, model)
            else:
                print(f'HATA {p.name}: {e.code} {msg}')
                sys.exit(1)
        liste[p.name] = {'tarif': tarif, 'model': model or 'varsayılan', 'sure': CFG['duration_seconds'], 'etki': CFG['prompt_influence']}
        print(f'üretildi: {p.name} ({p.stat().st_size // 1024} KB)')
        liste_p.write_text(json.dumps(liste, ensure_ascii=False, indent=1))


if __name__ == '__main__':
    main()
