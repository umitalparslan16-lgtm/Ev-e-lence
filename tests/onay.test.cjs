// Ebeveyn onayı: ayetler onaylanınca altın yıldız verilir ve sonraki durak açılır.
const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const { setup, openApp, getState, waitState, start, goHome, recOne, openParent, done, fatiha } = require('./yardimci.cjs');

let env;
before(async () => (env = await setup()));
after(async () => env.close());

const waiting = {
  v: 5,
  childName: 'Test',
  setupDone: true,
  unlocked: 1,
  seeds: 5,
  totalStars: 5,
  recSynced: true,
  ayahStars: fatiha,
  readStars: { 1: 3 },
  prog: { 1: done },
};
const recs = fatiha.map((k) => `rec:${k}`);

test('bitmiş durak onay bekler; tekrar istenen ayet okununca ve hepsi onaylanınca yeni durak açılır', async () => {
  const page = await openApp(env, { state: waiting, recs });
  await start(page);
  assert.ok(await page.$('.stop-wait'), 'haritada "onay bekliyor" görünmeli');

  // Ebeveyn 3. ayet için tekrar ister, kalanları toplu onaylar
  await openParent(page);
  await page.waitForSelector('.rec-page.waiting');
  await page.click('.rec-page.waiting .rec-row >> nth=2 >> [aria-label="Tekrar okusun"]');
  await page.click('.rec-page.waiting .btn.gold >> nth=0');
  let s = await waitState(page, (s) => s.approved.length === 6, '6 ayet onaylı');
  assert.deepEqual(s.redo, ['1:3']);
  assert.equal(s.gold, 6);
  assert.equal(s.unlocked, 1, 'bir ayet eksikken durak açılmamalı');

  // Çocuk o ayeti yeniden okur (ana ekrandaki görev doğrudan okumaya götürür)
  await goHome(page);
  await page.click('.home-tile.task');
  await page.waitForSelector('.dot.cur.redo');
  await recOne(page);
  await waitState(page, (s) => s.redo.length === 0, 'tekrar işareti kalkmalı');

  // Ebeveyn son ayeti onaylar: 2. durak açılır
  await goHome(page);
  await openParent(page);
  await page.click('.rec-page.waiting .btn.gold >> nth=0');
  await page.waitForSelector('.unlock-toast');
  s = await waitState(page, (s) => s.unlocked === 2, 'unlocked 2');
  assert.equal(s.gold, 7);
  assert.equal(s.news, 2);

  // Ana ekranda müjde bir kez gösterilir
  await page.reload();
  await start(page).catch(() => {});
  await page.waitForSelector('.overlay .celebrate');
  await page.click('.overlay .btn.primary');
  await waitState(page, (s) => s.news === 0, 'müjde gösterildi');
  assert.match(await page.getAttribute('.stop >> nth=1', 'class'), /current/);
  assert.deepEqual(page.errors, []);
});

test('onay şartı kapalıyken üç görev bitince sonraki durak hemen açılır', async () => {
  const page = await openApp(env, {
    state: { ...waiting, settings: { needApproval: false } },
    recs,
  });
  const s = await waitState(page, (s) => s.v === 5, 'yüklendi');
  await start(page);
  assert.match(await page.getAttribute('.stop >> nth=1', 'class'), /current/);
  assert.equal(s.settings.needApproval, false);
  assert.equal((await getState(page)).gold, 0);
});

test('yeni sürümle gelen duraklar: 10. durak bitip onaylandıysa 11. durak açılır, müjdelenir; yeni durağın üç bölümü açılır', async () => {
  // 8 Aralık 2026: Bakara 25-37 (mushaf 5-6. sayfa) 8 yeni durak olarak eklendi. 10 durağı bitirmiş çocuk, yeni sürüm
  // açılınca 11. durağı kutlamayla bulmalı.
  const bakara = Array.from({ length: 24 }, (_, i) => `2:${i + 1}`);
  const hepsi = [...fatiha, ...bakara];
  const prog = Object.fromEntries(Array.from({ length: 10 }, (_, i) => [i + 1, done]));
  const page = await openApp(env, {
    state: {
      v: 5,
      childName: 'Test',
      setupDone: true,
      recSynced: true,
      unlocked: 10,
      seeds: 30,
      totalStars: 30,
      gold: 31,
      ayahStars: hepsi,
      approved: hepsi,
      prog,
    },
  });
  await start(page).catch(() => {});
  await page.waitForSelector('.overlay .celebrate'); // "Müjde … Yeni durak açıldı!"
  const s = await getState(page);
  assert.equal(s.unlocked, 11, '11. durak açıldı');
  assert.equal(s.totalStars, 30, 'yıldızlar değişmez');
  assert.equal(s.gold, 31, 'altın yıldızlar değişmez');
  await page.click('.overlay .btn.primary');
  await page.waitForSelector('.overlay .celebrate', { state: 'detached' });

  // Harita: 18 durak (+2 "yakında"); 11. durak açık ve şimdiki, 12. kilitli; 5. ve 6. sayfa levhaları
  assert.equal(await page.$$eval('.stop:not(.soon)', (l) => l.length), 18);
  assert.ok(await page.$('.stop.open.current[aria-label="11. durak Bakara 25"]'), '11. durak şimdiki');
  assert.ok(await page.$('.stop.locked[aria-label="12. durak Bakara 26"]'), '12. durak kilitli');
  const levhalar = await page.$$eval('.page-sign', (l) => l.map((e) => e.textContent.trim()));
  assert.ok(levhalar.some((t) => t.startsWith('📖 Sayfa 5')) && levhalar.some((t) => t.startsWith('📖 Sayfa 6')), levhalar.join(','));

  // Yeni durağın Dinle, Oku, Oyna bölümleri hatasız açılır; Bakara 25 tek ayet, 34 kelime
  await page.click('.stop.current');
  await page.waitForSelector('.section-tile.c1');
  await page.click('.section-tile.c1');
  await page.waitForSelector('.ayah');
  assert.deepEqual(await page.$$eval('.ayah', (l) => l.map((e) => e.dataset.key)), ['2:25']);
  assert.equal(await page.$$eval('.ayah .w', (l) => l.length), 34, 'Bakara 25: 34 kelime');
  await page.click('.topbar button');
  await page.click('.section-tile.c2');
  await page.waitForSelector('.mic');
  await page.click('.topbar button');
  await page.click('.section-tile.c3');
  await page.waitForSelector('.game');
  await page.locator('.game button:not([aria-label])').first().click();
  await page.waitForTimeout(400);
  assert.deepEqual(page.errors, []);
});
