// Yıldız kuralları ve eski kayıtlardan geçiş: çocuğun yıldızı asla azalmamalı.
const { describe, test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const { setup, openApp, getState, waitState, start, recOne, done } = require('./yardimci.cjs');

let env;
before(async () => (env = await setup()));
after(async () => env.close());

describe('Oku bölümü yıldızları', () => {
  let page;

  test('v3 kaydından geçiş: okunmuş ayetlere yıldız verilir, eldeki yıldız azalmaz', async () => {
    page = await openApp(env, {
      state: {
        v: 3,
        childName: 'Test',
        setupDone: true,
        unlocked: 2,
        seeds: 5,
        totalStars: 5,
        prog: { 1: done, 2: { listen: true, read: false, play: false, heard: [] } },
      },
      recs: ['rec:1:1', 'rec:2:1', 'rec:2:6', 'rec:9:99'],
    });
    // 5 + Fâtiha (bitmiş okuma 3, ilk yıldız zaten vardı: +2) + Bakara 1-5'te 1 ayet (+1) + Bakara 6-8'de 1 ayet (+1)
    const s = await waitState(page, (s) => s.seeds === 9, 'seeds 9');
    assert.deepEqual(s.readStars, { 1: 3, 2: 1, 3: 1 });
    assert.equal(s.v, 5);
  });

  test('5 ayetlik uzun durak: yıldızlar okurken gelir, toplam 4', async () => {
    await start(page);
    await page.click('.stop.current');
    assert.match(await page.getAttribute('.section-tile.c2 .tile-star', 'aria-label'), /1 \/ 4/);
    await page.click('.section-tile.c2');
    await page.waitForSelector('.mic');
    for (let i = 0; i < 5; i++) {
      await recOne(page);
      if (await page.$('.celebrate')) break;
      await page.click('.nav-row .btn.primary');
    }
    await page.waitForSelector('.celebrate');
    const s = await waitState(page, (s) => s.seeds === 12, 'seeds 12');
    assert.equal(s.readStars[2], 4);
    assert.equal(s.prog[2].read, true);
    await page.click('.celebrate .btn');
  });

  test('bitmiş okumayı baştan sona tekrar etmek günde 1 yıldız', async () => {
    const readAll = async () => {
      for (let i = 0; i < 5; i++) {
        await page.click(`.dot >> nth=${i}`);
        await recOne(page);
      }
    };
    await readAll();
    await waitState(page, (s) => s.seeds === 13, 'tekrar sonrası seeds 13');
    await readAll();
    await page.waitForTimeout(500);
    assert.equal((await getState(page)).seeds, 13, 'aynı gün ikinci tekrar yıldız vermemeli');
    assert.deepEqual(page.errors, []);
  });

  test('tek ayetlik durak (Bakara 20): okununca 3 yıldız birden', async () => {
    const p = await openApp(env, {
      state: { v: 5, childName: 'Test', setupDone: true, unlocked: 8, seeds: 0, totalStars: 0, recSynced: true, ayahStars: [], readStars: {}, prog: {} },
    });
    await start(p);
    await p.click('.stop[aria-label^="8. durak"]');
    await p.click('.section-tile.c2');
    await p.waitForSelector('.mic');
    await recOne(p);
    await p.waitForSelector('.celebrate');
    assert.equal((await p.textContent('.celebrate .big-star')).trim(), '⭐⭐⭐');
    await waitState(p, (s) => s.seeds === 3 && s.readStars[8] === 3, 'seeds 3');
    assert.deepEqual(p.errors, []);
  });
});

describe('Geçişler yıldız almaz', () => {
  test('v4 kaydından geçiş: verilmiş yıldızlar aynen kalır', async () => {
    const page = await openApp(env, {
      state: {
        v: 4,
        childName: 'Test',
        setupDone: true,
        unlocked: 2,
        seeds: 20,
        totalStars: 20,
        recSynced: true,
        ayahStars: ['1:1', '1:2', '1:3', '1:4', '1:5', '1:6', '1:7', '2:1', '2:2'],
        prog: { 1: done },
      },
    });
    const s = await waitState(page, (s) => s.v === 5, 'v5');
    assert.equal(s.seeds, 20);
    assert.equal(s.totalStars, 20);
    assert.deepEqual(s.readStars, { 1: 3, 2: 2 });
  });

  test('sürümsüz (en eski) kayıt açılınca yıldızlar ve bahçe korunur', async () => {
    const page = await openApp(env, {
      state: { childName: 'Test', setupDone: true, prog: { 1: done }, seeds: 4, gold: 1, garden: [{ slot: 0, kind: '🌷' }], toys: ['🧶'] },
    });
    const s = await waitState(page, (s) => s.v === 5, 'v5');
    assert.ok(s.seeds >= 4, `seeds ${s.seeds} >= 4 olmalı`);
    assert.equal(s.gold, 1);
    assert.equal(s.garden.length, 1);
    assert.deepEqual(s.toys, ['🧶']);
  });
});
