// 3B bahçe: açılır, ekim ve hediye çalışır, çizim yükü telefon bütçesini aşmaz (her bölgeye bakarken).
const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const { setup, openApp, waitState, start } = require('./yardimci.cjs');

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
});

test('dolu bahçe de telefon bütçesinde kalır', async () => {
  const kinds = ['🌷', '🌻', '🌹', '🌼', '🌳', '🍎'];
  const page = await openGarden({
    seeds: 30,
    gold: 5,
    totalStars: 200,
    garden: Array.from({ length: 20 }, (_, i) => ({ slot: i, kind: kinds[i % 6] })),
    toys: ['🧶', '🐟', '🎀', '🐭', '⚽', '🦋', '🪶', '🧸', '🥣', '🎈', '🛏️', '🧺', '🌈', '🏰'],
    susler: ['tac', 'tasma', 'gozluk', 'canta', 'patik'],
    giyili: ['tac', 'tasma', 'gozluk', 'canta', 'patik'],
    dostlar: ['kaplumbaga', 'tavsan', 'civciv', 'kuzu'],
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
  });
  // her bölgeye bakarken ölç (hayvanlar, süsler ve oyun alanı hangi açıdan bakılırsa bakılsın bütçede kalmalı)
  for (const yer of ['field', 'cat', 'dost', 'pond', 'oyun', 'all']) {
    await page.$eval('.g3d', (e, yer) => e.world.focus(yer, true), yer);
    await page.waitForTimeout(400);
    const s = await stats(page);
    console.log(`dolu bahçe (${yer}): ${s.calls} çizim, ${s.tris} üçgen`);
    assert.ok(s.calls <= BUDGET.full.calls && s.tris <= BUDGET.full.tris, `dolu bahçe (${yer}) çok ağır: ${JSON.stringify(s)}`);
  }
  assert.deepEqual(page.errors, []);
});
