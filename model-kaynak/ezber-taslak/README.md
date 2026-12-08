# Ezber taslağı (8 Aralık 2026) — oyunda değil

Kullanıcıya gösterilen ezber planının taslakları. Uygulamaya girmez, telefona yüklenmez. Plan: `CLAUDE.md` › Ezber › "SON PLAN".

- `ezber-taslak-v2.jpg`: 8 ekran (ana ekran, günün planı, 3 adım, tören, sulama, ebeveyn köşesi).
- `dua-agaci.jpg`: mor salkımlı ezber ağacı, 5 aşama, ev ile ahırın arkasındaki "Dua yolu" (11 ve 27 ezberde).

## Ağaç örneği (gerçek bahçe koduyla)

- `agac.ts`: `duaAgaci(asama, { ad, ton, tohum, susadi, sade })` ve `kemer()`. `sade`: uzaktan görünüş (LOD).
- `main.ts`: bahçeyi (`World`) açar, `window.K` ile ağaç/kemer/yol ekler, kamerayı oynatır, `K.olc()` çizim/üçgen ölçer.
- `cek.cjs <sahne> <çıktı.png> [ölçek]`: `sahne/*.js`'i çalıştırıp ekran görüntüsü alır (`GEN`, `YUK` ekran boyu; `BEKLE` ms).
- Kurulum: bu klasöre `src/` kopyası (`cp -r ../../src src`), `node_modules` ve `data` bağlantısı
  (`ln -s ../../node_modules node_modules; ln -s ../../data data`). Kopyada 3 deneme değişikliği:
  1. `src/garden3d/world.ts`: dış ağaç döngüsünde `if (x > -6 && x < 10.5 && z < -12.5) continue;` (dua yolunun yeri)
  2. aynı dosyada kamera hedefi sınırı `clamp(tg.z, -11, 10)` → `clamp(tg.z, -26, 10)`
  3. `src/garden3d/props.ts` › `ground`: uzaktaki engebe dua yolunda düz
     (`Math.min(1, dd / 6)`, `dd` = x -6..10.5, z -37..-12.5 dikdörtgenine uzaklık).
- Derleme: `npx vite build --config vite.config.mjs`, sonra ör. `BEKLE=2500 node cek.cjs orta orta.png 2`.

## Ekran taslakları

`taslak2.cjs` gerçek uygulamayı (`dist/`, `tests/yardimci.cjs`) açıp içine geçici HTML koyar (`ez2.css`).
Tören ve sulama ekranındaki ağaç resmi `agac-cicek.png` (aşama görüntüsünden kesit) bu klasörde olmalı.
