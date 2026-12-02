"""Hüdhüd'ün cümlelerini hazır ses dosyalarına (MP3) çevirir.

İki motor:
  - ElevenLabs: ELEVENLABS_API_KEY ortam değişkeni (GitHub secret) ve voice-config.json'da voice_id varsa.
  - Microsoft Edge (Emel): anahtar gerekmez, yedek motor.
GitHub Actions'ta derlemeden önce çalışır. Çıktı: public/voice/<id>.mp3 ve manifest.json
"""
import asyncio
import json
import os
import re
import sys

import urllib.request

import edge_tts

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT = os.path.join(ROOT, "public", "voice")


def load(name):
    with open(os.path.join(ROOT, "data", name), encoding="utf-8") as f:
        return json.load(f)


cfg = load("voice-config.json")
lines = load("hudhud-lines.json")
letters = load("letters.json")


def without_name(text):
    t = re.sub(r"\s*\{ad\}", "", text)
    return re.sub(r"\s+([!?.,])", r"\1", t)


jobs = {}
for lid, text in lines.items():
    if "{ad}" in text:
        jobs[lid] = text.replace("{ad}", cfg["name"])
        jobs[f"{lid}-noname"] = without_name(text)
    else:
        jobs[lid] = text

names = letters["names"]
for a, b in letters["confusable"]:
    for x, y in ((a, b), (b, a)):
        jobs[f"harf-{ord(x):x}-{ord(y):x}"] = f"{names[x]} mi, {names[y]} mi?"


EL_KEY = os.environ.get("ELEVENLABS_API_KEY", "").strip()
EL = cfg.get("elevenlabs", {})
USE_EL = bool(EL_KEY and EL.get("voice_id")) and cfg.get("engine", "auto") in ("auto", "elevenlabs")
ENGINE = f"elevenlabs:{EL.get('voice_id')}" if USE_EL else cfg["edge"]["voice"]


def eleven(text, path):
    body = json.dumps({
        "text": text,
        "model_id": EL.get("model_id", "eleven_multilingual_v2"),
        "language_code": "tr",
        "voice_settings": {
            "stability": EL.get("stability", 0.45),
            "similarity_boost": EL.get("similarity_boost", 0.8),
            "style": EL.get("style", 0.35),
            "use_speaker_boost": True,
        },
    }).encode()
    req = urllib.request.Request(
        f"https://api.elevenlabs.io/v1/text-to-speech/{EL['voice_id']}?output_format=mp3_44100_128",
        data=body,
        headers={"xi-api-key": EL_KEY, "Content-Type": "application/json", "Accept": "audio/mpeg"},
    )
    with urllib.request.urlopen(req, timeout=60) as r, open(path, "wb") as f:
        f.write(r.read())


# Önbellek: aynı metin + aynı ses daha önce üretildiyse tekrar üretme (ElevenLabs kredisi harcanmasın)
CACHE = os.path.join(OUT, "texts.json")
try:
    with open(CACHE, encoding="utf-8") as f:
        cache = json.load(f)
except Exception:
    cache = {}
EDGE = cfg["edge"]["voice"]
used = {}


async def edge(text, path):
    e = cfg["edge"]
    c = edge_tts.Communicate(text, e["voice"], rate=e["rate"], pitch=e["pitch"])
    await asyncio.wait_for(c.save(path), 60)


async def make(fid, text, sem):
    path = os.path.join(OUT, f"{fid}.mp3")
    want = f"{ENGINE}|{text}"
    if cache.get(fid) == want and os.path.exists(path) and os.path.getsize(path) > 500:
        used[fid] = ENGINE
        return fid
    async with sem:
        engines = [ENGINE, EDGE] if USE_EL else [EDGE]
        for eng in engines:  # ElevenLabs olmazsa o cümle Emel ile üretilir
            for attempt in range(3):
                try:
                    if eng == EDGE:
                        await edge(text, path)
                    else:
                        await asyncio.to_thread(eleven, text, path)
                    if os.path.getsize(path) > 500:
                        cache[fid] = f"{eng}|{text}"
                        used[fid] = eng
                        return fid
                except Exception as e:  # ağ/kota hatası: tekrar dene
                    print(f"! {fid} ({eng}): {e}", file=sys.stderr)
                    if "401" in str(e) or "quota" in str(e).lower():
                        break
                await asyncio.sleep(1.5 * (attempt + 1))
    return None


async def main():
    os.makedirs(OUT, exist_ok=True)
    sem = asyncio.Semaphore(2 if USE_EL else 4)
    done = await asyncio.gather(*(make(k, v, sem) for k, v in jobs.items()))
    files = sorted(f for f in done if f)
    with open(CACHE, "w", encoding="utf-8") as f:
        json.dump({k: v for k, v in cache.items() if k in jobs}, f, ensure_ascii=False)
    n_el = sum(1 for f in files if used.get(f) == ENGINE and USE_EL)
    if USE_EL and n_el < len(files):
        print(f"UYARI: {len(files) - n_el} cümle ElevenLabs yerine Emel ile üretildi", file=sys.stderr)
    with open(os.path.join(OUT, "manifest.json"), "w", encoding="utf-8") as f:
        json.dump({"name": cfg["name"], "voice": ENGINE, "files": files}, f, ensure_ascii=False)
    print(f"Hüdhüd sesleri: {len(files)}/{len(jobs)} üretildi ({ENGINE})")
    if not files:
        sys.exit(1)


asyncio.run(main())
