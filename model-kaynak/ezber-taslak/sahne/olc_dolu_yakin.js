eval(DUZEN); ZEMIN();
YER.slice(0, 27).forEach(([x, z], i) => K.ekle('cicek', x, z, { ad: AD[i], tohum: i + 3, ton: (i * 0.37) % 1 }));
const sonuc = {};
(async () => {
  for (const [ad, f] of [['bütün bahçe', () => K.focus('all')], ['dua yolu', () => K.bak(2.2, 0, -22, 0, 0.8, 25)], ['tarla', () => K.focus('field')], ['kedi', () => K.focus('cat')]]) {
    f(); await new Promise((r) => setTimeout(r, 2500)); sonuc[ad] = K.olc();
  }
  sonuc.agac = K.agacOlc();
  return sonuc;
})()
