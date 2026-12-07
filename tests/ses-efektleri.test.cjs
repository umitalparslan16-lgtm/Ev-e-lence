// Ses efektleri (6 Aralık 2026, kullanıcının isteği): Hüdhüd'ün ötüşü (gelince, dokununca), kanat pırpırı,
// kutlamada neşeli seri (Hüdhüd sevinir, sonra konuşur), bahçede kedi miyavlaması, hediyeye sevinen kedi, sulama,
// gölete sıçrama; oyun alanında kaydırak, trambolin, top havuzu (yalnız ekranda görünürken). Hüdhüd konuşurken ve kayıt sırasında Hüdhüd'ün sesleri asla çalmaz; hepsi tek ayarla kapanır.
// Kuşa dokununca yalnız öter, balondaki yazıya dokununca o yazıyı söyler.
const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { SITE, setup, openApp, start, bahceNokta } = require('./yardimci.cjs');
const LINES = require('../data/hudhud-lines.json');

let env;
before(async () => (env = await setup()));
after(async () => env.close());

/** Çalınan her sesi kaydeder. __sesBitmesin açıkken Hüdhüd'ün konuşması hiç bitmez (uzun cümle gibi).
 * Hüdhüd'ün konuşmaya başladığı an da 'balon:<yazı>' olarak aynı listeye girer (bu makinedeki hazır ses dosyaları
 * eski olabilir; balon her yerde aynı anda, konuşma başlarken değişir). */
function casus() {
  window.__calan = [];
  window.__sesBitmesin = false;
  addEventListener('DOMContentLoaded', () =>
    new MutationObserver(() => {
      const t = document.querySelector('.guide .bubble')?.textContent ?? '';
      if (t && t !== window.__balon) window.__calan.push('balon:' + (window.__balon = t));
    }).observe(document.documentElement, { subtree: true, childList: true, characterData: true })
  );
  const play = HTMLMediaElement.prototype.play;
  HTMLMediaElement.prototype.play = function () {
    window.__calan.push(this.currentSrc || this.src);
    if (window.__sesBitmesin && /\/voice\//.test(this.src)) return Promise.resolve();
    return play.call(this);
  };
}
const calan = (page) => page.evaluate(() => window.__calan);
const otusSay = async (page) => (await calan(page)).filter((s) => /hudhud-otus/.test(s)).length;
/** Çalan seslerin kısa adları (ör. ['hudhud-otus', 'kanat', 'voice/kedi']). */
const adlar = async (page, i = 0) =>
  (await calan(page))
    .slice(i)
    .map((s) => (s.startsWith('balon:') ? s : (/\/voice\//.test(s) ? 'voice/' : '') + s.split('/').pop().replace(/(-[\w-]{8})?\.mp3$/, '')));
/** Hüdhüd'ün bu cümleyi söylemeye başladığı an (balon). */
const cumle = (id) => 'balon:' + LINES[id].replace(/\{ad\}/g, 'Test');
const caldi = (page, re, i, label, timeout = 6000) =>
  bekle(page, ([src, i]) => window.__calan.slice(i).some((s) => new RegExp(src).test(s)), [re.source, i], label, timeout);
const bekle = (page, fn, arg, label, timeout = 6000) => page.waitForFunction(fn, arg, { timeout }).catch(() => assert.fail(label));
/** Ekrandaki bütün kuşlar yere konmuş, durgun (dokunulunca havalanabilir; konarken ötüş bitmiş olsun). */
const kondu = (page, sel) =>
  bekle(page, () => [...document.querySelectorAll('.hh2d-b')].every((e) => /^(dur|kirp|konus)$/.test(e.dataset.f)), null, `${sel} konmalı`);
/** Kuşa parmakla dokunma (yalnız kuş; düğmenin tıklaması olmadan). */
const dokun = (page, sel) => page.dispatchEvent(`${sel} .hh2d`, 'pointerdown');
const ucar = (page, sel) => bekle(page, (sel) => /^uc[12]$/.test(document.querySelector(`${sel} .hh2d-b`).dataset.f), sel, `${sel} dokununca havalanmalı`);
const ARA = 1700; // ötüşler arası en az 1.5 sn

test('efekt dosyaları küçük; kuşa dokununca öter ve kanadı pırpırlanır; ayar kapalıysa hiç ses yok', async () => {
  // Telefon her güncellemede indirir: dosyalar küçük kalsın
  const dir = path.join(SITE, 'assets'); // bulutta derlenmiş dosyalar SITE_DIR'de
  const boy = {};
  for (const ad of ['hudhud-otus', 'hudhud-neseli', 'kanat', 'miyav', 'mirr', 'su', 'sicrama', 'kay', 'boing', 'toplar']) {
    const f = fs.readdirSync(dir).find((x) => x.startsWith(ad + '-') && x.endsWith('.mp3'));
    assert.ok(f, `${ad}.mp3 derlemede olmalı`);
    boy[ad] = fs.statSync(path.join(dir, f)).size;
    assert.ok(boy[ad] > 1500 && boy[ad] < 40000, `${ad}: ${boy[ad]} bayt`);
  }
  const top = Object.values(boy).reduce((a, b) => a + b, 0);
  assert.ok(top < 120000, `efektler toplam ${top} bayt`);

  const page = await openApp(env, { sayfa: 'deneme.html', init: casus });
  await page.waitForSelector('.dn-big .hh2d img');
  await kondu(page, '.dn-big');
  await page.waitForTimeout(ARA);

  // Dokununca öter; havalanan kuşun kanadı da pırpırlanır
  const i = (await calan(page)).length;
  await page.click('.dn-big .hh2d', { force: true });
  await caldi(page, /hudhud-otus/, i, 'dokununca ötmeli');
  await caldi(page, /\/kanat-/, i, 'havalanınca kanat sesi gelmeli');
  const src = (await calan(page)).find((s) => /hudhud-otus/.test(s));
  assert.ok((await page.evaluate(async (u) => (await fetch(u)).status, src)) === 200);
  assert.deepEqual(page.errors, []);
  await page.context().close();

  // Ebeveyn ses efektlerini kapattıysa: ne gelişte ne dokununca ses var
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
  assert.deepEqual(await adlar(kapali), [], 'ayar kapalıyken hiç efekt çalmamalı');
  await kapali.context().close();
});

test('Hüdhüd konuşurken ve kayıt sırasında ötmez; kuşa dokununca yalnız öter, yazıya dokununca yazıyı söyler', async () => {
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

  // Oku ekranı: cümle bitince rehber kuşa dokununca yalnız öter, cümle söylemez
  await page.evaluate(() => (window.__sesBitmesin = false));
  await page.click('.stop.current');
  await page.click('.section-tile.c2');
  await page.waitForSelector('.mic');
  await bekle(page, () => !document.querySelector('.guide .hh2d-b.talk'), null, 'cümle bitmeli', 10000);
  await kondu(page, '.guide');
  await page.waitForTimeout(ARA);
  let once = (await calan(page)).length;
  await page.click('.guide-bird');
  await bekle(page, (i) => window.__calan.slice(i).some((s) => /hudhud-otus/.test(s)), once, 'kuşa dokununca ötmeli');
  await page.waitForTimeout(1200);
  assert.deepEqual((await calan(page)).slice(once).filter((s) => /\/voice\//.test(s)), [], 'kuşa dokununca konuşmamalı');

  // Kayıt sırasında: kuşa dokununca havalanır ama ötmez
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

  // Kayıttan sonra Hüdhüd başka bir cümle söyler; balona dokununca balonda yazan o cümle yeniden söylenir
  const okuBasla = LINES.okuBasla;
  await bekle(page, (t) => (document.querySelector('.guide .bubble')?.textContent ?? t) !== t, okuBasla, 'balon değişmeli', 10000);
  await bekle(page, () => !document.querySelector('.guide .hh2d-b.talk'), null, 'cümle bitmeli', 10000);
  const yazi = await page.textContent('.guide .bubble');
  const id = Object.keys(LINES).find((k) => LINES[k].replace(/\{ad\}/g, 'Test') === yazi);
  assert.ok(id, `balondaki yazı bir cümle olmalı: ${yazi}`);
  once = (await calan(page)).length;
  await page.click('.guide .bubble');
  await bekle(
    page,
    ([i, id]) => window.__calan.slice(i).some((s) => new RegExp(`/voice/${id}(-noname)?\\.mp3$`).test(s)),
    [once, id],
    `yazıya dokununca "${id}" söylenmeli`
  );
  assert.deepEqual(page.errors, []);
  await page.context().close();
});

// Onayla yeni durak açıldı: ana ekranda kutlama. Hüdhüd havalanır, kanat pırpırıyla neşeli seri öter, sonra konuşur.
for (const acik of [true, false]) {
  test(`kutlamada Hüdhüd sevinir, sonra konuşur${acik ? '' : ' (ayar kapalı: sevinç sesi yok, konuşma var)'}`, async () => {
    const page = await openApp(env, {
      init: casus,
      state: {
        v: 5,
        childName: 'Test',
        setupDone: true,
        recSynced: true,
        unlocked: 2,
        news: 2,
        prog: { 1: { listen: true, read: true, play: true, heard: [] } },
        settings: { kusSesi: acik },
      },
    });
    await page.waitForSelector('.splash .hh2d img');
    const i = (await calan(page)).length;
    await start(page);
    await page.waitForSelector('.overlay .celebrate');
    // hemen havalanır (konuşmadan önce de)
    await bekle(page, () => /^uc[12]$/.test(document.querySelector('.celebrate .hh2d-b').dataset.f), null, 'kutlamada havalanmalı');
    await bekle(page, ([y, i]) => window.__calan.slice(i).includes(y), [cumle('acildi'), i], 'kutlama cümlesi söylenmeli', 10000);
    const sira = await adlar(page, i);
    const ses = sira.indexOf(cumle('acildi'));
    if (acik) {
      assert.ok(sira.indexOf('hudhud-neseli') >= 0 && sira.indexOf('hudhud-neseli') < ses, `önce neşeli seri: ${sira}`);
      assert.ok(sira.indexOf('kanat') >= 0 && sira.indexOf('kanat') < ses, `önce kanat: ${sira}`);
    } else {
      assert.ok(!sira.some((s) => /neseli|kanat|otus/.test(s)), `ayar kapalı: ${sira}`);
    }
    assert.deepEqual(page.errors, []);
    await page.context().close();
  });
}

test('bahçe sesleri: kedi miyavlar, hediyeye sevinir, gölete sıçrar, sulamada su sesi', async () => {
  const page = await openApp(env, {
    init: casus,
    state: { v: 5, childName: 'Test', setupDone: true, recSynced: true, seeds: 4, gold: 2, totalStars: 4, garden: [], toys: [] },
  });
  await start(page);
  await page.click('.home-tile.garden');
  await page.waitForSelector('.g3d-canvas', { timeout: 20000 });
  await page.waitForTimeout(2000);
  const yer = (ne) => page.$eval('.g3d', (e, ne) => e.world.screenOf(ne), ne);

  /** Bahçedeki düğmeyle kamerayı oraya götürür (çocuğun yaptığı gibi), sonra oraya dokunur. */
  // Kamera yavaş makinede (bulut) geç varır: bahceNokta kamera durup hedef gerçekten görünene kadar bekler.
  const git = async (dugme, ne, slot) => {
    await page.click(`.g3d-nav button[aria-label="${dugme}"]`);
    const hedef = ne === 'plot' ? { type: 'plot', slot } : { type: ne };
    const p = await bahceNokta(page, ne, { slot, hedef });
    await page.mouse.click(p.x, p.y);
  };

  // Kediye dokun: önce miyavlar, sonra Hüdhüd konuşur
  let i = (await calan(page)).length;
  await git('Kedicik', 'cat');
  await bekle(page, ([y, i]) => window.__calan.slice(i).includes(y), [cumle('kedi'), i], 'kediden sonra Hüdhüd konuşmalı');
  let sira = await adlar(page, i);
  assert.ok(sira.indexOf('miyav') >= 0 && sira.indexOf('miyav') < sira.indexOf(cumle('kedi')), `önce miyav: ${sira}`);

  // Hediye: kedi sevinir (mrrp), sonra Hüdhüd konuşur
  i = (await calan(page)).length;
  await page.click('.dk-sekme:has-text("Kedicik")');
  await page.click('.shop-item.gold[aria-label="Yün yumağı"]');
  await page.click('.al-evet'); // satın alma penceresi
  await bekle(page, ([y, i]) => window.__calan.slice(i).includes(y), [cumle('oyuncak'), i], 'hediyeden sonra Hüdhüd konuşmalı');
  sira = await adlar(page, i);
  assert.ok(sira.indexOf('mirr') >= 0 && sira.indexOf('mirr') < sira.indexOf(cumle('oyuncak')), `önce mırr: ${sira}`);

  // Gölete dokun: sıçrama
  i = (await calan(page)).length;
  await git('Gölet', 'pond');
  await caldi(page, /\/sicrama-/, i, 'gölete dokununca sıçrama sesi gelmeli');

  // Çiçek ek: çocuk gelip sularken su sesi
  i = (await calan(page)).length;
  await page.click('.dk-sekme:has-text("Tohum")');
  await page.click('.shop-item >> nth=0');
  await git('Tarla', 'plot', 0);
  await bekle(page, () => JSON.parse(localStorage.getItem('hudhud-v1')).garden.length === 1, null, 'çiçek ekilmeli');
  // Çocuk bahçenin öbür ucundaysa sulamaya gelmesi sürer. Bulut yavaş çizdiği için oyunun saati de yavaş akar
  // (karede en çok 0.05 sn): bekleme oyunun kendi saatiyle ölçülür, en çok 25 oyun saniyesi.
  const t0 = await page.$eval('.g3d', (e) => e.world.time);
  await page.waitForFunction(
    ([i, t0]) => window.__calan.slice(i).some((s) => /\/su-/.test(s)) || document.querySelector('.g3d').world.time - t0 > 25,
    [i, t0],
    { timeout: 120000 }
  );
  await caldi(page, /\/su-/, i, 'sulamada su sesi gelmeli (25 oyun saniyesi içinde)', 500);
  assert.deepEqual(page.errors, []);
  await page.context().close();
});

test('oyun alanı sesleri: kaydırakta kayma, trambolinde zıplama, top havuzunda toplar; ekranda görünmüyorsa sessiz', async () => {
  const page = await openApp(env, {
    init: casus,
    state: {
      v: 5, childName: 'Test', setupDone: true, recSynced: true, seeds: 0, garden: [], toys: [],
      oyun: [{ id: 'trambolin', yer: 4, yon: 0 }, { id: 'kaydirak', yer: 0, yon: 0 }, { id: 'tophavuzu', yer: 8, yon: 0 }],
    },
  });
  await start(page);
  await page.click('.home-tile.garden');
  await page.waitForSelector('.g3d-canvas', { timeout: 20000 });
  await page.waitForTimeout(1500);
  await page.click('.dk-sekme:has-text("Oyun")');
  // çocuklar oyun alanının kapısından girmiş olsun (bahçenin öbür ucundan yürümek bu testin konusu değil)
  await page.$eval('.g3d', (e) => e.world.kids.forEach((k, i) => k.group.position.set(-14.7, 0, -1.8 + i * 0.6)));
  /** Bir ses çalana kadar oyunun saatiyle en çok sn saniye bekler (bulut yavaş çizer). */
  const oyundaBekle = async (re, i, sn) => {
    const t0 = await page.$eval('.g3d', (e) => e.world.time);
    await page.waitForFunction(
      ([src, i, t0, sn]) => window.__calan.slice(i).some((s) => new RegExp(src).test(s)) || document.querySelector('.g3d').world.time - t0 > sn,
      [re.source, i, t0, sn],
      { timeout: 150000 }
    );
    return (await calan(page)).slice(i).some((s) => re.test(s));
  };
  for (const [ad, re] of [['Trambolin', /\/boing-/], ['Kaydırak', /\/kay-/], ['Top havuzu', /\/toplar-/]]) {
    const i = (await calan(page)).length;
    await page.click(`.shop-item[aria-label="${ad}"]`); // kamera eşyaya gider, bir çocuk gelip oynar
    assert.ok(await oyundaBekle(re, i, 30), `${ad}: oynarken ses gelmeli`);
  }
  // Kamera kediye bakarken oyun alanı ekranda değil: oradaki oyun sessiz kalır
  await page.click('.dk-sekme:has-text("Kedicik")');
  await page.$eval('.g3d', (e) => e.world.focus('cat', true));
  await page.waitForTimeout(300);
  const gorunur = await page.$eval('.g3d', (e) => {
    const p = e.world.oyunlar.get('trambolin').group.position.clone().setY(0.6).project(e.world.camera);
    return Math.abs(p.x) < 1.05 && Math.abs(p.y) < 1.05 && p.z < 1;
  });
  assert.equal(gorunur, false, 'kedi görünüşünde trambolin ekran dışında olmalı');
  const i = (await calan(page)).length;
  await page.$eval('.g3d', (e) => e.world.oyna('trambolin', false));
  await page.$eval('.g3d', (e) => e.world.oyna('trambolin', false)); // zaten biniyorsa sevinir; değilse öbürü gelir
  assert.equal(await oyundaBekle(/\/(boing|kay|toplar)-/, i, 12), false, 'ekran dışındaki oyun ses çıkarmamalı');
  assert.deepEqual(page.errors, []);
  await page.context().close();
});
