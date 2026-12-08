// Ezber taslağı v2 (8 Aralık 2026): gerçek uygulamanın içine geçici HTML konur, ekran görüntüsü alınır. Depoda kod yok.
const fs = require('fs');
const Y = require('/home/user/Ev-e-lence/tests/yardimci.cjs');
const O = __dirname + '/v2-';
const CSS = fs.readFileSync(__dirname + '/ez2.css', 'utf8');
const resim = (f) => 'data:image/png;base64,' + fs.readFileSync(__dirname + '/' + f).toString('base64');
const CICEK = resim('agac-cicek.png');
const GENC = resim('agac-genc.png');
// Sübhâneke (taslak metin; kullanıcının kitabıyla karşılaştırılacak), 5 parça
const SUB = [['سُبْحَانَكَ', 'اللّٰهُمَّ', 'وَبِحَمْدِكَ'], ['وَتَبَارَكَ', 'اسْمُكَ'], ['وَتَعَالٰى', 'جَدُّكَ'], ['وَجَلَّ', 'ثَنَاؤُكَ'], ['وَلَا', 'اِلٰهَ', 'غَيْرُكَ']];
const TEVHID = [['لَا', 'اِلٰهَ', 'اِلَّا', 'اللّٰهُ'], ['مُحَمَّدٌ', 'رَسُولُ', 'اللّٰهِ']];
const RAKAM = '١٢٣٤٥٦٧';
const yaz = (parca, fn) => parca.map((p, i) => p.map((w, j) => `<span class="w ${fn(i, j)}" data-h="${[...w][0]}">${w}</span>`).join(' ') + ` <span class="ez-no">${RAKAM[i]}</span>`).join(' ');

(async () => {
  const env = await Y.setup();
  const nc = env.browser.newContext.bind(env.browser);
  env.browser.newContext = (o) => nc({ ...o, deviceScaleFactor: 2 });
  let p = await Y.openApp(env);
  await p.fill('.setup input', 'Elif');
  await p.click('.setup .btn.primary');
  await p.waitForTimeout(300);
  const s = await Y.getState(p);
  Object.assign(s, { seeds: 12, gold: 9 });
  p = await Y.openApp(env, { state: s });
  await Y.start(p);
  await p.waitForTimeout(1500);
  await p.addStyleTag({ content: CSS });

  // 1) ana ekran
  const parca = await p.evaluate(() => {
    const t = document.querySelector('.home-tiles');
    t.classList.add('uc');
    const b = document.createElement('button');
    b.className = 'home-tile ezber';
    b.innerHTML = '<span class="ez-damla">💧 1</span><span class="ht-ico">📿</span><b>Ezberim</b><span class="ht-sub">Sübhâneke 🌿</span><span class="tespih"><i class="d"></i><i class="d"></i><i class="d"></i><i></i><i></i><i></i></span>';
    t.insertBefore(b, t.children[1]);
    document.querySelector('.bubble').textContent = 'Esselâmü aleyküm Elif! Kelime-i tevhid ağacın susamış 💧 Önce onu sulayalım, sonra Sübhâneke\'ye devam!';
    return { tb: document.querySelector('.topbar').outerHTML, gd: document.querySelector('.guide').outerHTML };
  });
  await p.waitForTimeout(300);
  await p.evaluate(() => document.querySelectorAll('*').forEach((e) => { if (e.scrollTop) e.scrollTop = 0; }));
  await p.waitForTimeout(200);
  await p.screenshot({ path: O + '1-ana.png' });

  const ekran = async (ad, html, baslik = '', balon = '', ek = '') => {
    await p.evaluate(([h, baslik, balon, ek]) => {
      document.querySelector('.ez-toren')?.remove();
      const sc = document.querySelector('.screen');
      sc.className = 'screen';
      sc.innerHTML = h;
      sc.scrollTop = 0;
      const tb = sc.querySelector('.topbar');
      if (tb && baslik) {
        const d = document.createElement('div');
        d.className = 'topbar-title';
        d.textContent = baslik;
        tb.querySelector('.topbar-title')?.remove();
        tb.children[0].after(d);
      }
      if (balon && sc.querySelector('.bubble')) sc.querySelector('.bubble').textContent = balon;
      if (ek) document.body.insertAdjacentHTML('beforeend', ek);
    }, [html, baslik, balon, ek]);
    await p.waitForTimeout(500);
    await p.screenshot({ path: O + ad });
  };
  const ust = (rehber = true) => parca.tb.replace(/aria-label="Ebeveyn köşesi">[^<]*</, 'aria-label="Geri">⬅️<') + (rehber ? parca.gd : '');
  const kart = (ad, ico, cls = '', alt = '', rozet = '') => `<div class="ez-kart ${cls}">${rozet}<i>${ico}</i>${ad}${alt ? `<small>${alt}</small>` : ''}</div>`;
  const adimlar = (cur) =>
    `<div class="ez-asama">${[['🎧', 'Dinle ve söyle'], ['👻', 'Saklı kelimeler'], ['🎙️', 'Ezbere oku']].map(([i, ad], k) => `<b class="${k < cur ? 'ok' : k === cur ? 'cur' : ''}">${i}${k === cur ? ' ' + ad : ''}</b>`).join('')}</div>`;
  const sesler = `<div class="ez-sesler"><button class="btn toggle on">👧 Çocuk sesi</button><button class="btn toggle">🧔 Hoca sesi</button></div>`;

  // 2) Ezberim rafı
  const raf = ust() + `<div class="ez-wrap">
    <div class="ez-simdi"><h3>Sübhâneke <span>🌿</span></h3><div class="alt">3. gün · 3. parça / 5 · bugün ~5 dakika</div>
      <div class="ez-plan"><span>🔁 Isınma<br>1-2. parça</span><b>›</b><span class="cur">✨ Yeni<br>3. parça</span><b>›</b><span>🔗 Hepsi<br>birlikte</span></div>
      <button class="btn mor big" style="width:100%">▶️ Başla</button></div>
    <div class="ez-sula"><span style="font-size:2rem">💧</span><div class="m">Kelime-i tevhid ağacın susadı<small>1 dakikalık tekrar · +1 ⭐</small></div><button class="btn su">Sula</button></div>
    <div class="ez-bolum">Temel <small>3 / 3</small></div>
    <div class="ez-raf">
      ${kart('Eûzü-Besmele', '🌸', 'bitti', 'ezberledi')}
      ${kart('Tevhid', '🌸', 'bitti', 'ezberledi', '<span class="rozet">💧 susadı</span>')}
      ${kart('Şehadet', '🌳', 'bitti', 'çiçek açacak', '<span class="rozet onay">👪 onayda</span>')}
    </div>
    <div class="ez-bolum">Namaz duaları <small>0 / 8</small></div>
    <div class="ez-raf">
      ${kart('Sübhâneke', '🌿', 'simdi', '1. adım')}
      ${kart('Ettehiyyâtü', '🌱', 'sira', 'sırada')}
      ${kart('Salli', '🌱', 'sira', 'sırada')}
    </div>
    <div class="ez-git">🏡 Dua bahçeme git</div></div>`;
  await ekran('2-raf.png', raf, '📿 Ezberim', 'Bugün 5 dakika: önce dünkü parçaları hatırla, sonra yeni parça!');

  // 3) Adım 1: dinle ve söyle (parça 3 yeni)
  await ekran('3-dinle-soyle.png', ust() + `<div class="ez-wrap">
    ${adimlar(0)}
    <div class="ez-parca">${[1, 2, 3, 4, 5].map((n) => `<span class="${n < 3 ? 'ok' : n === 3 ? 'cur' : ''}">${n}</span>`).join('')}</div>
    <div class="read-card ezk"><div class="mushaf ez" dir="rtl">${yaz(SUB, (i) => (i < 2 ? 'ogrendi' : i === 2 ? 'yeni' : 'sonra'))}</div></div>
    <div class="ez-sira"><div class="ez-halka"><div><span>🗣️</span>Senin<br>sıran!</div></div>
      <div class="ez-nokta"><i class="on"></i><i class="on"></i><i></i> 3 kez söyle</div></div>
    <div class="ez-dugmeler"><button class="btn round mid">🎧</button><button class="btn mor genis">✓ Söyledim</button><button class="btn round mid">🐢</button></div>
    ${sesler}</div>`, '📿 Sübhâneke', 'Ben okudum, şimdi sen! Bir kez daha söyle, sonra 1\'den 3\'e birlikte.');

  // 4) Adım 2: saklı kelimeler, tur 2/4
  const gizli = { 0: [1], 1: [0], 2: [1], 3: [0], 4: [2] };
  await ekran('4-sakli.png', ust() + `<div class="ez-wrap">
    ${adimlar(1)}
    <div class="ez-tur">Tur 2 / 4 <i class="on"></i><i class="on"></i><i></i><i></i></div>
    <div class="read-card ezk"><div class="mushaf ez" dir="rtl">${yaz(SUB, (i, j) => (i === 3 && j === 0 ? 'ipucu' : i === 1 && j === 0 ? 'acik' : (gizli[i] || []).includes(j) ? 'gizli' : ''))}</div></div>
    <div class="ez-sayac">Saklı kelimeyi sen söyle. Takılırsan dokun:<br>1. dokunuş ilk harf, 2. dokunuş kelimenin kendisi</div>
    <div class="ez-dugmeler"><button class="btn round mid">🎧</button><button class="btn mor genis">✓ Söyledim</button><button class="btn round mid">👁️</button></div>
    </div>`, '📿 Sübhâneke', 'Bazı kelimeler saklandı! Her turda biraz daha saklanacak.');

  // 5) Adım 3: ezbere oku, kayıt bitti
  await ekran('5-gonder.png', ust() + `<div class="ez-wrap">
    ${adimlar(2)}
    <div class="read-card ezk"><div class="mushaf ez" dir="rtl">${yaz(SUB, () => 'gizli')}</div></div>
    <div class="ez-kayit"><span style="font-size:1.6rem">🎙️</span><div class="ez-dalga"></div><b>0:21</b></div>
    <div class="ez-kiyas"><button class="btn">▶️ Kendimi dinle</button><button class="btn">▶️ Hocayı dinle</button></div>
    <button class="btn mor big" style="width:100%">📨 Anne-babama gönder</button>
    <div class="ez-sayac">🔁 Beğenmezsen yeniden okuyabilirsin</div>
    </div>`, '📿 Sübhâneke', 'Harika! Önce kendini dinle, hocayla karşılaştır. Beğendiysen anne-babana gönder.');

  // 6) Tören (ebeveyn onayladıktan sonra, uygulama açılınca)
  const renk = ['#ffd54f', '#f48fb1', '#b388ff', '#ffffff', '#ce93d8', '#80deea'];
  const kf = Array.from({ length: 46 }, (_, i) => `<i class="kf" style="left:${(i * 37) % 100}%;top:${(i * 53) % 96}%;background:${renk[i % 6]};transform:rotate(${i * 47}deg);opacity:${0.55 + (i % 4) * 0.12}"></i>`).join('');
  await ekran('6-toren.png', raf, '📿 Ezberim', 'Bugün 5 dakika: önce dünkü parçaları hatırla, sonra yeni parça!', `<div class="ez-toren">${kf}
    <div style="font-size:3.4rem;line-height:1">📿</div>
    <h2>Maşallah Elif!<br>Sübhâneke'yi ezberledin!</h2>
    <div class="kart">✨ Sübhâneke ✨</div>
    <div class="odul"><span>+5 🌟</span><span>+5 ⭐</span></div>
    <img src="${CICEK}">
    <div style="font-weight:800">Ağacın çiçek açtı · tespihine yeni bir boncuk</div>
    <div class="tespih buyuk"><i class="d"></i><i class="d"></i><i class="d"></i><i class="d yeni"></i><i></i><i></i><i></i><i></i><i></i><i></i></div>
    <button class="btn" style="background:#fff;color:#5b2d9e">🌳 Ağacımı gör</button></div>`);

  // 7) Sulama (pekiştirme): Hüdhüd başlar, çocuk tamamlar
  await ekran('7-sula.png', ust() + `<div class="ez-wrap">
    <div class="ez-sulabas"><img src="${CICEK}"><div class="m">💧 Kelime-i tevhid ağacını sula<small>3 gün önce ezberledin · sonraki sulama 7 gün sonra</small></div></div>
    <div class="read-card ezk"><div class="mushaf ez" dir="rtl">${yaz(TEVHID, (i, j) => (i === 0 && j < 2 ? 'ogrendi' : 'gizli'))}</div></div>
    <div class="ez-sayac">Hüdhüd ilk kelimeleri okur, gerisini sen tamamla</div>
    <div class="ez-dugmeler"><button class="btn round mid">🎧</button><button class="btn su genis">✓ Tamamladım</button><button class="btn round mid">👁️</button></div>
    <div class="ez-nasil">Nasıldı?<div><button class="btn">😊 Kolaydı</button><button class="btn">🤔 Biraz zorlandım</button></div></div>
    <div class="ez-sayac">Sonra Elif ile Yusuf bahçede ağacını sular 💦 · +1 ⭐</div>
    </div>`, '💧 Sulama', 'Ben başlıyorum, sen tamamla: Lâ ilâhe...');

  // 8) Ebeveyn köşesi › Ezber
  await ekran('8-ebeveyn.png', ust(false) + `
    <div class="tabs"><button class="tab">Kayıtlar</button><button class="tab on">📿 Ezber</button><button class="tab">Hüdhüd sesi</button><button class="tab">Ayarlar</button></div>
    <div class="ez-wrap" style="padding-top:10px">
      <div class="ez-onay"><div class="ust">👪 Onay bekliyor: Sübhâneke · 0:21</div>
        <div class="alt2"><button class="btn">▶️ Elif</button><button class="btn">▶️ Hoca</button></div>
        <div class="zor">Zorlandığı parça (isteğe bağlı): <b>1</b><b>2</b><b>3</b><b class="on">4</b><b>5</b></div>
        <div class="alt2"><button class="btn mor">🌟 Onayla</button><button class="btn">🔁 Biraz daha çalışsın</button></div></div>
      <div class="ez-kutu"><div class="ust">💧 Tekrar takvimi</div>
        <div class="sat">Kelime-i tevhid <em>bugün</em></div>
        <div class="sat">Eûzü-Besmele <em>4 gün sonra</em></div>
        <div class="sat">Kelime-i şehadet <em>onay bekliyor</em></div></div>
      <div class="ez-kutu"><div class="ust">🎞️ Ezber albümü <em style="font-style:normal;color:var(--muted);font-size:.8rem">yedeğe dahil</em></div>
        <div class="sat">Eûzü-Besmele <em>2 Aralık</em><button class="btn">▶️</button></div>
        <div class="sat">Kelime-i tevhid <em>5 Aralık</em><button class="btn">▶️</button></div>
        <div class="sat">Kelime-i şehadet <em>8 Aralık</em><button class="btn">▶️</button></div></div>
      <div class="ez-ok">⚙️ Sıra, ses ve günlük dualar ›</div>
    </div>`, '👪 Ebeveyn köşesi');
  await env.close();
})();
