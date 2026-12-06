// Hüdhüd'ün kuş sesi (3 kısa ötüş): gelince, dokununca ve kutlamadan inince öter; Hüdhüd konuşurken ve kayıt
// sırasında asla ötmez; Ayarlar'dan kapatılabilir. Kullanıcı 6 Aralık 2026'da sesi seçti (1. örnek, "doğal").
const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const { setup, openApp, start } = require('./yardimci.cjs');

let env;
before(async () => (env = await setup()));
after(async () => env.close());

/** Çalınan her sesi kaydeder. __sesBitmesin açıkken Hüdhüd'ün konuşması hiç bitmez (uzun cümle gibi). */
function casus() {
  window.__calan = [];
  window.__sesBitmesin = false;
  const play = HTMLMediaElement.prototype.play;
  HTMLMediaElement.prototype.play = function () {
    window.__calan.push(this.currentSrc || this.src);
    if (window.__sesBitmesin && /\/voice\//.test(this.src)) return Promise.resolve();
    return play.call(this);
  };
}
const calan = (page) => page.evaluate(() => window.__calan);
const otusSay = async (page) => (await calan(page)).filter((s) => /hudhud-otus/.test(s)).length;
const bekle = (page, fn, arg, label, timeout = 6000) => page.waitForFunction(fn, arg, { timeout }).catch(() => assert.fail(label));
/** Ekrandaki bütün kuşlar yere konmuş, durgun (dokunulunca havalanabilir; konarken ötüş bitmiş olsun). */
const kondu = (page, sel) =>
  bekle(page, () => [...document.querySelectorAll('.hh2d-b')].every((e) => /^(dur|kirp|konus)$/.test(e.dataset.f)), null, `${sel} konmalı`);
/** Kuşa parmakla dokunma (yalnız kuş; düğmenin tıklaması olmadan). */
const dokun = (page, sel) => page.dispatchEvent(`${sel} .hh2d`, 'pointerdown');
const ucar = (page, sel) => bekle(page, (sel) => /^uc[12]$/.test(document.querySelector(`${sel} .hh2d-b`).dataset.f), sel, `${sel} dokununca havalanmalı`);
const ARA = 1700; // ötüşler arası en az 1.5 sn

test('kuşa dokununca ve inince öter; ses dosyası küçük; ayar kapalıysa hiç ötmez', async () => {
  const page = await openApp(env, { sayfa: 'deneme.html', init: casus });
  await page.waitForSelector('.dn-big .hh2d img');
  await kondu(page, '.dn-big');
  await page.waitForTimeout(ARA);

  // Dokununca öter
  let n = await otusSay(page);
  await page.click('.dn-big .hh2d', { force: true });
  await bekle(page, (n) => window.__calan.filter((s) => /hudhud-otus/.test(s)).length === n + 1, n, 'dokununca ötmeli');

  // Dosya küçük ve gerçekten yükleniyor
  const src = (await calan(page)).find((s) => /hudhud-otus/.test(s));
  const boy = await page.evaluate(async (u) => (await (await fetch(u)).arrayBuffer()).byteLength, src);
  assert.ok(boy > 1000 && boy < 15000, `ötüş dosyası ${boy} bayt`);

  // Uçup konunca (kutlamadaki gibi) öter
  await page.waitForTimeout(ARA);
  await page.click('.dn-row .btn >> nth=1'); // Uç
  await page.waitForTimeout(700);
  n = await otusSay(page);
  await page.click('.dn-row .btn >> nth=1'); // Kon
  await bekle(page, (n) => window.__calan.filter((s) => /hudhud-otus/.test(s)).length === n + 1, n, 'inince ötmeli');
  assert.deepEqual(page.errors, []);
  await page.context().close();

  // Ebeveyn kuş sesini kapattıysa: ne gelişte ne dokununca öter
  const kapali = await openApp(env, {
    sayfa: 'deneme.html',
    init: casus,
    state: { v: 5, childName: 'Test', setupDone: true, recSynced: true, settings: { kusSesi: false } },
  });
  await kapali.waitForSelector('.dn-big .hh2d img');
  await kondu(kapali, '.dn-big');
  await kapali.waitForTimeout(ARA);
  await kapali.click('.dn-big .hh2d', { force: true });
  await ucar(kapali, '.dn-big');
  await kapali.waitForTimeout(1200);
  assert.equal(await otusSay(kapali), 0, 'ayar kapalıyken ötmemeli');
  await kapali.context().close();
});

test('Hüdhüd konuşurken ve kayıt sırasında ötmez; rehber kuşa dokununca önce öter, sonra konuşur', async () => {
  const page = await openApp(env, {
    init: casus,
    state: {
      v: 5,
      childName: 'Test',
      setupDone: true,
      recSynced: true,
      prog: { 1: { listen: true, read: false, play: false, heard: [] } },
    },
  });
  await page.waitForSelector('.splash .hh2d img');
  await page.evaluate(() => (window.__sesBitmesin = true));
  await start(page);

  // Konuşurken: kuşa dokununca havalanır ama ötmez. (Açılış selamında gaganın oynaması da burada denenir:
  // ana ekran, açılıştan geçerken başlayan konuşmayı eskiden kaçırıyordu.)
  await bekle(page, () => !!document.querySelector('.guide .hh2d-b.talk'), null, 'Hüdhüd konuşmalı', 10000);
  await page.waitForTimeout(ARA);
  await kondu(page, '.guide');
  let n = await otusSay(page);
  await dokun(page, '.guide');
  await ucar(page, '.guide');
  await page.waitForTimeout(1000);
  assert.ok(await page.$('.guide .hh2d-b.talk'), 'hâlâ konuşuyor olmalı');
  assert.equal(await otusSay(page), n, 'konuşurken ötmemeli');

  // Oku ekranı: cümle bitince rehber kuşa dokununca önce öter, sonra cümlesini tekrar söyler
  await page.evaluate(() => (window.__sesBitmesin = false));
  await page.click('.stop.current');
  await page.click('.section-tile.c2');
  await page.waitForSelector('.mic');
  await bekle(page, () => !document.querySelector('.guide .hh2d-b.talk'), null, 'cümle bitmeli', 10000);
  await kondu(page, '.guide');
  await page.waitForTimeout(ARA);
  const once = (await calan(page)).length;
  await page.click('.guide-bird');
  await bekle(
    page,
    (i) => {
      const yeni = window.__calan.slice(i);
      const o = yeni.findIndex((s) => /hudhud-otus/.test(s));
      return o >= 0 && yeni.slice(o + 1).some((s) => /\/voice\//.test(s));
    },
    once,
    'önce ötmeli, sonra konuşmalı'
  );

  // Kayıt sırasında: kuşa dokununca havalanır ama ötmez
  await bekle(page, () => !document.querySelector('.guide .hh2d-b.talk'), null, 'cümle bitmeli', 10000);
  await page.click('.mic[aria-label="Kaydet"]');
  await page.waitForSelector('.mic.on');
  await kondu(page, '.guide');
  await page.waitForTimeout(ARA);
  n = await otusSay(page);
  await dokun(page, '.guide');
  await ucar(page, '.guide');
  await page.waitForTimeout(1000);
  assert.equal(await otusSay(page), n, 'kayıt sırasında ötmemeli');
  await page.click('.mic.on');
  await page.waitForSelector('.mic:not(.on)');
  assert.deepEqual(page.errors, []);
  await page.context().close();
});
