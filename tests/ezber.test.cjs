// Ezber (8 Aralık 2026, kullanıcıyla kararlaştırıldı): dualar ve kısa sureler 3 adımda ezberlenir
// (🎧 Dinle ve söyle → 👻 Saklı kelimeler → 🎙️ Ezbere oku), ebeveyn onaylar, ağaç çiçek açar, sonra 💧 sulama.
// Yıldızlar: her çalışma turu 1 ⭐ (uzun/büyük dualarda 2), günde sınır yok; onay kısa 3, orta 5, uzun 7, büyük 8
// (🌟 + ⭐; 8 Aralık 2026'da kullanıcı "çok yıldız" dedi, birer ikişer azaltıldı); "biliyor" işaretlenen duada yarısı; sulama 1 ⭐. Yıldız asla azalmaz, bir şey iki kez ödenmez.
// Sesler sahte: ezber ve Husarî dosyaları kısa sessiz WAV ile değiştirilir; "senin sıran" süreleri __ezHiz ile kısalır.
const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const { setup, openApp, getState, waitState, start, goHome, openParent } = require('./yardimci.cjs');
const EZ = require('../src/data/ezber.json');

let env;
before(async () => (env = await setup()));
after(async () => env.close());

const dua = (id) => EZ.dualar.find((d) => d.id === id);
const kelime = (id) => dua(id).p.reduce((n, p) => n + p.length, 0);

/** Sessiz WAV (8 kHz, tek kanal). */
function wav(ms) {
  const n = Math.round(8 * ms);
  const b = Buffer.alloc(44 + 2 * n);
  b.write('RIFF', 0);
  b.writeUInt32LE(36 + 2 * n, 4);
  b.write('WAVEfmt ', 8);
  b.writeUInt32LE(16, 16);
  b.writeUInt16LE(1, 20);
  b.writeUInt16LE(1, 22);
  b.writeUInt32LE(8000, 24);
  b.writeUInt32LE(16000, 28);
  b.writeUInt16LE(2, 32);
  b.writeUInt16LE(16, 34);
  b.write('data', 36);
  b.writeUInt32LE(2 * n, 40);
  return b;
}

const durum = (ek = {}) => ({
  v: 5,
  childName: 'Test',
  setupDone: true,
  recSynced: true,
  unlocked: 1,
  seeds: 5,
  totalStars: 5,
  gold: 1,
  totalGold: 1,
  settings: { reciter: 'husary', slow: false, help: true, sessionMin: 15, voiceName: '', fontScale: 1, readyVoice: true, needApproval: true, kusSesi: false },
  ...ek,
});

/** Uygulamayı ezber için açar: sesler sahte ve kısa, beklemeler hızlı. Çalınan ezber sesleri window.__ezCalan'da. */
async function ac(state, recs = []) {
  const page = await openApp(env, {
    state,
    recs,
    init: () => {
      window.__ezHiz = 0.05;
      window.__ezCalan = [];
      const play = HTMLMediaElement.prototype.play;
      HTMLMediaElement.prototype.play = function () {
        if (/\/ezber\/|Husary|husary/.test(this.src) || this.src.startsWith('blob:')) window.__ezCalan.push(this.src);
        return play.call(this);
      };
    },
  });
  const sahte = (route) => route.fulfill({ status: 200, contentType: 'audio/wav', body: wav(250) });
  await page.route('**/ezber/**', sahte);
  await page.route('https://everyayah.com/**', sahte);
  await start(page);
  return page;
}

/** Ana ekrandan 📿 rafına. */
async function raf(page) {
  await page.click('.home-tile.ezber');
  await page.waitForSelector('.ezber-raf .ez-raf');
}

/** Rafın üstündeki "şimdi" kartından çalışmaya. */
async function calis(page) {
  await raf(page);
  await page.click('.ez-simdi .btn');
  // Ekran açılır açılmaz dua bir sonraki karede başlatılır: içeriği gelene kadar bekle
  await page.waitForSelector('.ezber-calis .ez-wrap > *');
}

/** Çalışma ekranında açık olan bölümü (1. adım planı, saklı kelimeler turu, sulama) sonuna kadar götürür. */
async function bitir(page) {
  for (let i = 0; i < 120; i++) {
    if (await page.$('.ez-kazanc')) return;
    // "Dinledim ✓" (sesi olmayan dua), "✓ Söyledim", "✓ Okudum", "✓ Bitirdim": hazır olunca
    const b = await page.$('.ez-sira .btn.mor:not([disabled]), .ez-dugmeler .btn.mor.genis:not([disabled]), .ez-dugmeler .btn.su:not([disabled])');
    if (b) await b.click().catch(() => {});
    await page.waitForTimeout(120);
  }
  throw new Error('bölüm bitmedi');
}

/** Ebeveyn köşesi › 📿 Ezber. */
async function ebeveynEzber(page) {
  await openParent(page);
  await page.click('.tab:has-text("Ezber")');
  await page.waitForSelector('.ezber-ebeveyn');
}

/** Kayıt alıp gönderir (sahte mikrofon). */
async function oku(page) {
  await page.click('.mic[aria-label="Kayda başla"]');
  await page.waitForSelector('.mic.on');
  await page.waitForTimeout(900);
  await page.click('.mic.on');
  await page.waitForSelector('.ez-kiyas');
}

const bugun = (page, n = 0) =>
  page.evaluate((n) => {
    const d = new Date();
    d.setDate(d.getDate() + n);
    return d.toLocaleDateString('sv');
  }, n);

test('📿 kutusu ve raf: sıradaki dua açılır, sonrakiler sırasını bekler', async () => {
  const page = await ac(durum());
  // Ana ekranda mor kutu: şimdiki dua (ilk sıradaki Eûzü-Besmele)
  assert.match(await page.textContent('.home-tile.ezber'), /Ezberim[\s\S]*Eûzü-Besmele/);
  await raf(page);
  // Bütün bölümler ve dualar (günlük dualar ebeveyn açmadıkça görünmez)
  const kartlar = await page.$$eval('.ez-kart', (l) => l.map((k) => k.dataset.id));
  assert.equal(kartlar.length, EZ.dualar.filter((d) => d.bolum !== 'gunluk').length);
  assert.ok(!kartlar.includes('yemek'));
  assert.match(await page.getAttribute('.ez-kart[data-id="euzu"]', 'class'), /simdi/);
  assert.match(await page.getAttribute('.ez-kart[data-id="fatiha"]', 'class'), /sira/);
  // Sıradaki bir duaya dokununca açılmaz
  await page.click('.ez-kart[data-id="fatiha"]');
  await page.waitForTimeout(300);
  assert.ok(await page.$('.ezber-raf'));
  assert.deepEqual((await getState(page)).ezber, {});
  // Şimdiki dua açılır ve başlar
  await page.click('.ez-simdi .btn');
  await page.waitForSelector('.ezber-calis .mushaf.ez');
  const s = await waitState(page, (s) => s.ezber.euzu, 'dua başladı');
  assert.equal(s.ezber.euzu.adim, 1);
  assert.equal(s.ezber.euzu.parca, 0);
  assert.deepEqual(page.errors, []);
});

test('1. adım: parça parça öğrenir, her parça 1 ⭐; kısa duada saklı kelimeler atlanır', async () => {
  const page = await ac(durum());
  await calis(page);
  // Başlamadan önce öğrenilecek parça öne çıkar
  assert.ok((await page.$$('.mushaf.ez .w.yeni')).length === dua('euzu').p[0].length);
  await page.click('.ezber-calis .btn.mor.big');
  await bitir(page);
  let s = await getState(page);
  assert.equal(s.ezber.euzu.parca, 1);
  assert.equal(s.seeds, 5 + 1);
  assert.match(await page.textContent('.ez-kazanc'), /\+1 ⭐/);
  // Bir parça daha: ısınma (1. parça) + yeni parça 3 kez + hepsi birlikte
  await page.click('.ez-kazanc .btn.mor');
  await page.waitForSelector('.ez-sira');
  await bitir(page);
  s = await getState(page);
  assert.equal(s.ezber.euzu.parca, 2);
  assert.equal(s.seeds, 5 + 2);
  assert.equal(s.totalStars, 5 + 2);
  assert.ok(kelime('euzu') < 10);
  assert.equal(s.ezber.euzu.adim, 3, 'kısa duada 2. adım (saklı kelimeler) atlanır');
  // Sonraki adım: ezbere oku (yazı saklı, mikrofon)
  await page.click('.ez-kazanc .btn.mor');
  await page.waitForSelector('.mic[aria-label="Kayda başla"]');
  assert.equal(await page.$$eval('.mushaf.ez .w', (w) => w.filter((x) => x.classList.contains('gizli')).length), kelime('euzu'));
  assert.deepEqual(page.errors, []);
});

test('2. adım: saklı kelimeler 4 tur (¼, ½, ¾, hepsi), takılınca önce ilk harf sonra kelime', async () => {
  const d = dua('subhaneke');
  const n = kelime('subhaneke');
  const page = await ac(durum({ ezber: { subhaneke: { adim: 2, parca: d.p.length, tur: 0, bas: '2026-12-01', zor: [] } } }));
  await calis(page);
  for (let tur = 1; tur <= 4; tur++) {
    await page.waitForSelector('.ez-tur');
    const gizli = await page.$$('.mushaf.ez .w.gizli');
    assert.equal(gizli.length, Math.ceil((n * tur) / 4), `${tur}. turda saklı kelime sayısı`);
    if (tur === 1) {
      await gizli[0].click();
      assert.match(await gizli[0].getAttribute('class'), /ipucu/);
      await gizli[0].click();
      assert.match(await gizli[0].getAttribute('class'), /acik/);
    }
    await bitir(page);
    const s = await getState(page);
    assert.equal(s.ezber.subhaneke.tur, tur);
    assert.equal(s.seeds, 5 + tur);
    await page.click('.ez-kazanc .btn.mor');
  }
  assert.equal((await getState(page)).ezber.subhaneke.adim, 3);
  await page.waitForSelector('.mic[aria-label="Kayda başla"]');
  assert.deepEqual(page.errors, []);
});

test('3. adım → ebeveyn onayı → tören: kısa dua 3 🌟 + 3 ⭐, iki dokunuş iki kez ödetmez', async () => {
  const page = await ac(durum({ ezber: { euzu: { adim: 3, parca: 2, tur: 0, bas: '2026-12-01', zor: [] } } }));
  await calis(page);
  await oku(page);
  assert.ok(await page.$('.ez-kiyas .btn:has-text("Kendimi dinle")'));
  await page.click('.btn:has-text("Anne-babama gönder")');
  await page.waitForSelector('.ez-kazanc');
  let s = await getState(page);
  assert.ok(s.ezber.euzu.gonderildi);
  assert.equal(s.seeds, 5 + 1);
  // Okuyuş albüm için saklandı
  const kayit = await page.evaluate(
    () =>
      new Promise((r) => {
        const q = indexedDB.open('keyval-store');
        q.onsuccess = () => {
          const g = q.result.transaction('keyval').objectStore('keyval').get('ezb:euzu');
          g.onsuccess = () => r(!!(g.result && g.result.blob && g.result.blob.size));
        };
      })
  );
  assert.ok(kayit, 'ezb:euzu kaydı');
  await goHome(page);
  // Ebeveyn rozetinde onay bekleyen ezber
  assert.equal(await page.textContent('.icon-btn[aria-label="Ebeveyn köşesi"] .badge'), '1');
  // Rafta "onay bekliyor"
  await raf(page);
  assert.match(await page.textContent('.ezber-raf'), /onayını bekliyor/);
  await goHome(page);

  await ebeveynEzber(page);
  const onay = '.ez-onay[data-id="euzu"] .btn.gold';
  assert.match(await page.textContent(onay), /\+3 🌟 \+3 ⭐/);
  await page.click(onay);
  await page.click(onay, { timeout: 1000 }).catch(() => {}); // ikinci dokunuş (kutu kaybolmuş olabilir)
  s = await waitState(page, (s) => s.ezber.euzu.onay, 'onaylandı');
  assert.equal(s.gold, 1 + 3);
  assert.equal(s.totalGold, 1 + 3);
  assert.equal(s.seeds, 5 + 1 + 3);
  assert.equal(s.ezber.euzu.toren, true);
  assert.equal(s.ezber.euzu.sula.gun, await bugun(page, 1), 'ilk sulama ertesi gün');
  // Albümde
  assert.match(await page.textContent('.ezber-ebeveyn'), /Eûzü-Besmele/);

  // Çocuk ana ekrana dönünce tören
  await goHome(page);
  await page.waitForSelector('.ez-toren');
  assert.match(await page.textContent('.ez-toren'), /Eûzü-Besmele ezberledin/);
  assert.match(await page.textContent('.ez-toren .odul'), /\+3 🌟[\s\S]*\+3 ⭐/);
  assert.equal(await page.$$eval('.ez-toren .tespih i.d', (l) => l.length), 1);
  await page.click('.ez-toren .btn:has-text("Devam")');
  s = await waitState(page, (s) => !s.ezber.euzu.toren, 'tören bitti');
  assert.equal(s.gold, 4, 'tören yıldızı yeniden vermez');
  assert.equal(await page.$('.ez-toren'), null);
  // Sıradaki dua şimdi Kelime-i tevhid
  assert.match(await page.textContent('.home-tile.ezber'), /Kelime-i tevhid/);
  assert.deepEqual(page.errors, []);
});

test('"Biraz daha çalışsın": zorlandığı parça işaretlenir, yıldız alınmaz, çocuk 3. adıma döner', async () => {
  const page = await ac(durum({ ezber: { subhaneke: { adim: 3, parca: 4, tur: 4, bas: '2026-12-01', zor: [], gonderildi: Date.now() } } }));
  await ebeveynEzber(page);
  await page.click('.ez-onay[data-id="subhaneke"] .zor b >> nth=1');
  await page.click('.ez-onay[data-id="subhaneke"] .btn:has-text("Biraz daha")');
  const s = await waitState(page, (s) => !s.ezber.subhaneke.gonderildi, 'geri döndü');
  assert.deepEqual(s.ezber.subhaneke.zor, [1]);
  assert.equal(s.seeds, 5);
  assert.equal(s.gold, 1);
  assert.equal(s.ezber.subhaneke.onay, undefined);
  await goHome(page);
  await calis(page);
  await page.waitForSelector('.mic[aria-label="Kayda başla"]');
  assert.match(await page.textContent('.ezber-calis'), /Turuncu parçalara dikkat/);
  // Zorlandığı parçanın kelimeleri turuncu
  assert.equal(await page.$$eval('.mushaf.ez .w.zor', (l) => l.length), dua('subhaneke').p[1].length);
  assert.deepEqual(page.errors, []);
});

test('"Biliyor": ebeveyn işaretler, dua doğrudan 3. adıma geçer, onayda ödülün yarısı; geri alınca yıldız azalmaz', async () => {
  const page = await ac(durum());
  await ebeveynEzber(page);
  await page.click('.sat[data-id="tevhid"] .btn[aria-label="Biliyor"]');
  let s = await waitState(page, (s) => s.ezber.tevhid && s.ezber.tevhid.biliyor, 'biliyor');
  assert.equal(s.ezber.tevhid.adim, 3);
  // Geri al: baştan başlar, yıldızlar aynı
  await page.click('.sat[data-id="tevhid"] .btn[aria-label="Biliyor"]');
  s = await waitState(page, (s) => !s.ezber.tevhid.biliyor, 'geri alındı');
  assert.equal(s.ezber.tevhid.adim, 1);
  assert.equal(s.seeds, 5);
  await page.click('.sat[data-id="tevhid"] .btn[aria-label="Biliyor"]');
  await waitState(page, (s) => s.ezber.tevhid.biliyor, 'biliyor');
  await goHome(page);
  // Çocuk: şimdiki dua artık Kelime-i tevhid (yarım kalmış), doğrudan ezbere okur
  await calis(page);
  assert.match(await page.textContent('.ezber-calis'), /bildiğini söyledi/);
  await oku(page);
  await page.click('.btn:has-text("Anne-babama gönder")');
  await page.waitForSelector('.ez-kazanc');
  await goHome(page);
  await ebeveynEzber(page);
  assert.match(await page.textContent('.ez-onay[data-id="tevhid"] .btn.gold'), /\+2 🌟 \+2 ⭐/);
  await page.click('.ez-onay[data-id="tevhid"] .btn.gold');
  s = await waitState(page, (s) => s.ezber.tevhid.onay, 'onay');
  assert.equal(s.gold, 1 + 2);
  assert.equal(s.seeds, 5 + 1 + 2);
  // Onaylanmış duada "biliyor" artık değiştirilemez (yıldız geri alınmasın)
  await page.click('.sat[data-id="tevhid"] .btn[aria-label="Biliyor"]').catch(() => {});
  await page.waitForTimeout(200);
  s = await getState(page);
  assert.ok(s.ezber.tevhid.onay);
  assert.equal(s.seeds, 8);
  assert.deepEqual(page.errors, []);
});

test('💧 sulama: zamanı gelen dua için 💧, +1 ⭐, kolaysa aralık uzar; gecikince ceza yok', async () => {
  const page = await ac(
    durum({
      ezber: {
        euzu: { adim: 3, parca: 2, tur: 0, bas: '2026-11-01', zor: [], onay: '2026-11-03', sula: { n: 1, gun: '2026-11-20' } },
        ihlas: { adim: 3, parca: 4, tur: 4, bas: '2026-11-01', zor: [], onay: '2026-11-04', sula: { n: 0, gun: '2099-01-01' } },
      },
    })
  );
  // Yalnız zamanı gelen (çok gecikmiş) dua susadı
  assert.match(await page.textContent('.home-tile.ezber .ez-damla'), /💧 1/);
  await raf(page);
  assert.equal(await page.$$eval('.ez-sula', (l) => l.length), 1);
  assert.match(await page.textContent('.ez-sula'), /Eûzü-Besmele susadı/);
  await page.click('.ez-sula .btn.su');
  await page.waitForSelector('.ez-sulabas');
  // Her parçanın ilk kelimesi görünür, gerisi saklı
  assert.equal(await page.$$eval('.mushaf.ez .w.gizli', (l) => l.length), kelime('euzu') - dua('euzu').p.length);
  await page.click('.btn.su.genis:not([disabled])', { timeout: 10000 });
  await page.click('.ez-nasil .btn:has-text("Kolaydı")');
  await page.waitForSelector('.ez-kazanc');
  const s = await getState(page);
  assert.equal(s.seeds, 5 + 1);
  assert.equal(s.ezber.euzu.sula.n, 2);
  assert.equal(s.ezber.euzu.sula.gun, await bugun(page, 4));
  assert.equal(s.ezber.ihlas.sula.gun, '2099-01-01');
  await goHome(page);
  assert.equal(await page.$('.home-tile.ezber .ez-damla'), null);
  assert.deepEqual(page.errors, []);
});

test('tekrar: ezberlenmiş dua istediği kadar tekrar edilir, her tur 1 ⭐ (uzun dualarda 2), günde sınır yok', async () => {
  const page = await ac(
    durum({
      ezber: {
        fatiha: { adim: 3, parca: 6, tur: 4, bas: '2026-11-01', zor: [], onay: '2026-11-04', sula: { n: 0, gun: '2099-01-01' } },
        ihlas: { adim: 3, parca: 4, tur: 4, bas: '2026-11-01', zor: [], onay: '2026-11-04', sula: { n: 0, gun: '2099-01-01' } },
      },
    })
  );
  let beklenen = 5;
  for (const [id, n] of [
    ['fatiha', 2],
    ['fatiha', 2],
    ['ihlas', 1],
  ]) {
    await raf(page);
    await page.click(`.ez-kart[data-id="${id}"]`);
    await page.click('.btn:has-text("Tekrar et")');
    await bitir(page);
    beklenen += n;
    assert.equal((await getState(page)).seeds, beklenen);
    assert.match(await page.textContent('.ez-kazanc'), new RegExp(`\\+${n} ⭐`));
    await page.click('.ez-kazanc .btn');
    await page.waitForSelector('.ezber-raf');
    await goHome(page);
  }
  assert.deepEqual(page.errors, []);
});

test('ebeveyn: sıra değişir, günlük dualar açılır; ses seçimi duayı başlatmaz', async () => {
  const page = await ac(durum());
  await ebeveynEzber(page);
  await page.click('.sat[data-id="euzu"] .btn[aria-label="Aşağı"]');
  let s = await waitState(page, (s) => s.ezberSira[0] === 'tevhid', 'sıra');
  assert.equal(s.ezberSira[1], 'euzu');
  await page.check('.ezber-ebeveyn .check input');
  s = await waitState(page, (s) => s.settings.gunlukDua, 'günlük dualar');
  await page.selectOption('.ezber-ebeveyn select', 'hoca');
  s = await waitState(page, (s) => s.settings.ezberSes === 'hoca', 'hoca sesi');
  assert.deepEqual(s.ezber, {}, 'ayarlar duayı başlatmaz');
  await goHome(page);
  assert.match(await page.textContent('.home-tile.ezber'), /Kelime-i tevhid/);
  await raf(page);
  assert.ok(await page.$('.ez-kart[data-id="yemek"]'));
  assert.deepEqual(page.errors, []);
});

// 8 Aralık 2026: telefonda Eûzü'den sonra Kelime-i tevhid yerine Sübhâneke geldi. Liste bölüm bölüm gösterildiği için
// ▲▼ ile değişen gerçek sıra görünmüyordu. Artık liste gerçek sırayı numaralı gösterir, varsayılan sıraya dönülebilir.
test('ebeveyn sırası: liste gerçek sırayı gösterir, sıradaki dua ona göre gelir, varsayılan sıraya dönülür', async () => {
  const page = await ac(durum({ ezber: { euzu: { adim: 3, parca: 2, tur: 4, bas: '2026-12-01', zor: [], yer: 0, gonderildi: Date.now() } } }));
  await ebeveynEzber(page);
  const sira = () => page.$$eval('.ez-sira-liste .sat', (l) => l.map((x) => x.dataset.id));
  assert.deepEqual((await sira()).slice(0, 4), ['euzu', 'tevhid', 'sehadet', 'subhaneke']);
  assert.match(await page.textContent('.ez-sira-liste .sat.simdi'), /Kelime-i tevhid/);
  assert.equal(await page.$('.ez-sira-liste .ust .btn'), null, 'sıra değişmeden "varsayılan" düğmesi yok');
  // Sübhâneke iki kez yukarı: listede 3., sonra 2. sıraya çıkar (bölümüne bakılmadan)
  await page.click('.sat[data-id="subhaneke"] .btn[aria-label="Yukarı"]');
  await page.click('.sat[data-id="subhaneke"] .btn[aria-label="Yukarı"]');
  assert.deepEqual((await sira()).slice(0, 4), ['euzu', 'subhaneke', 'tevhid', 'sehadet']);
  assert.match(await page.textContent('.ez-sira-liste .sat[data-id="subhaneke"] .no'), /^2\./);
  assert.match(await page.textContent('.ez-sira-liste .sat.simdi'), /Sübhâneke/);
  await goHome(page);
  assert.match(await page.textContent('.home-tile.ezber'), /Sübhâneke/);
  // Varsayılan sıraya dön: ilerleme aynı kalır, sıradaki yine Kelime-i tevhid
  await openParent(page);
  await page.click('.tab:has-text("Ezber")');
  page.once('dialog', (d) => d.accept());
  await page.click('.ez-sira-liste .ust .btn:has-text("Varsayılan")');
  const s = await waitState(page, (s) => s.ezberSira.length === 0, 'sıra sıfırlandı');
  assert.ok(s.ezber.euzu.gonderildi, 'ilerleme değişmez');
  assert.deepEqual((await sira()).slice(0, 4), ['euzu', 'tevhid', 'sehadet', 'subhaneke']);
  await goHome(page);
  assert.match(await page.textContent('.home-tile.ezber'), /Kelime-i tevhid/);
  assert.deepEqual(page.errors, []);
});

test('sesi olan duada okuyucu parçayı okur, sonra "Senin sıran" halkası dolunca "Söyledim" açılır', async () => {
  const sesli = EZ.dualar.find((d) => d.bolum !== 'gunluk' && (d.ses.cocuk || d.ses.hoca));
  assert.ok(sesli, 'en az bir duanın hazır sesi olmalı');
  const page = await ac(durum({ ezberSira: [sesli.id] }));
  await calis(page);
  // İlk halka gerçek süresinde dolsun (~3 sn): hızlandırılmış hâli (0.15 sn) yavaş bulut makinesinde denetimden önce
  // doluyordu (8 Aralık 2026'da test yalnız bulutta bu yüzden kırıldı). Denetimden sonra yine hızlı.
  await page.evaluate(() => (window.__ezHiz = 1));
  await page.click('.ezber-calis .btn.mor.big');
  await page.waitForSelector('.ez-halka');
  assert.ok(await page.$('.ez-dugmeler .btn.mor.genis[disabled]'), 'halka dolmadan Söyledim kapalı');
  await page.waitForSelector('.ez-dugmeler .btn.mor.genis:not([disabled])', { timeout: 15000 });
  await page.evaluate(() => (window.__ezHiz = 0.05));
  assert.ok((await page.evaluate(() => window.__ezCalan.length)) >= 1, 'parça çalınmalı');
  await bitir(page);
  // Isınma yok (ilk parça): yeni parça 3 kez okunur
  assert.ok((await page.evaluate(() => window.__ezCalan.length)) >= 3);
  assert.equal((await getState(page)).ezber[sesli.id].parca, 1);
  assert.deepEqual(page.errors, []);
});
