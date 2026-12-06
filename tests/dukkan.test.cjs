// Bahçe dükkânı: satın alma kuralları (yıldız eksiye düşmez, iki kez ödenmez), kedinin süsleri, ikram
// (her açılışta bir kez), yeni dostlar (pahalı) ve bahçede geçen sürenin günlük süreye sayılmaması.
const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const { setup, openApp, waitState, start, getState } = require('./yardimci.cjs');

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
/** Bahçede bir yerin ekrandaki noktası: kamera durana kadar bekler (sekme değişince kamera oraya uçar). */
async function nokta(page, ne, slot = 0, ad = '') {
  let p = null;
  let once = null;
  for (const son = Date.now() + 8000; Date.now() < son; once = p) {
    await page.waitForTimeout(250);
    p = await page.$eval('.g3d', (e, [ne, slot, ad]) => e.world.screenOf(ne, slot, ad), [ne, slot, ad]);
    if (once && Math.hypot(p.x - once.x, p.y - once.y) < 1) break;
  }
  return p;
}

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
  const pt = await nokta(page, 'plot', 0);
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
  const p = await nokta(page, 'dost', 0, 'kaplumbaga');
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
