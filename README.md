# Hüdhüd ile Kur'an

6-7 yaşındaki çocuklar için, telefonda çalışan, oyun tarzında Kur'an okuma uygulaması (web/PWA).
Elif Ba'yı bitirip Kur'an'a yeni başlayan bir çocuğun **dinleyerek, kendi sesini kaydederek ve kelime
oyunlarıyla** ilerlemesi için tasarlandı. Reklam yok, hesap yok; kayıtlar yalnızca telefonda kalır.

## İçerik

Fâtiha ve Elif Lâm Mîm sayfası birer durak. Diğer mushaf sayfaları küçük çocuk için kelime sayısına
göre dengeli **4 parçaya** (olmazsa 3) bölünür; her parça ayrı bir duraktır, ayetler bölünmez.
Bir sayfanın son parçası bitince "sayfa bitti" kutlaması yapılır. Duraklar `scripts/build-data.mjs` içinde.

| Durak | Mushaf sayfası | Ayetler |
|---|---|---|
| 1 | 1 (Fâtiha) | 1:1–7 |
| 2 | 2 (Elif Lâm Mîm) | besmele + 2:1–5 |
| 3–6 | 3 (1/4 … 4/4) | 2:6–8 · 2:9–11 · 2:12–13 · 2:14–16 |
| 7–10 | 4 (1/4 … 4/4) | 2:17–19 · 2:20 · 2:21–22 · 2:23–24 |

Her durakta üç bölüm vardır. Dinle ve Oyna birer ⭐ verir; en zor bölüm olan Oku toplam 3 ⭐ (en uzun
okumalarda 4 ⭐) verir ve yıldızlar ayetler okundukça parça parça gelir. Bitmiş bölümü tekrar etmek günde bir ⭐ daha
kazandırır. Üç görev bitince ebeveyn okuma kayıtlarını dinleyip onaylar, onaydan sonra sonraki durak açılır:

- **🎧 Dinle**: Husarî'nin öğretici (muallim) kıraati; okunan kelime sarı, okunmuş kelimeler yeşil renkle ilerler
  (kelime zamanlaması yalnız Husarî kaydında var; Minşâvî seçiliyse ayet renklenir). Yavaş hız seçeneği,
  kelimeye dokununca tek kelimenin okunuşu, ayet numarasına dokununca oradan başlama. Ayet, kâri okumayı bitirdiği
  anda dinlenmiş sayılır (kayıtlarda ardından gelen tekrar boşluğu ya da çocukların tekrarı beklenmez); son ayette
  kâri bitince hemen kutlanır. İlk dinleyişte atlanan ayetler sonda çalınır. Kârinin bitiş anları
  `scripts/kari-bitis.py` ile ölçülür (`src/data/kari-bitis.json`).
- **🎙️ Oku**: Çocuk ayet ayet kendi sesini kaydeder ve geri dinler. Otomatik ses denetimi yoktur.
- **🎮 Oyna**: Sayfanın kendi kelimeleriyle 6 soruluk tur: benzer harfler (ب/ت, ح/خ, س/ص…), şeddeli/cezimli
  kelimeyi bulma, duyduğu kelimeyi bulma. Yanlışta ceza yok; Hüdhüd yumuşakça tekrar ettirir.

Yıldızlar bahçede çiçek/ağaç ekmeye harcanır. Ebeveynin onayladığı her ayet kaydı bir 🌟 altın yıldız verir;
altın yıldızlar canlılar içindir: kedi yavrusuna hediye ve süs (taç, tasma, gözlük…; kedi takar, istenince
değiştirilir), uygulama her açıldığında bir kez ikram (süt ya da balık) ve bahçeye gelen yeni dostlar (kaplumbağa,
tavşan, tavuk ile civcivleri, kuzu; bilerek pahalı). Bahçedeki dükkânın sekmeleri: 🌱 Tohum, 🐱 Kedicik, 🐰 Dostlar,
🛝 Oyun. Oyun alanı bahçenin solunda, salıncaklı ağacın yanındaki kapıdan girilen çitli alandır: yaylı at, kum
havuzu, tırtıl tünel, trambolin, çift salıncak, tahterevalli, atlıkarınca, kaydırak, top havuzu ve oyun evi ⭐ ile
alınır, çocuk parlayan 12 yerden birine koyar; yerini değiştirmek ve çevirmek ücretsizdir. Eşyaya dokununca Elif ya
da Yusuf gelip oynar (tahterevalliye ikisi birlikte; kum havuzu, atlıkarınca ve top havuzuna ikinci dokunuşla öbürü de
gelir). Kaydırakta, trambolinde ve top havuzunda ses çıkar (yalnız ekranda görünürken). Çit süsleri (çiçek kutusu,
fırıldak, balonlar, fener) ⭐ ile tekrar tekrar alınır ve çitteki sıradaki yere kendiliğinden asılır.
Her satın alma önce bir pencerede sorulur; yıldız yetmiyorsa pencere kaç yıldız daha biriktirilmesi gerektiğini
gösterir. Bütün ürünler ve fiyatlar `src/lib/katalog.ts` içindedir. Bahçede geçen süre günlük süreye sayılmaz.

**Ebeveyn onayı**: Durak bitince harita bir sonraki durakta 👪 gösterir, ebeveyn düğmesinde rozet çıkar.
Kayıtlar sekmesinde bekleyen durak en üsttedir: her ayeti dinleyip 🌟 Onayla ya da 🔁 (tekrar okusun) denir.
🔁 işaretli ayet çocuğun Oku ekranında turuncu görünür; yeniden kaydedince ebeveyn tekrar dinler. Durağın tüm
ayetleri onaylanınca yeni durak açılır ve Hüdhüd ana ekranda müjdeler. Ayarlar'dan bu şart kapatılabilir.

**3B bahçe** (`src/garden3d/`, three.js, ayrı parça olarak yüklenir): ev, ahır, gölet, salıncaklı ağaç;
parmakla çevrilebilir. Elif ile Yusuf bahçede yaşar: yeni ekilen bitkiyi sular, dokununca sevinir/el sallar,
Elif salıncakta sallanır, Yusuf kediyle ve göletteki ördeklerle oyalanır. Modeller kodla kurulur (dış dosya yok);
telefonda akıcı olsun diye hareketsiz parçalar birleştirilir. WebGL yoksa eski 2B bahçe gösterilir.

**Ebeveyn köşesi** (👪, çarpma sorusuyla açılır): kayıtları dinleme ve onaylama, Hüdhüd'ün cümlelerini kendi
sesinizle kaydetme, kâri seçimi, günlük süre, yazı boyu, şedde/cezim renklendirme (yardım modu),
ses efektleri (tek düğmeyle açık/kapalı).

**Yedek** (Ebeveyn köşesi › Ayarlar): "Drive'a yedekle" yıldızları, bahçeyi ve bütün ses kayıtlarını tek bir dosyaya
koyar ve telefonun paylaşma menüsünü açar; oradan Drive seçilir. "Yedekten geri yükle" ile dosya Drive'dan seçilir;
yüklemeden önce yedeğin tarihi ve yıldızları gösterilir, yedek şu anki ilerlemeden eskiyse uyarılır. Ayrıca uygulama,
tarayıcının yer açarken verileri kendiliğinden silmemesini ister.

**Hüdhüd**, Canva'da çizilmiş resimlerden hazırlanan karelerle (`src/components/HudhudResim.tsx`, `src/assets/hudhud/`,
`scripts/hudhud-kareler.py`) çizgi film gibi hareket eder: nefes alır, göz kırpar, konuşurken gagasını oynatır, uçarak
gelir, kutlamada kanat çırpar. 3B çizim kullanmaz, telefonu az yorar.

**Denemeler** (Ebeveyn köşesi › Hakkında): yeni görünüşler önce ayrı bir sayfada (`deneme.html`) denenir; ekranda
akıcılık ölçer (kare/sn) vardır. Ebeveyn onaylamadan oyuna geçmez.

## Hüdhüd'ün sesi

Hüdhüd'ün **tek bir sesi** vardır. Cümleler `data/hudhud-lines.json`, oyundaki harf sorusu
`data/letters.json` dosyasındadır. Yayın sırasında GitHub Actions hepsini ElevenLabs'te seçilen sesle
(**Nazlı**, `eleven_multilingual_v2`) MP3'e çevirir (`scripts/gen-voice.py`, anahtar GitHub secret
`ELEVENLABS_API_KEY`'de). Tutarlılık için:

- bütün cümleler aynı sabit ayarlarla (yüksek kararlılık, stil 0, sabit tohum) üretilir; konuşma
  metninde ünlemler noktaya çevrilir (ekranda ünlem kalır), çünkü model ünlemde sesi çok tizleştiriyordu;
- her dosyanın baş/son sessizliği kırpılır, ses seviyesi eşitlenir (ffmpeg loudnorm);
- ölçüt, sesin ElevenLabs'teki kendi örnek kaydıdır: her cümlenin ses perdesi (Praat) ve konuşmacı
  benzerliği (Resemblyzer) bu örnekle karşılaştırılır, uymayan cümle başka tohumla yeniden üretilir.
  Ölçüm tablosu CI günlüğüne yazılır. Elle yeniden üretmek için `voice-config.json` → `reroll`
  (ör. `{"dogru1": 1}`); bütün sesleri denetlemek için iş akışını `ses_denetimi` ile elle çalıştırın.

Bir cümle üretilemezse başka bir sesle doldurulmaz; uygulama o cümlede yalnızca yazıyı gösterir.
Uygulama, hazır ses açıkken telefonun yapay sesine hiç geçmez (yapay ses yalnızca ebeveyn Ayarlar'da
hazır sesi kapatırsa konuşur). Ebeveynin "Hüdhüd sesi" sekmesinde kendi sesiyle kaydettiği cümleler
hazır sesin yerine çalar. Anahtar yoksa yedek olarak Microsoft **Emel** sesi kullanılır.
Ses ayarları ve çocuğun adı `data/voice-config.json` dosyasındadır.

Konuşma balonuna dokununca Hüdhüd balonda yazan cümleyi yeniden söyler.

**Ses efektleri** (`src/assets/ses/`, `src/lib/audio.ts` › `efekt`): Hüdhüd gelince ve dokununca üç kez öter, havalanırken
kanatları pırpırlanır, kutlamada sevinip neşeli bir seriyle öter; bahçede kedi miyavlar ve hediyesine sevinir,
çocuklar sularken su sesi gelir, gölete dokununca su sıçrar. Sesler ElevenLabs ses efektlerinden
(`data/ses-efektleri.json`, `scripts/gen-sfx.py`) üretilip temizlenir (`scripts/kus-sesi.py`, `scripts/ses-temizle.py`).
Kıraat, kelime okunuşu ve kayıt sırasında hiçbiri çalmaz; Hüdhüd'ün sesleri o konuşurken de çalmaz.

## Kur'an metni hakkında

Metin, Tanzil metni kelime kelime temel alınarak **Türkiye (Diyanet) mushaf imlasına** elle uyarlandı:
elifte hemze yok (اَنْعَمْتَ), yuvarlak cezim, çeker (اللّٰهِ ، الرَّحْمٰنِ), uzatma yerlerinde dik esre (الرَّح۪يمِ),
ihfa/idgam nunlarında cezim (يُنْفِقُونَ). Kaynak: `data/mushaf-tr.txt`. Derleme betiği her ayetin kelime
sayısını Tanzil referansıyla ve ses zamanlamasıyla karşılaştırır.

> Lütfen ekrandaki metni kendi mushafınızla karşılaştırın; fark görürseniz `data/mushaf-tr.txt` dosyasında
> düzeltilebilir.

## Geliştirme

```bash
npm install
npm run data         # data/ → src/data/quran.json
npm run fetch-audio  # sesleri public/audio/ içine indirir (internet gerekir)
npm run dev
npm run build        # dist/ + çevrimdışı çalışma için sw.js
npm test             # otomatik testler (dist/ üzerinde; Playwright + Chromium gerekir)
```

Otomatik testler (`tests/`) yayın sırasında GitHub Actions'ta ayrı bir işte çalışır; geçmezlerse yayın yapılmaz.
Testler uygulamaya eklenmez, telefona yüklenmez.

Ses dosyaları depoya konmaz; GitHub Actions derleme sırasında indirip uygulamaya gömer (`.github/workflows/pages.yml`).
Gömülü dosya bulunamazsa uygulama aynı sesi internetteki kaynaktan çalar.

## Yayın (GitHub Pages)

Depo ayarlarında **Settings → Pages → Build and deployment → Source: GitHub Actions** seçilmelidir.
Her gönderimde uygulama `https://<kullanıcı>.github.io/<depo>/` adresinde güncellenir. Telefonda Chrome ile açıp
menüden **Ana ekrana ekle** dendiğinde uygulama gibi açılır ve internetsiz çalışır.

## Kaynaklar ve lisanslar

- Kur'an metni: [Tanzil](https://tanzil.net) (metin değiştirilmeden kullanılmak şartıyla serbest; burada imla Türk mushafına uyarlanmıştır).
- Kıraat: Mahmud Halil el-Husarî (muallim) ve Muhammed Sıddık el-Minşâvî (öğretici, çocuklarla), [everyayah.com](https://everyayah.com).
- Kelime sesleri: [Quran.com](https://quran.com) kelime kelime ses kayıtları.
- Kelime zamanlaması: [quran-align](https://github.com/cpfair/quran-align), Collin Fair, CC BY 4.0 (`data/timing-husary-muallim.json`).
- Yazı tipi: [Scheherazade New](https://software.sil.org/scheherazade/), SIL, Open Font License.
