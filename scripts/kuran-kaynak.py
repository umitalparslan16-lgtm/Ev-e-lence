"""Kur'an metni ve Husarî (muallim) kelime zamanları: yeni duraklar için ham kaynak.

GitHub iş akışında çalışır (.github/workflows/kuran-kaynak.yml): bulut ortamından tanzil.net ve GitHub sürüm
dosyalarına ulaşılamıyor. Çıktı depoya yazılır, uygulamaya girmez:
  model-kaynak/kuran/tanzil-uthmani.txt         bütün Kur'an, sure|ayet|metin (Tanzil Uthmani; durak işaretleri,
                                                kâşide ve surelerin ilk ayetindeki besmele atılmış)
  model-kaynak/kuran/husary-muallim-zaman.json  {"s:a": [[baş ms, son ms], ...]} kelime başına (quran-align)
Sonra yerelde scripts/turk-imla.py metni Türk mushaf imlasına çevirir ve data/ dosyalarına ekler.
"""
import io
import json
import os
import re
import sys
import urllib.request
import zipfile

ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..")
OUT = os.path.join(ROOT, "model-kaynak", "kuran")
UA = {"User-Agent": "hudhud-kuran-kaynak"}


def oku_ref():
    m = {}
    for line in open(os.path.join(ROOT, "data", "tanzil-uthmani-ref.txt"), encoding="utf-8"):
        if not line.strip() or line.startswith("#"):
            continue
        s, a, t = line.rstrip("\n").split("|")
        m[f"{s}:{a}"] = t.strip()
    return m


DURAK = {chr(c) for c in (0x6D6, 0x6D7, 0x6D8, 0x6D9, 0x6DA, 0x6DB, 0x6DC, 0x6DE, 0x6E9)}


def temizle(k, t, besmele):
    """Durak işaretleri (ayrı kelime gibi duran), kâşide ve surelerin ilk ayetindeki besmele atılır."""
    # Kâşideli hemze (ٱلْـَٔاخِرَةِ) düz hemze olur (ٱلْءَاخِرَةِ), sonra kâşide atılır
    t = re.sub(chr(0x640) + "([" + chr(0x64B) + "-" + chr(0x652) + "]*)" + chr(0x654) + "([" + chr(0x64B) + "-" + chr(0x652) + "]*)",
               lambda m: chr(0x621) + m.group(1) + m.group(2), t)
    t = t.replace(chr(0x640), "")
    ws = [w for w in t.split(" ") if w and not set(w) <= DURAK]
    s, a = k.split(":")
    if besmele and a == "1" and s not in ("1", "9") and ws[:4] == besmele.split(" "):
        ws = ws[4:]
    return " ".join(ws)


def ayir(txt):
    m, bas = {}, []
    for line in txt.splitlines():
        if not line.strip():
            continue
        if line.startswith("#"):
            bas.append(line)
            continue
        s, a, t = line.split("|", 2)
        m[f"{s}:{a}"] = t.strip()
    bes = temizle("1:1", m.get("1:1", ""), None)
    return {k: temizle(k, v, bes) for k, v in m.items()}, bas


def tanzil():
    ref = oku_ref()
    temel = "https://tanzil.net/pub/download/index.php?quranType=uthmani&outType=txt-2&agree=true"
    secenek = [
        "&marks=false&sajdah=false&rub=false&tatweel=false",
        "",
        "&marks=false&sajdah=false&rub=false&tatweel=true",
    ]
    en_iyi = None
    for ek in secenek:
        url = temel + ek
        try:
            txt = urllib.request.urlopen(urllib.request.Request(url, headers=UA), timeout=120).read().decode("utf-8")
        except Exception as e:  # noqa: BLE001
            print("!", url, e)
            continue
        m, bas = ayir(txt)
        fark = [k for k, v in ref.items() if m.get(k) != v]
        print(f"{url}: {len(m)} ayet, referansla farklı {len(fark)}")
        if not en_iyi or len(fark) < len(en_iyi[3]):
            en_iyi = (url, m, bas, fark)
        if not fark and len(m) == 6236:
            return url, m, bas
    if not en_iyi:
        raise SystemExit("Tanzil metni indirilemedi")
    url, m, bas, fark = en_iyi
    print("UYARI: hiçbir seçenek referansla birebir tutmadı; en yakını kaydedildi. Farklı:", fark[:10])
    for k in fark[:5]:
        print(f"  {k}\n    ref:    {ref[k]}\n    tanzil: {m.get(k)}")
    return url, m, bas


def husary():
    tok = os.environ.get("GH_TOKEN") or os.environ.get("GITHUB_TOKEN")
    hdr = {**UA, **({"Authorization": f"Bearer {tok}"} if tok else {})}
    rel = json.load(urllib.request.urlopen(urllib.request.Request(
        "https://api.github.com/repos/cpfair/quran-align/releases", headers=hdr), timeout=60))
    asset = next((a for r in rel for a in r.get("assets", []) if a["name"].endswith(".zip")), None)
    if not asset:
        raise SystemExit("quran-align sürüm dosyası bulunamadı")
    print("quran-align:", asset["browser_download_url"])
    data = urllib.request.urlopen(urllib.request.Request(asset["browser_download_url"], headers=UA), timeout=300).read()
    z = zipfile.ZipFile(io.BytesIO(data))
    name = next(n for n in z.namelist() if n.endswith("Husary_Muallim_128kbps.json"))
    return asset["browser_download_url"], name, json.loads(z.read(name))


def main():
    os.makedirs(OUT, exist_ok=True)
    url, metin, bas = tanzil()
    with open(os.path.join(OUT, "tanzil-uthmani.txt"), "w", encoding="utf-8") as f:
        f.write(f"# Tanzil Uthmani metni, {url}\n# Lisans ve kaynak notu dosyanın sonunda (Tanzil'in kendi notu).\n")
        for k, v in sorted(metin.items(), key=lambda kv: tuple(map(int, kv[0].split(":")))):
            s, a = k.split(":")
            f.write(f"{s}|{a}|{v}\n")
        f.write("\n".join(bas) + "\n")

    src, name, rows = husary()
    out, hata = {}, []
    for r in rows:
        k = f"{r['surah']}:{r['ayah']}"
        if k not in metin:
            continue
        n = len(metin[k].split(" "))
        segs = r["segments"]
        # segment: [kelime başı, kelime sonu (hariç), başlangıç ms, bitiş ms]
        w = [None] * n
        for a, b, s, e in segs:
            if 0 <= a < n:
                w[a] = [s, e]
        top = max((b for _, b, _, _ in segs), default=0)
        if top != n:
            hata.append(f"{k}: metinde {n} kelime, zamanlamada {top}")
        for i in range(n):
            if w[i] is None:  # eksik kelime: komşular arasına yay
                p = next((w[j][1] for j in range(i - 1, -1, -1) if w[j]), 0)
                q = next((w[j][0] for j in range(i + 1, n) if w[j]), p + 400)
                w[i] = [p, q]
        out[k] = w
    with open(os.path.join(OUT, "husary-muallim-zaman.json"), "w", encoding="utf-8") as f:
        json.dump({"source": f"quran-align (github.com/cpfair/quran-align) {src} {name}, CC BY 4.0", "unit": "ms",
                   "uyari": hata, "ayahs": out}, f, ensure_ascii=False, separators=(",", ":"))
    print(f"Tanzil: {len(metin)} ayet; Husarî zamanları: {len(out)} ayet, kelime sayısı uyuşmayan {len(hata)}")
    for h in hata[:40]:
        print("  ", h)


if __name__ == "__main__":
    sys.exit(main())
