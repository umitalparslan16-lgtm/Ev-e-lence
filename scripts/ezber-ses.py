"""Ezber verisini ve seslerini uygulamaya hazırlar (yerelde çalıştırılır, sonuç depoya girer).

Girdi:  data/ezber-metin.json (metinler, parçalar), model-kaynak/dua/hizalama/*.json (kayıtların kelime zamanları,
        scripts/ezber-hizala.py), data/ezber-husary-zaman.json (Husarî muallim kelime zamanları, quran-align).
Çıktı:  src/data/ezber.json (uygulamanın okuduğu veri) ve public/ezber/<ses>/<dua>-<özet>.mp3 (kesilmiş, -16 LUFS).

Her dua için sesler: 'cocuk' (çocuk sesi takımı), 'hoca' (yetişkin takımı; surelerde ve kaydı olmayan Kur'an
dualarında uygulamanın kârisi Husarî muallim). Bir parçanın sesi [dosya, başlangıç sn, bitiş sn]; Husarî için dosya
"husary:SSSAAA" (uygulama ezber/husary/ içinden, yoksa everyayah'tan çalar).

Kayıt metinle iyi hizalanmadıysa (puan eşiğin altında) o ses kullanılmaz; rapor yazılır.
Kullanım: python3 scripts/ezber-ses.py [--rapor]
"""
import hashlib
import json
import os
import shutil
import subprocess
import sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
ADAY = os.path.join(ROOT, "model-kaynak", "dua", "aday")
HIZ = os.path.join(ROOT, "model-kaynak", "dua", "hizalama")
PUB = os.path.join(ROOT, "public", "ezber")
META = json.load(open(os.path.join(ROOT, "data", "ezber-metin.json"), encoding="utf-8"))
DUA = {d["id"]: d for d in META["dualar"]}
ESIK = -1.2  # ortalama kelime puanı (log olasılık) bunun altındaysa kayıt kullanılmaz
RAPOR = "--rapor" in sys.argv

try:
    HUS = json.load(open(os.path.join(ROOT, "data", "ezber-husary-zaman.json"), encoding="utf-8"))["ayahs"]
except FileNotFoundError:
    HUS = {}


def fix(t):
    return t.replace("~", "ٖ")


def parcalar(d):
    """[(kelimeler, ayet anahtarı, ayetteki ilk kelime, son kelime hariç)]"""
    if "parcalar" in d:
        return [(p.split(" "), None, None, None) for p in d["parcalar"]]
    out = []
    for k, t, b in d["ayetler"]:
        ws = t.split(" ")
        for i, s in enumerate(b):
            e = b[i + 1] if i + 1 < len(b) else len(ws)
            out.append((ws[s:e], k, s, e))
    return out


def kac(d):
    return sum(len(p[0]) for p in parcalar(d))


def ffmpeg(*a, **kw):
    return subprocess.run(["ffmpeg", "-hide_banner", "-nostats", *a], capture_output=True, text=True, **kw)


def hizalama(ses, did):
    p = os.path.join(HIZ, f"{ses}_{did}.json")
    return json.load(open(p, encoding="utf-8")) if os.path.exists(p) else None


def aralik(kel, sure):
    """Parça kelime zamanlarından (bas, son) aralıkları: başta biraz pay, sonda sesin sönmesine pay; komşuya taşmaz."""
    out = []
    for i, ws in enumerate(kel):
        b, e = ws[0][1], ws[-1][2]
        once = kel[i - 1][-1][2] if i else 0.0
        sonra = kel[i + 1][0][1] if i + 1 < len(kel) else sure
        b = max(b - 0.15, (once + b) / 2 if i else 0.0)
        e = min(e + 0.3, (e + sonra) / 2 if i + 1 < len(kel) else sure)
        out.append([b, e])
    return out


HAREKE = set(chr(c) for c in range(0x064B, 0x0660)) | {"\u0670", "\u06E1", "\u06E5", "\u06E6", "\u0640", "\u0653"}


def sade(w):
    """Karşılaştırma için Arapça kelime: harekesiz, elif/ye/te çeşitleri bir."""
    w = "".join(c for c in w if c not in HAREKE and c != "~")
    for a, b in (("أ", "ا"), ("إ", "ا"), ("آ", "ا"), ("ٱ", "ا"), ("ى", "ي"), ("ة", "ه"), ("ؤ", "و"), ("ئ", "ي")):
        w = w.replace(a, b)
    return w


def bolum_bul(bol, t):
    return next((i for i, (a, b) in enumerate(bol) if a - 0.05 <= t <= b + 0.05), None)


def yay(kel, idx, a, b):
    """idx'teki kelimeleri [a, b] aralığına eski sürelerine göre yayar."""
    sure = [max(kel[i][2] - kel[i][1], 0.2) for i in idx]
    t, top = a, sum(sure)
    for i, d in zip(idx, sure):
        u = (b - a) * d / top
        kel[i] = [kel[i][0], round(t, 3), round(t + u, 3), kel[i][3]]
        t += u


def duzelt(kel, bol, rapor, ad):
    """Hizalamanın kayıt kenarlarındaki kaymalarını konuşma bölümlerine göre düzeltir (yerinde):
    - Baştaki kelime(ler) duanın adını söyleyen Türkçe başlığa ya da tekbire yapışmışsa (arkasından 2 sn'den uzun boşluk ve
      başka bölüm), sonraki kelimenin bölümünün başına taşınır (önündeki çok kısa bölüm de hecenin parçası sayılır).
    - Sondaki kelime(ler) duadan sonra okunan eke (ör. "bi-rahmetike yâ erhamerrâhimîn") kaymışsa, önceki kelimenin
      bölümünde kalan yere taşınır.
    - Kelime bulunduğu konuşma bölümünün dışına (sessizliğe ya da dosyanın sonuna) taşmaz."""
    kel[:] = [list(w) for w in kel]
    n = len(kel)
    for k in range(1, min(4, n)):
        bk, bo = bolum_bul(bol, kel[k][1]), bolum_bul(bol, (kel[k - 1][1] + kel[k - 1][2]) / 2)
        if kel[k][1] - kel[k - 1][2] > 2.0 and bk is not None and bo != bk:
            j = bk
            while j > 0 and bol[j - 1][1] - bol[j - 1][0] < 1.0 and bol[j][0] - bol[j - 1][1] < 0.6:
                j -= 1
            if kel[k][1] - bol[j][0] > 0.3:
                eski = kel[0][1]
                yay(kel, range(k), bol[j][0], kel[k][1] - 0.05)
                rapor.append(f"  düzeltme {ad}: baştaki {k} kelime {eski:.2f} sn'den {kel[0][1]:.2f} sn'ye")
            break
    for k in range(n - 1, max(0, n - 4), -1):
        bo, bk = bolum_bul(bol, kel[k - 1][2]), bolum_bul(bol, (kel[k][1] + kel[k][2]) / 2)
        if kel[k][1] - kel[k - 1][2] > 2.0 and bo is not None and bo != bk:
            if bol[bo][1] - kel[k - 1][2] > 0.3:
                eski = kel[k][1]
                yay(kel, range(k, n), kel[k - 1][2] + 0.05, bol[bo][1])
                rapor.append(f"  düzeltme {ad}: sondaki {n - k} kelime {eski:.2f} sn'den {kel[k][1]:.2f} sn'ye")
            break
    # İlk kelime bir sessizliği aşıyorsa (ör. tekbirin sonundan başlıyor) asıl bölümünün başından başlar; son kelime de
    # sessizliği aşıyorsa kendi bölümünün sonunda biter.
    ba, bs = bolum_bul(bol, kel[0][1]), bolum_bul(bol, kel[0][2])
    if ba is not None and bs is not None:
        j = bs
        while j > 0 and bol[j - 1][1] - bol[j - 1][0] < 1.0 and bol[j][0] - bol[j - 1][1] < 0.6:
            j -= 1  # hecenin önündeki çok kısa bölüm (ör. "Rab-") kelimeye dahil
        if ba < j:
            rapor.append(f"  düzeltme {ad}: ilk kelime {kel[0][1]:.2f} yerine {bol[j][0]:.2f} sn'den")
            kel[0][1] = bol[j][0]
    ba, bs = bolum_bul(bol, kel[-1][1]), bolum_bul(bol, kel[-1][2])
    if ba is not None and bs is not None and bs > ba:
        rapor.append(f"  düzeltme {ad}: son kelime {kel[-1][2]:.2f} yerine {bol[ba][1]:.2f} sn'de biter")
        kel[-1][2] = bol[ba][1]
    for w in kel:
        i = bolum_bul(bol, w[1])
        if i is not None and w[2] > bol[i][1] + 0.05 and bolum_bul(bol, w[2]) is None:
            w[2] = bol[i][1]


def yeniden(gruplar, bol, wh, rapor, ad):
    """Okuyucu durup baştan almışsa (ör. hoca Rabbenâ'da "ve fi'l-âhirati haseneten"i iki kez okur) parça ikinci okuyuştan
    başlar: parça uzun bir sessizliği aşıyor ve sessizlikten sonraki bölüm parçanın ilk kelimesiyle başlıyorsa."""
    for g in gruplar:
        if not g:
            continue
        ilk = sade(g[0][0])
        for i, (a, b) in enumerate(bol[1:], 1):
            if g[0][1] < bol[i - 1][1] and a - bol[i - 1][1] > 1.5 and a < g[-1][2] and i < len(wh):
                yazi = (wh[i].get("metin") or "").split()
                if yazi and sade(yazi[0]) == ilk:
                    rapor.append(f"  düzeltme {ad}: '{g[0][0]}' parçası tekrar okunmuş, {g[0][1]:.2f} yerine {a:.2f} sn'den")
                    g[0] = [g[0][0], a, g[0][2] if g[0][2] > a else a + 0.5, g[0][3]]
                    break


def kes(kaynak, bas, son, hedef):
    """Kaynağı [bas, son] arasından keser, -16 LUFS'a eşitler, mono mp3 yazar."""
    filt = f"atrim={bas:.3f}:{son:.3f},asetpts=PTS-STARTPTS,afade=t=in:d=0.04,areverse,afade=t=in:d=0.12,areverse"
    p = ffmpeg("-i", kaynak, "-af", f"{filt},loudnorm=I=-16:TP=-1.5:LRA=11:print_format=json", "-f", "null", "-")
    m = json.loads(p.stderr[p.stderr.rindex("{"): p.stderr.rindex("}") + 1])
    ln = (f"loudnorm=I=-16:TP=-1.5:LRA=11:measured_I={m['input_i']}:measured_TP={m['input_tp']}:"
          f"measured_LRA={m['input_lra']}:measured_thresh={m['input_thresh']}:offset={m['target_offset']}:linear=true")
    ffmpeg("-y", "-loglevel", "error", "-i", kaynak, "-af", f"{filt},{ln}", "-ar", "44100", "-ac", "1", "-c:a", "libmp3lame",
           "-b:a", "80k", hedef, check=True)


def kayit_sesi(ses, did, yol, uretilen, rapor):
    """Kayıttan bu duanın (ve içinden çıkan başka duaların) parça seslerini üretir. {dua: [[dosya, bas, son], ...]}"""
    h = hizalama(ses, did)
    if not h:
        rapor.append(f"{ses}/{did}: hizalama yok")
        return {}
    vs = [v for v in h["varyantlar"] if "skor" in v]
    if not vs:
        rapor.append(f"{ses}/{did}: hizalama hatalı")
        return {}
    best = max(vs, key=lambda v: v["skor"])
    rapor.append(f"{ses}/{did}: {best['ad']} {best['skor']} (" + ", ".join(f"{v['ad']} {v['skor']}" for v in vs if v is not best) + ")")
    if best["skor"] < ESIK:
        rapor.append(f"  -> puan düşük, kullanılmadı")
        return {}
    kel = [list(w) for w in best["kelimeler"]]
    duzelt(kel, h["bolumler"], rapor, f"{ses}/{did}")
    # Hangi duanın kelimeleri nerede: varyant adına göre
    plan = []  # (dua, kelime başlangıcı)
    ad = best["ad"]
    if ad.endswith("(öbür dua)"):
        plan.append((ad.split(" ")[0], 0))
    elif ad == "metin":
        plan.append((did, 0))
    elif ad == "besmele+metin":
        plan.append((did, 4))
    elif ad == "euzu+besmele+metin":
        plan += [("euzu", 0), (did, 9)]
    elif ad == "rabbena+rabbenagfirli":
        plan += [("rabbena", 0), ("rabbenagfirli", kac(DUA["rabbena"]))]
    out = {}
    for hedef_dua, ofs in plan:
        d = DUA[hedef_dua]
        ps, i, gruplar = parcalar(d), ofs, []
        for ws, *_ in ps:
            gruplar.append([list(w) for w in kel[i: i + len(ws)]])
            i += len(ws)
        yeniden(gruplar, h["bolumler"], h.get("whisper", []), rapor, f"{ses}/{hedef_dua}")
        ar = aralik(gruplar, h["sure"])
        bas, son = max(0.0, ar[0][0] - 0.25), min(h["sure"], ar[-1][1] + 0.35)
        src = os.path.join(ADAY, yol)
        key = hashlib.sha1(f"{yol}|{bas:.3f}|{son:.3f}|v1".encode()).hexdigest()[:8]
        ad_ = f"{hedef_dua}-{key}.mp3"
        os.makedirs(os.path.join(PUB, ses), exist_ok=True)
        hedef = os.path.join(PUB, ses, ad_)
        if not os.path.exists(hedef):
            kes(src, bas, son, hedef)
        uretilen.add(os.path.join(ses, ad_))
        out[hedef_dua] = [[f"ezber/{ses}/{ad_}", round(b - bas, 2), round(e - bas, 2)] for b, e in ar]
    return out


def husary_sesi(d, rapor):
    out = []
    for ws, k, s, e in parcalar(d):
        if k not in HUS:
            rapor.append(f"husary/{d['id']}: {k} zamanlaması yok")
            return None
        t = HUS[k]
        b = 0.0 if s == 0 else max(0.0, (t[s - 1][1] + t[s][0]) / 2000)
        son = t[e - 1][1] / 1000 + (0.35 if e == len(t) else 0)
        if e < len(t):
            son = min(son + 0.25, (t[e - 1][1] + t[e][0]) / 2000)
        s_, a_ = k.split(":")
        out.append([f"husary:{int(s_):03d}{int(a_):03d}", round(b, 2), round(son, 2)])
    return out


def main():
    rapor, uretilen = [], set()
    sesler = {d["id"]: {} for d in META["dualar"]}
    for d in META["dualar"]:
        for ses in ("cocuk", "hoca"):
            yol = d.get("ses", {}).get(ses)
            if yol:
                for hd, v in kayit_sesi(ses, d["id"], yol, uretilen, rapor).items():
                    sesler[hd].setdefault(ses, v)
    for d in META["dualar"]:
        s = d.get("ses", {})
        if s.get("husary") and "hoca" not in sesler[d["id"]] and HUS:
            v = husary_sesi(d, rapor)
            if v:
                sesler[d["id"]]["hoca"] = v
        if "parcadan" in s:
            kaynak, a, b = s["parcadan"]
            for ses, v in sesler[kaynak].items():
                sesler[d["id"]].setdefault(ses, v[a:b])
    # artık kullanılmayan dosyaları sil
    for ses in ("cocuk", "hoca"):
        dz = os.path.join(PUB, ses)
        if os.path.isdir(dz):
            for f in os.listdir(dz):
                if os.path.join(ses, f) not in uretilen:
                    os.remove(os.path.join(dz, f))
    out = {
        "_not": "scripts/ezber-ses.py üretir; elle değiştirme (metinler: data/ezber-metin.json).",
        "bolumler": META["bolumler"],
        "dualar": [
            {
                "id": d["id"], "ad": d["ad"], "bolum": d["bolum"], "boy": d["boy"],
                "p": [[fix(w) for w in ws] for ws, *_ in parcalar(d)],
                **({"ay": [k for _, k, *_ in parcalar(d)]} if "ayetler" in d else {}),
                "ses": sesler[d["id"]],
            }
            for d in META["dualar"]
        ],
    }
    with open(os.path.join(ROOT, "src", "data", "ezber.json"), "w", encoding="utf-8") as f:
        json.dump(out, f, ensure_ascii=False, separators=(",", ":"))
        f.write("\n")
    eksik = [d["id"] for d in META["dualar"] if not sesler[d["id"]]]
    print(f"ezber.json: {len(out['dualar'])} dua, sesi olmayan: {', '.join(eksik) or '-'}")
    if RAPOR or "--rapor" in sys.argv:
        print("\n".join(rapor))


main()
