# Proje notları: Hüdhüd ile Kur'an

Bu dosya, projede çalışan Claude oturumlarının ortak hafızasıdır. Her oturumda önce burayı oku.
Uygulamanın kendisi `README.md` içinde anlatılıyor; burada çalışma kuralları, alınmış kararlar ve
yapılacaklar var. Yeni bir karar alınınca ya da iş bitince bu dosyayı güncelle.

## Kısaca proje

- Kullanıcının 6-7 yaşındaki kızı için telefonda çalışan, oyun tarzında Kur'an okuma uygulaması (PWA).
  Çocuğun adı `data/voice-config.json` içinde.
- Telefon: **Redmi 12 Plus** (Chrome, ana ekrana eklenmiş). Adres: https://umitalparslan16-lgtm.github.io/Ev-e-lence/
- Rehber kuş **Hüdhüd** (ibibik), haritada duraklar, her durakta **Dinle / Oku / Oyna**,
  ⭐ ve 🌟 yıldızlar, 3B bahçe (kedi yavrusu, Elif ile Yusuf).
- Teknoloji: Vite 6, Preact 10, TypeScript, three.js 0.180. Durum `localStorage` anahtarı `hudhud-v1`
  (şu an `v: 5`). Ses kayıtları IndexedDB'de (idb-keyval, anahtar `rec:<ayetAnahtarı>`).

## Değişmez kurallar

1. **Kullanıcıyla her zaman Türkçe konuş**, kısa durum cümleleri dahil.
2. Gönderim yalnızca `ccr-fdbb5702-f2x808` dalına yapılır (yayın bu daldan otomatik çıkar).
   Kullanıcı istemedikçe PR açma.
3. **ElevenLabs API anahtarı asla sohbete yazılmaz/istenmez.** Yalnızca GitHub secret `ELEVENLABS_API_KEY`'de durur.
4. Kullanıcıya **Chrome site verilerini silmesini söyleme**: çocuğun bütün ilerlemesi silinir.
5. Göçlerde (migration) ve kural değişikliklerinde **çocuğun yıldızı asla azaltılmaz.**
6. **Telefon kasmamalı.** Performans en üst öncelik; her 3B ekleme Redmi 12 Plus düşünülerek yapılır.
7. ElevenLabs kredisi az (Starter planı, ayda ~30.500 karakter). Gereksiz ses üretme; önce `--plan` ile say.
8. `npx prettier` çalıştırma (bütün dosyaları yeniden biçimlendiriyor).
9. Çocuğun adının ses dosyalarında herkese açık olması kabul edildi.
10. Kullanıcı "şimdi yapma, sadece düşünüyoruz" dediğinde kod yazma; fikri aşağıdaki listeye not et.

## Yıldız kuralları (kullanıcı onayladı)

- **⭐ (tohum yıldızı)**: görevlerden kazanılır, bahçede bitki almaya harcanır (çiçek 1, ağaç 3).
  - Dinle ve Oyna: ilk bitirişte 1 ⭐; tekrarında günde en fazla 1 ⭐.
  - **Oku**: toplam **3 ⭐**, uzun okumalarda (≥ 36 kelime: Bakara 1-5 ve Bakara 17-19) **4 ⭐**.
    Yıldızlar ayetler kaydedildikçe parça parça gelir (`readTarget`, `readDue`, `src/lib/store.ts`).
    Bitmiş bir durağın okumasını baştan sona tekrarlamak günde 1 ⭐.
- **🌟 (altın yıldız)**: ebeveyn her ayet kaydını onayladığında 1 🌟; kedi yavrusuna hediye almaya harcanır.
  Bir durağın bütün ayetleri onaylanınca sonraki durak açılır.
- `syncAyahStars()` eski kayıtlar için yalnızca bir kez çalışır (`recSynced`); `resetAll()` kayıtları korur.

## Hüdhüd'ün sesi (ElevenLabs)

- Cümleler `data/hudhud-lines.json`, ayarlar `data/voice-config.json`. Üretim yayın iş akışında
  (`.github/workflows/pages.yml` → `scripts/gen-voice.py`) yapılır; yalnız metni, motoru ya da tohumu
  değişen cümle yeniden üretilir (önbellek).
- `SPEAK_FIX`: konuşma metninde "!" → "." ve şapkalar kaldırılır. Bu yüzden **ünlemi silmek sesi değiştirmez**;
  perde sorunu varsa cümleyi yeniden yaz ya da `reroll` kullan.
- Birden çok cümleli satırlar (UZUN) sabit ayarlarla üretilir ve perde sıçraması denetlenir.
- Yargıç eşikleri: perde 146-265 Hz, benzerlik ≥ 0.78, sıçrama ≤ 1.3. Kötü satır en çok 3 kez yeniden denenir,
  en iyi deneme kalır. Elle yeniden üretmek için `voice-config.json` → `reroll` içindeki sayıyı artır.
- Yayından sonra sonucu günlükten oku:
  `gh api repos/umitalparslan16-lgtm/Ev-e-lence/actions/jobs/<iş-no>/logs`.

## 3B yapısı ve performans bütçesi

- **Hüdhüd** (`src/hudhud3d/`): tek bir ortak `WebGLRenderer` (low-power, pixelRatio 1) bütün kuşları çizer;
  her kuş scissor/viewport ile çizilip kendi 2B tuvaline kopyalanır. WebGL yoksa SVG çizimine düşer.
  Gövde tek parça, iki kemikli (gövde + boyun/baş) skinned mesh; kanatlar quaternion ile katlanır/açılır.
- **Bahçe** (`src/garden3d/`): ayrı parça olarak yüklenir. Modeller kodla kurulur (dış dosya yok),
  hareketsiz parçalar `freeze()` ile birleştirilir. pixelRatio en çok 1.6, gölgeler açık.
  WebGL yoksa eski 2B bahçe.
- Bütçe kuralları: yeni bir renderer açma; çizim çağrısını az tut (hareketsiz parçaları birleştir);
  doku yerine düz renk/vertex color tercih et; dış model eklenirse her biri küçültülmüş GLB olsun
  (aşağıya bak); animasyonu yalnız görünen nesnelerde çalıştır.

## Test tarifi

1. `npm run build`.
2. `dist/assets`, `dist/index.html`, `dist/sw.js` dosyalarını scratchpad içinde bir `site/` klasörüne kopyala;
   orada `python3 -m http.server 8765` çalıştır (alt yol: `/Ev-e-lence/` yerine kök).
3. Playwright (hazır kurulu Chromium) ile aç. WebGL için:
   `--use-gl=angle --use-angle=swiftshader --enable-unsafe-swiftshader`;
   mikrofon için: `--use-fake-device-for-media-stream --use-fake-ui-for-media-stream`.
4. Durumu `localStorage['hudhud-v1']` üzerinden hazırla; haber kutusu tıklamaları engellemesin diye `news: 0` ver.
5. Test ortamında ses çalmaz; konuşmaya bağlı hareketleri doğrudan `createBird(...).set({...})` ile dene.

## 3B model kütüphaneleri (5 Aralık 2026 durumu)

- Seçim: **Quaternius** (sevimli, animasyonlu hayvan ve karakterler) + **Kenney** (eşya, mobilya, doğa; CC0).
  Poly Pizza ikisinin modellerini tek tek sunan arşiv.
- Lisans: Kenney CC0. Quaternius: oyunlarda ücretsiz, atıf gerekmez; modelleri ayrı varlık olarak satmak
  ya da dağıtmak yasak (oyunun içinde kullanmak serbest).
- Bulut ortamı "Varsayılan"da (kuruluş geneli) izinli adresler: `quaternius.com`, `drive.google.com`,
  `drive.usercontent.google.com`. Poly Pizza ve Kenney izinleri işe yaramadığı için kullanıcının isteğiyle kaldırıldı.
- Durum:
  - quaternius.com sayfaları açılıyor; indirmeler Google Drive klasörlerinde. Drive klasör listesi okunuyor ama
    sunucudan isimsiz indirme "Quota exceeded" veriyor.
  - Poly Pizza (Cloudflare robot kontrolü) ve Kenney (403) robotları engelliyor. **Bu korumaları aşmaya çalışma**
    (tarayıcı kılığına girmek vb. yasak). Kenney modelleri de kullanıcının yükleme yoluyla alınır.
  - Google Drive bağlayıcısı dosyayı görüyor ama içeriği sohbete base64 olarak döktüğü için büyük modellere uygun değil.
- Çalışan yol: kullanıcı modeli kendi tarayıcısından indirir, GitHub'da depoya yükler
  (Add file → Upload files, dosya başına en çok 25 MB), örneğin `model-kaynak/` klasörüne. Biz oradan alırız.
- Boyut uyarısı: Quaternius "Ultimate Animated Animals" glTF'leri hayvan başına ~3.5 MB. Oyuna koymadan önce
  GLB'ye çevir, sıkıştır (ör. gltf-transform + meshopt), kullanılmayan animasyonları at.
- Klasör kimlikleri (Drive): Ultimate Animated Animals `1uJ3N5HfB7jKTseJUNQr3N4YaN0UuEtHk`,
  Ultimate Home Interior `1SNK9PwPi8xqqxmpU5xEZeiQjB26C1oX6`, Ultimate Stylized Nature `1IV3bXHzkNvuNWFHPi4KPx-G4ghuxIuT-`,
  Cute Monsters `1zLLO_7ZoWgUsS4uooYnVSErQYRu1VdS0`, Farm Animals `1is1ax2V0mIEDS7BbbzBV_x2Pabya1dVJ` (eski, glTF yok).

## Canva ve ElevenLabs görsel üretimi

- İkisi de **2B resim** üretir; iskeletli, hareket ettirilebilir 3B model üretmez.
- Kullanım alanı: karakter tasarım taslağı (ön, yan, arka görünüş), tarz denemesi, ileride 2B giydirme parçaları.
  Taslak resimden 3B model için görselden-3B servisleri (Meshy, Tripo vb.) ya da bir sanatçı gerekir.
- Kullanıcı Canva'yı tercih ediyor (kredisi daha çok).

## Bekleyen karar: görünüş tarzı

5 Aralık 2026'da kullanıcıya üç örnek gösterildi: oyundaki şu anki Hüdhüd, **A) yumuşak/oyuncak**
(Canva media `MAHc3oRlcAY`) ve **B) çizgi film** (Canva media `MAHc3t4LwJA`). Karar bekleniyor.
Not: B tarzı telefonda gerçek zamanlı olarak ancak sadeleştirilerek yapılabilir; A tarzı telefonda rahat çalışır
ve Quaternius modelleriyle uyumludur.

## Yapılacaklar ve gelecek vizyonu

Kullanıcı açıkça istemeden bunlara başlama.

- 🔔 **Bulut yedeği (önemli, kullanıcıya hatırlat):** ilerleme ve kayıtlar yalnızca telefonda duruyor.
  Firebase veya Supabase ile yedekleme düşünülüyor. Kullanıcı "daha sonra hatırlat" dedi.
- Ses efektleri ve müzik (kedi miyavlaması, su sesi vb.).
- Bahçe oyunlarını derinleştirmek.
- Bahçede rahat dolaşım; evin ve ahırın içine girebilme.
- Evin içini döşeme ve süsleme: bütün çiftliği çocuk kendisi tasarlar, hepsini yıldızla alır.
- Elif'i giydirme (elbise, toka vb.).
- Ana karakterler (Hüdhüd, Elif, Yusuf, kedi) için özel model: tarz kararından sonra.
