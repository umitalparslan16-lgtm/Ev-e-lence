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
- **Çocuğun en sevdiği renk mor** (7 Aralık 2026, kullanıcı). Öne çıkması, sevilmesi istenen yeni şeylerde mor tonlarını
  kullan (ör. ezber ağaçları, 📿 Ezberim kutusu).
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
7. ElevenLabs: 8 Aralık 2026'da kullanıcı yeni hesaba geçti (**Pro**, ayda 610.000 kredi, her ayın ~8'inde yenilenir).
   Kredi artık bol, yine de gereksiz ses üretme; önce `--plan` ile say. GitHub secret ve Claude'un ElevenLabs bağlantısı
   yeni hesapta. Anahtarı denetlemek için `.github/workflows/elevenlabs-dene.yml` (elle ya da dosya değişince; "Merhaba."
   ~4 kredi). Anahtarda `user_read` izni yok (hesap bilgisi iş akışından okunamaz; kredi Claude bağlantısından görülür).
8. `npx prettier` çalıştırma (bütün dosyaları yeniden biçimlendiriyor).
9. Çocuğun adının ses dosyalarında herkese açık olması kabul edildi.
10. Kullanıcı "şimdi yapma, sadece düşünüyoruz" dediğinde kod yazma; fikri aşağıdaki listeye not et.

## Yıldız kuralları (kullanıcı onayladı)

- **⭐ (tohum yıldızı)**: görevlerden kazanılır, bahçede bitki almaya harcanır (çiçek 1, ağaç 3).
  - Dinle ve Oyna: ilk bitirişte 1 ⭐; tekrarında günde en fazla 1 ⭐.
  - **Dinle (7 Aralık 2026, kullanıcı istedi):** ayet, kâri okumayı bitirdiği anda dinlenmiş sayılır. Husarî muallim
    kaydında her ayetten sonra 3-6 sn sessizlik (tekrar için), Minşâvî öğretici kaydında çocukların tekrarı var; çocuk bu
    sırada kelimeye dokunsa ya da çıksa da ayet sayılır. Görev bitince son ayetin kuyruğu beklenmeden hemen kutlanır
    (tekrar yıldızında da). İlk dinleyişte ortadan başlanınca atlanan ayetler sonda çalınır. Kârinin bitiş anı:
    `src/data/kari-bitis.json` (`src/lib/kari.ts`), ölçen `scripts/kari-bitis.py` (.github/workflows/kari-bitis.yml;
    everyayah buluttan kapalı; `src/data/quran.json` değişince yeniden ölçer, zarf `model-kaynak/kari-analiz/`).
    Ölçülmemiş dosyada Husarî için son kelimenin zamanı, Minşâvî için dosyanın sonu kullanılır. Minşâvî'de sınır perdeyle
    bulunur (kâri ~160-240 Hz, çocuk korosu ~320-450 Hz); kâriyi kesmemek için en geç güvenli nokta seçilir, 4 dosyada
    (002009, 002015, 002020, 002024; 8 Aralık 2026'da yeni duraklarda 002026, 002028, 002029, 002032) çocuk tekrarı güvenle ayrılamadı. Minşâvî'nin bazı dosyaları Husarî'ninkinden çok
    uzun (ör. 002018: 70 sn, Husarî 14 sn); dosya başka ayetleri de içeriyor olabilir, dinlenip bakılmadı.
  - Günlük süre dolunca gelen "mola" cümlesi kıraat çalarken ya da kayıt sürerken bekler (Hüdhüd konuşunca kıraat durur,
    ayet yarıda kalıyordu; uzun Minşâvî kayıtlarında görev bu yüzden de sayılmayabiliyordu). `kiraatAn` (audio.ts).
  - **Oku**: toplam **3 ⭐**, uzun okumalarda (≥ 36 kelime: Bakara 1-5 ve Bakara 17-19) **4 ⭐**.
    Yıldızlar ayetler kaydedildikçe parça parça gelir (`readTarget`, `readDue`, `src/lib/store.ts`).
    Bitmiş bir durağın okumasını baştan sona tekrarlamak günde 1 ⭐.
- **🌟 (altın yıldız)**: ebeveyn her ayet kaydını onayladığında 1 🌟; kedi yavrusuna hediye almaya harcanır.
  Bir durağın bütün ayetleri onaylanınca sonraki durak açılır.
- `syncAyahStars()` eski kayıtlar için yalnızca bir kez çalışır (`recSynced`); `resetAll()` kayıtları korur.
- **Ezber yıldızları** (8 Aralık 2026 akşamı azaltıldı; kullanıcı: "bir anda bir sürü yıldız topladı, bahçede ne varsa
  neredeyse hepsini aldı, birer ikişer azalt"): onayda kısa 3 🌟 + 3 ⭐, orta 5 + 5, uzun 7 + 7, büyük 8 + 8; her tur 1 ⭐
  (uzun/büyükte 2), günlük sınır yok; sulama 1 ⭐. Kazanılmış yıldızlar azaltılmadı.
  Ayrıntı: Yol haritası › Ezber › SON PLAN, kod `src/lib/ezber.ts`.

## Duraklar ve Kur'an metni (8 Aralık 2026: 18 durak, mushaf 1-6. sayfa, Bakara 37'ye kadar)

- Duraklar `scripts/build-data.mjs` › `stops` (elle yazılır; mushaf sayfası kelime sayısına göre dengeli 4, olmazsa 3
  parçaya bölünür, ayet bölünmez). `npm run data` → `src/data/quran.json` (eski durakların verisi değişmemeli).
- Metin: `data/mushaf-tr.txt` (Türk/Diyanet imlası), denetim için `data/tanzil-uthmani-ref.txt`, Husarî kelime zamanları
  `data/timing-husary-muallim.json`. İlk 4 sayfa elle çevrildi; 5. sayfadan itibaren `scripts/turk-imla.py` Tanzil'den
  çevirir: önce `--dene` (ilk 4 sayfanın 326 kelimesini birebir vermeli), sonra `python3 scripts/turk-imla.py 2:38-48`
  (rapor: küçük elif kararları ve özel kurallar) ve `--yaz`. Ham kaynak `model-kaynak/kuran/` (bütün Kur'an Tanzil metni
  + bütün Husarî zamanları; `.github/workflows/kuran-kaynak.yml` › `scripts/kuran-kaynak.py`, buluttan tanzil.net ve
  GitHub sürüm dosyaları kapalı). Bir daha indirmeye gerek yok.
- Dönüştürücünün kuralları (betikte tek tek yazılı): vasıl/hemzeli elif düz elif, ayet başında vasıl elifi harekeli,
  `ءَا` → `اٰ`, `ءُو` → `ؤُ`, kelime başı idğam şeddesi atılır, kelime içi idğamda sükûn, uzun i çeker esre (`~`; vasıldan
  önce "fî" esreli), sıla `ۦ` → `~`, `ۥ` → ters ötre, nidâ `يَٓا` bitişik, küçük elif çoğu kelimede tam elif; Allah, zâlike,
  ülâike, lâkin, rahmân, hâzâ, melâike, ilâh, salât/zekât (`ٰو`), `ىٰ` ve semâvât'ın ilki küçük kalır (`KUCUK_KALIR`).
  Ezber metinleriyle (elle yazılmış) karşılaştırmada kalan farklar o metinlerin kendi yazım tercihleri (med yeri `لَٓا`,
  `مَأْكُولٍ`); okuma sayfaları için ölçü ilk 4 sayfa.
- **5-6. sayfa (Bakara 25-37, 11-18. duraklar): kullanıcının mushafıyla karşılaştırması bekleniyor** (görseller
  `sayfa-5-kontrol.png`, `sayfa-6-kontrol.png` gönderildi). Bulduğu fark düzeltilince kural betiğe de işlenmeli.
- Sesler (Husarî, Minşâvî, kelime sesleri) yayında `fetch-audio` ile iner; kârinin bitiş anı `kari-bitis.yml` ile
  `quran.json` değişince ölçülür (bot gönderimi yayın başlatmaz: ölçüm gelince bir gönderim daha gerekir).
- Açılışta `yeniDuraklar()` (main.tsx): yeni sürümle gelen durak, önceki durak bitmiş/onaylanmışsa açılır ve onay şartı
  açıksa ana ekranda "Müjde … Yeni durak açıldı!" kutlaması çıkar. Test: `onay` › "yeni sürümle gelen duraklar".
- Sıradaki sayfa: 7 (Bakara 38-48), 8 (49-57). Hüdhüd'ün durak cümleleri genel; yeni durak ses kredisi istemez.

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

- **Hüdhüd** 3B değil: Canva çiziminden resimli kuş (`src/components/HudhudResim.tsx`, aşağıya bak). Eski 3B kuş
  (`src/hudhud3d/`, her açılışta three.js yüklüyordu) 6 Aralık 2026'da kaldırıldı; three.js artık yalnız bahçeye
  girince yüklenir. Ana ekranda WebGL tuvali olmadığını test denetler.
- **Bahçe** (`src/garden3d/`): ayrı parça olarak yüklenir. Modeller kodla kurulur (dış dosya yok),
  hareketsiz parçalar `freeze()` ile birleştirilir. pixelRatio en çok 1.6, gölgeler açık.
  `freeze()` (6 Aralık 2026'dan beri) düz renkli parçaların rengini köşelere yazar ve hepsini tek ağa birleştirir
  (çok renkli bir model 1-2 çizim). Bununla tarla görünüşü 211 → ~85, bütün bahçe 316 → ~150 çizime indi.
  Sonradan rengi/parlaması değişecek parçaya `userData.keep = true` koy (ör. parlayan toprak), yoksa birleşir.
  WebGL yoksa eski 2B bahçe.
- Bütçe kuralları: yeni bir renderer açma; çizim çağrısını az tut (hareketsiz parçaları birleştir);
  doku yerine düz renk/vertex color tercih et; dış model eklenirse her biri küçültülmüş GLB olsun
  (aşağıya bak); animasyonu yalnız görünen nesnelerde çalıştır.

## Otomatik testler (kullanıcı 5 Aralık 2026'da istedi)

Kullanıcı her değişikliği kendisi takip edemeyeceğini söyledi; testler bu yüzden var. Uygulamaya girmezler,
telefona yüklenmezler.

- Yer: `tests/*.test.cjs` (Node'un kendi test aracı + Playwright). Ortak yardımcılar `tests/yardimci.cjs`
  (dist/ için küçük sunucu, telefon boyutunda Chromium, sahte mikrofon, yazılımla WebGL, durum/kayıt hazırlama).
- Çalıştırma: `npm run build && npm test` (~80 sn). Bu bulut ortamında Playwright hazır kurulu.
- Kapsam: ilk kurulum, bütün ekranlar ve uygulama simgeleri (`temel`), yıldız kuralları ve geçişler (`yildiz`), ebeveyn onayı ve
  durak açılması (`onay`), 3B bahçe + **çizim bütçesi** (`bahce`), yedek alma/geri yükleme (`yedek`),
  deneme sayfası, resimli kuşun kareleri/hareketleri + oyunda yalnız resimli kuş, ana ekranda WebGL yok + yeni sürümde sayfaların kendini yenilemesi (`deneme`), ses efektleri ve ne zaman susacakları (`ses-efektleri`),
  bahçe dükkânı: satın alma kuralları, süsler, ikram, dostlar, bahçe süresinin sayılmaması (`dukkan`),
  oyun alanı: alma, yere koyma, taşıma/çevirme (ücretsiz, dolu yerde yer değiştirir), çocukların binmesi, çit süsleri (`oyun`).
  Yeni sürümle gelen durakların açılması ve müjdesi, yeni durağın üç bölümü (`onay`).
  Dinle: kâri bitince ayetin sayılması, kuyrukta çıkma/dokunma, son ayette beklemeden kutlama, atlanan ayetler, molanın
  kıraati kesmemesi (`dinle`;
  kıraat sesleri sahte sessiz WAV ile değiştirilip hızlı çalınır).
  Ezber: raf, 3 adım, ödüller, onay/"biraz daha"/"biliyor", sulama, tekrar, ebeveyn ayarları (`ezber`); dua yolu ve
  "Ağacımı gör" (`bahce`).
  `openApp(env, { sayfa: 'deneme.html' })` başka sayfa açar, `init` her açılışta sayfaya kod ekler.
  Derlenmiş dosyalara testten bakılacaksa `dist/` değil `SITE` kullan (yayında testler dosyaları `SITE_DIR`'den okur;
  6 Aralık 2026'da `dist/` yazan test yalnız bulutta kırıldı).
- Bahçe bütçesi (`tests/bahce.test.cjs` → `BUDGET`): 5 Aralık 2026'da boş bahçe 78 çizim / 72 bin üçgen,
  dolu bahçe 210 çizim / 117 bin üçgen. Sınırı aşan değişiklik test kırar; sınırı ancak telefonda akıcılık
  denendikten sonra yükselt. 6 Aralık 2026'dan beri dolu bahçe her bölgeye bakarken ölçülür (tarla, kedi, dostlar,
  gölet, oyun alanı, bütün bahçe); o gün süsler + 4 dost ile en çok 148 çizim / 143 bin üçgen (bütün bahçe), oyun alanının
  4 eşyası eklenince 151 çizim / 150 bin üçgen (bütün bahçe; oyun alanı görünüşü 28 çizim). 7 Aralık 2026: oyun alanının
  10 eşyası + 20 çit süsü ile en çok 159 çizim / 151 bin üçgen (bütün bahçe; oyun alanı görünüşü 79 çizim / 69 bin).
  Üçgen payı az (~14 bin): yeni şeyler az köşeli, süsler gölgesiz; gerekirse başka yerden tasarruf et, bütçeyi büyütme.
  **Redmi'de denendi (7 Aralık 2026, kullanıcı: "akıcı"):** 159 çizim / 151 bin üçgenlik dolu bahçe telefonda akıcı.
  Bütçeyi büyütmek gerekirse bu ölçüm dayanaktır; yine de önce kullanıcıya sorup telefonda yeniden denetmeden büyütme.
  8 Aralık 2026: dua yolu (27 çiçekli ağaç) + 14 bahçe süsü + 8 dost + yeni kedi süsleriyle en çok **233 çizim / 154 bin
  üçgen** (bütün bahçe). Çimen yaprakları altı açık koni (`grassBlades`, ~10 bin üçgen kazanç). **Redmi'de henüz denenmedi.**
  Tek bir eşyanın kaç ağ/gölge tuttuğunu ölçmek için grupta `traverseVisible` ile ağ say (bahçe kımıldadığı için
  "gizle-farkını al" ölçümü güvenilmez). Küçük, çok sayıda alınan süslerde bütün parçaları aynı gölge ve parlaklıkta yap
  ki `freeze()` tek ağa birleştirsin (fener 4 ağdan 2'ye, lavanta tarhı 2'den 1'e indi).
- **Hızlandırılmış beklemeler bulutta yarışır:** ezber testlerinde "Senin sıran" halkası `__ezHiz = 0.05` ile 0.15 sn'de
  dolar; "henüz kapalı" gibi bir ara hâli denetleyen test o an için hızı 1 yapmalı (8 Aralık 2026'da yalnız bulutta kırıldı).
- **Bulutta oyunun saati yavaş akar:** yazılımla çizen tarayıcı bahçeyi düşük kare hızında çizer ve dünya karede en çok
  0.05 sn ilerler. Çocuğun yürüyüp bir yere varmasını bekleyen testler gerçek saniyeyle değil oyunun saatiyle
  (`world.time`) beklemeli (6 Aralık 2026'da sulama sesi testi yalnız bulutta, bu yüzden kırıldı).
  3B bahçede bir şeye dokunmak için `bahceNokta(page, ne, { slot, ad, hedef })` (`yardimci.cjs`) kullan: kamera uçuşunun
  bitmesini, kameranın iki ayrı karede kımıldamamasını ve o noktada gerçekten `hedef`in (ör. `{ type: 'ped', slot: 7 }`)
  vurulmasını oyunun saatiyle bekler (bulut saniyede ~6 kare çiziyor; gerçek saniyeyle "durdu" sanan eski yardımcı uçuşun
  ortasında yanlış yere dokunduruyordu, oyun alanı testleri bu yüzden yalnız bulutta kırıldı).
- Yayın akışında (`pages.yml`) testler `build`'den sonra ayrı `test` işinde çalışır; geçmezse `deploy` yapılmaz.
  Ayrı iş olmasının sebebi: ses önbelleği yalnızca iş başarılı biterse kaydedilir, testler aynı işte olsaydı
  test hatası yeni üretilmiş sesleri kaybettirip krediyi boşa harcatırdı.
- **Her gönderimden sonra yayın sonucuna bak** (test kırıldıysa telefondaki sürüm güncellenmemiştir):
  `gh api "repos/umitalparslan16-lgtm/Ev-e-lence/actions/runs?branch=ccr-fdbb5702-f2x808&per_page=1"`.
- Yeni her özellik için `tests/` içine test ekle. Testi geçirmek için testi silme, atlama ya da gevşetme;
  hatayı düzelt.
- Elle deneme için: konuşmaya bağlı kuş hareketleri test ortamında ses çalmadığı için doğrudan
  `createBird(...).set({...})` ile denenir.

## Yedek (5 Aralık 2026)

- Ebeveyn köşesi › Ayarlar › Yedek. `src/lib/backup.ts`.
- "Drive'a yedekle": durum + bütün `rec:` ve `voice:` kayıtları tek dosyada (`Hudhud-yedek-YYYY-AA-GG.txt`, içi JSON;
  Android paylaşma menüsü .json kabul etmediği için .txt). Paylaşma menüsü açılır, kullanıcı Drive'ı seçer;
  paylaşma yoksa dosya indirilir.
- "Yedekten geri yükle": dosya seçilir, tarih ve yıldızlar gösterilir, yedek eskiyse uyarılır, onaylanırsa
  kayıtlar yazılır ve durum `adoptState()` ile sürüm geçişlerinden geçirilerek yüklenir.
- Açılışta `navigator.storage.persist()` istenir (tarayıcı yer açarken verileri kendiliğinden silmesin).
- Otomatik bulut yedeği (Firebase/Supabase) kullanıcının kararıyla **yapılmayacak** (hesap/sunucu ağırlığı).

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

## Görünüş tarzı (eğilim: "hafif B", deneme sonrası kesinleşecek)

5 Aralık 2026'da kullanıcıya üç örnek gösterildi: oyundaki şu anki Hüdhüd, **A) yumuşak/oyuncak**
(Canva media `MAHc3oRlcAY`) ve **B) çizgi film** (Canva media `MAHc3t4LwJA`).
Kullanıcı **B'yi istiyor**, ama telefon kasacaksa A da olur dedi. Konuşulan yol:
- B resmin birebiri telefonda olmaz (kürk telleri, gerçek ışık, alan derinliği pahalı). Taşınabilenler: sıcak ışık ve
  renk tonu, büyük parlak gözler, kenar ışığı (tüylü his), önceden hesaplanmış yumuşak gölge, bulanık boyalı arka plan.
- Önce ayrı bir sayfada küçük bir "hafif B" deneme sahnesi (ör. kedi + bahçe köşesi) ve ekranda akıcılık ölçer;
  kullanıcı Redmi'de dener; akıcıysa B'ye yakın devam, değilse A'ya doğru sadeleştir.
- Durağan resimler (kutlama, harita süsü, hikâye resimleri) tam B kalitesinde Canva'dan olabilir; telefonu yormaz.
- **Kodla 3B "film" kuşu denendi, kullanıcı beğenmedi** (6 Aralık 2026: "göz değişik, renk tonlaması zayıf, eskisinden
  farkı yok"); kodu silindi. Ders: kodla kurulan model Canva çiziminin kalitesine yaklaşamıyor.
- **Karar: Hüdhüd = Canva çiziminin kendisi, 2B resimli karakter** (`src/components/HudhudResim.tsx`). Kullanıcı
  tasarım sayfasını (`MAHc9PF2Ars`, 4 görünüş) çok beğendi, "aynısını istiyorum" dedi. Oyunda soldan 3. (çapraz duran) kuş.
  - Kareler `src/assets/hudhud/*.webp` (dur, konus, kirp, uc1, uc2; toplam ~230 KB) ve `olcu.json` (uçuş karesinin
    duruşa göre yeri). Hazırlayan: `scripts/hudhud-kareler.py` (pillow, numpy, scipy). Kaynak PNG'ler
    `model-kaynak/hudhud/` (Canva, arka plansız; kullanıcı yükledi). Canva kimlikleri: duruş `MAHc9XQuyys`,
    konuşma `MAHc9cOd0pU`, göz kırpma `MAHc9dt3uE0` (ikisi duruş sayfasının düzenlenmişi), uçuş `MAHc9Vuz2vU` / `MAHc9WuOtak`.
  - Konuşma ve göz kırpma karelerinde gövde biraz farklı çizildiği için betik bunlardan **yalnız gaga / göz bölgesini**
    alıp duruş resminin üstüne koyar (konuşurken gövde titremez).
  - Hareketler: CSS nefes/sallanma, konuşurken gaga karesi 70-170 ms'de bir değişir + baş sallama, 2-5 sn'de bir göz
    kırpma, ara sıra zıplama, uçarak gelme (10 sn'de bir), dokununca havalanıp tur, `flying` iken havada kanat çırpma
    (iki kare, 105 ms). Hepsi `transform` + kare değiştirme; WebGL yok. Özellikler: size, talking, flip, fly, flying.
    Kendiliğinden zıplarken dokununca da havalanır (7 Aralık 2026; önceden dokunuş yok sayılıyordu, ses testi bulutta bu
    yüzden bir kez kırıldı). Testler kuşa `.hh2d` öğesinin `kus` alanıyla ulaşır (bahçedeki `.g3d.world` gibi).
  - Kuş kendiliğinden sağa bakar (`flip` ile sola); rehberde konuşma balonuna dönük durur.
  - Canva tam boy dosyayı buradan indirtmiyor (media.canva.com kapalı, yalnız 200 px önizleme). Çalışan yol: kullanıcı
    indirip GitHub'da `model-kaynak/...` klasörüne yükler (bağlantı: `github.com/<depo>/upload/<dal>/<klasör>`;
    en alttaki "Commit changes" düğmesini hatırlat).
  - Canva'da tutarlı kare üretmek için: referans olarak sayfanın kendisini ver, "aynı resim, hiçbir şey değişmesin,
    yalnızca ..." diye iste; düzen korunuyor. Uçuş için tek kuşu ayrı istemek gerekti (kanatlar komşu kuşlara taşıyordu).
- **Telefon önbelleği:** service worker bütün dosyaları saklar. Her sayfa `registerSW()` (`src/lib/sw.ts`) çağırmalı; yeni
  sürüm gelince sayfa bir kez kendini yeniler. 6 Aralık 2026'da deneme sayfasında bu yoktu, telefon eski (film kuşlu)
  deneme sayfasını göstermeye devam etti. Test: `deneme.test.cjs` › "yeni sürüm yayınlanınca ... kendini yeniler"
  (`openApp(env, { sw: true })`, sahte yeni sürüm için `env.degistir['/sw.js']`). Yeni bir sayfa eklenirse ona da test ekle.
- **Deneme sayfası:** `deneme.html` (`src/deneme.tsx`, `src/deneme.css`; Vite'ta ikinci giriş). Altında sürüm yazar. Ebeveyn köşesi ›
  Hakkında › "🧪 Hüdhüd ve akıcılık denemesi". Kuş oyundaki boylarda (74, 120) ve büyük, Konuş/Uç düğmeleri,
  akıcılık ölçer (kare/sn, 3 sn sonra "en düşük"). Yeni görünüşler oyuna geçmeden önce burada denenir.
  Adres: https://umitalparslan16-lgtm.github.io/Ev-e-lence/deneme.html
- **6 Aralık 2026: kullanıcı resimli kuşu onayladı** ("gayet güzel, ekleyebilirsin"; Redmi'de 60 kare/sn). Oyundaki
  bütün kuşlar (`UI.tsx`, `App.tsx`, `Home.tsx`) `<HudhudResim>`; 3B Hüdhüd ve eski SVG kuş silindi.
- **Uygulama simgesi** (ana ekran simgesi ve telefonun açılış kapağı) de aynı kuş (6 Aralık 2026, kullanıcı istedi):
  `scripts/simge.py` → `public/icon-192.png`, `icon-512.png` (yuvarlak köşeli), `icon-maskable-512.png` (Android daire
  keser; kuş ortadaki %40 güvenli dairede). Kuşun başı ve göğsü, uygulamanın yeşili zemin, 256 renk (~140 KB; telefon
  her güncellemede indirir). Sekme simgesi `icon-192.png` (eski `icon.svg` silindi). Test: `temel` › "uygulama simgeleri".
  Telefondaki simgeyi Chrome kendisi günceller (uygulama açılınca, günde en çok bir kez; onay penceresi çıkabilir).
  Kullanıcıya simgeyi silip yeniden eklemesini önerme (ilerleme riske girebilir).
- B'ye yakın ana karakterler için özel model gerekir (Canva karakter çizimi → Meshy/Tripo gibi görselden-3B
  servisi, çoğu ücretli → telefona uygun küçültme). Deneme sahnesinden sonraya.

## Yol haritası (5 Aralık 2026'da kullanıcıyla konuşuldu)

Kullanıcı adım adım gitmek istiyor. Bir aşamaya kullanıcı "başla" demeden geçme.

1. ✅ **Temel koruma:** Drive'a yedekle / geri yükle, kalıcı depolama isteği, otomatik testler (yapıldı).
2. **Tekrar sistemi** (7 Aralık 2026: kullanıcı "şu an ihtiyaç yok, **daha sonra hatırlat**" dedi; uygun bir anda,
   ör. ezber planı konuşulurken ya da büyük bir iş bitince, kullanıcıya hatırlat; 8 Aralık 2026'da ezberin son planıyla birlikte
   hatırlatıldı: ezberdeki 💧 sulama düzeni duraklara da uygulanabilir): Hüdhüd ara ara eski bir durağı "hatırlayalım" diye getirir; oyunda yanlış yapılan kelimeler
   sonraki turlarda daha sık çıkar. İçerik: 8 Aralık 2026'da kullanıcı istedi, Bakara 25-37 (18 durağa) eklendi
   (yukarıda "Duraklar ve Kur'an metni"). Her yeni sayfanın metnini kullanıcı kendi mushafıyla karşılaştırmalı.
3. **Oyunu zenginleştirmek:** ses efektleri ve hafif müzik (kedi miyavlaması, su sesi vb.; ayarlardan kapatılabilir),
   bahçe oyunlarını derinleştirmek, nazik motivasyon (rozetler, "3 gün üst üste" gibi; kaçırınca ceza/üzgün yüz yok).
   - 7 Aralık 2026: **motivasyon şimdilik gerek yok.** **Hafif müzik ve ortam sesleri** sıradaki aday ("önce belki buna
     başlarız"); aynı gün sonra: "Müzik konusunda daha sonra bakacağız". Kullanıcı "başla" demeden başlama. Sorulacak: enstrümanlı müzik mi, yalnız doğa sesleri mi (bazı aileler
     Kur'an uygulamasında çalgı istemez). Kredi: ses efekti ~10 kredi/sn; müzik üretiminin maliyeti önce ölçülmeli.
   - ✅ **Ses efektleri** (6 Aralık 2026, oyunda). Kullanıcı: "olabildiğince gerçekçi, güzel ve canlı; hepsi tek ayarla".
     Altyapı `src/lib/audio.ts` › `efekt(ad)`; dosyalar `src/assets/ses/` (toplam ~75 KB). Hepsi tek ayar: Ebeveyn köşesi ›
     Ayarlar › "Ses efektleri" (`settings.kusSesi`; adı ilk efekt kuşun ötüşü olduğu için böyle kaldı, varsayılan açık).
     | Ses | Ne zaman | Dosya, yükseklik |
     |---|---|---|
     | Hüdhüd'ün ötüşü | uçarak gelip konunca, dokununca | `hudhud-otus.mp3` (3 ötüş, -16 LUFS = konuşmayla aynı) |
     | Kanat pırpırı | dokununca havalanırken, kutlamada | `kanat.mp3` (-21) |
     | Neşeli seri | kutlama açılınca (Hüdhüd havalanır, sevinir, **sonra** konuşur) | `hudhud-neseli.mp3` (2 üçlü, ikincisi ×1.07, -16) |
     | Kedi miyavlaması | bahçede kediye dokununca (sonra Hüdhüd "kedi" der) | `miyav.mp3` (-17) |
     | Kedinin sevinci (mrrp) | hediye alınınca (sonra "oyuncak") | `mirr.mp3` (-17) |
     | Sulama | çocuk sulamaya başlayınca (`Kid.onSula`; 2B bahçede ekince) | `su.mp3` (-21, konuşmanın altında kalır) |
     | Gölete sıçrama | gölete dokununca (+ halka ve 💦) | `sicrama.mp3` (-20) |
     | Kaydırak | çocuk kaymaya başlayınca | `kay.mp3` (-22) |
     | Trambolin | her zıplayışta (en çok 1.6 sn'de bir) | `boing.mp3` (-21) |
     | Top havuzu | çocuk havuza atlayınca | `toplar.mp3` (-21) |
     - Oyun alanı sesleri yalnız eşya ekranda görünürken çalar (`GardenView.oyunSesi`); çocuklar kendi kendine oynarken
       başka yere bakılıyorsa sessizdir.
     - **Kullanıcının seçimleri:** ötüş için 4 örnekten **1 ("doğal", ~600 Hz)**; ilk hâli -22 LUFS'tu, "çok kısık" dedi.
       Kuşa dokununca yalnız öter (cümle söylemez); konuşma balonu düğmedir, dokununca balonda o an yazan cümleyi söyler
       (`balonuSoyle`, `voice.ts`; sesi olmayan yazıda bir şey çalmaz). Oyna ekranında balona dokununca soru tekrarlanır.
     - **Asla çalmaz:** kıraat/kelime çalarken (`main`, `wordEl`), çocuğun kaydı çalarken (`blobCaliyor`), mikrofon kaydı
       sürerken (`Recorder.aktif`). Hüdhüd'ün kendi sesleri (ötüş, kanat, neşeli) Hüdhüd konuşurken de çalmaz (`konusma.on`).
       Susturma: `kusSus` (Hüdhüd konuşmaya başlarken), `efektSus` (`playThrough`, `stopAll`). Her sesin en kısa tekrar
       aralığı `ARA`. `efekt()` bitince true döner; susturulduysa false (ardından gelecek cümle söylenmez).
     - Kutlama (`Celebrate`, `UI.tsx`): `hush()` önceki/başlamak üzere olan cümleyi iptal eder (ör. açılış selamı),
       0.5 sn sonra neşeli seri + kanat, sonra cümle; Hüdhüd cümle bitene kadar havada kalır.
     - Test: `tests/ses-efektleri.test.cjs` (`openApp(env, { init })` ile her `play()` ve balon değişimi kaydedilir; bu makinedeki
       `public/voice/` eski yer tutucular, bazı cümlelerin dosyası yok, bu yüzden konuşma balondan anlaşılır).
       Bahçede kedi/gölet ekran dışında kalabilir: test bahçedeki 🐱/🦆 düğmeleriyle kamerayı götürür (`screenOf('pond')`).
     - **Üretim:** ElevenLabs ses efekti (`eleven_text_to_sound_v3`, saniyesi ~10 kredi). `data/ses-efektleri.json` değişince
       `.github/workflows/ses-efektleri.yml` → `scripts/gen-sfx.py` gizli anahtarla üretip `model-kaynak/ses/aday/` içine
       kaydeder (MCP'deki dosyaları buradan indirmek otomatik izin denetimine takıldı). Var olan deneme yeniden üretilmez.
       Ötüş: `scripts/kus-sesi.py` perde eğrisini ve zarfını ölçüp kuşu yeniden kurar (gürültü hiç alınmaz; kaynak `ince-2`).
       Diğerleri: `scripts/ses-temizle.py` (kes, 60-80 Hz altını süz, sessizliği at, yumuşak kenar, LUFS + tepe sınırlayıcı);
       komutlar betiklerin başında. Seçim spektrograma ve ölçüme bakarak yapıldı (gürültü tabanı en düşük, tek olay, tıksız).
     - İleride istenirse: hafif müzik, ördek vaklaması, kelebek/kuş ortam sesleri.
   - **Bahçe dükkânı ve oyun alanı** (6 Aralık 2026, kullanıcı onayladı, yapılıyor). Sorun: kedinin 14 hediyesi
     bitince 🌟 harcanacak yer kalmadı. Kararlar:
     - **⭐ = yapılan şeyler** (bitkiler, oyun alanı eşyaları), **🌟 = canlılar** (kedinin hediyeleri, süsleri, ikramı, yeni dostlar).
     - Kedi dükkânı: süsler (tasma, şapka, taç…; kedi takar, ücretsiz değiştirilir), **ikram** (1 🌟, uygulama
       **her açılışında bir kez**; günde bir değil), **yeni dostlar** (tavşan vb.) **pahalı** olsun (kullanıcı "daha çok yıldızla" dedi).
     - Oyun alanı: bahçenin soluna, salıncaklı ağacın yanından kapıyla açılan yeni çitli alan. Eşyalar ⭐ ile alınır,
       tarlada ekerken olduğu gibi seçilip parlayan yere konur; taşınır/çevrilir, silinmez/satılmaz. Eşyaya dokununca
       Elif ya da Yusuf gelip oynar (iki kişilikte ikisi). Sıra: önce 4 eşya, kullanıcı Redmi'de akıcılığı dener, sonra kalanlar.
     - Satın alma düzgün olsun (kullanıcı özellikle istedi): tek katalog, tek `buy()`, yıldız asla eksiye düşmez,
       iki kez dokununca iki kez ödenmez, pahalı şeyde onay penceresi, yetmeyen şeyde "x yıldız daha biriktir".
     - **Bahçede geçen süre günlük okuma süresine sayılmaz** (kullanıcının kararı).
     - ✅ **1. adım (6 Aralık 2026):** `src/lib/katalog.ts` (bütün ürünler, fiyatlar, hangi yıldız) + `store.ts` ›
       `satinAl()` / `alinir()` / `giy()` / `ikramVar()`. Durumda yeni alanlar `susler`, `giyili`, `dostlar` (sürüm değişmedi,
       eksikse boş başlar). Bahçe ekranında sekmeler (🌱 Tohum · 🐱 Kedicik · 🐰 Dostlar; sekme kamerayı oraya götürür),
       satın alma penceresi (`AlPenceresi`, Garden.tsx). Süs modelleri `src/garden3d/susler.ts` (kedinin kafasına/boynuna/
       gövdesine takılır), dostlar `src/garden3d/dostlar.ts`: tavuk + 3 civciv, kuzu, tavşan (kulübesiyle) ahırın önündeki
       ağılda; kaplumbağa göletin çevresinde. Fiyatlar: süs 1-3 🌟, ikram 1 🌟, kaplumbağa 8, tavşan 10, civcivler 12, kuzu 15.
       İkram: kap yatağın önüne konur, kedi yatağından uzanıp yer (`World.ikram`). Ağılda dost varsa çocuklar ara sıra
       çitin yanına gidip seyreder. Testler: `tests/dukkan.test.cjs`.
     - ✅ **2. adım (6 Aralık 2026): oyun alanı + 4 eşya.** (Akıcılık 3. adımla birlikte Redmi'de onaylandı.) Sonra 3. adım
       (top havuzu, atlıkarınca, kum havuzu, oyun evi, yaylı at, tünel, küçük süsler, sesler).
       - Yer: sol çitin dışında (`OA`, world.ts), salıncaklı ağacın yanındaki kapıdan (`KAPI_Z`) girilir. 3 sütun × 4 sıra,
         2.8 m'lik 12 yer (`pedPos`, `OYUN_YER`). Renkli çit, arkada bayraklı ip. Gölge alanı sola genişletildi (`sc.left`).
       - Durum: `oyun: { id, yer, yon }[]` (yer -1: alındı ama konmadı; sürüm değişmedi). `satinAl` eşyayı yer -1 ile ekler,
         `yerlestir(id, yer)` koyar/taşır (dolu yere taşıyınca yer değiştirir, konmamış eşya dolu yere konmaz), `cevir(id)` 90°.
       - Akış: Oyun sekmesi › eşya › pencere › Al › kamera oyun alanına gider, yerler parlar, Hüdhüd "Nereye koyalım?" der ›
         yere dokununca eşya belirir, çocuklar sevinir, biri oynamaya gelir. Alınmış eşyaya basınca çocuk oynar ve
         "✋ Yerini değiştir" / "↻ Çevir" düğmeleri çıkar. Konmamış eşyada "📍 koy" yazar. 3B yoksa ilk boş yere konur.
       - Fiyatlar (⭐): trambolin 6, çift salıncak 6, tahterevalli 6, kaydırak 8. Salıncak/tahterevalli/trambolin simgeleri
         küçük SVG (`IKON`, Garden.tsx), kaydırak 🛝.
       - Modeller `src/garden3d/oyunAlani.ts` (`Esya` sınıfları). Çocuklar için ortak **binme** işi (`BinGorev`, kid.ts):
         çocuk eşyanın `anchor`'ına bağlanır, eşya anchor'ı oynatır (kaydırakta yol: tırman → otur → kay), süre bitince
         `inis` noktasına iner. Duruşlar: tutun, otur, tirman, kay, zipla. Salıncaklı ağaç da artık bu işle çalışır.
         Tahterevalli iki kişilik: dokununca ikisi gelir, önce gelen öbürünü bekler (`bekle`).
       - Yol: oyun alanında çocuklar eşyaların arasındaki yollardan (`OA_AX`, `OA_AZ`) yürür, içeri/dışarı kapıdan geçer
         (`yol`, `alanYolu`, `bahceYolu`). Boş zamanda sık sık oyun alanına gidip oynarlar.
       - Hüdhüd cümleleri: `oyunAlani` (boş oyun alanı sekmesi ilk açılınca), `nereyeKoyalim`, `oyunGeldi` (188 karakter).
     - ✅ **3. adım (7 Aralık 2026): 6 eşya daha, çit süsleri, sesler.** Kullanıcı aynı gün Redmi'de denedi: "akıcı çalışıyor".
       Oyun alanı bununla tamam (3 adım).
       - Eşyalar (⭐): yaylı at 3, kum havuzu 4, tırtıl tünel 4, atlıkarınca 7, top havuzu 8, oyun evi 10 (katalogda fiyata göre
         sıralı). Dükkânda konmayı bekleyen önde, sonra alınmamışlar, yerindekiler sonda. Simgeler: kum havuzu, top havuzu
         ve fırıldak küçük SVG (`IKON`).
       - Binişler: yaylı at (`at` duruşu, at sallanır), kum havuzu (2 kişi, diz çöküp kürekle kazar, ortadaki kum tepesi büyür),
         tünel (emekleyerek geçer, iki tur), atlıkarınca (2 kişi; ikisi oturana kadar bekler, sonra döner, tam turda durur),
         top havuzu (2 kişi; kenara tırmanıp atlar, top fırlatır), oyun evi (kapıdan girer, pencereden el sallar, çıkar; içeride
         biraz çömelir ki yüzü pencerede görünsün). İki kişilik olanlara ikinci dokunuş öbür çocuğu çağırır.
         Yeni duruşlar `kid.ts`: at, kaz (kürek elde görünür), emekle, top, el, yuru.
       - **Çit süsleri** (⭐, `bolum: 'cit'`, `adet` = yer sayısı): çiçek kutusu 1 ×6, fırıldak 1 ×6, balonlar 1 ×4, fener 2 ×4.
         Tekrar tekrar alınır; her biri sıradaki yerine kendiliğinden asılır (`CIT_YER`, world.ts; ön çit, sol çit, köşeler;
         yollar boş kalır). Durum: `cit: string[]` (sürüm değişmedi). Yer dolunca kutuda "✔️ 6/6" yazar, pencere açılmaz.
         Yeni süs gelince kamera ona bakar, çocuklar sevinir, Hüdhüd `susGeldi` der. Dokununca kıpırdar (fırıldak hızlanır).
         Modeller `CitSus` (oyunAlani.ts), gölgesiz; fırıldak kanatları iki yüzlü üçgen (DoubleSide olsaydı her kanat ayrı çizim).
       - Satın alma penceresinde "Al" bir kez çalışır (`alBirKez`): tekrar alınabilen süste hızlı iki dokunuş iki kez ödetmesin.
       - Testler: `oyun` (yeni eşyalara binme, iki kişilikler, atlıkarınca dönüyor; çit süslerinin alınması, sınırı, çift dokunuş),
         `ses-efektleri` (üç ses, ekran dışında sessiz), `bahce` (10 eşya + 20 süsle bütçe).
     - ✅ **4. adım (8 Aralık 2026): yeni satın alınacaklar.** Sebep: ezberden gelen bol yıldızla çocuk bahçede neredeyse her
       şeyi almıştı (kullanıcı "bahçeye alınabilecek bir şeyler daha koy" dedi).
       - **Kedi süsleri** (🌟): mor fiyonk 1 (baş), madalya 2 (boyun), yıldız gözlük 2 (yüz), hasır şapka 2 (baş), çizmeler 2
         (ayak), mor pelerin 3 (sırt), kelebek kanatları 3 (sırt). Modeller `susler.ts`.
       - **Dostlar** (🌟): japon balıkları 6 (gölette 5 balık, tek `InstancedMesh`; ara sıra zıplar), kirpi 8 (sol kenarda,
         kuş evinin yanında koklar, dokununca top olur), sincap 10 (salıncaklı ağaçta; dokununca ağaca tırmanır/iner), keçi yavrusu 14
         (ağılda; hoplar, dokununca üç kez zıplayıp döner). `dostlar.ts`; ağıldakiler `AGIL_DOST`.
       - **🏡 Bahçe süsleri** (⭐, Tohum sekmesinde ayrı başlık, `bolum: 'avlu'`, durum `avlu: string[]`, sürüm değişmedi):
         bahçe feneri 1 ×6 (dua bahçesi kapısına giden yolun iki yanında), lavanta tarhı 2 ×4 (çeşmenin çevresinde), piknik örtüsü 5 (ön bahçenin
         solunda; alınınca ve dokununca Elif ile Yusuf gelip yere oturur, `sit` işinde `yer: true`), uçan balon 8 (evin
         arkasında havada süzülür, dokununca yükselir, çocuklar el sallar), çeşme 12 (ev ile ahırın arasındaki avluda; su
         perdesi, fıskiye, damlalar, halkalar; dokununca coşar, sıçrama sesi yalnız ekrandaysa), yel değirmeni 15 (sol arka
         tepede, kanatları döner). Yerler `AVLU_YER`, engeller `avluEngel`, çimensiz alan `avluDolu` (`src/garden3d/avlu.ts`).
         Tekrar alınanlar çit süsleri gibi sıradaki yerine konur (`kacTane`, "✔️ 6/6"). Çocuklar boşta ara sıra piknik
         yapar ya da çeşmeyi seyreder. Hüdhüd: `avluGeldi`, `avluCesme`, `avluPiknik`, `avluDegirmen`, `avluBalon`,
         `dostJapon`, `dostKirpi`, `dostSincap`, `dostKeci`.
       - Kamera: hedefin y sınırı artık sabit 1.5 değil `maxTy` (bak() hedef yüksekse onu kabul eder; balona bakmak için).
         Değirmen dua yolu sütunlarının dışında olduğu için kendi bakışı var (`AvluSus.bakis`).
       - Testler: `dukkan` (fener sınırı ve çift dokunuş, piknikte oturma, çeşmeye dokunma, keçi ve balıklar, kanadın
         pelerinin yerine takılması), `bahce` (hepsiyle bütçe).
4. **Görsel sıçrama:** ✅ Hüdhüd artık Canva çiziminden resimli kuş (6 Aralık 2026, oyunda) → tarz kararı → dış model düzeni (GLB + küçültme) → ana karakterlerin
   (Hüdhüd, Elif, Yusuf, kedi) yeni modelleri.
5. **Hikâye Dinle bölümü** (kullanıcı beğendi; tarz belli olduktan sonra, resimlerdeki Hüdhüd oyundakiyle uyumlu olsun):
   - Resimli kitap gibi: her sahnede B kalitesinde Canva resmi, Hüdhüd anlatır.
   - Adaylar: Hz. Süleyman ve Hüdhüd (Neml), Nuh'un gemisi, Yunus ve balık, Ashab-ı Kehf ve köpekleri,
     bebek Musa'nın sepeti, Fil suresi.
   - Belli duraklara gelince ya da yıldızla açılır; sonunda bir-iki kolay soru.
   - **Peygamberler resimde gösterilmez** (gemi, deniz, hayvanlar, ışık, manzara üzerinden anlatılır).
   - Metinler Kur'an'a sadık kalır, sağlam olmayan rivayetlerle süslenmez; her metni kullanıcı onaylar.
   - Ses: hikâye başına ~1.000-1.500 karakter; istenirse ebeveynin kendi sesiyle kayıt özelliği hikâyelere açılır.
6. **Büyük vizyon:** bahçede rahat dolaşım, ev ve ahırın içine girme, evi döşeyip süsleme (bütün çiftliği çocuk
   yıldızla tasarlar), Elif'i giydirme (elbise, toka). Yıldız düzeni yeniden dengelenmeli (mevcut yıldızlar asla
   azaltılmadan). Bahçede geçen süre günlük oturum süresine sayılmaz (6 Aralık 2026 kararı).

### Düşünülen fikirler (7 Aralık 2026, kullanıcı "kafa yoralım" dedi; kod yok)

- **Bahçede Hüdhüd kuşları:** bahçede görünür şekilde çok sayıda hüthüt; uçarlar, ara sıra öterler, yeni alınan ya da
  yapılan şeyin yanına/üstüne gelip konarlar. Önerim: bahçeye uyan az köşeli 3B kuş (oyundaki Hüdhüd'ün renkleri:
  siyah uçlu turuncu tepelik, siyah-beyaz çizgili kanat, uzun gaga); rehber Hüdhüd ekranda Canva çizimi kalır. Sebep:
  bahçedeki kuşlar her yöne uçacak, çatıya konacak, yerde gagalayacak; düz resim yalnız önden doğru görünür. Davranış:
  küçük sürüler hâlinde uçma, çite/çatıya/ağaca/atlıkarınca tepesine konma, çimende ve tarlada gagalama (gerçek hüthüt
  yerde beslenir), yeni şeyin yanına konma, dokununca kanat + ötüşle havalanma, kedi onları seyreder (kovalamaz).
  Ses: kullanıcının seçtiği ötüş, uzaktakiler kısık, en çok 20-40 sn'de bir, yalnız görünürken. Yük: kuş başı ~200 üçgen,
  6-8 kuş ~20 çizim; yalnız görünenler oynar. Önerilen bağ: başta 3-4 kuş, **her ezber bahçeye bir kuş daha getirir**
  (dokununca Hüdhüd "Bu kuş İhlas'ı ezberlediğin gün geldi, bir dinleyelim mi?" der: tatlı bir tekrar kapısı).
  - **Görsel örnek (7 Aralık 2026, kullanıcı istedi; kod depoda değil, yalnız deneme):** az köşeli 3B hüthüt (duruş,
    gagalama, uçuş; atlıkarınca/kaydırak çatısına, trambolin çemberine, çite konmuş, çimende gagalayan, havada sürü) ve
    karşılaştırma için aynı yerde Canva resmi (2B, kameraya dönük). **Karar (7 Aralık 2026): şimdilik eklenmiyor.**
    Kullanıcı 3B kuşu beğenmedi; Canva resmini beğendi ama resim çoğu hareketi (gagalama, dönme, her yönden görünme)
    yapamıyor, 3B'si ise ağır olur. Fikir ileride yeniden açılabilir. Denemedeki 3B kuş
    ağır (kuş başı 8 çizim / ~3.600 üçgen); oyuna girerse ~500-700 üçgene indirilmeli ve bütün kuşlar birkaç çizimde
    toplanmalı (InstancedMesh ya da tek ağ), yoksa bahçe bütçesi aşılır.
- **Ezber (büyük başlık, şimdi değil ama planı kurulmalı):** dualar ve kısa sureler.
  - Yer: ana ekranda haritanın yanında ikinci büyük kutu ("📿 Ezberim"); içinde kart rafı, her kartın simgesi ilerledikçe
    büyür (🌱 → 🌿 → 🌳 → ✨). Ebeveyn köşesinden sıra ve "şu an ezberlenen" seçilir; bildiklerini "biliyor" işaretler.
  - Bir ezberin akışı (günde ~5 dk, birkaç güne yayılır, kaldığı yeri hatırlar): dinle (bütün) → parça parça (Hüdhüd/
    hafız okur, çocuk tekrar eder, kaydı dinlenir) → birleştir (1, 1+2, 1+2+3…) → kaybolan kelimeler (yazı azala azala
    silinir) → ezbere oku (yazı gizli, kayıt) → ebeveyn onayı (🌟) → pekiştirme (1-3-7-15-30 gün sonra kısa tekrar;
    ertelenen "tekrar sistemi" burada doğal yerini bulur). Çocuğun Arapça okuyuşunu telefonda otomatik denetlemek güvenilir
    değil: hakem ebeveyn onayı (bugünkü gibi).
  - Ses: sureler ve Kur'an'dan olan dualar (Rabbena âtinâ = Bakara 201, Rabbenağfirlî = İbrahim 41, Âyete'l-kürsî = Bakara
    255) uygulamadaki Husarî/Minşâvî muallim okuyuşundan, kelime zamanlamaları hazır (quran-align). Kur'an dışı dualar
    (Sübhâneke, Ettehiyyâtü, Salli-Bârik, Kunut, Âmentü): kullanıcı internetten güzel, çocuklara uygun, mümkünse **çocuk
    sesli** kayıt bulunmasını istedi ("telif hakkı için çok korkma"). ElevenLabs ile üretmek uygun değil (kutsal metin,
    telaffuz riski).
  - **Bulunan adaylar (7 Aralık 2026)**, `model-kaynak/dua/aday/` (her klasörde `kaynak.json`: adres, lisans). İndirme
    `data/dua-kaynak.json` → `.github/workflows/dua-sesleri.yml` → `scripts/dua-indir.py` (bulut ortamından archive.org
    kapalı; iş akışı açık ağda indirip depoya yazar; `kaynak.json` › `hepsi` kaynaktaki bütün dosyaları listeler).
    - `cocuk/`: archive.org "Çocuk sesinden sureler ve dualar - Qur'an for Kids" (CC BY-NC-ND 3.0, çocuğun adı yok).
      Sübhâneke, Ettehiyyâtü, Salli, Bârik, Rabbenâ I-II, Kunut I-II (+ Fâtiha). Ölçüm: perde ~270 Hz (gerçekten çocuk),
      müzik yok, duraklar temiz; çok yüksek kaydedilmiş (-10 LUFS), oyuna girerse -16'ya indirilmeli. Tecvidi ebeveyn dinler.
      Takımda Türkçe meal parçaları da var (indirilmedi).
    - `yetiskin/`: archive.org "Namazda okunan dualar" (okuyan ve lisans belli değil; biraz yankılı). Sübhâneke,
      Ettehiyyâtü, Salli, Bârik, Kunut 1-2, Rabbenâ, Rabbenağfirlî, ezan duası, Âyete'l-kürsî. Âmentü kaydı başka bir
      sesti, kullanıcı beğenmedi, silindi. Hepsinin aynı kişi olduğu kesin değil: okuyuş perdesi 01-07 ve Âyete'l-kürsî'de
      ~200 Hz (Sübhâneke ile aynı), 08 Rabbenağfirlî ve 09 ezan duasında ~176 Hz. Basit ses ölçümü kişiyi ayırt edemedi
      (çocuğu bile benzer buldu). Kullanıcı dinledi: **Rabbenâ (07) aynı hoca; 08 Rabbenağfirlî başka ses ve okuyuşu
      yanlış → silindi.** Yerine 07'nin son bölümü (43.7 sn → son, ~17 sn) `07d_Rabbenagfirli_hoca_kesit.mp3` olarak
      kesildi: kelime ritmi karşılaştırmasında (MFCC + DTW) 08'e en yakın bölüm buydu ve Rabbenağfirlî genelde Rabbenâ
      âtinâ'dan sonra okunur. **Kullanıcı dinledi, onayladı: doğru, aynı hoca.** Hoca sesinde Rabbenağfirlî bu kesit; Rabbenâ
      âtinâ için 07'nin bu kesitten önceki kısmı kullanılır (oyuna girerken ayrıca kesilir). 07'nin başındaki ~5 sn'lik bölümün ne olduğu
      bilinmiyor; 09 ezan duası da büyük ihtimalle başka ses (listede yok).
    - Açık kaydı bulunamayanlar: Eûzü-Besmele, Kelime-i tevhid, yemek ve uyku duası → ebeveynin sesiyle kayıt. Kelime-i
      şehadet Ettehiyyâtü'nün sonundan kesilebilir. "Küçük Hafızlar - Çocuklar İçin Namaz Sure ve Duaları" (çocuk sesli,
      ticari, yalnız müzik uygulamalarında) indirilebilir değil.
  - Metin: Kur'an'dan olanlar Tanzil metninden; diğerleri kullanıcının kitabından, her metni kullanıcı onaylar.
  - **Kararlar (7 Aralık 2026, kullanıcı):** klasik liste konur, **sırayı ebeveyn Ebeveyn köşesinden değiştirir**
    ("sıralamasını biz düzenleriz"). Duaların altında **Türkçe okunuş yazmaz**. Ezberin kendisi henüz yapılmayacak
    (kullanıcı "başla" demeden başlama). Başlangıç sırası:
    1. Eûzü-Besmele, Kelime-i tevhid, Kelime-i şehadet
    2. Namaz duaları: Sübhâneke, Ettehiyyâtü, Allahümme salli, Allahümme bârik, Rabbenâ âtinâ, Rabbenağfirlî,
       Kunut 1, Kunut 2
    3. Sureler: Fâtiha, Fîl, Kureyş, Mâûn, Kevser, Kâfirûn, Nasr, Tebbet, İhlâs, Felak, Nâs, Asr
    4. Sonra: Âyete'l-kürsî, Âmenerrasûlü (Bakara 285-286). Âmentü listeden çıkarıldı (kullanıcı: "gerek yok").
    5. İsteğe bağlı günlük dualar (yemek, uyku duası): ebeveyn açarsa listede görünür.
  - **Ses seçenekleri (7 Aralık 2026, kullanıcı):** Kur'an'daki iki kâri seçeneği gibi iki ses: **👧 Çocuk** (`cocuk/`
    takımı) ve **🧔 Hoca** (`yetiskin/` takımındaki Sübhâneke'yi okuyan kişi). Bir duada seçilen ses yoksa kendiliğinden
    öbür sese geçer (ekranda küçük not). İkisinde de yoksa: Kur'an'dan olanlarda uygulamanın kârisi (Husarî muallim),
    diğerlerinde (Eûzü, Kelime-i tevhid/şehadet, yemek, uyku) ebeveynin kendi kaydı. Çocuk takımında kısa sureler de var
    ve indirildi: Fâtiha, Fîl, Kureyş, Mâûn, Kevser, Kâfirûn, Nasr, Tebbet (Leheb), İhlâs, Felak, Nâs (Asr yok). Hoca
    takımında sure yok; surelerde "Hoca" seçiliyse çocuk sesine geçer (ya da uygulamanın kârisi, karar ezber yapılırken). Oyuna girerken sesler -16 LUFS'a indirilir, baştaki/sondaki
    sessizlik kesilir; kelime zamanlaması yok (ileride "kaybolan kelimeler" için gerekirse elle ya da hizalamayla çıkarılır).
  - **Geçmiş (7 Aralık 2026):** ilk taslak 5 adımlıydı; kullanıcı fazla buldu, **"3 adım olsun"** dedi. Ödül için 5 öneriden
    kullanıcı **1 (ezber ağaçları) ve 3 (yüksek yıldız)** seçti; 2 (yalnız ezberle açılan eşyalar) için önerim: yapılmasın.
    Ağaçlar bahçedeki öbür ağaçlardan farklı, **göz alıcı** olacak ("ezber yaptım, buraya çok güzel bir ağaç geldi"),
    görüntüyü kapatmayacak.
  - **SON PLAN (8 Aralık 2026; kullanıcı "üst nazarla gözden geçir, güzelleştir, son hâline bakıp başlayalım" dedi).**
    Taslaklar (depoda kod yok; gerçek uygulamaya geçici HTML konup çekildi, bahçe örneği gerçek bahçe koduyla çizildi):
    8 ekranlık `ezber-taslak-v2.png` ve `dua-agaci.png` kullanıcıya gönderildi. **8 Aralık 2026: kullanıcı "başla" dedi,
    1. ve 2. aşama yapıldı** (aşağıda "Uygulama").
    - **Günlük oturum (~5 dk), kaldığı yerden:** 🔁 ısınma (dünkü parçalar; ebeveynin "zorlandı" dediği parça daha sık)
      → ✨ yeni parça → 🔗 hepsi birlikte. Uzun dualarda günde 1 yeni parça; "bir parça daha" isteğe bağlı. Dualar 2-5
      kelimelik parçalara bölünür (parçalar ve metin kodlamadan önce kullanıcıya onaya gelir).
    - **Adım 1 · 🎧 Dinle ve söyle:** okuyucu parçayı okur → "🗣️ Senin sıran!" halkası → çocuk söyler, "✓ Söyledim"e basar
      (halka yalnız ritim gösterir, acele ettirmez) → her parça 3 kez (3 nokta), sonra baştan o parçaya kadar birlikte.
      Bu adımda kayıt yok (sürtünme az). 🐢 yavaş, 👧/🧔 ses seçimi (düğme yalnız iki ses de varsa görünür).
    - **Adım 2 · 👻 Saklı kelimeler:** 4 tur (kelimelerin ¼, ½, ¾, hepsi saklı). Takılınca saklı kelimeye dokunur: 1. dokunuş
      ilk harf, 2. dokunuş kelime. Çok kısalarda (Eûzü-Besmele, Kelime-i tevhid) bu adım atlanır.
    - **Adım 3 · 🎙️ Ezbere oku:** yazı gizli, kayıt; sonra **▶️ Kendimi dinle / ▶️ Hocayı dinle**, beğenirse "📨 Anne-babama
      gönder" (beğenmezse yeniden okur). Ebeveyn: ▶️ çocuk / ▶️ hoca, 🌟 Onayla ya da 🔁 "Biraz daha çalışsın" + isteğe
      bağlı **zorlandığı parçalar** (işaretlenen parça ısınmada daha sık gelir).
    - **Tören** (onaydan sonra uygulama açılınca): mor zemin, mor/pembe/altın konfeti, "Maşallah! … ezberledin!", altın
      kart, yıldızlar, çiçek açan ağacın resmi, tespihe yeni boncuk, "🌳 Ağacımı gör" (kamera ağaca uçar, ağaç çiçek açar,
      çocuklar ve kedi koşar, Hüdhüd kutlar).
    - **Pekiştirme = 💧 ağacı sula:** 1-3-7-15-30-60 gün. Zamanı gelince ağacın üstünde zıplayan su damlası, 📿 kutusunda
      "💧 1", rafta "Sula" kartı. Sulama ~1 dk: "Hüdhüd başlar, sen tamamla" (ilk kelimeler görünür, gerisi saklı), sonra
      "Nasıldı? 😊 Kolaydı / 🤔 Biraz zorlandım" (zorlandıysa aralık kısalır). Sonra Elif ile Yusuf bahçede ağacı sular
      (`Kid.onSula`). **Gecikince ceza yok:** ağaç solmaz, yalnız damla bekler. Ertelenen Kur'an "tekrar sistemi" ileride
      aynı düzenle duraklara uygulanabilir.
    - **Dua bahçesi / Dua yolu (3B):** ev ile ahırın arkasında, arka çitte mor salkımlı kemerli kapı ("Dua Bahçesi"
      levhası; çalı ile kapının yanındaki ağaç arası, x≈2.3), kapıdan geriye uzanan yol, iki yanında 2'şer sütun
      (4 × 7 = 28 yer; kapıya en yakından dolar, boş yerler "büyüyecek" diye bekler). Dikey ekranda geniş (yan yana) alan
      sığmıyor (yakın görünüş ancak 7-8 m gösterir), bu yüzden derin. Ana "bütün bahçe" görünüşünde ağaçlar çatıların
      üstünden ve ev-ahır arasından görünür. Bahçede yeni sekme 📿 (kamera oraya; hedefin z sınırı -11'den ~-26'ya,
      uzaktaki engebe bu alanda düz, bu alandaki dış ağaçlar kalkar). Dokununca: adı balonda, Hüdhüd o duayı çalar;
      susamışsa "Sulayalım mı?".
    - **Ağaç (örnek: scratchpad `agac/agac.ts`, oyunda değil):** mor salkımlı (jakaranda + mor salkım), şemsiye taç, kıvrımlı
      gövde, aşağı sarkan salkımlar (dipte koyu mor, uçta açık lila), dibinde adı yazılı tabela. Aşamalar: başladı = tohum
      (toprak + filiz) · 1. adım fidan (destek çubuklu) · 2. adım genç ağaç · 3. adım büyük ağaç (onay bekler, koyu mor
      tomurcuk) · onay = çiçek: açık mor/pembe, çiçek benekleri, pembe taç yaprak halısı, altın parıltılar, süzülen yapraklar,
      hafif kendi ışığı. Her ağaçta biraz farklı ton (mor-pembe arası; maviye kaymasın). Aşama içinde de parça ilerledikçe
      hafifçe büyür. Tek malzeme, köşe renkli, ağaç başına 2 ağ (gövde + taç).
    - **Bütçe (ölçüldü, örnek):** 27 çiçekli ağaç ayrıntılı hâliyle (~1.300 üçgen/ağaç) +131 çizim / +29 bin üçgen: sığmaz.
      **Uzaktan sade model (THREE.LOD, ~24 m'den sonra ~370 üçgen, tabelasız, gölgesiz):** bütün bahçe görünüşünde +49 çizim /
      +4.8 bin üçgen (bugünkü dolu bahçe 159 / 151 bin → ~208 / ~156 bin; sınır 290 / 165 bin). Dua yolu görünüşü 90 çizim /
      70 bin üçgen. Ağaçlar güneşin gölge alanının dışında: gölge yerine zemin halkası. Tabelalar tek doku atlasında birleşmeli;
      parıltılar/yapraklar bütün ağaçlar için tek `Points`. `tests/bahce.test.cjs`'ye 27 çiçekli ağaçlı ölçüm eklenecek.
    - **Ana ekran:** "Günün görevi" ile "Bahçem" arasına mor **📿 Ezberim** kutusu: şu anki ezber + büyüme simgesi, altında
      **tespih** (her ezber bir boncuk: dua mor, sure altın), sulama zamanı gelince "💧 n" rozeti. Hüdhüd selamda anar.
    - **Ezber rafı:** üstte "şimdi" kartı (gün, parça, bugünün planı: ısınma › yeni › hepsi, "▶️ Başla"), altında sulama
      kartı, sonra **bölümlere ayrılmış** raf (Temel, Namaz duaları, Sureler, Büyük dualar, Günlük dualar; "3 / 3" gibi
      sayaç). Simgeler: 🌱 sırada · 🌿 çalışıyor · 🌳 çiçek açacak (onayda) · 🌸 ezberledi. En altta "🏡 Dua bahçeme git".
    - **Ebeveyn köşesi › 📿 Ezber:** onay bekleyen (▶️ çocuk / ▶️ hoca, zorlandığı parça, 🌟 Onayla, 🔁 Biraz daha çalışsın),
      💧 tekrar takvimi, **🎞️ Ezber albümü** (onaylanan kayıtlar tarihleriyle; çocuğun bu yaştaki sesi hatıra; Drive yedeğine
      dahil, yeni anahtar öneki ör. `ezb:`), "⚙️ Sıra, ses ve günlük dualar" (▲▼ sıra, ✔ biliyor, 👧/🧔, günlük dualar anahtarı).
    - **"Biliyor" işaretlenen dua (kullanıcı onayladı):** 1-2. adım atlanır, doğrudan 3. adım (ezbere oku → onay) → ağaç
      doğrudan büyük ağaç olarak dikilir, onayla çiçek açar, ödülün yarısı. Böylece her ağacın albümde kaydı olur.
    - **Yıldızlar (kullanıcı 8 Aralık 2026'da belirledi: "ezber önemli, biraz fazla olmasında mahsur yok"):** onaylanan ezber
      ilk hâli kısa 4 🌟 + 4 ⭐ … büyük 10 + 10, tur 2-3 ⭐. **Aynı akşam kullanıcı azalttırdı** (çok yıldız birikti, bahçe
      neredeyse bitti): kısa 3 🌟 + 3 ⭐, orta 5 + 5, uzun 7 + 7, büyük 8 + 8 ("biliyor" denende yarısı, yukarı yuvarlanır).
      Her biten tur (öğrenilen parça, saklı kelime turu, gönderilen okuma, ezberlenmiş duanın tekrarı) 1 ⭐, uzun/büyükte 2 ⭐,
      **günlük sınır yok** ("istediği kadar tekrar etsin"; gerekirse günlük sınır önerildi). Sulama 1 ⭐.
    - **Diğer kurallar:** ezber süresi günlük okuma süresine **sayılır** (bahçe sayılmaz). Okuyucu çalarken Hüdhüd konuşmaz
      (Dinle'deki ders, `kiraatAn`). Dua sesleri ilk ezberde indirilip saklanır (kurulumda hepsi inmez). Mor tema (çocuğun
      rengi). Türkçe okunuş yazılmaz.
    - **Hüdhüd'ün kısa tanıtımı** (her dua için 1-2 cümle, ör. "Sübhâneke'yi namaza başlarken okuruz"): kullanıcı istedi.
      Cümleler `hudhud-lines.json` › `ezt_<id>` (~2.100 karakter). Eski hesabın kredisi yetmediği için bir süre ertelendi
      (`voice-config.json` › `ertele`); 8 Aralık 2026 akşamı kullanıcı "eksik kalan seslendirmeleri tamamla" dedi, `ertele`
      boşaltıldı, `char_budget` 8000'e çıktı. Aynı gün ezber ekranlarındaki yalnız yazılı balonlar da sesli sabit cümlelere
      çevrildi (`ezDevam`, `ezTur2-4`, `ezTekrar`, `ezAgacSula`, `ezAgacCicek`). Yazılı kalanlar: duanın adı geçen durum
      etiketleri (rafta "Sübhâneke: …", dua yolunda seçilen ağacın adı) ve mikrofon uyarıları. İlk üretimde 43 cümle
      (4.625 karakter); yargıcın sıçrama bulduğu `avluPiknik`, `avluCesme` `reroll` ile düzeldi. `ezt_amenerrasulu` iki
      denemede de sıçradı (Arapça kelimeyle başlayan ilk bölüm ~335 Hz): cümle Türkçe kelimeyle başlayacak biçimde yeniden
      yazıldı. Ders: Arapça adla başlayan cümlelerde ses tizleşebiliyor; adı cümlenin ortasına al.
    - **Aşamalar:** 1) çekirdek: veri (metin, parçalar, sesler -16 LUFS), 📿 kutusu + raf, 3 adım, kendini dinle/gönder,
      ebeveyn onayı + sıra + ses, yıldızlar, tören, testler. 2) Dua bahçesi: yol, kemer, ağaçlar (5 aşama + LOD), 📿 sekmesi,
      dokununca dua, sulama + çocukların sulaması, "Ağacımı gör". 3) albüm, tespih, tanıtımlar (onaylanırsa), "biliyor" yolu.
  - **Uygulama (8 Aralık 2026; 1. ve 2. aşama, 3. aşamanın çoğu da içinde):**
    - Veri: metin ve parçalar `data/ezber-metin.json` (her parça 2-5 kelime; Kur'an'dan olanlarda ayet anahtarı) →
      `.github/workflows/ezber-hizala.yml` → `scripts/ezber-hizala.py` kayıtları metinle kelime kelime hizalar (whisper +
      zorunlu hizalama; bulutta Hugging Face kapalı olduğu için GitHub'da) ve Husarî muallimin kelime zamanlarını (quran-align)
      alır: `model-kaynak/dua/hizalama/*.json`, `data/ezber-husary-zaman.json`. Sonra yerelde `python3 scripts/ezber-ses.py
      --rapor` parçaları keser (-16 LUFS) → `public/ezber/<ses>/*.mp3` ve uygulamanın verisi `src/data/ezber.json`
      (`ses: { cocuk?, hoca? }`, her parça [dosya, baş, son]). Hizalama puanı eşiğin altındaysa o ses kullanılmaz (8 Aralık
      2026'da hepsi -0.06 ile -0.27 arası, eşik -1.2). Çocuk kayıtlarının başında duanın Türkçe adı ve tekbir, bazılarının
      sonunda ek ("bi-rahmetike yâ erhamerrâhimîn") var; hizalama ilk/son kelimeyi bazen oraya kaydırıyor. `ezber-ses.py`
      › `duzelt` bunu konuşma bölümlerine (sessizlikle ayrılmış) göre düzeltir, `yeniden` de okuyucu durup baştan aldığında
      parçayı ikinci okuyuştan başlatır (hoca Rabbenâ'da "ve fi'l-âhirati haseneten" iki kez okunuyor). Düzeltmeler
      `--rapor` çıktısında yazar. Ses dosyaları toplam ~10 MB (telefon yalnız çalışılan duanınkini indirir). Surelerde
      ve kaydı olmayan Kur'an dualarında "hoca" sesi Husarî muallimdir (`husary:SSSAAA`; `scripts/fetch-audio.mjs` indirir,
      `public/ezber/husary/` depoya girmez).
    - Kurallar `src/lib/ezber.ts` (sıra, hâl, adımlar, ödüller `ODUL`/`turOdulu`, sulama `ARALIK` = 1,2,4,8,15,30,60 gün arası,
      ağaç aşaması `agacAsamasi`, `agaclar`). Durum (`store.ts`, sürüm değişmedi): `ezber: Record<id, EzDurum>` (adim, parca,
      tur, bas, zor, gonderildi, onay, biliyor, toren, sula {n, gun}, **yer** = dua yolundaki yeri, başlarken verilir, hiç
      değişmez), `ezberSira`, `ezberSesi` (duaya özel ses seçimi; seçmek duayı başlatmaz), `settings.ezberSes`, `gunlukDua`.
    - Ekranlar `src/screens/Ezber.tsx` (raf, 3 adım, gönder, tören, sulama, "🌳 Bahçede gör"), ana ekranda 📿 kutusu ve
      tespih, Ebeveyn köşesi › 📿 Ezber (onay, takvim, albüm, sıra/ses/günlük). Kayıtlar IndexedDB'de `ezb:<id>` (çocuğun
      onaylanan okuyuşu, albüm) ve `ezs:<id>:<k>` (ebeveynin parça kaydı); ikisi de Drive yedeğine girer.
    - **Sıra kuralı:** sıradaki dua = yarım kalan (çalışılan) dua, yoksa listede ilk "sırada" olan; liste = ebeveynin sırası
      (`ezberSira`), yoksa varsayılan (Temel › Namaz duaları › Sureler › Büyük › Günlük). ▲▼ duayı **bölümden bağımsız**,
      bütün listede bir basamak taşır. 8 Aralık 2026: telefonda Eûzü'den sonra Kelime-i tevhid yerine Sübhâneke geldi; liste
      bölümlere ayrılmış gösterildiği için ▲▼ ile değişen gerçek sıra görünmüyordu (büyük ihtimalle sebep bu). Bu yüzden
      Ebeveyn köşesi › 📿 Ezber › "Ezber sırası" artık gerçek sırayı numaralı, tek liste hâlinde gösterir, sıradaki duayı
      "şimdi" diye işaretler; sıra değişmişse "↺ Varsayılan sıra" düğmesi çıkar (`siraSifirla`; ilerleme değişmez).
    - Dua sesleri service worker'da ayrı, kalıcı önbellekte (`hudhud-ezber`, `scripts/gen-sw.mjs`): kurulumda inmez, ilk
      çalınınca saklanır, sürüm değişince silinmez.
    - **Dua yolu** `src/garden3d/duaYolu.ts`: yol x = 2.3 (`YOL_X`), kemer z = -13.05, 28 yer (`DUA_YER`, 4 sütun × 7 sıra,
      yola yakın sütunlar önce). Ağaç = `THREE.LOD` (yakın: aşamaya göre model; 24 m'den sonra tek ağlı sade model), gölgesiz.
      Tabelalar tek doku atlası + tek ağ, parıltı ve yapraklar bütün ağaçlar için birer `Points`, su damlaları tek
      `InstancedMesh`; yalnız ekranda görünürken oynar. Ağaç yalnız aşaması ya da yeri değişince yeniden kurulur. Arka çit
      kapıda açık, arka tepe z = -55'e çekildi, alanda engebe ve dış ağaç yok (`props.ts` › `ground`). Kamera: `dua` görünüşü,
      hedefin z sınırı -28. Çocuklar kapıdan (`KAPI2_IC`/`KAPI2_DIS`) yürüyerek girer (`yol` › `duaIci`), boşta ara sıra
      yolda gezinip ağaçlara el sallar. `World.duaBak(id, kutla)` (tören sonrası "Ağacımı gör": ağaç yeniden büyür, çocuklar
      koşar), `World.duaSula(id)` (sulamadan sonra "Bahçede gör": bir çocuk ağacı sular).
    - Ölçüm (`tests/bahce.test.cjs`, 27 çiçekli ağaç + bütün eşyalar): bütün bahçe 191 çizim / 158 bin üçgen, dua yolu
      görünüşü 58 / 80 bin, tarla 120 / 134 bin (sınır 290 / 165 bin; bütçe büyütülmedi). Redmi'de henüz denenmedi.
      Yeni bahçe süsleri ve dostlarla (aynı akşam) bütün bahçe 233 / 154 bin (aşağıda "4. adım").
    - Testler `tests/ezber.test.cjs` (raf, 3 adım, ödüller, çift dokunuş, "biraz daha", "biliyor", sulama, tekrar, ebeveyn,
      sesli parça çalma; dua sesleri sahte kısa WAV, hız `window.__ezHiz`), `bahce` (dua yolu, "Ağacımı gör", bütçe).

Şimdilik listeden çıkarılanlar: ayetlerin anlamını anlatan köşe (kullanıcı "şimdilik önemli değil" dedi),
otomatik bulut yedeği, ayrı hata kaydı ekranı.

İlke (7 Aralık 2026, kullanıcının sözü; eski "oyun Kur'an'ın önüne geçmemeli" kuralının yerine): **Bahçe ne kadar güzel,
kaliteli, eğlenceli, renkli olursa çocuk o kadar çok Kur'an'a dönüp çalışır; bahçe zayıfsa telefonu ders için açmaz.**
Bahçe zaten okumaya bağlı (yıldızlar okumadan gelir), bu yüzden oyunu kısıtlayan ayrı bir kural yok: bahçeyi
güzelleştirmek doğrudan asıl hedefe hizmet eder.
