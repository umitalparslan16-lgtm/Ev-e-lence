// Testlerin ortak yardımcıları: derlenmiş uygulamayı (dist/) küçük bir sunucuyla açar, Chromium'u
// telefon boyutunda başlatır, durumu (localStorage) ve ses kayıtlarını (IndexedDB) hazırlar.
// Bu dosyalar uygulamaya girmez; yalnızca yayından önce GitHub'da (ya da geliştirirken) çalışır.
const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
const { chromium } = require('playwright');

const SITE = path.resolve(process.env.SITE_DIR || path.join(__dirname, '..', 'dist'));
const TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript',
  '.css': 'text/css',
  '.json': 'application/json',
  '.webmanifest': 'application/manifest+json',
  '.woff2': 'font/woff2',
  '.mp3': 'audio/mpeg',
  '.png': 'image/png',
  '.svg': 'image/svg+xml',
  '.ico': 'image/x-icon',
  '.txt': 'text/plain',
};

/** degistir: yol → (dosya) => yeni içerik. Testler bir dosyayı diske dokunmadan değiştirmek için kullanır (ör. yeni sürüm sw.js). */
function serve(degistir) {
  const server = http.createServer((req, res) => {
    const rel = decodeURIComponent(new URL(req.url, 'http://x').pathname);
    let file = path.join(SITE, rel === '/' ? 'index.html' : rel);
    if (!file.startsWith(SITE)) file = path.join(SITE, 'index.html');
    fs.readFile(file, (err, buf) => {
      if (err) {
        res.writeHead(404);
        return res.end();
      }
      if (degistir[rel]) buf = degistir[rel](buf);
      res.writeHead(200, { 'content-type': TYPES[path.extname(file)] || 'application/octet-stream' });
      res.end(buf);
    });
  });
  return new Promise((resolve) => server.listen(0, '127.0.0.1', () => resolve({ url: `http://127.0.0.1:${server.address().port}/`, server })));
}

// Sahte mikrofon ve yazılımla WebGL (3B bahçe için)
const ARGS = [
  '--use-fake-device-for-media-stream',
  '--use-fake-ui-for-media-stream',
  '--autoplay-policy=no-user-gesture-required',
  '--use-gl=angle',
  '--use-angle=swiftshader',
  '--enable-unsafe-swiftshader',
];

async function setup() {
  if (!fs.existsSync(path.join(SITE, 'index.html'))) throw new Error(`Derlenmiş uygulama yok: ${SITE} (önce npm run build)`);
  const degistir = {};
  const { url, server } = await serve(degistir);
  const browser = await chromium.launch({ args: ARGS });
  return {
    url,
    browser,
    degistir,
    async close() {
      await browser.close();
      server.close();
    },
  };
}

/**
 * Uygulamayı açar. state verilirse localStorage'a, recs (anahtar listesi) verilirse IndexedDB'ye yazar.
 * sayfa: index.html yerine açılacak sayfa (ör. 'deneme.html').
 * sw: service worker çalışsın mı (telefondaki önbellek ve sürüm yenileme denemeleri için; varsayılan kapalı).
 */
async function openApp(env, { state, recs = [], sayfa = '', sw = false, init } = {}) {
  const ctx = await env.browser.newContext({
    viewport: { width: 393, height: 873 },
    isMobile: true,
    hasTouch: true,
    permissions: ['microphone'],
    serviceWorkers: sw ? 'allow' : 'block',
    acceptDownloads: true,
  });
  // Telefonun yapay sesi test makinesinde yok: hemen bitmiş say
  await ctx.addInitScript(() => {
    if (window.speechSynthesis) speechSynthesis.speak = (u) => setTimeout(() => u.onend && u.onend(), 30);
  });
  if (init) await ctx.addInitScript(init); // teste özel hazırlık (her sayfa açılışında)
  const page = await ctx.newPage();
  page.errors = [];
  page.on('pageerror', (e) => page.errors.push(e.message));
  page.on('console', (m) => {
    // Ses dosyası bulunamaması (geliştirme makinesinde kıraat sesleri yok) hata sayılmaz
    if (m.type() === 'error' && !/Failed to load resource|net::ERR_|NotSupportedError|play\(\)/.test(m.text())) page.errors.push(m.text());
  });
  await page.goto(env.url + sayfa);
  if (state || recs.length) {
    await page.evaluate(
      async ([state, recs]) => {
        const db = await new Promise((res, rej) => {
          const q = indexedDB.open('keyval-store');
          q.onupgradeneeded = () => q.result.createObjectStore('keyval');
          q.onsuccess = () => res(q.result);
          q.onerror = () => rej(q.error);
        });
        for (const k of recs)
          await new Promise((r) => {
            const t = db.transaction('keyval', 'readwrite');
            t.objectStore('keyval').put({ blob: new Blob([`ses-${k}`], { type: 'audio/webm' }), at: 1 }, k);
            t.oncomplete = r;
          });
        db.close();
        if (state) localStorage.setItem('hudhud-v1', JSON.stringify(state));
      },
      [state ?? null, recs]
    );
    await page.reload();
  }
  return page;
}

const getState = (page) => page.evaluate(() => JSON.parse(localStorage.getItem('hudhud-v1')));

/** Durum bir koşulu sağlayana kadar bekler (en çok 10 sn); sağlanmazsa son durumu gösteren hata verir. */
async function waitState(page, fn, label) {
  const until = Date.now() + 10000;
  let s;
  while (Date.now() < until) {
    s = await getState(page);
    if (s && fn(s)) return s;
    await page.waitForTimeout(100);
  }
  throw new Error(`Beklenen durum oluşmadı: ${label}\nSon durum: ${JSON.stringify(s && { seeds: s.seeds, gold: s.gold, readStars: s.readStars, unlocked: s.unlocked })}`);
}

/**
 * 3B bahçede dokunulacak bir şeyin ekrandaki noktası, gerçek bir çocuğun dokunacağı an: kamera uçuşu bitmiş, nokta iki
 * ayrı karede kımıldamamış ve o noktada gerçekten beklenen şey vuruluyor (`hedef`, ör. { type: 'ped', slot: 7 };
 * önünden bir çocuk geçiyorsa geçmesini bekler). Bulutta bahçe saniyede birkaç kare çizilir ve kamera oyunun saatiyle
 * uçar: gerçek saniyeyle "durdu" sanmak uçuşun ortasında yanlış yere dokunduruyordu (6 Aralık 2026), bu yüzden bütün
 * beklemeler oyunun saatiyle (`world.time`). `ne`, `slot`, `ad`: `world.screenOf` ile aynı.
 */
async function bahceNokta(page, ne, { slot = 0, ad = '', hedef } = {}) {
  const w = (page, fn, arg) => page.$eval('.g3d', fn, arg);
  await page.waitForFunction(() => !document.querySelector('.g3d').world.fly, null, { timeout: 60000 });
  const t0 = await w(page, (e) => e.world.time);
  const uyar = (v) => !hedef || (v && Object.entries(hedef).every(([k, x]) => v.tap[k] === x));
  const kamera = (e) => e.world.camera.position.toArray().concat(e.world.controls.target.toArray());
  let p = null;
  let v = null;
  let once = null;
  for (;;) {
    const t = await w(page, (e) => e.world.time);
    await page.waitForFunction((t) => document.querySelector('.g3d').world.time > t + 0.1, t, { timeout: 30000 });
    const k = await w(page, kamera);
    p = await w(page, (e, [ne, slot, ad]) => e.world.screenOf(ne, slot, ad), [ne, slot, ad]);
    v = await w(page, (e, [x, y]) => e.world.vurus(x, y), [p.x, p.y]);
    const durdu = once && k.every((x, i) => Math.abs(x - once[i]) < 1e-3);
    if ((durdu && uyar(v)) || t - t0 > 15) break;
    once = k;
  }
  const vp = page.viewportSize();
  if (!(p.x > 0 && p.x < vp.width && p.y > 0 && p.y < vp.height)) throw new Error(`${ne} ekranda değil: ${JSON.stringify(p)}`);
  if (!uyar(v)) throw new Error(`${ne} noktasında ${JSON.stringify(hedef)} yerine ${JSON.stringify(v && v.tap)} vuruluyor`);
  return p;
}

/** Açılış ekranına dokunup ana ekrana geçer. */
async function start(page) {
  await page.click('.splash');
  await page.waitForSelector('.stop');
}

/** Geri düğmesiyle ana ekrana döner (okuma → durak → ana ekran). */
async function goHome(page) {
  for (let i = 0; i < 4 && !(await page.$('.stop')); i++) {
    await page.click('.topbar button');
    await page.waitForTimeout(200);
  }
  await page.waitForSelector('.stop');
}

/** Okuma ekranında bir ayeti kaydeder (sahte mikrofonla). */
async function recOne(page) {
  await page.click('.mic[aria-label="Kaydet"]');
  await page.waitForSelector('.mic.on');
  await page.waitForTimeout(900);
  await page.click('.mic.on');
  await page.waitForSelector('.mic:not(.on)');
  await page.waitForTimeout(400);
}

/** Ebeveyn köşesini çarpma sorusunu çözerek açar. */
async function openParent(page) {
  await page.click('.icon-btn[aria-label="Ebeveyn köşesi"]');
  const q = await page.textContent('.gate-q');
  const [a, b] = q.match(/\d+/g).map(Number);
  await page.fill('.gate input', String(a * b));
  await page.click('.gate .btn.primary');
  await page.waitForSelector('.tabs');
}

const done = { listen: true, read: true, play: true, heard: [] };
const fatiha = ['1:1', '1:2', '1:3', '1:4', '1:5', '1:6', '1:7'];

module.exports = { SITE, setup, openApp, getState, waitState, start, goHome, recOne, openParent, done, fatiha, bahceNokta };
