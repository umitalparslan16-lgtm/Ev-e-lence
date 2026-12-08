"""Ezber sesleri: kayıtları metinle hizalar (GitHub Actions'ta çalışır, .github/workflows/ezber-hizala.yml).

Bulut ortamından Hugging Face ve GitHub sürüm dosyalarına ulaşılamadığı için bu iş iş akışında yapılır.

1. Husarî (muallim) kelime zamanları: quran-align (github.com/cpfair/quran-align, CC BY 4.0) sürüm dosyasından,
   data/ezber-metin.json'daki ayetler için -> data/ezber-husary-zaman.json. Kelime sayısı metinle uyuşmazsa durur.
2. Dua kayıtları (model-kaynak/dua/aday/): her kayıt için
   - konuşma bölümleri (sessizlikle ayrılmış) ve her bölümün dili/yazısı (faster-whisper, yalnız bilgi için:
     baştaki Türkçe "... duası" gibi anonsları görmek için),
   - metnin kelime kelime yeri: MMS zorunlu hizalama (ctc-forced-aligner), metnin başına/sonuna "yıldız" konur
     (anons gibi metinde olmayan bölümler oraya düşer). Birkaç aday metin denenir (ör. surelerde başta Eûzü-Besmele
     okunmuş olabilir), hepsinin puanı yazılır.
   -> model-kaynak/dua/hizalama/<ses>_<dua>.json

Yerelde: python3 scripts/ezber-ses.py bu dosyalardan uygulamanın ses parçalarını ve src/data/ezber.json'u üretir.
"""
import io
import json
import os
import subprocess
import sys
import urllib.request
import zipfile

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
ADAY = os.path.join(ROOT, "model-kaynak", "dua", "aday")
OUT = os.path.join(ROOT, "model-kaynak", "dua", "hizalama")
META = json.load(open(os.path.join(ROOT, "data", "ezber-metin.json"), encoding="utf-8"))
DUA = {d["id"]: d for d in META["dualar"]}

EUZU = DUA["euzu"]["parcalar"][0]
BESMELE = DUA["euzu"]["parcalar"][1]


def fix(t):
    return t.replace("~", "ٖ")


def kelimeler(d):
    """Duanın (okunan) kelimeleri, sırayla."""
    if "parcalar" in d:
        return [w for p in d["parcalar"] for w in p.split(" ")]
    out = []
    for _, t, b in d["ayetler"]:
        out += t.split(" ")[b[0]:]
    return out


def ffmpeg():
    try:
        import imageio_ffmpeg

        return imageio_ffmpeg.get_ffmpeg_exe()
    except Exception:
        return "ffmpeg"


def load16k(path):
    import numpy as np

    raw = subprocess.run([ffmpeg(), "-v", "error", "-i", path, "-ac", "1", "-ar", "16000", "-f", "s16le", "-"],
                         capture_output=True, check=True).stdout
    return np.frombuffer(raw, np.int16).astype(np.float32) / 32768


def bolumler(x, sr=16000, gap=0.28, rel=-32):
    """Konuşma bölümleri (sn): enerjisi en yüksek yerlerin 32 dB altına inmeyen, en az 0.28 sn sessizlikle ayrılan."""
    import numpy as np

    hop = int(sr * 0.02)
    n = len(x) // hop
    e = np.sqrt(np.mean(x[: n * hop].reshape(n, hop) ** 2, axis=1) + 1e-10)
    db = 20 * np.log10(e)
    on = db > np.percentile(db, 95) + rel
    segs, i = [], 0
    while i < n:
        if on[i]:
            j = i
            while j < n and on[j]:
                j += 1
            segs.append([i * 0.02, j * 0.02])
            i = j
        else:
            i += 1
    m = []
    for s, t in segs:
        if m and s - m[-1][1] < gap:
            m[-1][1] = t
        else:
            m.append([s, t])
    return [[round(s, 2), round(t, 2)] for s, t in m if t - s > 0.12]


# ---- 1. Husarî kelime zamanları ----
def husary():
    need = {}
    for d in META["dualar"]:
        for k, t, _ in d.get("ayetler", []):
            need[k] = len(t.split(" "))
    tok = os.environ.get("GH_TOKEN") or os.environ.get("GITHUB_TOKEN")
    hdr = {"User-Agent": "ezber-hizala", **({"Authorization": f"Bearer {tok}"} if tok else {})}
    rel = json.load(urllib.request.urlopen(urllib.request.Request(
        "https://api.github.com/repos/cpfair/quran-align/releases", headers=hdr), timeout=60))
    asset = None
    for r in rel:
        for a in r.get("assets", []):
            if a["name"].endswith(".zip"):
                asset = asset or a
    if not asset:
        raise SystemExit("quran-align sürüm dosyası bulunamadı")
    print("quran-align:", asset["browser_download_url"])
    data = urllib.request.urlopen(urllib.request.Request(asset["browser_download_url"], headers={"User-Agent": "ezber-hizala"}),
                                  timeout=300).read()
    z = zipfile.ZipFile(io.BytesIO(data))
    name = next(n for n in z.namelist() if n.endswith("Husary_Muallim_128kbps.json"))
    rows = json.loads(z.read(name))
    by = {f"{r['surah']}:{r['ayah']}": r for r in rows}
    out, hata = {}, []
    for k, n in need.items():
        segs = by[k]["segments"]
        # segment: [kelime başı, kelime sonu (hariç), başlangıç ms, bitiş ms]
        w = [None] * n
        for a, b, s, e in segs:
            if 0 <= a < n:
                w[a] = [s, e]
        top = max((b for _, b, _, _ in segs), default=0)
        if top != n:
            hata.append(f"{k}: metinde {n} kelime, zamanlamada {top}")
        # eksik kelime: komşular arasına yay
        for i in range(n):
            if w[i] is None:
                p = next((w[j][1] for j in range(i - 1, -1, -1) if w[j]), 0)
                q = next((w[j][0] for j in range(i + 1, n) if w[j]), p + 400)
                w[i] = [p, q]
        out[k] = w
    if hata:
        print("UYARI kelime sayısı:", *hata, sep="\n  ")
    json.dump({"source": f"quran-align {asset['browser_download_url']} {name}, CC BY 4.0", "unit": "ms", "ayahs": out},
              open(os.path.join(ROOT, "data", "ezber-husary-zaman.json"), "w", encoding="utf-8"), ensure_ascii=False, indent=0)
    print(f"Husarî zamanları: {len(out)} ayet" + (f", {len(hata)} ayette kelime sayısı uyuşmuyor (yukarıda)" if hata else ""))


# ---- 2. Kayıtlar ----
def adaylar(did, ses):
    """Denenecek metinler: (ad, kelimeler)."""
    d = DUA[did]
    w = kelimeler(d)
    c = [("metin", w)]
    if d["bolum"] == "sure" or did in ("ayetelkursi",):
        c += [("besmele+metin", BESMELE.split(" ") + w), ("euzu+besmele+metin", (EUZU + " " + BESMELE).split(" ") + w)]
    if did in ("rabbena", "rabbenagfirli") and ses == "cocuk":
        o = "rabbenagfirli" if did == "rabbena" else "rabbena"
        c += [(f"{o} (öbür dua)", kelimeler(DUA[o]))]
    if did == "rabbena" and ses == "hoca":
        c += [("rabbena+rabbenagfirli", w + kelimeler(DUA["rabbenagfirli"]))]
    return c


def main():
    import numpy as np
    import torch
    from ctc_forced_aligner import (generate_emissions, get_alignments, get_spans, load_alignment_model,
                                    postprocess_results, preprocess_text)

    os.makedirs(OUT, exist_ok=True)
    model, tokenizer = load_alignment_model("cpu", dtype=torch.float32)
    try:
        from faster_whisper import WhisperModel

        whisper = WhisperModel(os.environ.get("WHISPER", "medium"), device="cpu", compute_type="int8")
    except Exception as e:  # yalnız bilgi için; olmazsa da hizalama yapılır
        print("whisper yok:", e)
        whisper = None

    isler = []
    for d in META["dualar"]:
        for ses, yol in d.get("ses", {}).items():
            if ses in ("cocuk", "hoca"):
                isler.append((d["id"], ses, yol))
    for did, ses, yol in isler:
        path = os.path.join(ADAY, yol)
        x = load16k(path)
        segs = bolumler(x)
        wh = []
        if whisper:
            for s, t in segs:
                parca = x[int(s * 16000): int(t * 16000)]
                try:
                    it, info = whisper.transcribe(parca, beam_size=1, condition_on_previous_text=False, without_timestamps=True)
                    wh.append({"bas": s, "son": t, "dil": info.language, "olasilik": round(info.language_probability, 2),
                               "metin": " ".join(z.text.strip() for z in it)})
                except Exception as e:
                    wh.append({"bas": s, "son": t, "hata": str(e)})
        wave = torch.from_numpy(x)
        emissions, stride = generate_emissions(model, wave, batch_size=4)
        var = []
        for ad, ws in adaylar(did, ses):
            text = " ".join(fix(w) for w in ws)
            try:
                tokens_starred, text_starred = preprocess_text(text, romanize=True, language="ara")
                segments, scores, blank = get_alignments(emissions, tokens_starred, tokenizer)
                spans = get_spans(tokens_starred, segments, blank)
                res = postprocess_results(text_starred, spans, stride, scores)
            except Exception as e:
                var.append({"ad": ad, "hata": repr(e)})
                continue
            kel = [r for r in res if r.get("text") != "<star>"]
            sk = [float(r.get("score", 0)) for r in kel]
            var.append({"ad": ad, "skor": round(sum(sk) / max(len(sk), 1), 3),
                        "kelimeler": [[ws[i] if i < len(ws) else r.get("text"), round(float(r["start"]), 3), round(float(r["end"]), 3),
                                       round(float(r.get("score", 0)), 3)] for i, r in enumerate(kel)]})
        best = max((v for v in var if "skor" in v), key=lambda v: v["skor"], default=None)
        json.dump({"dua": did, "ses": ses, "dosya": yol, "sure": round(len(x) / 16000, 2), "bolumler": segs, "whisper": wh,
                   "varyantlar": var, "en_iyi": best and best["ad"]},
                  open(os.path.join(OUT, f"{ses}_{did}.json"), "w", encoding="utf-8"), ensure_ascii=False, indent=1)
        print(f"{ses}/{did}: " + ", ".join(f"{v['ad']} {v.get('skor', 'HATA')}" for v in var)
              + (" | " + " / ".join(f"{w.get('dil')}:{w.get('metin', '')[:40]}" for w in wh[:3]) if wh else ""))


if __name__ == "__main__":
    if "--husary" in sys.argv:
        husary()
    else:
        main()
