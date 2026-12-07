// Dinle görevi (7 Aralık 2026, kullanıcının isteği): kâri ayeti okumayı bitirdiği anda ayet dinlenmiş sayılır.
// Husarî muallim kaydında her ayetten sonra 3-6 sn sessizlik (tekrar için), Minşâvî öğretici kaydında çocukların tekrarı
// var; çocuk bu sırada kelimeye dokunsa ya da çıksa da ayet sayılır. Görev biterse son ayetin kuyruğu beklenmeden
// hemen kutlanır. İlk dinleyişte baştan atlanmış ayetler sonda çalınır (görev bütün ayetleri ister).
// Kıraat sesleri sahte: kârinin bitiş anı (src/data/kari-bitis.json) + kuyruk uzunluğunda sessiz dosya, hızlı çalınır.
const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const { setup, openApp, getState, waitState, start, fatiha } = require('./yardimci.cjs');
const BITIS = require('../src/data/kari-bitis.json');

let env;
before(async () => (env = await setup()));
after(async () => env.close());

const HIZ = 8; // sahte kıraat bu kadar hızlı çalar

/** Sessiz WAV (8 kHz, tek kanal). */
function wav(ms) {
  const n = Math.round(8 * ms);
  const b = Buffer.alloc(44 + 2 * n);
  b.write('RIFF', 0);
  b.writeUInt32LE(36 + 2 * n, 4);
  b.write('WAVEfmt ', 8);
  b.writeUInt32LE(16, 16);
  b.writeUInt16LE(1, 20);
  b.writeUInt16LE(1, 22);
  b.writeUInt32LE(8000, 24);
  b.writeUInt32LE(16000, 28);
  b.writeUInt16LE(2, 32);
  b.writeUInt16LE(16, 34);
  b.write('data', 36);
  b.writeUInt32LE(2 * n, 40);
  for (let i = 0; i < n; i++) b.writeInt16LE(Math.round(20 * Math.sin(i / 3)), 44 + 2 * i);
  return b;
}

/** Kıraat dosyalarını sahtesiyle değiştirir: kârinin okuyuşu + kuyruk (ms). Çalınan dosyalar window.__calan'da. */
async function sahteKiraat(page, kuyruk = 4000) {
  const yakala = async (route) => {
    const url = route.request().url();
    const [, kari, dosya] = url.match(/(husary|minshawy|Husary|Minshawy)[^/]*\/(\d{6})\.mp3/) ?? [];
    if (!dosya) return route.continue();
    const bitis = BITIS[kari.toLowerCase()][dosya];
    await route.fulfill({ status: 200, contentType: 'audio/wav', body: wav(bitis + kuyruk) });
  };
  await page.route('**/audio/husary/*.mp3', yakala);
  await page.route('**/audio/minshawy/*.mp3', yakala);
  await page.route('https://everyayah.com/**', yakala);
}

function hizli(hiz) {
  window.__calan = [];
  const play = HTMLMediaElement.prototype.play;
  HTMLMediaElement.prototype.play = function () {
    if (/\/audio\/(husary|minshawy)\//.test(this.src)) {
      window.__kiraat = this;
      window.__calan.push(this.src.split('/').pop());
      this.playbackRate = hiz;
    }
    return play.call(this);
  };
}

const durum = (prog, reciter = 'husary') => ({
  v: 5,
  childName: 'Test',
  setupDone: true,
  recSynced: true,
  unlocked: 1,
  seeds: 2,
  totalStars: 2,
  prog: { 1: { listen: false, read: false, play: false, heard: [], ...prog } },
  settings: { reciter, slow: false, help: true, sessionMin: 15, voiceName: '', fontScale: 1, readyVoice: true, needApproval: true, kusSesi: false },
});

async function dinleAc(state, kuyruk) {
  const page = await openApp(env, { state, init: { content: `(${hizli})(${HIZ})` } });
  await sahteKiraat(page, kuyruk);
  await start(page);
  await page.click('.stop.current');
  await page.click('.section-tile.c1');
  await page.waitForSelector('.ayah-no');
  // Açılış cümlesi kıraati durdurmasın: Hüdhüd konuşmaya başlamış olsun
  await page.waitForFunction(() => /dinleyelim/.test(document.querySelector('.guide .bubble')?.textContent ?? ''));
  return page;
}

/** Şu an çalan (ya da son çalan) kıraat dosyası: ad, konum (ms), bitti mi. */
const kiraat = (page) =>
  page.evaluate(() => {
    const a = window.__kiraat;
    return a && { ad: a.src.split('/').pop(), ms: a.currentTime * 1000, sure: a.duration * 1000, bitti: a.ended };
  });

for (const reciter of ['husary', 'minshawy']) {
  test(`${reciter}: son ayette kâri bitince hemen kutlanır, kuyruk beklenmez`, async () => {
    const page = await dinleAc(durum({ heard: fatiha.slice(0, 6) }, reciter), 8000);
    await page.click('.ayah-no[aria-label="Ayet 7"]');
    await page.waitForSelector('.celebrate', { timeout: 15000 });
    const k = await kiraat(page);
    assert.equal(k.ad, '001007.mp3');
    const bitis = BITIS[reciter]['001007'];
    assert.ok(!k.bitti && k.ms < bitis + 3000, `kuyruk çalınmamalı: ${Math.round(k.ms)} ms (kâri ${bitis} ms, dosya ${Math.round(k.sure)} ms)`);
    const s = await waitState(page, (s) => s.prog[1].listen, 'dinle tamam');
    assert.equal(s.seeds, 3);
    assert.deepEqual([...s.prog[1].heard].sort(), fatiha);
    assert.deepEqual(page.errors, []);
    await page.context().close();
  });
}

test('kâri bitince ayet sayılır: kuyrukta çıkınca da dinlenmiş kalır', async () => {
  const page = await dinleAc(durum({}), 16000);
  await page.click('.controls .btn.round.huge');
  await page.waitForFunction(() => JSON.parse(localStorage.getItem('hudhud-v1')).prog[1]?.heard?.includes('1:1'), null, { timeout: 15000 });
  const k = await kiraat(page);
  assert.equal(k.ad, '001001.mp3', 'ayet, dosyası bitmeden (kuyrukta) sayılmalı');
  assert.ok(!k.bitti);
  // Kuyruk sürerken çık
  await page.click('.topbar button');
  await page.waitForSelector('.section-tile.c1');
  const s = await getState(page);
  assert.deepEqual(s.prog[1].heard, ['1:1']);
  assert.equal(s.prog[1].listen, false);
  // Kuyruk sırasında kelimeye dokununca da sayılır
  await page.click('.section-tile.c1');
  await page.waitForSelector('.ayah-no');
  await page.waitForTimeout(500); // açılış cümlesi başlasın (Hüdhüd konuşmaya başlarken kıraati durdurur)
  await page.click('.ayah-no[aria-label="Ayet 2"]');
  await page.waitForFunction(() => JSON.parse(localStorage.getItem('hudhud-v1')).prog[1].heard.includes('1:2'), null, { timeout: 15000 });
  assert.equal((await kiraat(page)).ad, '001002.mp3');
  await page.click('.ayah[data-key="1:3"] .w >> nth=0');
  await page.waitForTimeout(300);
  assert.deepEqual((await getState(page)).prog[1].heard, ['1:1', '1:2']);
  assert.deepEqual(page.errors, []);
  await page.context().close();
});

test('ilk dinleyişte ortadan başlayınca atlanan ayetler sonda çalınır, sonra kutlanır', async () => {
  const page = await dinleAc(durum({ heard: ['1:1'] }), 1500);
  await page.click('.ayah-no[aria-label="Ayet 5"]');
  await page.waitForSelector('.celebrate', { timeout: 30000 });
  const calan = await page.evaluate(() => window.__calan);
  assert.deepEqual(calan, ['001005.mp3', '001006.mp3', '001007.mp3', '001002.mp3', '001003.mp3', '001004.mp3']);
  const s = await waitState(page, (s) => s.prog[1].listen, 'dinle tamam');
  assert.equal(s.seeds, 3);
  assert.deepEqual(page.errors, []);
  await page.context().close();
});

test('bitmiş dinlemeyi baştan sona tekrar etmek: son ayette beklemeden tekrar yıldızı', async () => {
  const page = await dinleAc(durum({ listen: true, heard: fatiha }), 2000);
  await page.click('.controls .btn.round.huge');
  await page.waitForFunction(() => JSON.parse(localStorage.getItem('hudhud-v1')).seeds === 3, null, { timeout: 30000 });
  const k = await kiraat(page);
  assert.equal(k.ad, '001007.mp3');
  assert.ok(!k.bitti, 'son ayetin kuyruğu beklenmemeli');
  // Ortadan başlayan tekrar sona atlanan ayetleri eklemez (görev zaten bitmiş)
  await page.waitForFunction(() => /Tekrar ettiğin/.test(document.querySelector('.guide .bubble')?.textContent ?? ''));
  await page.evaluate(() => (window.__calan = []));
  await page.click('.ayah-no[aria-label="Ayet 6"]');
  await page.waitForFunction(() => !document.querySelector('.ayah.playing'), null, { timeout: 15000 });
  assert.deepEqual(await page.evaluate(() => window.__calan), ['001006.mp3', '001007.mp3']);
  assert.equal((await getState(page)).seeds, 3);
  await page.context().close();
});

test('günlük süre dolunca mola önerisi kıraati yarıda kesmez, kıraat durunca gelir', async () => {
  const state = durum({});
  state.settings.sessionMin = 5;
  state.day = { date: new Date().toLocaleDateString('sv'), seconds: 5 * 60, repeats: [], breakShown: false };
  const page = await openApp(env, { state, init: { content: `(${hizli})(1)` } });
  await sahteKiraat(page, 60000); // uzun kuyruk: süre sayacı (15 sn'de bir) kıraat sürerken dolsun
  await start(page);
  await page.click('.stop.current');
  await page.click('.section-tile.c1');
  await page.waitForSelector('.ayah-no');
  await page.waitForFunction(() => /dinleyelim/.test(document.querySelector('.guide .bubble')?.textContent ?? ''));
  await page.waitForTimeout(500);
  await page.click('.controls .btn.round.huge');
  const s0 = (await getState(page)).day.seconds;
  await page.waitForFunction((s0) => JSON.parse(localStorage.getItem('hudhud-v1')).day.seconds > s0, s0, { timeout: 20000 });
  await page.waitForTimeout(300);
  assert.equal(await page.locator('.rest-text').count(), 0, 'kıraat sürerken mola penceresi açılmamalı');
  const k = await kiraat(page);
  assert.ok(k.ms > 0 && !k.bitti && !(await page.evaluate(() => window.__kiraat.paused)), 'kıraat sürmeli');
  assert.equal((await getState(page)).day.breakShown, false);
  // Kıraat durunca bir sonraki sayaçta mola önerilir
  await page.click('.controls .btn.round.huge');
  await page.waitForSelector('.rest-text', { timeout: 20000 });
  assert.deepEqual(page.errors, []);
  await page.context().close();
});
