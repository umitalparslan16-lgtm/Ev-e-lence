"""Tanzil Uthmani metnini Türkiye (Diyanet) mushaf imlasına çevirir ve yeni ayetleri data/ dosyalarına ekler.

Kurallar ilk 4 sayfanın elle çevrilmiş hâlinden (data/mushaf-tr.txt) çıkarıldı; betik önce o sayfaları yeniden
çevirip birebir tuttuğunu denetler (--dene). Metni yine de ebeveyn kendi mushafıyla karşılaştırır; küçük elifin
kaldığı ya da tam elife açıldığı her kelime ve özel kurallar raporda ayrıca listelenir (en çok burada fark olur).

Kullanım:
  python3 scripts/turk-imla.py --dene                 # ilk 4 sayfayla karşılaştır
  python3 scripts/turk-imla.py 2:25-37 [--yaz]        # çevir, raporla; --yaz ile data/ dosyalarına ekle
Kaynak: model-kaynak/kuran/ (scripts/kuran-kaynak.py, iş akışında indirilir).
"""
import json
import os
import sys
import unicodedata

ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..")
KAYNAK = os.path.join(ROOT, "model-kaynak", "kuran")

FATHA, DAMMA, KASRA = chr(0x64E), chr(0x64F), chr(0x650)
TANWIN = chr(0x64B) + chr(0x64C) + chr(0x64D)
SHADDA, SUKUN = chr(0x651), chr(0x652)
DAGGER, MADDA = chr(0x670), chr(0x653)  # küçük (hançer) elif, med
CEKER_ESRE = "~"  # derleme betiği (build-data.mjs) bunu U+0656 yapar
TERS_OTRE = chr(0x657)
KALAN = chr(0xE000)  # yerinde kalacak küçük elif (sonda DAGGER olur)
SUKUNSUZ = chr(0xE001)  # bu harfe sükûn konmaz (sonda silinir)
ELIF, VASL, HEMZE_UST, HEMZE_ALT = chr(0x627), chr(0x671), chr(0x623), chr(0x625)
HEMZE, VAV_HEMZE = chr(0x621), chr(0x624)
ELIF_MAKSURE, YA, VAV, HE, LAM, NUN = chr(0x649), chr(0x64A), chr(0x648), chr(0x647), chr(0x644), chr(0x646)
SILA_YA, SILA_VAV = chr(0x6E6), chr(0x6E5)
# Atılanlar: küçük sıfırlar, iklab mimi, durak işaretleri, secde, kâşide
ATILAN = {chr(c) for c in (0x6DF, 0x6E2, 0x6ED, 0x6E0, 0x6D6, 0x6D7, 0x6D8, 0x6D9, 0x6DA, 0x6DB, 0x6DC, 0x6DE,
                           0x6E9, 0x640)}
HAREKE = FATHA + DAMMA + KASRA + TANWIN
ISARET = HAREKE + SHADDA + SUKUN + DAGGER + MADDA + chr(0x654) + chr(0x655) + TERS_OTRE + CEKER_ESRE + KALAN + SUKUNSUZ
# Küçük elifin Türk mushafında da küçük kaldığı kelimeler (harf iskeletiyle; ön ekler ayrıca denenir).
# Diğer bütün kelimelerde küçük elif tam elif olur. İlk 4 sayfada görülenler: zâlike, ülâike, lâkin, rahmân.
# Diğerleri Türk mushaf imlasından bilinen yazılışlar; yeni sayfada çıkarlarsa raporda ayrıca gösterilir.
KUCUK_KALIR = {
    "ذلك", "ذلكم", "اولئك", "لكن", "الرحمن", "رحمن", "هذا", "هذه", "هؤلاء", "هذان", "اله", "الهكم", "الهك",
    "الهنا", "ابرهيم", "اسمعيل", "اسحق", "ملئكة", "ملئكته",
}
# Yalnız ilk küçük elifi kalan kelimeler: ٱلسَّمَٰوَٰتِ → السَّمٰوَاتِ
ILKI_KALIR = {"سموت", "السموت"}
ONEK = ["", "و", "ف", "ب", "ل", "ك", "وب", "ول", "فب", "فل", "ال", "وال", "بال", "لل", "فال", "ا", "وا", "فا"]


def iskelet(w):
    w = w.replace(VASL, ELIF).replace(HEMZE_UST, ELIF).replace(HEMZE_ALT, ELIF)
    return "".join(c for c in w if unicodedata.category(c).startswith("L") and c not in (SILA_YA, SILA_VAV))


def listede(sk, kume):
    return any(sk.startswith(o) and sk[len(o):] in kume for o in ONEK)


def harfler(w):
    """[harf, işaretler] listesi."""
    out = []
    for c in w:
        if out and (unicodedata.combining(c) or c in ISARET):
            out[-1][1] += c
        else:
            out.append([c, ""])
    return out


def esre_cek(m):
    """Esreyi çeker esreye çevirir; çeker esre öbür işaretlerden (şedde) sonra yazılır: الدّ~ينِ"""
    return m.replace(KASRA, "") + CEKER_ESRE


def cevir_kelime(w, rapor=None, bas=False, sonra_vasl=False, ozel=None):
    """bas: ayetin ilk kelimesi (vasıl elifi harekelenir). sonra_vasl: sonraki kelime vasıl elifiyle başlıyor
    (sondaki uzun i kısa okunur, çeker esre konmaz)."""
    w = "".join(c for c in w if c not in ATILAN)
    sk = iskelet(w)
    kucuk = listede(sk, KUCUK_KALIR) if DAGGER in w else None
    ilki = listede(sk, ILKI_KALIR)
    if ilki:
        kucuk = True
    if bas and w.startswith(VASL):
        # Ayet başında vasıl elifi okunur: ال → اَل, ٱهْدِنَا → اِهْدِنَا, ٱدْعُوا → اُدْعُوا
        hh = harfler(w)
        if len(hh) > 1 and hh[1][0] == LAM:
            v = FATHA
        else:
            v = DAMMA if len(hh) > 2 and DAMMA in hh[2][1] else KASRA
        w = VASL + v + w[1:]
    w = w.replace(VASL, ELIF).replace(HEMZE_UST, ELIF).replace(HEMZE_ALT, ELIF)
    w = unicodedata.normalize("NFD", w)  # آ ayrışır; işaret sırası standart
    h = harfler(w)
    # 0. ءَا (hemze + üstün + elif) → اٰ: ءَامَنُوا → اٰمَنُوا, ٱلْءَاخِرَةِ → الْاٰخِرَةِ
    i = 0
    while i < len(h) - 1:
        if h[i][0] == HEMZE and h[i][1] == FATHA and h[i + 1][0] == ELIF and not h[i + 1][1]:
            h[i] = [ELIF, KALAN]
            del h[i + 1]
        i += 1
    # 0b. ءُو → ؤُ (vav düşer): مُسْتَهْزِءُونَ → مُسْتَهْزِؤُنَ, يُرَآءُونَ → يُرَآؤُنَ, يَءُودُهُۥ → يَؤُدُهٗ
    for i in range(1, len(h) - 1):
        if h[i][0] == HEMZE and h[i][1] == DAMMA and h[i + 1][0] == VAV and not h[i + 1][1]:
            h[i][0] = VAV_HEMZE
            del h[i + 1]
            if ozel is not None:
                ozel.append(f"ءُو → ؤُ ({sk})")
            break
    # 0c. Nidâ: يَٰٓ → يَٓا (يَٰٓأَيُّهَا → يَٓااَيُّهَا, يَٰٓـَٔادَمُ → يَٓااٰدَمُ)
    if len(h) > 2 and h[0][0] == YA and all(x in h[0][1] for x in (FATHA, DAGGER, MADDA)):
        h[0][1] = FATHA + MADDA
        h.insert(1, [ELIF, SUKUNSUZ])
        if ozel is not None and sk != "يايها":
            ozel.append(f"nidâ yâ ({sk}): يَٓا olarak bitişik yazıldı")
    # 1. Kelime başındaki idğam şeddesi atılır (Tanzil komşu kelimenin idğamını yazar): مِّن → مِنْ
    h[0][1] = h[0][1].replace(SHADDA, "")
    # 2. ىٰ (elif-i maksûre): üstün küçük elife döner, önceki harfe geçer: عَلَىٰ → عَلٰى
    for i in range(1, len(h)):
        if h[i][0] == ELIF_MAKSURE and DAGGER in h[i][1]:
            h[i - 1][1] = h[i - 1][1].replace(FATHA, "") + KALAN + (MADDA if MADDA in h[i][1] else "")
            h[i][1] = h[i][1].replace(DAGGER, "").replace(MADDA, "") or SUKUNSUZ
    # 3. َوٰ (salât, zekât, hayât): küçük elif vavdan önceki harfe geçer: ٱلصَّلَوٰةَ → الصَّلٰوةَ
    for i in range(1, len(h)):
        if h[i][0] == VAV and h[i][1] == DAGGER and FATHA in h[i - 1][1]:
            h[i - 1][1] = h[i - 1][1].replace(FATHA, KALAN)
            h[i][1] = SUKUNSUZ
    # 4. Diğer küçük elifler: kelime listede değilse tam elif olur: ٱلْكِتَٰبُ → الْكِتَابُ
    #    Listedeyse küçük elif kalır, üstün düşer: ذَٰلِكَ → ذٰلِكَ
    yeni = []
    kalan_ilk = False
    for c, m in h:
        if DAGGER in m and ilki and kalan_ilk:
            yeni.append([c, m.replace(DAGGER, "").replace(MADDA, "")])
            yeni.append([ELIF, MADDA if MADDA in m else ""])
            continue
        if DAGGER in m and ilki:
            kalan_ilk = True
        if DAGGER in m and not kucuk:
            yeni.append([c, m.replace(DAGGER, "").replace(MADDA, "")])
            yeni.append([ELIF, MADDA if MADDA in m else ""])
            continue
        if DAGGER in m:
            m = m.replace(FATHA, "").replace(DAGGER, KALAN)
        yeni.append([c, m])
    h = yeni
    # 4b. Allah lafzı: Tanzil'de lâmda şedde + üstün; Türk imlasında şedde + küçük elif: ٱللَّهِ → اللّٰهِ
    if listede(sk, {"الله", "لله", "اللهم"}):
        for i in range(1, len(h)):
            if h[i][0] == HE and h[i - 1][0] == LAM and SHADDA in h[i - 1][1]:
                h[i - 1][1] = SHADDA + KALAN
    # 5. Sıla: هِۦ → ه~ (çeker esre), هُۥ → هٗ (ters ötre)
    for i in range(1, len(h)):
        if h[i][0] == SILA_YA:
            h[i - 1][1] = esre_cek(h[i - 1][1]) + (MADDA if MADDA in h[i][1] else "")
        if h[i][0] == SILA_VAV:
            h[i - 1][1] = h[i - 1][1].replace(DAMMA, TERS_OTRE) + (MADDA if MADDA in h[i][1] else "")
    h = [x for x in h if x[0] not in (SILA_YA, SILA_VAV)]
    # 6. Uzun i: esreli harften sonra işaretsiz ي → çeker esre: ف~يهِ. Ortadaki / esreden sonraki ى → ي
    for i in range(len(h)):
        if h[i][0] == ELIF_MAKSURE and (h[i][1].replace(SUKUNSUZ, "") or i < len(h) - 1 or (i and KASRA in h[i - 1][1])):
            h[i][0] = YA
        if h[i][0] == YA and h[i][1] in ("", MADDA) and i and KASRA in h[i - 1][1]:
            if i == len(h) - 1 and sonra_vasl:
                # Vasıldan önce uzun i kısa okunur. İlk 4 sayfada "fî" esreyle (فِي الْاَرْضِ), "ellezî" çeker
                # esreyle (الَّذ~ي اسْتَوْقَدَ) yazılmış; genel kural belli değil, rapora düşer.
                if listede(sk.replace(ELIF_MAKSURE, YA), {"في"}):
                    continue
                if ozel is not None:
                    ozel.append(f"vasıldan önce uzun i ({sk}): çeker esreyle yazıldı, mushafla karşılaştırın")
            h[i - 1][1] = esre_cek(h[i - 1][1]) + h[i][1]  # فِىٓ → ف~ٓي
            h[i][1] = ""
    # 7. Sükûn: işaretsiz ünsüze sükûn (uzatma harfleri, elif ve şeddeli harften önceki harf hariç)
    for i, (c, m) in enumerate(h):
        if m or c in (ELIF, ELIF_MAKSURE):
            continue
        onceki = h[i - 1][1] if i else ""
        if c == VAV and (DAMMA in onceki or TERS_OTRE in onceki):
            continue
        if c == YA and (CEKER_ESRE in onceki or KASRA in onceki):
            continue
        if i + 1 < len(h) and SHADDA in h[i + 1][1]:
            if c == LAM and i and h[i - 1][0] == ELIF and not h[i - 1][1].replace(FATHA, ""):
                continue  # ال + güneş harfi: lâm okunmaz (الرَّحْمٰنِ)
            # Kelime içi idğam: Türk mushafında sükûn yazılır, şedde yazılmaz: عَبَدتُّمْ → عَبَدْتُمْ
            h[i + 1][1] = h[i + 1][1].replace(SHADDA, "")
            if ozel is not None:
                ozel.append(f"kelime içi idğam ({sk}): sükûnla yazıldı")
        h[i][1] = SUKUN
    out = unicodedata.normalize("NFC", "".join(c + m for c, m in h))
    out = out.replace(KALAN, DAGGER).replace(SUKUNSUZ, "")
    if rapor is not None and kucuk is not None:
        rapor.append((w, out, "küçük elif kaldı" if kucuk else "tam elife açıldı"))
    return out


def cevir(metin, rapor=None, ozel=None):
    ws = metin.split(" ")
    s = " ".join(cevir_kelime(w, rapor, i == 0, i + 1 < len(ws) and ws[i + 1].startswith(VASL), ozel)
                 for i, w in enumerate(ws))
    return s


def oku(p):
    m = {}
    for line in open(p, encoding="utf-8"):
        if not line.strip() or line.startswith("#"):
            continue
        s, a, t = line.rstrip("\n").split("|", 2)
        m[f"{s}:{a}"] = t.strip()
    return m


def kod(s):
    return " ".join(f"{ord(ch):04X}" for ch in s)


def dene():
    tr = oku(os.path.join(ROOT, "data", "mushaf-tr.txt"))
    ref = oku(os.path.join(ROOT, "data", "tanzil-uthmani-ref.txt"))
    kotu = 0
    for k, t in ref.items():
        for a, b, x in zip(t.split(" "), cevir(t).split(" "), tr[k].split(" ")):
            if b != x:
                kotu += 1
                print(f"{k}: {a} → {b} (beklenen {x})\n    {kod(b)}\n    {kod(x)}")
    n = sum(len(t.split(" ")) for t in ref.values())
    print(f"{n} kelimeden {kotu} tanesi elle çevrilenden farklı")
    return kotu


def main():
    if "--dene" in sys.argv:
        sys.exit(1 if dene() else 0)
    aralik = next(a for a in sys.argv[1:] if not a.startswith("--"))
    s, ab = aralik.split(":")
    a1, a2 = (int(x) for x in ab.split("-"))
    tanzil = oku(os.path.join(KAYNAK, "tanzil-uthmani.txt"))
    zaman = json.load(open(os.path.join(KAYNAK, "husary-muallim-zaman.json"), encoding="utf-8"))
    rapor, yeni = [], []
    for a in range(a1, a2 + 1):
        k = f"{s}:{a}"
        t = tanzil[k]
        ozel = []
        c = cevir(t, rapor, ozel)
        assert len(c.split(" ")) == len(t.split(" ")), k
        z = zaman["ayahs"].get(k)
        if not z or len(z) != len(t.split(" ")):
            print(f"! {k}: zamanlama eksik ya da kelime sayısı tutmuyor")
        yeni.append((k, t, c, z))
        print(f"{k} ({len(t.split(' '))} kelime){'  ÖZEL: ' + ', '.join(ozel) if ozel else ''}\n  {c}")
    print("\nKüçük elif kararları (mushafla karşılaştırın):")
    for w, out, ne in rapor:
        print(f"  {out}   ({ne})")
    if "--yaz" not in sys.argv:
        return
    trp = os.path.join(ROOT, "data", "mushaf-tr.txt")
    refp = os.path.join(ROOT, "data", "tanzil-uthmani-ref.txt")
    var = oku(trp)
    with open(trp, "a", encoding="utf-8") as f, open(refp, "a", encoding="utf-8") as g:
        for k, t, c, _ in yeni:
            if k in var:
                continue
            s_, a_ = k.split(":")
            f.write(f"{s_}|{a_}|{c}\n")
            g.write(f"{s_}|{a_}|{t}\n")
    tp = os.path.join(ROOT, "data", "timing-husary-muallim.json")
    tim = json.load(open(tp, encoding="utf-8"))
    for k, _, _, z in yeni:
        if z:
            tim["ayahs"][k] = z
    with open(tp, "w", encoding="utf-8") as f:
        json.dump(tim, f, ensure_ascii=False, indent=0)
    print("data/ dosyalarına yazıldı")


if __name__ == "__main__":
    main()
