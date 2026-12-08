// Kullanım: node cek.cjs <sahne> <çıktı.png> [ölçek]
const http = require('http'), fs = require('fs'), path = require('path');
const { chromium } = require('playwright');
const KOK = path.join(__dirname, 'dist');
const TUR = { '.html': 'text/html', '.js': 'text/javascript', '.webp': 'image/webp', '.png': 'image/png', '.mp3': 'audio/mpeg', '.css': 'text/css' };
const srv = http.createServer((q, r) => {
  const f = path.join(KOK, decodeURIComponent(q.url.split('?')[0]).replace(/\/$/, '/index.html'));
  if (!fs.existsSync(f)) { r.writeHead(404); return r.end(); }
  r.writeHead(200, { 'content-type': TUR[path.extname(f)] || 'application/octet-stream' }); fs.createReadStream(f).pipe(r);
});
(async () => {
  await new Promise((ok) => srv.listen(0, ok));
  const port = srv.address().port;
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  const p = await b.newPage({ viewport: { width: Number(process.env.GEN || 393), height: Number(process.env.YUK || 873) }, deviceScaleFactor: Number(process.argv[4] || 1) });
  p.on('pageerror', (e) => console.log('HATA', e.message)); p.on('console', (m) => m.type() === 'error' && console.log('KONSOL', m.text().slice(0, 300)));
  await p.goto(`http://localhost:${port}/index.html`);
  await p.waitForFunction(() => window.K);
  await p.waitForTimeout(1500);
  if (process.env.IKIB) await p.evaluate(() => (window.IKIB = true));
  await p.evaluate((d) => (window.DUZEN = d), fs.readFileSync(path.join(__dirname, "sahne", "_duzen.js"), "utf8"));
  const sahne = fs.readFileSync(path.join(__dirname, 'sahne', process.argv[2] + '.js'), 'utf8');
  const bilgi = await p.evaluate(sahne);
  if (bilgi) console.log(JSON.stringify(bilgi));
  await p.waitForTimeout(Number(process.env.BEKLE || 6000));
  await p.screenshot({ path: process.argv[3] });
  await b.close(); srv.close();
})();
