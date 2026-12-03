"""Hüdhüd seslerini ayrıntılı denetler ve farklı üretim yollarını dener (yalnız CI'da, elle çalıştırılır).

  python scripts/voice-lab.py analyze           # public/voice içindeki her dosyayı cümleciklere böler,
                                               # her cümleciğin örnek kayda benzerliğini ve perdesini yazar
  python scripts/voice-lab.py try id1,id2 ...   # seçilen cümleleri farklı yollarla üretip karşılaştırır
                                               # (ElevenLabs kredisi harcar; sonuç dosyaları yayına girmez)
"""
import json
import os
import re
import statistics
import subprocess
import sys
import urllib.request

import numpy as np

sys.argv, ARGS = sys.argv[:1] + ["--plan"], sys.argv[1:]
import importlib.util  # noqa: E402

spec = importlib.util.spec_from_file_location("gv", os.path.join(os.path.dirname(__file__), "gen-voice.py"))
gv = importlib.util.module_from_spec(spec)
_stdout = sys.stdout
sys.stdout = open(os.devnull, "w")  # gen-voice --plan çıktısını gizle
spec.loader.exec_module(gv)
sys.stdout = _stdout

from resemblyzer import VoiceEncoder, preprocess_wav  # noqa: E402

enc = VoiceEncoder("cpu", verbose=False)
OUT = gv.OUT
LAB = os.path.join(OUT, ".lab")
os.makedirs(LAB, exist_ok=True)


def emb(x):
    w = preprocess_wav(x, source_sr=16000)
    return enc.embed_utterance(w) if len(w) > 8000 else None


ref_path = os.path.join(LAB, "ref.mp3")
urllib.request.urlretrieve(gv.EL["preview_url"], ref_path)
REF = emb(gv.pcm(ref_path))


def chunks(x, sr=16000):
    """Sessizliklerden (>= 220 ms) böl; 0,7 sn'den kısa parçaları komşusuna kat."""
    n = int(0.02 * sr)
    rms = np.array([np.sqrt(np.mean(x[i:i + n] ** 2)) for i in range(0, len(x) - n, n)])
    th = max(0.01, 0.08 * np.percentile(rms, 95))
    voiced = rms > th
    segs, start, quiet = [], None, 0
    for i, v in enumerate(voiced):
        if v:
            if start is None:
                start = i
            quiet = 0
        elif start is not None:
            quiet += 1
            if quiet >= 11:
                segs.append([start, i - quiet + 1])
                start, quiet = None, 0
    if start is not None:
        segs.append([start, len(voiced)])
    merged = []
    for s in segs:
        if merged and (s[1] - s[0]) * n < 0.7 * sr:
            merged[-1][1] = s[1]
        elif merged and (merged[-1][1] - merged[-1][0]) * n < 0.7 * sr:
            merged[-1][1] = s[1]
        else:
            merged.append(s)
    return [x[a * n:b * n] for a, b in merged]


def report(name, path):
    x = gv.pcm(path)
    whole = emb(x)
    sw = float(whole @ REF) if whole is not None else None
    parts = []
    for c in chunks(x):
        e = emb(c)
        parts.append((len(c) / 16000, gv.pitch(c), float(e @ REF) if e is not None else None))
    sims = [p[2] for p in parts if p[2] is not None]
    pm = min(sims) if sims else None
    hz = [p[1] for p in parts if p[1]]
    jump = max(hz) / min(hz) if len(hz) > 1 else 1
    desc = "  ".join(f"[{d:.1f}s {h or 0:.0f}Hz {s if s is None else round(s, 2)}]" for d, h, s in parts)
    return sw, pm, jump, len(x) / 16000, desc


def analyze():
    rows = []
    for f in sorted(os.listdir(OUT)):
        if not f.endswith(".mp3") or f.startswith("."):
            continue
        sw, pm, jump, dur, desc = report(f[:-4], os.path.join(OUT, f))
        rows.append((pm if pm is not None else 1, f[:-4], sw, pm, jump, dur, desc))
    rows.sort()
    print(f"{'cümle':22s} {'süre':>5s} {'bütün':>6s} {'en kötü parça':>13s} {'perde sıçraması':>15s}")
    for _, f, sw, pm, jump, dur, desc in rows:
        print(f"{f:22s} {dur:5.1f} {sw or 0:6.2f} {pm or 0:13.2f} {jump:15.2f}   {desc}")
    long = [r for r in rows if r[5] >= 4]
    print(f"\nUzun (>=4 sn) {len(long)} cümle: en kötü parça ortancası {statistics.median([r[3] or 0 for r in long]):.2f}")
    short = [r for r in rows if r[5] < 4]
    print(f"Kısa {len(short)} cümle: bütün benzerlik ortancası {statistics.median([r[2] or 0 for r in short]):.2f}")


def gen_el(text, path, model, settings, seed, prev=None, nxt=None, lang=True):
    body = {"text": text, "model_id": model, "seed": seed, "voice_settings": settings}
    if lang:
        body["language_code"] = "tr"
    if prev:
        body["previous_text"] = prev
    if nxt:
        body["next_text"] = nxt
    req = urllib.request.Request(
        f"https://api.elevenlabs.io/v1/text-to-speech/{gv.EL['voice_id']}?output_format=mp3_44100_128",
        data=json.dumps(body).encode(),
        headers={"xi-api-key": gv.EL_KEY, "Content-Type": "application/json", "Accept": "audio/mpeg"},
    )
    with urllib.request.urlopen(req, timeout=90) as r, open(path, "wb") as fh:
        fh.write(r.read())


def sentences(t):
    return [s for s in re.split(r"(?<=[.?])\s+", t.strip()) if s]


def concat(paths, out, gap=0.28):
    inputs, filt = [], []
    for i, p in enumerate(paths):
        inputs += ["-i", p]
        filt.append(f"[{i}:a]aresample=44100,aformat=channel_layouts=mono,apad=pad_dur={gap}[a{i}]")
    filt.append("".join(f"[a{i}]" for i in range(len(paths))) + f"concat=n={len(paths)}:v=0:a=1[o]")
    subprocess.run([gv.FFMPEG, "-loglevel", "error", "-y", *inputs, "-filter_complex", ";".join(filt), "-map", "[o]", out], check=True)


def try_ids(ids, ways):
    base = gv.SETTINGS
    for fid in ids:
        text = gv.jobs[fid]
        print(f"\n== {fid}: {text}")
        cur = os.path.join(OUT, f"{fid}.mp3")
        if os.path.exists(cur):
            sw, pm, jump, dur, desc = report(fid, cur)
            print(f"  şimdiki      bütün {sw:.2f} en kötü {pm or 0:.2f} sıçrama {jump:.2f}  {desc}")
        for way in ways:
            raw = os.path.join(LAB, f"{fid}.{way}.raw.mp3")
            out = os.path.join(LAB, f"{fid}.{way}.mp3")
            try:
                if way == "v2-cumle":  # cümle cümle üret, önceki/sonraki metinle bağla, birleştir
                    ss = sentences(text)
                    ps = []
                    for i, s in enumerate(ss):
                        p = os.path.join(LAB, f"{fid}.{way}.{i}.mp3")
                        gen_el(s, p, "eleven_multilingual_v2", base, gv.SEED,
                               prev=" ".join(ss[:i]) or None, nxt=" ".join(ss[i + 1:]) or None)
                        ps.append(p)
                    concat(ps, raw)
                elif way == "v2-kararli":
                    gen_el(text, raw, "eleven_multilingual_v2", {**base, "stability": 0.85, "similarity_boost": 0.95}, gv.SEED)
                elif way == "turbo25":
                    gen_el(text, raw, "eleven_turbo_v2_5", base, gv.SEED)
                elif way == "flash25":
                    gen_el(text, raw, "eleven_flash_v2_5", base, gv.SEED)
                elif way == "v3":
                    gen_el(text, raw, "eleven_v3", {"stability": 0.5, "similarity_boost": 0.85, "style": 0.0, "use_speaker_boost": True}, gv.SEED)
                gv.post(raw, out)
                sw, pm, jump, dur, desc = report(fid, out)
                print(f"  {way:12s} bütün {sw:.2f} en kötü {pm or 0:.2f} sıçrama {jump:.2f}  {desc}")
            except Exception as e:
                print(f"  {way:12s} HATA {e}")


if ARGS[:1] == ["analyze"]:
    analyze()
elif ARGS[:1] == ["try"]:
    try_ids(ARGS[1].split(","), ARGS[2].split(",") if len(ARGS) > 2 else ["v2-cumle", "v2-kararli", "turbo25"])
