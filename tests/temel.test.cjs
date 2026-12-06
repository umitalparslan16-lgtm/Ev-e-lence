// Temel: ilk kurulum ve bütün ekranlar hatasız açılır; yeniden açınca ilerleme kaybolmaz.
const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const { setup, openApp, getState, waitState, start, goHome, openParent, done } = require('./yardimci.cjs');

let env;
before(async () => (env = await setup()));
after(async () => env.close());

test('ilk açılış: ad girilir, ana ekran gelir', async () => {
  const page = await openApp(env);
  await page.waitForSelector('.setup input');
  // Ad kutusu düz bir form alanı olmalı (bahçedeki "tarla" stiliyle karışmamalı; 6 Aralık 2026'da karışıyordu)
  assert.equal(await page.$eval('.setup .field', (e) => getComputedStyle(e).display), 'flex');
  await page.fill('.setup input', 'Deneme');
  await page.click('.setup .btn.primary');
  await page.waitForSelector('.splash');
  assert.match(await page.textContent('.splash h1'), /Deneme/);
  await start(page);
  const s = await getState(page);
  assert.equal(s.setupDone, true);
  assert.equal(s.childName, 'Deneme');
  assert.deepEqual(page.errors, []);
});

test('bütün ekranlar hatasız açılır ve ilerleme yeniden açınca korunur', async () => {
  const page = await openApp(env, {
    state: { v: 5, childName: 'Test', setupDone: true, recSynced: true, unlocked: 2, seeds: 4, gold: 1, totalStars: 4, prog: { 1: done } },
  });
  await start(page);

  // Durak ve üç bölüm
  await page.click('.stop >> nth=0');
  await page.waitForSelector('.section-tile.c1');
  await page.click('.section-tile.c1');
  await page.waitForSelector('.ayah');
  await page.click('.topbar button');
  await page.click('.section-tile.c2');
  await page.waitForSelector('.mic');
  await page.click('.topbar button');
  await page.click('.section-tile.c3');
  await page.waitForSelector('.game');
  // Oyunda bir seçeneğe dokun (doğru ya da yanlış, hata vermemeli)
  await page.locator('.game button:not([aria-label])').first().click();
  await page.waitForTimeout(400);
  await goHome(page);

  // Bahçe
  await page.click('.home-tile.garden');
  await page.waitForSelector('.g3d-canvas, .plot', { timeout: 20000 });
  await goHome(page);

  // Ebeveyn köşesinin bütün sekmeleri
  await openParent(page);
  for (let i = 0; i < 4; i++) {
    await page.click(`.tab >> nth=${i}`);
    await page.waitForTimeout(200);
  }
  await goHome(page);

  // Yeniden açınca durum aynı
  await page.reload();
  const s = await waitState(page, (s) => s.seeds === 4 && s.gold === 1 && s.prog[1].read, 'durum korunmalı');
  assert.equal(s.unlocked, 2);
  assert.deepEqual(page.errors, []);
});
