// Deneme sayfası (deneme.html): yeni, resimli Hüdhüd (Canva çiziminden) şu anki 3B kuşla yan yana, akıcılık ölçerle.
// Oyundaki kuş, ebeveyn onaylayana kadar eski görünüşte kalmalı.
const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const { setup, openApp, start, openParent } = require('./yardimci.cjs');

let env;
before(async () => (env = await setup()));
after(async () => env.close());

const looks = (page) => page.$$eval('.hh3d, .hh2d', (els) => els.map((e) => e.dataset.look));
/** Resimli kuşların o an gösterdiği kareler. */
const frames = (page) => page.$$eval('.hh2d-b', (els) => els.map((e) => e.dataset.f));
const waitFrame = (page, re, label) =>
  page
    .waitForFunction((src) => [...document.querySelectorAll('.hh2d-b')].some((e) => new RegExp(src).test(e.dataset.f)), re.source, { timeout: 6000 })
    .catch(() => assert.fail(label));

test('deneme sayfası: eski ve yeni kuş çizilir, kareler yüklenir, konuşur, uçar', async () => {
  const page = await openApp(env, { sayfa: 'deneme.html' });
  await page.waitForSelector('.hh3d.live', { timeout: 20000 });
  assert.deepEqual(await looks(page), ['klasik', 'resim', 'resim']);

  // Bütün kareler yüklenmiş olmalı (kırık resim yok)
  await page.waitForFunction(() => [...document.querySelectorAll('.hh2d img')].every((i) => i.complete && i.naturalWidth > 0), null, { timeout: 10000 });
  // Telefon yorulmasın: karelerin toplam boyu küçük kalmalı
  const kb = await page.evaluate(() => {
    const seen = new Set();
    let n = 0;
    for (const e of performance.getEntriesByType('resource'))
      if (/\.webp$/.test(e.name) && !seen.has(e.name)) (seen.add(e.name), (n += e.encodedBodySize || e.transferSize || 0));
    return Math.round(n / 1024);
  });
  assert.ok(kb > 50 && kb < 400, `Hüdhüd kareleri ${kb} KB`);

  // Akıcılık ölçer bir sayı gösterir
  await page.waitForFunction(() => /^\d+$/.test(document.querySelector('.fps b')?.textContent ?? ''), null, { timeout: 5000 });

  // Uçarak gelme bitince duruş karesine döner
  await page.waitForFunction(() => [...document.querySelectorAll('.hh2d-b')].every((e) => /^(dur|kirp)$/.test(e.dataset.f)), null, { timeout: 6000 });

  // Konuş: gaga açılıp kapanır
  await page.click('.dn-row .btn >> nth=0');
  assert.match(await page.textContent('.dn-row .btn >> nth=0'), /Sustur/);
  await waitFrame(page, /^konus$/, 'konuşurken gaga açılmalı');
  assert.ok(await page.$('.hh2d-b.talk'));

  // Uç: kanat çırpar (iki uçuş karesi sırayla)
  await page.click('.dn-row .btn >> nth=1');
  assert.match(await page.textContent('.dn-row .btn >> nth=1'), /Kon/);
  await waitFrame(page, /^uc1$/, 'uçarken kanat yukarı');
  await waitFrame(page, /^uc2$/, 'uçarken kanat aşağı');

  // Kon + sus: yere iner, duruş karesine döner
  await page.click('.dn-row .btn >> nth=1');
  await page.click('.dn-row .btn >> nth=0');
  await page.waitForFunction(() => [...document.querySelectorAll('.hh2d-b')].every((e) => /^(dur|kirp)$/.test(e.dataset.f)), null, { timeout: 6000 });
  assert.equal(await page.$('.hh2d-b.talk'), null);

  // Kuşa dokununca havalanıp geri konar; hata olmamalı
  await page.click('.dn-big .hh2d', { force: true });
  await waitFrame(page, /^uc[12]$/, 'dokununca havalanmalı');
  await page.waitForFunction(() => document.querySelectorAll('.hh2d-b')[1].dataset.f.match(/^(dur|kirp)$/), null, { timeout: 6000 });
  assert.ok((await frames(page)).length === 2);
  assert.deepEqual(page.errors, []);
});

test('oyundaki Hüdhüd eski görünüşte kalır; deneme sayfası Ebeveyn köşesinden açılır', async () => {
  const page = await openApp(env, { state: { v: 5, childName: 'Test', setupDone: true, recSynced: true } });
  await start(page);
  await page.waitForSelector('.hh3d');
  const inGame = await looks(page);
  assert.ok(inGame.length > 0);
  assert.ok(inGame.every((l) => l === 'klasik'), `oyunda yeni görünüş olmamalı: ${inGame}`);

  await openParent(page);
  await page.click('.tab >> nth=3');
  await Promise.all([page.waitForURL(/deneme\.html$/), page.click('.deneme-link')]);
  await page.waitForSelector('.hh2d img');
  await page.waitForSelector('.hh3d.live', { timeout: 20000 });
  // Geri dönüş bağlantısı uygulamaya götürür
  await Promise.all([page.waitForURL((u) => !/deneme/.test(u.pathname)), page.click('.deneme .topbar a')]);
  await page.waitForSelector('.stop, .splash');
  assert.deepEqual(page.errors, []);
});

// Telefon bütün dosyaları saklar (service worker). Yeni sürüm yayınlanınca her sayfa bunu fark edip kendini bir kez
// yenilemeli; yoksa telefon eski sayfayı göstermeye devam eder (6 Aralık 2026: deneme sayfası eski hâlinde takılı kaldı).
for (const [ad, sayfa, hazir] of [
  ['uygulama', '', '.setup input'],
  ['deneme sayfası', 'deneme.html', '.hh2d img'],
]) {
  test(`yeni sürüm yayınlanınca ${ad} kendini yeniler`, async () => {
    delete env.degistir['/sw.js'];
    const page = await openApp(env, { sayfa, sw: true });
    await page.waitForFunction(() => !!navigator.serviceWorker.controller, null, { timeout: 20000 });
    await page.addInitScript(() => (sessionStorage.acilis = String(+(sessionStorage.acilis || 0) + 1)));
    // Yeni sürüm yayınlandı (sw.js değişti); telefon sayfayı yine önbellekteki eski hâliyle açar
    const ek = Buffer.from(`\n// yeni sürüm ${Date.now()}\n`);
    env.degistir['/sw.js'] = (b) => Buffer.concat([b, ek]);
    await page.reload();
    const acilis = () => page.evaluate(() => +(sessionStorage.acilis || 0)).catch(() => 0);
    const until = Date.now() + 20000;
    while ((await acilis()) < 2 && Date.now() < until) await page.waitForTimeout(200);
    assert.equal(await acilis(), 2, 'yeni sürüm gelince sayfa bir kez kendiliğinden yenilenmeli');
    await page.waitForSelector(hazir);
    // Bir kez yenilenir, döngüye girmez
    await page.waitForTimeout(1500);
    assert.equal(await acilis(), 2);
    assert.deepEqual(page.errors, []);
    delete env.degistir['/sw.js'];
    await page.context().close();
  });
}
