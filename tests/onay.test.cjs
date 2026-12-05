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
