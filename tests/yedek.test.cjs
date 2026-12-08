// Yedek: dosyaya alınır, başka bir telefonda (boş tarayıcı) geri yüklenince her şey aynen döner.
const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { setup, openApp, getState, waitState, start, openParent, done, fatiha } = require('./yardimci.cjs');

let env;
let tmp;
before(async () => {
  env = await setup();
  tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'hudhud-yedek-'));
});
after(async () => {
  await env.close();
  fs.rmSync(tmp, { recursive: true, force: true });
});

// Ayet okumaları, Hüdhüd için ebeveyn sesi, ezbere okuma (albüm) ve ebeveynin dua parça kaydı
const recKeys = ['rec:1:1', 'rec:1:2', 'voice:hosgeldin', 'ezb:euzu', 'ezs:tevhid:0'];
let backupPath;

async function settingsTab(page) {
  await start(page);
  await openParent(page);
  await page.click('.tab:has-text("Ayarlar")');
  await page.waitForSelector('.backup');
}

/** IndexedDB'deki kayıtları {anahtar: içerik} olarak okur. */
const readRecs = (page) =>
  page.evaluate(async () => {
    const db = await new Promise((r) => {
      const q = indexedDB.open('keyval-store');
      q.onsuccess = () => r(q.result);
    });
    const all = await new Promise((r) => {
      const out = {};
      const c = db.transaction('keyval').objectStore('keyval').openCursor();
      c.onsuccess = async () => {
        const cur = c.result;
        if (!cur) return r(out);
        out[cur.key] = cur.value;
        cur.continue();
      };
    });
    const res = {};
    for (const [k, v] of Object.entries(all)) res[k] = v.blob ? await v.blob.text() : null;
    return res;
  });

test('yedek alınır: ilerleme ve bütün ses kayıtları dosyada', async () => {
  const page = await openApp(env, {
    state: {
      v: 5,
      childName: 'Test',
      setupDone: true,
      seeds: 10,
      gold: 3,
      totalStars: 14,
      totalGold: 3,
      recSynced: true,
      ayahStars: fatiha,
      readStars: { 1: 3 },
      approved: ['1:1', '1:2', '1:3'],
      prog: { 1: done },
      garden: [{ slot: 0, kind: '🌹' }],
      toys: ['🧶'],
    },
    recs: recKeys,
  });
  await settingsTab(page);
  assert.match(await page.textContent('.backup'), /Henüz yedek alınmadı/);
  // Test tarayıcısında paylaşma menüsü yok: dosya indirilir
  const [dl] = await Promise.all([page.waitForEvent('download'), page.click('.backup-row .btn.primary')]);
  assert.match(dl.suggestedFilename(), /^Hudhud-yedek-\d{4}-\d{2}-\d{2}\.txt$/);
  backupPath = path.join(tmp, dl.suggestedFilename());
  await dl.saveAs(backupPath);
  await page.waitForSelector('.backup-msg');
  assert.match(await page.textContent('.backup'), /Son yedek:/);

  const data = JSON.parse(fs.readFileSync(backupPath, 'utf8'));
  assert.equal(data.app, 'hudhud-yedek');
  assert.equal(data.state.seeds, 10);
  assert.deepEqual(Object.keys(data.recs).sort(), [...recKeys].sort());
  assert.deepEqual(page.errors, []);
});

test('yedek başka telefonda geri yüklenir; eski yedek için uyarı çıkar', async () => {
  // "Yeni telefon": daha çok yıldızı olan ama kayıtsız bir başlangıç
  const page = await openApp(env, { state: { v: 5, childName: 'Yeni', setupDone: true, seeds: 40, totalStars: 40, recSynced: true } });
  await settingsTab(page);

  // Önce vazgeç: hiçbir şey değişmemeli
  let msg = '';
  page.once('dialog', (d) => ((msg = d.message()), d.dismiss()));
  await page.setInputFiles('.backup input[type=file]', backupPath);
  await page.waitForTimeout(500);
  assert.match(msg, /Yedekte: ⭐ 10 · 🌟 3 · 5 ses kaydı/);
  assert.match(msg, /⚠️/, 'yedek daha az yıldızlıysa uyarmalı');
  assert.equal((await getState(page)).seeds, 40);

  // Sonra onayla: yedek yüklenir, sayfa yenilenir
  page.once('dialog', (d) => d.accept());
  await page.setInputFiles('.backup input[type=file]', backupPath);
  await page.waitForEvent('load', { timeout: 10000 });
  const s = await waitState(page, (s) => s.seeds === 10, 'yedekteki yıldızlar');
  assert.equal(s.childName, 'Test');
  assert.equal(s.gold, 3);
  assert.deepEqual(s.garden, [{ slot: 0, kind: '🌹' }]);
  assert.deepEqual(s.approved, ['1:1', '1:2', '1:3']);
  const recs = await readRecs(page);
  for (const k of recKeys) assert.equal(recs[k], `ses-${k}`, `${k} kaydı geri gelmeli`);
  assert.deepEqual(page.errors, []);
});

test('yedek olmayan dosya reddedilir', async () => {
  const page = await openApp(env, { state: { v: 5, childName: 'Test', setupDone: true, seeds: 2, recSynced: true } });
  await settingsTab(page);
  await page.setInputFiles('.backup input[type=file]', { name: 'not.txt', mimeType: 'text/plain', buffer: Buffer.from('merhaba') });
  await page.waitForSelector('.backup-msg');
  assert.match(await page.textContent('.backup-msg'), /Hüdhüd yedeği değil/);
  assert.equal((await getState(page)).seeds, 2);
});
