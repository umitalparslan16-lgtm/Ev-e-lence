// Oyun alanı: eşyalar ⭐ ile alınır, çocuk parlayan bir yere koyar; yeri değiştirilir, çevrilir (ücretsiz);
// eşyaya dokununca Elif ya da Yusuf gelip oynar, tahterevalliye ikisi birlikte biner.
const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const { setup, openApp, waitState, start, getState } = require('./yardimci.cjs');

let env;
before(async () => (env = await setup()));
after(async () => env.close());

const temel = { v: 5, childName: 'Test', setupDone: true, recSynced: true, garden: [], toys: [] };

async function openGarden(state) {
  const page = await openApp(env, { state: { ...temel, ...state } });
  await start(page);
  await page.click('.home-tile.garden');
  await page.waitForSelector('.g3d-canvas', { timeout: 20000 });
  await page.waitForTimeout(1200);
  await page.click('.dk-sekme:has-text("Oyun")');
  return page;
}
/** Bahçede bir yerin ekrandaki noktası: kamera durana kadar bekler. */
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
const parlayan = (page) => page.$eval('.g3d', (e) => e.world.pedler.map((p, i) => (p.isik.visible ? i : -1)).filter((i) => i >= 0));
/** n çocuk bu eşyaya binene kadar bekle. Oyunun kendi saatiyle en çok sn saniye (bulut yavaş çizer;
 * oyunun saati karede en çok 0.05 sn ilerler, gerçek saniyeyle beklemek makineye bağlı olurdu). */
async function binmeyiBekle(page, id, n, sn, label) {
  const say = (e, id) => {
    const w = e.world;
    const es = w.oyunlar.get(id);
    return w.kids.filter((k) => k.binik && es.binisler.some((b) => b.anchor === k.binik)).length;
  };
  const t0 = await page.$eval('.g3d', (e) => e.world.time);
  await page.waitForFunction(
    ([id, n, t0, sn]) => {
      const w = document.querySelector('.g3d').world;
      const es = w.oyunlar.get(id);
      const k = w.kids.filter((k) => k.binik && es.binisler.some((b) => b.anchor === k.binik)).length;
      return k >= n || w.time - t0 > sn;
    },
    [id, n, t0, sn],
    { timeout: 150000 }
  );
  assert.ok((await page.$eval('.g3d', say, id)) >= n, label);
}

test('oyun alanı: eşya alınır, parlayan bir yere konur, çocuk gelip oynar; iki kez dokunmak iki kez ödetmez', async () => {
  const page = await openGarden({ seeds: 10 });
  await page.click('.shop-item[aria-label="Kaydırak"]');
  assert.match(await page.textContent('.al-pencere'), /Sende 10 ⭐ var, alınca 2 ⭐ kalır/);
  await page.$eval('.al-evet', (b) => {
    b.click();
    b.click();
  });
  let s = await waitState(page, (s) => s.oyun.length === 1, 'kaydırak alındı');
  assert.deepEqual(s.oyun, [{ id: 'kaydirak', yer: -1, yon: 0 }]);
  assert.equal(s.seeds, 2);
  // bütün yerler parlar, ipucu çıkar
  await page.waitForTimeout(300);
  assert.equal((await parlayan(page)).length, 12);
  assert.match(await page.textContent('.oyun-yer'), /Nereye koyalım/);
  const p = await nokta(page, 'ped', 7);
  await page.mouse.click(p.x, p.y);
  s = await waitState(page, (s) => s.oyun[0].yer === 7, 'kaydırak 7. yere kondu');
  assert.equal(s.seeds, 2, 'yere koymak ücretsiz');
  await page.waitForTimeout(300);
  assert.deepEqual(await parlayan(page), [], 'konunca yerler sönmeli');
  assert.equal(await page.$('.oyun-yer'), null);
  // bir çocuk gelip kayar (oyun alanı kapıdan girilir; oyunun saatiyle en çok 30 sn)
  await binmeyiBekle(page, 'kaydirak', 1, 30, 'bir çocuk kaydırağa binmeli');
  assert.deepEqual(page.errors, []);
  await page.context().close();
});

test('yıldız yetmezse oyun eşyası alınamaz; pencere kaç yıldız daha gerektiğini söyler', async () => {
  const page = await openGarden({ seeds: 5 });
  await page.click('.shop-item[aria-label="Kaydırak"]');
  assert.match(await page.textContent('.al-eksik'), /3 ⭐ daha biriktir/);
  assert.equal(await page.$('.al-evet'), null);
  await page.click('.al-pencere button:has-text("Tamam")');
  const s = await getState(page);
  assert.equal(s.seeds, 5);
  assert.deepEqual(s.oyun, []);
  assert.deepEqual(page.errors, []);
  await page.context().close();
});

test('yeri değiştirmek ve çevirmek ücretsiz; dolu yere taşıyınca iki eşya yer değiştirir', async () => {
  const page = await openGarden({
    seeds: 3,
    oyun: [
      { id: 'kaydirak', yer: 0, yon: 0 },
      { id: 'salincak', yer: 1, yon: 0 },
    ],
  });
  await page.click('.shop-item[aria-label="Kaydırak"]'); // alınmış: pencere açılmaz, seçilir
  assert.equal(await page.$('.al-pencere'), null);
  await page.click('.oyun-araclar button:has-text("Yerini değiştir")');
  await page.waitForTimeout(300);
  assert.deepEqual(await parlayan(page), [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11], 'kendi yeri dışında bütün yerler (dolu olanlar da) parlar');
  const p = await nokta(page, 'ped', 1);
  await page.mouse.click(p.x, p.y);
  let s = await waitState(page, (s) => s.oyun.find((o) => o.id === 'kaydirak').yer === 1, 'kaydırak taşındı');
  assert.equal(s.oyun.find((o) => o.id === 'salincak').yer, 0, 'salıncak kaydırağın eski yerine geçmeli');
  // çevir
  const ry0 = await page.$eval('.g3d', (e) => e.world.oyunlar.get('kaydirak').hedefRy);
  await page.click('.oyun-araclar button[aria-label="Çevir"]');
  s = await waitState(page, (s) => s.oyun.find((o) => o.id === 'kaydirak').yon === 1, 'kaydırak çevrildi');
  await page.waitForTimeout(300);
  const ry1 = await page.$eval('.g3d', (e) => e.world.oyunlar.get('kaydirak').hedefRy);
  assert.ok(Math.abs(ry1 - ry0 - Math.PI / 2) < 1e-6, `90° dönmeli: ${ry0} → ${ry1}`);
  assert.equal(s.seeds, 3, 'taşımak ve çevirmek yıldız harcatmaz');
  assert.equal(s.oyun.length, 2, 'hiçbir eşya kaybolmaz');
  assert.deepEqual(page.errors, []);
  await page.context().close();
});

test('yerine konmamış eşya sonra konur; dolu yere konamaz', async () => {
  const page = await openGarden({ seeds: 0, oyun: [{ id: 'trambolin', yer: 3, yon: 0 }, { id: 'salincak', yer: -1, yon: 0 }] });
  assert.match(await page.textContent('.shop-item[aria-label="Çift salıncak"]'), /koy/);
  await page.click('.shop-item[aria-label="Çift salıncak"]');
  await page.waitForTimeout(300);
  const p = await parlayan(page);
  assert.equal(p.length, 11);
  assert.ok(!p.includes(3), 'trambolinin yeri parlamamalı');
  // dolu yere (trambolinin üstüne) dokunmak bir şey yapmaz
  const t = await nokta(page, 'oyun', 0, 'trambolin');
  await page.mouse.click(t.x, t.y);
  await page.waitForTimeout(400);
  assert.equal((await getState(page)).oyun.find((o) => o.id === 'salincak').yer, -1);
  const q = await nokta(page, 'ped', 5);
  await page.mouse.click(q.x, q.y);
  const s = await waitState(page, (s) => s.oyun.find((o) => o.id === 'salincak').yer === 5, 'salıncak kondu');
  assert.equal(s.oyun.find((o) => o.id === 'trambolin').yer, 3);
  assert.deepEqual(page.errors, []);
  await page.context().close();
});

test('tahterevalliye dokununca Elif ile Yusuf birlikte biner', async () => {
  const page = await openGarden({ oyun: [{ id: 'tahterevalli', yer: 4, yon: 0 }] });
  await page.click('.g3d-nav button[aria-label="Oyun alanı"]');
  const p = await nokta(page, 'oyun', 0, 'tahterevalli');
  await page.mouse.click(p.x, p.y);
  await binmeyiBekle(page, 'tahterevalli', 2, 40, 'ikisi de tahterevalliye binmeli');
  assert.deepEqual(page.errors, []);
  await page.context().close();
});
