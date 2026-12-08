// Bahçe dükkânı: satın alma kuralları (yıldız eksiye düşmez, iki kez ödenmez), kedinin süsleri, ikram
// (her açılışta bir kez), yeni dostlar (pahalı) ve bahçede geçen sürenin günlük süreye sayılmaması.
const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const { setup, openApp, waitState, start, getState, bahceNokta } = require('./yardimci.cjs');

let env;
before(async () => (env = await setup()));
after(async () => env.close());

const temel = { v: 5, childName: 'Test', setupDone: true, recSynced: true, garden: [], toys: [] };

async function bahceyeGir(page) {
  await start(page);
  await page.click('.home-tile.garden');
  await page.waitForSelector('.g3d-canvas', { timeout: 20000 });
  await page.waitForTimeout(1500);
}
async function openGarden(state, o = {}) {
  const page = await openApp(env, { state: { ...temel, ...state }, ...o });
  await bahceyeGir(page);
  return page;
}
const sekme = (page, ad) => page.click(`.dk-sekme:has-text("${ad}")`);

test('satın alma: önce pencere sorar, onaylayınca bir kez ödenir; iki kez dokunmak iki kez ödetmez', async () => {
  const page = await openGarden({ seeds: 2, gold: 5 });
  await sekme(page, 'Kedicik');
  await page.click('.shop-item[aria-label="Gözlük"]');
  assert.match(await page.textContent('.al-pencere'), /Sende 5 🌟 var, alınca 3 🌟 kalır/);
  // Vazgeç: hiçbir şey değişmez
  await page.click('.al-pencere button[aria-label="Vazgeç"]');
  assert.equal((await getState(page)).gold, 5);
  // Al düğmesine çok hızlı iki kez basılsa bile bir kez ödenir
  await page.click('.shop-item[aria-label="Gözlük"]');
  await page.$eval('.al-evet', (b) => {
    b.click();
    b.click();
  });
  const s = await waitState(page, (s) => s.susler.includes('gozluk'), 'gözlük alındı');
  assert.equal(s.gold, 3);
  assert.deepEqual(s.susler, ['gozluk']);
  // alınmış şeyin yeniden alınması pencere açmaz (süs: tak/çıkar)
  await page.click('.shop-item[aria-label="Gözlük"]');
  assert.equal(await page.$('.al-pencere'), null);
  assert.equal((await getState(page)).gold, 3);

  // Çiçek: aynı toprağa iki kez dokunmak bir kez öder
  await sekme(page, 'Tohum');
  await page.click('.shop-item[aria-label="Lale"]');
  const pt = await bahceNokta(page, 'plot', { slot: 0, hedef: { type: 'plot', slot: 0 } });
  await page.mouse.click(pt.x, pt.y);
  await page.mouse.click(pt.x, pt.y);
  const s2 = await waitState(page, (s) => s.garden.length === 1, 'lale ekildi');
  await page.waitForTimeout(300);
  assert.equal((await getState(page)).seeds, 1);
  assert.equal(s2.garden.length, 1);
  assert.deepEqual(page.errors, []);
  await page.context().close();
});

test('süsler: alınca kedi takar; dokununca çıkar ya da takar; aynı yerde tek süs (taç ile şapka)', async () => {
  const page = await openGarden({ gold: 2, susler: ['tac'], giyili: ['tac'] });
  const takili = () => page.$eval('.g3d', (e) => [...e.world.susler.keys()].sort());
  assert.deepEqual(await takili(), ['tac']);
  await sekme(page, 'Kedicik');
  await page.click('.shop-item[aria-label="Şapka"]');
  await page.click('.al-evet');
  let s = await waitState(page, (s) => s.susler.includes('sapka'), 'şapka alındı');
  assert.deepEqual(s.giyili, ['sapka'], 'şapka takılınca taç çıkmalı (ikisi de başa)');
  assert.equal(s.gold, 0);
  await page.waitForTimeout(300);
  assert.deepEqual(await takili(), ['sapka']);
  // takılı şapkaya dokun: çıkar; taca dokun: takılır (ücretsiz)
  await page.click('.shop-item[aria-label="Şapka"]');
  s = await waitState(page, (s) => s.giyili.length === 0, 'şapka çıktı');
  await page.click('.shop-item[aria-label="Taç"]');
  s = await waitState(page, (s) => s.giyili.includes('tac'), 'taç takıldı');
  assert.equal(s.gold, 0);
  await page.waitForTimeout(300);
  assert.deepEqual(await takili(), ['tac']);
  assert.deepEqual(page.errors, []);
  await page.context().close();
});

test('ikram: uygulama her açıldığında bir kez; kedi kaptan yer', async () => {
  const page = await openGarden({ gold: 3 });
  await sekme(page, 'Kedicik');
  await page.click('.shop-item[aria-label="Süt"]');
  await page.click('.al-evet');
  await waitState(page, (s) => s.gold === 2, 'süt ikram edildi');
  await page.waitForTimeout(1500);
  assert.equal(await page.$eval('.g3d', (e) => !!e.world.ikramKap), true, 'ikram kabı bahçede görünmeli');
  assert.equal(await page.$eval('.g3d', (e) => e.world.catMode.goal?.act), 'eat', 'kedi kaptan yemeli');
  // aynı açılışta ikinci ikram yok: pencere "doydu" der, Al düğmesi yok
  await page.click('.shop-item[aria-label="Balık"]');
  assert.match(await page.textContent('.al-pencere'), /doydu/);
  assert.equal(await page.$('.al-evet'), null);
  await page.click('.al-pencere button:has-text("Tamam")');
  assert.equal((await getState(page)).gold, 2);
  // uygulama yeniden açılınca yine ikram edilebilir
  await page.reload();
  await bahceyeGir(page);
  await sekme(page, 'Kedicik');
  await page.click('.shop-item[aria-label="Balık"]');
  await page.click('.al-evet');
  await waitState(page, (s) => s.gold === 1, 'balık ikram edildi');
  assert.deepEqual(page.errors, []);
  await page.context().close();
});

test('dostlar pahalı: yetmezse biriktir der; yetince bahçeye gelir, dokununca sevinir', async () => {
  const page = await openGarden({ gold: 9 });
  await sekme(page, 'Dostlar');
  await page.click('.dost-kart[aria-label="Tavşan"]');
  assert.match(await page.textContent('.al-eksik'), /1 🌟 daha biriktir/);
  assert.equal(await page.$('.al-evet'), null);
  await page.click('.al-pencere button:has-text("Tamam")');

  await page.click('.dost-kart[aria-label="Kaplumbağa"]');
  await page.click('.al-evet');
  const s = await waitState(page, (s) => s.dostlar.includes('kaplumbaga'), 'kaplumbağa geldi');
  assert.equal(s.gold, 1);
  assert.match(await page.textContent('.dost-kart[aria-label="Kaplumbağa"]'), /bahçede/);
  await page.waitForTimeout(3000); // kamera ona gitsin, geliş kalpleri kaybolsun
  assert.equal(await page.$('.g3d-float.heart'), null);
  const p = await bahceNokta(page, 'dost', { ad: 'kaplumbaga', hedef: { type: 'dost', name: 'kaplumbaga' } });
  await page.mouse.click(p.x, p.y);
  await page.waitForSelector('.g3d-float.heart', { timeout: 2000 });
  assert.deepEqual(page.errors, []);
  await page.context().close();
});

test('bahçede geçen süre günlük okuma süresine sayılmaz', async () => {
  // 15 sn'lik süre sayacını hızlandır (her 100 ms bir tık = 15 sn)
  const init = () => {
    const si = window.setInterval;
    window.setInterval = (f, ms, ...a) => si(f, ms === 15000 ? 100 : ms, ...a);
  };
  const page = await openApp(env, { state: { ...temel, day: { date: new Date().toLocaleDateString('sv'), seconds: 0, repeats: [], breakShown: true } }, init });
  await start(page);
  await waitState(page, (s) => s.day.seconds >= 60, 'ana ekranda süre sayılır');
  await page.click('.home-tile.garden');
  await page.waitForSelector('.dukkan');
  await page.waitForTimeout(300);
  const once = (await getState(page)).day.seconds;
  await page.waitForTimeout(1200);
  assert.equal((await getState(page)).day.seconds, once, 'bahçedeyken süre artmamalı');
  await page.click('.topbar .icon-btn[aria-label="Geri"]');
  await waitState(page, (s) => s.day.seconds >= once + 60, 'bahçeden çıkınca süre yine sayılır');
  assert.deepEqual(page.errors, []);
  await page.context().close();
});

// 8 Aralık 2026: yeni satın alınacaklar (bahçe süsleri, yeni dostlar, yeni kedi süsleri).
test('bahçe süsleri: alınca yerine gelir; fenerde sınır ve çift dokunuş; piknikte çocuklar oturur; çeşmeye dokununca parlar', async () => {
  const page = await openGarden({ seeds: 20, avlu: ['lamba', 'lamba', 'lamba', 'lamba'] });
  const avlular = () => page.$eval('.g3d', (e) => [...e.world.avlular.keys()].sort());
  assert.deepEqual(await avlular(), ['lamba#0', 'lamba#1', 'lamba#2', 'lamba#3']);
  assert.match(await page.textContent('.shop-item[aria-label="Bahçe feneri"]'), /4\/6/);
  // hızlı iki dokunuş bir kez öder
  await page.click('.shop-item[aria-label="Bahçe feneri"]');
  await page.$eval('.al-evet', (b) => {
    b.click();
    b.click();
  });
  await waitState(page, (s) => s.avlu.length === 5, '5. fener');
  await page.waitForTimeout(300);
  let s = await getState(page);
  assert.equal(s.seeds, 19);
  assert.equal(s.avlu.length, 5);
  // 6. fener: yerler dolar, kutu "✔️ 6/6" der, artık pencere açılmaz
  await page.click('.shop-item[aria-label="Bahçe feneri"]');
  await page.click('.al-evet');
  await waitState(page, (s) => s.avlu.length === 6, '6. fener');
  assert.match(await page.textContent('.shop-item[aria-label="Bahçe feneri"]'), /✔️ 6\/6/);
  await page.click('.shop-item[aria-label="Bahçe feneri"]');
  assert.equal(await page.$('.al-pencere'), null);
  assert.equal((await getState(page)).seeds, 18);

  // Piknik örtüsü: iki çocuk da gelip örtüye (yere) oturur
  await page.click('.shop-item[aria-label="Piknik örtüsü"]');
  await page.click('.al-evet');
  s = await waitState(page, (s) => s.avlu.includes('piknik'), 'piknik örtüsü alındı');
  assert.equal(s.seeds, 13);
  await page.waitForFunction(() => document.querySelector('.g3d').world.kids.every((k) => k.tasks.some((t) => t.t === 'sit' && t.yer)), null, { timeout: 10000 });
  assert.match(await page.textContent('.shop-item[aria-label="Piknik örtüsü"]'), /✔️/);

  // Çeşme (12 ⭐): alınır, bahçeye gelir; dokununca parlar
  await page.click('.shop-item[aria-label="Çeşme"]');
  await page.click('.al-evet');
  s = await waitState(page, (s) => s.avlu.includes('cesme'), 'çeşme alındı');
  assert.equal(s.seeds, 1);
  await page.waitForTimeout(300);
  assert.ok((await avlular()).includes('cesme#0'));
  await page.waitForTimeout(3000); // geliş parıltıları kaybolsun
  const p = await bahceNokta(page, 'avlu', { ad: 'cesme#0', hedef: { type: 'avlu', name: 'cesme#0' } });
  await page.mouse.click(p.x, p.y);
  await page.waitForSelector('.g3d-float.sp', { timeout: 3000 });
  // yetmeyen şeyde "x yıldız daha biriktir"
  await page.click('.shop-item[aria-label="Yel değirmeni"]');
  assert.match(await page.textContent('.al-eksik'), /14 ⭐ daha biriktir/);
  assert.equal(await page.$('.al-evet'), null);
  assert.deepEqual(page.errors, []);
  await page.context().close();
});

test('yeni dostlar ve süsler: keçi ağıla, japon balıkları gölete gelir; kelebek kanatları pelerinin yerine takılır', async () => {
  const page = await openGarden({ gold: 27 });
  await sekme(page, 'Dostlar');
  await page.click('.dost-kart[aria-label="Japon balıkları"]');
  await page.click('.al-evet');
  await waitState(page, (s) => s.dostlar.includes('japon'), 'balıklar geldi');
  await page.click('.dost-kart[aria-label="Keçi yavrusu"]');
  await page.click('.al-evet');
  const s = await waitState(page, (s) => s.dostlar.includes('keci'), 'keçi geldi');
  assert.equal(s.gold, 7);
  await page.waitForTimeout(300);
  const dostlar = await page.$eval('.g3d', (e) => [...e.world.dostlar.keys()].sort());
  assert.deepEqual(dostlar, ['japon', 'keci']);
  await page.waitForTimeout(3000);
  // keçi dursun: bulutta kare hızı düşük, hoplayıp yürüyen keçiye dokunuş bazen kaçıyor (dokunuşun kendisi denetlenir)
  await page.$eval('.g3d', (e) => Object.assign(e.world.dostlar.get('keci'), { hedef: null, bekle: 999, ot: 0, hop: { t0: -10, n: 0, don: false } }));
  const p = await bahceNokta(page, 'dost', { ad: 'keci', hedef: { type: 'dost', name: 'keci' } });
  await page.mouse.click(p.x, p.y);
  await page.waitForSelector('.g3d-float.heart', { timeout: 3000 });

  await sekme(page, 'Kedicik');
  await page.click('.shop-item[aria-label="Mor pelerin"]');
  await page.click('.al-evet');
  await waitState(page, (s) => s.giyili.includes('pelerin'), 'pelerin takıldı');
  await page.click('.shop-item[aria-label="Mor fiyonk"]');
  await page.click('.al-evet');
  await waitState(page, (s) => s.giyili.includes('fiyonk'), 'fiyonk takıldı');
  // kelebek kanatları da sırta takılır: pelerin çıkar, fiyonk (başta) kalır
  await page.click('.shop-item[aria-label="Kelebek kanatları"]');
  await page.click('.al-evet');
  const s2 = await waitState(page, (s) => s.giyili.includes('kanat'), 'kanat takıldı');
  assert.deepEqual([...s2.giyili].sort(), ['fiyonk', 'kanat']);
  assert.deepEqual([...s2.susler].sort(), ['fiyonk', 'kanat', 'pelerin']);
  assert.equal(s2.gold, 0);
  await page.waitForTimeout(300);
  assert.deepEqual(await page.$eval('.g3d', (e) => [...e.world.susler.keys()].sort()), ['fiyonk', 'kanat']);
  assert.deepEqual(page.errors, []);
  await page.context().close();
});
