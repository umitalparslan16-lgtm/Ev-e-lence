#!/usr/bin/env python3
"""Dua sesi adaylarını archive.org'dan indirir (yalnız GitHub Actions'ta çalışır; bulut ortamından archive.org kapalı).

data/dua-kaynak.json içindeki her kaynak için archive.org'un dosya listesi okunur; adı verilen önekle başlayan
(ör. "20" → "20 - Subhaneke.mp3") ya da "*" ise bütün mp3'ler indirilir. Aynı ses için birden çok mp3 varsa
özgün (original) olan, o da yoksa en büyüğü seçilir. Var olan dosya yeniden indirilmez.
Çıktı: model-kaynak/dua/aday/<ad>/ (+ kaynak.json: başlık, lisans, dosyalar).
"""
import json, os, re, sys, time, urllib.parse, urllib.request

KOK = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
HEDEF = os.path.join(KOK, 'model-kaynak', 'dua', 'aday')
UA = {'User-Agent': 'hudhud-dua-indir/1.0'}


def al(url, deneme=4):
    for i in range(deneme):
        try:
            with urllib.request.urlopen(urllib.request.Request(url, headers=UA), timeout=120) as r:
                return r.read()
        except Exception as e:  # ağ hatasında birkaç kez dene
            print(f'  hata ({e}), yeniden {i + 1}/{deneme}', flush=True)
            time.sleep(3 * (i + 1))
    raise SystemExit(f'İndirilemedi: {url}')


def sec(dosyalar, onek):
    mp3 = [f for f in dosyalar if f['name'].lower().endswith('.mp3')]
    if onek != '*':
        mp3 = [f for f in mp3 if re.match(re.escape(onek) + r'(?!\d)', os.path.basename(f['name']))]
    gruplar = {}
    for f in mp3:  # aynı sesin türevlerini (ör. _64kb) bir araya topla
        anahtar = re.sub(r'(_vbr|_64kb|_128kb)?\.mp3$', '', f['name'], flags=re.I)
        gruplar.setdefault(anahtar, []).append(f)
    return [sorted(g, key=lambda f: (f.get('source') != 'original', -int(f.get('size') or 0)))[0] for g in gruplar.values()]


def main():
    cfg = json.load(open(os.path.join(KOK, 'data', 'dua-kaynak.json'), encoding='utf-8'))
    for k in cfg['kaynaklar']:
        klasor = os.path.join(HEDEF, k['ad'])
        os.makedirs(klasor, exist_ok=True)
        meta = json.loads(al(f"https://archive.org/metadata/{k['item']}"))
        bilgi = {
            'item': k['item'],
            'adres': f"https://archive.org/details/{k['item']}",
            'baslik': meta.get('metadata', {}).get('title'),
            'lisans': meta.get('metadata', {}).get('licenseurl'),
            'yukleyen': meta.get('metadata', {}).get('creator'),
            'not': k.get('not'),
            'dosyalar': [],
            # kaynakta neler var (indirilmeyenler dahil): plan yaparken bakmak için
            'hepsi': sorted(f['name'] for f in meta.get('files', []) if f['name'].lower().endswith('.mp3')),
        }
        print(f"== {k['ad']}: {bilgi['baslik']} ({len(meta.get('files', []))} dosya)", flush=True)
        for onek in k['dosyalar']:
            secilen = sec(meta.get('files', []), onek)
            if not secilen:
                print(f'  bulunamadı: {onek}', flush=True)
            for f in secilen:
                ad = re.sub(r'[^\w.\-]+', '_', os.path.basename(f['name'])).strip('_')
                yol = os.path.join(klasor, ad)
                bilgi['dosyalar'].append({'asil': f['name'], 'dosya': ad, 'boyut': int(f.get('size') or 0)})
                if os.path.exists(yol):
                    continue
                url = f"https://archive.org/download/{k['item']}/{urllib.parse.quote(f['name'])}"
                veri = al(url)
                open(yol, 'wb').write(veri)
                print(f'  {ad}: {len(veri) // 1024} KB', flush=True)
        json.dump(bilgi, open(os.path.join(klasor, 'kaynak.json'), 'w', encoding='utf-8'), ensure_ascii=False, indent=1)


if __name__ == '__main__':
    main()
