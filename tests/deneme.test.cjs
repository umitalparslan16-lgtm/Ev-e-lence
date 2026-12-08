// Resimli Hüdhüd (Canva çiziminden) ve deneme sayfası (deneme.html, akıcılık ölçerli).
// 6 Aralık 2026: ebeveyn resimli kuşu onayladı; oyundaki bütün kuşlar resimli, 3B Hüdhüd kaldırıldı.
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

test('deneme sayfası: resimli kuşlar çizilir, kareler yüklenir, konuşur, uçar', async () => {
  const page = await openApp(env, { sayfa: 'deneme.html' });
  await page.waitForSelector('.hh2d img');
  assert.deepEqual(await looks(page), ['resim', 'resim', 'resim']);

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
  await page.waitForFunction(() => document.querySelector('.dn-big .hh2d-b').dataset.f.match(/^(dur|kirp)$/), null, { timeout: 6000 });
  assert.equal((await frames(page)).length, 3);

  // Kendiliğinden küçük bir zıplamanın ortasında dokununca da havalanır (7 Aralık 2026: dokunuş yok sayılıyordu;
  // bulut yavaş çizdiği için zıplama uzun sürüyor, ses testi bu yüzden bir kez kırıldı)
  await page.$eval('.dn-big .hh2d', (e) => e.kus.hop());
  assert.equal(await page.$eval('.dn-big .hh2d', (e) => e.kus.busy), true, 'zıplıyor olmalı');
  await page.dispatchEvent('.dn-big .hh2d', 'pointerdown');
  await page
    .waitForFunction(() => /^uc[12]$/.test(document.querySelector('.dn-big .hh2d-b').dataset.f), null, { timeout: 6000 })
    .catch(() => assert.fail('zıplarken dokununca da havalanmalı'));
  await page.waitForFunction(() => document.querySelector('.dn-big .hh2d-b').dataset.f.match(/^(dur|kirp)$/), null, { timeout: 6000 });
  assert.equal(await page.$eval('.dn-big .hh2d', (e) => e.kus.busy), false, 'konunca yeniden dokunulabilmeli');
  assert.deepEqual(page.errors, []);
});

test('oyundaki Hüdhüd resimli kuştur (3B çizim yok); deneme sayfası Ebeveyn köşesinden açılır', async () => {
  const page = await openApp(env, { state: { v: 5, childName: 'Test', setupDone: true, recSynced: true } });
  await page.waitForSelector('.splash .hh2d img');
  await start(page);
  await page.waitForSelector('.stop-bird .hh2d');
  const inGame = await looks(page);
  assert.ok(inGame.length > 0);
  assert.ok(inGame.every((l) => l === 'resim'), `oyunda yalnız resimli kuş olmalı: ${inGame}`);
  // Telefon yorulmasın: ana ekranda hiç WebGL tuvali açılmaz (eski 3B kuş her ekranda bir tane açıyordu)
  assert.equal(await page.$$eval('canvas', (c) => c.length), 0);

  await openParent(page);
  await page.click('.tab:has-text("Hakkında")');
  await Promise.all([page.waitForURL(/deneme\.html$/), page.click('.deneme-link')]);
  await page.waitForSelector('.hh2d img');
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
