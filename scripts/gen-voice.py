"""Hüdhüd'ün cümlelerini hazır ses dosyalarına (MP3) çevirir.

Hüdhüd'ün TEK bir sesi vardır:
  - ElevenLabs: ELEVENLABS_API_KEY ortam değişkeni (GitHub secret) ve voice-config.json'da voice_id varsa.
    Bütün cümleler aynı ses, aynı model ve aynı sabit ayarlarla üretilir. ElevenLabs bir cümleyi
    üretemezse o cümle başka sesle DOLDURULMAZ (uygulama o cümlede sadece yazıyı gösterir).
  - Microsoft Edge (Emel): yalnızca hiç ElevenLabs anahtarı yoksa.

Tutarlılık için:
  1. Sabit ayarlar (yüksek kararlılık, stil 0, sabit tohum/seed). Konuşma metninde ünlemler noktaya
     çevrilir (ekranda ünlem kalır): model ünlemde sesi çok tizleştiriyordu.
  2. Her dosyada baştaki/sondaki sessizlik kırpılır, ses seviyesi eşitlenir (ffmpeg loudnorm, iki geçiş).
  3. Ölçüt: sesin ElevenLabs'teki kendi örnek kaydı (voice-config.json → preview_url). Her cümlenin
     ses perdesi (Praat) ve — kuruluysa — konuşmacı benzerliği (Resemblyzer) bu örnekle karşılaştırılır.
     Uymayan YENİ cümle başka tohumla yeniden üretilir, en uygunu seçilir. Tablo CI günlüğüne yazılır.
  4. Birden çok cümlelik uzun konuşmalar daha kararlı ayarla üretilir ve cümle içinde perde sıçraması
     (bir cümlecik çok tiz, öbürü çok kalın → "başka biri konuşuyor" hissi) ayrıca denetlenir.

Kullanım: python scripts/gen-voice.py [--plan]   (--plan: kaç cümlenin üretileceğini yazar, çıkar)
Çıktı: public/voice/<id>.mp3, manifest.json, texts.json
"""
import asyncio
import hashlib
import json
import math
import os
import re
import shutil
import statistics
import subprocess
import sys
import urllib.request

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
    t = re.sub(r"\s+([!?.,])", r"\1", t)
    return re.sub(r"^[,\s]+", "", t)


# Konuşma metni: ekranda yazanla aynı; yalnız okunuşu bozan işaretler sadeleşir ve ünlem noktaya döner.
SPEAK_FIX = {"â": "a", "î": "i", "û": "u", "Â": "A", "Î": "İ", "Û": "U", "!": "."}


def speech(text):
    for a, b in SPEAK_FIX.items():
        text = text.replace(a, b)
    return text


jobs = {}  # dosya adı -> konuşma metni
ERTELE = tuple(cfg.get("ertele", []))  # bu önekli cümleler şimdilik üretilmez (kredi azken; uygulamada yazıyla görünür)
for lid, text in lines.items():
    if ERTELE and lid.startswith(ERTELE):
        continue
    if "{ad}" in text:
        jobs[lid] = speech(text.replace("{ad}", cfg["name"]))
        jobs[f"{lid}-noname"] = speech(without_name(text))
    else:
        jobs[lid] = speech(text)

names = {**letters["names"], **letters.get("speak", {})}
MI = {"a": "mı", "ı": "mı", "e": "mi", "i": "mi", "o": "mu", "u": "mu", "ö": "mü", "ü": "mü"}


def with_mi(name):  # soru eki ünlü uyumuyla: be mi, tı mı, nun mu (src/lib/data.ts ile aynı)
    v = next((c for c in reversed(name) if c in MI), "e")
    return f"{name} {MI[v]}"


for a, b in letters["confusable"]:
    for x, y in ((a, b), (b, a)):
        q = letters["question"].replace("{a}", with_mi(names[x])).replace("{b}", with_mi(names[y]))
        jobs[f"harf-{ord(x):x}-{ord(y):x}"] = speech(q[0].upper() + q[1:])


EL_KEY = os.environ.get("ELEVENLABS_API_KEY", "").strip()
EL = cfg.get("elevenlabs", {})
USE_EL = bool(EL_KEY and EL.get("voice_id")) and cfg.get("engine", "auto") in ("auto", "elevenlabs")
SETTINGS = {
    "stability": EL.get("stability", 0.7),
    "similarity_boost": EL.get("similarity_boost", 0.85),
    "style": EL.get("style", 0.0),
    "use_speaker_boost": True,
    "speed": EL.get("speed", 1.0),
}
# Uzun (birden çok cümlelik) konuşmalar: daha kararlı ayar, cümleler arasında ses perdesi oynamasın
LONG_SETTINGS = {
    **SETTINGS,
    "stability": EL.get("long_stability", 0.85),
    "similarity_boost": EL.get("long_similarity", 0.95),
}
SEED = int(EL.get("seed", 4242))
REROLL = EL.get("reroll", {})  # {"dogru1": 3} -> o cümle elle başka tohumla yeniden üretilir
POST = "post2"  # sessizlik kırpma + ses seviyesi eşitleme sürümü
VOICE_PREFIX = f"elevenlabs:{EL.get('voice_id')}:"


def sentences(t):
    return [x for x in re.split(r"(?<=[.?])\s+", t.strip()) if x]


LONG = {fid for fid, t in jobs.items() if len(sentences(t)) > 1}


def sig(settings):
    return hashlib.sha1(json.dumps([EL.get("model_id"), settings, SEED], sort_keys=True).encode()).hexdigest()[:8]


if USE_EL:
    ENGINE = f"{VOICE_PREFIX}{sig(SETTINGS)}:{POST}"
    ENGINE_LONG = f"{VOICE_PREFIX}{sig(LONG_SETTINGS)}:{POST}"
else:
    ENGINE = ENGINE_LONG = f"{cfg['edge']['voice']}:{POST}"


def base(fid):  # "dogru1~2" (denetim denemesi) -> "dogru1"
    return fid.split("~")[0]


def engine_for(fid):
    return ENGINE_LONG if base(fid) in LONG else ENGINE


def settings_for(fid):
    return LONG_SETTINGS if base(fid) in LONG else SETTINGS


def seed_for(fid):
    return SEED + 100 * int(REROLL.get(fid, 0))


spent = 0  # bu çalıştırmada ElevenLabs'e gönderilen karakter (kredi)
CHAR_BUDGET = int(cfg.get("char_budget", 4500))


def eleven(text, path, seed, settings):
    global spent
    spent += len(text)
    body = json.dumps({
        "text": text,
        "model_id": EL.get("model_id", "eleven_multilingual_v2"),
        "language_code": "tr",
        "seed": seed,
        "voice_settings": settings,
    }).encode()
    req = urllib.request.Request(
        f"https://api.elevenlabs.io/v1/text-to-speech/{EL['voice_id']}?output_format=mp3_44100_128",
        data=body,
        headers={"xi-api-key": EL_KEY, "Content-Type": "application/json", "Accept": "audio/mpeg"},
    )
    with urllib.request.urlopen(req, timeout=60) as r, open(path, "wb") as f:
        f.write(r.read())


async def edge(text, path):
    import edge_tts

    e = cfg["edge"]
    c = edge_tts.Communicate(text, e["voice"], rate=e["rate"], pitch=e["pitch"])
    await asyncio.wait_for(c.save(path), 60)


# ---- son işlem: sessizlik kırp + ses seviyesi eşitle ----
FFMPEG = shutil.which("ffmpeg")
TRIM = (
    "silenceremove=start_periods=1:start_silence=0.04:start_threshold=-45dB,"
    "areverse,silenceremove=start_periods=1:start_silence=0.08:start_threshold=-45dB,areverse"
)


def post(raw, out):
    if not FFMPEG:
        shutil.copyfile(raw, out)
        return
    p = subprocess.run(
        [FFMPEG, "-hide_banner", "-nostats", "-i", raw, "-af", f"{TRIM},loudnorm=I=-16:TP=-1.5:LRA=11:print_format=json", "-f", "null", "-"],
        capture_output=True, text=True,
    )
    m = json.loads(p.stderr[p.stderr.rindex("{"):p.stderr.rindex("}") + 1])
    ln = (
        f"loudnorm=I=-16:TP=-1.5:LRA=11:measured_I={m['input_i']}:measured_TP={m['input_tp']}:"
        f"measured_LRA={m['input_lra']}:measured_thresh={m['input_thresh']}:offset={m['target_offset']}:linear=true"
    )
    subprocess.run(
        [FFMPEG, "-hide_banner", "-loglevel", "error", "-y", "-i", raw, "-af", f"{TRIM},{ln},apad=pad_dur=0.12",
         "-ar", "44100", "-ac", "1", "-c:a", "libmp3lame", "-b:a", "112k", out],
        check=True,
    )


# ---- denetim: ses perdesi (Praat) + konuşmacı benzerliği (Resemblyzer) ----
def pcm(path):
    import numpy as np

    raw = subprocess.run([FFMPEG, "-loglevel", "error", "-i", path, "-f", "s16le", "-ac", "1", "-ar", "16000", "-"], capture_output=True).stdout
    return np.frombuffer(raw, dtype=np.int16).astype(np.float32) / 32768


def chunks(x, sr=16000):
    """Sessizliklerden (>= 220 ms) böl; 0,7 sn'den kısa parçaları komşusuna kat (≈ cümlecikler)."""
    import numpy as np

    n = int(0.02 * sr)
    if len(x) < 2 * n:
        return [x]
    rms = np.array([np.sqrt(np.mean(x[i:i + n] ** 2)) for i in range(0, len(x) - n, n)])
    th = max(0.01, 0.08 * np.percentile(rms, 95))
    segs, start, quiet = [], None, 0
    for i, v in enumerate(rms > th):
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
        segs.append([start, len(rms)])
    merged = []
    for a in segs:
        if merged and ((a[1] - a[0]) * n < 0.7 * sr or (merged[-1][1] - merged[-1][0]) * n < 0.7 * sr):
            merged[-1][1] = a[1]
        else:
            merged.append(a)
    return [x[a * n:b * n] for a, b in merged] or [x]


def pitch(x):
    """Konuşmanın ortanca ses perdesi (Hz)."""
    import numpy as np

    if len(x) < 4000:
        return None
    try:
        import parselmouth

        f = parselmouth.Sound(x.astype(np.float64), 16000).to_pitch_ac(pitch_floor=100, pitch_ceiling=600).selected_array["frequency"]
        f = f[f > 0]
        return float(np.median(f)) if len(f) >= 5 else None
    except ImportError:
        pass
    sr, n, hop = 16000, 640, 160
    lo, hi = sr // 600, sr // 100
    frames = [x[i:i + n] for i in range(0, len(x) - n, hop)]
    rms = np.array([np.sqrt(np.mean(f * f)) for f in frames])
    gate = 0.25 * np.percentile(rms, 95)
    f0 = []
    for f, r in zip(frames, rms):
        if r < gate:
            continue
        f = f - f.mean()
        ac = np.fft.irfft(np.abs(np.fft.rfft(f, 2 * n)) ** 2)[:n]
        if ac[0] <= 0:
            continue
        ac = ac / ac[0]
        lag = lo + int(np.argmax(ac[lo:hi]))
        if ac[lag] > 0.55:
            f0.append(sr / lag)
    return float(np.median(f0)) if len(f0) >= 8 else None


class Judge:
    """Bir cümlenin sesin kendi örneğine ne kadar benzediğini ölçer."""

    def __init__(self):
        self.enc = None
        self.ref_hz = None
        self.ref_emb = None
        ref = None
        url = EL.get("preview_url") if USE_EL else None
        if url:
            ref = os.path.join(OUT, ".ref.mp3")
            try:
                urllib.request.urlretrieve(url, ref)
            except Exception as e:
                print(f"! örnek ses indirilemedi: {e}", file=sys.stderr)
                ref = None
        try:
            from resemblyzer import VoiceEncoder

            self.enc = VoiceEncoder("cpu", verbose=False)
        except Exception as e:  # kurulu değilse yalnız ses perdesi
            print(f"(konuşmacı benzerliği ölçülmüyor: {e.__class__.__name__})")
        if ref:
            x = pcm(ref)
            self.ref_hz = pitch(x)
            self.ref_emb = self.embed(x)
            print(f"Ölçüt: {EL.get('label', '')} örnek kaydı, ses perdesi {self.ref_hz:.0f} Hz")

    def embed(self, x):
        if not self.enc:
            return None
        from resemblyzer import preprocess_wav

        w = preprocess_wav(x, source_sr=16000)
        return self.enc.embed_utterance(w) if len(w) > 3200 else None

    def measure(self, path):
        """(ortanca perde, örneğe benzerlik, ses izi, cümleciklerin perdeleri)"""
        x = pcm(path)
        hz = pitch(x)
        e = self.embed(x)
        sim = float((e * self.ref_emb).sum()) if e is not None and self.ref_emb is not None else None
        parts = [h for h in (pitch(c) for c in chunks(x)) if h]
        return hz, sim, e, parts


# Önbellek: aynı metin + aynı ses/ayar daha önce üretildiyse tekrar üretme (ElevenLabs kredisi harcanmasın)
CACHE = os.path.join(OUT, "texts.json")
try:
    with open(CACHE, encoding="utf-8") as f:
        cache = json.load(f)
except Exception:
    cache = {}
fresh = set()  # bu çalıştırmada üretilenler


def cached(fid):
    path = os.path.join(OUT, f"{fid}.mp3")
    want, _, seed = cache.get(fid, "").partition("#")
    if want != f"{engine_for(fid)}|{jobs[fid]}" or not os.path.exists(path) or os.path.getsize(path) <= 500:
        return False
    # elle yeniden üretilen cümlede: o turun tohumu ya da denetimde seçilen yedek tohumlardan biri
    return fid not in REROLL or (seed.isdigit() and 0 <= int(seed) - seed_for(fid) <= 3)


async def gen(fid, text, seed):
    """Cümleyi üretip son işlemden geçirir. Başarılıysa True."""
    path = os.path.join(OUT, f"{fid}.mp3")
    raw = os.path.join(OUT, f".{fid}.raw.mp3")
    for attempt in range(3):
        try:
            if USE_EL:
                await asyncio.to_thread(eleven, text, raw, seed, settings_for(fid))
            else:
                await edge(text, raw)
            if os.path.getsize(raw) > 500:
                await asyncio.to_thread(post, raw, path)
                return True
        except Exception as e:  # ağ/kota hatası: tekrar dene
            print(f"! {fid}: {e}", file=sys.stderr)
            if "401" in str(e) or "quota" in str(e).lower():
                return False
        await asyncio.sleep(1.5 * (attempt + 1))
    return False


async def make(fid, text, sem):
    if cached(fid):
        return fid
    path = os.path.join(OUT, f"{fid}.mp3")
    async with sem:
        if await gen(fid, text, seed_for(fid)):
            cache[fid] = f"{engine_for(fid)}|{text}#{seed_for(fid)}"
            fresh.add(fid)
            return fid
    # Üretilemedi (ör. kredi bitti). Aynı sesin aynı metinle eski bir kaydı varsa o kalsın
    # (bir sonraki çalıştırmada yeniden denenir); başka sesin kaydı ise kalmasın: cümle yazıyla gösterilir.
    old = cache.get(fid, "")
    if USE_EL and old.startswith(VOICE_PREFIX) and old.split("|", 1)[1].split("#")[0] == text and os.path.exists(path):
        print(f"  {fid}: yeni ayarla üretilemedi, eski kaydı kaldı")
        return fid
    if os.path.exists(path):
        os.remove(path)
    cache.pop(fid, None)
    return None


async def main():
    os.makedirs(OUT, exist_ok=True)
    sem = asyncio.Semaphore(2 if USE_EL else 4)
    done = await asyncio.gather(*(make(k, v, sem) for k, v in jobs.items()))
    files = sorted(f for f in done if f)

    if FFMPEG and files:
        judge = Judge()
        m = {f: judge.measure(os.path.join(OUT, f"{f}.mp3")) for f in files}
        ref_hz = judge.ref_hz or statistics.median([v[0] for v in m.values() if v[0]])
        lo, hi = ref_hz * float(EL.get("pitch_min", 0.8)), ref_hz * float(EL.get("pitch_max", 1.45))
        sim_min = float(EL.get("min_similarity", 0.7))

        jmax = float(EL.get("max_jump", 1.3))

        def jump(v):  # cümlecikler arasında en tiz / en kalın
            p = v[3]
            return max(p) / min(p) if len(p) > 1 else 1.0

        def limits(f):
            t = jobs.get(base(f), "").strip()
            q = "?" in t  # soruda ses doğal olarak yükselir
            top = hi * (1.2 if q and (t.endswith("?") and "." not in t or base(f) in LONG) else 1)
            return top, (jmax + 0.2 if q else jmax)

        def bad(v, f=""):
            hz, sim, _, parts = v
            top, jm = limits(f)
            if (hz is not None and not lo <= hz <= top) or (sim is not None and sim < sim_min):
                return True
            return base(f) in LONG and (jump(v) > jm or any(not lo * 0.9 <= p <= top for p in parts))

        def cost(v, f=""):  # küçük = daha uygun
            hz, sim, _, parts = v
            top, jm = limits(f)
            c = abs(math.log((hz or ref_hz) / ref_hz))
            c += max(0.0, sim_min - sim) * 3 if sim is not None else 0
            if base(f) in LONG:
                c += 2 * max(0.0, math.log(jump(v) / jm))
                c += sum(max(0.0, math.log(p / top), math.log(lo * 0.9 / p)) for p in parts)
            return c

        budget = int(cfg.get("retry_budget", 24))
        for f in sorted((f for f in fresh if bad(m[f], f)), key=lambda f: -cost(m[f], f)):
            best = None
            for k in (1, 2, 3):
                if budget <= 0 or not bad(m[f] if best is None else m[best], f):
                    break
                if USE_EL and spent + len(jobs[f]) > CHAR_BUDGET:
                    print(f"  (karakter sınırı {CHAR_BUDGET}: {f} için yeniden deneme yapılmadı)")
                    break
                budget -= 1
                trial = f"{f}~{k}"
                if not await gen(trial, jobs[f], seed_for(f) + k):
                    continue
                m[trial] = judge.measure(os.path.join(OUT, f"{trial}.mp3"))
                if cost(m[trial], f) < cost(m[f] if best is None else m[best], f):
                    best = trial
            if best:
                before = m[f]
                os.replace(os.path.join(OUT, f"{best}.mp3"), os.path.join(OUT, f"{f}.mp3"))
                cache[f] = f"{engine_for(f)}|{jobs[f]}#{seed_for(f) + int(best.split('~')[1])}"
                m[f] = m[best]
                print(f"  yeniden üretildi: {f}  {before[0] or 0:.0f} Hz -> {m[f][0] or 0:.0f} Hz, sıçrama {jump(before):.2f} -> {jump(m[f]):.2f}")

        # Rapor
        embs = [m[f][2] for f in files if m[f][2] is not None]
        cen = None
        if embs:
            import numpy as np

            cen = np.mean(embs, axis=0)
            cen = cen / np.linalg.norm(cen)
        print(f"Denetim: ses perdesi sınırı {lo:.0f}-{hi:.0f} Hz" + (f", örneğe benzerlik en az {sim_min:.2f}" if embs else ""))
        print(f"  {'cümle':22s} {'perde':>7s} {'örneğe':>7s} {'gruba':>7s} {'sıçrama':>8s}  cümlecikler")
        fmt = lambda v: f"{v:7.2f}" if v is not None else "      -"
        for f in sorted(files, key=lambda f: -cost(m[f], f)):
            hz, sim, e, parts = m[f]
            gsim = float((e * cen).sum()) if e is not None and cen is not None else None
            pp = " ".join(f"{p:.0f}" for p in parts)
            print(f"  {f:22s} {hz or 0:5.0f}Hz {fmt(sim)} {fmt(gsim)} {jump(m[f]):8.2f}  {pp}{'  <-- uymuyor' if bad(m[f], f) else ''}")
        sims = [m[f][1] for f in files if m[f][1] is not None]
        if sims:
            print(f"  örneğe benzerlik: ortanca {statistics.median(sims):.2f}, en düşük {min(sims):.2f}")

    for f in os.listdir(OUT):
        if f.startswith(".") or "~" in f:
            os.remove(os.path.join(OUT, f))

    with open(CACHE, "w", encoding="utf-8") as fh:
        json.dump({k: v for k, v in cache.items() if k in jobs}, fh, ensure_ascii=False, indent=0)
    missing = sorted(set(jobs) - set(files))
    if missing:
        print(f"UYARI: {len(missing)} cümle üretilemedi (uygulamada yazıyla gösterilir): {', '.join(missing)}", file=sys.stderr)
    with open(os.path.join(OUT, "manifest.json"), "w", encoding="utf-8") as fh:
        label = f"{EL.get('label', 'ElevenLabs')} (ElevenLabs)" if USE_EL else "Emel (Microsoft)"
        json.dump({"name": cfg["name"], "voice": ENGINE, "label": label, "files": files}, fh, ensure_ascii=False)
    print(f"Hüdhüd sesleri: {len(files)}/{len(jobs)} hazır, {len(fresh)} yeni üretildi ({ENGINE}), {spent} karakter harcandı")
    if not files:
        sys.exit(1)


if "--plan" in sys.argv:
    print(sum(1 for f in jobs if not cached(f)))
else:
    asyncio.run(main())
