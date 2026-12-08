// 3B bahçe: açılır, ekim ve hediye çalışır, çizim yükü telefon bütçesini aşmaz (her bölgeye bakarken).
const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const { setup, openApp, getState, waitState, start, bahceNokta } = require('./yardimci.cjs');
const EZ = require('../src/data/ezber.json');

let env;
before(async () => (env = await setup()));
after(async () => env.close());

// Telefon bütçesi (kare başına, gölge geçişi dahil). 5 Aralık 2026 ölçümü: boş bahçe 78 çizim / 72 bin üçgen,
// dolu bahçe 210 çizim / 117 bin üçgen. Bilerek büyütülecekse önce telefonda akıcılık denenmeli.
const BUDGET = { empty: { calls: 110, tris: 100000 }, full: { calls: 290, tris: 165000 } };

async function openGarden(state) {
  const page = await openApp(env, { state: { v: 5, childName: 'Test', setupDone: true, recSynced: true, ...state } });
  await start(page);
  await page.click('.home-tile.garden');
  await page.waitForSelector('.g3d-canvas', { timeout: 20000 });
  await page.waitForTimeout(2000);
  return page;
}
const stats = (page) => page.$eval('.g3d', (e) => e.world.stats());

test('bahçe açılır; çiçek ekilir, kediye hediye alınır', async () => {
  const page = await openGarden({ seeds: 8, gold: 2, totalStars: 8, garden: [{ slot: 0, kind: '🌻' }], toys: [] });
  const s0 = await stats(page);
  assert.ok(s0.calls <= BUDGET.empty.calls && s0.tris <= BUDGET.empty.tris, `bahçe çok ağır: ${JSON.stringify(s0)}`);

  // Lale (1 ⭐) seç, boş 2. parsele dokun
  await page.click('.shop-item >> nth=0');
  const pt = await page.$eval('.g3d', (e) => e.world.screenOf('plot', 1));
  await page.mouse.click(pt.x, pt.y);
  const s = await waitState(page, (s) => s.garden.length === 2, 'çiçek ekildi');
  assert.equal(s.seeds, 7);
  assert.deepEqual(s.garden[1], { slot: 1, kind: '🌷' });

  // Yün yumağı (1 🌟): Kedicik sekmesi, satın alma penceresinde "Al"
  await page.click('.dk-sekme:has-text("Kedicik")');
  await page.click('.shop-item.gold[aria-label="Yün yumağı"]');
  await page.click('.al-evet');
  const s2 = await waitState(page, (s) => s.toys.includes('🧶'), 'hediye alındı');
  assert.equal(s2.gold, 1);
  assert.deepEqual(page.errors, []);
  await page.context().close(); // açık kalan 3B bahçe sonraki testleri yavaşlatmasın
});

test('yıldız yetmezse bitki ve hediye alınamaz; pencere kaç yıldız daha gerektiğini söyler', async () => {
  const page = await openGarden({ seeds: 0, gold: 0, garden: [], toys: [] });
  assert.equal(await page.isDisabled('.shop-item >> nth=0'), true);
  await page.click('.dk-sekme:has-text("Kedicik")');
  await page.click('.shop-item.gold[aria-label="Kedi şatosu"]');
  assert.match(await page.textContent('.al-eksik'), /3 🌟 daha biriktir/);
  assert.equal(await page.$('.al-evet'), null, 'yetmeyen şeyde "Al" düğmesi olmamalı');
  await page.click('.al-pencere button:has-text("Tamam")');
  const s = await waitState(page, () => true, 'durum');
  assert.equal(s.gold, 0);
  assert.deepEqual(s.toys, []);
  await page.context().close();
});

test('dolu bahçe de telefon bütçesinde kalır', async () => {
  const kinds = ['🌷', '🌻', '🌹', '🌼', '🌳', '🍎'];
  const page = await openGarden({
    seeds: 30,
    gold: 5,
    totalStars: 200,
    garden: Array.from({ length: 20 }, (_, i) => ({ slot: i, kind: kinds[i % 6] })),
    toys: ['🧶', '🐟', '🎀', '🐭', '⚽', '🦋', '🪶', '🧸', '🥣', '🎈', '🛏️', '🧺', '🌈', '🏰'],
    susler: ['tac', 'tasma', 'gozluk', 'canta', 'patik', 'yildizgoz', 'kanat', 'cizme'],
    giyili: ['tac', 'tasma', 'yildizgoz', 'kanat', 'cizme'],
    // 8 Aralık 2026: yeni dostlar ve bütün bahçe süsleri (çeşme, lavanta, fenerler, piknik, uçan balon, yel değirmeni)
    dostlar: ['kaplumbaga', 'tavsan', 'civciv', 'kuzu', 'japon', 'kirpi', 'sincap', 'keci'],
    avlu: ['cesme', 'piknik', 'ucanbalon', 'degirmen', ...Array(4).fill('lavanta'), ...Array(6).fill('lamba')],
    // oyun alanının 10 eşyası ve bütün çit süsleri (7 Aralık 2026, 3. adım)
    oyun: [
      { id: 'kaydirak', yer: 0, yon: 0 },
      { id: 'salincak', yer: 4, yon: 1 },
      { id: 'tahterevalli', yer: 6, yon: 0 },
      { id: 'trambolin', yer: 11, yon: 0 },
      { id: 'yayliat', yer: 1, yon: 0 },
      { id: 'kumhavuzu', yer: 2, yon: 0 },
      { id: 'tunel', yer: 3, yon: 2 },
      { id: 'atlikarinca', yer: 5, yon: 0 },
      { id: 'tophavuzu', yer: 7, yon: 0 },
      { id: 'oyunevi', yer: 9, yon: 0 },
    ],
    cit: [...Array(6).fill('saksi'), ...Array(6).fill('firildak'), ...Array(4).fill('balon'), ...Array(4).fill('fener')],
    // dua yolu: bütün dualar ezberlenmiş, ağaçların hepsi çiçekli (en ağır hâli; 8 Aralık 2026)
    ezber: Object.fromEntries(EZ.dualar.map((d, i) => [d.id, { adim: 3, parca: d.p.length, tur: 4, bas: '2026-11-01', zor: [], yer: i, onay: '2026-11-05', sula: { n: 1, gun: i % 4 ? '2099-01-01' : '2026-11-06' } }])),
  });
  // her bölgeye bakarken ölç (hayvanlar, süsler, oyun alanı ve dua yolu hangi açıdan bakılırsa bakılsın bütçede kalmalı)
  for (const yer of ['field', 'cat', 'dost', 'pond', 'oyun', 'dua', 'all']) {
    await page.$eval('.g3d', (e, yer) => e.world.focus(yer, true), yer);
    await page.waitForTimeout(400);
    const s = await stats(page);
    console.log(`dolu bahçe (${yer}): ${s.calls} çizim, ${s.tris} üçgen`);
    assert.ok(s.calls <= BUDGET.full.calls && s.tris <= BUDGET.full.tris, `dolu bahçe (${yer}) çok ağır: ${JSON.stringify(s)}`);
  }
  assert.deepEqual(page.errors, []);
  await page.context().close(); // açık kalan 3B bahçe sonraki testleri yavaşlatmasın
});

// Dua yolu (8 Aralık 2026): başlanan her ezber ev ile ahırın arkasındaki yolda bir ağaç; aşamasıyla büyür.
const ezDurum = (ek) => ({ adim: 1, parca: 0, tur: 0, bas: '2026-12-01', zor: [], ...ek });

test('dua yolu: her ezber bir ağaç; sekmede listelenir, ağaca dokununca seçilir, susamış ağaç sulanır', async () => {
  const page = await openGarden({
    seeds: 3,
    ezber: {
      euzu: ezDurum({ yer: 0, adim: 3, parca: 2, onay: '2026-12-02', sula: { n: 0, gun: '2026-12-03' } }),
      tevhid: ezDurum({ yer: 1, parca: 1 }),
      subhaneke: ezDurum({ yer: 2, adim: 2, tur: 1 }),
      salli: ezDurum({ yer: 3, adim: 3, gonderildi: 1 }),
      fatiha: ezDurum({ yer: 4 }),
    },
  });
  const agac = await page.$eval('.g3d', (e) => e.world.duaYolu.ids().length);
  assert.equal(agac, 5);
  await page.click('.dk-sekme:has-text("Dua")');
  const kartlar = await page.$$eval('.shop-item.dua', (l) => l.map((k) => [k.dataset.id, k.querySelector('.shop-ico').textContent]));
  assert.deepEqual(kartlar, [
    ['euzu', '🌸'],
    ['tevhid', '🌿'],
    ['subhaneke', '🪴'],
    ['salli', '🌳'],
    ['fatiha', '🌱'],
  ]);
  assert.ok(await page.$('.shop-item.dua[data-id="euzu"] .rozet'), 'susamış ağaçta 💧');
  // 3B'de ağaca dokun: seçilir (önce kamera ağaca baksın; seçim yalnız dokunuşla gelir)
  await page.$eval('.g3d', (e) => e.world.duaBak('subhaneke'));
  assert.equal(await page.$('.dua-sec'), null);
  const p = await bahceNokta(page, 'dua', { ad: 'subhaneke', hedef: { type: 'dua', name: 'subhaneke' } });
  await page.mouse.click(p.x, p.y);
  await page.waitForSelector('.dua-sec');
  assert.match(await page.textContent('.dua-sec'), /Sübhâneke[\s\S]*genç ağaç/);
  assert.ok(await page.$('.dua-sec .btn.mor'), 'çalışılan duada "Çalış" düğmesi');
  // Susamış ağaç: "Sula" düğmesi sulamaya götürür
  await page.click('.shop-item.dua[data-id="euzu"]');
  await page.click('.dua-sec .btn.su');
  await page.waitForSelector('.ez-sulabas');
  assert.deepEqual(page.errors, []);
  await page.context().close(); // açık kalan 3B bahçe sonraki testleri yavaşlatmasın
});

test('"Ağacımı gör": tören bahçede ağaca götürür, ağaç kutlanır, çocuklar koşar; sulamadan sonra çocuk ağacı sular', async () => {
  const page = await openApp(env, {
    state: {
      v: 5,
      childName: 'Test',
      setupDone: true,
      recSynced: true,
      gold: 4,
      totalGold: 4,
      ezber: { euzu: ezDurum({ yer: 0, adim: 3, parca: 2, onay: '2026-12-02', toren: true, sula: { n: 0, gun: '2026-12-03' } }) },
    },
  });
  await start(page);
  await page.waitForSelector('.ez-toren');
  await page.click('.ez-toren .btn:has-text("Ağacımı gör")');
  await page.waitForSelector('.g3d-canvas', { timeout: 20000 });
  await page.waitForSelector('.dua-sec');
  assert.match(await page.$eval('.dk-sekme.on', (e) => e.textContent), /Dua/);
  // kamera ağaca gider, iki çocuk da ağacın önüne yürür
  await page.waitForFunction(() => {
    const w = document.querySelector('.g3d').world;
    const y = w.duaYolu.yer('euzu');
    return !w.fly && Math.hypot(w.controls.target.x - y.pos.x, w.controls.target.z - y.pos.z) < 3;
  }, null, { timeout: 30000 });
  const yuruyen = await page.$eval('.g3d', (e) => e.world.kids.filter((k) => k.tasks.some((t) => t.t === 'walk' && t.to.z < -13)).length);
  assert.equal(yuruyen, 2, 'iki çocuk da dua yoluna yürümeli');
  assert.equal((await getState(page)).ezber.euzu.toren, false);

  // Sulama: Bahçede gör → çocuklardan biri ağacı sular
  await page.click('.dua-sec .btn.su');
  await page.waitForSelector('.ez-sulabas');
  await page.evaluate(() => (window.__ezHiz = 0.05));
  await page.click('.btn.su.genis:not([disabled])', { timeout: 15000 });
  await page.click('.ez-nasil .btn:has-text("Kolaydı")');
  await page.click('.ez-kazanc .btn:has-text("Bahçede gör")');
  await page.waitForSelector('.g3d-canvas', { timeout: 20000 });
  await page.waitForFunction(() => {
    const w = document.querySelector('.g3d') && document.querySelector('.g3d').world;
    return w && w.kids.some((k) => k.tasks.some((t) => t.t === 'water' && t.at.z < -13));
  }, null, { timeout: 10000 });
  assert.deepEqual(page.errors, []);
  await page.context().close(); // açık kalan 3B bahçe sonraki testleri yavaşlatmasın
});
