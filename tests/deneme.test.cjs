// Deneme sayfası (deneme.html): yeni Hüdhüd görünüşü şu ankiyle yan yana, akıcılık ölçerle.
// Oyundaki kuş, ebeveyn onaylayana kadar eski görünüşte kalmalı.
const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const { setup, openApp, start, openParent } = require('./yardimci.cjs');

let env;
before(async () => (env = await setup()));
after(async () => env.close());

const looks = (page) => page.$$eval('.hh3d', (els) => els.map((e) => `${e.dataset.look}:${e.className.includes('live') ? 'live' : 'svg'}`));

test('deneme sayfası: eski ve yeni kuş 3B çizilir, ölçer çalışır, düğmeler çalışır', async () => {
  const page = await openApp(env, { sayfa: 'deneme.html' });
  await page.waitForFunction(() => document.querySelectorAll('.hh3d.live').length === 3, null, { timeout: 20000 });
  assert.deepEqual(await looks(page), ['klasik:live', 'film:live', 'film:live']);

  // Akıcılık ölçer bir sayı gösterir
  await page.waitForFunction(() => /^\d+$/.test(document.querySelector('.fps b')?.textContent ?? ''), null, { timeout: 5000 });

  // Çizim yükü: yeni kuş eskisinden çok daha ağır olmamalı (telefon kasmasın)
  await page.waitForFunction(() => window.__tris, null, { timeout: 10000 });
  const tris = await page.evaluate(() => window.__tris);
  assert.ok(tris.klasik > 1000 && tris.film > 1000, `üçgen sayısı: ${JSON.stringify(tris)}`);
  assert.ok(tris.film <= tris.klasik * 1.25, `yeni kuş çok ağır: ${JSON.stringify(tris)}`);

  // Konuş / Uç
  await page.click('.dn-row .btn >> nth=0');
  assert.match(await page.textContent('.dn-row .btn >> nth=0'), /Sustur/);
  await page.click('.dn-row .btn >> nth=1');
  assert.match(await page.textContent('.dn-row .btn >> nth=1'), /Kon/);
  await page.waitForTimeout(1500);
  await page.click('.dn-row .btn >> nth=0');
  await page.click('.dn-row .btn >> nth=1');
  assert.match(await page.textContent('.dn-row .btn >> nth=0'), /Konuş/);
  // Kuşa dokunmak hata vermemeli
  await page.click('.dn-big .hh3d', { force: true });
  await page.waitForTimeout(800);
  assert.deepEqual(page.errors, []);
});

test('oyundaki Hüdhüd eski görünüşte kalır; deneme sayfası Ebeveyn köşesinden açılır', async () => {
  const page = await openApp(env, { state: { v: 5, childName: 'Test', setupDone: true, recSynced: true } });
  await start(page);
  await page.waitForSelector('.hh3d');
  const inGame = await looks(page);
  assert.ok(inGame.length > 0);
  assert.ok(inGame.every((l) => l.startsWith('klasik:')), `oyunda yeni görünüş olmamalı: ${inGame}`);

  await openParent(page);
  await page.click('.tab >> nth=3');
  await Promise.all([page.waitForURL(/deneme\.html$/), page.click('.deneme-link')]);
  await page.waitForFunction(() => document.querySelectorAll('.hh3d.live').length === 3, null, { timeout: 20000 });
  // Geri dönüş bağlantısı uygulamaya götürür
  await Promise.all([page.waitForURL((u) => !/deneme/.test(u.pathname)), page.click('.deneme .topbar a')]);
  await page.waitForSelector('.stop, .splash');
  assert.deepEqual(page.errors, []);
});
